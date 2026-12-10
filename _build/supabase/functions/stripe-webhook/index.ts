// ENDURACE LAB · Activa y desactiva LAB PRO cuando Stripe avisa de un pago, un cambio o una baja,
// y guarda la suscripción en la tabla «suscripciones» (plan, estado, renovación, baja programada).
// Se despliega en Supabase → Edge Functions → «stripe-webhook» (desactiva «Verify JWT»: quien llama es Stripe).
// Secretos necesarios (Edge Functions → Secrets):
//   STRIPE_SECRET_KEY      sk_test_… para probar · sk_live_… para cobrar
//   STRIPE_WEBHOOK_SECRET  whsec_…   (lo da Stripe al crear el webhook)
//   STRIPE_PRICE_MENSUAL, STRIPE_PRICE_ANUAL, STRIPE_PRICE_FUNDADOR (los mismos que la función «pagos»)
// Eventos que hay que marcar en Stripe: checkout.session.completed, customer.subscription.updated,
// customer.subscription.deleted
import Stripe from "npm:stripe@14.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const stripe = new Stripe((Deno.env.get("STRIPE_SECRET_KEY") || "").trim(), { apiVersion: "2024-06-20", httpClient: Stripe.createFetchHttpClient() });
const cripto = Stripe.createSubtleCryptoProvider();
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const PLANES: Record<string, string> = {
  [(Deno.env.get("STRIPE_PRICE_MENSUAL") || "").trim()]: "mensual",
  [(Deno.env.get("STRIPE_PRICE_ANUAL") || "").trim()]: "anual",
  [(Deno.env.get("STRIPE_PRICE_FUNDADOR") || "").trim()]: "fundador",
};
const vivo = (s: string) => ["active", "trialing", "past_due"].includes(s);

/* Pone o quita PRO en app_metadata (el usuario no puede tocarlo desde el navegador).
   Un PRO regalado a mano (pro_origen: manual) no se toca al terminar una suscripción. */
async function marcar(userId: string, activo: boolean) {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) throw new Error("Usuario no encontrado: " + userId);
  const app: Record<string, unknown> = { ...(data.user.app_metadata || {}) };
  if (!activo && app.pro_origen === "manual") return;
  app.plan = activo ? "pro" : "free";
  if (activo) { app.pro_origen = "stripe"; delete app.pro_hasta; }
  const r = await admin.auth.admin.updateUserById(userId, { app_metadata: app });
  if (r.error) throw r.error;
}

/* Guarda (o actualiza) la suscripción y deja PRO según su estado */
async function guardar(sub: Stripe.Subscription, userIdExtra?: string | null) {
  const userId = sub.metadata?.user_id || userIdExtra;
  if (!userId) { console.error("Suscripción sin usuario", sub.id); return; }
  const price = sub.items?.data?.[0]?.price?.id || "";
  const plan = PLANES[price] || sub.metadata?.plan || "mensual";
  const fila = {
    user_id: userId, plan, estado: sub.status,
    stripe_customer: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    stripe_subscription: sub.id,
    renueva: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
    cancela_al_final: !!sub.cancel_at_period_end,
    actualizado: new Date().toISOString(),
  };
  const { error } = await admin.from("suscripciones").upsert(fila, { onConflict: "user_id" });
  if (error) throw error;
  await marcar(userId, vivo(sub.status));
}

Deno.serve(async (req) => {
  const firma = req.headers.get("stripe-signature");
  const cuerpo = await req.text();
  let ev: Stripe.Event;
  try {
    ev = await stripe.webhooks.constructEventAsync(cuerpo, firma!, (Deno.env.get("STRIPE_WEBHOOK_SECRET") || "").trim(), undefined, cripto);
  } catch (_) {
    return new Response("Firma no válida", { status: 400 });
  }
  try {
    if (ev.type === "checkout.session.completed") {
      const s = ev.data.object as Stripe.Checkout.Session;
      const userId = s.client_reference_id || s.metadata?.user_id;
      if (!userId || !s.subscription) return new Response("Sin usuario o sin suscripción", { status: 200 });
      let sub = await stripe.subscriptions.retrieve(String(s.subscription));
      /* Pagos hechos con enlaces antiguos: guardar el usuario en la suscripción para sus avisos futuros */
      if (!sub.metadata?.user_id) sub = await stripe.subscriptions.update(sub.id, { metadata: { ...sub.metadata, user_id: userId } });
      await guardar(sub, userId);
    } else if (ev.type === "customer.subscription.updated" || ev.type === "customer.subscription.deleted" || ev.type === "customer.subscription.created") {
      await guardar(ev.data.object as Stripe.Subscription);
    }
    return new Response("ok", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("Error", { status: 500 });   // Stripe reintentará
  }
});
