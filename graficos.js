/* ENDURACE LAB · Mi cuenta → Gráficos. Cuenta gratis: últimas 6 semanas y dos gráficos; el resto se ve
   difuminado como vista previa de LAB PRO. Necesita analisis.js cargado antes. */
(() => {
  const $ = id => document.getElementById(id), A = () => window.Analisis;
  const PERIODOS = [["6s", "6 semanas", 6], ["3m", "3 meses", 13], ["6m", "6 meses", 26], ["1a", "1 año", 52]];
  let D = null, per = "6s", pro = false, cargando = null;

  const candado = (titulo, txt) => `<div class="gr-lock"><span class="gr-lock-b">LAB PRO</span><b>${titulo}</b><p>${txt}</p><a class="button button-orange" href="pro#precios">Desbloquear con LAB PRO <span>→</span></a></div>`;
  function tarjeta(id, eyebrow, titulo, desc, bloqueada, lockTxt) {
    return `<article class="gr-card${bloqueada ? " gr-pro" : ""}"><p class="eyebrow"><span class="dot"></span>${eyebrow}</p><h3>${titulo}</h3><p class="gr-desc">${desc}</p><div class="gr-wrap"><div id="${id}" class="gr-plot"></div>${bloqueada ? candado(titulo, lockTxt) : ""}</div></article>`;
  }

  async function montar() {
    const box = $("dp-graficos"); if (!box) return;
    if (!cargando) cargando = A().cargar(400).catch(e => { console.error(e); return null; });
    box.innerHTML = `<p class="mute">Cargando tus entrenos…</p>`;
    D = await cargando;
    pro = !!(D && window.Cuenta && Cuenta.esPro && Cuenta.esPro(D.u));
    if (!D || !D.S.length) {
      box.innerHTML = `<article class="gr-card gr-vacia"><p class="eyebrow"><span class="dot"></span>GRÁFICOS</p><h3>Aún no hay entrenos que dibujar</h3><p class="gr-desc">Conecta tu Garmin en <a href="entrenos#reloj">Entrenos → Mi reloj</a> o sube tus entrenos en el <a href="laboratorio#informe">laboratorio</a> y guárdalos en tu cuenta. Aquí verás tu forma, tu volumen y tu progreso semana a semana.</p></article>`;
      return;
    }
    pintar();
  }

  function pintar() {
    const a = A(), box = $("dp-graficos"), n = (PERIODOS.find(p => p[0] === per) || PERIODOS[0])[2], hoy = a.iso(new Date());
    const W = a.semanas(D.S, n, hoy), desde = W[0].l, S = D.S.filter(s => s.f >= desde);
    const P = a.pmc(D.S, hoy).filter(d => d.f >= desde), ult = P[P.length - 1] || { ctl: 0, atl: 0, tsb: 0 };
    const horas = S.reduce((t, s) => t + s.h, 0), km = S.reduce((t, s) => t + s.km, 0), sem = W.length;
    const porDep = a.ORDEN.map(k => [k, S.filter(s => s.t === k).reduce((t, s) => t + s.h, 0)]).filter(x => x[1] > 0);
    const plan = D.plan.filter(x => x.fecha >= desde && x.fecha <= hoy);
    box.innerHTML = `
      <div class="gr-top"><div><p class="eyebrow"><span class="dot"></span>TUS GRÁFICOS</p><h2>Tu entrenamiento, <span class="orange">en datos.</span></h2></div>
        <div class="gr-per" role="group" aria-label="Periodo">${PERIODOS.map(([k, t]) => `<button type="button" data-per="${k}" aria-pressed="${k === per}"${!pro && k !== "6s" ? ' class="gr-p-lock" title="Con LAB PRO"' : ""}>${t}${!pro && k !== "6s" ? " 🔒" : ""}</button>`).join("")}</div></div>
      <div class="gr-kpis">
        <div><b>${a.hm(horas / sem)}</b><small>horas por semana</small></div>
        <div><b>${a.n1(S.length / sem)}</b><small>sesiones por semana</small></div>
        <div><b>${a.n0(km)}</b><small>km en ${sem} semanas</small></div>
        <div><b class="o">${a.n0(ult.ctl)}</b><small>forma (CTL) hoy</small></div>
      </div>
      <div class="gr-rep">${porDep.map(([k, h]) => `<span><i style="background:${a.COL[k]}"></i>${a.DEP[k]} <b>${Math.round(h / horas * 100)} %</b> · ${a.hm(h)}</span>`).join("")}</div>
      <div class="gr-grid">
        ${tarjeta("gr-horas", "VOLUMEN", "Horas por semana", "Tiempo de entrenamiento de cada semana, por deporte.", false)}
        ${tarjeta("gr-pmc", "FORMA Y FATIGA", "Forma, fatiga y frescura", "La forma (42 días) sube despacio; la fatiga (7 días) va y viene. La frescura es la diferencia.", false)}
        ${tarjeta("gr-carga", "CARGA", "Carga semanal", "La suma de la carga (TSS) de cada semana. Subidas de más del 30 % suelen pasar factura.", !pro, "Mira si tu carga sube a un ritmo sano, semana a semana.")}
        ${tarjeta("gr-ef", "MOTOR AERÓBICO", "Eficiencia en carrera", "Metros por minuto por cada pulsación: si sube, corres más rápido con el mismo esfuerzo.", !pro, "Comprueba si tu motor aeróbico mejora con el tiempo.")}
        ${tarjeta("gr-cumple", "CUMPLIMIENTO", "Entrenos hechos del plan", "De los entrenos que te pusiste en el calendario, cuántos hiciste cada semana.", !pro, "Mira semana a semana cuánto cumples de tu plan.")}
      </div>
      ${pro ? "" : `<p class="gr-free">Con la cuenta gratis ves tus <b>últimas 6 semanas</b>. <a href="pro">LAB PRO</a> te da todo tu historial y los gráficos de carga, eficiencia y cumplimiento.</p>`}
      <p class="gr-nota">${S.some(s => s.est) ? "Algunos entrenos no traían carga (TSS): la he estimado con tu pulso, tu ritmo o tu potencia. " : ""}Fuentes: ${[...new Set(S.map(s => s.src === "garmin" ? "Garmin" : "tus archivos e Intervals.icu"))].join(" y ")}.</p>`;

    a.barras($("gr-horas"), W, a.ORDEN, { titulo: "Horas por semana por deporte", val: (w, k) => w.h[k], fmt: v => a.hm(v), fmtEje: v => v + " h" });
    a.lineas($("gr-pmc"), [
      { nombre: "Forma", color: "#ff5b1f", datos: P.map(d => ({ f: d.f, y: d.ctl })), area: true },
      { nombre: "Fatiga", color: "#9a968f", datos: P.map(d => ({ f: d.f, y: d.atl })) },
    ], { titulo: "Forma y fatiga", fmt: v => a.n0(v) });
    $("gr-pmc").insertAdjacentHTML("beforeend", `<p class="gr-ley"><span><i style="background:#ff5b1f"></i>Forma <b>${a.n0(ult.ctl)}</b></span><span><i style="background:#9a968f"></i>Fatiga <b>${a.n0(ult.atl)}</b></span><span>Frescura <b>${ult.tsb > 0 ? "+" : ""}${a.n0(ult.tsb)}</b></span></p>`);
    a.barras($("gr-carga"), W, ["tss"], { titulo: "Carga semanal", color: () => "#ff5b1f", fmt: v => a.n0(v) });
    const efs = W.map(w => { const r = D.S.filter(s => s.f >= a.masDias(w.l, -21) && s.f < a.masDias(w.l, 7)).map(a.ef).filter(Boolean); return { f: w.l, y: r.length ? r.reduce((x, y) => x + y, 0) / r.length * 100 : null }; });
    if (efs.filter(e => e.y != null).length >= 2) a.lineas($("gr-ef"), [{ nombre: "Eficiencia", color: "#ff5b1f", datos: efs }], { titulo: "Eficiencia en carrera", cero: false, fmt: v => a.n1(v, 1) });
    else $("gr-ef").innerHTML = `<p class="gr-vacio">Necesito carreras con pulso para calcularla.</p>`;
    if (plan.length) {
      const C = W.map(w => { const L = plan.filter(x => x.fecha >= w.l && x.fecha < a.masDias(w.l, 7)); return { l: w.l, hechos: L.filter(x => x.actividad).length, total: L.length }; });
      a.barras($("gr-cumple"), C, ["pct"], { titulo: "Cumplimiento del plan", color: () => "#3fd17a", val: w => w.total ? w.hechos / w.total * 100 : 0, min: 100, fmt: v => Math.round(v) + " %", fmtEje: v => v + " %" });
    } else $("gr-cumple").innerHTML = `<p class="gr-vacio">Cuando te pongas entrenos en el <a href="entrenos#cal">calendario</a>, verás aquí cuántos cumples.</p>`;
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-per]"); if (!b || !D) return;
    if (!pro && b.dataset.per !== "6s") { location.href = "pro#precios"; return; }
    per = b.dataset.per; pintar();
  });
  /* Se dibuja al abrir la pestaña (y si se entra directo con #graficos) */
  const abrir = () => { const p = $("dp-graficos"); if (p && !p.hidden && !p.dataset.ok) { p.dataset.ok = "1"; montar(); } };
  document.addEventListener("click", e => { if (e.target.closest('[data-dtab="graficos"]')) setTimeout(abrir, 0); });
  addEventListener("hashchange", () => setTimeout(abrir, 0));
  setTimeout(abrir, 800);
  let ancho = innerWidth; addEventListener("resize", () => { if (Math.abs(innerWidth - ancho) > 40 && D && !$("dp-graficos").hidden) { ancho = innerWidth; pintar(); } });
  window.Graficos = { montar };
})();
