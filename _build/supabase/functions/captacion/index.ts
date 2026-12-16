// ENDURACE LAB · Captación de clientes para entrenadores: formulario público /c/<slug>.
// Se despliega en Supabase → Edge Functions → «captacion» con «Verify JWT» DESACTIVADO (la usa gente sin cuenta).
// Acciones: config (datos públicos del formulario) · visita (contador) · enviar (guarda la solicitud y manda los correos).
// Secretos (Edge Functions → Secrets):
//   TURNSTILE_SECRET   clave secreta del widget de Cloudflare Turnstile (la pública va en cuenta-config.js → turnstile)
//   RESEND_API_KEY     re_… de resend.com (dominio endurace-lab.com verificado)
//   IP_SALT            texto aleatorio largo (para guardar la IP solo como huella, nunca en claro)
//   MAIL_FROM          opcional; por defecto «ENDURACE LAB <avisos@endurace-lab.com>»
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const WEB = "https://www.endurace-lab.com";
const ORIGENES = ["https://www.endurace-lab.com", "https://endurace-lab.com"];
const CONSENTIMIENTO = "captacion-2026-12-16";
const MAX_POR_IP_HORA = 5;
const env = (k: string) => (Deno.env.get(k) || "").trim();

const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
};
const json = (req: Request, cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
class Aviso extends Error { constructor(m: string, public status = 400) { super(m); } }

/* Texto limpio: sin caracteres de control, recortado y con longitud máxima */
const txt = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const una = (v: unknown, ok: string[]) => { const t = txt(v, 60); return ok.includes(t) ? t : ""; };
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* Opciones fijas (las mismas que c.js) */
const DEPORTES = ["Triatlón", "Running", "Trail", "Ciclismo", "Natación", "Otro"];
const EXPERIENCIA = ["Empiezo ahora", "Menos de 2 años", "De 2 a 5 años", "Más de 5 años"];
const HORAS = ["Menos de 5 h", "De 5 a 8 h", "De 8 a 12 h", "Más de 12 h"];
const PRESUPUESTO = ["Menos de 50 €", "De 50 a 100 €", "De 100 a 150 €", "Más de 150 €", "Prefiero hablarlo"];
const CONOCIO = ["Instagram", "TikTok", "Recomendación", "Google", "Otro"];

async function huella(ip: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + env("IP_SALT")));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function formulario(slug: string) {
  if (!SLUG.test(slug)) throw new Aviso("Este formulario no existe.", 404);
  const { data } = await admin.from("captacion").select("entrenador,slug,nombre,titular,intro,foto,preguntas,aviso_email,activo").eq("slug", slug).maybeSingle();
  if (!data || !data.activo) throw new Aviso("Este formulario no existe o ya no está activo.", 404);
  return data;
}

async function turnstile(token: string, ip: string) {
  const secreto = env("TURNSTILE_SECRET");
  if (!secreto) throw new Aviso("El formulario aún no está configurado.", 503);
  if (!token) throw new Aviso("Falta la comprobación antispam. Recarga la página e inténtalo de nuevo.");
  const f = new FormData(); f.append("secret", secreto); f.append("response", token); if (ip) f.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: f }).then(r => r.json()).catch(() => ({ success: false }));
  if (!r.success) throw new Aviso("No hemos podido comprobar que no eres un robot. Recarga la página e inténtalo de nuevo.");
}

