/* ENDURACE LAB · Página de un entreno (entreno?id=<summary_id>): todos sus datos, recorrido, gráficas sincronizadas,
   zonas, carga (TSS) e intensidad, análisis avanzado (potencia normalizada, desacoplamiento aeróbico, eficiencia, TRIMP),
   mejores marcas, vueltas y tus notas (nombre, RPE, sensaciones). Fórmulas fijas, en tu navegador.
   Necesita cuenta.js, garmin.js y detalle.js. Solo con sesión iniciada. */
(() => {
  const $ = id => document.getElementById(id);
  const X = () => window.Detalle;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LOC = document.documentElement.lang === "en" ? "en-GB" : "en-GB";
  const num = (n, d = 0) => (+n).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
  const seg = t => { const p = String(t || "").trim().split(":").map(Number); return p.length === 2 && p.every(x => !isNaN(x)) ? p[0] * 60 + p[1] : 0; };
  const Q = new URLSearchParams(location.search), sid = Q.get("id"), ivId = Q.get("iv");
  let A = null, DET = null, P = {}, PRO = false, PROPIO = false, EDIT = false, PLAN = null, EJE = "km";

  /* ---------- Cálculos con las series ---------- */
  /* Duración de cada muestra (s), sin contar pausas largas */
  const dts = t => t.map((x, i) => i < t.length - 1 ? Math.max(0, Math.min(30, t[i + 1] - x)) : 0);
  const media = (v, w) => { let s = 0, n = 0; v.forEach((x, i) => { if (x != null && isFinite(x)) { const k = w ? w[i] : 1; s += x * k; n += k; } }); return n ? s / n : null; };

  function zonasDe(valores, dt, limites) {
    const z = new Array(limites.length + 1).fill(0);
    valores.forEach((v, i) => { if (v == null || !(v > 0)) return; let k = limites.findIndex(l => v < l); if (k < 0) k = limites.length; z[k] += dt[i]; });
    return z;
  }
  /* Potencia normalizada: media móvil de 30 s, a la cuarta, media y raíz cuarta */
  function np(t, pot) {
    const r = []; let ini = 0, suma = 0, n = 0;
    for (let i = 0; i < t.length; i++) {
      suma += pot[i] || 0; n++;
      while (t[i] - t[ini] > 30) { suma -= pot[ini] || 0; n--; ini++; }
      if (t[i] >= 30) r.push(Math.pow(suma / n, 4));
    }
    return r.length ? Math.pow(r.reduce((a, b) => a + b, 0) / r.length, .25) : null;
  }
  /* Mejor media de una serie en una ventana de w segundos */
  function mejorMedia(t, v, w) {
    if (!t.length || t[t.length - 1] - t[0] < w) return null;
    let best = null, ini = 0, suma = 0, n = 0;
    for (let i = 0; i < t.length; i++) {
      suma += v[i] || 0; n++;
      while (t[i] - t[ini] > w) { suma -= v[ini] || 0; n--; ini++; }
      if (t[i] - t[0] >= w && n) best = Math.max(best ?? -Infinity, suma / n);
    }
    return best;
  }
  /* Menor tiempo para cubrir una distancia (m) */
  function mejorTiempo(t, d, D, largos) {   /* largos: en piscina la distancia sube de largo en largo; se cuenta desde que tocas la pared */
    if (!d || d[d.length - 1] - d[0] < D) return null;
    let best = null, j = 0;
    for (let i = 0; i < d.length; i++) {
      if (largos && i && !(d[i] > d[i - 1])) continue;
      while (j < d.length && d[j] - d[i] < D) j++;
      if (j >= d.length) break;
      const s = t[j] - t[i]; if (s > 0 && (best == null || s < best)) best = s;
    }
    return best;
  }

  function ciencia(a, s, p) {
    const out = { zonas: [] }, t = s.t, dt = dts(t), tipo = X().tipo(a.deporte), h = (a.movimiento || a.segundos || 0) / 3600;
    const max = +p.fcmax, rep = +p.fcrep, ftp = +p.ftp, um = seg(p.umbral);
    const okFc = s.fc && max && rep && max - rep > 40;
    if (okFc) out.zonas.push({ tit: "Heart rate zones", u: "ppm", lim: [.6, .7, .8, .9].map(r => Math.round(rep + r * (max - rep))), z: zonasDe(s.fc, dt, [.6, .7, .8, .9].map(r => rep + r * (max - rep))) });
    if (s.pot && ftp) out.zonas.push({ tit: "Power zones", u: "W", lim: [.56, .76, .91, 1.06].map(r => Math.round(r * ftp)), z: zonasDe(s.pot, dt, [.56, .76, .91, 1.06].map(r => r * ftp)) });
    if (tipo === "run" && s.v && um) { const vu = 1000 / um; out.zonas.push({ tit: "Pace zones", u: "/km", ritmo: true, lim: [1.29, 1.14, 1.06, .97].map(r => um * r), z: zonasDe(s.v, dt, [1 / 1.29, 1 / 1.14, 1 / 1.06, 1 / .97].map(r => r * vu)) }); }
    /* Potencia */
    const avgP = s.pot ? media(s.pot.map(x => x || 0), dt) : null;
    if (s.pot && avgP > 0) { out.np = np(t, s.pot); out.avgP = avgP; out.vi = out.np && out.np / avgP; out.kj = avgP * (a.segundos || t[t.length - 1]) / 1000; }
    /* Carga (TSS) e intensidad (IF): potencia > pulso > ritmo, como el resto de la web */
    const fcm = a.fc_media || (s.fc ? media(s.fc, dt) : null), nado = tipo === "swim" && window.Nado ? Nado.segundos(a, s) : null, vel = tipo === "swim" ? (nado ? a.metros / nado : null) : a.vel_media || (a.metros && a.segundos ? a.metros / a.segundos : null);
    if (tipo === "bike" && out.np && ftp) { out.IF = out.np / ftp; out.metodo = "normalized power and your FTP"; }
    else if (fcm && max && rep && max - rep > 40) { const lthr = rep + .88 * (max - rep); out.IF = (fcm - rep) / (lthr - rep); out.metodo = "your average heart rate and threshold heart rate"; }
    else if (tipo === "run" && vel && um) { out.IF = vel / (1000 / um); out.metodo = "your average pace and threshold pace"; }
    if (out.IF > 0) { out.IF = Math.max(.3, Math.min(1.3, out.IF)); out.tss = h * out.IF * out.IF * 100; }
    out.nado = nado;
    /* TRIMP de Banister */
    if (okFc) out.trimp = s.fc.reduce((tot, x, i) => { if (!(x > 0)) return tot; const r = Math.max(0, Math.min(1, (x - rep) / (max - rep))); return tot + dt[i] / 60 * r * .64 * Math.exp(1.92 * r); }, 0);
    /* Desacoplamiento aeróbico: rendimiento por latido, primera mitad frente a la segunda */
    const sal = s.pot && avgP > 0 ? s.pot : s.v;
    if (s.fc && sal && t[t.length - 1] >= 40 * 60) {
      const mid = t[t.length - 1] / 2, r = lado => { const idx = t.map((x, i) => i).filter(i => (lado ? t[i] >= mid : t[i] < mid) && s.fc[i] > 0 && sal[i] > 0); const o = media(idx.map(i => sal[i]), idx.map(i => dt[i])), f = media(idx.map(i => s.fc[i]), idx.map(i => dt[i])); return o && f ? o / f : null; };
      const r1 = r(false), r2 = r(true); if (r1 && r2) out.dec = (r1 - r2) / r1 * 100;
    }
    /* Factor de eficiencia */
    if (fcm) { if (tipo === "bike" && out.np) out.ef = out.np / fcm; else if (vel) out.ef = vel * 60 / fcm; }
    /* Mejores marcas */
    out.marcas = [];
    if (s.pot && avgP > 0) [[5, "5 s"], [60, "1 min"], [300, "5 min"], [1200, "20 min"], [3600, "60 min"]].forEach(([w, n]) => { const v = mejorMedia(t, s.pot, w); if (v) out.marcas.push(["Power " + n, num(v) + " W", w === 1200 && ftp ? `${num(v / ftp * 100)} % of your FTP` : ""]); });
    if ((tipo === "run" || tipo === "swim") && s.d) (tipo === "swim" ? [[100, "100 m"], [400, "400 m"], [1000, "1000 m"]] : [[1000, "1 km"], [5000, "5 km"], [10000, "10 km"], [21097, "Half marathon"]]).forEach(([D, n]) => { const v = mejorTiempo(tipo === "swim" && window.Nado && Nado.activo(s) || t, s.d, D, tipo === "swim"); if (v) out.marcas.push(["Best " + n, X().hms(v), tipo === "swim" ? X().hms(v / D * 100) + " /100 m" : X().hms(v / D * 1000) + " /km"]); });
    if (tipo === "bike" && s.v) [[300, "5 min"], [1200, "20 min"]].forEach(([w, n]) => { const v = mejorMedia(t, s.v, w); if (v) out.marcas.push(["Speed " + n, num(v * 3.6, 1) + " km/h", ""]); });
    if (s.fc) [[300, "5 min"], [1200, "20 min"]].forEach(([w, n]) => { const v = mejorMedia(t, s.fc, w); if (v) out.marcas.push(["Avg HR " + n, num(v) + " bpm", max ? `${num(v / max * 100)} % of your max` : ""]); });
    return out;
  }

  /* ---------- Pintar ---------- */
  const ZCOL = ["#5b7c99", "#3fb950", "#f2b84b", "#ff8a3d", "#ff5b1f"], ZNOM = ["Recovery", "Aerobic", "Tempo", "Threshold", "Above"];
  function zonasHtml(Z) {
    const tot = Z.z.reduce((a, b) => a + b, 0); if (tot < 60) return "";
    const rango = i => { const l = Z.lim, f = v => Z.ritmo ? X().hms(v) : num(v); return i === 0 ? (Z.ritmo ? `> ${f(l[0])}` : `< ${f(l[0])}`) : i === l.length ? (Z.ritmo ? `< ${f(l[i - 1])}` : `≥ ${f(l[i - 1])}`) : `${f(l[i - 1])}–${f(l[i])}`; };
    return `<div class="ez"><h3>${esc(Z.tit)}</h3>${Z.z.map((s, i) => `<div class="ez-f"><span class="ez-n"><b>Z${i + 1}</b> ${esc(ZNOM[i])}<small>${rango(i)} ${esc(Z.u)}</small></span>
      <span class="ez-b"><i style="width:${(s / tot * 100).toFixed(1)}%;background:${ZCOL[i]}"></i></span><span class="ez-v">${X().hms(s)}<small>${num(s / tot * 100)} %</small></span></div>`).join("")}</div>`;
  }
  const tile = (k, v, sub) => `<div class="et"><span>${esc(k)}</span><b>${v}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;

  function cabecera(a) {
    const f = new Date(a.fecha + "T12:00:00").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const nombre = a.titulo || a.nombre || "Workout";
    return `<p class="eyebrow">${esc(f.toUpperCase())}${a.inicio ? " · " + new Date(a.inicio).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }) : ""}${a.dispositivo && !/^unknown$/i.test(a.dispositivo) ? " · " + esc(a.dispositivo) : ""}</p>
      <div class="ent-tit"><h1 id="ent-nombre">${esc(nombre)}</h1>${EDIT ? `<button type="button" class="ent-ed" id="ent-renombrar" aria-label="Rename" title="Rename">✎</button>` : ""}</div>
      <form class="ent-ren" id="ent-ren" hidden><input id="ent-ren-in" maxlength="120" value="${esc(nombre)}" aria-label="Workout name"><button class="button button-orange" type="submit">Save</button><button type="button" class="text-link" id="ent-ren-no">Cancel</button>${a.titulo ? `<button type="button" class="text-link" id="ent-ren-orig">Back to «${esc(a.nombre || "Garmin")}»</button>` : ""}</form>
      <p class="ed-msg" id="ent-ren-msg" aria-live="polite"></p>`;
  }

  function resumen(a, c) {
    const t = X().tipo(a.deporte), T = [];
    if (+a.metros > 0) T.push(tile("Distance", t === "swim" ? num(a.metros) + " m" : num(a.metros / 1000, 2) + " km"));
    const nado = t === "swim" && window.Nado ? (c && c.nado || Nado.segundos(a)) : null;
    if (a.segundos) T.push(nado && nado < a.segundos - 15 ? tile("Swimming", X().hms(nado), "with rests " + X().hms(a.segundos)) : tile("Time", X().hms(a.segundos), !nado && a.movimiento && a.movimiento < a.segundos - 30 ? "moving " + X().hms(a.movimiento) : ""));
    const v = t === "swim" ? (nado ? a.metros / nado : 0) : +a.vel_media || (+a.metros && +a.segundos ? a.metros / a.segundos : 0);
    if (v) T.push(t === "bike" ? tile("Speed", num(v * 3.6, 1) + " km/h") : t === "swim" ? tile("Pace", X().ritmo(v, 100) + " /100 m") : t === "run" ? tile("Pace", X().ritmo(v) + " /km") : tile("Speed", num(v * 3.6, 1) + " km/h"));
    if (a.fc_media) T.push(tile("Avg HR", a.fc_media + " bpm", a.fc_max ? "max " + a.fc_max : ""));
    if (c && c.np) T.push(tile("Normalized power", num(c.np) + " W", "avg " + num(c.avgP) + " W"));
    else if (a.potencia) T.push(tile("Avg power", a.potencia + " W"));
    if (c && c.tss) T.push(tile("Load (TSS)", num(c.tss), "IF " + num(c.IF, 2)));
    if (+a.desnivel >= 10) T.push(tile("Elevation", "+" + num(a.desnivel) + " m"));
    return `<div class="ets">${T.join("")}</div>`;
  }

  function plan(a) {
    if (!PLAN) return "";
    const pct = PLAN.minutos && a.segundos ? Math.round(a.segundos / 60 / PLAN.minutos * 100) : null, ok = pct && pct >= 80 && pct <= 120;
    return `<div class="ent-plan${ok ? " ok" : ""}"><span>${ok ? "✓ Plan done" : "Today's plan"}${pct ? ` · ${pct} % of the planned time` : ""}</span><b>${esc(PLAN.nombre || "")}</b>${PLAN.desglose ? `<small>${esc(PLAN.desglose)}</small>` : ""}</div>`;
  }

  const candado = (tit, txt) => `<div class="ent-lock"><span>LAB PRO</span><b>${esc(tit)}</b><p>${esc(txt)}</p><a class="button button-orange" href="pro#precios">Unlock with LAB PRO →</a></div>`;
  function avanzado(c) {
    const M = [];
    if (c.IF) M.push(["Intensity (IF)", num(c.IF, 2), c.IF < .75 ? "Easy: recovery or endurance" : c.IF < .85 ? "Moderate: endurance pace" : c.IF < .95 ? "Demanding: tempo or threshold" : "Very demanding: threshold or above", `Calculated with ${c.metodo}.`]);
    if (c.np) M.push(["Normalized power", num(c.np) + " W", `Variability index ${num(c.vi, 2)}`, c.vi > 1.1 ? "Very uneven effort (surges, climbs or intervals)." : "Steady effort."]);
    if (c.dec != null) M.push(["Aerobic decoupling", (c.dec > 0 ? "+" : "") + num(c.dec, 1) + " %", c.dec <= -5 ? "You perform better in the second half" : c.dec < 5 ? "Solid aerobic base" : c.dec < 10 ? "Some cardiac drift" : "High cardiac drift", "How much your output per heartbeat drops from the first half to the second. It is meaningful in steady workouts: under 5 % in a long, easy one means your aerobic base holds up well. In intervals or progressive runs it comes out negative."]);
    if (c.ef) M.push(["Efficiency factor", num(c.ef, 2), X().tipo(A.deporte) === "bike" ? "watts per beat" : "metres per minute per beat", "Compare it across similar workouts: if it rises over time, your aerobic engine is improving."]);
    if (c.trimp) M.push(["TRIMP", num(c.trimp), "heart rate load (Banister)", "Weights every minute by how high your heart rate is. Useful when there is no power."]);
    if (c.kj) M.push(["Work", num(c.kj) + " kJ", `≈ ${num(c.kj)} kcal burned pedalling`, "On the bike, kilojoules of work are very close to the kilocalories you burn."]);
    if (!M.length) return "";
    const html = `<div class="eav">${M.map(([k, v, s, d]) => `<div class="eav-c"><span>${esc(k)}</span><b>${v}</b><em>${esc(s)}</em>${d ? `<small>${esc(d)}</small>` : ""}</div>`).join("")}</div>`;
    return `<section class="ent-sec"><h2>Advanced analysis</h2>${PRO ? html : `<div class="ent-pro"><div class="ent-blur">${html}</div>${candado("Advanced analysis", "Intensity, normalized power, aerobic decoupling, efficiency and TRIMP for every workout.")}</div>`}</section>`;
  }
  function marcas(c) {
    if (!c.marcas.length) return "";
    const html = `<div class="emk">${c.marcas.map(([k, v, s]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ""}</div>`).join("")}</div>`;
    return `<section class="ent-sec"><h2>Best efforts in this workout</h2>${PRO ? html : `<div class="ent-pro"><div class="ent-blur">${html}</div>${candado("Best efforts", "Your best power, pace and heart rate for each duration and distance.")}</div>`}<p class="ent-nota">Calculated from the simplified watch data (about 600 points), so very short ones are approximate.</p></section>`;
  }

  const RPE = ["", "Very, very easy", "Very easy", "Easy", "Moderate", "Somewhat hard", "Hard", "Very hard", "Very, very hard", "Near maximal", "Maximal"];
  const SENS = ["", "Very bad", "Bad", "Normal", "Good", "Very good"];
  function notas(a) {
    if (ivId) return `<p class="ent-nota">This workout comes from Intervals.icu: change its name and your notes there.</p>`;
    if (!PROPIO) return a.notas || a.rpe ? `<section class="ent-sec"><h2>Athlete's notes</h2><p>${a.rpe ? `Perceived effort: <b>${a.rpe}/10</b> (${esc(RPE[a.rpe])}). ` : ""}${a.sensacion ? `Feeling: <b>${esc(SENS[a.sensacion])}</b>.` : ""}</p>${a.notas ? `<p class="ent-nt">${esc(a.notas)}</p>` : ""}</section>` : "";
    return `<section class="ent-sec"><h2>Your notes</h2><form class="ent-notas" id="ent-notas">
      <label>Perceived effort (RPE) <output id="ent-rpe-o">${a.rpe ? `${a.rpe} · ${esc(RPE[a.rpe])}` : "Not set"}</output><input type="range" id="ent-rpe" min="0" max="10" step="1" value="${a.rpe || 0}"></label>
      <div class="ent-sens" role="group" aria-label="Feeling"><span>Feeling</span>${SENS.slice(1).map((n, i) => `<button type="button" data-sens="${i + 1}" aria-pressed="${a.sensacion === i + 1}">${esc(n)}</button>`).join("")}</div>
      <label>Comment<textarea id="ent-nt" maxlength="2000" rows="3" placeholder="How you felt, the weather, your kit, any niggles…">${esc(a.notas || "")}</textarea></label>
      <div class="ent-acc"><button class="button button-orange" type="submit">Save notes</button><span class="ed-msg" id="ent-notas-msg" aria-live="polite"></span></div></form></section>`;
  }

  function graficasHtml() {
    const g = X().graficas(A, DET, EJE, +P.fcmax > +P.fcrep && +P.fcrep > 0 ? [.6, .7, .8, .9].map(r => Math.round(+P.fcrep + r * (P.fcmax - P.fcrep))) : null); if (!g) return "";
    const km = DET.series.d && DET.series.d.some(x => x > 0);
    return `<section class="ent-sec"><div class="ent-sec-h"><h2>Charts</h2>${km ? `<div class="ent-eje" role="group" aria-label="Axis"><button type="button" data-eje="km" aria-pressed="${EJE === "km"}">Distance</button><button type="button" data-eje="t" aria-pressed="${EJE === "t"}">Time</button></div>` : ""}</div><div class="dt-sync" id="ent-gr">${g}</div><p class="ent-nota">Move your finger or mouse over a chart to see the same point on all of them${DET.ruta ? " and on the map" : ""}.</p></section>`;
  }

  function pintar() {
    const a = A, s = DET && DET.series, c = s && Array.isArray(s.t) && s.t.length > 5 ? ciencia(a, s, P) : null;
    const m = DET && DET.ruta ? X().mapa(DET.ruta, DET.series, a) : "";
    $("ent").innerHTML = cabecera(a) + plan(a) + resumen(a, c)
      + (m ? `<section class="ent-sec"><h2>Route</h2>${m}</section>` : "")
      + (s ? graficasHtml() : ivId ? "" : `<section class="ent-sec"><p class="ent-nota">Charts, zones and laps arrive a few minutes after you sync your watch. If the workout is older, tap «Recover my activities» in <a href="entrenos#reloj">My watch</a>.</p></section>`)
      + Extra.planeado(a, DET, PLAN, P) + Extra.subidas(a, DET)
      + (c && c.zonas.length ? `<section class="ent-sec"><h2>Time in each zone</h2><div class="ezs">${c.zonas.map(zonasHtml).join("")}</div>${!P.fcmax || !P.fcrep ? `<p class="ent-nota">Add your maximum and resting heart rate in <a href="mi-cuenta#datos">My data</a> to see your heart rate zones.</p>` : ""}</section>`
        : c && PROPIO ? `<section class="ent-sec"><h2>Time in each zone</h2><p class="ent-nota">Add your maximum and resting heart rate, FTP or threshold pace in <a href="mi-cuenta#datos">My data</a> to see your zones.</p></section>` : "")
      + (c ? avanzado(c) + marcas(c) : "")
      + (DET && DET.vueltas ? `<section class="ent-sec"><h2>Laps</h2>${X().vueltas(a, DET)}</section>` : "")
      + `<section class="ent-sec"><h2>All the data</h2>${X().datos(a, DET)}</section>`
      + notas(a)
      + (!DET || !DET.ruta ? (PROPIO && !ivId && X().tipo(a.deporte) !== "otro" ? `<p class="ent-nota">Want to see the route? Turn on «Save my GPS routes» in <a href="entrenos#reloj">My watch</a>.</p>` : "") : "");
    enlazar();
  }

  function enlazar() {
    Extra.montar({ A, DET, PLAN, P, PROPIO, IV: !!ivId });
    const ren = $("ent-renombrar");
    if (ren) {
      const f = $("ent-ren"), msg = $("ent-ren-msg");
      ren.onclick = () => { f.hidden = false; ren.hidden = true; $("ent-ren-in").focus(); $("ent-ren-in").select(); };
      $("ent-ren-no").onclick = () => { f.hidden = true; ren.hidden = false; msg.textContent = ""; };
      const guardar = async v => {
        msg.textContent = "Saving…";
        try { await Garmin.editarActividad(A.summary_id, { titulo: v }); A.titulo = v || null; pintar(); $("ent-ren-msg").textContent = "Saved ✓"; }
        catch (e) { msg.textContent = String(e); }
      };
      f.onsubmit = e => { e.preventDefault(); const v = $("ent-ren-in").value.trim(); guardar(v && v !== A.nombre ? v : ""); };
      const orig = $("ent-ren-orig"); if (orig) orig.onclick = () => guardar("");
    }
    const n = $("ent-notas");
    if (n) {
      let sens = A.sensacion || null;
      $("ent-rpe").oninput = e => { const v = +e.target.value; $("ent-rpe-o").textContent = v ? `${v} · ${RPE[v]}` : "Not set"; };
      n.querySelectorAll("[data-sens]").forEach(b => b.onclick = () => { sens = sens === +b.dataset.sens ? null : +b.dataset.sens; n.querySelectorAll("[data-sens]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.sens === sens))); });
      n.onsubmit = async e => {
        e.preventDefault(); const m = $("ent-notas-msg"); m.textContent = "Saving…";
        const campos = { rpe: +$("ent-rpe").value || null, sensacion: sens, notas: $("ent-nt").value.trim() || null };
        try { await Garmin.editarActividad(A.summary_id, campos); Object.assign(A, campos); m.textContent = "Saved ✓"; }
        catch (err) { m.textContent = String(err); }
      };
    }
    document.querySelectorAll("[data-eje]").forEach(b => b.onclick = () => { EJE = b.dataset.eje; X().sinTramo($("ent")); const sec = $("ent-gr").closest(".ent-sec"); sec.outerHTML = graficasHtml(); enlazar(); });
  }

  async function arrancar() {
    if (!window.Cuenta || !Cuenta.activo || !window.Garmin || !window.Detalle) { $("ent-cargando").textContent = "I couldn't load the workout."; return; }
    const u = await Cuenta.usuario().catch(() => null);
    if (!u) { location.replace("mi-cuenta?volver=entrenos"); return; }
    if (ivId) return desdeIntervals(u);
    if (!sid) { $("ent-cargando").textContent = "The workout is missing. Open it from your calendar."; return; }
    A = await Garmin.actividad(sid);
    if (!A) { $("ent-cargando").innerHTML = `I couldn't find this workout. <a href="entrenos#cal">Back to your calendar</a>.`; return; }
    PROPIO = A.user_id === u.id; EDIT = PROPIO; PRO = !!(Cuenta.esPro && Cuenta.esPro(u));
    $("ent-vol").href = `entrenos?dia=${A.fecha}#cal`;
    if (!PROPIO) $("ent-vol").href = "entrenador";
    const sb = await Cuenta.sb();
    const [det, pl, um] = await Promise.all([
      Garmin.detalle(A.activity_id, A.user_id),
      sb.from("calendario").select("nombre,minutos,desglose,editor").eq("actividad", sid).limit(1).then(r => (r.data && r.data[0]) || null, () => null),
      PROPIO ? null : sb.rpc("umbrales_atleta", { a: A.user_id }).then(r => r.data || null, () => null),
    ]);
    DET = det; PLAN = pl;
    P = PROPIO ? ((u.user_metadata && u.user_metadata.perfil) || {}) : (um || {});
    document.title = `${A.titulo || A.nombre || "Workout"} | ENDURACE LAB`;
    $("ent-cargando").hidden = true; $("ent").hidden = false;
    pintar();
  }
  /* Un entreno de Intervals.icu: se lee en directo con tu clave (no se guarda en ENDURACE LAB) */
  async function desdeIntervals(u) {
    if (!window.Intervals || !Intervals.clave()) { $("ent-cargando").innerHTML = `To see this workout, connect Intervals.icu in <a href="entrenos#reloj">Workouts → My watch</a>.`; return; }
    try { A = await Intervals.actividad(ivId); } catch (e) { $("ent-cargando").textContent = String(e); return; }
    if (!A) { $("ent-cargando").innerHTML = `I couldn't find this workout in Intervals.icu. <a href="entrenos#cal">Back to your calendar</a>.`; return; }
    PROPIO = true; EDIT = false; PRO = !!(Cuenta.esPro && Cuenta.esPro(u));
    P = (u.user_metadata && u.user_metadata.perfil) || {};
    $("ent-vol").href = `entrenos?dia=${A.fecha}#cal`;
    DET = await Intervals.detalle(ivId).catch(() => null);
    if (DET && !DET.series && !DET.vueltas && !DET.ruta) DET = null;
    document.title = `${A.nombre || "Workout"} | ENDURACE LAB`;
    $("ent-cargando").hidden = true; $("ent").hidden = false;
    pintar();
    if (!DET && /strava/i.test(A.fuente || "")) $("ent").insertAdjacentHTML("beforeend", `<p class="ent-nota">This workout reached Intervals.icu from Strava, and Strava does not allow sharing its data: connect your watch directly to Intervals.icu to see the charts.</p>`);
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", arrancar) : arrancar();
})();
