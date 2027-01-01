// @ts-nocheck
// ENDURACE LAB · Correo semanal (domingo por la tarde): los entrenos de la semana que viene, cómo ha ido esta y, con LAB PRO, tu estado.
// La función se sigue llamando «correo-lunes» porque así está puesta en Supabase y en el enlace de baja de cada correo.
// Se despliega en Supabase → Edge Functions → «correo-lunes» con «Verify JWT» DESACTIVADO.
// Acciones: enviar (solo la base de datos, con la clave que ella misma guarda) · baja y alta (con el código que va en cada correo).
// Secretos (Edge Functions → Secrets):
//   RESEND_API_KEY     re_… de resend.com (dominio endurace-lab.com verificado)
//   MAIL_FROM          opcional; por defecto «ENDURACE LAB <avisos@endurace-lab.com>»
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const env = (k) => (Deno.env.get(k) || "").trim();
const FUNCION = `${env("SUPABASE_URL")}/functions/v1/correo-lunes`;
const MAX = 90;            // Resend gratis tiene un tope al día: si algún domingo hay más, se avisa en los registros
const PAUSA = 600;         // milisegundos entre correos

/* <nucleo> · cálculos y texto del correo, sin red (se prueba aparte) */
const WEB = "https://www.endurace-lab.com";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const iso = d => d.toISOString().slice(0, 10), dia = f => new Date(f + "T12:00:00Z");
const masDias = (f, n) => { const d = dia(f); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const lunesDe = f => masDias(f, -((dia(f).getUTCDay() + 6) % 7));
/* La semana que enseña el correo (su lunes): de viernes a domingo, la que viene; el resto de días, la actual. Si aún queda carrera esta semana, la actual */
const semanaDe = (hoy, f) => { const esta = lunesDe(hoy), sig = lunesDe(masDias(hoy, 3)); return f && f > hoy && f < sig ? esta : sig; };
const difDias = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);
const hm = m => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + String(m % 60).padStart(2, "0") : ""}` : `${m} min`; };
const deporte = t => { t = String(t || "").toLowerCase(); return /swim|nata|pisc/.test(t) ? "swim" : /bik|cycl|cicl|ride|bici|rodillo/.test(t) ? "bike" : /run|carr|corr|trail|rodaje/.test(t) ? "run" : "otro"; };
const seg = t => { const p = String(t || "").trim().split(":").map(Number); return p.length === 2 && p.every(x => !isNaN(x)) ? p[0] * 60 + p[1] : 0; };

/* El historial guardado en la cuenta (archivos e Intervals) y lo del reloj, juntos y sin repetir: igual que leerCSV y cargar en analisis.js.
   Si se cambia allí, hay que cambiarlo aquí: el correo y Progreso tienen que dar los mismos números. */
function leerCSV(txt) {
  const filas = []; let r = [], c = "", q = false; txt = String(txt || "");
  for (let i = 0; i < txt.length; i++) { const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { r.push(c); c = ""; } else if (ch === "\n") { r.push(c); filas.push(r); r = []; c = ""; } else if (ch !== "\r") c += ch; }
  if (c || r.length) { r.push(c); filas.push(r); }
  if (filas.length < 2) return [];
  const h = filas[0].map(x => x.trim().toLowerCase()), k = n => h.indexOf(n), num = v => parseFloat(String(v || "").replace(",", ".")) || 0;
  return filas.slice(1).filter(r => r.length > 2).map(r => ({ fecha: String(r[k("workoutday")] || "").slice(0, 10), deporte: deporte(r[k("workouttype")] + " " + r[k("title")]), segundos: num(r[k("timetotalinhours")]) * 3600, metros: num(r[k("distanceinmeters")]),
    fc_media: num(r[k("heartrateaverage")]), potencia: num(r[k("poweraverage")]), tss: num(r[k("tss")]) })).filter(a => /^\d{4}-\d{2}-\d{2}$/.test(a.fecha) && a.segundos > 0);
}
function juntar(csv, reloj, desde) {
  const S = leerCSV(csv).filter(a => a.fecha >= desde), rod = a => String(a.id || "").startsWith("rodillo-");
  for (const g of reloj || []) {
    if (!(g.segundos > 0)) continue; const t = deporte(g.deporte);
    const igual = S.find(x => x.fecha === g.fecha && x.deporte === t && Math.abs(x.segundos - g.segundos) <= 180 && !(rod(x) && rod({ id: g.summary_id })));
    if (igual) igual.id = g.summary_id; else S.push({ fecha: g.fecha, deporte: t, segundos: g.segundos, metros: g.metros || 0, fc_media: g.fc_media || 0, potencia: g.potencia || 0, tss: 0, id: g.summary_id });
  }
  return S;
}
/* Carga de una actividad: las mismas cuentas que analisis.js */
function carga(a, p) {
  if (a.tss > 0) return a.tss;
  const h = (a.segundos || 0) / 3600, t = deporte(a.deporte), km = (a.metros || 0) / 1000, max = +p.fcmax, rep = +p.fcrep, um = seg(p.umbral), ftp = +p.ftp;
  let IF = 0;
  if (t === "bike" && a.potencia > 0 && ftp) IF = a.potencia / ftp;
  else if (a.fc_media > 0 && max && rep && max - rep > 40) IF = (a.fc_media - rep) / (.88 * (max - rep));
  else if (t === "run" && km > 0 && um) IF = um / (h * 3600 / km);
  if (IF > 0) { IF = Math.min(1.15, Math.max(.4, IF)); return h * IF * IF * 100; }
  return h * ({ run: 60, bike: 50, swim: 55, otro: 35 }[t]);
}
/* Frescura de hoy (forma menos fatiga), la misma que sale en Hoy y en Progreso; null si hay menos de 3 semanas de datos */
function frescura(acts, p, hoy) {
  const S = acts.filter(a => a.segundos > 0 && a.fecha <= hoy).sort((x, y) => x.fecha.localeCompare(y.fecha));
  if (S.length < 6 || difDias(S[0].fecha, hoy) < 21) return null;
  const ini = S[0].fecha, d = {}; S.forEach(a => { d[a.fecha] = (d[a.fecha] || 0) + carga(a, p); });
  let ctl = 0, atl = 0; for (const f in d) if (f < masDias(ini, 28)) ctl += d[f] / 28; atl = ctl;
  for (let f = ini; f <= hoy; f = masDias(f, 1)) { const x = d[f] || 0; ctl += (x - ctl) / 42; atl += (x - atl) / 7; }
  return { ctl, atl, tsb: Math.round(ctl) - Math.round(atl) };
}
const T = {
  es: {
    dias: ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"], semana: (i, N) => `SEMANA ${i} DE ${N}`, tit: "Tu semana", titV: "La semana que viene", libre: "Esta semana no tienes entrenos en el plan. Descansa o muévete suave.", libreV: "La semana que viene no tienes entrenos en el plan. Descansa o muévete suave.",
    faltan: d => d === 0 ? "es hoy" : d === 1 ? "es mañana" : d < 14 ? `faltan ${d} días` : `faltan ${Math.floor(d / 7)} semanas`, estaSemana: "Tu carrera es esta semana. El trabajo ya está hecho.", estaSemanaV: "Tu carrera es la semana que viene. El trabajo ya está hecho.", tras: n => `${n}: ¡ya está! Ahora toca recuperar unos días. Cuando quieras, pon la fecha de la siguiente.`,
    sinPlan: "Aún no tienes un plan guardado. Con la fecha de tu carrera, salen todas las semanas hasta la meta.", hacer: "Hacer mi plan", ver: "Ver mi plan", cal: "Esto es lo que tienes en tu calendario.", calVacio: "Esta semana aún no hay entrenos en tu calendario.", calVacioV: "Aún no hay entrenos en tu calendario para la semana que viene.", verCal: "Ver mi calendario",
    pasada: "LA SEMANA PASADA", pasadaV: "ESTA SEMANA", hechos: (a, b) => `Entrenos previstos: ${a} de ${b} hechos.`, sumaste: (n, m) => `${n === 1 ? "1 actividad" : `${n} actividades`} y ${m} en total.`, nada: "No me ha llegado ninguna actividad. Si has descansado, bien; si no, revisa que tu reloj siga conectado.",
    estado: "TU ESTADO", num: (a, b, c) => `Forma ${a} · Fatiga ${b} · Frescura ${c}`, est: t => t < -30 ? ["Fatiga muy alta", "Haz 1 o 2 días suaves o de descanso antes de la próxima sesión dura.", "#ff5a4e"] : t < -10 ? ["Cargando", "Estás construyendo forma: mantén el plan y cuida sueño y comida.", "#ffb347"] : t <= 5 ? ["Equilibrado", "Buen momento para tu sesión clave de la semana.", "#5fd38d"] : t <= 25 ? ["Fresco", "Ideal para competir o hacer un test.", "#5aa9ff"] : ["Muy descansado", "Si no tienes carrera cerca, toca volver a cargar poco a poco.", "#9a968f"],
    asunto: (n, z, d, c) => `Tu semana: ${n === 1 ? "1 entreno" : `${n} entrenos`}${z ? ` y ${z} de fuerza` : ""}${d == null ? "" : c ? ", y tu carrera" : d < 14 ? ` · faltan ${d} días` : ` · faltan ${Math.floor(d / 7)} semanas`}`, asunto0: "Tu semana en ENDURACE LAB",
    pie: "Te llega porque lo activaste en tu cuenta de ENDURACE LAB. Es una guía, no la supervisión de un entrenador: si algo te duele, para.", baja: "Dejar de recibirlo", priv: "Privacidad",
  },
  en: {
    dias: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"], semana: (i, N) => `WEEK ${i} OF ${N}`, tit: "Your week", titV: "Next week", libre: "No sessions in your plan this week. Rest or move easy.", libreV: "No sessions in your plan next week. Rest or move easy.",
    faltan: d => d === 0 ? "it's today" : d === 1 ? "it's tomorrow" : d < 14 ? `${d} days to go` : `${Math.floor(d / 7)} weeks to go`, estaSemana: "Your race is this week. The work is done.", estaSemanaV: "Your race is next week. The work is done.", tras: n => `${n}: done! Now take a few days to recover. Whenever you like, add the date of the next one.`,
    sinPlan: "You don't have a saved plan yet. Add your race date and you get every week up to the finish line.", hacer: "Make my plan", ver: "See my plan", cal: "This is what you have in your calendar.", calVacio: "There are no workouts in your calendar this week yet.", calVacioV: "There are no workouts in your calendar for next week yet.", verCal: "See my calendar",
    pasada: "LAST WEEK", pasadaV: "THIS WEEK", hechos: (a, b) => `Planned sessions: ${a} of ${b} done.`, sumaste: (n, m) => `${n === 1 ? "1 activity" : `${n} activities`}, ${m} in total.`, nada: "I haven't received any activity. If you rested, great; if not, check your watch is still connected.",
    estado: "YOUR STATUS", num: (a, b, c) => `Fitness ${a} · Fatigue ${b} · Freshness ${c}`, est: t => t < -30 ? ["Very high fatigue", "Take 1 or 2 easy or rest days before your next hard session.", "#ff5a4e"] : t < -10 ? ["Loading", "You're building fitness: stick to the plan and look after your sleep and food.", "#ffb347"] : t <= 5 ? ["Balanced", "A good moment for your key session of the week.", "#5fd38d"] : t <= 25 ? ["Fresh", "Ideal for racing or a test.", "#5aa9ff"] : ["Very rested", "If you have no race coming up, it's time to build load again, little by little.", "#9a968f"],
    asunto: (n, z, d, c) => `Your week: ${n === 1 ? "1 session" : `${n} sessions`}${z ? ` and ${z} strength` : ""}${d == null ? "" : c ? ", and your race" : d < 14 ? ` · ${d} days to go` : ` · ${Math.floor(d / 7)} weeks to go`}`, asunto0: "Your week at ENDURACE LAB",
    pie: "You get this because you turned it on in your ENDURACE LAB account. It's a guide, not a coach's supervision: if something hurts, stop.", baja: "Stop receiving it", priv: "Privacy",
  },
};
/* plan = { n, f, N, L: [[fecha, deporte, nombre, minutos, detalle, semana, rol], …] } · acts = entrenos ya juntos · cal = filas de calendario (de la semana pasada a la que viene) · pro = tiene LAB PRO */
function componer({ hoy, plan, acts, cal, perfil, pro, idioma, token }) {
  const t = T[idioma] || T.es, lun = semanaDe(hoy, plan && plan.f), v = lun > hoy, dom = masDias(lun, 6), ant = masDias(lun, -7), base = idioma === "en" ? WEB + "/en" : WEB;
  const L = plan && Array.isArray(plan.L) ? plan.L.filter(x => Array.isArray(x) && /^\d{4}-\d{2}-\d{2}$/.test(x[0])) : [], conPlan = !!(plan && plan.f && plan.f >= (v ? lun : hoy) && L.length), tras = !!(plan && plan.f && !conPlan && plan.f >= ant && plan.f <= hoy);
  const sem = conPlan ? L.filter(x => x[0] >= lun && x[0] <= dom) : [], d = conPlan ? difDias(hoy, plan.f) : null, wk = sem.length ? sem[0][5] : 0, enSem = conPlan && plan.f <= dom, tit = v ? t.titV : t.tit;
  /* Sin plan hasta la carrera: lo que haya en el calendario (lo que se ha puesto la persona o su entrenador) */
  const C = conPlan ? [] : (cal || []).filter(x => x.deporte !== "REST"), semC = C.filter(x => x.fecha >= lun && x.fecha <= dom).map(x => [x.fecha, x.deporte, x.nombre || "", x.minutos || 0, String(x.desglose || "").slice(0, 160), 0, ""]), conCal = C.length > 0;
  const enlaceBaja = `${base}/baja?t=${encodeURIComponent(token || "")}`;
  const H = [], P = [];   /* html y texto */
  const eti = x => `<p style="margin:26px 0 8px;color:#6f6b64;font-size:11px;font-weight:700;letter-spacing:.14em">${x}</p>`;
  const tabla = X => {
      H.push(`<table role="presentation" width="100%" style="border-collapse:collapse">${X.map(([f, , n, min, det, , rol], i) => { const w = (dia(f).getUTCDay() + 6) % 7, mismo = i && X[i - 1][0] === f;
        P.push(`${mismo ? "   " : t.dias[w]} ${n}${min && !/\d (h|min)/.test(n) ? ` (${hm(min)})` : ""}`);
        return `<tr><td style="width:52px;padding:12px 12px 12px 0;border-top:1px solid ${mismo ? "transparent" : "#e4e0d8"};vertical-align:top;color:#c8410b;font-weight:800;font-size:12px;letter-spacing:.04em">${mismo ? "" : t.dias[w] + `<br><span style="color:#161616;font-size:17px">${+f.slice(8)}</span>`}</td><td style="padding:12px 0;border-top:1px solid #e4e0d8;vertical-align:top;color:#161616"><b style="font-size:15px">${esc(n)}</b>${det ? `<br><span style="color:#6f6b64;font-size:13px;line-height:1.5">${esc(det)}</span>` : rol !== "carrera" && min && !/\d (h|min)/.test(n) ? `<br><span style="color:#6f6b64;font-size:13px">${hm(min)}</span>` : ""}</td></tr>`; }).join("")}</table>`);
  };
  if (conPlan) {
    if (wk) { H.push(eti(t.semana(wk, plan.N)).replace("26px", "0")); P.push(t.semana(wk, plan.N)); }
    H.push(`<h1 style="font-size:26px;line-height:1.15;margin:0 0 6px;color:#161616">${tit}</h1><p style="margin:0 0 18px;color:#46433e">${esc(plan.n)} · ${enSem ? (v ? t.estaSemanaV : t.estaSemana) : t.faltan(d)}</p>`);
    P.push(`${plan.n} · ${enSem ? (v ? t.estaSemanaV : t.estaSemana) : t.faltan(d)}`, "");
    if (sem.length) tabla(sem);
    else { H.push(`<p style="margin:0;color:#46433e">${v ? t.libreV : t.libre}</p>`); P.push(v ? t.libreV : t.libre); }
  } else if (conCal) {
    const x = (tras ? t.tras(plan.n) + " " : "") + (semC.length ? t.cal : v ? t.calVacioV : t.calVacio); H.push(`<h1 style="font-size:26px;line-height:1.15;margin:0 0 6px;color:#161616">${tit}</h1><p style="margin:0 0 18px;color:#46433e;line-height:1.6">${esc(x)}</p>`); P.push(x, ""); if (semC.length) tabla(semC);
  } else { H.push(`<h1 style="font-size:26px;line-height:1.15;margin:0 0 10px;color:#161616">${tit}</h1><p style="margin:0;color:#46433e;line-height:1.6">${tras ? esc(t.tras(plan.n)) : t.sinPlan}</p>`); P.push(tras ? t.tras(plan.n) : t.sinPlan); }
  const [bot, ir] = conPlan ? [t.ver, "planes"] : conCal ? [t.verCal, "cal"] : [t.hacer, "planes"];
  H.push(`<p style="margin:22px 0 0"><a href="${base}/entrenos#${ir}" style="background:#ff5b1f;color:#0b0b0b;text-decoration:none;font-weight:700;padding:13px 20px;border-radius:999px;display:inline-block">${bot}</a></p>`); P.push("", `${bot}: ${base}/entrenos#${ir}`);

  const A = (acts || []).filter(a => a.segundos > 0), S = A.filter(a => a.fecha >= ant && a.fecha < lun);
  if (A.length) {
    const pl = L.filter(x => x[0] >= ant && x[0] < lun && deporte(x[1]) !== "otro" && x[6] !== "carrera"), libres = S.map(a => a.fecha + deporte(a.deporte));
    const plC = pl.length ? [] : C.filter(x => x.fecha >= ant && x.fecha < lun && deporte(x.deporte) !== "otro");
    let ok = 0; plC.forEach(x => { const k = libres.indexOf(x.fecha + deporte(x.deporte)); if (x.actividad || k >= 0) ok++; if (k >= 0) libres.splice(k, 1); }); pl.forEach(x => { const k = libres.indexOf(x[0] + deporte(x[1])); if (k >= 0) { ok++; libres.splice(k, 1); } });
    const txt = S.length ? `${pl.length + plC.length ? t.hechos(ok, pl.length + plC.length) + " " : ""}${t.sumaste(S.length, hm(S.reduce((s, a) => s + a.segundos, 0) / 60))}` : t.nada;
    H.push(eti(v ? t.pasadaV : t.pasada), `<p style="margin:0;color:#46433e;line-height:1.6">${txt}</p>`); P.push("", v ? t.pasadaV : t.pasada, txt);
    const e = pro ? frescura(A, perfil || {}, hoy) : null;
    if (e) { const [a, b, c] = t.est(e.tsb), nums = t.num(Math.round(e.ctl), Math.round(e.atl), (e.tsb > 0 ? "+" : e.tsb < 0 ? "−" : "") + Math.abs(e.tsb)); H.push(eti(t.estado), `<p style="margin:0;color:#161616;font-size:18px;font-weight:700"><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${c};margin-right:8px"></span>${a}</p><p style="margin:6px 0 0;color:#46433e;line-height:1.6">${b}</p><p style="margin:6px 0 0;color:#6f6b64;font-size:13px">${nums}</p>`); P.push("", t.estado, `${a}. ${b}`, nums); }
  }
  const pie = `<p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #e4e0d8;color:#6f6b64;font-size:12px;line-height:1.6">${t.pie}<br><a href="${enlaceBaja}" style="color:#46433e">${t.baja}</a> · <a href="${base}/privacidad#correo" style="color:#46433e">${t.priv}</a> · info@endurace-lab.com</p>`;
  P.push("", "—", t.pie, `${t.baja}: ${enlaceBaja}`);
  return {
    asunto: conPlan ? t.asunto(sem.filter(x => x[6] !== "carrera" && deporte(x[1]) !== "otro").length, sem.filter(x => deporte(x[1]) === "otro").length, d, enSem) : semC.length ? t.asunto(semC.filter(x => !/STRENGTH/.test(x[1])).length, semC.filter(x => /STRENGTH/.test(x[1])).length, null) : t.asunto0,
    html: `<!doctype html><html lang="${idioma}"><meta charset="utf-8"><meta name="color-scheme" content="light"><body style="margin:0;background:#f3f1ec"><div style="background:#f3f1ec;padding:28px 14px;font-family:Inter,Arial,sans-serif;font-size:15px"><div style="max-width:540px;margin:auto;background:#ffffff;border:1px solid #e4e0d8;border-radius:18px;padding:28px;color:#161616"><p style="margin:0 0 24px;font-weight:800;letter-spacing:.04em">ENDURACE<span style="color:#ff5b1f">_LAB</span></p>${H.join("")}${pie}</div></div></body></html>`,
    texto: P.join("\n"),
  };
}
/* </nucleo> */

