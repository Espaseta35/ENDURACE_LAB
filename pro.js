/* Página LAB PRO: precios y compra.
   Con los pagos apagados (pagos.js → activo: false y sin ?pagos=1) el botón apunta en la lista de interesados.
   Con los pagos visibles, lleva al pago de Stripe (función «pagos») ligado a tu cuenta. */
(() => {
  const $ = s => document.querySelector(s);
  const P = window.ENDURACE_PAGOS || {}, C = window.Cuenta;
  const EN = document.documentElement.lang === "en", L = (es, en) => EN ? en : es;
  const PRECIO = EN ? { mensual: ["€6.99", "/ month", "No commitment · cancel any time"], anual: ["€49", "/ year", "Works out at €4.08 a month"] }
    : { mensual: ["6,99 €", "/ mes", "Sin permanencia · cancela cuando quieras"], anual: ["49 €", "/ año", "Equivale a 4,08 € al mes"] };
  let per = "mensual";

  /* Sesión leída del navegador, sin cargar nada: id, correo y plan */
  const sesion = (() => {
    try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)), v = k && JSON.parse(localStorage.getItem(k)); return v && v.user ? v.user : null; } catch (e) { return null; }
  })();
  const am = (sesion && sesion.app_metadata) || {};
  const enPrueba = am.pro_origen === "prueba";
  const esPro = am.plan === "pro" && !enPrueba && (!am.pro_hasta || am.pro_hasta >= new Date().toISOString().slice(0, 10));
  const activo = !!P.visibles;
  const msg = () => $("#cta-msg");

  function pintar() {
    const [pr, pe, sub] = PRECIO[per];
    $("#pro-precio").textContent = pr; $("#pro-per").textContent = pe; $("#pro-sub").textContent = sub;
    $("#cta-pro").dataset.pro = per;
    document.querySelectorAll(".billing-btn").forEach(b => { const on = b.dataset.p === per; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
    $("#pro-estado").textContent = activo ? "" : L("· PRÓXIMAMENTE", "· COMING SOON");
    /* Con sesión, el botón de arriba lleva al plan en vez de a crear la cuenta */
    if (sesion && $("#pro-gratis")) { const b = $("#pro-gratis"); b.textContent = L("Hacer mi plan ↗", "Make my plan ↗"); b.href = "entrenos#planes"; b.hidden = false; b.dataset.donde = "plan"; if ($("#pro-cta-n")) $("#pro-cta-n").remove(); }
    if (esPro) {
      ["#cta-pro", "#cta-fund"].forEach(id => { const b = $(id); b.textContent = L("Ya eres LAB PRO ✓", "You're LAB PRO ✓"); b.href = "mi-cuenta#ajustes"; });
      $("#cta-gratis").textContent = L("Ir a mi panel ↗", "Go to my dashboard ↗"); $("#cta-gratis").href = "mi-cuenta";
      return;
    }
    if (sesion) { $("#cta-gratis").textContent = L("Tu plan actual", "Your current plan"); $("#cta-gratis").href = "mi-cuenta"; }
    ["#cta-pro", "#cta-fund"].forEach(id => {
      const b = $(id);
      if (!sesion) { b.href = "mi-cuenta?modo=crear&volver=pro"; b.textContent = activo ? (id === "#cta-pro" ? L("Crea tu cuenta y hazte PRO ↗", "Create your account and go PRO ↗") : L("Quiero ser fundador ↗", "I want to be a founder ↗")) : L("Avísame cuando esté ↗", "Let me know when it's ready ↗"); return; }
      b.href = "#";
      if (activo) { b.textContent = id === "#cta-pro" ? (enPrueba ? L("Mantén LAB PRO ↗", "Keep LAB PRO ↗") : L("Hazte PRO ↗", "Go PRO ↗")) : L("Quiero ser fundador ↗", "I want to be a founder ↗"); return; }
      b.textContent = (sesion.user_metadata && sesion.user_metadata.perfil && sesion.user_metadata.perfil.interesPro) ? L("¡Apuntado! Te avisaré ✓", "You're on the list ✓") : L("Avísame cuando esté ↗", "Let me know when it's ready ↗");
    });
  }
  document.querySelectorAll(".billing-btn").forEach(b => b.addEventListener("click", () => { per = b.dataset.p; pintar(); }));

  if (activo && sesion && !esPro) $("#pro-check").hidden = false;
  if (activo && P.prueba) {
    const av = document.createElement("p");
    av.className = "pro-prueba";
    av.innerHTML = L("<b>Modo de prueba:</b> paga con la tarjeta <b>4242 4242 4242 4242</b>, cualquier fecha futura y cualquier CVC. No se cobra nada.", "<b>Test mode:</b> pay with card <b>4242 4242 4242 4242</b>, any future date and any CVC. Nothing is charged.");
    $("#cta-msg").before(av);
  }

  /* Plazas de fundador que quedan */
  if (activo && window.Pagos) Pagos.plazas().then(r => {
    const box = $("#cta-fund") && $("#cta-fund").previousElementSibling && $("#cta-fund").previousElementSibling.querySelector("p:not(.plan-kicker)");
    if (box && r) box.innerHTML = r.fundador > 0 ? L(`Solo hasta el 31 de enero: <b>quedan ${r.fundador} de ${r.total}</b> plazas. Mantienes ese precio mientras sigas suscrito.`, `Only until 31 January: <b>${r.fundador} of ${r.total}</b> places left. You keep that price as long as you stay subscribed.`) : r.abierto === false ? L("La oferta de fundador ha terminado.", "The founder offer has ended.") : L("Las 10 plazas de fundador se han agotado.", "All 10 founder places are gone.");
    if (r && r.fundador <= 0 && !esPro) { const f = $("#cta-fund"); f.textContent = L("Agotado", "Sold out"); f.setAttribute("aria-disabled", "true"); f.style.pointerEvents = "none"; f.style.opacity = ".5"; }
  }).catch(() => {});

  ["#cta-pro", "#cta-fund"].forEach(id => $(id).addEventListener("click", async e => {
    if (esPro || !sesion) return;
    e.preventDefault();
    if (activo) {
      if (!$("#pro-acepto").checked) { msg().textContent = L("Marca la casilla de las condiciones para continuar al pago.", "Tick the terms box to continue to payment."); $("#pro-check").scrollIntoView({ block: "center" }); return; }
      const plan = id === "#cta-fund" ? "fundador" : $(id).dataset.pro, b = $(id);
      b.setAttribute("aria-busy", "true"); msg().textContent = L("Abriendo el pago seguro de Stripe…", "Opening Stripe secure payment…");
      try { await Pagos.checkout(plan); } catch (err) { msg().textContent = String(err); b.removeAttribute("aria-busy"); }
      return;
    }
    /* Pagos apagados: apuntarse a la lista de interesados (queda en tu perfil) */
    if (!C || !C.activo) return;
    try {
      const d = await C.datos();
      if (!d.interesPro) await C.guardarDatos({ ...d, interesPro: new Date().toISOString() });
      document.querySelectorAll("#cta-pro,#cta-fund").forEach(b => b.textContent = L("¡Apuntado! Te avisaré ✓", "You're on the list ✓"));
      msg().textContent = L("Te avisaré por correo en cuanto LAB PRO esté disponible, con el precio de fundador.", "I'll email you as soon as LAB PRO is available, with the founder price.");
    } catch (err) { console.error(err); msg().textContent = C.mensaje(err); }
  }));

  const q = new URLSearchParams(location.search).get("pago");
  if (q === "cancelado") msg().textContent = L("Has cancelado el pago. No se ha cobrado nada.", "You cancelled the payment. Nothing was charged.");

  pintar();
})();
