/* ENDURACE LAB · Creador de entrenos para entrenadores.
   - Entrenos estructurados por pasos y bloques de repeticiones, con rampas, cadencia y notas por paso.
   - Objetivos en % del umbral del atleta (potencia sobre FTP, ritmo sobre su ritmo umbral o CSS, pulso sobre su FC umbral),
     traducidos a vatios, ritmos y pulsaciones de cada atleta al enviarlo a su reloj.
   - Gráfico de intensidad, duración, distancia, TSS e IF previstos.
   - Biblioteca propia por carpetas (tabla «biblioteca») y envío al calendario del atleta (función «garmin», con «para»).
   Necesita cuenta.js y garmin.js. Lo usa entrenador.js (window.Creador). */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ps = s => { s = String(s ?? "").trim().replace(/[.,']/g, ":"); if (!s) return 0; const p = s.split(":").map(Number); return p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
  const ft = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const hm = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`; };
  const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : 0; };
  const copia = o => JSON.parse(JSON.stringify(o));

  /* ---------- Deportes y bases de intensidad ---------- */
  const DEP = { Run: "Carrera", Ride: "Bici", Swim: "Natación" };
  const G_DEP = { Run: "RUNNING", Ride: "CYCLING", Swim: "LAP_SWIMMING" };
  const DE_G = { RUNNING: "Run", CYCLING: "Ride", LAP_SWIMMING: "Swim" };
  const BASES = { Run: [["pace", "% ritmo umbral"], ["hr", "% FC umbral"]], Ride: [["power", "% FTP"], ["hr", "% FC umbral"]], Swim: [["pace", "% CSS"]] };
  const BASE_N = { pace: "ritmo umbral", power: "FTP", hr: "FC umbral" };
  const TIPOS = { cal: "Calentamiento", act: "Activo", rec: "Recuperación", calma: "Enfriamiento", desc: "Descanso" };
  const G_INT = { cal: "WARMUP", act: "ACTIVE", rec: "RECOVERY", calma: "COOLDOWN", desc: "REST" };
  const ESTILOS = [["FREESTYLE", "Crol"], ["BACKSTROKE", "Espalda"], ["BREASTSTROKE", "Braza"], ["BUTTERFLY", "Mariposa"], ["IM", "Estilos"], ["MIXED", "Mixto"], ["CHOICE", "Libre elección"]];
  const TECNICA = [["", "Nado completo"], ["KICK", "Solo piernas"], ["PULL", "Solo brazos"]];
  const MATERIAL = [["NONE", "Sin material"], ["SWIM_PULL_BUOY", "Pullboy"], ["SWIM_PADDLES", "Palas"], ["SWIM_FINS", "Aletas"], ["SWIM_KICKBOARD", "Tabla"], ["SWIM_SNORKEL", "Tubo"]];
  /* Zonas por % del umbral (potencia: Coggan; ritmo y pulso: equivalentes habituales) */
  const ZONAS = {
    power: [[55, "Z1 Recuperación"], [75, "Z2 Resistencia"], [90, "Z3 Tempo"], [105, "Z4 Umbral"], [120, "Z5 VO2máx"], [999, "Z6 Anaeróbico"]],
    pace: [[78, "Z1 Recuperación"], [88, "Z2 Resistencia"], [95, "Z3 Tempo"], [101, "Z4 Umbral"], [107, "Z5 VO2máx"], [999, "Z6 Velocidad"]],
    hr: [[81, "Z1 Recuperación"], [89, "Z2 Resistencia"], [93, "Z3 Tempo"], [99, "Z4 Umbral"], [106, "Z5 VO2máx"], [999, "Z5+ Máximo"]],
  };
  const COLORES = ["#4f6274", "#5e86a3", "#a08a6a", "#d9783c", "#ff5b1f", "#ff3b0a"];
  const zona = (pct, base) => { const z = ZONAS[base] || ZONAS.power; const i = z.findIndex(([m]) => pct <= m); return i < 0 ? z.length - 1 : i; };
  /* Valores por defecto de cada tipo de paso según la base */
  const DEF = {
    power: { cal: [60, 70], act: [88, 94], rec: [45, 55], calma: [45, 55] },
    pace: { cal: [72, 80], act: [96, 100], rec: [65, 72], calma: [70, 78] },
    hr: { cal: [72, 80], act: [92, 96], rec: [68, 75], calma: [70, 78] },
  };

  /* ---------- Umbrales del atleta (con valores de ejemplo si faltan) ---------- */
  let U = {};
  const umb = () => {
    const ftp = num(U.ftp), umbral = ps(U.umbral), nado = ps(U.nado), fcmax = num(U.fcmax);
    const lthr = num(U.lthr) || (fcmax ? Math.round(fcmax * .9) : 0);
    return { ftp, umbral, nado, lthr, vbici: num(U.vbici), falta: { power: !ftp, pace: X.dep === "Swim" ? !nado : !umbral, hr: !lthr } };
  };

  /* ---------- Modelo ---------- */
  const nuevo = (dep = "Run") => ({ v: 2, dep, base: BASES[dep][0][0], nombre: "", desc: "", notas: "", piscina: 25, pasos: [] });
  let X = nuevo(), ab = null, hist = [], ctx = {};
  function paso(t, base = X.base) {
    const swim = X.dep === "Swim";
    if (t === "desc") return { k: "paso", t, dt: "time", dv: 20, lo: 0, hi: 0 };
    const [lo, hi] = DEF[base][t] || DEF[base].act;
    const p = { k: "paso", t, dt: swim ? "dist" : "time", dv: swim ? (t === "cal" ? 300 : t === "calma" ? 200 : 100) : (t === "cal" || t === "calma" ? 600 : t === "rec" ? 120 : 300), lo, hi, nota: "" };
    if (swim) Object.assign(p, { estilo: "FREESTYLE", tecnica: "", material: "NONE" });
    return p;
  }
  const bloque = () => X.dep === "Swim"
    ? { k: "rep", n: 6, pasos: [Object.assign(paso("act"), { dv: 100, lo: 98, hi: 102 }), paso("desc")] }
    : { k: "rep", n: 5, pasos: [Object.assign(paso("act"), { dv: 240, lo: X.base === "power" ? 106 : 102, hi: X.base === "power" ? 115 : 106 }), paso("rec")] };
  const guardaHist = () => { hist.push(JSON.stringify(X)); if (hist.length > 60) hist.shift(); };

  /* ---------- Cálculos: tiempo, distancia, TSS ---------- */
  const mid = p => (p.lo + (p.hi || p.lo)) / 2;
  /* velocidad prevista (m/s) de un paso */
  function vel(p) {
    const u = umb(), f = Math.max(.3, (mid(p) || 60) / 100);
    if (X.dep === "Run") return 1000 / (u.umbral || 300) * (X.base === "pace" ? f : Math.max(.55, f * 1.05 - .05));
    if (X.dep === "Swim") return 100 / (u.nado || 120) * f;
    const base = (u.vbici || 30) / 3.6;
    return base * Math.cbrt(Math.max(.3, X.base === "power" ? f / .72 : (f * 1.05 - .05) / .72));
  }
  const segs = p => p.dt === "time" ? p.dv : p.dt === "dist" ? p.dv / vel(p) : 0;
  const metros = p => p.dt === "dist" ? p.dv : p.dt === "time" && p.t !== "desc" ? p.dv * vel(p) : 0;
  /* IF² medio del paso (en una rampa, la media de los cuadrados) */
  const if2 = p => { if (p.t === "desc") return 0; const a = p.lo / 100, b = (p.hi || p.lo) / 100; return p.rampa ? (a * a + a * b + b * b) / 3 : ((a + b) / 2) ** 2; };
  const planos = () => { const o = []; X.pasos.forEach(b => b.k === "rep" ? Array.from({ length: b.n }, () => o.push(...b.pasos)) : o.push(b)); return o; };
  function metricas() {
    let s = 0, m = 0, tss = 0, abiertos = 0;
    planos().forEach(p => {
      const t = segs(p); s += t; m += metros(p); if (p.dt === "open") abiertos++;
      const i2 = if2(p); tss += t / 3600 * (X.dep === "Swim" ? i2 ** 1.5 : i2) * 100;
    });
    return { s, m, tss: Math.round(tss), if: s ? Math.sqrt(tss / (s / 3600) / 100) : 0, abiertos };
  }

  /* ---------- Textos ---------- */
  const durTxt = p => p.dt === "open" ? "hasta pulsar vuelta" : p.dt === "dist" ? (p.dv >= 1000 && X.dep !== "Swim" ? String(+(p.dv / 1000).toFixed(2)).replace(".", ",") + " km" : Math.round(p.dv) + " m") : p.dv < 60 ? p.dv + " s" : p.dv % 60 ? mmss(p.dv) + " min" : p.dv / 60 + " min";
  function absTxt(p, lo = p.lo, hi = p.hi || p.lo) {
    if (p.t === "desc") return "";
    const u = umb();
    const rango = (a, b, u) => a === b ? `${a} ${u}` : `${a}–${b} ${u}`;
    if (X.base === "power") return u.ftp ? rango(Math.round(u.ftp * lo / 100), Math.round(u.ftp * hi / 100), "W") : "";
    if (X.base === "hr") return u.lthr ? rango(Math.round(u.lthr * lo / 100), Math.round(u.lthr * hi / 100), "ppm") : "";
    const ref = X.dep === "Swim" ? u.nado : u.umbral;   /* % de velocidad: más % = más rápido */
    return ref ? rango(mmss(ref / (lo / 100)), mmss(ref / (hi / 100)), X.dep === "Swim" ? "/100 m" : "/km") : "";
  }
  const objTxt = p => p.t === "desc" ? "descanso" : `${p.lo}${p.hi && p.hi !== p.lo ? (p.rampa ? " → " : "–") + p.hi : ""} %`;
  function desglose() {
    const corto = p => `${durTxt(p)}${p.t === "desc" ? " descanso" : " a " + objTxt(p)}`;
    return X.pasos.map(b => b.k === "rep" ? `${b.n} × (${b.pasos.map(corto).join(" + ")})` : `${TIPOS[b.t]} ${corto(b)}`).join(" · ").slice(0, 300);
  }

  /* ---------- Garmin ---------- */
  const v = (seg, por) => +(por / seg).toFixed(4);
  function objetivoG(p, o, lo, hi) {
    const u = umb();
    if (Math.abs(hi - lo) < 2) { const c = (lo + hi) / 2; lo = c - 2.5; hi = c + 2.5; }   /* un rango de un solo valor es imposible de seguir en el reloj */
    if (X.dep === "Swim") {
      if (u.nado) Object.assign(o, { secondaryTargetType: "PACE_ZONE", secondaryTargetValueLow: v(u.nado / (lo / 100), 100), secondaryTargetValueHigh: v(u.nado / (hi / 100), 100) });
      return o;
    }
    if (X.base === "power") Object.assign(o, { targetType: "POWER", targetValueLow: Math.round(lo), targetValueHigh: Math.round(hi), targetValueType: "PERCENT" });
    else if (X.base === "hr" && u.lthr) Object.assign(o, { targetType: "HEART_RATE", targetValueLow: Math.round(u.lthr * lo / 100), targetValueHigh: Math.round(u.lthr * hi / 100) });
    else if (X.base === "pace" && u.umbral) Object.assign(o, { targetType: "PACE", targetValueLow: v(u.umbral / (lo / 100), 1000), targetValueHigh: v(u.umbral / (hi / 100), 1000) });
    else o.targetType = "OPEN";
    if (p.cad && num(p.cad[0])) Object.assign(o, { secondaryTargetType: "CADENCE", secondaryTargetValueLow: num(p.cad[0]), secondaryTargetValueHigh: num(p.cad[1]) || num(p.cad[0]) });
    return o;
  }
  function aGarmin() {
    const swim = X.dep === "Swim"; let n = 0;
    const uno = (p, dv = p.dv, lo = p.lo, hi = p.hi || p.lo) => {
      const rest = p.t === "desc";
      const o = { type: "WorkoutStep", stepOrder: ++n, intensity: G_INT[p.t] || "ACTIVE", description: (p.nota || TIPOS[p.t] || "").slice(0, 100),
        durationType: rest && swim ? "FIXED_REST" : p.dt === "open" ? "OPEN" : p.dt === "dist" ? "DISTANCE" : "TIME",
        durationValue: p.dt === "open" ? null : Math.round(dv), durationValueType: p.dt === "dist" ? "METER" : null,
        targetType: rest ? "OPEN" : null, targetValue: null, targetValueLow: null, targetValueHigh: null, targetValueType: null,
        secondaryTargetType: null, secondaryTargetValue: null, secondaryTargetValueLow: null, secondaryTargetValueHigh: null, secondaryTargetValueType: null,
        strokeType: swim && !rest ? (p.estilo || "FREESTYLE") : null, drillType: swim && !rest && p.tecnica ? p.tecnica : null, equipmentType: swim ? (p.material || "NONE") : null,
        exerciseCategory: null, exerciseName: null, weightValue: null, weightDisplayUnit: null };
      return rest ? o : objetivoG(p, o, lo, hi);
    };
    /* Una rampa va al reloj como tramos cortos que suben (o bajan) poco a poco */
    const pasosDe = p => {
      if (!p.rampa || p.dt === "open" || !p.hi || p.hi === p.lo) return [uno(p)];
      const k = Math.max(2, Math.min(6, Math.round(segs(p) / 120))), d = p.dv / k, paso = (p.hi - p.lo) / k;
      return Array.from({ length: k }, (_, i) => { const a = p.lo + paso * i, b = a + paso; return uno(p, d, Math.min(a, b), Math.max(a, b)); });
    };
    const steps = [];
    X.pasos.forEach(b => {
      if (b.k !== "rep") { steps.push(...pasosDe(b)); return; }
      const rep = { type: "WorkoutRepeatStep", stepOrder: ++n, repeatType: "REPEAT_UNTIL_STEPS_CMPLT", repeatValue: b.n, skipLastRestStep: swim, steps: [] };
      rep.steps = b.pasos.flatMap(pasosDe); steps.push(rep);
      const ult = b.pasos[b.pasos.length - 1];
      if (swim && ult && ult.t === "desc") steps.push(uno(ult));   /* el reloj se salta el último descanso del bloque */
    });
    const pool = swim ? { poolLength: +X.piscina || 25, poolLengthUnit: "METER" } : { poolLength: null, poolLengthUnit: null };
    const texto = [X.desc, X.notas && "Notas: " + X.notas].filter(Boolean).join("\n\n");
    return { workoutName: (X.nombre || "").trim().slice(0, 80) || "Entreno ENDURACE LAB", description: (texto + "\n\nENDURACE LAB · endurace-lab.com").trim().slice(0, 1024),
      sport: G_DEP[X.dep], ...pool, isSessionTransitionEnabled: false, segments: [{ segmentOrder: 1, sport: G_DEP[X.dep], ...pool, steps }] };
  }
  const contarPasos = () => { let n = 0; X.pasos.forEach(b => { n += b.k === "rep" ? 1 + b.pasos.reduce((a, p) => a + (p.rampa ? 6 : 1), 0) : (b.rampa ? 6 : 1); }); return n; };

  /* ---------- Pintar ---------- */
  const CAJA = () => $("cr");
  const opt = (lista, val) => lista.map(([k, n]) => `<option value="${k}"${String(val) === String(k) ? " selected" : ""}>${n}</option>`).join("");
  function fila(p, r) {
    const swim = X.dep === "Swim", abierto = ab === r, z = p.t === "desc" ? -1 : zona(mid(p), X.base);
    const durIn = p.dt === "open" ? `<span class="cr-u">—</span>`
      : p.dt === "time" ? `<input class="cr-in" data-r="${r}" data-f="dv" data-u="time" value="${ft(p.dv)}" inputmode="numeric" aria-label="Duración (h:mm:ss)">`
      : swim || p.dv < 1000 ? `<input class="cr-in" data-r="${r}" data-f="dv" data-u="m" value="${Math.round(p.dv)}" inputmode="numeric" aria-label="Metros"><span class="cr-u">m</span>`
      : `<input class="cr-in" data-r="${r}" data-f="dv" data-u="km" value="${String(+(p.dv / 1000).toFixed(3)).replace(".", ",")}" inputmode="decimal" aria-label="Kilómetros"><span class="cr-u">km</span>`;
    const obj = p.t === "desc" ? `<span class="cr-abs">Descanso en el sitio</span>`
      : `<span class="cr-obj"><input class="cr-in cr-pct" data-r="${r}" data-f="lo" value="${p.lo}" inputmode="numeric" aria-label="% mínimo"><span>${p.rampa ? "→" : "–"}</span><input class="cr-in cr-pct" data-r="${r}" data-f="hi" value="${p.hi || ""}" inputmode="numeric" aria-label="% máximo"><span class="cr-u">%</span></span><span class="cr-abs">${esc(absTxt(p))}</span>`;
    return `<li class="cr-paso" data-ruta="${r}" style="--zc:${z < 0 ? "#3a3f45" : COLORES[z]}">
      <div class="cr-fila">
        <span class="cr-asa" aria-hidden="true" title="Arrastra para mover">⋮⋮</span>
        <select class="cr-in cr-tipo" data-r="${r}" data-f="t" aria-label="Tipo de paso">${opt(Object.entries(TIPOS).filter(([k]) => k !== "desc" || swim), p.t)}</select>
        <select class="cr-in" data-r="${r}" data-f="dt" aria-label="Duración por">${opt([["time", "Tiempo"], ["dist", "Distancia"], ...(p.t === "desc" ? [] : [["open", "Hasta pulsar vuelta"]])], p.dt)}</select>
        <span class="cr-dur">${durIn}</span>
        ${obj}
        <span class="cr-bt">
          ${p.t !== "desc" ? `<button type="button" class="cr-ic${p.rampa ? " on" : ""}" data-a="rampa" data-r="${r}" aria-pressed="${!!p.rampa}" title="Rampa: la intensidad sube (o baja) poco a poco">⟋</button>` : ""}
          <button type="button" class="cr-ic${abierto ? " on" : ""}" data-a="mas" data-r="${r}" aria-expanded="${abierto}" title="Más opciones">⋯</button>
          <button type="button" class="cr-ic" data-a="up" data-r="${r}" title="Subir" aria-label="Subir">↑</button>
          <button type="button" class="cr-ic" data-a="down" data-r="${r}" title="Bajar" aria-label="Bajar">↓</button>
          <button type="button" class="cr-ic" data-a="dup" data-r="${r}" title="Duplicar" aria-label="Duplicar">⧉</button>
          <button type="button" class="cr-ic cr-x" data-a="del" data-r="${r}" title="Quitar" aria-label="Quitar">×</button>
        </span>
      </div>
      ${abierto ? `<div class="cr-mas">
        <label>Nota en el reloj<input class="cr-in" data-r="${r}" data-f="nota" value="${esc(p.nota || "")}" maxlength="100" placeholder="Ej.: cadencia alta, relaja hombros"></label>
        ${!swim && p.t !== "desc" ? `<label>Cadencia (${X.dep === "Ride" ? "rpm" : "ppm"})<span class="cr-obj"><input class="cr-in cr-pct" data-r="${r}" data-f="cad0" value="${p.cad ? p.cad[0] || "" : ""}" inputmode="numeric" placeholder="${X.dep === "Ride" ? "85" : "170"}" aria-label="Cadencia mínima"><span>–</span><input class="cr-in cr-pct" data-r="${r}" data-f="cad1" value="${p.cad ? p.cad[1] || "" : ""}" inputmode="numeric" placeholder="${X.dep === "Ride" ? "95" : "180"}" aria-label="Cadencia máxima"></span></label>` : ""}
        ${swim && p.t !== "desc" ? `<label>Estilo<select class="cr-in" data-r="${r}" data-f="estilo">${opt(ESTILOS, p.estilo)}</select></label><label>Ejercicio<select class="cr-in" data-r="${r}" data-f="tecnica">${opt(TECNICA, p.tecnica)}</select></label><label>Material<select class="cr-in" data-r="${r}" data-f="material">${opt(MATERIAL, p.material)}</select></label>` : ""}
      </div>` : ""}
    </li>`;
  }
  function pintar() {
    const c = CAJA(); if (!c) return;
    const u = umb(), m = metricas(), swim = X.dep === "Swim";
    $("cr-dep").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.dep === X.dep)));
    $("cr-base").innerHTML = opt(BASES[X.dep], X.base);
    $("cr-pisc-w").hidden = !swim; $("cr-pisc").value = X.piscina || 25;
    $("cr-nombre").value = X.nombre; $("cr-desc").value = X.desc; $("cr-notas").value = X.notas;
    $("cr-add-desc").hidden = !swim;
    $("cr-falta").innerHTML = !$("cr-atleta").value ? "Elige un atleta para ver sus vatios, ritmos y pulsaciones." : u.falta[X.base] ? `Sin ${BASE_N[X.base] === "ritmo umbral" && swim ? "CSS" : BASE_N[X.base]} ${ctx.nombreAtleta ? "de " + esc(ctx.nombreAtleta) : "del atleta"}: los ritmos, vatios y pulsaciones salen con valores de ejemplo.` : "";
    $("cr-met").innerHTML = [["Duración", m.s ? hm(m.s) + (m.abiertos ? " +" : "") : "—"], ["Distancia", m.m ? (swim ? Math.round(m.m / 25) * 25 + " m" : (m.m / 1000).toFixed(1).replace(".", ",") + " km") : "—"], ["TSS", m.s ? m.tss : "—"], ["IF", m.s ? m.if.toFixed(2).replace(".", ",") : "—"]]
      .map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
    $("cr-lista").innerHTML = X.pasos.length ? X.pasos.map((b, i) => b.k === "rep"
      ? `<li class="cr-rep" data-ruta="${i}"><div class="cr-rep-h"><span class="cr-asa" aria-hidden="true">⋮⋮</span><span>Repetir</span><input class="cr-in cr-pct" data-rep="${i}" value="${b.n}" inputmode="numeric" aria-label="Veces"><span>veces</span><span class="cr-sp"></span><button type="button" class="cr-ic" data-a="up" data-r="${i}" title="Subir" aria-label="Subir bloque">↑</button><button type="button" class="cr-ic" data-a="down" data-r="${i}" title="Bajar" aria-label="Bajar bloque">↓</button><button type="button" class="cr-ic" data-a="dup" data-r="${i}" title="Duplicar bloque" aria-label="Duplicar bloque">⧉</button><button type="button" class="cr-ic cr-x" data-a="del" data-r="${i}" title="Quitar bloque" aria-label="Quitar bloque">×</button></div><ol>${b.pasos.map((p, j) => fila(p, i + "." + j)).join("")}</ol><button type="button" class="cr-mini" data-a="addin" data-r="${i}">+ Paso en el bloque</button></li>`
      : fila(b, String(i))).join("") : `<li class="cr-vacio">Añade pasos con los botones de arriba o abre un entreno de tu biblioteca.</li>`;
    $("cr-pasos-n").textContent = contarPasos() > 100 ? "Demasiados pasos para el reloj (máximo 100)." : "";
    grafico();
    $("cr-deshacer").disabled = !hist.length;
  }
  /* Gráfico de intensidad: barras por paso (ancho = tiempo, alto = % del umbral) */
  function grafico() {
    const svg = $("cr-svg"), L = planos(), H = 160, TOP = 150;
    const seg = L.map(p => Math.max(segs(p), p.dt === "open" ? 120 : 0)), tot = seg.reduce((a, b) => a + b, 0);
    if (!tot) { svg.innerHTML = ""; $("cr-graf").classList.add("vacio"); return; }
    $("cr-graf").classList.remove("vacio");
    const y = pct => H - Math.min(TOP, pct) / TOP * H;
    let x = 0, out = "";
    L.forEach((p, i) => {
      const w = seg[i] / tot * 1000, lo = p.t === "desc" ? 8 : p.lo, hi = p.t === "desc" ? 8 : (p.hi || p.lo);
      const a = p.rampa ? lo : (lo + hi) / 2, b = p.rampa ? hi : a, z = p.t === "desc" ? -1 : zona((lo + hi) / 2, X.base);
      out += `<path d="M${x},${H} L${x},${y(a)} L${x + w},${y(b)} L${x + w},${H} Z" fill="${z < 0 ? "#3a3f45" : COLORES[z]}"${p.dt === "open" ? ' fill-opacity=".55"' : ""} data-i="${i}"/>`;
      x += w;
    });
    svg.innerHTML = `<line x1="0" x2="1000" y1="${y(100)}" y2="${y(100)}" class="cr-cien"/>` + out;
    svg.dataset.cortes = JSON.stringify(seg.map(s => s / tot));
    $("cr-eje").innerHTML = `<span style="top:${y(100) / H * 100}%">100 %</span><span style="top:${y(50) / H * 100}%">50 %</span>`;
  }
  function tip(e) {
    const svg = $("cr-svg"), r = svg.getBoundingClientRect(), f = (e.clientX - r.left) / r.width, cortes = JSON.parse(svg.dataset.cortes || "[]");
    let acc = 0, i = cortes.findIndex(c => (acc += c) >= f); if (i < 0) { $("cr-tip").hidden = true; return; }
    const p = planos()[i], t = $("cr-tip");
    t.innerHTML = `<b>${TIPOS[p.t]}</b> · ${durTxt(p)}${p.dt === "dist" ? " · " + hm(segs(p)) : ""}<br>${p.t === "desc" ? "Descanso" : `${objTxt(p)} ${BASE_N[X.base] === "ritmo umbral" && X.dep === "Swim" ? "CSS" : BASE_N[X.base]} · ${ZONAS[X.base][zona(mid(p), X.base)][1]}`}${absTxt(p) ? "<br>" + esc(absTxt(p)) : ""}`;
    t.hidden = false;
    const g = $("cr-graf").getBoundingClientRect();
    t.style.left = Math.min(g.width - t.offsetWidth - 4, Math.max(4, e.clientX - g.left + 12)) + "px";
  }

  /* ---------- Edición ---------- */
  const en = r => { const [i, j] = String(r).split(".").map(Number); return isNaN(j) ? X.pasos[i] : X.pasos[i].pasos[j]; };
  const lista = r => { const [i, j] = String(r).split(".").map(Number); return isNaN(j) ? [X.pasos, i, ""] : [X.pasos[i].pasos, j, i + "."]; };
  function cambiaCampo(el) {
    if (el.dataset.rep !== undefined) { guardaHist(); X.pasos[+el.dataset.rep].n = Math.max(1, Math.min(50, parseInt(el.value) || 1)); pintar(); return; }
    const r = el.dataset.r, f = el.dataset.f; if (r === undefined || !f) return;
    const p = en(r); if (!p) return;
    guardaHist();
    if (f === "dv") {
      const u = el.dataset.u, vv = num(el.value);
      if (u === "time") { const s = ps(el.value); if (s) p.dv = s; } else if (vv > 0) p.dv = u === "km" ? Math.round(vv * 1000) : X.dep !== "Swim" && vv < 50 ? Math.round(vv * 1000) : Math.round(vv);
    } else if (f === "dt") {
      p.dt = el.value;
      if (p.dt === "time") p.dv = p.t === "desc" ? 20 : 300; else if (p.dt === "dist") p.dv = X.dep === "Swim" ? 100 : 1000;
    } else if (f === "t") {
      const nv = paso(el.value); Object.assign(p, { t: el.value });
      if (el.value === "desc") Object.assign(p, { dt: "time", dv: 20, lo: 0, hi: 0, rampa: false }); else if (!p.lo) Object.assign(p, { lo: nv.lo, hi: nv.hi });
    } else if (f === "lo" || f === "hi") { const n = Math.round(num(el.value)); p[f] = Math.max(0, Math.min(300, n)); if (f === "lo" && !p.hi) p.hi = p.lo; if (f === "hi" && !n) p.hi = p.lo; }
    else if (f === "cad0" || f === "cad1") { p.cad = p.cad || ["", ""]; p.cad[f === "cad0" ? 0 : 1] = Math.round(num(el.value)) || ""; if (!p.cad[0] && !p.cad[1]) delete p.cad; }
    else p[f] = el.value;
    pintar();
  }
  function accion(b) {
    const a = b.dataset.a, r = b.dataset.r;
    if (a === "mas") { ab = ab === r ? null : r; pintar(); return; }
    guardaHist();
    if (a === "addin") { const L = X.pasos[+r].pasos; L.push(paso(X.dep === "Swim" ? "desc" : "rec")); }
    else {
      const [L, k, pre] = lista(r), p = L[k]; if (!p) return;
      if (a === "rampa") p.rampa = !p.rampa;
      else if (a === "up" && k > 0) [L[k - 1], L[k]] = [L[k], L[k - 1]];
      else if (a === "down" && k < L.length - 1) [L[k + 1], L[k]] = [L[k], L[k + 1]];
      else if (a === "dup") L.splice(k + 1, 0, copia(p));
      else if (a === "del") { L.splice(k, 1); if (pre && !L.length) X.pasos.splice(+pre.slice(0, -1), 1); ab = null; }
      else { hist.pop(); return; }
    }
    pintar();
  }
  /* Arrastrar pasos y bloques para reordenar (también meter o sacar pasos de un bloque) */
  let arr = null;
  function soltar(destino) {
    if (arr == null || destino == null || arr === destino) return;
    const [Ls, ks] = lista(arr), item = Ls[ks];
    if (item.k === "rep" && String(destino).includes(".")) return;   /* un bloque no va dentro de otro */
    guardaHist();
    const marca = {}; Ls.splice(ks, 1, marca);
    const [Ld, kd] = lista(destino); Ld.splice(kd, 0, item);
    const [Lm, km] = [Ls, Ls.indexOf(marca)]; Lm.splice(km, 1);
    X.pasos = X.pasos.filter(b => b.k !== "rep" || b.pasos.length);
    ab = null; pintar();
  }

  /* ---------- Plantillas para empezar ---------- */
  const P_ = (t, dt, dv, lo, hi, extra) => Object.assign({ k: "paso", t, dt, dv, lo, hi: hi || lo, nota: "" }, extra || {});
  const R_ = (n, ...pasos) => ({ k: "rep", n, pasos });
  const SW = { estilo: "FREESTYLE", tecnica: "", material: "NONE" };
  const PLANT = {
    Ride: [
      ["Resistencia Z2 · 1 h 30", "power", [P_("cal", "time", 600, 50, 65, { rampa: true }), P_("act", "time", 4200, 65, 75), P_("calma", "time", 600, 50)]],
      ["Sweet spot 3 × 12 min", "power", [P_("cal", "time", 900, 50, 75, { rampa: true }), R_(3, P_("act", "time", 720, 88, 93), P_("rec", "time", 300, 50)), P_("calma", "time", 600, 50)]],
      ["Umbral 2 × 20 min", "power", [P_("cal", "time", 900, 50, 80, { rampa: true }), R_(2, P_("act", "time", 1200, 95, 100), P_("rec", "time", 600, 50)), P_("calma", "time", 600, 50)]],
      ["VO2máx 5 × 4 min", "power", [P_("cal", "time", 900, 50, 80, { rampa: true }), R_(5, P_("act", "time", 240, 110, 120), P_("rec", "time", 240, 50)), P_("calma", "time", 600, 50)]],
      ["Sprints 8 × 15 s", "power", [P_("cal", "time", 900, 50, 70), R_(8, P_("act", "time", 15, 150, 200, { cad: [100, 120] }), P_("rec", "time", 285, 50)), P_("calma", "time", 600, 50)]],
    ],
    Run: [
      ["Rodaje suave 45 min", "pace", [P_("act", "time", 2700, 75, 82)]],
      ["Umbral 3 × 10 min", "pace", [P_("cal", "time", 900, 72, 80), R_(3, P_("act", "time", 600, 97, 100), P_("rec", "time", 120, 65, 72)), P_("calma", "time", 600, 70, 78)]],
      ["Series 6 × 1 km", "pace", [P_("cal", "time", 900, 72, 80), R_(6, P_("act", "dist", 1000, 103, 106), P_("rec", "time", 120, 60, 70)), P_("calma", "time", 600, 70, 78)]],
      ["Series cortas 10 × 400 m", "pace", [P_("cal", "time", 900, 72, 80), R_(10, P_("act", "dist", 400, 108, 112), P_("rec", "time", 90, 55, 65)), P_("calma", "time", 600, 70, 78)]],
      ["Progresivo 50 min", "pace", [P_("cal", "time", 600, 72, 80), P_("act", "time", 2400, 80, 98, { rampa: true }), P_("calma", "time", 600, 70, 78)]],
    ],
    Swim: [
      ["Aeróbico 10 × 200", "pace", [P_("cal", "dist", 400, 80, 85, SW), R_(10, P_("act", "dist", 200, 92, 95, SW), P_("desc", "time", 20, 0, 0)), P_("calma", "dist", 200, 80, 85, SW)]],
      ["CSS 12 × 100", "pace", [P_("cal", "dist", 400, 80, 85, SW), R_(4, P_("act", "dist", 50, 85, 90, { ...SW, tecnica: "KICK", material: "SWIM_KICKBOARD" }), P_("desc", "time", 15, 0, 0)), R_(12, P_("act", "dist", 100, 99, 101, SW), P_("desc", "time", 15, 0, 0)), P_("calma", "dist", 200, 80, 85, SW)]],
      ["Velocidad 16 × 50", "pace", [P_("cal", "dist", 400, 80, 85, SW), R_(16, P_("act", "dist", 50, 106, 110, SW), P_("desc", "time", 30, 0, 0)), P_("calma", "dist", 200, 80, 85, SW)]],
      ["Fuerza 6 × 200 con palas", "pace", [P_("cal", "dist", 400, 80, 85, SW), R_(6, P_("act", "dist", 200, 92, 96, { ...SW, tecnica: "PULL", material: "SWIM_PADDLES" }), P_("desc", "time", 20, 0, 0)), P_("calma", "dist", 200, 80, 85, SW)]],
    ],
  };

  /* ---------- Biblioteca (tabla «biblioteca»: cada uno ve la suya) ---------- */
  const B = { filas: [], dep: "", q: "", ok: false };
  const sb = async () => await Cuenta.sb();
  async function cargarBib() {
    try {
      const u = await Cuenta.usuario(); if (!u) return;
      const { data, error } = await (await sb()).from("biblioteca").select("id,carpeta,nombre,deporte,datos,actualizado").eq("user_id", u.id).order("carpeta").order("nombre");
      if (error) throw error;
      B.filas = data || []; B.ok = true;
    } catch (e) { B.filas = []; B.ok = false; }
    pintarBib();
  }
  function resumenDe(d) {
    const viejo = X; X = d; const m = metricas(); X = viejo;
    return [m.s ? hm(m.s) : "", m.tss ? m.tss + " TSS" : ""].filter(Boolean).join(" · ");
  }
  function pintarBib() {
    const box = $("bib-lista"); if (!box) return;
    if (!B.ok) { box.innerHTML = `<p class="cr-nota">La biblioteca estará disponible en cuanto se active en el servidor. Mientras, puedes crear entrenos y ponérselos a tus atletas.</p>`; return; }
    const q = B.q.trim().toLowerCase(), f = B.filas.filter(r => (!B.dep || DE_G[r.deporte] === B.dep) && (!q || (r.nombre + " " + r.carpeta).toLowerCase().includes(q)));
    if (!B.filas.length) { box.innerHTML = `<p class="cr-nota">Aún no tienes entrenos guardados. Crea uno y pulsa «Guardar en mi biblioteca».</p>`; return; }
    if (!f.length) { box.innerHTML = `<p class="cr-nota">Nada coincide con la búsqueda.</p>`; return; }
    const grupos = {}; f.forEach(r => (grupos[r.carpeta] = grupos[r.carpeta] || []).push(r));
    const dl = $("cr-carpetas"); if (dl) dl.innerHTML = [...new Set(B.filas.map(r => r.carpeta))].map(c => `<option value="${esc(c)}">`).join("");
    box.innerHTML = Object.entries(grupos).map(([c, l]) => `<details open><summary>${esc(c)} <small>${l.length}</small></summary><ul>${l.map(r => `<li draggable="true" data-bib="${r.id}" class="bib-it d-${DE_G[r.deporte] || "Run"}"><button type="button" data-bib-abrir="${r.id}"><b>${esc(r.nombre)}</b><small>${DEP[DE_G[r.deporte]] || ""}${resumenDe(r.datos) ? " · " + resumenDe(r.datos) : ""}</small></button><button type="button" class="cr-ic cr-x" data-bib-borrar="${r.id}" title="Borrar de la biblioteca" aria-label="Borrar ${esc(r.nombre)}">×</button></li>`).join("")}</ul></details>`).join("");
  }
  async function guardarBib() {
    const msg = $("cr-msg");
    if (!X.pasos.length) { msg.textContent = "Añade al menos un paso."; return; }
    if (!X.nombre.trim()) { msg.textContent = "Ponle un nombre al entreno."; $("cr-nombre").focus(); return; }
    const carpeta = ($("cr-carpeta").value || "General").trim().slice(0, 60) || "General";
    msg.textContent = "Guardando…";
    try {
      const c = await sb(), fila = { carpeta, nombre: X.nombre.trim().slice(0, 120), deporte: G_DEP[X.dep], datos: X, actualizado: new Date().toISOString() };
      const r = ctx.bibId ? await c.from("biblioteca").update(fila).eq("id", ctx.bibId).select("id").single() : await c.from("biblioteca").insert(fila).select("id").single();
      if (r.error) throw r.error;
      ctx.bibId = r.data.id; msg.textContent = "Guardado en tu biblioteca ✓"; cargarBib();
    } catch (e) { console.error(e); msg.textContent = "No se ha podido guardar en la biblioteca. Si acabas de estrenar esta función, puede que aún no esté activada en el servidor."; }
  }
  const deBib = id => B.filas.find(r => String(r.id) === String(id));

  /* ---------- Enviar al calendario del atleta ---------- */
  async function conUmbralesDe(atleta, fn) {
    const viejo = U; U = (await window.Entrenador.umbrales(atleta)) || {};
    try { return fn(); } finally { U = viejo; }
  }
  /* Pone un entreno (datos del creador) en el calendario de un atleta */
  async function asignar(datos, atleta, fecha) {
    const viejoX = X; X = copia(datos);
    try {
      return await conUmbralesDe(atleta, async () => {
        const w = aGarmin(), m = metricas();
        return await window.Garmin.enviar(w, fecha, { para: atleta, desglose: desglose(), editor: copia(X), notas: X.notas || null, tss: m.tss || null, minutos: m.s ? Math.round(m.s / 60) : null });
      });
    } finally { X = viejoX; }
  }
  async function enviar() {
    const msg = $("cr-msg"), atleta = $("cr-atleta").value, fecha = $("cr-fecha").value;
    if (!X.pasos.length) { msg.textContent = "Añade al menos un paso."; return; }
    if (contarPasos() > 100) { msg.textContent = "El reloj admite como máximo 100 pasos. Junta pasos en bloques de repeticiones."; return; }
    if (!atleta) { msg.textContent = "Elige el atleta."; return; }
    if (!fecha) { msg.textContent = "Elige el día."; return; }
    const b = $("cr-enviar"); b.disabled = true; msg.textContent = ctx.calId ? "Guardando los cambios…" : "Poniéndolo en su calendario…";
    try {
      let r;
      if (ctx.calId) {
        r = await conUmbralesDe(atleta, async () => { const m = metricas(); return await window.Garmin.cambiar(ctx.calId, aGarmin(), { para: atleta, desglose: desglose(), editor: copia(X), notas: X.notas || null, tss: m.tss || null, minutos: m.s ? Math.round(m.s / 60) : null }); });
        if (ctx.fechaCal && ctx.fechaCal !== fecha) await window.Garmin.mover(ctx.calId, fecha, atleta);
      } else r = await asignar(X, atleta, fecha);
      msg.textContent = ctx.calId ? "Cambiado ✓" : r && r.garmin === false ? "Puesto en su calendario ✓ (no tiene Garmin conectado: lo verá en la web)" : "Puesto en su calendario y en su reloj ✓";
      document.dispatchEvent(new CustomEvent("creador:cambio", { detail: { atleta, fecha } }));
      if (ctx.calId) setTimeout(cerrar, 700);
    } catch (e) { msg.textContent = String(e); }
    b.disabled = false;
  }

  /* ---------- Abrir y cerrar ---------- */
  async function abrir(o = {}) {
    ctx = { ...o }; hist = []; ab = null;
    X = o.datos ? Object.assign(nuevo(o.datos.dep || "Run"), copia(o.datos)) : nuevo(o.dep || "Run");
    if (!BASES[X.dep].some(([k]) => k === X.base)) X.base = BASES[X.dep][0][0];
    const at = window.Entrenador ? window.Entrenador.atletas() : [];
    $("cr-atleta").innerHTML = `<option value="">Elige atleta…</option>` + at.map(a => `<option value="${a.atleta}"${a.planifica ? "" : " disabled"}>${esc(a.atleta_nombre || "Atleta")}${a.planifica ? "" : " (sin permiso)"}</option>`).join("");
    const elegido = o.atleta || (at.find(a => a.planifica) || {}).atleta || "";
    $("cr-atleta").value = at.some(a => a.atleta === elegido && a.planifica) ? elegido : "";
    $("cr-fecha").value = o.fecha || new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    $("cr-carpeta").value = (o.bibId && deBib(o.bibId) && deBib(o.bibId).carpeta) || "";
    $("cr-enviar").textContent = o.calId ? "Guardar cambios" : "Poner en su calendario";
    $("cr-titulo").textContent = o.calId ? "Cambiar entreno" : o.bibId ? "Entreno de tu biblioteca" : "Nuevo entreno";
    $("cr-guardar-bib").textContent = o.bibId ? "Actualizar en mi biblioteca" : "Guardar en mi biblioteca";
    $("cr-msg").textContent = "";
    await elegirAtleta();
    const d = $("cr-dlg"); if (!d.open) d.showModal();
    $("cr-nombre").focus({ preventScroll: true });
  }
  async function elegirAtleta() {
    const a = $("cr-atleta").value, at = window.Entrenador ? window.Entrenador.atletas().find(x => x.atleta === a) : null;
    ctx.nombreAtleta = at ? at.atleta_nombre : "";
    U = a && window.Entrenador ? (await window.Entrenador.umbrales(a)) || {} : {};
    pintar();
  }
  function cerrar() { const d = $("cr-dlg"); if (d && d.open) d.close(); }

  /* ---------- Eventos ---------- */
  function montar() {
    if (!$("cr-dlg")) return;
    const dlg = $("cr-dlg");
    dlg.addEventListener("change", e => {
      const t = e.target;
      if (t.id === "cr-base") { guardaHist(); X.base = t.value; planos().forEach(p => { if (p.t !== "desc") { const d = DEF[X.base][p.t] || DEF[X.base].act; p.lo = d[0]; p.hi = d[1]; } }); pintar(); return; }
      if (t.id === "cr-pisc") { X.piscina = +t.value || 25; return; }
      if (t.id === "cr-atleta") { elegirAtleta(); return; }
      if (t.closest("#cr-lista")) cambiaCampo(t);
    });
    dlg.addEventListener("input", e => { const t = e.target; if (t.id === "cr-nombre") X.nombre = t.value; else if (t.id === "cr-desc") X.desc = t.value; else if (t.id === "cr-notas") X.notas = t.value; });
    dlg.addEventListener("click", e => {
      const t = e.target, b = t.closest("button"); if (!b) return;
      if (b.dataset.a) { accion(b); return; }
      if (b.dataset.dep) { if (b.dataset.dep !== X.dep) { if (X.pasos.length && !confirm("Al cambiar de deporte se vacía el entreno. ¿Seguir?")) return; guardaHist(); X.dep = b.dataset.dep; X.base = BASES[X.dep][0][0]; X.pasos = []; } pintar(); return; }
      if (b.dataset.add) { guardaHist(); X.pasos.push(b.dataset.add === "rep" ? bloque() : paso(b.dataset.add)); ab = null; pintar(); const l = $("cr-lista"); l.lastElementChild && l.lastElementChild.scrollIntoView({ block: "nearest" }); return; }
      if (b.dataset.plant) { const [nombre, base, pasos] = PLANT[X.dep][+b.dataset.plant]; guardaHist(); X.base = base; X.pasos = copia(pasos); if (!X.nombre.trim()) X.nombre = nombre; $("cr-plant").open = false; pintar(); return; }
      if (b.id === "cr-deshacer") { if (hist.length) { X = JSON.parse(hist.pop()); pintar(); } return; }
      if (b.id === "cr-vaciar") { if (!X.pasos.length || !confirm("¿Vaciar todos los pasos?")) return; guardaHist(); X.pasos = []; pintar(); return; }
      if (b.id === "cr-cerrar") { cerrar(); return; }
      if (b.id === "cr-guardar-bib") { guardarBib(); return; }
      if (b.id === "cr-enviar") { enviar(); return; }
    });
    dlg.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); $("cr-deshacer").click(); } });
    $("cr-plant").addEventListener("toggle", () => { if ($("cr-plant").open) $("cr-plant-l").innerHTML = PLANT[X.dep].map(([n], i) => `<button type="button" class="cr-mini" data-plant="${i}">${esc(n)}</button>`).join(""); });
    /* gráfico: detalle del paso al pasar por encima */
    $("cr-svg").addEventListener("mousemove", tip);
    $("cr-svg").addEventListener("mouseleave", () => { $("cr-tip").hidden = true; });
    /* arrastrar pasos */
    const L = $("cr-lista");
    L.addEventListener("pointerdown", e => { L.querySelectorAll("[data-ruta]").forEach(x => { x.draggable = false; }); const h = e.target.closest(".cr-asa"); if (h) h.closest("[data-ruta]").draggable = true; });
    L.addEventListener("dragstart", e => { const li = e.target.closest("[data-ruta]"); if (!li || /INPUT|SELECT|BUTTON/.test(e.target.tagName)) return; arr = li.dataset.ruta; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", arr); e.stopPropagation(); li.classList.add("arr"); });
    L.addEventListener("dragover", e => { const li = e.target.closest("[data-ruta]"); if (arr == null || !li) return; e.preventDefault(); L.querySelectorAll(".sobre").forEach(x => x.classList.remove("sobre")); li.classList.add("sobre"); });
    L.addEventListener("drop", e => { const li = e.target.closest("[data-ruta]"); if (!li) return; e.preventDefault(); e.stopPropagation(); soltar(li.dataset.ruta); arr = null; });
    L.addEventListener("dragend", () => { arr = null; L.querySelectorAll(".sobre,.arr").forEach(x => x.classList.remove("sobre", "arr")); });
    /* biblioteca */
    const bl = $("bib");
    if (bl) {
      bl.addEventListener("input", e => { if (e.target.id === "bib-q") { B.q = e.target.value; pintarBib(); } });
      bl.addEventListener("change", e => { if (e.target.id === "bib-dep") { B.dep = e.target.value; pintarBib(); } });
      bl.addEventListener("click", async e => {
        const a = e.target.closest("[data-bib-abrir]"); if (a) { const r = deBib(a.dataset.bibAbrir); if (r) abrir({ datos: r.datos, bibId: r.id, atleta: window.Entrenador && window.Entrenador.sel() }); return; }
        const d = e.target.closest("[data-bib-borrar]");
        if (d) { const r = deBib(d.dataset.bibBorrar); if (!r || !confirm(`¿Borrar «${r.nombre}» de tu biblioteca?`)) return; const { error } = await (await sb()).from("biblioteca").delete().eq("id", r.id); if (!error) cargarBib(); return; }
        if (e.target.closest("#bib-nuevo")) abrir({ atleta: window.Entrenador && window.Entrenador.sel() });
      });
      bl.addEventListener("dragstart", e => { const li = e.target.closest("[data-bib]"); if (!li) return; e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("application/x-endurace-bib", li.dataset.bib); e.dataTransfer.setData("text/plain", "bib:" + li.dataset.bib); });
      cargarBib();
    }
  }

  window.Creador = { abrir, cerrar, asignar, deBib, cargarBib, guardarEnBib: async (datos, carpeta) => { const { error } = await (await sb()).from("biblioteca").insert({ carpeta: carpeta || "General", nombre: (datos.nombre || "Entreno").slice(0, 120), deporte: G_DEP[datos.dep] || "RUNNING", datos }); if (error) throw error; cargarBib(); },
    resumen: d => resumenDe(Object.assign(nuevo(d.dep || "Run"), d)) };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", montar) : montar();
})();
