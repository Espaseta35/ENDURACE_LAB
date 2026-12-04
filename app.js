/* Versión app del laboratorio (solo móvil): pantalla de herramientas, cada una a pantalla completa
   con botón de volver, secciones plegables, barra inferior y hoja «Más». */
(() => {
  if (!document.documentElement.classList.contains("app")) return;
  const q = s => document.querySelector(s), qa = s => document.querySelectorAll(s);
  const TABS = ["informe", "predictor", "zonas", "nutricion", "cuenta", "ritmo"];
  const NOMBRE = { informe: "Informe", predictor: "Predictor", zonas: "Zonas", nutricion: "Nutrición", cuenta: "Cuenta atrás", ritmo: "Ritmo y tiempo" };
  const ICONO = {
    informe: '<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>',
    predictor: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    zonas: '<path d="M20.8 8.6a5 5 0 0 0-8.8-3.2 5 5 0 0 0-8.8 3.2c0 5.4 8.8 11 8.8 11s8.8-5.6 8.8-11z"/><path d="M6 12h3l1.5-3 3 6 1.5-3h3"/>',
    nutricion: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    cuenta: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    ritmo: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>'
  };
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

  // iconos en las fichas
  qa(".tile").forEach(t => t.insertAdjacentHTML("afterbegin", `<span class="tile-ic" aria-hidden="true">${svg(ICONO[t.dataset.panel] || "")}</span>`));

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

  // navegación
  const body = document.body, back = q(".app-back"), titulo = q(".app-title"), marca = q(".app-brand");
  function pinta(k) {
    const abierta = TABS.includes(k);
    body.classList.toggle("app-open", abierta);
    back.hidden = !abierta; marca.hidden = abierta;
    titulo.textContent = abierta ? NOMBRE[k] : "";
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
    else { history.replaceState(null, "", location.pathname); pinta(""); }
  }
  document.addEventListener("click", e => {
    const t = e.target.closest(".tile");
    if (!t) return;
    e.stopPropagation();
    abre(t.dataset.panel);
  }, true);
  addEventListener("hashchange", e => { e.stopImmediatePropagation(); pinta(location.hash.slice(1)); }, true);
  addEventListener("popstate", () => pinta(location.hash.slice(1)));
  back.addEventListener("click", inicio);
  q('.tabbar [data-tab="lab"]').addEventListener("click", e => { e.preventDefault(); if (body.classList.contains("app-open")) inicio(); else scrollTo({ top: 0, behavior: "smooth" }); });

  const k0 = window.__h0 || "";
  if (TABS.includes(k0)) { history.replaceState(null, "", "#" + k0); pinta(k0); }
  else { history.replaceState(null, "", location.pathname); pinta(""); }

  // hoja «Más»
  const hoja = q(".sheet"), fondo = q(".sheet-bg"), mas = q('.tabbar [data-tab="mas"]');
  const cierra = () => { hoja.hidden = fondo.hidden = true; mas.setAttribute("aria-expanded", "false"); mas.focus(); };
  mas.addEventListener("click", () => { hoja.hidden = fondo.hidden = false; mas.setAttribute("aria-expanded", "true"); hoja.querySelector("a").focus(); });
  fondo.addEventListener("click", cierra);
  addEventListener("keydown", e => { if (e.key === "Escape" && !hoja.hidden) cierra(); });
})();
