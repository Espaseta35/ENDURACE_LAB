// ENDURACE LAB · Pagos de LAB PRO con Stripe (Checkout y portal de cliente).
// Se despliega en Supabase → Edge Functions → «pagos» con «Verify JWT» DESACTIVADO
// («plazas» la puede consultar cualquiera; el resto comprueba la sesión del usuario a mano).
// Secretos (Edge Functions → Secrets):
//   STRIPE_SECRET_KEY        sk_test_… para probar (no cobra nada) · sk_live_… para cobrar de verdad
//   STRIPE_PRICE_MENSUAL     price_… (6,99 €/mes)
//   STRIPE_PRICE_ANUAL       price_… (49 €/año)
//   STRIPE_PRICE_FUNDADOR    price_… (29 €/año, 10 plazas hasta el 31-ene-2027)
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
import Stripe from "npm:stripe@14.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const stripe = new Stripe((Deno.env.get("STRIPE_SECRET_KEY") || "").trim(), { apiVersion: "2024-06-20", httpClient: Stripe.createFetchHttpClient() });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const WEB = "https://www.endurace-lab.com";
const ORIGENES = ["https://www.endurace-lab.com", "https://endurace-lab.com"];
const PRECIO: Record<string, string> = {
  mensual: (Deno.env.get("STRIPE_PRICE_MENSUAL") || "").trim(),
  anual: (Deno.env.get("STRIPE_PRICE_ANUAL") || "").trim(),
  fundador: (Deno.env.get("STRIPE_PRICE_FUNDADOR") || "").trim(),
};
const PLAZAS_FUNDADOR = 10;
const FUNDADOR_HASTA = "2027-01-31";   /* último día para hacerse fundador (hora de España) */
const fundadorAbierto = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) <= FUNDADOR_HASTA;
const VIVOS = ["active", "trialing", "past_due"];

const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
};
const json = (req: Request, cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
class Aviso extends Error { constructor(m: string, public status = 400) { super(m); } }

async function fundadoresOcupados() {
  const { count } = await admin.from("suscripciones").select("user_id", { count: "exact", head: true }).eq("plan", "fundador").in("estado", VIVOS);
  return count || 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Método no permitido" }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* cuerpo vacío */ }
  try {
    if (b.accion === "plazas") return json(req, { fundador: fundadorAbierto() ? Math.max(0, PLAZAS_FUNDADOR - await fundadoresOcupados()) : 0, total: PLAZAS_FUNDADOR, hasta: FUNDADOR_HASTA, abierto: fundadorAbierto() });

    if (!Deno.env.get("STRIPE_SECRET_KEY")) throw new Aviso("Los pagos aún no están configurados.", 503);
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const user = u?.user;
    if (!user) throw new Aviso("Entra en tu cuenta para continuar.", 401);
    const { data: sus } = await admin.from("suscripciones").select("*").eq("user_id", user.id).maybeSingle();

    switch (b.accion) {
      case "estado":
        return json(req, { suscripcion: sus || null });

      case "checkout": {
        const plan = String(b.plan || "");
        if (!PRECIO[plan]) throw new Aviso("Plan no válido.");
        if (sus && VIVOS.includes(sus.estado)) throw new Aviso("Ya tienes LAB PRO. Puedes cambiar de plan desde «Gestionar mi suscripción».", 409);
        if (plan === "fundador" && !fundadorAbierto()) throw new Aviso("La oferta de fundador terminó el 31 de enero. Puedes elegir el plan mensual o el anual.", 409);
        if (plan === "fundador" && await fundadoresOcupados() >= PLAZAS_FUNDADOR) throw new Aviso("Las plazas de fundador se han agotado. Puedes elegir el plan mensual o el anual.", 409);
        const s = await stripe.checkout.sessions.create({
          mode: "subscription",
          line_items: [{ price: PRECIO[plan], quantity: 1 }],
          client_reference_id: user.id,
          ...(sus?.stripe_customer ? { customer: sus.stripe_customer } : { customer_email: user.email }),
          subscription_data: { metadata: { user_id: user.id, plan } },
          metadata: { user_id: user.id, plan },
          allow_promotion_codes: true,
          locale: "es",
          consent_collection: { terms_of_service: "required" },
          custom_text: { terms_of_service_acceptance: { message: `Acepto las [condiciones de LAB PRO](${WEB}/condiciones#lab-pro) y pido que el servicio empiece ya, sabiendo que así pierdo el derecho de desistimiento.` } },
          success_url: `${WEB}/mi-cuenta?pago=ok#ajustes`,
          cancel_url: `${WEB}/pro?pago=cancelado#precios`,
        });
        return json(req, { url: s.url });
      }

      case "portal": {
        if (!sus?.stripe_customer) throw new Aviso("No tienes ninguna suscripción de pago.", 404);
        const p = await stripe.billingPortal.sessions.create({ customer: sus.stripe_customer, return_url: `${WEB}/mi-cuenta#ajustes`, locale: "es" });
        return json(req, { url: p.url });
      }
    }
    throw new Aviso("Acción desconocida.");
  } catch (e) {
    const s = e instanceof Aviso ? e.status : 500;
    if (!(e instanceof Aviso)) console.error(e);
    return json(req, { error: e instanceof Aviso ? e.message : "No se ha podido conectar con el sistema de pago. Inténtalo de nuevo." }, s);
  }
});