const hoyMadrid = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const cors = { "Access-Control-Allow-Origin": WEB, "Access-Control-Allow-Headers": "content-type, x-clave", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (c, status = 200) => new Response(JSON.stringify(c), { status, headers: { ...cors, "Content-Type": "application/json" } });
const espera = ms => new Promise(r => setTimeout(r, ms));

async function resend(para, asunto, html, texto, token) {
  const clave = env("RESEND_API_KEY"); if (!clave) throw new Error("Falta el secreto RESEND_API_KEY");
  const headers = token ? { "List-Unsubscribe": `<${FUNCION}?t=${token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {};
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("MAIL_FROM") || "ENDURACE LAB <avisos@endurace-lab.com>", to: [para], reply_to: "info@endurace-lab.com", subject: asunto, html, text: texto, headers }) });
  if (!r.ok) { const e = new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`); e.tope = r.status === 429; throw e; }
}

async function mandarA(fila, hoy) {
  const { data } = await admin.auth.admin.getUserById(fila.user_id), u = data && data.user;
  if (!u || !u.email) return false;
  const m = u.app_metadata || {}, pro = m.plan === "pro" && (!m.pro_hasta || m.pro_hasta >= hoy);
  const desde = masDias(hoy, -400), lun = lunesDe(hoy);
  const [g, e, k] = await Promise.all([
    admin.from("garmin_actividades").select("summary_id,fecha,deporte,segundos,metros,fc_media,potencia").eq("user_id", u.id).gte("fecha", desde).order("fecha").limit(1000),
    admin.from("entrenos").select("csv").eq("user_id", u.id).maybeSingle(),
    admin.from("calendario").select("fecha,deporte,nombre,minutos,desglose,actividad").eq("user_id", u.id).gte("fecha", masDias(lun, -7)).lte("fecha", masDias(lun, 13)).order("fecha"),
  ]);
  const mal = g.error || e.error || k.error; if (mal) throw new Error("datos: " + mal.message);   /* mejor no mandarlo que mandarlo con números a medias */
  const c = componer({ hoy, plan: fila.plan, acts: juntar(e.data && e.data.csv, g.data, desde), cal: k.data, perfil: (u.user_metadata || {}).perfil, pro, idioma: fila.idioma || "es", token: fila.token });
  await resend(u.email, c.asunto, c.html, c.texto, fila.token);
  return true;
}

