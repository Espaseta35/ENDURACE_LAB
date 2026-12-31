// ENDURACE LAB · Conexión con Garmin Connect (OAuth2 PKCE + Training API).
// Se despliega en Supabase → Edge Functions → «garmin» con «Verify JWT» DESACTIVADO
// (Garmin también llama aquí para avisar de desconexiones; a los usuarios los comprobamos a mano con su sesión).
// Secretos necesarios (Edge Functions → Secrets):
//   GARMIN_CLIENT_ID      lo da Garmin al crear la app
//   GARMIN_CLIENT_SECRET  ídem (no sale nunca de aquí)
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
// Tabla: _build/supabase.sql → garmin_conexiones (sin políticas: solo esta función la lee).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
/* trim(): por si al pegar las claves se coló un espacio o un salto de línea */
const CID = (Deno.env.get("GARMIN_CLIENT_ID") || "").trim(), SECRETO = (Deno.env.get("GARMIN_CLIENT_SECRET") || "").trim();
const AUTORIZAR = "https://connect.garmin.com/oauth2Confirm";
const TOKEN = "https://diauth.garmin.com/di-oauth2-service/oauth/token";
const API = "https://apis.garmin.com";
const VUELTA = "https://www.endurace-lab.com/garmin";   /* igual que la «OAuth redirect URL» de la app en Garmin */
const ORIGENES = ["https://www.endurace-lab.com", "https://endurace-lab.com"];
const DEPORTES = ["RUNNING", "CYCLING", "LAP_SWIMMING"];

