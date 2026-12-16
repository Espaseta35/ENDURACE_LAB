/* ENDURACE LAB · «Progreso»: tus gráficos, tu último informe y tu historial de informes.
   Solo con sesión iniciada (sin sesión, la página manda a Mi cuenta). Usa cuenta.js, analisis.js y graficos.js. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fecha = f => f ? new Date(f + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "–";
  const fmt = (n, d = 1) => n == null || isNaN(n) ? "–" : (+n).toLocaleString("es-ES", { maximumFractionDigits: d });
  let PRO = false;
  const PERFIL = { tri: "Triatlón", run: "Running", bike: "Ciclismo", otro: "Resistencia" };

  /* Cambio respecto al informe anterior: ▲ / ▼ con el número */
  function dif(a, b, d = 1) {
    if (a == null || b == null || isNaN(a) || isNaN(b)) return "";
    const x = a - b; if (Math.abs(x) < (d ? .05 : .5)) return `<i class="eq">=</i>`;
    return `<i class="${x > 0 ? "up" : "dn"}">${x > 0 ? "▲" : "▼"} ${fmt(Math.abs(x), d)}</i>`;
  }

  function informe(L) {
    const box = $("prg-inf");
    if (!L.length) {
      box.innerHTML = `<p class="k">TU INFORME</p><h2>Aún no tienes informes</h2>
        <p class="mute">Con tus entrenos de Garmin o un archivo te sale tu informe: horas por semana, forma, fatiga, intensidad y eficiencia. Guárdalo y aquí verás cómo cambias.</p>
        <a class="button button-orange" href="laboratorio#informe">Ver mi informe <span>→</span></a>`;
      return;
    }
    const r = L[L.length - 1], p = PRO && L.length > 1 ? L[L.length - 2] : null, d = r.datos || {}, q = (p && p.datos) || {}, it = d.intensidad;
    box.innerHTML = `<p class="k">TU ÚLTIMO INFORME · ${esc(PERFIL[r.perfil] || r.perfil || "")}</p>
      <h2>${fecha(r.desde)} – ${fecha(r.hasta)}</h2>
      <div class="prg-st">
        <div><b>${d.entrenos ?? "–"}</b><small>entrenos</small></div>
        <div><b>${fmt(d.horas_semana)}</b><small>h por semana ${p ? dif(d.horas_semana, q.horas_semana) : ""}</small></div>
        <div><b>${fmt(d.ctl, 0)}</b><small>forma (CTL) ${p ? dif(d.ctl, q.ctl, 0) : ""}</small></div>
        <div><b>${d.tsb == null ? "–" : (d.tsb > 0 ? "+" : "") + fmt(d.tsb, 0)}</b><small>frescura (TSB)</small></div>
      </div>
      ${it ? `<div class="prg-int" aria-label="Intensidad"><span style="flex:${it.baja || 0}" class="b"></span><span style="flex:${it.media || 0}" class="m"></span><span style="flex:${it.alta || 0}" class="a"></span></div>
      <p class="prg-ley"><span><i class="b"></i>${fmt(it.baja, 0)} % baja</span><span><i class="m"></i>${fmt(it.media, 0)} % media</span><span><i class="a"></i>${fmt(it.alta, 0)} % alta</span></p>` : ""}
      ${p ? `<p class="mute small">Comparado con tu informe anterior (${fecha(p.hasta)}).</p>` : !PRO && L.length > 1 ? `<a class="prg-lock" href="pro#precios"><b>LAB PRO</b> Compara este informe con el anterior y mira qué ha cambiado</a>` : ""}
      <a class="text-link" href="laboratorio#informe">Ver mi informe completo, con lo último <span>↗</span></a>`;
  }

  function historial(L) {
    const box = $("prg-his");
    if (!L.length) { box.innerHTML = `<p class="k">TUS INFORMES</p><p class="mute">Cuando guardes un informe aparecerá aquí, para que veas tu evolución.</p>`; return; }
    box.innerHTML = `<p class="k">TUS INFORMES · ${L.length}</p>
      <div class="prg-tb" role="table">
        <div class="h" role="row"><span>Periodo</span><span>Entrenos</span><span>h/sem</span><span>Forma</span></div>
        ${[...L].reverse().slice(0, 8).map(r => { const d = r.datos || {}; return `<div role="row"><span>${fecha(r.desde)} – ${fecha(r.hasta)}</span><span>${d.entrenos ?? "–"}</span><span>${fmt(d.horas_semana)}</span><span>${fmt(d.ctl, 0)}</span></div>`; }).join("")}
      </div>
      ${PRO ? "" : `<p class="mute small">Las cuentas gratis guardan hasta 3 informes. <a href="pro#precios">Con LAB PRO, ilimitados</a>.</p>`}
      <a class="text-link" href="mi-cuenta#historial">Ver todo mi historial <span>↗</span></a>`;
  }

  async function arrancar() {
    if (!window.Cuenta || !Cuenta.activo) { $("prg-cargando").textContent = "El servicio de cuentas no está disponible ahora mismo."; return; }
    const u = await Cuenta.usuario().catch(() => null);
    if (!u) { location.replace("mi-cuenta?volver=progreso"); return; }
    PRO = !!(Cuenta.esPro && Cuenta.esPro(u));
    $("prg-cargando").hidden = true; $("prg-todo").hidden = false;
    if (window.Graficos) Graficos.montar();
    const L = await Cuenta.informes().catch(() => []);
    informe(L || []); historial(L || []);
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", arrancar) : arrancar();
})();