/* A Joan: si hay opiniones o fichas de entrenador esperando */
async function avisoPendientes() {
  const [o, d] = await Promise.all([admin.from("opiniones").select("user_id", { count: "exact", head: true }).eq("estado", "pendiente"), admin.from("captacion").select("entrenador", { count: "exact", head: true }).eq("directorio", true).eq("directorio_ok", false)]);
  const L = [o.count ? `${o.count} opinión(es) por revisar (tabla opiniones)` : "", d.count ? `${d.count} ficha(s) de entrenador por revisar (tabla captacion)` : ""].filter(Boolean);
  if (L.length) await resend("info@endurace-lab.com", "ENDURACE LAB: cosas por revisar", `<p>${L.join("<br>")}</p>`, L.join("\n"), "");
}

async function enviar(usuario) {
  const hoy = hoyMadrid(), lun = lunesDe(hoy);
  if (usuario) {       // prueba: a una sola persona, aunque no lo tenga activado
    const { data } = await admin.from("correo_semanal").select("user_id,plan,idioma,token").eq("user_id", usuario).maybeSingle();
    return { ok: await mandarA(data || { user_id: usuario, plan: null, idioma: "es", token: "" }, hoy) };
  }
  const { data: filas, error } = await admin.from("correo_semanal").select("user_id,plan,idioma,token").eq("activo", true).or(`enviado.is.null,enviado.lt.${lun}`).order("alta").limit(MAX + 1);
  if (error) throw error;
  let bien = 0, mal = 0;
  for (const f of filas.slice(0, MAX)) {
    try { if (await mandarA(f, hoy)) bien++; await admin.from("correo_semanal").update({ enviado: lun }).eq("user_id", f.user_id); }
    catch (e) { mal++; console.error("correo", e.message); if (e.tope) break; }
    await espera(PAUSA);
  }
  if (filas.length > MAX) console.warn("Hay más personas que el tope de hoy: toca ampliar Resend");
  await avisoPendientes().catch(e => console.error("aviso", e.message));
  return { ok: true, bien, mal };
}

