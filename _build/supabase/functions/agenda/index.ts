// ENDURACE LAB · Entrenos de tu entrenador: lee el calendario que compartes desde TrainingPeaks o Garmin Connect.
// Se despliega en Supabase → Edge Functions con el nombre exacto «agenda» y «Verify JWT» DESACTIVADO
// (la sesión de cada persona se comprueba aquí). No necesita ninguna clave nueva.
// El enlace es privado: se guarda en la tabla «agendas», que solo lee esta función. No vuelve a la web ni sale en los registros.
// El archivo del calendario (.ics) lo entiende el navegador (agenda.js); aquí se comprueba y se guarda lo que manda.
// Tablas: _build/supabase.sql → agendas y calendario (origen, ext_id).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ORIGENES = ["https://www.endurace-lab.com", "https://endurace-lab.com"];
/* Los únicos sitios que se leen: se comprueban al pegar el enlace y en cada salto */
const SITIOS: Record<string, RegExp> = { trainingpeaks: /^([a-z0-9-]+\.)?trainingpeaks\.com$/, garmin: /^connect\.garmin\.com$/ };
const DEPORTES = ["RUNNING", "CYCLING", "LAP_SWIMMING", "STRENGTH_TRAINING", "MULTI_SPORT", "WALKING", "HIKING", "ROWING", "CROSS_COUNTRY_SKIING", "YOGA", "RACE", "REST", "OTHER"];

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
/* Los errores llevan un código: la web pone el texto en el idioma de cada uno */
class Aviso extends Error { constructor(public codigo: string, public status = 400) { super(codigo); } }

/* ---------- El enlace ---------- */
const sitioDe = (u: URL) => u.protocol === "https:" && !u.port && !u.username && !u.password ? Object.keys(SITIOS).find((k) => SITIOS[k].test(u.hostname)) || "" : "";
function enlace(v: unknown): { url: string; origen: string } {
  const t = String(v || "").trim();
  if (!t || t.length > 400 || /\s/.test(t)) throw new Aviso("raro");
  let u: URL;
  try { u = new URL(t.replace(/^(webcals?|https?):\/*/i, "").replace(/^/, "https://")); } catch { throw new Aviso("raro"); }
  const origen = sitioDe(u);
  if (!origen) throw new Aviso("sitio");
  if (origen === "garmin") {   /* la dirección que Garmin deja leer sin entrar en la cuenta */
    const id = u.pathname.match(/\/export\/([A-Za-z0-9_-]{8,100})/);
    if (!id) throw new Aviso("pagina");
    return { url: `https://connect.garmin.com/modern/calendar/export/${id[1]}`, origen };
  }
  if (!/\/(ical|ics|calendar)\/[^/]{4,}/i.test(u.pathname)) throw new Aviso("pagina");
  u.hash = "";
  return { url: u.href, origen };
}

/* Texto de la respuesta, con un tope de tamaño */
async function cuerpo(r: Response, max = 2_000_000) {
  if (!r.body) return "";
  const dec = new TextDecoder(); let t = "", n = 0;
  for await (const c of r.body) { n += c.byteLength; if (n > max) throw new Aviso("grande"); t += dec.decode(c, { stream: true }); }
  return t + dec.decode();
}
/* Baja el calendario. Las redirecciones se siguen a mano y solo dentro del mismo sitio */
async function descargar(url: string, origen: string): Promise<string> {
  let u = url;
  for (let salto = 0; salto < 4; salto++) {
    let r: Response, t = "";
    try {
      r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { Accept: "text/calendar, text/plain, */*", "User-Agent": "Mozilla/5.0 (compatible; CalendarSync/1.0)" } });
      if (r.status >= 300 && r.status < 400) await r.body?.cancel(); else t = await cuerpo(r);
    } catch (e) {
      if (e instanceof Aviso) throw e;
      console.error("descargar", origen, (e as Error).name); throw new Aviso("caido", 502);
    }
    if (r.status >= 300 && r.status < 400) {
      let s: URL; try { s = new URL(r.headers.get("location") || "", u); } catch { break; }
      if (s.protocol === "http:") s.protocol = "https:";
      if (sitioDe(s) !== origen || /sign-?in|login/i.test(s.pathname)) break;
      u = s.href; continue;
    }
    if (r.ok) {
      t = t.replace(/^\uFEFF/, "").trimStart();
      if (!t || /^BEGIN:VCALENDAR/i.test(t)) return t;   /* Garmin manda un texto vacío si el enlace no vale o si le falla */
      throw new Aviso("pagina");
    }
    console.error("descargar", origen, r.status);
    if (r.status === 429 || r.status >= 500) throw new Aviso("caido", 502);
    if (r.status === 403) throw new Aviso("cerrado");
    break;
  }
  throw new Aviso("malo");
}

