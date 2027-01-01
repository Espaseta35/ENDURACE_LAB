/* ENDURACE LAB · Página de un entreno (entreno?id=<summary_id>): todos sus datos, recorrido, gráficas sincronizadas,
   zonas, carga (TSS) e intensidad, análisis avanzado (potencia normalizada, desacoplamiento aeróbico, eficiencia, TRIMP),
   mejores marcas, vueltas y tus notas (nombre, RPE, sensaciones). Fórmulas fijas, en tu navegador.
   Necesita cuenta.js, garmin.js y detalle.js. Solo con sesión iniciada. */
(() => {
  const $ = id => document.getElementById(id);
  const X = () => window.Detalle;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LOC = document.documentElement.lang === "en" ? "en-GB" : "es-ES";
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
    if (okFc) out.zonas.push({ tit: "Zonas de pulso", u: "ppm", lim: [.6, .7, .8, .9].map(r => Math.round(rep + r * (max - rep))), z: zonasDe(s.fc, dt, [.6, .7, .8, .9].map(r => rep + r * (max - rep))) });
    if (s.pot && ftp) out.zonas.push({ tit: "Zonas de potencia", u: "W", lim: [.56, .76, .91, 1.06].map(r => Math.round(r * ftp)), z: zonasDe(s.pot, dt, [.56, .76, .91, 1.06].map(r => r * ftp)) });
    if (tipo === "run" && s.v && um) { const vu = 1000 / um; out.zonas.push({ tit: "Zonas de ritmo", u: "/km", ritmo: true, lim: [1.29, 1.14, 1.06, .97].map(r => um * r), z: zonasDe(s.v, dt, [1 / 1.29, 1 / 1.14, 1 / 1.06, 1 / .97].map(r => r * vu)) }); }
    /* Potencia */
    const avgP = s.pot ? media(s.pot.map(x => x || 0), dt) : null;
    if (s.pot && avgP > 0) { out.np = np(t, s.pot); out.avgP = avgP; out.vi = out.np && out.np / avgP; out.kj = avgP * (a.segundos || t[t.length - 1]) / 1000; }
    /* Carga (TSS) e intensidad (IF): potencia > pulso > ritmo, como el resto de la web */
    const fcm = a.fc_media || (s.fc ? media(s.fc, dt) : null), nado = tipo === "swim" && window.Nado ? Nado.segundos(a, s) : null, vel = tipo === "swim" ? (nado ? a.metros / nado : null) : a.vel_media || (a.metros && a.segundos ? a.metros / a.segundos : null);
    if (tipo === "bike" && out.np && ftp) { out.IF = out.np / ftp; out.metodo = "potencia normalizada y tu FTP"; }
    else if (fcm && max && rep && max - rep > 40) { const lthr = rep + .88 * (max - rep); out.IF = (fcm - rep) / (lthr - rep); out.metodo = "tu pulso medio y tu pulso en umbral"; }
    else if (tipo === "run" && vel && um) { out.IF = vel / (1000 / um); out.metodo = "tu ritmo medio y tu ritmo en umbral"; }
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
    if (s.pot && avgP > 0) [[5, "5 s"], [60, "1 min"], [300, "5 min"], [1200, "20 min"], [3600, "60 min"]].forEach(([w, n]) => { const v = mejorMedia(t, s.pot, w); if (v) out.marcas.push(["Potencia " + n, num(v) + " W", w === 1200 && ftp ? `${num(v / ftp * 100)} % de tu FTP` : ""]); });
    if ((tipo === "run" || tipo === "swim") && s.d) (tipo === "swim" ? [[100, "100 m"], [400, "400 m"], [1000, "1000 m"]] : [[1000, "1 km"], [5000, "5 km"], [10000, "10 km"], [21097, "Media maratón"]]).forEach(([D, n]) => { const v = mejorTiempo(tipo === "swim" && window.Nado && Nado.activo(s) || t, s.d, D, tipo === "swim"); if (v) out.marcas.push(["Mejor " + n, X().hms(v), tipo === "swim" ? X().hms(v / D * 100) + " /100 m" : X().hms(v / D * 1000) + " /km"]); });
    if (tipo === "bike" && s.v) [[300, "5 min"], [1200, "20 min"]].forEach(([w, n]) => { const v = mejorMedia(t, s.v, w); if (v) out.marcas.push(["Velocidad " + n, num(v * 3.6, 1) + " km/h", ""]); });
    if (s.fc) [[300, "5 min"], [1200, "20 min"]].forEach(([w, n]) => { const v = mejorMedia(t, s.fc, w); if (v) out.marcas.push(["Pulso medio " + n, num(v) + " ppm", max ? `${num(v / max * 100)} % de tu máximo` : ""]); });
    return out;
  }

  /* ---------- Pintar ---------- */
  const ZCOL = ["#5b7c99", "#3fb950", "#f2b84b", "#ff8a3d", "#ff5b1f"], ZNOM = ["Recuperación", "Aeróbica", "Tempo", "Umbral", "Por encima"];
  function zonasHtml(Z) {
    const tot = Z.z.reduce((a, b) => a + b, 0); if (tot < 60) return "";
    const rango = i => { const l = Z.lim, f = v => Z.ritmo ? X().hms(v) : num(v); return i === 0 ? (Z.ritmo ? `> ${f(l[0])}` : `< ${f(l[0])}`) : i === l.length ? (Z.ritmo ? `< ${f(l[i - 1])}` : `≥ ${f(l[i - 1])}`) : `${f(l[i - 1])}–${f(l[i])}`; };
    return `<div class="ez"><h3>${esc(Z.tit)}</h3>${Z.z.map((s, i) => `<div class="ez-f"><span class="ez-n"><b>Z${i + 1}</b> ${esc(ZNOM[i])}<small>${rango(i)} ${esc(Z.u)}</small></span>
      <span class="ez-b"><i style="width:${(s / tot * 100).toFixed(1)}%;background:${ZCOL[i]}"></i></span><span class="ez-v">${X().hms(s)}<small>${num(s / tot * 100)} %</small></span></div>`).join("")}</div>`;
  }
  const tile = (k, v, sub) => `<div class="et"><span>${esc(k)}</span><b>${v}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;

  function cabecera(a) {
    const f = new Date(a.fecha + "T12:00:00").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const nombre = a.titulo || a.nombre || "Entreno";
    return `<p class="eyebrow">${esc(f.toUpperCase())}${a.inicio ? " · " + new Date(a.inicio).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }) : ""}${a.dispositivo && !/^unknown$/i.test(a.dispositivo) ? " · " + esc(a.dispositivo) : ""}</p>
      <div class="ent-tit"><h1 id="ent-nombre">${esc(nombre)}</h1>${EDIT ? `<button type="button" class="ent-ed" id="ent-renombrar" aria-label="Cambiar el nombre" title="Cambiar el nombre">✎</button>` : ""}</div>
      <form class="ent-ren" id="ent-ren" hidden><input id="ent-ren-in" maxlength="120" value="${esc(nombre)}" aria-label="Nombre del entreno"><button class="button button-orange" type="submit">Guardar</button><button type="button" class="text-link" id="ent-ren-no">Cancelar</button>${a.titulo ? `<button type="button" class="text-link" id="ent-ren-orig">Volver a «${esc(a.nombre || "Garmin")}»</button>` : ""}</form>
      <p class="ed-msg" id="ent-ren-msg" aria-live="polite"></p>`;
  }

  function resumen(a, c) {
    const t = X().tipo(a.deporte), T = [];
    if (+a.metros > 0) T.push(tile("Distancia", t === "swim" ? num(a.metros) + " m" : num(a.metros / 1000, 2) + " km"));
    const nado = t === "swim" && window.Nado ? (c && c.nado || Nado.segundos(a)) : null;
    if (a.segundos) T.push(nado && nado < a.segundos - 15 ? tile("Nadando", X().hms(nado), "con descansos " + X().hms(a.segundos)) : tile("Tiempo", X().hms(a.segundos), !nado && a.movimiento && a.movimiento < a.segundos - 30 ? "en movimiento " + X().hms(a.movimiento) : ""));
    const v = t === "swim" ? (nado ? a.metros / nado : 0) : +a.vel_media || (+a.metros && +a.segundos ? a.metros / a.segundos : 0);
    if (v) T.push(t === "bike" ? tile("Velocidad", num(v * 3.6, 1) + " km/h") : t === "swim" ? tile("Ritmo", X().ritmo(v, 100) + " /100 m") : t === "run" ? tile("Ritmo", X().ritmo(v) + " /km") : tile("Velocidad", num(v * 3.6, 1) + " km/h"));
    if (a.fc_media) T.push(tile("Pulso medio", a.fc_media + " ppm", a.fc_max ? "máx. " + a.fc_max : ""));
    if (c && c.np) T.push(tile("Potencia normalizada", num(c.np) + " W", "media " + num(c.avgP) + " W"));
    else if (a.potencia) T.push(tile("Potencia media", a.potencia + " W"));
    if (c && c.tss) T.push(tile("Carga (TSS)", num(c.tss), "IF " + num(c.IF, 2)));
    if (+a.desnivel >= 10) T.push(tile("Desnivel", "+" + num(a.desnivel) + " m"));
    return `<div class="ets">${T.join("")}</div>`;
  }

  function plan(a) {
    if (!PLAN) return "";
    const pct = PLAN.minutos && a.segundos ? Math.round(a.segundos / 60 / PLAN.minutos * 100) : null, ok = pct && pct >= 80 && pct <= 120;
    return `<div class="ent-plan${ok ? " ok" : ""}"><span>${ok ? "✓ Plan cumplido" : "Plan del día"}${pct ? ` · ${pct} % del tiempo previsto` : ""}</span><b>${esc(PLAN.nombre || "")}</b>${PLAN.desglose ? `<small>${esc(PLAN.desglose)}</small>` : ""}</div>`;
  }

  const candado = (tit, txt) => `<div class="ent-lock"><span>LAB PRO</span><b>${esc(tit)}</b><p>${esc(txt)}</p><a class="button button-orange" href="pro#precios">Desbloquear con LAB PRO →</a></div>`;
  function avanzado(c) {
    const M = [];
    if (c.IF) M.push(["Intensidad (IF)", num(c.IF, 2), c.IF < .75 ? "Suave: recuperación o fondo" : c.IF < .85 ? "Moderado: ritmo de resistencia" : c.IF < .95 ? "Exigente: tempo o umbral" : "Muy exigente: umbral o por encima", `Calculada con ${c.metodo}.`]);
    if (c.np) M.push(["Potencia normalizada", num(c.np) + " W", `Índice de variabilidad ${num(c.vi, 2)}`, c.vi > 1.1 ? "Esfuerzo muy irregular (cambios de ritmo, subidas o series)." : "Esfuerzo regular."]);
    if (c.dec != null) M.push(["Desacoplamiento aeróbico", (c.dec > 0 ? "+" : "") + num(c.dec, 1) + " %", c.dec <= -5 ? "Rindes más en la segunda mitad" : c.dec < 5 ? "Base aeróbica sólida" : c.dec < 10 ? "Algo de deriva cardiaca" : "Mucha deriva cardiaca", "Cuánto cae tu rendimiento por latido de la primera mitad a la segunda. Tiene sentido en entrenos continuos: por debajo del 5 % en uno largo y suave, tu base aeróbica aguanta bien. En series o en progresivos sale negativo."]);
    if (c.ef) M.push(["Factor de eficiencia", num(c.ef, 2), X().tipo(A.deporte) === "bike" ? "vatios por latido" : "metros por minuto por latido", "Compáralo entre entrenos parecidos: si sube con el tiempo, tu motor aeróbico mejora."]);
    if (c.trimp) M.push(["TRIMP", num(c.trimp), "carga por pulso (Banister)", "Pondera cada minuto según lo alto que va tu pulso. Útil cuando no hay potencia."]);
    if (c.kj) M.push(["Trabajo", num(c.kj) + " kJ", `≈ ${num(c.kj)} kcal gastadas pedaleando`, "En bici, los kilojulios de trabajo se parecen mucho a las kilocalorías que quemas."]);
    if (!M.length) return "";
    const html = `<div class="eav">${M.map(([k, v, s, d]) => `<div class="eav-c"><span>${esc(k)}</span><b>${v}</b><em>${esc(s)}</em>${d ? `<small>${esc(d)}</small>` : ""}</div>`).join("")}</div>`;
    return `<section class="ent-sec"><h2>Análisis avanzado</h2>${PRO ? html : `<div class="ent-pro"><div class="ent-blur">${html}</div>${candado("Análisis avanzado", "Intensidad, potencia normalizada, desacoplamiento aeróbico, eficiencia y TRIMP de cada entreno.")}</div>`}</section>`;
  }
  function marcas(c) {
    if (!c.marcas.length) return "";
    const html = `<div class="emk">${c.marcas.map(([k, v, s]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ""}</div>`).join("")}</div>`;
    return `<section class="ent-sec"><h2>Mejores marcas del entreno</h2>${PRO ? html : `<div class="ent-pro"><div class="ent-blur">${html}</div>${candado("Mejores marcas", "Tu mejor potencia, ritmo y pulso en cada duración y distancia.")}</div>`}<p class="ent-nota">Calculadas con la serie del reloj simplificada (unos 600 puntos), así que las de pocos segundos son aproximadas.</p></section>`;
  }

  const RPE = ["", "Muy, muy fácil", "Muy fácil", "Fácil", "Moderado", "Algo duro", "Duro", "Muy duro", "Muy, muy duro", "Casi máximo", "Máximo"];
  const SENS = ["", "Muy mal", "Mal", "Normal", "Bien", "Muy bien"];
  function notas(a) {
    if (ivId) return `<p class="ent-nota">Este entreno viene de Intervals.icu: su nombre y tus notas se cambian allí.</p>`;
    if (!PROPIO) return a.notas || a.rpe ? `<section class="ent-sec"><h2>Notas del deportista</h2><p>${a.rpe ? `Esfuerzo percibido: <b>${a.rpe}/10</b> (${esc(RPE[a.rpe])}). ` : ""}${a.sensacion ? `Sensaciones: <b>${esc(SENS[a.sensacion])}</b>.` : ""}</p>${a.notas ? `<p class="ent-nt">${esc(a.notas)}</p>` : ""}</section>` : "";
    return `<section class="ent-sec"><h2>Tus notas</h2><form class="ent-notas" id="ent-notas">
      <label>Esfuerzo percibido (RPE) <output id="ent-rpe-o">${a.rpe ? `${a.rpe} · ${esc(RPE[a.rpe])}` : "Sin marcar"}</output><input type="range" id="ent-rpe" min="0" max="10" step="1" value="${a.rpe || 0}"></label>
      <div class="ent-sens" role="group" aria-label="Sensaciones"><span>Sensaciones</span>${SENS.slice(1).map((n, i) => `<button type="button" data-sens="${i + 1}" aria-pressed="${a.sensacion === i + 1}">${esc(n)}</button>`).join("")}</div>
      <label>Comentario<textarea id="ent-nt" maxlength="2000" rows="3" placeholder="Cómo te has encontrado, el tiempo, el material, molestias…">${esc(a.notas || "")}</textarea></label>
      <div class="ent-acc"><button class="button button-orange" type="submit">Guardar notas</button><span class="ed-msg" id="ent-notas-msg" aria-live="polite"></span></div></form></section>`;
  }

  function graficasHtml() {
    const g = X().graficas(A, DET, EJE, +P.fcmax > +P.fcrep && +P.fcrep > 0 ? [.6, .7, .8, .9].map(r => Math.round(+P.fcrep + r * (P.fcmax - P.fcrep))) : null); if (!g) return "";
    const km = DET.series.d && DET.series.d.some(x => x > 0);
    return `<section class="ent-sec"><div class="ent-sec-h"><h2>Gráficas</h2>${km ? `<div class="ent-eje" role="group" aria-label="Eje"><button type="button" data-eje="km" aria-pressed="${EJE === "km"}">Distancia</button><button type="button" data-eje="t" aria-pressed="${EJE === "t"}">Tiempo</button></div>` : ""}</div><div class="dt-sync" id="ent-gr">${g}</div><p class="ent-nota">Pasa el dedo o el ratón por una gráfica para ver el mismo punto en todas${DET.ruta ? " y en el mapa" : ""}.</p></section>`;
  }

  function pintar() {
    const a = A, s = DET && DET.series, c = s && Array.isArray(s.t) && s.t.length > 5 ? ciencia(a, s, P) : null;
    const m = DET && DET.ruta ? X().mapa(DET.ruta, DET.series, a) : "";
    $("ent").innerHTML = cabecera(a) + plan(a) + resumen(a, c)
      + (m ? `<section class="ent-sec"><h2>Recorrido</h2>${m}</section>` : "")
      + (s ? graficasHtml() : ivId ? "" : `<section class="ent-sec"><p class="ent-nota">Las gráficas, las zonas y las vueltas llegan unos minutos después de sincronizar el reloj. Si el entreno es de antes, pulsa «Recuperar mis actividades» en <a href="entrenos#reloj">Mi reloj</a>.</p></section>`)
      + Extra.planeado(a, DET, PLAN, P) + Extra.subidas(a, DET)
      + (c && c.zonas.length ? `<section class="ent-sec"><h2>Tiempo en cada zona</h2><div class="ezs">${c.zonas.map(zonasHtml).join("")}</div>${!P.fcmax || !P.fcrep ? `<p class="ent-nota">Pon tu pulso máximo y en reposo en <a href="mi-cuenta#datos">Mis datos</a> para ver tus zonas de pulso.</p>` : ""}</section>`
        : c && PROPIO ? `<section class="ent-sec"><h2>Tiempo en cada zona</h2><p class="ent-nota">Pon tu pulso máximo y en reposo, tu FTP o tu ritmo en umbral en <a href="mi-cuenta#datos">Mis datos</a> para ver tus zonas.</p></section>` : "")
      + (c ? avanzado(c) + marcas(c) : "")
      + (DET && DET.vueltas ? `<section class="ent-sec"><h2>Vueltas</h2>${X().vueltas(a, DET)}</section>` : "")
      + `<section class="ent-sec"><h2>Todos los datos</h2>${X().datos(a, DET)}</section>`
      + notas(a)
      + (!DET || !DET.ruta ? (PROPIO && !ivId && X().tipo(a.deporte) !== "otro" ? `<p class="ent-nota">¿Quieres ver el recorrido? Activa «Guardar mis recorridos GPS» en <a href="entrenos#reloj">Mi reloj</a>.</p>` : "") : "");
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
        msg.textContent = "Guardando…";
        try { await Garmin.editarActividad(A.summary_id, { titulo: v }); A.titulo = v || null; pintar(); $("ent-ren-msg").textContent = "Guardado ✓"; }
        catch (e) { msg.textContent = String(e); }
      };
      f.onsubmit = e => { e.preventDefault(); const v = $("ent-ren-in").value.trim(); guardar(v && v !== A.nombre ? v : ""); };
      const orig = $("ent-ren-orig"); if (orig) orig.onclick = () => guardar("");
    }
    const n = $("ent-notas");
    if (n) {
      let sens = A.sensacion || null;
      $("ent-rpe").oninput = e => { const v = +e.target.value; $("ent-rpe-o").textContent = v ? `${v} · ${RPE[v]}` : "Sin marcar"; };
      n.querySelectorAll("[data-sens]").forEach(b => b.onclick = () => { sens = sens === +b.dataset.sens ? null : +b.dataset.sens; n.querySelectorAll("[data-sens]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.sens === sens))); });
      n.onsubmit = async e => {
        e.preventDefault(); const m = $("ent-notas-msg"); m.textContent = "Guardando…";
        const campos = { rpe: +$("ent-rpe").value || null, sensacion: sens, notas: $("ent-nt").value.trim() || null };
        try { await Garmin.editarActividad(A.summary_id, campos); Object.assign(A, campos); m.textContent = "Guardado ✓"; }
        catch (err) { m.textContent = String(err); }
      };
    }
    document.querySelectorAll("[data-eje]").forEach(b => b.onclick = () => { EJE = b.dataset.eje; X().sinTramo($("ent")); const sec = $("ent-gr").closest(".ent-sec"); sec.outerHTML = graficasHtml(); enlazar(); });
  }

  async function arrancar() {
    if (!window.Cuenta || !Cuenta.activo || !window.Garmin || !window.Detalle) { $("ent-cargando").textContent = "No he podido cargar el entreno."; return; }
    const u = await Cuenta.usuario().catch(() => null);
    if (!u) { location.replace("mi-cuenta?volver=entrenos"); return; }
    if (ivId) return desdeIntervals(u);
    if (!sid) { $("ent-cargando").textContent = "Falta el entreno. Ábrelo desde tu calendario."; return; }
    A = await Garmin.actividad(sid);
    if (!A) { $("ent-cargando").innerHTML = `No he encontrado este entreno. <a href="entrenos#cal">Vuelve a tu calendario</a>.`; return; }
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
    document.title = `${A.titulo || A.nombre || "Entreno"} | ENDURACE LAB`;
    $("ent-cargando").hidden = true; $("ent").hidden = false;
    pintar();
  }
  /* Un entreno de Intervals.icu: se lee en directo con tu clave (no se guarda en ENDURACE LAB) */
  async function desdeIntervals(u) {
    if (!window.Intervals || !Intervals.clave()) { $("ent-cargando").innerHTML = `Para ver este entreno, conecta Intervals.icu en <a href="entrenos#reloj">Entrenos → Mi reloj</a>.`; return; }
    try { A = await Intervals.actividad(ivId); } catch (e) { $("ent-cargando").textContent = String(e); return; }
    if (!A) { $("ent-cargando").innerHTML = `No he encontrado este entreno en Intervals.icu. <a href="entrenos#cal">Vuelve a tu calendario</a>.`; return; }
    PROPIO = true; EDIT = false; PRO = !!(Cuenta.esPro && Cuenta.esPro(u));
    P = (u.user_metadata && u.user_metadata.perfil) || {};
    $("ent-vol").href = `entrenos?dia=${A.fecha}#cal`;
    DET = await Intervals.detalle(ivId).catch(() => null);
    if (DET && !DET.series && !DET.vueltas && !DET.ruta) DET = null;
    document.title = `${A.nombre || "Entreno"} | ENDURACE LAB`;
    $("ent-cargando").hidden = true; $("ent").hidden = false;
    pintar();
    if (!DET && /strava/i.test(A.fuente || "")) $("ent").insertAdjacentHTML("beforeend", `<p class="ent-nota">Este entreno llegó a Intervals.icu desde Strava, y Strava no deja compartir sus datos: conecta tu reloj directamente a Intervals.icu para ver las gráficas.</p>`);
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", arrancar) : arrancar();
})();
