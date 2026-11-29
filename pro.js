/* Página LAB PRO: precios y botón de compra.
   Con los pagos apagados (pagos.js → activo: false) el botón apunta en la lista de interesados.
   Con los pagos encendidos, lleva al enlace de pago de Stripe con el id del usuario
   (client_reference_id), para que la función de Supabase le active PRO al pagar. */
(() => {
  const $ = s => document.querySelector(s);
  const P = window.ENDURACE_PAGOS || {}, E = P.enlaces || {}, C = window.Cuenta;
  const PRECIO = { mensual: ["3,99 €", "/ mes", "Sin permanencia · cancela cuando quieras"], anual: ["29 €", "/ año", "Equivale a 2,42 € al mes"] };
  let per = "mensual";

  /* Sesión leída del navegador, sin cargar nada: id, correo y plan */
  const sesion = (() => {
    try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)), v = k && JSON.parse(localStorage.getItem(k)); return v && v.user ? v.user : null; } catch (e) { return null; }
  })();
  const esPro = !!(sesion && sesion.app_metadata && sesion.app_metadata.plan === "pro");
  const activo = !!(P.activo && (E["labpro-mensual"] || E["labpro-anual"] || E["labpro-fundador"]));

  function enlace(clave) {
    const url = E["labpro-" + clave];
    if (!url) return null;
    const u = new URL(url);
    u.searchParams.set("client_reference_id", sesion.id);
    if (sesion.email) u.searchParams.set("prefilled_email", sesion.email);
    return u.toString();
  }

  function pintar() {
    const [pr, pe, sub] = PRECIO[per];
    $("#pro-precio").textContent = pr; $("#pro-per").textContent = pe; $("#pro-sub").textContent = sub;
    $("#cta-pro").dataset.pro = per;
    document.querySelectorAll(".billing-btn").forEach(b => { const on = b.dataset.p === per; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
    $("#pro-estado").textContent = activo ? "" : "· PRÓXIMAMENTE";
    if (esPro) {
      ["#cta-pro", "#cta-fund"].forEach(id => { const b = $(id); b.textContent = "Ya eres LAB PRO ✓"; b.href = "mi-cuenta"; });
      $("#cta-gratis").textContent = "Ir a mi panel ↗"; $("#cta-gratis").href = "mi-cuenta";
      return;
    }
    if (sesion) { $("#cta-gratis").textContent = "Tu plan actual"; $("#cta-gratis").href = "mi-cuenta"; }
    ["#cta-pro", "#cta-fund"].forEach(id => {
      const b = $(id), clave = b.dataset.pro;
      if (!sesion) { b.href = "mi-cuenta?modo=crear&volver=pro"; b.textContent = activo ? (id === "#cta-pro" ? "Crea tu cuenta y hazte PRO ↗" : "Quiero ser fundador ↗") : "Avísame cuando esté ↗"; return; }
      if (activo && enlace(clave)) { b.href = enlace(clave); b.textContent = id === "#cta-pro" ? "Hazte PRO ↗" : "Quiero ser fundador ↗"; return; }
      b.href = "#"; b.textContent = (sesion.user_metadata && sesion.user_metadata.perfil && sesion.user_metadata.perfil.interesPro) ? "¡Apuntado! Te avisaré ✓" : "Avísame cuando esté ↗";
    });
  }

  document.querySelectorAll(".billing-btn").forEach(b => b.addEventListener("click", () => { per = b.dataset.p; pintar(); }));

  /* Con pagos activos hay que aceptar las condiciones y el inicio inmediato antes de pagar */
  if (activo && sesion && !esPro) $("#pro-check").hidden = false;

  /* Pagos apagados: apuntarse a la lista de interesados (queda en tu perfil) */
  ["#cta-pro", "#cta-fund"].forEach(id => $(id).addEventListener("click", async e => {
    if (esPro || !sesion) return;
    if (activo && enlace($(id).dataset.pro)) {
      if (!$("#pro-acepto").checked) { e.preventDefault(); $("#cta-msg").textContent = "Marca la casilla de las condiciones para continuar al pago."; $("#pro-check").scrollIntoView({ block: "center" }); }
      return;   /* deja seguir al enlace de Stripe */
    }
    e.preventDefault();
    const msg = $("#cta-msg");
    if (!C || !C.activo) return;
    try {
      const d = await C.datos();
      if (!d.interesPro) await C.guardarDatos({ ...d, interesPro: new Date().toISOString() });
      document.querySelectorAll("#cta-pro,#cta-fund").forEach(b => b.textContent = "¡Apuntado! Te avisaré ✓");
      msg.textContent = "Te avisaré por correo en cuanto LAB PRO esté disponible, con el precio de fundador.";
    } catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
  }));

  /* Vuelta desde Stripe: ?pago=ok */
  if (new URLSearchParams(location.search).get("pago") === "ok") {
    $("#cta-msg").textContent = "¡Gracias! Tu pago se ha completado. En unos segundos serás LAB PRO: cierra sesión y vuelve a entrar si aún no lo ves.";
  }

  pintar();
})();
