/* ENDURACE LAB · "Tu temporada": historias tipo Wrapped generadas con el CSV.
   Usa los datos que deja el informe (lastS, lastEF, lastInt). Todo ocurre en el navegador. */
(() => {
  const MES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const ES = (v, d = 0) => v.toLocaleString("en-GB", {minimumFractionDigits: d, maximumFractionDigits: d});
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const hm = h => { const H = Math.floor(h), M = Math.round((h - H) * 60); return H + " h" + (M ? " " + M + " min" : ""); };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SLIDE_MS = 5200;

  /* ---------- 1. Cálculos ---------- */
  function stats(S0) {
    const S = S0.filter(s => s.t !== "Walking").length >= 5 ? S0.filter(s => s.t !== "Walking") : S0;
    const first = S[0].d, last = S[S.length - 1].d;
    const hours = S.reduce((a, s) => a + s.h, 0);
    const km = {}; S.forEach(s => { if (s.km > 0) km[s.t] = (km[s.t] || 0) + s.km; });
    const kmTot = ["Swimming", "Cycling", "Running", "Rowing", "Esquí de fondo"].reduce((a, k) => a + (km[k] || 0), 0);
    const months = {}; S.forEach(s => { const k = s.d.getFullYear() * 12 + s.d.getMonth(); months[k] = (months[k] || 0) + s.h; });
    const mk = Object.keys(months).map(Number).sort((a, b) => a - b).slice(-12);
    const best = mk.reduce((a, k) => months[k] > months[a] ? k : a, mk[0]);
    const LS = S.filter(s => !["Other", "Raqueta", "Strength"].includes(s.t)), longest = (LS.length ? LS : S).reduce((a, s) => s.h > a.h ? s : a, (LS.length ? LS : S)[0]);
    const days = [...new Set(S.map(s => Math.round(new Date(s.d.getFullYear(), s.d.getMonth(), s.d.getDate()) / 864e5)))].sort((a, b) => a - b);
    let streak = 1, run = 1; for (let i = 1; i < days.length; i++) { run = days[i] - days[i - 1] === 1 ? run + 1 : 1; streak = Math.max(streak, run); }
    const ef = ((typeof lastEF !== "undefined" && lastEF) || []).slice().sort((a, b) => b.chg - a.chg)[0] || null;
    const I = typeof lastInt !== "undefined" ? lastInt : null;
    const weeks = Math.max(1, Math.round((last - first) / 6048e5));
    let type;
    if (I && I.lo >= 75) type = ["DIESEL ENGINE", "Lots of easy hours and intensity in its place. You build your base like the pros."];
    else if (I && I.mo >= I.hi) type = ["TEMPO SPIRIT", "You love that “comfortably hard” pace. If you make your easy runs easier, your intervals will be even better."];
    else if (I) type = ["INTERVAL MODE", "Pushing hard is your thing. With a bit more easy volume to absorb it, your ceiling rises."];
    else if (streak >= 7) type = ["CONSISTENCY MACHINE", "Few people miss fewer sessions than you. Consistency is what pays off most in endurance."];
    else type = ["FREE SPIRIT", "You train when and how you can. With a bit of structure, every hour will count for more."];
    return {first, last, hours, n: S.length, km, kmTot, months, mk, best, longest, streak, ef, type, weeks};
  }

  /* ---------- 2. Pantallas ---------- */
  const range = st => `${MES[st.first.getMonth()].slice(0, 3)} ${st.first.getFullYear()} — ${MES[st.last.getMonth()].slice(0, 3)} ${st.last.getFullYear()}`.toUpperCase();
  function slides(st) {
    const L = [];
    L.push(`<div class="sl sl-intro"><p class="sk">ENDURACE<span>_LAB</span> PRESENTS</p><h2>YOUR<br><span class="outline">SEASON</span></h2><p class="sr">${range(st)}</p><p class="tap">Tap to continue →</p></div>`);
    L.push(`<div class="sl"><p class="sk">YOU'VE TRAINED</p><p class="big"><b data-count="${Math.round(st.hours)}">${ES(Math.round(st.hours))}</b></p><p class="unit">HOURS</p><p class="sub">That's <b>${ES(st.hours / 24, 1)} days</b> non-stop, spread over <b>${ES(st.n)} workouts</b>. Not counting walks.</p></div>`);
    if (st.kmTot >= 10) {
      const rows = ["Swimming", "Cycling", "Running", "Rowing", "Esquí de fondo"].filter(k => st.km[k] >= 1)
        .map(k => `<li><span>${k}</span><b>${ES(st.km[k], st.km[k] < 100 ? 1 : 0)} km</b></li>`).join("");
      const cam = st.kmTot / 780;
      const cmp = cam >= 1 ? `It's like walking the French Way of St James <b>${ES(cam, 1)} times</b>.` : `It's <b>${Math.round(cam * 100)}%</b> of the French Way of St James.`;
      L.push(`<div class="sl"><p class="sk">YOU'VE COVERED</p><p class="big"><b data-count="${Math.round(st.kmTot)}">${ES(Math.round(st.kmTot))}</b></p><p class="unit">KILOMETRES</p><ul class="kml">${rows}</ul><p class="sub">${cmp}</p></div>`);
    }
    if (st.mk.length >= 2) {
      const mx = Math.max(...st.mk.map(k => st.months[k]));
      const bars = st.mk.map(k => `<span class="mb${k === st.best ? " on" : ""}" style="--h:${Math.max(4, st.months[k] / mx * 100)}%"><i></i><em>${MES[k % 12].slice(0, 1).toUpperCase()}</em></span>`).join("");
      L.push(`<div class="sl"><p class="sk">YOUR STRONGEST MONTH</p><h2 class="word">${MES[st.best % 12].toUpperCase()}</h2><p class="sub"><b>${hm(st.months[st.best])}</b> of training in a single month.</p><div class="months">${bars}</div></div>`);
    }
    const lg = st.longest;
    L.push(`<div class="sl"><p class="sk">YOUR LONGEST SESSION</p><p class="big"><b>${hm(lg.h).replace(" min", "'")}</b></p><p class="sub">${lg.t}${lg.n ? ` · «${esc(lg.n.slice(0, 40))}»` : ""}<br>${lg.d.getDate()} of ${MES[lg.d.getMonth()]}${lg.km > 1 ? ` · ${ES(lg.km, 1)} km` : ""}</p></div>`);
    if (st.streak >= 3) L.push(`<div class="sl"><p class="sk">YOUR BEST STREAK</p><p class="big"><b data-count="${st.streak}">${st.streak}</b></p><p class="unit">DAYS IN A ROW</p><p class="sub">training without a single day off. That's commitment.</p></div>`);
    if (st.ef && Math.abs(st.ef.chg) >= 2) {
      const up = st.ef.chg > 0;
      L.push(`<div class="sl"><p class="sk">YOUR ENGINE · ${st.ef.t.toUpperCase()}</p><p class="big"><b>${up ? "+" : "−"}${ES(Math.abs(st.ef.chg), 1)}</b><small>%</small></p><p class="unit">EFFICIENCY</p><p class="sub">${up ? (st.ef.t === "Running" ? "You run faster at the same heart rate." : "You push more watts at the same heart rate.") + " Your aerobic base has grown." : "Your efficiency has dropped: heat, fatigue or too little easy work. There's room for next time."}</p></div>`);
    }
    L.push(`<div class="sl sl-type"><p class="sk">YOUR ATHLETE TYPE</p><h2 class="word">${st.type[0]}</h2><p class="sub">${st.type[1]}</p></div>`);
    L.push(`<div class="sl sl-share"><p class="sk">YOUR SEASON, IN ONE IMAGE</p><div class="share-img"><img id="tp-img" alt="Summary of your season"></div><div class="share-actions"><button type="button" class="button button-orange" id="tp-share">Share <span>↗</span></button><button type="button" class="button button-outline" id="tp-dl">Download</button></div><a class="share-next" href="pro">Want the next one to be even better? Discover LAB PRO ↗</a></div>`);
    return L;
  }

  /* ---------- 3. Imagen para compartir (1080×1920) ---------- */
  async function image(st) {
    try { await Promise.all([document.fonts.load('800 100px "Archivo"'), document.fonts.load('600 30px "Inter"')]); } catch (e) {}
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), O = "#ff5b1f", WH = "#f3f1ec", MU = "#8d8b86", HEAD = '"Archivo", Impact, sans-serif', BODY = '"Inter", Arial, sans-serif';
    /* Letra grande que nunca se sale: baja el tamaño hasta que cabe en «max» píxeles */
    const fit = (t, size, max) => { let f = size; g.font = `800 ${f}px ${HEAD}`; while (g.measureText(t).width > max && f > 40) { f -= 4; g.font = `800 ${f}px ${HEAD}`; } return f; };
    g.fillStyle = "#09090a"; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * .85, H * .12, 0, W * .85, H * .12, 900); glow.addColorStop(0, "rgba(255,91,31,.42)"); glow.addColorStop(1, "rgba(255,91,31,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(255,255,255,.05)"; g.lineWidth = 2; for (let x = 90; x < W; x += 90) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    const P = 90; g.textBaseline = "alphabetic";
    g.font = `800 46px ${HEAD}`; g.fillStyle = WH; g.fillText("ENDURACE", P, 150); const w1 = g.measureText("ENDURACE").width; g.fillStyle = O; g.fillText("_LAB", P + w1, 150);
    g.font = `600 30px ${BODY}`; g.fillStyle = O; g.fillText(range(st), P, 260);
    fit("TEMPORADA", 190, W - 2 * P); g.fillStyle = WH; g.fillText("MI", P, 460); g.fillStyle = O; g.fillText("TEMPORADA", P, 640);
    const box = (x, y, v, l) => { g.fillStyle = "rgba(255,255,255,.04)"; g.fillRect(x, y, 430, 250); g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 2; g.strokeRect(x, y, 430, 250);
      fit(v, 120, 430 - 72); g.fillStyle = WH; g.fillText(v, x + 36, y + 150); g.font = `700 26px ${BODY}`; g.fillStyle = O; g.fillText(l, x + 38, y + 205); };
    box(P, 740, ES(Math.round(st.hours)), "HORAS");
    box(P + 470, 740, st.kmTot >= 10 ? ES(Math.round(st.kmTot)) : ES(st.n), st.kmTot >= 10 ? "KILÓMETROS" : "ENTRENOS");
    box(P, 1030, ES(st.n), "ENTRENOS");
    box(P + 470, 1030, st.ef && Math.abs(st.ef.chg) >= 2 ? (st.ef.chg > 0 ? "+" : "−") + ES(Math.abs(st.ef.chg), 0) + "%" : String(st.streak), st.ef && Math.abs(st.ef.chg) >= 2 ? "EFICIENCIA" : "STREAK DAYS");
    g.font = `700 30px ${BODY}`; g.fillStyle = MU; g.fillText("ATHLETE TYPE", P, 1420);
    let fs = 150; g.font = `800 ${fs}px ${HEAD}`; while (g.measureText(st.type[0]).width > W - 2 * P && fs > 60) { fs -= 6; g.font = `800 ${fs}px ${HEAD}`; }
    g.fillStyle = O; g.fillText(st.type[0], P, 1420 + fs * .95);
    g.fillStyle = O; g.fillRect(P, H - 230, W - 2 * P, 4);
    g.font = `600 34px ${BODY}`; g.fillStyle = WH; g.fillText("Analyse your season for free at", P, H - 150);
    g.font = `800 52px ${HEAD}`; g.fillStyle = O; g.fillText("ENDURACE-LAB.COM", P, H - 88);
    return c;
  }

  /* ---------- 4. Reproductor ---------- */
  let downAt = 0, dlg, cur = 0, L = [], timer = null, t0 = 0, left = SLIDE_MS, paused = false, st = null, canvas = null, opener = null;
  function build() {
    dlg = document.createElement("div");
    dlg.className = "tp"; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", "Your season"); dlg.hidden = true;
    dlg.innerHTML = `<div class="tp-story"><div class="tp-bars"></div><button class="tp-x" type="button" aria-label="Cerrar">✕</button><div class="tp-stage" aria-live="polite"></div><button class="tp-prev" type="button" aria-label="Anterior"></button><button class="tp-next" type="button" aria-label="Siguiente"></button></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector(".tp-x").addEventListener("click", close);
    const held = () => downAt && performance.now() - downAt > 300;
    dlg.querySelector(".tp-prev").addEventListener("click", () => { if (!held()) go(cur - 1); downAt = 0; });
    dlg.querySelector(".tp-next").addEventListener("click", () => { if (!held()) go(cur + 1); downAt = 0; });
    const stage = dlg.querySelector(".tp-story");
    stage.addEventListener("pointerdown", e => { if (e.target.closest(".tp-x,.share-actions,.share-next")) return; downAt = performance.now(); pause(true); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => stage.addEventListener(ev, () => pause(false)));
    dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
    document.addEventListener("keydown", e => {
      if (dlg.hidden) return;
      if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(cur + 1); else if (e.key === "ArrowLeft") go(cur - 1);
      else if (e.key === "Tab") { const f = [...dlg.querySelectorAll("button,a")].filter(x => !x.hidden && x.offsetParent); if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } }
    });
  }
  function count(el) {
    const end = +el.dataset.count; if (reduce || !end) return;
    const t = performance.now(), d = 1100;
    const step = n => { const p = Math.min(1, (n - t) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = ES(Math.round(end * e)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function go(i) {
    if (i < 0) i = 0;
    if (i >= L.length) return close();
    cur = i;
    const stage = dlg.querySelector(".tp-stage");
    stage.innerHTML = L[cur];
    stage.querySelectorAll("[data-count]").forEach(count);
    dlg.querySelectorAll(".tp-bars i").forEach((b, k) => { b.className = k < cur ? "done" : ""; b.style.animation = "none"; });
    dlg.querySelector(".tp-prev").hidden = cur === 0;
    if (stage.querySelector(".sl-share")) share();
    clearTimeout(timer); left = SLIDE_MS;
    if (!reduce && cur < L.length - 1) run(); else dlg.querySelectorAll(".tp-bars i")[cur].className = "done";
  }
  function run() {
    const bar = dlg.querySelectorAll(".tp-bars i")[cur];
    bar.style.animation = "none"; void bar.offsetWidth;
    bar.style.animation = `tpfill ${SLIDE_MS}ms linear forwards`; bar.style.animationPlayState = "running";
    t0 = performance.now(); timer = setTimeout(() => go(cur + 1), left);
  }
  function pause(on) {
    if (reduce || dlg.hidden || cur >= L.length - 1 || paused === on) return;
    paused = on;
    const bar = dlg.querySelectorAll(".tp-bars i")[cur];
    if (on) { clearTimeout(timer); left -= performance.now() - t0; bar.style.animationPlayState = "paused"; }
    else { bar.style.animationPlayState = "running"; t0 = performance.now(); timer = setTimeout(() => go(cur + 1), Math.max(0, left)); }
  }
  async function share() {
    canvas = canvas || await image(st);
    const img = document.getElementById("tp-img"); if (img) img.src = canvas.toDataURL("image/png");
    const file = () => new Promise(r => canvas.toBlob(b => r(new File([b], "mi-temporada-endurace-lab.png", {type: "image/png"})), "image/png"));
    const dl = async () => { const f = await file(), u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
    document.getElementById("tp-dl").onclick = dl;
    const sb = document.getElementById("tp-share");
    sb.onclick = async () => {
      const f = await file();
      if (navigator.canShare && navigator.canShare({files: [f]})) {
        try { await navigator.share({files: [f], title: "My season", text: "My season on ENDURACE LAB. Analyse yours for free: https://www.endurace-lab.com/laboratorio"}); } catch (e) {}
      } else dl();
    };
  }
  function open() {
    if (typeof lastS === "undefined" || !lastS) return;
    if (!dlg) build();
    opener = document.activeElement;
    st = stats(lastS); canvas = null; L = slides(st);
    dlg.querySelector(".tp-bars").innerHTML = L.map(() => "<span><i></i></span>").join("");
    dlg.hidden = false; document.documentElement.classList.add("tp-open"); paused = false;
    go(0); dlg.querySelector(".tp-x").focus();
  }
  function close() {
    clearTimeout(timer); dlg.hidden = true; document.documentElement.classList.remove("tp-open");
    if (opener) opener.focus();
  }
  document.getElementById("wrapped-open").addEventListener("click", open);
})();