async function correo(para: string, asunto: string, html: string, responderA?: string) {
  const clave = env("RESEND_API_KEY"); if (!clave) { console.warn("Sin RESEND_API_KEY: no se manda el correo"); return; }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { "Authorization": `Bearer ${clave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("MAIL_FROM") || "ENDURACE LAB <avisos@endurace-lab.com>", to: [para], subject: asunto, html, ...(responderA ? { reply_to: responderA } : {}) }),
  });
  if (!r.ok) console.error("Resend", r.status, await r.text());
}

const marco = (cuerpo: string) => `<div style="background:#09090a;padding:28px 16px;font-family:Inter,Arial,sans-serif"><div style="max-width:520px;margin:auto;background:#141416;border:1px solid #2a2a2e;border-radius:16px;padding:28px;color:#f3f1ec">
  <p style="margin:0 0 18px;font-weight:800;letter-spacing:.04em">ENDURACE<span style="color:#ff5b1f">_LAB</span></p>${cuerpo}</div></div>`;
const fila = (k: string, v: string) => v ? `<tr><td style="padding:6px 12px 6px 0;color:#8d8b86;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:6px 0;color:#f3f1ec">${esc(v)}</td></tr>` : "";

async function enviar(req: Request, b: any) {
  const ip = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (txt(b.web, 100)) return { ok: true };                       // honeypot: solo lo rellenan los bots
  const f = await formulario(txt(b.slug, 40));
  await turnstile(txt(b.token, 2048), ip);
  const d = b.datos || {};
  const fila_ = {
    entrenador: f.entrenador,
    nombre: txt(d.nombre, 120), email: txt(d.email, 254).toLowerCase(), contacto: txt(d.contacto, 120),
    edad: Number.isInteger(+d.edad) && +d.edad >= 10 && +d.edad <= 100 ? +d.edad : null,
    deporte: una(d.deporte, DEPORTES), objetivo: txt(d.objetivo, 1000), prueba: txt(d.prueba, 200),
    fecha_prueba: /^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha_prueba || "")) ? d.fecha_prueba : null,
    experiencia: una(d.experiencia, EXPERIENCIA), horas: una(d.horas, HORAS), lesiones: txt(d.lesiones, 1000),
    presupuesto: una(d.presupuesto, PRESUPUESTO), conocio: una(d.conocio, CONOCIO),
    utm: Object.fromEntries(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].map(k => [k, txt((b.utm || {})[k], 100)]).filter(([, v]) => v)),
    referrer: txt(b.referrer, 300), consentimiento: CONSENTIMIENTO,
  };
  if (fila_.nombre.length < 2) throw new Aviso("Escribe tu nombre.");
  if (!EMAIL.test(fila_.email)) throw new Aviso("Revisa tu email.");
  if (fila_.contacto.length < 3) throw new Aviso("Déjanos un teléfono o tu Instagram.");
  if (!fila_.deporte || !fila_.objetivo || !fila_.experiencia || !fila_.horas || !fila_.presupuesto) throw new Aviso("Faltan respuestas. Vuelve atrás y complétalas.");
  if (b.privacidad !== true) throw new Aviso("Tienes que aceptar la política de privacidad para enviar el formulario.");

  const ip_hash = await huella(ip);
  const hace1h = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await admin.from("solicitudes").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("creado", hace1h);
  if ((count || 0) >= MAX_POR_IP_HORA) throw new Aviso("Has enviado varias solicitudes seguidas. Inténtalo de nuevo dentro de un rato.", 429);
  const { count: rep } = await admin.from("solicitudes").select("id", { count: "exact", head: true }).eq("entrenador", f.entrenador).eq("email", fila_.email).gte("creado", hace1h);
  if (rep) return { ok: true, repetida: true };                  // ya la tenemos: no se duplica ni se manda otro correo

  /* Limpieza: las solicitudes que no acabaron en cliente se borran a los 12 meses (política de privacidad) */
  await admin.from("solicitudes").delete().neq("estado", "cliente").lt("creado", new Date(Date.now() - 365 * 864e5).toISOString());
  const { error } = await admin.from("solicitudes").insert({ ...fila_, ip_hash });
  if (error) { console.error(error); throw new Aviso("No se ha podido guardar. Inténtalo de nuevo en un momento.", 500); }

  /* Correos: al entrenador (aviso) y al deportista (confirmación). Si fallan, la solicitud ya está guardada. */
  let avisoA = f.aviso_email as string | null;
  if (!avisoA) { const { data } = await admin.auth.admin.getUserById(f.entrenador); avisoA = data?.user?.email || null; }
  const nom = esc(fila_.nombre.split(" ")[0]);
  const tareas = [];
  if (avisoA) tareas.push(correo(avisoA, `Nueva solicitud: ${fila_.nombre}`, marco(`<h1 style="font-size:22px;margin:0 0 6px">Nueva solicitud</h1>
    <p style="color:#c9c6c0;margin:0 0 18px">${esc(fila_.nombre)} ha rellenado tu formulario.</p>
    <table style="font-size:14px;border-collapse:collapse">${fila("Email", fila_.email)}${fila("Contacto", fila_.contacto)}${fila("Edad", fila_.edad ? String(fila_.edad) : "")}${fila("Deporte", fila_.deporte)}${fila("Objetivo", fila_.objetivo)}${fila("Prueba", [fila_.prueba, fila_.fecha_prueba].filter(Boolean).join(" · "))}${fila("Experiencia", fila_.experiencia)}${fila("Horas/semana", fila_.horas)}${fila("Lesiones", fila_.lesiones)}${fila("Presupuesto", fila_.presupuesto)}${fila("Nos conoció por", fila_.conocio)}${fila("Origen", fila_.utm.utm_source || "")}</table>
    <p style="margin:22px 0 0"><a href="${WEB}/entrenador#leads" style="background:#ff5b1f;color:#0b0b0b;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:999px;display:inline-block">Ver en mi panel</a></p>
    <p style="color:#8d8b86;font-size:12px;margin:18px 0 0">Responde a este correo para escribirle directamente.</p>`), fila_.email));
  tareas.push(correo(fila_.email, `Hemos recibido tu solicitud · ${f.nombre}`, marco(`<h1 style="font-size:22px;margin:0 0 10px">¡Gracias, ${nom}!</h1>
    <p style="color:#c9c6c0;margin:0 0 14px">${esc(f.nombre)} ha recibido tu solicitud y se pondrá en contacto contigo pronto.</p>
    <p style="color:#c9c6c0;margin:0 0 14px">Si quieres añadir algo, responde a este correo.</p>
    <p style="color:#8d8b86;font-size:12px;margin:18px 0 0">Recibes este correo porque has rellenado el formulario de ${esc(f.nombre)} en endurace-lab.com. Tus datos se tratan según la <a href="${WEB}/privacidad#captacion" style="color:#ff5b1f">política de privacidad</a>.</p>`), avisoA || undefined));
  await Promise.all(tareas);
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  let b: any = {}; try { const t = await req.text(); if (t.length > 20000) throw new Aviso("Demasiado largo.", 413); b = JSON.parse(t || "{}"); } catch (e) { return json(req, { error: e instanceof Aviso ? e.message : "Petición no válida." }, 400); }
  try {
    switch (b.accion) {
      case "config": {
        const f = await formulario(txt(b.slug, 40));
        return json(req, { nombre: f.nombre, titular: f.titular, intro: f.intro, foto: f.foto, preguntas: f.preguntas || null });
      }
      case "visita": {
        const f = await formulario(txt(b.slug, 40));
        await admin.rpc("sumar_visita", { e: f.entrenador, o: txt(b.origen, 60).toLowerCase() });
        return json(req, { ok: true });
      }
      case "enviar":
        return json(req, await enviar(req, b));
      default:
        throw new Aviso("Acción no válida.");
    }
  } catch (e) {
    if (e instanceof Aviso) return json(req, { error: e.message }, e.status);
    console.error(e); return json(req, { error: "Algo ha fallado. Inténtalo de nuevo en un momento." }, 500);
  }
});
