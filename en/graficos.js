/* ENDURACE LAB · Mi cuenta → Gráficos. Cuenta gratis: últimas 6 semanas y dos gráficos; el resto se ve
   difuminado como vista previa de LAB PRO. Necesita analisis.js cargado antes. */
(() => {
  const $ = id => document.getElementById(id), A = () => window.Analisis;
  const PERIODOS = [["sem", "Week", 1], ["6s", "6 weeks", 6], ["3m", "3 months", 13], ["6m", "6 months", 26], ["1a", "1 year", 52]];
  const LIBRES = ["sem", "6s"];
  let D = null, per = "6s", pro = false, cargando = null, semOff = 0;

  function tarjeta(id, eyebrow, titulo, desc) {
    return `<article class="gr-card"><p class="eyebrow"><span class="dot"></span>${eyebrow}</p><h3>${titulo}</h3><p class="gr-desc">${desc}</p><div class="gr-wrap"><div id="${id}" class="gr-plot"></div></div></article>`;
  }

  async function montar() {
    const box = $("dp-graficos"); if (!box) return;
    if (!cargando) cargando = A().cargar(400).catch(e => { console.error(e); return null; });
    box.innerHTML = `<p class="mute">Loading your workouts…</p>`;
    D = await cargando;
    pro = !!(D && window.Cuenta && Cuenta.esPro && Cuenta.esPro(D.u));
    if (!D || !D.S.length) {
      box.innerHTML = `<article class="gr-card gr-vacia"><p class="eyebrow"><span class="dot"></span>CHARTS</p><h3>No workouts to draw yet</h3><p class="gr-desc">Connect your Garmin in <a href="entrenos#reloj">Workouts → My watch</a> or upload your workouts in the <a href="laboratorio#informe">lab</a> and save them to your account. Here you'll see your fitness, your volume and your progress week by week.</p></article>`;
      return;
    }
    pintar();
  }

  const CANDADO = `<svg class="gr-lk" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  /* Cabecera igual en todas las vistas: el título y la barra no se mueven */
  function cabeceraGr(extra) {
    return `<div class="gr-top"><p class="eyebrow">YOUR CHARTS</p><h2>Your training <span class="orange">in data</span></h2></div>
      <div class="gr-bar"><div class="gr-per" role="group" aria-label="Period">${PERIODOS.map(([k, t]) => `<button type="button" data-per="${k}" aria-pressed="${k === per}"${!pro && !LIBRES.includes(k) ? ' class="gr-p-lock" title="Con LAB PRO"' : ""}>${t}${!pro && !LIBRES.includes(k) ? CANDADO : ""}</button>`).join("")}</div>${extra || ""}</div>
      ${fuentes()}`;
  }
  /* Una línea con desde cuándo hay datos y de dónde vienen (igual en todas las vistas) */
  function fuentes() {
    if (!D || !D.S.length) return "";
    const f = new Date(D.S[0].f + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: D.S[0].f.slice(0, 4) === String(new Date().getFullYear()) ? undefined : "numeric" });
    const src = [...new Set(D.S.map(s => s.src === "garmin" ? "Garmin" : "files and Intervals"))].join(" + ");
    return `<p class="gr-src">Data since ${f} · ${src} · <a href="laboratorio#informe">Add history →</a></p>`;
  }
  /* Vista de una semana, día a día */
  function pintarSemana() {
    const a = A(), box = $("dp-graficos"), hoy = a.iso(new Date()), l = a.masDias(a.lunes(hoy), 7 * semOff), fin = a.masDias(l, 6);
    const S = D.S.filter(s => s.f >= l && s.f <= fin), P = a.pmc(D.S, fin < hoy ? fin : hoy).filter(d => d.f >= l);
    const DIAS = Array.from({ length: 7 }, (_, i) => { const f = a.masDias(l, i), h = { run: 0, bike: 0, swim: 0, otro: 0 }; let tss = 0; S.filter(s => s.f === f).forEach(s => { h[s.t] += s.h; tss += s.tss; }); return { l: f, h, tss }; });
    const horas = S.reduce((t, s) => t + s.h, 0), km = S.reduce((t, s) => t + s.km, 0), tss = S.reduce((t, s) => t + s.tss, 0), ult = P[P.length - 1] || { ctl: 0, atl: 0, tsb: 0 };
    const bloq = !pro && semOff < -5, df = f => new Date(f + "T12:00:00");
    const rango = `${df(l).getDate()} ${df(l).getMonth() !== df(fin).getMonth() ? df(l).toLocaleDateString("en-GB", { month: "short" }) + " " : ""}– ${df(fin).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
    const plan = D.plan.filter(x => x.fecha >= l && x.fecha <= fin), hechos = plan.filter(x => x.actividad).length;
    box.innerHTML = `
      ${cabeceraGr(`<div class="gr-semnav"><button type="button" data-sem="-1" aria-label="Previous week">‹</button><span>Week of ${rango}</span><button type="button" data-sem="1" aria-label="Next week"${semOff >= 0 ? " disabled" : ""}>›</button>${semOff < 0 ? `<button type="button" class="hoy" data-sem="0">Today</button>` : ""}</div>`)}
      ${bloq ? `<article class="gr-card gr-vacia"><h3>Previous weeks with LAB PRO</h3><p class="gr-desc">With the free account you see your last 6 weeks. <a href="pro">LAB PRO</a> gives you your whole history.</p></article>` : `
      <div class="gr-kpis">
        <div><b>${a.hm(horas)}</b><small>of training</small></div>
        <div><b>${S.length}</b><small>${S.length === 1 ? "session" : "sessions"}</small></div>
        <div><b>${a.n0(km)}</b><small>km</small></div>
        <div><b class="o">${a.n0(tss)}</b><small>of load${plan.length ? ` · ${hechos} of ${plan.length} from the plan` : ""}</small></div>
      </div>
      <div class="gr-grid">
        ${tarjeta("gr-dias", "VOLUME", "Hours per day", "What you trained each day of the week, by sport.")}
        ${tarjeta("gr-cargad", "LOAD", "Load per day", "The load (TSS) of each day.")}
        ${tarjeta("gr-pmcs", "FITNESS AND FATIGUE", "Fitness and fatigue this week", "How your fitness and fatigue change day by day.")}
        <article class="gr-card"><p class="eyebrow">WORKOUTS</p><h3>What you did</h3><ul class="gr-lista">${S.length ? S.map(s => `<li><span>${df(s.f).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}</span><b>${a.esc(a.tipoNombre(s))}</b><small><i style="background:${a.COL[s.t]}"></i>${a.hm(s.h)}${s.km ? " · " + (s.t === "swim" ? a.n0(s.km * 1000) + " m" : a.n1(s.km) + " km") : ""}${s.hr ? " · " + a.n0(s.hr) + " bpm" : ""}</small></li>`).join("") : `<li class="gr-vacio">No saved workouts this week.</li>`}</ul></article>
      </div>`}`;
    if (bloq) return;
    const dlab = w => df(w.l).toLocaleDateString("en-GB", { weekday: "short" }).replace(".", "");
    const dtip = w => df(w.l).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
    a.barras($("gr-dias"), DIAS, a.ORDEN, { titulo: "Hours per day", val: (w, k) => w.h[k], fmt: v => a.hm(v), fmtEje: v => v === 0 ? "0" : v < 1 ? Math.round(v * 60) + " min" : String(v).replace(".", ".") + " h", eje: dlab, titulo_tip: dtip });
    a.barras($("gr-cargad"), DIAS, ["tss"], { titulo: "Load per day", color: () => "#ff5b1f", fmt: v => a.n0(v), eje: dlab, titulo_tip: dtip });
    if (P.length >= 2) a.lineas($("gr-pmcs"), [{ nombre: "Fitness", color: "#ff5b1f", datos: P.map(d => ({ f: d.f, y: d.ctl })), area: true }, { nombre: "Fatigue", color: "#9a968f", datos: P.map(d => ({ f: d.f, y: d.atl })) }], { titulo: "Fitness and fatigue", fmt: v => a.n0(v) });
    else $("gr-pmcs").innerHTML = `<p class="gr-vacio">I need at least two days of data to draw it.</p>`;
    $("gr-pmcs").insertAdjacentHTML("beforeend", `<p class="gr-ley"><span><i style="background:#ff5b1f"></i>Fitness <b>${a.n0(ult.ctl)}</b></span><span><i style="background:#9a968f"></i>Fatigue <b>${a.n0(ult.atl)}</b></span><span>Form <b>${ult.tsb > 0 ? "+" : ""}${a.n0(ult.tsb)}</b></span></p>`);
  }

  function pintar() {
    if (per === "sem") return pintarSemana();
    const a = A(), box = $("dp-graficos"), n = (PERIODOS.find(p => p[0] === per) || PERIODOS[0])[2], hoy = a.iso(new Date());
    const W = a.semanas(D.S, n, hoy), desde = W[0].l, S = D.S.filter(s => s.f >= desde);
    const P = a.pmc(D.S, hoy).filter(d => d.f >= desde), ult = P[P.length - 1] || { ctl: 0, atl: 0, tsb: 0 };
    const horas = S.reduce((t, s) => t + s.h, 0), km = S.reduce((t, s) => t + s.km, 0);
    /* Las medias cuentan desde tu primer entreno guardado, no desde el principio del periodo */
    const primero = D.S.length ? a.lunes(D.S[0].f) : W[0].l, sem = Math.max(1, W.filter(w => w.l >= primero).length), corto = sem < W.length;
    /* La media es de semanas acabadas: la de ahora va a medias y la bajaría. Lo de esta semana se dice aparte */
    const lun = a.lunes(hoy), comp = W.filter(w => w.l >= primero && w.l < lun).length, S0 = S.filter(s => s.f < lun), S1 = S.filter(s => s.f >= lun), suma = L => L.reduce((t, s) => t + s.h, 0);
    const kpis = comp ? `<div><b>${a.hm(suma(S0) / comp)}</b><small>per week, on average</small><small class="gr-ya">${a.hm(suma(S1))} so far this week</small></div><div><b>${a.n1(S0.length / comp)}</b><small>sessions per week, on average</small><small class="gr-ya">${S1.length} so far this week</small></div>`
      : `<div><b>${a.hm(suma(S1))}</b><small>this week</small></div><div><b>${S1.length}</b><small>${S1.length === 1 ? "session this week" : "sessions this week"}</small></div>`;
    const porDep = a.ORDEN.map(k => [k, S.filter(s => s.t === k).reduce((t, s) => t + s.h, 0)]).filter(x => x[1] > 0);
    const plan = D.plan.filter(x => x.fecha >= desde && x.fecha <= hoy);
    box.innerHTML = `
      ${cabeceraGr()}
      <div class="gr-kpis">
        ${kpis}
        <div><b>${a.n0(km)}</b><small>km ${sem === 1 ? "this week" : `in ${sem} weeks`}</small></div>
        <div><b class="o">${a.n0(ult.ctl)}</b><small>fitness (CTL) today</small></div>
      </div>
      <div class="gr-rep">${porDep.map(([k, h]) => `<span><i style="background:${a.COL[k]}"></i>${a.DEP[k]} <b>${Math.round(h / horas * 100)} %</b> · ${a.hm(h)}</span>`).join("")}</div>
      <div class="gr-grid">
        ${tarjeta("gr-horas", "VOLUME", "Hours per week", "Training time each week, by sport.")}
        ${tarjeta("gr-pmc", "FITNESS AND FATIGUE", "Fitness, fatigue and form", "Fitness (42 days) climbs slowly; fatigue (7 days) comes and goes. Freshness is fitness minus fatigue.")}
        ${pro ? `${tarjeta("gr-carga", "LOAD", "Weekly load", "The sum of the load (TSS) of each week. Jumps of more than 30% usually take their toll.")}
        ${tarjeta("gr-ef", "AEROBIC ENGINE", "Running efficiency", "Metres per minute for every heartbeat: if it rises, you run faster for the same effort.")}
        ${tarjeta("gr-cumple", "COMPLIANCE", "Planned workouts done", "Of the workouts you put in your calendar, how many you did each week.")}` : `<article class="gr-card gr-mas"><p class="eyebrow">LAB PRO</p><h3>Three more charts</h3><ul><li><b>Weekly load:</b> whether you build at a healthy rate</li><li><b>Efficiency:</b> whether your engine improves</li><li><b>Plan:</b> how many workouts you complete</li></ul><p class="gr-desc">Plus your full history. With the free account you see your last 6 weeks.</p><a class="button button-orange" href="pro#precios">See LAB PRO <span>→</span></a></article>`}
      </div>
      <p class="gr-nota">${comp ? "The average only counts complete weeks. " : ""}${S.some(s => s.est) ? "Some workouts had no load (TSS): I estimated it from your heart rate, pace or power. " : ""}Sources: ${[...new Set(S.map(s => s.src === "garmin" ? "Garmin" : "your files and Intervals.icu"))].join(" and ")}.</p>`;

    a.barras($("gr-horas"), W, a.ORDEN, { titulo: "Hours per week by sport", val: (w, k) => w.h[k], fmt: v => a.hm(v), fmtEje: v => v === 0 ? "0" : v < 1 ? Math.round(v * 60) + " min" : (Number.isInteger(v) ? v : String(v).replace(".", ".")) + " h" });
    a.lineas($("gr-pmc"), [
      { nombre: "Fitness", color: "#ff5b1f", datos: P.map(d => ({ f: d.f, y: d.ctl })), area: true },
      { nombre: "Fatigue", color: "#9a968f", datos: P.map(d => ({ f: d.f, y: d.atl })) },
    ], { titulo: "Fitness and fatigue", fmt: v => a.n0(v) });
    $("gr-pmc").insertAdjacentHTML("beforeend", `<p class="gr-ley"><span><i style="background:#ff5b1f"></i>Fitness <b>${a.n0(ult.ctl)}</b></span><span><i style="background:#9a968f"></i>Fatigue <b>${a.n0(ult.atl)}</b></span><span>Form <b>${ult.tsb > 0 ? "+" : ""}${a.n0(ult.tsb)}</b></span></p>`);
    if (!pro) return;
    a.barras($("gr-carga"), W, ["tss"], { titulo: "Weekly load", color: () => "#ff5b1f", fmt: v => a.n0(v) });
    const efs = W.map(w => { const r = D.S.filter(s => s.f >= a.masDias(w.l, -21) && s.f < a.masDias(w.l, 7)).map(a.ef).filter(Boolean); return { f: w.l, y: r.length ? r.reduce((x, y) => x + y, 0) / r.length * 100 : null }; });
    if (efs.filter(e => e.y != null).length >= 2) a.lineas($("gr-ef"), [{ nombre: "Efficiency", color: "#ff5b1f", datos: efs }], { titulo: "Running efficiency", cero: false, fmt: v => a.n1(v, 1) });
    else $("gr-ef").innerHTML = `<p class="gr-vacio">I need runs with heart rate from at least two weeks to calculate it.</p>`;
    if (plan.length) {
      const C = W.map(w => { const L = plan.filter(x => x.fecha >= w.l && x.fecha < a.masDias(w.l, 7)); return { l: w.l, hechos: L.filter(x => x.actividad).length, total: L.length }; });
      a.barras($("gr-cumple"), C, ["pct"], { titulo: "Plan compliance", color: () => "#3fd17a", val: w => w.total ? w.hechos / w.total * 100 : 0, min: 100, fmt: v => Math.round(v) + " %", fmtEje: v => v + " %" });
    } else $("gr-cumple").innerHTML = `<p class="gr-vacio">When you add workouts to your <a href="entrenos#cal">calendar</a>, you'll see here how many you complete.</p>`;
  }

  document.addEventListener("click", e => {
    const n = e.target.closest("[data-sem]");
    if (n && D) { const v = +n.dataset.sem; semOff = v === 0 ? 0 : Math.min(0, semOff + v); pintar(); return; }
    const b = e.target.closest("[data-per]"); if (!b || !D) return;
    if (!pro && !LIBRES.includes(b.dataset.per)) { location.href = "pro#precios"; return; }
    per = b.dataset.per; semOff = 0; pintar();
  });
  /* Se dibuja al abrir la pestaña (y si se entra directo con #graficos) */
  const abrir = () => { const p = $("dp-graficos"); if (p && !p.hidden && !p.dataset.ok) { p.dataset.ok = "1"; montar(); } };
  document.addEventListener("click", e => { if (e.target.closest('[data-dtab="graficos"]')) setTimeout(abrir, 0); });
  addEventListener("hashchange", () => setTimeout(abrir, 0));
  setTimeout(abrir, 800);
  let ancho = innerWidth; addEventListener("resize", () => { if (Math.abs(innerWidth - ancho) > 40 && D && !$("dp-graficos").hidden) { ancho = innerWidth; pintar(); } });
  window.Graficos = { montar };
})();