/* ---------- Lo que manda el navegador ---------- */
const masDias = (f: string, n: number) => new Date(Date.parse(f) + n * 86400000).toISOString().slice(0, 10);
const esFecha = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const entre = (v: unknown, a: number, b: number): number | null => { const n = Math.round(Number(v)); return v != null && v !== "" && Number.isFinite(n) && n >= a && n <= b ? n : null; };
// deno-lint-ignore no-control-regex
const limpio = (v: unknown) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "");
const corta = (s: string, n: number) => s.trim().slice(0, n).replace(/[\uD800-\uDBFF]$/, "").trim();
const linea = (v: unknown, n: number) => corta(limpio(v).replace(/\s+/g, " "), n);
const parrafo = (v: unknown, n: number) => corta(limpio(v).replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n"), n);
const parecido = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "") || s;
/* Familia de deporte de una actividad de Garmin (TRAIL_RUNNING → RUNNING…), para saber qué entreno cumple */
const familia = (v: unknown) => { const t = String(v || "").toUpperCase();
  return /SWIM/.test(t) ? "LAP_SWIMMING" : /RUN/.test(t) ? "RUNNING" : /CYCL|BIK|RIDE/.test(t) ? "CYCLING" : /STRENGTH/.test(t) ? "STRENGTH_TRAINING" : /MULTI/.test(t) ? "MULTI_SPORT"
    : /WALK/.test(t) ? "WALKING" : /ROW/.test(t) ? "ROWING" : /SKI/.test(t) ? "CROSS_COUNTRY_SKIING" : /YOGA|PILATES/.test(t) ? "YOGA" : t; };

type Fila = { ext_id: string; fecha: string; deporte: string; nombre: string; minutos: number | null; desglose: string | null; notas: string | null; tss: number | null; hecho: number | null };
// deno-lint-ignore no-explicit-any
type Dato = any;
const falla = (que: string, error: unknown) => { if (error) { console.error(que, error); throw new Aviso("guardar", 500); } };

/* Deja el calendario igual que el de su entrenador: pone lo nuevo, cambia lo cambiado y quita lo que ya no está.
   Lo que ya está hecho no se borra. TrainingPeaks puede dar a cada entreno un número distinto en cada lectura,
   así que se reconocen por día, deporte y nombre. */
