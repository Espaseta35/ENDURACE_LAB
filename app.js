/* Formato app en el móvil (≤820 px) y en la app instalada. El <head> de cada página pone html.app.
   Monta la barra de arriba, la barra de abajo y la hoja «Más» en cualquier página;
   en el laboratorio, además, cada herramienta se abre a pantalla completa. */
(() => {
  if (!document.documentElement.classList.contains("app")) return;
  const q = s => document.querySelector(s), qa = s => document.querySelectorAll(s);
  /* Idioma: las páginas en inglés viven en /en/ */
  const EN = document.documentElement.lang === "en", L = (es, en) => EN ? en : es, P = EN ? "/en" : "";
  const rutaI = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") || "/";
  const otroIdioma = EN ? (rutaI.replace(/^\/en(\/|$)/, "/") || "/") : /^\/(vacio|herramientas|404|(ritmo|planes|carreras|puertos)(\/.*)?)$/.test(rutaI) ? "/en/" : "/en" + rutaI;
  const ruta = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
  const pagina = ruta.split("/").pop();
  const svg = (p, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${extra}>${p}</svg>`;

  // dónde estamos: pestaña marcada, título y adónde vuelve la flecha
  const CALC = { "calculadora-ritmo-maraton": "Predictor", "calculadora-zonas-entrenamiento": "Zonas", "calculadora-nutricion-carrera": "Nutrición", "cuenta-atras-carrera": "Cuenta atrás", "calculadora-ritmo-tiempo": "Ritmo y tiempo", "calculadora-vo2max": "VO2máx", "calculadora-tiempo-triatlon": "Triatlón" };
  let tab = "", titulo = "", vuelve = "";
  /* Con sesión iniciada, la barra de abajo es la de tu app: Hoy · Calendario · Entrenar · Progreso · Tú */
  const SES = (() => { try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } })();
  const tabSes = () => { const h = location.hash.slice(1); return pagina === "hoy" ? "hoy" : pagina === "progreso" ? "pro" : pagina === "entreno" ? "cal" : pagina === "rodillo" ? "ent" : pagina === "entrenos" ? (h === "cal" ? "cal" : "ent") : pagina === "mi-cuenta" && h === "graficos" ? "pro" : ""; };
  const tituloEnt = () => location.hash === "#cal" ? L("Calendario", "Calendar") : L("Entrenar", "Train");
  if (pagina === "hoy") { tab = "hoy"; titulo = L("Hoy", "Today"); }
  else if (pagina === "progreso") { tab = "cuenta"; titulo = L("Progreso", "Progress"); }
  else if (pagina === "entreno") { tab = "entrenos"; titulo = L("Entreno", "Workout"); vuelve = "/entrenos#cal"; }
  else if (pagina === "rodillo") { tab = "entrenos"; titulo = L("Rodillo", "Indoor trainer"); vuelve = "/entrenos"; }
  else if (pagina === "laboratorio") tab = "lab";
  else if (CALC[pagina]) { tab = "lab"; titulo = CALC[pagina]; vuelve = "/laboratorio"; }
  else if (pagina === "blog") tab = "blog";
  else if (/\/blog\//.test(ruta)) { tab = "blog"; titulo = "Blog"; vuelve = "/blog"; }
  else if (/^\/(carreras|ritmo|planes|puertos)(\/|$)/.test(ruta)) {   /* solo en español: título corto, y la flecha vuelve a su lista */
    const s = ruta.split("/")[1]; tab = s === "planes" ? "entrenos" : "lab"; titulo = { carreras: "Carreras", ritmo: "Ritmos", planes: "Planes", puertos: "Puertos" }[s]; vuelve = pagina ? `/${s}/` : "/laboratorio";
  }
  else if (pagina === "mi-cuenta") { tab = "cuenta"; titulo = "Mi cuenta"; }
  else if (pagina === "entrenos") { tab = "entrenos"; titulo = SES ? tituloEnt() : "Entrenos"; }
  else if (pagina === "fuerza") { tab = "entrenos"; titulo = L("Fuerza", "Strength"); vuelve = "/entrenos#planes"; }
  else if (pagina === "grupo") { tab = "entrenos"; titulo = L("Entreno del grupo", "Group workout"); vuelve = "/entrenos"; }
  else if (pagina === "garmin") { tab = "entrenos"; titulo = "Garmin"; vuelve = "/entrenos"; }
  else {
    const NOM = { sobre: L("Sobre mí", "About me"), "como-funciona": L("Cómo funciona", "How it works"), pro: "LAB PRO", privacidad: "Privacidad", "aviso-legal": "Aviso legal", condiciones: "Condiciones", entrenadores: L("Entrenadores", "Coaches"), entrenador: L("Entrenadores", "Coaches"), baja: L("Correo del lunes", "Monday email") };
    titulo = NOM[pagina] || (document.title.split("|")[0] || "").trim().slice(0, 22); vuelve = "/laboratorio";
  }

  // barras
  document.body.insertAdjacentHTML("afterbegin", `<header class="app-bar">
    <a class="app-brand" href="${P}/" aria-label="ENDURACE LAB, web"><img src="/logo.svg" alt="" width="30" height="30"><span>ENDURACE<span class="orange">_LAB</span></span></a>
    <button class="app-back" type="button" aria-label="${L("Volver", "Back")}" hidden>${svg('<path d="M15 5l-7 7 7 7"/>', ' width="22" height="22" stroke-width="2.2"')}<span>${L("Volver", "Back")}</span></button>
    <p class="app-title" aria-live="polite"></p>
    ${tab === "cuenta" ? "" : `<a class="app-user" href="${P}/mi-cuenta" aria-label="${L("Mi cuenta", "My account")}">${svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', ' width="22" height="22"')}</a>`}
  </header>`);
  const cur = t => t === tab ? ' aria-current="page"' : "";
  if (SES) { tab = tabSes() || tab; document.body.insertAdjacentHTML("beforeend", `<nav class="tabbar" aria-label="${L("Tu app", "Your app")}">
    <a href="${P}/hoy" data-tab="hoy"${cur("hoy")}>${svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>')}<span>${L("Hoy", "Today")}</span></a>
    <a href="${P}/entrenos#cal" data-tab="cal"${cur("cal")}>${svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>')}<span>${L("Calendario", "Calendar")}</span></a>
    <a href="${P}/entrenos#planes" data-tab="ent"${cur("ent")}>${svg('<path d="M4 18h3l3-12 4 16 3-8h3"/>')}<span>${L("Entrenar", "Train")}</span></a>
    <a href="${P}/progreso" data-tab="pro"${cur("pro")}>${svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')}<span>${L("Progreso", "Progress")}</span></a>
    <button type="button" data-tab="mas" aria-haspopup="dialog" aria-expanded="false">${svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>')}<span>${L("Tú", "You")}</span></button>
  </nav>
  <div class="sheet-bg" hidden></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="${L("Tú", "You")}" hidden>
    <span class="sheet-grip" aria-hidden="true"></span>
    <a href="${P}/mi-cuenta#resumen">${L("Mi cuenta", "My account")}</a><a href="${P}/mi-cuenta#datos">${L("Mis datos", "My data")}</a><a href="${P}/mi-cuenta#calendario">${L("Objetivos", "Goals")}</a><a href="${P}/mi-cuenta#historial">${L("Historial", "History")}</a><a href="${P}/entrenos#reloj">${L("Conexiones", "Connections")}</a><a href="${P}/mi-cuenta#ajustes">${L("Ajustes", "Settings")}</a>
    <a href="${P}/laboratorio">${L("Herramientas", "Tools")}</a><a href="${P}/laboratorio#informe">${L("Añadir datos", "Add data")}</a><a href="${P}/blog">Blog</a><a href="${P}/">${L("Web de ENDURACE LAB", "ENDURACE LAB website")}</a>
    <a href="${otroIdioma}" hreflang="${EN ? "es" : "en"}" lang="${EN ? "es" : "en"}" data-idioma="${EN ? "es" : "en"}">${EN ? "Español" : "English"}</a>
    <button type="button" class="sheet-salir" data-app-salir>${L("Cerrar sesión", "Log out")}</button>
    <p class="sheet-legal"><a href="${P}/privacidad">${L("Privacidad", "Privacy")}</a> · <a href="${P}/aviso-legal">${L("Aviso legal", "Legal notice")}</a> · <a href="${P}/condiciones">${L("Condiciones", "Terms")}</a></p>
  </div>`);
    addEventListener("hashchange", () => { const t = tabSes(); if (pagina === "entrenos") q(".app-title").textContent = tituloEnt(); qa(".tabbar [data-tab]").forEach(a => a.dataset.tab === t ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); });
    document.addEventListener("click", async e => { if (!(e.target.closest && e.target.closest("[data-app-salir]"))) return;
      try { if (window.Cuenta && Cuenta.salir) await Cuenta.salir(); else Object.keys(localStorage).filter(k => /^sb-.+-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); localStorage.removeItem("endurace-foto"); } catch (_) {}
      location.href = P + "/"; });
  } else document.body.insertAdjacentHTML("beforeend", `<nav class="tabbar" aria-label="${L("Navegación de la app", "App navigation")}">
    <a href="${P}/laboratorio" data-tab="lab"${cur("lab")}>${svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>')}<span>Lab</span></a>
    <a href="${P}/entrenos" data-tab="entrenos"${cur("entrenos")}>${svg('<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6l1-4h4l1 4M9 18l1 4h4l1-4M12 10v2l1.5 1.5"/>')}<span>${L("Entrenos", "Workouts")}</span></a>
    <a href="${P}/blog" data-tab="blog"${cur("blog")}>${svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 14h8M8 18h5"/>')}<span>Blog</span></a>
    <a href="${P}/mi-cuenta" data-tab="cuenta"${cur("cuenta")}>${svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>')}<span>${L("Cuenta", "Account")}</span></a>
    <button type="button" data-tab="mas" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg><span>${L("Más", "More")}</span></button>
  </nav>
  <div class="sheet-bg" hidden></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="${L("Más", "More")}" hidden>
    <span class="sheet-grip" aria-hidden="true"></span>
    <a href="${P}/">${L("Web de ENDURACE LAB", "ENDURACE LAB website")}</a><a href="${P}/pro">LAB PRO</a><a href="${P}/como-funciona">${L("Cómo funciona", "How it works")}</a><a href="${P}/sobre#calella">${L("Proyecto Calella", "Project Calella")}</a><a href="${P}/sobre">${L("Sobre mí", "About me")}</a>
    <a href="https://www.instagram.com/endurace_lab/" target="_blank" rel="noopener">Instagram</a><a href="mailto:info@endurace-lab.com">${L("Contacto", "Contact")}</a>
    <a href="${otroIdioma}" hreflang="${EN ? "es" : "en"}" lang="${EN ? "es" : "en"}" data-idioma="${EN ? "es" : "en"}">${EN ? "Español" : "English"}</a>
    <p class="sheet-legal"><a href="${P}/privacidad">${L("Privacidad", "Privacy")}</a> · <a href="${P}/aviso-legal">${L("Aviso legal", "Legal notice")}</a> · <a href="${P}/condiciones">${L("Condiciones", "Terms")}</a><br>${L("La información de esta web no sustituye una valoración médica ni nutricional.", "The information on this website does not replace a medical or nutrition assessment.")}</p>
  </div>`);

  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-idioma]"); if (a) try { localStorage.setItem("endurace-idioma", a.dataset.idioma); } catch (_) {} });
  const body = document.body, back = q(".app-back"), tit = q(".app-title"), marca = q(".app-brand");
  const cabecera = (t, conVuelta) => { tit.textContent = t; back.hidden = !conVuelta; marca.hidden = conVuelta || !!t; };

  // hoja «Más»
  const hoja = q(".sheet"), fondo = q(".sheet-bg"), mas = q('.tabbar [data-tab="mas"]');
  const cierra = () => { hoja.hidden = fondo.hidden = true; mas.setAttribute("aria-expanded", "false"); mas.focus(); };
  mas.addEventListener("click", () => { hoja.hidden = fondo.hidden = false; mas.setAttribute("aria-expanded", "true"); hoja.querySelector("a").focus(); });
  fondo.addEventListener("click", cierra);
  addEventListener("keydown", e => { if (e.key === "Escape" && !hoja.hidden) cierra(); });

  // páginas normales: flecha a la sección de la que cuelgan (o atrás si venías de ella)
  if (pagina !== "laboratorio") {
    cabecera(titulo, !!vuelve);
    const ancla = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (ancla) { requestAnimationFrame(() => ancla.scrollIntoView({ behavior: "instant" })); addEventListener("load", () => setTimeout(() => ancla.scrollIntoView({ behavior: "instant" }), 50), { once: true }); }
    back.addEventListener("click", () => {
      let ref = ""; try { ref = new URL(document.referrer).origin === location.origin ? document.referrer : ""; } catch (e) {}
      if (ref && history.length > 1) history.back(); else location.href = vuelve;
    });
    return;
  }

  /* ===== Laboratorio ===== */
  const TABS = ["informe", "predictor", "zonas", "nutricion", "cuenta", "ritmo", "vo2", "tri"];
  const NOMBRE = { informe: "Informe", predictor: "Predictor", zonas: "Zonas", nutricion: "Nutrición", cuenta: "Cuenta atrás", ritmo: "Ritmo y tiempo", vo2: "VO2máx", tri: "Triatlón" };
  const ICONO = {
    informe: '<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>',
    predictor: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    zonas: '<path d="M20.8 8.6a5 5 0 0 0-8.8-3.2 5 5 0 0 0-8.8 3.2c0 5.4 8.8 11 8.8 11s8.8-5.6 8.8-11z"/><path d="M6 12h3l1.5-3 3 6 1.5-3h3"/>',
    nutricion: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    cuenta: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    ritmo: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>',
    vo2: '<path d="M12 3c-4 4-6 7-6 10a6 6 0 0 0 12 0c0-3-2-6-6-10z"/><path d="M9 14h6M12 11v6"/>',
    tri: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-7h5l3 7M10 10l2 7M14 6h3"/>',
    editor: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6l1-4h4l1 4M9 18l1 4h4l1-4M12 10v2l1.5 1.5"/>'
  };
  qa(".tile").forEach(t => t.insertAdjacentHTML("afterbegin", `<span class="tile-ic" aria-hidden="true">${svg(ICONO[t.dataset.panel || t.dataset.ic] || "")}</span>`));
  /* En el móvil, las herramientas por grupos: tus datos · ¿cuánto harías? · prepara tu carrera */
  const ORDEN = { informe: 1, predictor: 3, ritmo: 4, vo2: 5, tri: 6, zonas: 8, nutricion: 9, cuenta: 10 };
  qa(".bento .tile").forEach(t => { if (ORDEN[t.dataset.panel]) t.style.order = ORDEN[t.dataset.panel]; });
  const bento = q(".bento");
  if (bento) [["Analiza tus datos", 0], ["¿Cuánto harías?", 2], ["Prepara tu carrera", 7]].forEach(([n, o]) => bento.insertAdjacentHTML("beforeend", `<p class="tile-grupo" style="order:${o}">${n}</p>`));

  // lo secundario, recogido
  qa(".tool-panel").forEach(p => {
    const nota = p.querySelector(".tool-note"), guia = p.querySelector(".tool-guide");
    if (!nota && !guia) return;
    const d = document.createElement("details");
    d.className = "app-fold";
    d.innerHTML = "<summary>Cómo se calcula</summary>";
    const c = document.createElement("div"); c.className = "app-fold-c";
    if (nota) c.append(nota);
    if (guia) c.append(guia);
    d.append(c); p.append(d);
  });
  const sw = q(".splits-wrap");
  if (sw) {
    const d = document.createElement("details");
    d.className = "app-fold";
    d.innerHTML = "<summary>Tus pasos intermedios</summary>";
    sw.querySelector(".ctl-label")?.remove();
    sw.before(d); d.append(sw);
  }

  function pinta(k) {
    const abierta = TABS.includes(k);
    body.classList.toggle("app-open", abierta);
    cabecera(abierta ? NOMBRE[k] : "", abierta);
    if (abierta) showPanel(k);
    else {
      TABS.forEach(t => { q("#p-" + t).hidden = true; q("#t-" + t).setAttribute("aria-selected", "false"); });
      q("#out").hidden = true;
    }
    scrollTo(0, 0);
  }
  function abre(k) { history.pushState({ app: 1 }, "", "#" + k); pinta(k); }
  function inicio() {
    if (history.state && history.state.app) history.back();
    else { history.replaceState(null, "", location.pathname + location.search); pinta(""); }
  }
  document.addEventListener("click", e => {
    const t = e.target.closest(".tile");
    if (!t || !t.dataset.panel) return;
    e.stopPropagation();
    abre(t.dataset.panel);
  }, true);
  addEventListener("hashchange", e => { e.stopImmediatePropagation(); pinta(location.hash.slice(1)); }, true);
  addEventListener("popstate", () => pinta(location.hash.slice(1)));
  back.addEventListener("click", inicio);
  q('.tabbar [data-tab="lab"]') && q('.tabbar [data-tab="lab"]').addEventListener("click", e => { e.preventDefault(); if (body.classList.contains("app-open")) inicio(); else scrollTo({ top: 0, behavior: "smooth" }); });

  const k0 = window.__h0 || "";
  if (TABS.includes(k0)) { history.replaceState(null, "", location.pathname + location.search + "#" + k0); pinta(k0); }
  else { history.replaceState(null, "", location.pathname + location.search); pinta(""); }
})();
