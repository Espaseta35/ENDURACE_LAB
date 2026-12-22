// ENDURACE LAB · Strava: conectar tu cuenta y subir las sesiones del rodillo con un toque.
// Se despliega en Supabase → Edge Functions → «strava» con «Verify JWT» ACTIVADO.
// Secretos (Edge Functions → Secrets):
//   STRAVA_CLIENT_ID      de tu app en https://www.strava.com/settings/api
//   STRAVA_CLIENT_SECRET  ídem (no sale nunca de aquí)
// En la app de Strava, «Authorization Callback Domain»: www.endurace-lab.com
// Tabla: _build/supabase.sql → strava_conexiones (sin políticas: solo esta función la lee).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CID = (Deno.env.get("STRAVA_CLIENT_ID") || "").trim(), SECRETO = (Deno.env.get("STRAVA_CLIENT_SECRET") || "").trim();
const VUELTA = "https://www.endurace-lab.com/rodillo";
const ORIGENES = ["https://www.endurace-lab.com", "https://endurace-lab.com"];
const cors = (req: Request) => { const o = req.headers.get("origin") || ""; return { "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" }; };
const json = (req: Request, cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
class Aviso extends Error { constructor(m: string, public status = 400) { super(m); } }

async function token(campos: Record<string, string>) {
  const r = await fetch("https://www.strava.com/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: CID, client_secret: SECRETO, ...campos }) });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) { console.error("token", r.status, JSON.stringify(t).slice(0, 300)); throw new Aviso("Strava no ha aceptado la conexión. Vuelve a conectar.", 502); }
  return t;
}
async function guardar(userId: string, t: Record<string, any>) {
  const fila: Record<string, unknown> = { user_id: userId, access_token: t.access_token, refresh_token: t.refresh_token, expira: new Date((t.expires_at || 0) * 1000).toISOString(), actualizado: new Date().toISOString() };
  if (t.athlete?.id) fila.athlete_id = String(t.athlete.id);
  const { error } = await admin.from("strava_conexiones").upsert(fila, { onConflict: "user_id" });
  if (error) { console.error("guardar", error); throw new Aviso("No he podido guardar la conexión.", 500); }
}
async function tokenDe(userId: string) {
  const { data: c } = await admin.from("strava_conexiones").select("*").eq("user_id", userId).maybeSingle();
  if (!c) throw new Aviso("Tu cuenta de Strava no está conectada.", 409);
  if (new Date(c.expira).getTime() - 300000 > Date.now()) return c.access_token as string;
  const t = await token({ grant_type: "refresh_token", refresh_token: c.refresh_token }); await guardar(userId, t); return t.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  try {
    if (!CID || !SECRETO) throw new Aviso("Falta configurar STRAVA_CLIENT_ID y STRAVA_CLIENT_SECRET en Supabase.", 500);
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const user = u?.user; if (!user) throw new Aviso("Entra en tu cuenta de ENDURACE LAB.", 401);
    const b = await req.json().catch(() => ({}));
    switch (b.accion) {
      case "estado": { const { data } = await admin.from("strava_conexiones").select("user_id").eq("user_id", user.id).maybeSingle(); return json(req, { conectado: !!data }); }
      case "url": {
        if (!/^[a-z0-9]{6,40}$/i.test(b.state || "")) throw new Aviso("Petición no válida.");
        const q = new URLSearchParams({ client_id: CID, redirect_uri: VUELTA, response_type: "code", approval_prompt: "auto", scope: "activity:write", state: b.state });
        return json(req, { url: "https://www.strava.com/oauth/authorize?" + q });
      }
      case "canjear": { if (!b.code || String(b.code).length > 200) throw new Aviso("Petición no válida."); await guardar(user.id, await token({ grant_type: "authorization_code", code: String(b.code) })); return json(req, { ok: true }); }
      case "subir": {
        const fit = String(b.fit || ""); if (!fit || fit.length > 8_000_000) throw new Aviso("Archivo no válido.");
        const bytes = Uint8Array.from(atob(fit), c => c.charCodeAt(0));
        if (bytes.length < 14 || String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) !== ".FIT") throw new Aviso("El archivo no es un .FIT.");
        const tk = await tokenDe(user.id), fd = new FormData();
        fd.append("file", new Blob([bytes], { type: "application/octet-stream" }), "rodillo.fit"); fd.append("data_type", "fit"); fd.append("trainer", "1");
        fd.append("name", String(b.nombre || "Rodillo").slice(0, 120)); fd.append("description", String(b.descripcion || "").slice(0, 500)); fd.append("external_id", "endurace-" + user.id.slice(0, 8) + "-" + Date.now());
        const r = await fetch("https://www.strava.com/api/v3/uploads", { method: "POST", headers: { Authorization: "Bearer " + tk }, body: fd });
        const d = await r.json().catch(() => ({}));
        if (r.status === 401) throw new Aviso("La conexión con Strava ha caducado. Vuelve a conectar.", 401);
        if (!r.ok) { console.error("subir", r.status, JSON.stringify(d).slice(0, 300)); throw new Aviso("Strava no ha aceptado el archivo.", 502); }
        return json(req, { ok: true, id: d.id ?? null });
      }
      case "desconectar": {
        try { const tk = await tokenDe(user.id); await fetch("https://www.strava.com/oauth/deauthorize", { method: "POST", headers: { Authorization: "Bearer " + tk } }); } catch (_) { /* ya no estaba */ }
        await admin.from("strava_conexiones").delete().eq("user_id", user.id);
        return json(req, { ok: true });
      }
    }
    throw new Aviso("Acción desconocida.");
  } catch (e) {
    const s = e instanceof Aviso ? e.status : 500; if (!(e instanceof Aviso)) console.error(e);
    return json(req, { error: e instanceof Aviso ? e.message : "Error inesperado." }, s);
  }
});
