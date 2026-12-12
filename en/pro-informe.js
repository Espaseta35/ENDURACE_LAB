/* ENDURACE LAB · Análisis LAB PRO dentro del informe del laboratorio.
   Usa los datos ya leídos (lastS) y las funciones del laboratorio (pmc, monday…).
   Con cuenta PRO se ve todo; sin ella, un adelanto difuminado con tus propios datos.
   Paleta de disciplinas validada (modo oscuro, superficie #11151a): carrera, ciclismo, natación, otros. */
(() => {
  const box = document.getElementById("pro-out");
  if (!box) return;
  const COL = { Carrera: "#f06a2a", Ciclismo: "#338ced", "Swimming": "#00a888", Otros: "#d28e05" };
  const DISC = ["Running", "Cycling", "Swimming", "Other"];
  const SEQ = ["#1d232a", "#4a2614", "#7f3716", "#c04c1a", "#ff7a3d"];   /* una sola tonalidad, de tenue a intensa */
  const f1 = (v, d = 1) => (v ?? 0).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const dd = d => d.getDate() + "/" + (d.getMonth() + 1);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pace = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const disc = t => DISC.includes(t) ? t : "Other";
  const DIAS = ["L", "M", "X", "J", "V", "S", "D"];

  const esPro = () => {
    try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)), v = k && JSON.parse(localStorage.getItem(k)); return !!(v && v.user && v.user.app_metadata && v.user.app_metadata.plan === "pro"); }
    catch (e) { return false; }
  };

  /* ---------- datos diarios ---------- */
  function diarios(S) {
    const rate = {};
    for (const t of new Set(S.map(s => s.t))) { const r = S.filter(s => s.t == t && s.tss > 0).map(s => s.tss / s.h).sort((a, b) => a - b); rate[t] = r.length ? r[r.length >> 1] : 55; }
    const ini = new Date(S[0].d); ini.setHours(0, 0, 0, 0);
    const n = Math.round((S[S.length - 1].d - ini) / 864e5) + 1;
    const D = Array.from({ length: n }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return { d, tss: 0, h: 0, n: 0, por: {} }; });
    for (const s of S) {
      const x = D[Math.round((s.d - ini) / 864e5)]; if (!x) continue;
      const carga = s.tss > 0 ? s.tss : rate[s.t] * s.h, k = disc(s.t);
      x.tss += carga; x.h += s.h; x.n++; x.por[k] = (x.por[k] || 0) + s.h;
    }
    return D;
  }

  /* ---------- tooltip compartido ---------- */
  let tip;
  function tooltip() {
    if (tip) return; tip = document.createElement("div"); tip.className = "pro-tip"; tip.hidden = true; document.body.appendChild(tip);
    box.addEventListener("pointermove", e => {
      const t = e.target.closest("[data-tip]");
      if (!t || box.classList.contains("locked")) { tip.hidden = true; return; }
      tip.innerHTML = t.dataset.tip; tip.hidden = false;
      const w = tip.offsetWidth, x = Math.min(innerWidth - w - 10, Math.max(10, e.clientX - w / 2));
      tip.style.left = x + "px"; tip.style.top = (e.clientY + scrollY - tip.offsetHeight - 14) + "px";
    });
    box.addEventListener("pointerleave", () => { tip.hidden = true; });
  }

  /* ---------- bloques ---------- */
  function records(S, D) {
    const sem = {}; for (const x of D) { const m = monday(x.d).getTime(); sem[m] = (sem[m] || 0) + x.h; }
    const semMax = Object.entries(sem).sort((a, b) => b[1] - a[1])[0];
    const diaMax = D.reduce((a, x) => x.tss > a.tss ? x : a, D[0]);
    const larga = t => S.filter(s => s.t === t && s.km > 0).sort((a, b) => b.km - a.km)[0];
    const run = larga("Running"), bike = larga("Cycling");
    let racha = 0, r = 0; for (const x of D) { r = x.n ? r + 1 : 0; racha = Math.max(racha, r); }
    const nsem = Object.keys(sem).length, buenas = Object.keys(sem).filter(m => D.filter(x => monday(x.d).getTime() == m && x.n).length >= 3).length;
    const T = [
      [f1(semMax[1]) + " h", "biggest week", "week of " + dd(new Date(+semMax[0]))],
      [Math.round(diaMax.tss) + "", "highest-load day (TSS)", dd(diaMax.d)],
      run ? [f1(run.km) + " km", "longest run", dd(run.d)] : null,
      bike ? [f1(bike.km, 0) + " km", "longest bike ride", dd(bike.d)] : null,
      [racha + " days", "training streak", ""],
      [Math.round(buenas / nsem * 100) + " %", "weeks with 3+ days", `${buenas} de ${nsem}`]
    ].filter(Boolean);
    return `<div class="pro-recs">${T.map(t => `<div><b>${t[0]}</b><span>${t[1]}</span><em>${t[2]}</em></div>`).join("")}</div>`;
  }

  function heatmap(D) {
    const ini = monday(D[0].d), semanas = Math.ceil((D[D.length - 1].d - ini) / 6048e5 + 1 / 7) + 1;
    const max = Math.max(...D.map(x => x.tss)) || 1, q = v => v <= 0 ? 0 : Math.min(4, 1 + Math.floor(v / max * 4 * .999));
    const g = 4, L = 22, c = Math.max(12, Math.min(34, Math.floor((1000 - L) / semanas) - g)), W = L + semanas * (c + g), H = 7 * (c + g) + 22;
    let svg = `<svg class="pro-svg" viewBox="0 0 ${W} ${H}" style="width:${W}px;max-width:none" role="img" aria-label="Calendario de constancia">`;
    DIAS.forEach((d, i) => { if (i % 2 === 0) svg += `<text x="0" y="${i * (c + g) + c / 2 + 4}" class="ax">${d}</text>`; });
    let mesPrev = -1;
    for (const x of D) {
      const w = Math.floor((monday(x.d) - ini) / 6048e5), dw = (x.d.getDay() + 6) % 7, X = L + w * (c + g), Y = dw * (c + g);
      if (x.d.getDate() <= 7 && dw === 0 && x.d.getMonth() !== mesPrev) { mesPrev = x.d.getMonth(); svg += `<text x="${X}" y="${H - 4}" class="ax">${x.d.toLocaleDateString("en-GB", { month: "short" })}</text>`; }
      svg += `<rect x="${X}" y="${Y}" width="${c}" height="${c}" rx="3" fill="${SEQ[q(x.tss)]}" data-tip="<b>${x.d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</b><br>${x.n ? `${f1(x.h)} h · ${x.n} ${x.n > 1 ? "sesiones" : "session"} · load ${Math.round(x.tss)}` : "Rest"}"/>`;
    }
    svg += `</svg>`;
    return `<div class="scroll">${svg}</div><p class="pro-legend"><span>Less</span>${SEQ.map(c => `<i style="background:${c}"></i>`).join("")}<span>More load</span></p>`;
  }

  function volumen(D) {
    const sem = []; const ini = monday(D[0].d);
    for (const x of D) { const w = Math.floor((monday(x.d) - ini) / 6048e5); sem[w] = sem[w] || { d: new Date(ini.getTime() + w * 6048e5), por: {} }; for (const k in x.por) sem[w].por[k] = (sem[w].por[k] || 0) + x.por[k]; }
    const usados = DISC.filter(k => sem.some(s => s && s.por[k] > 0));
    const tot = s => usados.reduce((a, k) => a + (s.por[k] || 0), 0), max = Math.max(...sem.map(s => s ? tot(s) : 0)) || 1;
    const n = sem.length, H = 190, L = 34, bw = Math.max(6, Math.min(56, (1000 - L) / n - 6)), W = L + n * (bw + 6);
    let svg = `<svg class="pro-svg" viewBox="0 0 ${W} ${H + 24}" style="min-width:560px" role="img" aria-label="Horas por semana y deporte">`;
    [0, .5, 1].forEach(f => svg += `<line class="grid" x1="${L}" x2="${W}" y1="${H - f * H}" y2="${H - f * H}"/><text class="ax" x="0" y="${H - f * H + 4}">${f1(max * f, 0)}h</text>`);
    sem.forEach((s, i) => {
      if (!s) return; let y = H; const X = L + i * (bw + 6);
      const det = usados.filter(k => s.por[k]).map(k => `<i style='background:${COL[k]}'></i>${k}: ${f1(s.por[k])} h`).join("<br>");
      usados.forEach(k => { const v = s.por[k] || 0; if (!v) return; const h = v / max * H; y -= h; svg += `<rect x="${X}" y="${y + 1}" width="${bw}" height="${Math.max(0, h - 2)}" fill="${COL[k]}" rx="2"/>`; });
      svg += `<rect x="${X - 2}" y="0" width="${bw + 4}" height="${H}" fill="transparent" data-tip="<b>Week of ${dd(s.d)}</b> · ${f1(tot(s))} h<br>${det}"/>`;
      if (i % Math.ceil(n / 8) === 0) svg += `<text class="ax" x="${X}" y="${H + 16}">${dd(s.d)}</text>`;
    });
    svg += `</svg>`;
    return `<p class="pro-legend">${usados.map(k => `<span class="lg"><i style="background:${COL[k]}"></i>${k}</span>`).join("")}</p><div class="scroll">${svg}</div>`;
  }

  function acwr(D) {
    const P = []; for (let i = 27; i < D.length; i++) { const a = D.slice(i - 6, i + 1).reduce((s, x) => s + x.tss, 0) / 7, c = D.slice(i - 27, i + 1).reduce((s, x) => s + x.tss, 0) / 28; if (c > 0) P.push({ d: D[i].d, r: a / c }); }
    if (P.length < 7) return `<p class="need">I need at least 5 weeks of data to calculate your overload risk.</p>`;
    const W = 1000, H = 200, L = 34, top = Math.max(2, ...P.map(p => p.r)) * 1.05, x = i => L + i / (P.length - 1) * (W - L - 10), y = v => H - v / top * H;
    let svg = `<svg class="pro-svg" viewBox="0 0 ${W} ${H + 24}" style="min-width:640px" role="img" aria-label="Relación entre carga aguda y crónica">`;
    svg += `<rect x="${L}" y="${y(1.3)}" width="${W - L - 10}" height="${y(.8) - y(1.3)}" class="band-ok"/><rect x="${L}" y="${y(top)}" width="${W - L - 10}" height="${y(1.5) - y(top)}" class="band-bad"/>`;
    [0.8, 1.3, 1.5].forEach(v => svg += `<text class="ax" x="0" y="${y(v) + 4}">${f1(v)}</text>`);
    svg += `<text class="ax okt" x="${L + 8}" y="${y(1.3) + 14}">optimal zone</text><text class="ax badt" x="${L + 8}" y="${y(Math.min(top, 1.5 + (top - 1.5) / 2)) + 4}">injury risk</text>`;
    svg += `<polyline class="pro-line" points="${P.map((p, i) => `${x(i).toFixed(1)},${y(p.r).toFixed(1)}`).join(" ")}"/>`;
    const paso = Math.max(1, Math.round(P.length / 60));
    P.forEach((p, i) => { if (i % paso === 0 || i === P.length - 1) svg += `<rect x="${x(i) - (W / P.length) * paso / 2}" y="0" width="${(W / P.length) * paso}" height="${H}" fill="transparent" data-tip="<b>${dd(p.d)}</b> · ACWR ${f1(p.r, 2)}<br>${p.r > 1.5 ? "High risk" : p.r > 1.3 ? "Above optimal" : p.r < .8 ? "Low load" : "Optimal zone"}"/>`; });
    const u = P[P.length - 1]; svg += `<circle cx="${x(P.length - 1)}" cy="${y(u.r)}" r="5" class="pro-dot"/>`;
    for (let k = 0; k < 6; k++) { const i = Math.round(k / 5 * (P.length - 1)); svg += `<text class="ax" x="${x(i) - 12}" y="${H + 18}">${dd(P[i].d)}</text>`; }
    svg += `</svg>`;
    const [est, txt] = u.r > 1.5 ? ["rojo", "High risk: you've raised your load much faster than you're used to. Ease off for a few days."] : u.r > 1.3 ? ["ambar", "Above optimal: watch how you feel and don't add more this week."] : u.r < .8 ? ["gris", "Low load for what you're used to: fine if you're recovering; if not, you can build."] : ["verde", "In the optimal zone: you progress without spiking injury risk."];
    return `<div class="pro-hero"><p class="sem sem-${est}"><i></i>${f1(u.r, 2)}</p><p>${txt}</p></div><div class="scroll">${svg}</div>
      <p class="mute small">ACWR = average load of the last 7 days ÷ that of the last 28. Between 0.8 and 1.3 is the zone where injury risk is lowest.</p>`;
  }

  function prevision(S, D) {
    let c; try { c = JSON.parse(localStorage.getItem("endurace-carrera")); } catch (e) {}
    const p = typeof pmc === "function" ? pmc(S) : null;
    if (!p) return `<p class="need">For the forecast I need your load (TSS or heart rate) in most workouts.</p>`;
    const ult = D[D.length - 1].d;
    if (!c || !c.d) return `<p class="need">Add your race in the <a href="laboratorio#cuenta">countdown</a> or in <a href="mi-cuenta#calendario">your calendar</a> and I'll tell you the fitness and form you'll arrive with.</p>`;
    const race = new Date(c.d + "T00:00:00"), N = Math.round((race - ult) / 864e5);
    if (N <= 0 || N > 180) return `<p class="need">Your race (${esc(c.n || "objetivo")}) ${N <= 0 ? "has already passed relative to your data" : "is more than 6 months away"}: the forecast works up to 6 months ahead.</p>`;
    const L0 = D.slice(-28).reduce((a, x) => a + x.tss, 0) / 28;
    let ctl = p.ctl, atl = p.atl; const F = [];
    for (let i = 1; i <= N; i++) { const r = N - i, carga = r === 0 ? 0 : r > 14 ? L0 : r > 7 ? .6 * L0 : .45 * L0; if (r === 0) { F.push({ d: race, ctl, tsb: ctl - atl }); break; } ctl += (carga - ctl) / 42; atl += (carga - atl) / 7; const d = new Date(ult); d.setDate(ult.getDate() + i); F.push({ d, ctl, tsb: ctl - atl }); }
    const H0 = p.out.slice(-42).map(o => ({ d: o.d, ctl: o.ctl })), all = [...H0, ...F], W = 1000, H = 190, L = 34;
    const top = Math.max(...all.map(o => o.ctl)) * 1.12, bot = Math.min(...all.map(o => o.ctl)) * .85, x = i => L + i / (all.length - 1) * (W - L - 10), y = v => H - (v - bot) / (top - bot) * H;
    let svg = `<svg class="pro-svg" viewBox="0 0 ${W} ${H + 24}" style="min-width:640px" role="img" aria-label="Previsión de forma hasta la carrera">`;
    svg += `<line class="grid" x1="${x(H0.length - 1)}" x2="${x(H0.length - 1)}" y1="0" y2="${H}"/><text class="ax" x="${x(H0.length - 1) + 6}" y="12">today</text>`;
    svg += `<polyline class="pro-line" points="${H0.map((o, i) => `${x(i).toFixed(1)},${y(o.ctl).toFixed(1)}`).join(" ")}"/>`;
    svg += `<polyline class="pro-line dash" points="${all.slice(H0.length - 1).map((o, i) => `${x(i + H0.length - 1).toFixed(1)},${y(o.ctl).toFixed(1)}`).join(" ")}"/>`;
    const fin = F[F.length - 1]; svg += `<circle cx="${x(all.length - 1)}" cy="${y(fin.ctl)}" r="6" class="pro-dot"/><text class="ax" x="${x(all.length - 1) - 70}" y="${y(fin.ctl) - 12}">🏁 ${dd(race)}</text>`;
    all.forEach((o, i) => { if (i % 2 === 0) svg += `<rect x="${x(i) - 6}" y="0" width="12" height="${H}" fill="transparent" data-tip="<b>${dd(o.d)}</b>${i >= H0.length ? " (forecast)" : ""}<br>Fitness ${f1(o.ctl, 0)}${o.tsb != null ? ` · form ${o.tsb > 0 ? "+" : ""}${f1(o.tsb, 0)}` : ""}"/>`; });
    [bot, (bot + top) / 2, top].forEach(v => svg += `<text class="ax" x="0" y="${y(v) + 4}">${f1(v, 0)}</text>`);
    svg += `</svg>`;
    const t = fin.tsb, ok = t >= 5 && t <= 25;
    return `<div class="pro-hero two"><div><b>${f1(fin.ctl, 0)}</b><span>fitness on race day</span></div><div><b>${t > 0 ? "+" : ""}${f1(t, 0)}</b><span>form on race day</span></div>
      <p>${ok ? "With a normal taper you'd arrive <b>fresh and fit</b>: good plan." : t < 5 ? "You'd arrive <b>still tired</b>: lengthen the taper or cut the load more in the last 2 weeks." : "You'd arrive <b>too rested</b>: you can keep a bit more load until 10 days before."}</p></div>
      <div class="scroll">${svg}</div><p class="mute small">Forecast for ${esc(c.n || "your race")} keeping your average load of the last 4 weeks, cutting it by 40% two weeks before and by 55% in the last one. It's an estimate.</p>`;
  }

  function ritmo(S) {
    const R = S.filter(s => s.t === "Running" && s.km >= 3 && s.h >= .33 && s.hr > 60);
    if (R.length < 6) return null;
    const med = [...R].map(s => s.hr).sort((a, b) => a - b)[R.length >> 1];
    const suaves = R.filter(s => s.IF > 0 ? s.IF <= .8 : s.hr <= med), M = {};
    for (const s of suaves) { const k = s.d.getFullYear() + "-" + String(s.d.getMonth() + 1).padStart(2, "0"); (M[k] = M[k] || []).push(s); }
    const P = Object.entries(M).sort().map(([k, L]) => { const km = L.reduce((a, s) => a + s.km, 0), h = L.reduce((a, s) => a + s.h, 0); return { k, p: h * 3600 / km, hr: L.reduce((a, s) => a + s.hr * s.h, 0) / h, n: L.length }; });
    if (P.length < 2) return null;
    const W = 1000, H = 170, L = 46, lo = Math.min(...P.map(p => p.p)) * .97, hi = Math.max(...P.map(p => p.p)) * 1.03, x = i => L + i / (P.length - 1) * (W - L - 30), y = v => 14 + (v - lo) / (hi - lo) * (H - 28);
    let svg = `<svg class="pro-svg" viewBox="0 0 ${W} ${H + 26}" style="min-width:560px" role="img" aria-label="Ritmo en rodajes suaves por mes">`;
    [lo, hi].forEach(v => svg += `<text class="ax" x="0" y="${y(v) + 4}">${pace(v)}</text>`);
    svg += `<polyline class="pro-line" style="stroke:${COL.Carrera}" points="${P.map((p, i) => `${x(i).toFixed(1)},${y(p.p).toFixed(1)}`).join(" ")}"/>`;
    P.forEach((p, i) => { const mes = new Date(p.k + "-01T00:00:00").toLocaleDateString("en-GB", { month: "short", year: "2-digit" }); svg += `<circle cx="${x(i)}" cy="${y(p.p)}" r="6" class="pro-dot" style="fill:${COL.Carrera}"/><rect x="${x(i) - 20}" y="0" width="40" height="${H}" fill="transparent" data-tip="<b>${mes}</b><br>${pace(p.p)} /km at ${Math.round(p.hr)} bpm · ${p.n} easy runs"/><text class="ax" x="${x(i) - 16}" y="${H + 20}">${mes}</text>`; });
    svg += `</svg>`;
    const a = P[0], b = P[P.length - 1], dif = a.p - b.p;
    return `<div class="pro-hero"><p><b>${pace(b.p)} /km</b> in your easy runs last month${Math.abs(dif) >= 3 ? `, <b>${pace(Math.abs(dif))} ${dif > 0 ? "faster" : "slower"}</b> than in ${new Date(a.k + "-01T00:00:00").toLocaleDateString("en-GB", { month: "long" })}` : ""} (average heart rate ${Math.round(a.hr)} → ${Math.round(b.hr)} bpm).</p></div>
      <div class="scroll">${svg}</div><p class="mute small">Higher is faster. Counts easy runs (IF of 0.80 or less, or heart rate below your median).</p>`;
  }

  function semanaTipo(D) {
    const h = Array(7).fill(0), n = Array(7).fill(0);
    for (const x of D) { const i = (x.d.getDay() + 6) % 7; h[i] += x.h; n[i]++; }
    const m = h.map((v, i) => n[i] ? v / n[i] : 0), max = Math.max(...m) || 1, top = m.indexOf(max), W = 560, H = 140, bw = 52;
    let svg = `<svg class="pro-svg" viewBox="0 0 ${W} ${H + 24}" style="max-width:${W}px" role="img" aria-label="Horas medias por día de la semana">`;
    m.forEach((v, i) => { const hh = v / max * H, X = 20 + i * (bw + 26); svg += `<rect x="${X}" y="${H - hh}" width="${bw}" height="${Math.max(2, hh)}" rx="4" fill="${i === top ? "#f06a2a" : "#3a434c"}" data-tip="<b>${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]}</b><br>${f1(v)} h on average"/><text class="ax" x="${X + bw / 2 - 4}" y="${H + 18}">${DIAS[i]}</text>`; });
    svg += `</svg>`;
    return `<div class="scroll">${svg}</div><p class="mute small">Your hardest day is <b>${["lunes", "martes", "Wednesday", "jueves", "viernes", "Saturday", "domingo"][top]}</b> (${f1(max)} h on average).</p>`;
  }

  function foster(D) {
    const ult = D.slice(-28), sem = [0, 1, 2, 3].map(k => ult.slice(k * 7, k * 7 + 7)).filter(s => s.length === 7);
    const R = sem.map(s => { const c = s.map(x => x.tss), m = c.reduce((a, v) => a + v, 0) / 7, sd = Math.sqrt(c.reduce((a, v) => a + (v - m) ** 2, 0) / 7) || 1; return { carga: m * 7, mono: m / sd, tension: m * 7 * (m / sd), d: s[0].d }; });
    if (!R.length) return "";
    const u = R[R.length - 1], [est, txt] = u.mono > 2 ? ["ambar", "Your days are too similar: alternate hard days with very easy or rest days."] : ["verde", "Good variation between hard and easy days."];
    return `<div class="pro-recs four">${R.map((r, i) => `<div><b>${f1(r.mono, 1)}</b><span>monotony · week of ${dd(r.d)}</span><em>load ${Math.round(r.carga)} · strain ${Math.round(r.tension)}</em></div>`).join("")}</div>
      <div class="pro-hero"><p class="sem sem-${est}"><i></i>${est === "verde" ? "Varied" : "Monotonous"}</p><p>${txt} Above a monotony of 2, the same load is more tiring and raises the risk of getting ill or overloaded.</p></div>`;
  }

  /* ---------- montaje ---------- */
  function pintar() {
    const S = typeof lastS !== "undefined" ? lastS : null;
    if (!S || !S.length) { box.hidden = true; return; }
    const D = diarios(S), pro = esPro(), demo = typeof lastName !== "undefined" && lastName === "demo";
    const bloque = (n, t, sub, html) => html ? `<article class="block pro-block"><p class="eyebrow">${n} / LAB PRO <span class="pro-badge">PRO</span></p><h2>${t}</h2>${sub ? `<p class="block-intro">${sub}</p>` : ""}${html}</article>` : "";
    const B = [
      bloque("06", 'YOUR <span class="orange">RECORDS</span>', "The best of this period.", records(S, D)),
      bloque("07", 'CONSISTENCY <span class="orange">CALENDAR</span>', "Each square is a day; the more intense, the more load.", heatmap(D)),
      bloque("08", 'VOLUME BY <span class="orange">SPORT</span>', "Hours per week for each discipline.", volumen(D)),
      bloque("09", 'OVERLOAD <span class="orange">RISK</span>', "Whether you're raising your load faster than your body can absorb.", acwr(D)),
      bloque("10", 'RACE <span class="orange">FORECAST</span>', "The fitness and form you'd arrive with on race day.", prevision(S, D)),
      bloque("11", 'YOUR EASY-RUN <span class="orange">PACE</span>', "Month by month: whether you run faster for the same effort.", ritmo(S)),
      bloque("12", 'WHEN <span class="orange">YOU TRAIN</span>', "Average hours per day of the week.", semanaTipo(D)),
      bloque("13", 'MONOTONY AND <span class="orange">STRAIN</span>', "Foster's method over your last 4 weeks.", foster(D))
    ].join("");
    box.hidden = false;
    box.classList.toggle("locked", !pro && !demo);
    box.innerHTML = (!pro && !demo ? `<div class="pro-gate"><p class="eyebrow">LAB <span class="pro-badge">PRO</span></p><h2>8 MORE ANALYSES <span class="orange">WITH YOUR DATA</span></h2>
      <p>Records, consistency calendar, volume by sport, overload risk, race forecast, your easy-run pace, when you train and monotony. They're already calculated with your file: unlock them with LAB PRO.</p>
      <a class="button button-orange" href="pro">See LAB PRO <span>↗</span></a></div>` : demo && !pro ? `<p class="pro-demo-note">Preview of <b>LAB PRO</b> with the sample data. <a href="pro">See LAB PRO ↗</a></p>` : "") + `<div class="pro-body">${B}</div>`;
    tooltip();
  }

  document.addEventListener("informe-listo", pintar);
  if (typeof lastS !== "undefined" && lastS) pintar();
})();
