// ENDURACE LAB · Rodillo: guarda en tu cuenta una sesión hecha en el rodillo de la web como una actividad más.
// - Va a garmin_actividades (resumen) y garmin_detalles (gráficas), igual que las de Garmin, para que salga en tu calendario,
//   en la página del entreno, en tu informe y en el panel de tu entrenador.
// - Si la sesión era un entreno de tu calendario (o ese día tenías uno de bici sin hacer), lo marca como hecho.
// Se despliega en Supabase → Edge Functions → «rodillo» con «Verify JWT» DESACTIVADO (la sesión se comprueba aquí).
// No necesita secretos propios: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ORIGENES = ["https://www.endurace-lab.com", "https://endurace-lab.com"];
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
};
const json = (req: Request, cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const num = (v: unknown, min: number, max: number): number | null => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
const ent = (v: unknown, min: number, max: number) => { const n = num(v, min, max); return n === null ? null : Math.round(n); };
const txt = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
/* Una serie: lista de números (o null) de la misma longitud que t, como mucho 600 puntos */
const serie = (v: unknown, n: number, min: number, max: number) => Array.isArray(v) && v.length === n ? v.map(x => x === null ? null : num(x, min, max)) : undefined;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  try {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const user = u?.user; if (!user) return json(req, { error: "Entra en tu cuenta para guardar." }, 401);
    const b = await req.json().catch(() => ({}));
    if (b.accion !== "guardar") return json(req, { error: "Acción desconocida." }, 400);
    const s = b.sesion || {};
    const inicio = num(s.inicio, Date.now() - 3 * 864e5, Date.now() + 864e5), segundos = ent(s.segundos, 60, 6 * 3600);
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(s.fecha || "")) ? String(s.fecha) : null;
    if (!inicio || !segundos || !fecha) return json(req, { error: "Sesión no válida." }, 400);
    const sid = `rodillo-${user.id.slice(0, 8)}-${Math.round(inicio / 1000)}`;
    const fila: Record<string, unknown> = {
      summary_id: sid, user_id: user.id, activity_id: sid, fecha, inicio: new Date(inicio).toISOString(), deporte: "INDOOR_CYCLING",
      nombre: txt(s.nombre, 120) || "Rodillo", segundos, metros: num(s.metros, 0, 300000), fc_media: ent(s.fc, 30, 230), fc_max: ent(s.fcMax, 30, 240),
      potencia: ent(s.potencia, 0, 2000), kcal: ent(s.kcal, 0, 10000), desnivel: num(s.desnivel, 0, 10000), dispositivo: "ENDURACE LAB · Rodillo",
      vel_media: num(s.velMedia, 0, 30), cad_media: num(s.cad, 0, 250), movimiento: segundos,
    };
    let { error } = await admin.from("garmin_actividades").upsert(fila, { onConflict: "summary_id" });
    if (error && /column/i.test(error.message || "")) { const { vel_media, cad_media, movimiento, ...basico } = fila; ({ error } = await admin.from("garmin_actividades").upsert(basico, { onConflict: "summary_id" })); }
    if (error) { console.error("actividad", error); return json(req, { error: "No se ha podido guardar." }, 500); }
    /* Gráficas */
    const S = b.series || {}, t = Array.isArray(S.t) ? S.t.slice(0, 600).map((x: unknown) => num(x, 0, 6 * 3600) ?? 0) : [];
    if (t.length > 1) {
      const n = t.length, series: Record<string, unknown> = { t };
      for (const [k, a, z] of [["d", 0, 300000], ["fc", 0, 240], ["v", 0, 30], ["alt", -500, 9000], ["pot", 0, 2500], ["cad", 0, 250]] as [string, number, number][]) { const v = serie(S[k], n, a, z); if (v) series[k] = v; }
      const { error: e2 } = await admin.from("garmin_detalles").upsert({ user_id: user.id, activity_id: sid, series }, { onConflict: "user_id,activity_id" });
      if (e2) console.error("detalle", e2);
    }
    /* El entreno del calendario que cumple: el que elegiste o, si no, el de bici de ese día sin hacer */
    let enlazado: number | null = null;
    const plan = ent(b.plan, 1, Number.MAX_SAFE_INTEGER);
    const { data: ya } = await admin.from("calendario").select("id").eq("actividad", sid).limit(1);
    if (ya?.length) enlazado = ya[0].id;
    else {
      let q = admin.from("calendario").select("id").eq("user_id", user.id).is("actividad", null);
      q = plan ? q.eq("id", plan) : q.eq("fecha", fecha).eq("deporte", "CYCLING");
      const { data: c } = await q.order("id").limit(1);
      if (c?.length) { await admin.from("calendario").update({ actividad: sid, actualizado: new Date().toISOString() }).eq("id", c[0].id); enlazado = c[0].id; }
    }
    return json(req, { ok: true, id: sid, enlazado });
  } catch (e) { console.error(e); return json(req, { error: "Error inesperado." }, 500); }
});
