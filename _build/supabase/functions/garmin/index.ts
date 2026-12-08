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

/* ---------- Avisos de Garmin (desconexión y cambio de permisos) ---------- */
async function aviso(cuerpo: any) {
  for (const d of cuerpo.deregistrations || []) if (d.userId) await admin.from("garmin_conexiones").delete().eq("garmin_user_id", d.userId);
  for (const p of cuerpo.userPermissionsChange || []) if (p.userId) await admin.from("garmin_conexiones").update({ permisos: p.permissions || [] }).eq("garmin_user_id", p.userId);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json(req, { error: "JSON no válido" }, 400); }
  try {
    if (b.deregistrations || b.userPermissionsChange) { await aviso(b); return json(req, { ok: true }); }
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
        return json(req, { ok: true, permisos: per.datos?.permissions || [] });
      }
      case "estado": {
        const { data: c } = await admin.from("garmin_conexiones").select("permisos, actualizado").eq("user_id", user.id).maybeSingle();
        return json(req, { conectado: !!c, permisos: c?.permisos || [] });
      }
      case "enviar": {
        const fecha = String(b.fecha || "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Aviso("Fecha no válida.");
        const w = revisar(b.workout);
        const tk = await tokenDe(user.id);
        const cr = await garmin(tk, "POST", "/workoutportal/workout/v2", w);
        if (!cr.ok) { console.error("crear", cr.status, JSON.stringify(cr.datos).slice(0, 500)); throw new Aviso(mensajeGarmin(cr.status), cr.status === 400 ? 400 : 502); }
        const workoutId = cr.datos?.workoutId;
        const pr = await garmin(tk, "POST", "/training-api/schedule/", { workoutId, date: fecha });
        if (!pr.ok) { console.error("programar", pr.status, JSON.stringify(pr.datos).slice(0, 300)); throw new Aviso("El entreno está en tu biblioteca de Garmin, pero no he podido ponerlo en el calendario. " + mensajeGarmin(pr.status), 502); }
        return json(req, { ok: true, workoutId, scheduleId: pr.datos?.scheduleId ?? pr.datos });
      }
      case "desconectar": {
        try { const tk = await tokenDe(user.id); await garmin(tk, "DELETE", "/partner-gateway/rest/user/registration"); } catch (_) { /* ya estaba desconectado en Garmin */ }
        await admin.from("garmin_conexiones").delete().eq("user_id", user.id);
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
