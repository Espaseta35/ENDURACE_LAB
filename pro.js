/* Página LAB PRO: precios y compra.
   Con los pagos apagados (pagos.js → activo: false y sin ?pagos=1) el botón apunta en la lista de interesados.
   Con los pagos visibles, lleva al pago de Stripe (función «pagos») ligado a tu cuenta. */
(() => {
  const $ = s => document.querySelector(s);
  const P = window.ENDURACE_PAGOS || {}, C = window.Cuenta;
  const PRECIO = { mensual: ["6,99 €", "/ mes", "Sin permanencia · cancela cuando quieras"], anual: ["49 €", "/ año", "Equivale a 4,08 € al mes"] };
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
    $("#pro-estado").textContent = activo ? "" : "· PRÓXIMAMENTE";
    if (esPro) {
      ["#cta-pro", "#cta-fund"].forEach(id => { const b = $(id); b.textContent = "Ya eres LAB PRO ✓"; b.href = "mi-cuenta#ajustes"; });
      $("#cta-gratis").textContent = "Ir a mi panel ↗"; $("#cta-gratis").href = "mi-cuenta";
      return;
    }
    if (sesion) { $("#cta-gratis").textContent = "Tu plan actual"; $("#cta-gratis").href = "mi-cuenta"; }
    ["#cta-pro", "#cta-fund"].forEach(id => {
      const b = $(id);
      if (!sesion) { b.href = "mi-cuenta?modo=crear&volver=pro"; b.textContent = activo ? (id === "#cta-pro" ? "Crea tu cuenta y hazte PRO ↗" : "Quiero ser fundador ↗") : "Avísame cuando esté ↗"; return; }
      b.href = "#";
      if (activo) { b.textContent = id === "#cta-pro" ? (enPrueba ? "Mantén LAB PRO ↗" : "Hazte PRO ↗") : "Quiero ser fundador ↗"; return; }
      b.textContent = (sesion.user_metadata && sesion.user_metadata.perfil && sesion.user_metadata.perfil.interesPro) ? "¡Apuntado! Te avisaré ✓" : "Avísame cuando esté ↗";
    });
  }
  document.querySelectorAll(".billing-btn").forEach(b => b.addEventListener("click", () => { per = b.dataset.p; pintar(); }));

  if (activo && sesion && !esPro) $("#pro-check").hidden = false;
  if (activo && P.prueba) {
    const av = document.createElement("p");
    av.className = "pro-prueba";
    av.innerHTML = "<b>Modo de prueba:</b> paga con la tarjeta <b>4242 4242 4242 4242</b>, cualquier fecha futura y cualquier CVC. No se cobra nada.";
    $("#cta-msg").before(av);
  }

  /* Plazas de fundador que quedan */
  if (activo && window.Pagos) Pagos.plazas().then(r => {
    const box = $("#cta-fund") && $("#cta-fund").previousElementSibling && $("#cta-fund").previousElementSibling.querySelector("p:not(.plan-kicker)");
    if (box && r) box.innerHTML = r.fundador > 0 ? `Solo hasta el 31 de enero: <b>quedan ${r.fundador} de ${r.total}</b> plazas. Mantienes ese precio mientras sigas suscrito.` : r.abierto === false ? "La oferta de fundador ha terminado." : "Las 10 plazas de fundador se han agotado.";
    if (r && r.fundador <= 0 && !esPro) { const f = $("#cta-fund"); f.textContent = "Agotado"; f.setAttribute("aria-disabled", "true"); f.style.pointerEvents = "none"; f.style.opacity = ".5"; }
  }).catch(() => {});

  ["#cta-pro", "#cta-fund"].forEach(id => $(id).addEventListener("click", async e => {
    if (esPro || !sesion) return;
    e.preventDefault();
    if (activo) {
      if (!$("#pro-acepto").checked) { msg().textContent = "Marca la casilla de las condiciones para continuar al pago."; $("#pro-check").scrollIntoView({ block: "center" }); return; }
      const plan = id === "#cta-fund" ? "fundador" : $(id).dataset.pro, b = $(id);
      b.setAttribute("aria-busy", "true"); msg().textContent = "Abriendo el pago seguro de Stripe…";
      try { await Pagos.checkout(plan); } catch (err) { msg().textContent = String(err); b.removeAttribute("aria-busy"); }
      return;
    }
    /* Pagos apagados: apuntarse a la lista de interesados (queda en tu perfil) */
    if (!C || !C.activo) return;
    try {
      const d = await C.datos();
      if (!d.interesPro) await C.guardarDatos({ ...d, interesPro: new Date().toISOString() });
      document.querySelectorAll("#cta-pro,#cta-fund").forEach(b => b.textContent = "¡Apuntado! Te avisaré ✓");
      msg().textContent = "Te avisaré por correo en cuanto LAB PRO esté disponible, con el precio de fundador.";
    } catch (err) { console.error(err); msg().textContent = C.mensaje(err); }
  }));

  const q = new URLSearchParams(location.search).get("pago");
  if (q === "cancelado") msg().textContent = "Has cancelado el pago. No se ha cobrado nada.";

  pintar();
})();
