// ENDURACE LAB · Activa y desactiva LAB PRO cuando Stripe avisa de un pago o una cancelación.
// Se despliega en Supabase → Edge Functions → «stripe-webhook» (desactiva «Verify JWT»: quien llama es Stripe).
// Secretos necesarios (Edge Functions → Secrets):
//   STRIPE_SECRET_KEY      sk_live_… (o sk_test_… para probar)
//   STRIPE_WEBHOOK_SECRET  whsec_…   (lo da Stripe al crear el webhook)
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY ya existen en todas las funciones.
import Stripe from "npm:stripe@14.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20", httpClient: Stripe.createFetchHttpClient() });
const cripto = Stripe.createSubtleCryptoProvider();
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

/* Pone o quita PRO en app_metadata (el usuario no puede tocarlo desde el navegador) */
async function marcar(userId: string, activo: boolean, extra: Record<string, unknown> = {}) {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) throw new Error("Usuario no encontrado: " + userId);
  const app = { ...(data.user.app_metadata || {}), ...extra, plan: activo ? "pro" : "free" };
  const r = await admin.auth.admin.updateUserById(userId, { app_metadata: app });
  if (r.error) throw r.error;
}
const vivo = (s: string) => ["active", "trialing", "past_due"].includes(s);

Deno.serve(async (req) => {
  const firma = req.headers.get("stripe-signature");
  const cuerpo = await req.text();
  let ev: Stripe.Event;
  try {
    ev = await stripe.webhooks.constructEventAsync(cuerpo, firma!, Deno.env.get("STRIPE_WEBHOOK_SECRET")!, undefined, cripto);
  } catch (e) {
    return new Response("Firma no válida", { status: 400 });
  }
  try {
    if (ev.type === "checkout.session.completed") {
      const s = ev.data.object as Stripe.Checkout.Session;
      const userId = s.client_reference_id;
      if (!userId) return new Response("Sin usuario (client_reference_id)", { status: 200 });
      /* Guardar el id del usuario en la suscripción para reconocer sus avisos futuros */
      if (s.subscription) await stripe.subscriptions.update(String(s.subscription), { metadata: { user_id: userId } });
      await marcar(userId, true, { stripe_customer: s.customer, stripe_subscription: s.subscription });
    } else if (ev.type === "customer.subscription.updated" || ev.type === "customer.subscription.deleted") {
      const sub = ev.data.object as Stripe.Subscription;
      const userId = sub.metadata?.user_id;
      if (userId) await marcar(userId, ev.type === "customer.subscription.updated" && vivo(sub.status), { pro_hasta: sub.current_period_end });
    }
    return new Response("ok", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("Error", { status: 500 });   // Stripe reintentará
  }
});