async function guardarPlan(uid: string, origen: string, b: Dato) {
  const servidor = new Date().toISOString().slice(0, 10);
  const hoy = esFecha(b.hoy) && Math.abs(Date.parse(b.hoy) - Date.parse(servidor)) <= 86400000 ? b.hoy : servidor;   /* el día de quien lo mira */
  const min = masDias(hoy, -7), max = masDias(hoy, 70);
  const desde = esFecha(b.desde) && b.desde >= min && b.desde <= hoy ? b.desde : masDias(hoy, 1);   /* desde qué día llega el calendario: lo de antes no se borra */

  const { data: mios, error: e1 } = await admin.from("calendario").select("fecha, nombre").eq("user_id", uid).is("origen", null).gte("fecha", min).lte("fecha", max);
  falla("propios", e1);
  const propios = new Set((mios || []).map((x: Dato) => x.fecha + "|" + parecido(x.nombre)));   /* lo que tú enviaste a Garmin vuelve en su calendario: no se repite */

  const lista: Fila[] = [], veces = new Map<string, number>();
  for (const x of (Array.isArray(b.entrenos) ? b.entrenos : []).slice(0, 200)) {
    if (!x || !esFecha(x.fecha) || x.fecha < min || x.fecha > max) continue;
    const deporte = DEPORTES.includes(x.deporte) ? x.deporte : "OTHER", nombre = linea(x.nombre, 120) || "Entreno";
    if (propios.has(x.fecha + "|" + parecido(nombre))) continue;
    const base = `${x.fecha}|${deporte}|${nombre.toLowerCase()}`, n = (veces.get(base) || 0) + 1; veces.set(base, n);
    lista.push({ ext_id: `${base}|${n}`, fecha: x.fecha, deporte, nombre, minutos: entre(x.minutos, 1, 1440), desglose: linea(x.desglose, 120) || null, notas: parrafo(x.notas, 2000) || null, tss: entre(x.tss, 1, 1500), hecho: entre(x.hecho, 1, 1440) });
  }

  const { data: antes, error: e2 } = await admin.from("calendario").select("id, ext_id, fecha, deporte, nombre, minutos, desglose, notas, tss, actividad").eq("user_id", uid).eq("origen", origen).gte("fecha", min);
  falla("anteriores", e2);
  const previas = new Map<string, Dato>((antes || []).map((x: Dato) => [x.ext_id, x])), claves = new Set(lista.map((x) => x.ext_id));
  let cambios = 0;

  /* Un entreno ya hecho al que le han cambiado el nombre: es el mismo */
  for (const x of lista) {
    if (previas.has(x.ext_id) || x.fecha > hoy) continue;
    const v = (antes || []).find((y: Dato) => y.actividad && y.fecha === x.fecha && y.deporte === x.deporte && !claves.has(y.ext_id));
    if (!v) continue;
    const { error } = await admin.from("calendario").update({ ext_id: x.ext_id }).eq("id", v.id); falla("renombrar", error);
    previas.delete(v.ext_id); v.ext_id = x.ext_id; previas.set(x.ext_id, v);
  }

  const poner = lista.filter((x) => { const y = previas.get(x.ext_id); return !y || (["nombre", "minutos", "desglose", "notas", "tss"] as const).some((k) => (y[k] ?? null) !== x[k]); })
    .map(({ hecho: _, ...x }) => ({ ...x, user_id: uid, origen, actualizado: new Date().toISOString() }));
  if (poner.length) { const { error } = await admin.from("calendario").upsert(poner, { onConflict: "user_id,origen,ext_id" }); falla("poner", error); cambios += poner.length; }

  /* Lo hecho: se une con la actividad de ese día y ese deporte. Si no la tenemos pero su calendario dice que lo hizo, también cuenta */
  const { data: pasadas, error: e3 } = await admin.from("calendario").select("id, ext_id, fecha, deporte, minutos, actividad").eq("user_id", uid).eq("origen", origen).gte("fecha", min).lte("fecha", hoy).neq("deporte", "REST").order("id");
  falla("pasadas", e3);
  const sueltas = (pasadas || []).filter((x: Dato) => !x.actividad || x.actividad.startsWith("ext:"));
  if (sueltas.length) {
    const [acts, usadas, garmin] = await Promise.all([
      admin.from("garmin_actividades").select("summary_id, fecha, deporte, segundos").eq("user_id", uid).gte("fecha", min).lte("fecha", hoy),
      admin.from("calendario").select("actividad").eq("user_id", uid).gte("fecha", min).lte("fecha", hoy).not("actividad", "is", null),
      admin.from("garmin_conexiones").select("user_id").eq("user_id", uid).maybeSingle(),
    ]);
    const ya = new Set((usadas.data || []).map((x: Dato) => x.actividad)), libres = (acts.data || []).filter((a: Dato) => !ya.has(a.summary_id));
    for (const x of sueltas) {
      const lejos = (a: Dato) => Math.abs((a.segundos || 0) / 60 - (x.minutos || 0));   /* si hay varias, la que más se parece en duración */
      const a = libres.filter((a: Dato) => a.fecha === x.fecha && (familia(a.deporte) === x.deporte || x.deporte === "RACE")).sort((p: Dato, q: Dato) => x.minutos ? lejos(p) - lejos(q) : (q.segundos || 0) - (p.segundos || 0))[0];
      const h = lista.find((y) => y.ext_id === x.ext_id)?.hecho;
      const v = a ? a.summary_id : !x.actividad && h && (!garmin.data || x.fecha < hoy) ? "ext:" + h : null;   /* con Garmin conectado, hoy se espera a que llegue la actividad */
      if (!v) continue;
      if (a) libres.splice(libres.indexOf(a), 1);
      const { error } = await admin.from("calendario").update({ actividad: v }).eq("id", x.id); falla("unir", error); cambios++;
    }
  }

  const sobran = (antes || []).filter((x: Dato) => !claves.has(x.ext_id) && !x.actividad && x.fecha >= desde).map((x: Dato) => x.id);
  if (sobran.length) { const { error } = await admin.from("calendario").delete().in("id", sobran).is("actividad", null); falla("quitar", error); cambios += sobran.length; }
  return { cambios, entrenos: lista.filter((x) => x.fecha >= hoy && x.deporte !== "REST").length };
}

