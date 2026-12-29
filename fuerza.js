/* ENDURACE LAB · Fuerza: dibujos animados de cada ejercicio, etapas y rutina guiada con cronómetro.
   Los textos de los ejercicios están en fuerza.html; aquí solo el movimiento y el reloj. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  if (!$("#fz")) return;
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Figuras ----------
     Dos posturas por ejercicio; las rodillas y los codos se calculan para que los huesos midan siempre lo mismo.
     c: cadera · t: inclinación del tronco en grados · p: tobillo y punta del pie (o «g»: pierna que oscila, largo, ángulo y pie) · m: mano */
  const H = { muslo: 34, pierna: 34, tronco: 44, brazo: 22, ante: 22 }, rad = g => g * Math.PI / 180;
  const FIG = {
    sentadilla: { a: { c: [96, 98], t: 4, p1: [98, 164, 111, 167], p2: [92, 164, 105, 167], m1: [116, 66], m2: [112, 66] }, b: { c: [73, 131], t: 36, p1: [98, 164, 111, 167], p2: [92, 164, 105, 167], m1: [136, 90], m2: [131, 90] }, musc: ["muslo1", "muslo2"], ritmo: [1.5, 1] },
    zancada: { a: { c: [110, 98], t: 2, p1: [112, 164, 125, 167], p2: [106, 164, 119, 167], m1: [116, 97], m2: [104, 97] }, b: { c: [90, 127], t: 5, p1: [112, 164, 125, 167], p2: [51, 156, 58, 167], m1: [98, 126], m2: [86, 126] }, alza: 9, musc: ["muslo1"], ritmo: [1.4, 1.1] },
    puente: { a: { c: [86, 161], t: -90, p1: [116, 164, 129, 167], p2: [151, 141, 160, 132], m1: [80, 166], m2: [78, 166] }, b: { c: [80.5, 138.5], t: -119, p1: [116, 164, 129, 167], p2: [142, 112, 151, 102], m1: [80, 166], m2: [78, 166] }, musc: ["muslo1"], ritmo: [1, 1.3], codo: 1 },
    talones: { a: { c: [101, 88], t: 2, p1: [102, 154, 114, 150], p2: [82, 126, 74, 134], m1: [140, 47], m2: [97, 87] }, b: { c: [103, 73], t: 2, p1: [104, 139, 114, 150], p2: [84, 111, 76, 119], m1: [140, 47], m2: [99, 72] }, musc: ["pierna1"], ritmo: [1.6, .9], cosas: [["caja", 106, 152, 44, 16], ["pared", 143]] },
    plancha: { a: { c: [103, 149], t: -81, p1: [170, 160, 173, 168], p2: [169, 160, 172, 168], m1: [38, 165], m2: [42, 165] }, b: { c: [103, 147.6], t: -82.8, p1: [170, 160, 173, 168], p2: [169, 160, 172, 168], m1: [38, 165], m2: [42, 165] }, k1: -1, k2: -1, codo: 1, musc: ["tronco"], ritmo: [1.6, 1.6] },
    pesomuerto: { a: { c: [100, 98], t: 3, p1: [100, 164, 113, 167], g2: [64, -4, 15], m1: [110, 96], m2: [104, 96] }, b: { c: [92, 102], t: 78, p1: [100, 164, 113, 167], g2: [65, -97, 105], m1: [136, 134], m2: [131, 134] }, musc: ["muslo1"], ritmo: [1.7, 1.2] },
    escalon: { a: { c: [92, 106], t: 14, p1: [124, 140, 137, 143], p2: [84, 163, 96, 167], m1: [111, 102], m2: [98, 104] }, b: { c: [122, 74], t: 3, p1: [124, 140, 137, 143], p2: [112, 134, 124, 139], m1: [130, 73], m2: [122, 73] }, musc: ["muslo1"], ritmo: [1.5, 1.1], cosas: [["caja", 110, 144, 56, 24]] },
    soleo: { a: { c: [96, 108], t: 10, p1: [100, 164, 112, 167], p2: [94, 164, 106, 167], m1: [140, 70], m2: [140, 73] }, b: { c: [97, 99], t: 10, p1: [102, 155, 112, 167], p2: [96, 155, 106, 167], m1: [140, 70], m2: [140, 73] }, musc: ["pierna1", "pierna2"], ritmo: [1.5, .9], cosas: [["pared", 143]] },
    remo: { a: { c: [84, 108], t: 58, p1: [98, 164, 111, 167], p2: [92, 164, 105, 167], m1: [122, 126], m2: [118, 126] }, b: { c: [84, 108], t: 58, p1: [98, 164, 111, 167], p2: [92, 164, 105, 167], m1: [103, 107], m2: [99, 107] }, musc: ["tronco", "brazo1"], ritmo: [1.2, 1.2], mochila: true },
    lateral: { a: { c: [102, 155], t: -73, p1: [169.5, 161, 179, 165], p2: [169, 154, 179, 158], m1: [44, 166], m2: [60, 97] }, b: { c: [103.5, 148.6], t: -81.5, p1: [169.5, 161, 179, 165], p2: [169, 154, 179, 158], m1: [44, 166], m2: [62, 98] }, k1: -1, k2: -1, codo: 1, musc: ["tronco"], ritmo: [1.8, 1.8] },
  };
  /* Punto medio de una articulación de dos huesos */
  function dobla(a, b, l1, l2, lado) { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - .02), al = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), t = Math.atan2(dy, dx) - lado * al; return [a[0] + l1 * Math.cos(t), a[1] + l1 * Math.sin(t)]; }
  const mez = (x, y, q) => x.map((v, i) => v + (y[i] - v) * q);
  function postura(f, q) {
    const { a, b } = f, c = mez(a.c, b.c, q), t = a.t + (b.t - a.t) * q, s = [c[0] + H.tronco * Math.sin(rad(t)), c[1] - H.tronco * Math.cos(rad(t))];
    const pie = (n, k) => { let p; if (a["g" + n]) { const [l, an, f2] = mez(a["g" + n], b["g" + n], q), x = c[0] + l * Math.sin(rad(an)), y = c[1] + l * Math.cos(rad(an)); p = [x, y, x + 13 * Math.cos(rad(f2)), y + 13 * Math.sin(rad(f2))]; } else { p = mez(a["p" + n], b["p" + n], q); if (n === 2 && f.alza) { const z = Math.sin(Math.PI * q) * f.alza; p[1] -= z; p[3] -= z; } } return { r: dobla(c, p, H.muslo, H.pierna, k), t: [p[0], p[1]], d: [p[2], p[3]] }; };
    const mano = n => { const m = mez(a["m" + n], b["m" + n], q); return { c: dobla(s, m, H.brazo, H.ante, f.codo || -1), m }; };
    return { c, s, h: [s[0] + 18 * Math.sin(rad(t + (f.cab || 0))), s[1] - 18 * Math.cos(rad(t + (f.cab || 0)))], p1: pie(1, f.k1 || 1), p2: pie(2, f.k2 || 1), m1: mano(1), m2: mano(2) };
  }
  const NS = "http://www.w3.org/2000/svg", el = (n, at, p) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (p) p.append(e); return e; };
  function monta(svg, id) {
    const f = FIG[id]; if (!f) return null; svg.textContent = ""; svg.setAttribute("viewBox", "0 0 200 180");
    el("line", { x1: 6, y1: 172.5, x2: 194, y2: 172.5, class: "sue" }, svg);
    (f.cosas || []).forEach(c => c[0] === "caja" ? el("rect", { x: c[1], y: c[2], width: c[3], height: c[4] + 4, rx: 3, class: "cosa" }, svg) : el("rect", { x: c[1], y: 14, width: 7, height: 158, rx: 2, class: "cosa" }, svg));
    const capa = (grupo, L) => { const g = el("g", { class: grupo }, svg), o = {}; L.forEach(([k, w]) => { o[k] = el("line", { "stroke-width": w, class: "h" + (f.musc.includes(k) ? " mu" : "") }, g); }); return o; };
    const fantasma = quieto.matches ? el("g", { class: "fan" }, svg) : null;
    const S = { ...capa("det", [["ante2", 7], ["brazo2", 8], ["pie2", 7], ["pierna2", 10], ["muslo2", 12]]), ...capa("tro", [["tronco", 16]]) };
    S.cabeza = el("circle", { r: 9.5, class: "cab" }, svg); Object.assign(S, capa("del", [["pie1", 7], ["pierna1", 10], ["muslo1", 12]])); if (f.mochila) S.moch = el("rect", { width: 28, height: 24, rx: 6, class: "moch" }, svg); Object.assign(S, capa("del", [["brazo1", 8], ["ante1", 7]]));
    const lin = (k, a, b, D = S) => { const e = D[k]; e.setAttribute("x1", a[0].toFixed(1)); e.setAttribute("y1", a[1].toFixed(1)); e.setAttribute("x2", b[0].toFixed(1)); e.setAttribute("y2", b[1].toFixed(1)); };
    const pinta = (q, D = S) => { const P = postura(f, q); lin("tronco", P.c, P.s, D); D.cabeza.setAttribute("cx", P.h[0].toFixed(1)); D.cabeza.setAttribute("cy", P.h[1].toFixed(1));
      [1, 2].forEach(n => { const p = P["p" + n], m = P["m" + n]; lin("muslo" + n, P.c, p.r, D); lin("pierna" + n, p.r, p.t, D); lin("pie" + n, p.t, p.d, D); lin("brazo" + n, P.s, m.c, D); lin("ante" + n, m.c, m.m, D); });
      if (D.moch) { D.moch.setAttribute("x", (P.m1.m[0] - 14).toFixed(1)); D.moch.setAttribute("y", (P.m1.m[1] - 4).toFixed(1)); } };
    if (fantasma) { const D = {}; ["tronco", "muslo1", "pierna1", "pie1", "muslo2", "pierna2", "pie2", "brazo1", "ante1", "brazo2", "ante2"].forEach(k => { D[k] = el("line", { "stroke-width": S[k].getAttribute("stroke-width"), class: "h" }, fantasma); }); D.cabeza = el("circle", { r: 9.5, class: "cab" }, fantasma); pinta(0, D); }
    return { f, pinta };
  }
  /* Baja, aguanta, sube y descansa: el tempo de la repetición */
  const suave = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  function fase(f, s) { const [ba, su] = f.ritmo, T = ba + .35 + su + .45, x = s % T; return x < ba ? suave(x / ba) : x < ba + .35 ? 1 : x < ba + .35 + su ? 1 - suave((x - ba - .35) / su) : 0; }
  const vivos = new Set(), figs = new Map(); let corre = 0;
  function bucle(t) { if (!vivos.size) { corre = 0; return; } vivos.forEach(s => { const g = figs.get(s); if (g) g.pinta(fase(g.f, t / 1000)); }); corre = requestAnimationFrame(bucle); }
  const anima = svg => { if (quieto.matches) { figs.get(svg).pinta(1); return; } vivos.add(svg); if (!corre) corre = requestAnimationFrame(bucle); };
  const ojo = "IntersectionObserver" in window ? new IntersectionObserver(L => L.forEach(e => { if (e.isIntersecting) anima(e.target); else vivos.delete(e.target); }), { rootMargin: "80px" }) : null;
  $$("svg[data-fig]").forEach(s => { const g = monta(s, s.dataset.fig); if (!g) return; figs.set(s, g); g.pinta(quieto.matches ? 1 : 0); if (ojo) ojo.observe(s); else g.pinta(1); });

  /* ---------- Rutina y etapa ---------- */
  const VUELTAS = [2, 3, 3], PAUSA = [20, 20, 30], ENTRE = [45, 45, 60], SREP = [3.5, 3.5, 4];
  let rut = /^#b/.test(location.hash) ? "b" : "a", eta = Math.max(0, Math.min(2, store.get("endurace-fuerza-etapa", 0)));
  const ejs = r => $$(`#fz-${r} [data-ej]`).map(e => ({ id: e.dataset.ej, n: $("h3", e).textContent.trim(), clave: $(".fz-clave", e).textContent.trim(), r: (e.dataset.r || "").split(",").map(Number), s: (e.dataset.s || "").split(",").map(Number), lados: e.dataset.lados === "1", rapido: e.dataset.rapido === "1" }));
  const cuanto = (x, e = eta) => x.s[e] ? `${x.s[e]} s${x.lados ? " por lado" : ""}` : `${x.r[e]} ${x.lados ? "por pierna" : "repeticiones"}`;
  const segs = (x, e = eta) => (x.s[e] || x.r[e] * (x.rapido ? 2.5 : SREP[e])) * (x.lados ? 2 : 1);
  const minutos = (r, e = eta) => { const L = ejs(r); return Math.round((VUELTAS[e] * (L.reduce((t, x) => t + segs(x, e), 0) + PAUSA[e] * (L.length - 1)) + ENTRE[e] * (VUELTAS[e] - 1)) / 60 + 2); };
  function pinta() {
    $$("[data-rut]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.rut === rut))); ["a", "b"].forEach(r => { $("#fz-" + r).hidden = r !== rut; });
    $$("[data-eta]").forEach(b => b.setAttribute("aria-checked", String(+b.dataset.eta === eta)));
    $$(".fz-eta-txt p").forEach((p, i) => { p.hidden = i !== eta; });
    $$("[data-ej]").forEach(e => { const x = { r: (e.dataset.r || "").split(",").map(Number), s: (e.dataset.s || "").split(",").map(Number), lados: e.dataset.lados === "1" }; $(".fz-rep", e).textContent = `${VUELTAS[eta]} × ${cuanto(x)}`; });
    $("#fz-res").textContent = `${VUELTAS[eta]} vueltas · unos ${minutos(rut)} min`;
    const h = iso(new Date()), lun = new Date(); lun.setDate(lun.getDate() - (lun.getDay() + 6) % 7); const n = new Set(store.get("endurace-fuerza", []).filter(x => x.f >= iso(lun) && x.f <= h).map(x => x.f + x.r)).size;
    $("#fz-sem").textContent = n ? `Esta semana: ${Math.min(n, 2)} de 2 ${n >= 2 ? "✓" : ""}` : "";
  }
  $("#fz").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rut) { rut = b.dataset.rut; history.replaceState(null, "", "#" + rut); pinta(); }
    else if (b.dataset.eta !== undefined) { eta = +b.dataset.eta; store.set("endurace-fuerza-etapa", eta); pinta(); }
    else if (b.id === "fz-ir") empezar();
  });
  addEventListener("hashchange", () => { if (/^#[ab]$/.test(location.hash)) { rut = location.hash.slice(1); pinta(); } });

  /* ---------- Rutina guiada ---------- */
  let P = [], i = 0, queda = 0, fin = 0, reloj = 0, pausa = false, luz = null, audio = null, voz = store.get("endurace-fuerza-voz", true);
  const caja = $("#fz-guia");
  function pasos() {
    const L = ejs(rut), out = [{ t: "prep", s: 10, x: L[0] }];
    for (let v = 0; v < VUELTAS[eta]; v++) L.forEach((x, k) => {
      (x.lados ? [1, 2] : [0]).forEach(l => out.push({ t: "ej", x, v, k, l, n: L.length }));
      if (k < L.length - 1) out.push({ t: "pausa", s: PAUSA[eta], x: L[k + 1] }); else if (v < VUELTAS[eta] - 1) out.push({ t: "pausa", s: ENTRE[eta], x: L[0], vuelta: v + 2 });
    });
    return out;
  }
  function pita(f = 880, d = .12) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(.18, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + d); o.start(); o.stop(audio.currentTime + d); } catch (e) {} if (navigator.vibrate) navigator.vibrate(d > .2 ? 250 : 60); }
  function dice(t) { if (!voz || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = document.documentElement.lang === "en" ? "en-GB" : "es-ES"; speechSynthesis.speak(u); } catch (e) {} }
  async function despierta() { try { luz = await navigator.wakeLock.request("screen"); } catch (e) {} }
  function empezar() {
    P = pasos(); i = 0; pausa = false; caja.hidden = false; document.body.classList.add("fz-abierta"); despierta(); pita(660); mostrar(); $("#fz-ok").focus();
    if (window.Medir) Medir("fuerza_empezada", { rutina: rut, etapa: eta + 1 });
  }
  function cerrar() { clearInterval(reloj); caja.hidden = true; document.body.classList.remove("fz-abierta"); vivos.delete($("#fz-g-fig")); if (window.speechSynthesis) speechSynthesis.cancel(); if (luz) { luz.release().catch(() => {}); luz = null; } pinta(); $("#fz-ir").focus(); }
  const LADO = ["", "primera pierna", "segunda pierna"], LADOB = ["", "primer lado", "segundo lado"];
  function mostrar() {
    clearInterval(reloj); const p = P[i], ej = p.t === "ej", x = p.x, svg = $("#fz-g-fig"), seg = ej ? x.s[eta] || 0 : p.s;
    if (svg.dataset.fig !== x.id) { svg.dataset.fig = x.id; const g = monta(svg, x.id); figs.set(svg, g); } anima(svg);
    const lado = ej && p.l ? (x.s[eta] ? LADOB : LADO)[p.l] : "";
    caja.dataset.t = p.t; $("#fz-g-arr").textContent = ej ? `Vuelta ${p.v + 1} de ${VUELTAS[eta]} · ${p.k + 1} de ${p.n}` : p.t === "prep" ? "Prepárate" : p.vuelta ? `Descansa · viene la vuelta ${p.vuelta}` : "Descansa";
    $("#fz-g-n").textContent = ej ? x.n : `Siguiente: ${x.n}`; $("#fz-g-sub").textContent = ej ? [seg ? "" : cuanto(x), lado].filter(Boolean).join(" · ") : cuanto(x); $("#fz-g-cl").textContent = x.clave;
    $("#fz-ok").textContent = ej && !seg ? "Hecho" : "Saltar"; $("#fz-g-num").textContent = seg ? seg : ej ? x.r[eta] : ""; $("#fz-g-num").classList.toggle("rep", ej && !seg);
    $("#fz-g-bar").style.width = Math.round(i / P.length * 100) + "%"; $("#fz-pausa").hidden = !seg; $("#fz-pausa").textContent = "Pausa"; pausa = false;
    if (ej) { pita(1040, .3); dice(p.l === 2 ? "Cambia de lado" : `${x.n}. ${cuanto(x)}`); } else if (p.t === "pausa") dice(`Descansa. Siguiente, ${x.n}`);
    if (seg) { queda = seg; fin = Date.now() + seg * 1000; let ant = seg; reloj = setInterval(() => { if (pausa) return; queda = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); if (queda === ant) return; ant = queda; $("#fz-g-num").textContent = queda; if (queda > 0 && queda <= 3) pita(); if (queda <= 0) sigue(); }, 100); }
  }
  function sigue() {
    clearInterval(reloj); if (++i < P.length) return mostrar();
    store.set("endurace-fuerza", [...store.get("endurace-fuerza", []), { f: iso(new Date()), r: rut, e: eta + 1 }].slice(-80));
    caja.dataset.t = "fin"; $("#fz-g-arr").textContent = "Rutina terminada"; $("#fz-g-n").textContent = "Bien hecho"; $("#fz-g-sub").textContent = "Mañana puedes tener agujetas. Es normal y se pasa en uno o dos días."; $("#fz-g-num").textContent = "✓"; $("#fz-g-cl").textContent = ""; $("#fz-g-bar").style.width = "100%"; $("#fz-ok").textContent = "Cerrar"; $("#fz-pausa").hidden = true; pita(1320, .5); dice("Rutina terminada. Bien hecho.");
    if (window.Medir) Medir("fuerza_terminada", { rutina: rut, etapa: eta + 1 }); alaCuenta();
  }
  /* Con la sesión abierta, tus rutinas hechas van también a tu cuenta. Sin sesión, la página no carga nada más */
  const trae = src => new Promise((ok, mal) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
  async function alaCuenta() {
    try { if (!Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k))) return; if (!window.Cuenta) { await trae("cuenta-config.js?v=3"); await trae("cuenta.js?v=22"); } if (await Cuenta.juntarFuerza()) pinta(); } catch (e) {}
  }
  caja.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "fz-ok") caja.dataset.t === "fin" ? cerrar() : sigue();
    else if (b.id === "fz-x") { if (caja.dataset.t === "fin" || confirm("¿Dejar la rutina a medias?")) cerrar(); }
    else if (b.id === "fz-pausa") { pausa = !pausa; b.textContent = pausa ? "Seguir" : "Pausa"; if (!pausa) fin = Date.now() + queda * 1000; }
    else if (b.id === "fz-voz") { voz = !voz; store.set("endurace-fuerza-voz", voz); b.setAttribute("aria-pressed", String(voz)); if (!voz && window.speechSynthesis) speechSynthesis.cancel(); }
  });
  $("#fz-voz").setAttribute("aria-pressed", String(voz)); if (!window.speechSynthesis) $("#fz-voz").hidden = true;
  addEventListener("keydown", e => { if (caja.hidden) return; if (e.key === "Escape") $("#fz-x").click(); if (e.key === "Tab") { const L = $$("button:not([hidden])", caja), a = L.indexOf(document.activeElement); e.preventDefault(); L[(a + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !caja.hidden) despierta(); });
  pinta(); alaCuenta(); window.__fz = { FIG, postura, minutos };
})();