const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};
const json = (req: Request, cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
class Aviso extends Error { constructor(m: string, public status = 400) { super(m); } }

/* ---------- Tokens ---------- */
async function pedirToken(campos: Record<string, string>) {
  const r = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + btoa(CID + ":" + SECRETO) },
    body: new URLSearchParams({ ...campos, client_id: CID, client_secret: SECRETO }),
  });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) { console.error("token", r.status, JSON.stringify(t).slice(0, 300)); throw new Aviso("Garmin no ha aceptado la conexión. Vuelve a conectar tu cuenta.", 502); }
  return t;
}
const caduca = (s: number, margen = 600) => new Date(Date.now() + Math.max(60, (s || 0) - margen) * 1000).toISOString();
async function guardar(userId: string, t: Record<string, any>, extra: Record<string, unknown> = {}) {
  const fila = { user_id: userId, access_token: t.access_token, refresh_token: t.refresh_token, expira: caduca(t.expires_in), refresh_expira: caduca(t.refresh_token_expires_in, 86400), actualizado: new Date().toISOString(), ...extra };
  const { error } = await admin.from("garmin_conexiones").upsert(fila, { onConflict: "user_id" });
  if (error) { console.error("guardar", error); throw new Aviso("No he podido guardar la conexión.", 500); }
}
async function tokenDe(userId: string) {
  const { data: c } = await admin.from("garmin_conexiones").select("*").eq("user_id", userId).maybeSingle();
  if (!c) throw new Aviso("Tu cuenta de Garmin no está conectada.", 409);
  if (new Date(c.expira) > new Date()) return c.access_token as string;
  const t = await pedirToken({ grant_type: "refresh_token", refresh_token: c.refresh_token });
  await guardar(userId, t);
  return t.access_token as string;
}
async function garmin(tk: string, metodo: string, ruta: string, cuerpo?: unknown) {
  const r = await fetch(API + ruta, { method: metodo, headers: { Authorization: "Bearer " + tk, ...(cuerpo ? { "Content-Type": "application/json" } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const txt = await r.text();
  let datos: any = null; try { datos = txt ? JSON.parse(txt) : null; } catch { datos = txt; }
  return { ok: r.ok, status: r.status, datos };
}
const mensajeGarmin = (s: number) =>
  s === 412 ? "Garmin no deja importar entrenos a tu cuenta. En Garmin Connect → Ajustes → Aplicaciones conectadas → ENDURACE LAB, activa «Importar entrenamientos»."
  : s === 401 ? "La conexión con Garmin ha caducado. Desconecta y vuelve a conectar."
  : s === 429 ? "Garmin está recibiendo demasiadas peticiones. Espera un minuto y vuelve a probar."
  : `Garmin ha respondido con un error (${s}).`;

/* ---------- Revisión del entreno que llega del navegador ---------- */
function revisar(w: any) {
  if (!w || typeof w !== "object" || !DEPORTES.includes(w.sport) || !Array.isArray(w.segments) || w.segments.length !== 1) throw new Aviso("Entreno no válido.");
  let n = 0; const contar = (l: any[]) => l.forEach(p => { n++; if (p.type === "WorkoutRepeatStep") contar(p.steps || []); });
  contar(w.segments[0].steps || []);
  if (!n) throw new Aviso("El entreno no tiene pasos.");
  if (n > 100) throw new Aviso("Garmin admite como máximo 100 pasos por entreno.");
  return {
    ...w,
    workoutName: String(w.workoutName || "Entreno ENDURACE LAB").slice(0, 80),
    description: String(w.description || "").slice(0, 1024),
    workoutProvider: "ENDURACE LAB", workoutSourceId: "ENDURACE LAB",
    isSessionTransitionEnabled: false,
  };
}

/* Minutos previstos del entreno (solo los pasos por tiempo; los de distancia no se saben) */
function minutosPrevistos(w: any): number | null {
  const seg = (l: any[]): number => l.reduce((t, p) => t + (p.type === "WorkoutRepeatStep" ? (p.repeatValue || 1) * seg(p.steps || []) : (p.durationType === "TIME" || p.durationType === "FIXED_REST" ? (+p.durationValue || 0) : 0)), 0);
  const s = seg(w.segments?.[0]?.steps || []);
  return s > 0 ? Math.round(s / 60) : null;
}
/* Familia de deporte de una actividad de Garmin (TRAIL_RUNNING → RUNNING, ROAD_BIKING → CYCLING…) */
const familia = (t: string) => { t = String(t || "").toUpperCase(); return /SWIM/.test(t) ? "LAP_SWIMMING" : /RUN/.test(t) ? "RUNNING" : /CYCL|BIK|RIDE/.test(t) ? "CYCLING" : t; };
const entero = (v: any): number | null => v !== null && v !== "" && Number.isFinite(+v) ? Math.round(+v) : null;
const real = (v: any): number | null => v !== null && v !== "" && Number.isFinite(+v) ? +v : null;

/* Guarda una actividad (resumen) y la enlaza con el entreno enviado ese día del mismo deporte */
async function guardarActividad(userId: string, a: any, gps?: boolean) {
  if (!a?.summaryId || !Number.isFinite(+a.startTimeInSeconds)) return;
  if (gps === undefined) gps = await conGps(userId);
  const ini = +a.startTimeInSeconds, local = new Date((ini + (+a.startTimeOffsetInSeconds || 0)) * 1000);
  const fecha = local.toISOString().slice(0, 10);
  const fila = {
    summary_id: String(a.summaryId), user_id: userId, activity_id: a.activityId != null ? String(a.activityId) : null,
    fecha, inicio: new Date(ini * 1000).toISOString(), deporte: String(a.activityType || "").slice(0, 40),
    nombre: a.activityName ? String(a.activityName).slice(0, 120) : null,
    segundos: entero(a.durationInSeconds), metros: real(a.distanceInMeters),
    fc_media: entero(a.averageHeartRateInBeatsPerMinute), fc_max: entero(a.maxHeartRateInBeatsPerMinute),
    potencia: entero(a.averagePowerInWatts ?? a.averageBikePowerInWatts), kcal: entero(a.activeKilocalories),
    desnivel: real(a.totalElevationGainInMeters), dispositivo: a.deviceName ? String(a.deviceName).slice(0, 80) : null,
    vel_media: real(a.averageSpeedInMetersPerSecond), vel_max: real(a.maxSpeedInMetersPerSecond),
    cad_media: real(a.averageRunCadenceInStepsPerMinute ?? a.averageBikeCadenceInRoundsPerMinute ?? a.averageSwimCadenceInStrokesPerMinute),
    cad_max: real(a.maxRunCadenceInStepsPerMinute ?? a.maxBikeCadenceInRoundsPerMinute),
    desnivel_neg: real(a.totalElevationLossInMeters), pasos: entero(a.steps), largos: entero(a.numberOfActiveLengths),
    movimiento: entero(a.movingDurationInSeconds), manual: typeof a.manual === "boolean" ? a.manual : null,
    lat: gps ? real(a.startingLatitudeInDegree) : null, lon: gps ? real(a.startingLongitudeInDegree) : null,
  };
  if (/SWIM/.test(fila.deporte.toUpperCase()) && fila.movimiento == null) delete (fila as any).movimiento;   /* si ya se calculó con el detalle, no se borra */
  let { error } = await admin.from("garmin_actividades").upsert(fila, { onConflict: "summary_id" });
  if (error && /column/i.test(error.message || "")) {   /* SQL de «más datos» aún sin ejecutar: se guarda lo básico */
    const { vel_media, vel_max, cad_media, cad_max, desnivel_neg, pasos, largos, movimiento, manual, lat, lon, ...basico } = fila;
    ({ error } = await admin.from("garmin_actividades").upsert(basico, { onConflict: "summary_id" }));
  }
  if (error) { console.error("actividad", error); return; }
  const { data: ya } = await admin.from("calendario").select("id").eq("actividad", fila.summary_id).limit(1);
  if (ya?.length) return;
  const { data: e } = await admin.from("calendario").select("id").eq("user_id", userId).eq("fecha", fecha)
    .eq("deporte", familia(fila.deporte)).is("actividad", null).order("id").limit(1);
  if (e?.length) await admin.from("calendario").update({ actividad: fila.summary_id }).eq("id", e[0].id);
}

/* Natación: segundos nadando acumulados en cada muestra, sin los descansos (igual que nado.js en la web) */
function nadando(t: number[], d: any[] | null, v: any[] | null): number[] | null {
  const n = t.length, dt = t.map((x, i) => i ? Math.max(0, x - t[i - 1]) : 0), tot = t[n - 1] - t[0], A = new Array(n).fill(0);
  const llena = (f: (i: number) => number) => { for (let i = 1; i < n; i++) A[i] = A[i - 1] + f(i); return A; };
  /* 1. el reloj marca velocidad cero mientras descansas */
  if (v && v.some(x => x > .3)) { let par = 0; for (let i = 1; i < n; i++) if (v[i] != null && v[i] <= .15) par += dt[i]; if (par > tot * .02 && par < tot * .85) return llena(i => v[i] != null && v[i] <= .15 ? 0 : dt[i]); }
  if (!d) return null;
  /* 2. un largo que tarda mucho más que los de al lado lleva dentro un descanso */
  const T: any[] = []; let a = d.findIndex(x => x != null), quieto = 0; if (a < 0) return null; const ini = a;
  for (let i = a + 1; i < n; i++) if (d[i] != null && d[i] > d[a]) { T.push({ a, b: i, s: t[i] - t[a], m: d[i] - d[a] }); a = i; }
  if (T.length < 4) return null; quieto = t[n - 1] - t[a];
  const q = T.map(x => x.s / x.m), ord = [...q].sort((x, y) => x - y), ref = ord[Math.floor(ord.length * .35)];
  T.forEach((x, i) => { const al = Math.min(q[i - 1] ?? Infinity, q[i + 1] ?? Infinity); let r = q[i]; if (q[i] > al * 1.35) r = Math.max(al, ref * .8); if (r > ref * 2.2) r = ref; x.n = x.s - r * x.m >= 4 ? r * x.m : x.s; });
  const F = new Float64Array(n).fill(1); T.forEach(x => { for (let i = x.a + 1; i <= x.b; i++) F[i] = x.n / x.s; }); for (let i = 1; i <= ini; i++) F[i] = 0; if (quieto > 4) for (let i = a + 1; i < n; i++) F[i] = 0;
  return llena(i => dt[i] * F[i]);
}

/* ¿Guarda esta persona sus recorridos GPS? (Entrenos → Mi reloj; desactivado por defecto) */
async function conGps(userId: string) {
  const { data, error } = await admin.from("garmin_conexiones").select("gps").eq("user_id", userId).maybeSingle();
  return !error && !!data?.gps;
}
/* Detalle de una actividad: series (como mucho 600 puntos), vueltas y, si lo permite, el recorrido */
const MAXP = 600;
async function guardarDetalle(userId: string, d: any, gps: boolean) {
  const sum = d?.summary || {}, aid = d?.activityId ?? sum.activityId;
  if (aid == null) return;
  /* Si el resumen aún no había llegado, se guarda con el del detalle (si ya está, no se toca) */
  const { data: ya } = await admin.from("garmin_actividades").select("summary_id").eq("user_id", userId).eq("activity_id", String(aid)).limit(1);
  if (!ya?.length && (sum.summaryId || d.summaryId)) await guardarActividad(userId, { ...sum, summaryId: sum.summaryId || String(d.summaryId).replace(/-detail$/, ""), activityId: aid }, gps);
  const S: any[] = (Array.isArray(d.samples) ? d.samples : []).filter((x: any) => Number.isFinite(+x?.startTimeInSeconds)).sort((x: any, y: any) => x.startTimeInSeconds - y.startTimeInSeconds);
  const t0 = S.length ? +S[0].startTimeInSeconds : +(sum.startTimeInSeconds || 0);
  const paso = Math.max(1, Math.ceil(S.length / MAXP)), M = S.filter((_, i) => i % paso === 0);
  const col = (k: string, dec = 0) => { const v = M.map((x: any) => Number.isFinite(+x[k]) && x[k] !== null ? +(+x[k]).toFixed(dec) : null); return v.some(x => x !== null) ? v : undefined; };
  const series: Record<string, unknown> = { t: M.map((x: any) => +x.startTimeInSeconds - t0) };
  for (const [k, campo, dec] of [["d", "totalDistanceInMeters", 0], ["fc", "heartRate", 0], ["v", "speedMetersPerSecond", 2], ["alt", "elevationInMeters", 1], ["pot", "powerInWatts", 0], ["cad", "stepsPerMinute", 0], ["temp", "airTemperatureCelcius", 1]] as [string, string, number][]) {
    const v = col(campo, dec); if (v) series[k] = v;
  }
  if (!series.cad) { const v = col("bikeCadenceInRPM") || col("swimCadenceInStrokesPerMinute"); if (v) series.cad = v; }
  /* Natación en piscina: el tiempo nadando de verdad, total y de cada vuelta */
  const nada = /SWIM/i.test(String(sum.activityType || "")) && !/OPEN/i.test(String(sum.activityType)) && S.length > 5, hay = (k: string) => S.some((x: any) => x[k] != null) ? S.map((x: any) => x[k] == null || !Number.isFinite(+x[k]) ? null : +x[k]) : null;
  const tS = S.map((x: any) => +x.startTimeInSeconds), nado = nada ? nadando(tS, hay("totalDistanceInMeters"), hay("speedMetersPerSecond")) : null;
  if (nado && !Number.isFinite(+sum.movingDurationInSeconds) && nado[nado.length - 1] > 60) await admin.from("garmin_actividades").update({ movimiento: Math.round(nado[nado.length - 1]) }).eq("user_id", userId).eq("activity_id", String(aid));
  /* Vueltas: se calculan con las muestras de cada tramo */
  const inicios = (Array.isArray(d.laps) ? d.laps : []).map((l: any) => +l.startTimeInSeconds).filter(Number.isFinite).sort((x: number, y: number) => x - y);
  const vueltas = inicios.length > 1 ? inicios.map((ini: number, i: number) => {
    const fin = inicios[i + 1] ?? Infinity, tr = S.filter((x: any) => x.startTimeInSeconds >= ini && x.startTimeInSeconds < fin);
    if (tr.length < 2) return null;
    const media = (k: string) => { const v = tr.map((x: any) => +x[k]).filter((x: number) => Number.isFinite(x) && x > 0); return v.length ? Math.round(v.reduce((a: number, b: number) => a + b, 0) / v.length) : null; };
    const dI = +tr[0].totalDistanceInMeters, dF = +tr[tr.length - 1].totalDistanceInMeters, sg = +tr[tr.length - 1].startTimeInSeconds - +tr[0].startTimeInSeconds;
    const m = Number.isFinite(dI) && Number.isFinite(dF) ? Math.round(dF - dI) : null;
    const i0 = nado ? S.indexOf(tr[0]) : 0, n = nado && m ? Math.round(nado[i0 + tr.length - 1] - nado[i0]) : null;
    return { ...(n ? { n } : {}), s: sg, m, fc: media("heartRate"), v: m && sg ? +(m / sg).toFixed(2) : null, pot: media("powerInWatts") };
  }).filter(Boolean) : null;
  const ruta = gps ? M.filter((x: any) => Number.isFinite(+x.latitudeInDegree) && Number.isFinite(+x.longitudeInDegree) && (+x.latitudeInDegree || +x.longitudeInDegree)).map((x: any) => [+(+x.latitudeInDegree).toFixed(5), +(+x.longitudeInDegree).toFixed(5)]) : [];
  const temps = (series.temp as (number | null)[] | undefined)?.filter((x): x is number => x !== null) || [];
  const fila = { user_id: userId, activity_id: String(aid), series: S.length ? series : null, vueltas: vueltas && vueltas.length > 1 ? vueltas : null, ruta: ruta.length > 1 ? ruta : null, temp_media: temps.length ? +(temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : null };
  const { error } = await admin.from("garmin_detalles").upsert(fila, { onConflict: "user_id,activity_id" });
  if (error) console.error("detalle", error);
}

/* ---------- Descanso: sueño, pulso en reposo y variabilidad (HRV) ----------
   Son datos de salud: solo se guardan si la persona lo activa en Entrenos → Mi reloj (garmin_conexiones.descanso), solo estos
   cuatro números por noche y solo los últimos 4 meses. Nadie más los ve: ni su entrenador. */
const DESCANSO = ["sleeps", "hrv", "dailies"], DIAS_DESCANSO = 120;
const conSalud = (p: any) => (Array.isArray(p) ? p : []).some((x: any) => /HEALTH/i.test(String(x)));
function noche(tipo: string, x: any): Record<string, unknown> | null {
  const fecha = String(x?.calendarDate || "").slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  if (tipo === "sleeps") {   /* dormido de verdad: sin el rato despierto */
    const fases = (entero(x.deepSleepDurationInSeconds) || 0) + (entero(x.lightSleepDurationInSeconds) || 0) + (entero(x.remSleepInSeconds) || 0);
    const seg = fases || (entero(x.durationInSeconds) || 0) - (entero(x.awakeDurationInSeconds) || 0), n = entero(x.overallSleepScore?.value);
    if (seg < 1800 || seg > 57600) return null;
    return { fecha, sueno: Math.round(seg / 60), ...(n && n > 0 && n <= 100 ? { nota: n } : {}) };
  }
  if (tipo === "hrv") { const h = entero(x.lastNightAvg); return h && h > 0 && h < 300 ? { fecha, hrv: h } : null; }
  const r = entero(x.restingHeartRateInBeatsPerMinute); return r && r >= 25 && r <= 130 ? { fecha, reposo: r } : null;
}
async function guardarNoche(userId: string, tipo: string, x: any) {
  const n = noche(tipo, x); if (!n) return;
  if (tipo === "sleeps" && (n.sueno as number) < 180) {   /* una siesta no borra la noche */
    const { data: ya } = await admin.from("garmin_descanso").select("sueno").eq("user_id", userId).eq("fecha", n.fecha).maybeSingle();
    if (ya?.sueno && ya.sueno > (n.sueno as number)) return;
  }
  const { error } = await admin.from("garmin_descanso").upsert({ user_id: userId, ...n, actualizado: new Date().toISOString() }, { onConflict: "user_id,fecha" });
  if (error) { console.error("descanso", error); return; }
  if (tipo === "sleeps") await admin.from("garmin_descanso").delete().eq("user_id", userId).lt("fecha", masDias(new Date().toISOString().slice(0, 10), -DIAS_DESCANSO));
}
/* Pide a Garmin las noches del último mes. Si no las da (el nivel Starter no lo promete), se empieza a contar desde hoy */
async function pedirNoches(tk: string) {
  const fin = Math.floor(Date.now() / 1000), q = `summaryStartTimeInSeconds=${fin - 30 * 86400}&summaryEndTimeInSeconds=${fin}`;
  const L = await Promise.all(DESCANSO.map(t => garmin(tk, "GET", `/wellness-api/rest/backfill/${t}?${q}`).catch(() => null)));
  L.forEach((r, i) => { if (r && !r.ok && r.status !== 409) console.error("noches", DESCANSO[i], r.status, JSON.stringify(r.datos).slice(0, 200)); });
  return L.some(r => r && (r.ok || r.status === 409));
}

/* Trae a la web los entrenos creados con ENDURACE LAB que siguen en el calendario de Garmin (por ejemplo, tras
   desconectar y volver a conectar). Solo los nuestros (workoutProvider) y sin duplicar (schedule_id). */
async function traerPlan(userId: string, tk: string) {
  const hoy = new Date().toISOString().slice(0, 10);
  const r = await garmin(tk, "GET", `/training-api/schedule?startDate=${masDias(hoy, -60)}&endDate=${masDias(hoy, 120)}`);
  if (!r.ok || !Array.isArray(r.datos)) { console.error("traer plan", r.status, JSON.stringify(r.datos).slice(0, 200)); return 0; }
  const { data: ya } = await admin.from("calendario").select("schedule_id").eq("user_id", userId).not("schedule_id", "is", null);
  const tengo = new Set((ya || []).map((x: any) => entero(x.schedule_id)));
  const entrenos = new Map<number, any>();
  let n = 0, pedidos = 0, ajenos = 0, fallos = 0;
  for (const s of r.datos) {
    const sid = entero(s?.scheduleId), wid = entero(s?.workoutId), fecha = String(s?.date || "").slice(0, 10);
    if (!sid || !wid || tengo.has(sid) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) continue;
    if (!entrenos.has(wid)) {
      if (pedidos >= 60) break;   /* Garmin admite 100 peticiones por minuto: el resto, la próxima vez */
      pedidos++;
      const g = await garmin(tk, "GET", `/training-api/workout/v2/${wid}`);
      if (!g.ok) { fallos++; if (fallos <= 2) console.error("traer plan entreno", wid, g.status, JSON.stringify(g.datos).slice(0, 200)); }
      entrenos.set(wid, g.ok ? g.datos : null);
    }
    const w = entrenos.get(wid);
    /* Nuestros entrenos: por el proveedor o por la descripción («Creado con ENDURACE LAB») */
    if (!w || !/ENDURACE LAB/i.test(String(w.workoutProvider || "") + String(w.workoutSourceId || "") + String(w.description || ""))) { if (w) ajenos++; continue; }
    const fila = { user_id: userId, fecha, deporte: String(w.sport || "").slice(0, 40), nombre: String(w.workoutName || "Entreno").slice(0, 80), minutos: minutosPrevistos(w), workout_id: wid, schedule_id: sid };
    const { data: nueva, error } = await admin.from("calendario").insert(fila).select("id").single();
    if (error) { console.error("traer plan fila", error); continue; }
    tengo.add(sid); n++;
    /* Si la actividad de ese día ya está, se enlaza */
    const { data: acts } = await admin.from("garmin_actividades").select("summary_id, deporte").eq("user_id", userId).eq("fecha", fecha);
    const { data: usadas } = await admin.from("calendario").select("actividad").eq("user_id", userId).eq("fecha", fecha).not("actividad", "is", null);
    const libres = (acts || []).filter((x: any) => familia(x.deporte) === fila.deporte && !(usadas || []).some((u: any) => u.actividad === x.summary_id));
    if (libres.length && nueva) await admin.from("calendario").update({ actividad: libres[0].summary_id }).eq("id", nueva.id);
  }
  console.log("traer plan", JSON.stringify({ enGarmin: r.datos.length, yaEstaban: tengo.size - n, traidos: n, deOtrasApps: ajenos, fallos }));
  return n;
}

/* ---------- Avisos de Garmin (desconexión, permisos y actividades nuevas) ---------- */
async function aviso(cuerpo: any) {
  for (const d of cuerpo.deregistrations || []) if (d.userId) {
    const { data: c } = await admin.from("garmin_conexiones").select("user_id").eq("garmin_user_id", d.userId).maybeSingle();
    if (c) await borrarDatos(c.user_id);
  }
  for (const p of cuerpo.userPermissionsChange || []) if (p.userId) await admin.from("garmin_conexiones").update({ permisos: p.permissions || [] }).eq("garmin_user_id", p.userId);
  /* Actividades: llegan enteras (push) o con un enlace para pedirlas (ping). Solo seguimos enlaces de Garmin. */
  for (const a of [...(cuerpo.activities || []), ...(cuerpo.manuallyUpdatedActivities || [])]) {
    if (!a?.userId) continue;
    const { data: c } = await admin.from("garmin_conexiones").select("user_id").eq("garmin_user_id", a.userId).maybeSingle();
    if (!c) continue;
    if (a.callbackURL) {
      if (!String(a.callbackURL).startsWith(API + "/")) { console.error("callback raro", a.callbackURL); continue; }
      try {
        const tk = await tokenDe(c.user_id);
        const r = await fetch(a.callbackURL, { headers: { Authorization: "Bearer " + tk } });
        const lista = r.ok ? await r.json() : [];
        for (const x of Array.isArray(lista) ? lista : []) await guardarActividad(c.user_id, x);
      } catch (e) { console.error("ping", e); }
    } else await guardarActividad(c.user_id, a);
  }
  for (const d of cuerpo.activityDetails || []) {
    if (!d?.userId) continue;
    const { data: c } = await admin.from("garmin_conexiones").select("user_id").eq("garmin_user_id", d.userId).maybeSingle();
    if (!c) continue;
    const conG = await conGps(c.user_id);
    if (d.callbackURL) {
      if (!String(d.callbackURL).startsWith(API + "/")) { console.error("callback raro", d.callbackURL); continue; }
      try {
        const tk = await tokenDe(c.user_id);
        const r = await fetch(d.callbackURL, { headers: { Authorization: "Bearer " + tk } });
        const lista = r.ok ? await r.json() : [];
        for (const x of Array.isArray(lista) ? lista : []) await guardarDetalle(c.user_id, x, conG);
      } catch (e) { console.error("ping detalle", e); }
    } else await guardarDetalle(c.user_id, d, conG);
  }
  /* Descanso: solo de quien lo ha activado; lo de los demás se descarta sin guardarlo */
  const quien = new Map<string, string | null>();
  for (const tipo of DESCANSO) for (const x of Array.isArray(cuerpo[tipo]) ? cuerpo[tipo] : []) {
    if (!x?.userId) continue;
    if (!quien.has(x.userId)) { const { data: c } = await admin.from("garmin_conexiones").select("user_id, descanso").eq("garmin_user_id", x.userId).maybeSingle(); quien.set(x.userId, c?.descanso ? c.user_id : null); }
    const uid = quien.get(x.userId); if (!uid) continue;
    if (x.callbackURL) {
      if (!String(x.callbackURL).startsWith(API + "/")) { console.error("callback raro", x.callbackURL); continue; }
      try {
        const r = await fetch(x.callbackURL, { headers: { Authorization: "Bearer " + await tokenDe(uid) } }), lista = r.ok ? await r.json() : [];
        for (const y of Array.isArray(lista) ? lista : []) await guardarNoche(uid, tipo, y);
      } catch (e) { console.error("ping descanso", e); }
    } else await guardarNoche(uid, tipo, x);
  }
}
/* Al desconectar (desde aquí o desde Garmin) se borra todo lo de Garmin de ese usuario */
async function borrarDatos(userId: string) {
  /* las sesiones del rodillo de la web (rodillo-…) no son de Garmin: se quedan */
  await admin.from("garmin_actividades").delete().eq("user_id", userId).not("summary_id", "like", "rodillo-%");
  await admin.from("garmin_detalles").delete().eq("user_id", userId).not("activity_id", "like", "rodillo-%");
  await admin.from("garmin_descanso").delete().eq("user_id", userId);
  await admin.from("calendario").delete().eq("user_id", userId);
  await admin.from("garmin_conexiones").delete().eq("user_id", userId);
}

/* ---------- Calendario ---------- */
const fechaOk = (v: any) => { const f = String(v || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || isNaN(Date.parse(f))) throw new Aviso("Fecha no válida."); return f; };
const masDias = (f: string, n: number) => new Date(Date.parse(f) + n * 86400000).toISOString().slice(0, 10);
const texto = (v: any, n: number) => v ? String(v).slice(0, n) : null;
const editorOk = (v: any) => v && typeof v === "object" && JSON.stringify(v).length < 30000 ? v : null;
async function deCalendario(userId: string, id: any, autor?: string) {
  let q = admin.from("calendario").select("*").eq("user_id", userId).eq("id", entero(id) ?? -1);
  if (autor) q = q.eq("autor", autor);   /* el entrenador solo toca los entrenos que puso él */
  const { data: c } = await q.maybeSingle();
  if (!c) throw new Aviso(autor ? "Ese entreno ya no está en el calendario de tu atleta." : "Ese entreno ya no está en tu calendario.", 404);
  return c;
}
/* ¿Para quién es? Por defecto, para uno mismo. Un entrenador puede trabajar en el calendario de su atleta
   solo si la relación está activa y el atleta le ha dado permiso para ponerle entrenos. */
async function destino(user: any, para: any) {
  if (!para || para === user.id) return { uid: user.id, autor: undefined as string | undefined };
  if (!/^[0-9a-f-]{36}$/i.test(String(para))) throw new Aviso("Atleta no válido.");
  const { data: r } = await admin.from("entrenador_atletas").select("planifica").eq("atleta", para).eq("entrenador", user.id).eq("estado", "activo").maybeSingle();
  if (!r) throw new Aviso("No eres entrenador de esta persona, o te ha quitado el acceso.", 403);
  if (!r.planifica) throw new Aviso("Tu atleta aún no te ha dado permiso para ponerle entrenos. Lo activa en Mi cuenta → Ajustes → Tu entrenador.", 403);
  return { uid: String(para), autor: user.id as string };
}
/* Token de Garmin si la cuenta está conectada; si no, null (el entreno queda solo en el calendario de la web) */
async function tokenSiHay(userId: string) {
  const { data: c } = await admin.from("garmin_conexiones").select("user_id").eq("user_id", userId).maybeSingle();
  return c ? await tokenDe(userId) : null;
}
const extrasPlan = (b: any) => ({ notas: texto(b.notas, 2000), tss: real(b.tss) });
async function crearEnGarmin(tk: string, w: any, fecha: string) {
  const cr = await garmin(tk, "POST", "/workoutportal/workout/v2", w);
  if (!cr.ok) { console.error("crear", cr.status, JSON.stringify(cr.datos).slice(0, 500)); throw new Aviso(mensajeGarmin(cr.status), cr.status === 400 ? 400 : 502); }
  const workoutId = cr.datos?.workoutId;
  const pr = await garmin(tk, "POST", "/training-api/schedule/", { workoutId, date: fecha });
  if (!pr.ok) { console.error("programar", pr.status, JSON.stringify(pr.datos).slice(0, 300)); throw new Aviso("El entreno está en tu biblioteca de Garmin, pero no he podido ponerlo en el calendario. " + mensajeGarmin(pr.status), 502); }
  return { workoutId, scheduleId: pr.datos?.scheduleId ?? pr.datos };
}
/* Quita el día del calendario de Garmin y el entreno de su biblioteca (si ya no estaban, no pasa nada) */
async function quitarDeGarmin(tk: string, c: any) {
  if (c.schedule_id) { const r = await garmin(tk, "DELETE", `/training-api/schedule/${c.schedule_id}`); if (!r.ok && r.status !== 404) throw new Aviso(mensajeGarmin(r.status), 502); }
  if (c.workout_id) { const r = await garmin(tk, "DELETE", `/training-api/workout/v2/${c.workout_id}`); if (!r.ok && r.status !== 404) console.error("borrar workout", r.status); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json(req, { error: "JSON no válido" }, 400); }
  try {
    /* Avisos de Garmin: listas y sin «accion». Los que no usamos se contestan bien y se descartan */
    if (!b?.accion && b && typeof b === "object" && Object.values(b).some(Array.isArray)) { await aviso(b); return json(req, { ok: true }); }
    if (!CID || !SECRETO) throw new Aviso("Falta configurar GARMIN_CLIENT_ID y GARMIN_CLIENT_SECRET en Supabase.", 500);
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const user = u?.user;
    if (!user) throw new Aviso("Entra en tu cuenta de ENDURACE LAB para conectar Garmin.", 401);

    switch (b.accion) {
      case "url": {
        if (!/^[A-Za-z0-9_-]{43,128}$/.test(b.challenge || "") || !/^[A-Za-z0-9_-]{16,128}$/.test(b.state || "")) throw new Aviso("Petición no válida.");
        const q = new URLSearchParams({ client_id: CID, response_type: "code", state: b.state, redirect_uri: VUELTA, code_challenge: b.challenge, code_challenge_method: "S256" });
        return json(req, { url: AUTORIZAR + "?" + q });
      }
      case "canjear": {
        if (!b.code || !/^[A-Za-z0-9._~-]{43,128}$/.test(b.verifier || "")) throw new Aviso("Petición no válida.");
        const t = await pedirToken({ grant_type: "authorization_code", code: String(b.code), code_verifier: b.verifier, redirect_uri: VUELTA });
        const id = await garmin(t.access_token, "GET", "/partner-gateway/rest/user/id");
        const per = await garmin(t.access_token, "GET", "/partner-gateway/rest/user/permissions");
        const gid = id.datos?.userId || null;
        if (gid) await admin.from("garmin_conexiones").delete().eq("garmin_user_id", gid).neq("user_id", user.id);
        await guardar(user.id, t, { garmin_user_id: gid, permisos: per.datos?.permissions || [] });
        /* Pide a Garmin las actividades de los últimos 30 días (llegan después, por el aviso de actividades) */
        if ((per.datos?.permissions || []).includes("ACTIVITY_EXPORT")) {
          const fin = Math.floor(Date.now() / 1000), ini = fin - 30 * 86400;
          const bf = await garmin(t.access_token, "GET", `/wellness-api/rest/backfill/activities?summaryStartTimeInSeconds=${ini}&summaryEndTimeInSeconds=${fin}`).catch(() => null);
          if (bf && !bf.ok && bf.status !== 409) console.error("backfill", bf.status, JSON.stringify(bf.datos).slice(0, 200));
          const bd = await garmin(t.access_token, "GET", `/wellness-api/rest/backfill/activityDetails?summaryStartTimeInSeconds=${ini}&summaryEndTimeInSeconds=${fin}`).catch(() => null);
          if (bd && !bd.ok && bd.status !== 409) console.error("backfill detalle", bd.status, JSON.stringify(bd.datos).slice(0, 200));
        }
        if (conSalud(per.datos?.permissions)) { const { data: c } = await admin.from("garmin_conexiones").select("descanso").eq("user_id", user.id).maybeSingle(); if (c?.descanso) await pedirNoches(t.access_token).catch(e => console.error("noches", e)); }
        await traerPlan(user.id, t.access_token).catch(e => console.error("traer plan", e));
        return json(req, { ok: true, permisos: per.datos?.permissions || [] });
      }
      case "estado": {
        let { data: c, error } = await admin.from("garmin_conexiones").select("permisos, actualizado, gps, descanso").eq("user_id", user.id).maybeSingle();
        if (error) ({ data: c, error } = await admin.from("garmin_conexiones").select("permisos, actualizado, gps").eq("user_id", user.id).maybeSingle() as any);   /* sin la columna descanso todavía */
        if (error) ({ data: c } = await admin.from("garmin_conexiones").select("permisos, actualizado").eq("user_id", user.id).maybeSingle());   /* sin la columna gps todavía */
        return json(req, { conectado: !!c, permisos: c?.permisos || [], gps: !!(c as any)?.gps, descanso: c && "descanso" in c ? !!(c as any).descanso : null, salud: conSalud(c?.permisos) });
      }
      case "descanso": {   /* Usar o no el sueño, el pulso en reposo y la HRV. Al desactivarlo se borra todo lo guardado */
        const si = b.si === true;
        const { data: c, error } = await admin.from("garmin_conexiones").update({ descanso: si, descanso_desde: si ? new Date().toISOString() : null }).eq("user_id", user.id).select("permisos").maybeSingle();
        if (error || !c) throw new Aviso(error ? "Esta función aún no está activada. Inténtalo más tarde." : "Tu cuenta de Garmin no está conectada.", error ? 500 : 409);
        if (!si) {
          const { error: e2 } = await admin.from("garmin_descanso").delete().eq("user_id", user.id);
          if (e2) { console.error("borrar descanso", e2); throw new Aviso("Se ha desactivado, pero no he podido borrar lo guardado. Vuelve a intentarlo.", 500); }
          return json(req, { ok: true, descanso: false });
        }
        const salud = conSalud(c.permisos), pedidas = salud ? await pedirNoches(await tokenDe(user.id)).catch(e => { console.error("noches", e); return false; }) : false;
        return json(req, { ok: true, descanso: true, salud, pedidas });
      }
      case "gps": {   /* Guardar o no los recorridos GPS. Al desactivarlo se borran los que había */
        const si = b.si === true;
        const { error } = await admin.from("garmin_conexiones").update({ gps: si }).eq("user_id", user.id);
        if (error) throw new Aviso("No se ha podido guardar.", 500);
        if (!si) {
          await admin.from("garmin_detalles").update({ ruta: null }).eq("user_id", user.id);
          await admin.from("garmin_actividades").update({ lat: null, lon: null }).eq("user_id", user.id);
        }
        return json(req, { ok: true, gps: si });
      }
      case "recuperar": {   /* Pide a Garmin que vuelva a mandar las actividades (y su detalle) de los últimos días */
        const dias = Math.max(1, Math.min(30, entero(b.dias) || 14));
        const tk = await tokenDe(user.id), fin = Math.floor(Date.now() / 1000), ini = fin - dias * 86400;
        const plan = await traerPlan(user.id, tk).catch(e => { console.error("traer plan", e); return 0; });
        const q = `summaryStartTimeInSeconds=${ini}&summaryEndTimeInSeconds=${fin}`;
        const [r1, r2] = await Promise.all([
          garmin(tk, "GET", `/wellness-api/rest/backfill/activities?${q}`).catch(() => null),
          garmin(tk, "GET", `/wellness-api/rest/backfill/activityDetails?${q}`).catch(() => null),
        ]);
        if (r1 && !r1.ok && r1.status !== 409) console.error("recuperar", r1.status, JSON.stringify(r1.datos).slice(0, 200));
        if (r2 && !r2.ok && r2.status !== 409) console.error("recuperar detalle", r2.status, JSON.stringify(r2.datos).slice(0, 200));
        if (r1 && r1.status === 412) return json(req, { ok: true, plan, historico: false });
        if (r1 && r1.status === 429) throw new Aviso("Garmin está recibiendo demasiadas peticiones. Espera unos minutos y vuelve a probar.", 429);
        if (!r1 || (!r1.ok && r1.status !== 409)) throw new Aviso("Garmin no ha aceptado la petición. Inténtalo de nuevo en un rato.", 502);
        return json(req, { ok: true, plan, yaPedido: r1.status === 409 });
      }
      case "enviar": {
        const fecha = fechaOk(b.fecha);
        const w = revisar(b.workout);
        const { uid, autor } = await destino(user, b.para);
        /* Para ti mismo hace falta Garmin; a un atleta sin Garmin se le queda en su calendario de la web */
        const tk = autor ? await tokenSiHay(uid) : await tokenDe(uid);
        const { workoutId, scheduleId } = tk ? await crearEnGarmin(tk, w, fecha) : { workoutId: null, scheduleId: null };
        const fila0: Record<string, unknown> = { user_id: uid, fecha, deporte: w.sport, nombre: w.workoutName, minutos: real(b.minutos) != null ? Math.round(+b.minutos) : minutosPrevistos(w), desglose: texto(b.desglose, 300), editor: editorOk(b.editor), workout_id: entero(workoutId), schedule_id: entero(scheduleId) };
        if (autor) Object.assign(fila0, { autor }, extrasPlan(b));
        const { data: fila, error: ge } = await admin.from("calendario").insert(fila0).select("id").single();
        if (ge) console.error("calendario", ge);
        return json(req, { ok: true, id: fila?.id ?? null, workoutId, scheduleId, garmin: !!tk });
      }
      case "mover": {
        const fecha = fechaOk(b.fecha), { uid, autor } = await destino(user, b.para), c = await deCalendario(uid, b.id, autor);
        const tk = c.schedule_id ? await tokenSiHay(uid) : null;
        if (tk) {
          const r = await garmin(tk, "PUT", `/training-api/schedule/${c.schedule_id}`, { scheduleId: c.schedule_id, workoutId: c.workout_id, date: fecha });
          if (!r.ok && r.status !== 404) { console.error("mover", r.status, JSON.stringify(r.datos).slice(0, 300)); throw new Aviso(mensajeGarmin(r.status), 502); }
          if (r.status === 404) {   /* ya no estaba en Garmin: lo volvemos a poner */
            const p = await garmin(tk, "POST", "/training-api/schedule/", { workoutId: c.workout_id, date: fecha });
            if (!p.ok) throw new Aviso(mensajeGarmin(p.status), 502);
            await admin.from("calendario").update({ schedule_id: entero(p.datos?.scheduleId ?? p.datos) }).eq("id", c.id);
          }
        }
        await admin.from("calendario").update({ fecha, actividad: null, actualizado: new Date().toISOString() }).eq("id", c.id);
        return json(req, { ok: true });
      }
      case "cambiar": {   /* entreno editado: se sustituye en Garmin (mismo día) */
        const { uid, autor } = await destino(user, b.para);
        const c = await deCalendario(uid, b.id, autor), w = revisar(b.workout), tk = autor ? await tokenSiHay(uid) : await tokenDe(uid);
        if (tk) await quitarDeGarmin(tk, c);
        const { workoutId, scheduleId } = tk ? await crearEnGarmin(tk, w, c.fecha) : { workoutId: null, scheduleId: null };
        const cambios: Record<string, unknown> = { deporte: w.sport, nombre: w.workoutName, minutos: real(b.minutos) != null ? Math.round(+b.minutos) : minutosPrevistos(w), desglose: texto(b.desglose, 300), editor: editorOk(b.editor), workout_id: entero(workoutId), schedule_id: entero(scheduleId), actualizado: new Date().toISOString() };
        if (autor) Object.assign(cambios, extrasPlan(b));
        await admin.from("calendario").update(cambios).eq("id", c.id);
        return json(req, { ok: true });
      }
      case "borrar": {
        const { uid, autor } = await destino(user, b.para), c = await deCalendario(uid, b.id, autor);
        if (c.workout_id || c.schedule_id) { try { const tk = await tokenSiHay(uid); if (tk) await quitarDeGarmin(tk, c); } catch (e) { if (!(e instanceof Aviso) || (e.status !== 409 && !autor)) throw e; } }
        await admin.from("calendario").delete().eq("id", c.id);
        return json(req, { ok: true });
      }
      case "sincronizar": {   /* lo que se haya borrado o movido en Garmin Connect o en el reloj */
        const desde = fechaOk(b.desde), hasta = fechaOk(b.hasta), hoy = new Date().toISOString().slice(0, 10);
        const ini = desde > hoy ? desde : hoy;   /* el pasado no se toca: allí manda lo que hiciste */
        if (ini > hasta) return json(req, { ok: true, cambios: 0 });
        const { data: filas } = await admin.from("calendario").select("id,fecha,schedule_id,actividad").eq("user_id", user.id).gte("fecha", ini).lte("fecha", hasta).not("schedule_id", "is", null);
        if (!filas?.length) return json(req, { ok: true, cambios: 0 });
        const tk = await tokenDe(user.id);
        const r = await garmin(tk, "GET", `/training-api/schedule?startDate=${ini}&endDate=${masDias(hasta, 31)}`);
        if (!r.ok || !Array.isArray(r.datos)) { console.error("sincronizar", r.status, JSON.stringify(r.datos).slice(0, 200)); return json(req, { ok: false, cambios: 0 }); }
        const en = new Map(r.datos.map((x: any) => [entero(x.scheduleId), String(x.date || "").slice(0, 10)]));
        let cambios = 0;
        for (const f of filas) {
          const d = en.get(entero(f.schedule_id));
          if (d === undefined) { if (!f.actividad) { await admin.from("calendario").delete().eq("id", f.id); cambios++; } }
          else if (d && d !== f.fecha) { await admin.from("calendario").update({ fecha: d, actualizado: new Date().toISOString() }).eq("id", f.id); cambios++; }
        }
        return json(req, { ok: true, cambios });
      }
      case "desconectar": {
        try { const tk = await tokenDe(user.id); await garmin(tk, "DELETE", "/partner-gateway/rest/user/registration"); } catch (_) { /* ya estaba desconectado en Garmin */ }
        await borrarDatos(user.id);
        return json(req, { ok: true });
      }
    }
    throw new Aviso("Acción desconocida.");
  } catch (e) {
    const s = e instanceof Aviso ? e.status : 500;
    if (!(e instanceof Aviso)) console.error(e);
    return json(req, { error: e instanceof Aviso ? e.message : "Error inesperado. Inténtalo de nuevo." }, s);
  }
});