/* Como mucho 12 peticiones por minuto y persona */
const RITMO = new Map<string, number[]>();
function despacio(uid: string) {
  const t = Date.now(), l = (RITMO.get(uid) || []).filter((x) => t - x < 60000);
  if (l.length >= 12) throw new Aviso("prisa", 429);
  l.push(t); RITMO.set(uid, l); if (RITMO.size > 5000) RITMO.clear();
}
const ahora = () => new Date().toISOString();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "metodo" }, 405);
  try {
    let b: Dato; try { b = await req.json(); } catch { throw new Aviso("raro"); }
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const uid = u?.user?.id;
    if (!uid) throw new Aviso("sesion", 401);
    despacio(uid);
    const { data: a, error } = await admin.from("agendas").select("*").eq("user_id", uid).maybeSingle();
    falla("agenda", error);

    switch (b?.accion) {
      case "poner": {   /* enlace nuevo: solo se guarda si se puede leer */
        const { url, origen } = enlace(b.url), texto = await descargar(url, origen);
        const { error } = await admin.from("agendas").upsert({ user_id: uid, url, origen, leido: null, visto: ahora(), entrenos: 0, error: null }, { onConflict: "user_id" });
        falla("guardar enlace", error);
        if (a && a.origen !== origen) await admin.from("calendario").delete().eq("user_id", uid).eq("origen", a.origen).is("actividad", null);
        return json(req, { ok: true, origen, texto });
      }
      case "leer": {
        if (!a) throw new Aviso("sin", 409);
        const hace = a.visto ? Date.now() - Date.parse(a.visto) : Infinity;
        if (hace < (b.forzar === true ? 20000 : a.error || !a.leido ? 30 * 60000 : 3 * 3600000)) return json(req, { ok: true, reciente: true });
        try {
          const texto = await descargar(a.url, a.origen);
          await admin.from("agendas").update({ visto: ahora() }).eq("user_id", uid);
          return json(req, { ok: true, origen: a.origen, texto });
        } catch (e) {
          if (e instanceof Aviso) await admin.from("agendas").update({ visto: ahora(), error: e.codigo }).eq("user_id", uid);
          throw e;
        }
      }
      case "guardar": {
        if (!a) throw new Aviso("sin", 409);
        /* Un calendario vacío no borra nada: a Garmin le falla a veces */
        const r = b.vacio === true ? { cambios: 0, entrenos: 0 } : await guardarPlan(uid, a.origen, b);
        await admin.from("agendas").update({ leido: ahora(), entrenos: r.entrenos, error: b.vacio === true ? "vacio" : null }).eq("user_id", uid);
        return json(req, { ok: true, ...r });
      }
      case "quitar": {   /* se borran el enlace y los entrenos sin hacer; los hechos se quedan */
        const { error } = await admin.from("calendario").delete().eq("user_id", uid).not("origen", "is", null).is("actividad", null);
        falla("quitar entrenos", error);
        const { error: e2 } = await admin.from("agendas").delete().eq("user_id", uid); falla("quitar enlace", e2);
        return json(req, { ok: true });
      }
    }
    throw new Aviso("raro");
  } catch (e) {
    if (!(e instanceof Aviso)) console.error(e);
    return json(req, { error: e instanceof Aviso ? e.codigo : "guardar" }, e instanceof Aviso ? e.status : 500);
  }
});