async function cambiar(token, activo) {
  if (!/^[a-f0-9]{64}$/.test(token || "")) return json({ error: "Enlace no válido." }, 400);
  const { data, error } = await admin.from("correo_semanal").update({ activo }).eq("token", token).select("user_id");
  if (error) throw error;
  return data.length ? json({ ok: true, activo }) : json({ error: "Este enlace ya no sirve." }, 404);
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const t = new URL(req.url).searchParams.get("t");
  try {
    if (req.method === "POST" && t) return await cambiar(t, false);            // botón «Cancelar suscripción» del propio correo
    if (req.method !== "POST") return Response.redirect(`${WEB}/baja${t ? "?t=" + encodeURIComponent(t) : ""}`, 302);
    const b = JSON.parse((await req.text()).slice(0, 2000) || "{}");
    if (b.accion === "baja" || b.accion === "alta") return await cambiar(b.token, b.accion === "alta");
    if (b.accion === "enviar") {
      const { data } = await admin.from("ajustes").select("valor").eq("clave", "correo_clave").maybeSingle();
      if (!data || !data.valor || req.headers.get("x-clave") !== data.valor) return json({ error: "No autorizado" }, 401);
      return json(await enviar(b.usuario || null));
    }
    return json({ error: "Acción no válida." }, 400);
  } catch (e) { console.error(e); return json({ error: "Algo ha fallado." }, 500); }
});
