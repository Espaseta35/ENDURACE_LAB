/* ENDURACE LAB · Motor del rodillo: recorridos inventados con subidas, bajadas y curvas, dibujados en perspectiva.
   - Cada recorrido son tramos [metros, pendiente %]; se suaviza cada 5 m y se le añaden curvas y paisaje.
   - dibujar() pinta cielo, montañas, carretera con relieve, objetos a los lados y un ciclista que pedalea a tu cadencia.
   Lo usa rodillo.js (window.RodilloMotor). */
(() => {
  const SEG = 5, ALTO = 2.5, EXAGERA = 3.2, ANCHO = 3.4, VISTA = 240, PROF = 1 / Math.tan(50 * Math.PI / 180);
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- Paisajes ---------- */
  const TEMAS = {
    costa: { cielo: ["#121d35", "#d9774f"], sol: "#ffcf8a", montes: ["#39405e", "#2b3150", "#1f2540"], suelo: ["#1d3a35", "#1a3530"], borde: ["#ece6da", "#c4432f"], asfalto: ["#2b2c31", "#28292e"], linea: "#f3f1ec", obj: ["palmera", "palmera", "palmera", "roca", "poste", "poste", "faro"], niebla: "#7a4a45" },
    alpes: { cielo: ["#0c1730", "#7397c0"], sol: "#f5f1e6", montes: ["#dfe7f1", "#8ea2bd", "#4a5c77"], suelo: ["#22402b", "#1f3b27"], borde: ["#f3f1ec", "#2f6fd6"], asfalto: ["#2d2e33", "#2a2b30"], linea: "#f3f1ec", obj: ["pino", "pino", "pino", "roca", "poste"], niebla: "#5d7699" },
    campo: { cielo: ["#24193a", "#f0a35e"], sol: "#ffe0a3", montes: ["#6a557a", "#4d3f62", "#382d4e"], suelo: ["#3b4a22", "#36441f"], borde: ["#f3f1ec", "#ff5b1f"], asfalto: ["#2c2d31", "#292a2e"], linea: "#f3f1ec", obj: ["arbol", "arbol", "arbol", "poste", "roca"], niebla: "#a06a55" },
    desierto: { cielo: ["#3a1810", "#f08a3c"], sol: "#ffd27a", montes: ["#a8552f", "#863f22", "#632d18"], suelo: ["#b0643a", "#a85e37"], borde: ["#f3f1ec", "#7a3720"], asfalto: ["#3a3230", "#362f2d"], linea: "#ffd27a", obj: ["cactus", "cactus", "roca", "roca", "poste"], niebla: "#c0703f" },
    noche: { cielo: ["#03040a", "#1c1236"], luna: "#ebe8ff", montes: ["#1a1830", "#131226", "#0d0c1b"], suelo: ["#0f1116", "#0d0f13"], borde: ["#ff5b1f", "#1c1d22"], asfalto: ["#1d1e23", "#1b1c21"], linea: "#ff8a3d", obj: ["farola", "farola", "poste"], niebla: "#1c1236" },
  };

  /* ---------- Recorridos (inventados) ---------- */
  const RUTAS = [
    { id: "costa", nombre: "Costa de los faros", d: "Llano con repechos junto al mar", tema: "costa", subidas: ["Repecho del faro", "Alto de la ermita", "Cuesta del acantilado"], sprint: [12600, "Sprint del paseo"], t: [[2000, 0], [800, 2.5], [600, -2], [3000, .5], [700, 3.5], [700, -3], [3500, 0], [1000, 2], [1200, -1.5], [2500, 0]] },
    { id: "cuervo", nombre: "Puerto del Cuervo", d: "Un puerto largo de verdad", tema: "alpes", subidas: ["Puerto del Cuervo"], sprint: [1200, "Sprint del pueblo"], t: [[2500, .5], [1000, 4], [2000, 6], [2000, 7.5], [1500, 8.5], [1000, 6.5], [500, 2], [3000, -6.5], [1500, 0]] },
    { id: "colinas", nombre: "Las tres colinas", d: "Tres subidas cortas para apretar", tema: "campo", subidas: ["Primera colina", "Colina del molino", "La última colina"], sprint: [5900, "Sprint de la granja"], t: [[2500, 0], [1500, 5], [1200, -4.5], [2000, .5], [2000, 6.5], [1500, -5.5], [1500, .5], [1200, 8], [1500, -6], [2000, 0]] },
    { id: "desierto", nombre: "Desierto rojo", d: "Sube y baja sin parar", tema: "desierto", subidas: ["Duna larga", "Paso del cañón", "Mesa roja", "Alto del coyote", "Loma final"], sprint: [11000, "Sprint del oasis"], t: [[1500, 0], [900, 3], [700, -2.5], [1100, 4], [900, -3.5], [1500, 1.5], [800, 5], [1000, -4], [1200, 2.5], [900, -2], [2000, 0]] },
    { id: "lago", orilla: true, nombre: "Vuelta al lago", d: "Llano y rápido entre árboles", tema: "campo", subidas: ["Repecho del embarcadero", "Cuesta del mirador"], sprint: [9000, "Sprint del puente"], t: [[3000, 0], [600, 2.8], [600, -2], [5000, .3], [500, 3.2], [500, -2.5], [6000, 0], [2000, .5], [2000, 0]] },
    { id: "nieves", nombre: "Alto de las Nieves", d: "Un puerto de 12 km al 7 %", tema: "alpes", subidas: ["Alto de las Nieves"], sprint: [800, "Sprint de la aldea"], t: [[2000, .5], [2000, 6], [3000, 7], [3000, 7.5], [2000, 8], [1000, 6], [4000, -7], [2000, 0]] },
    { id: "sierra", nombre: "Rampas de la sierra", d: "Cuestas cortas y muy duras", tema: "desierto", subidas: ["Rampa del pozo", "Rampa del águila", "Rampa final"], sprint: [6500, "Sprint de la venta"], t: [[2000, 0], [500, 12], [800, -6], [1500, 1], [600, 14], [900, -7], [2000, .5], [700, 13], [1200, -6], [1500, 0]] },
    { id: "crono", nombre: "Contrarreloj del puerto", d: "15 km llanos para ir a tope", tema: "costa", subidas: [], sprint: [14500, "Sprint de meta"], t: [[15000, 0]] },
    { id: "fondo", nombre: "Gran fondo de las dos cimas", d: "42 km con dos puertos", tema: "alpes", subidas: ["Collado del Roble", "Cima del Halcón"], sprint: [20000, "Sprint del valle"], t: [[5000, .5], [4000, 5.5], [2000, 6.5], [5000, -5], [6000, .5], [3000, 6], [3000, 7.5], [5000, -6], [9000, 0]] },
    { id: "muro", nombre: "El muro de medianoche", d: "Llano para calentar y un kilómetro al 11 %", tema: "noche", subidas: ["El muro"], sprint: [3000, "Sprint de las farolas"], t: [[5000, 0], [500, 4], [1000, 11], [400, 3], [2500, -3], [1000, 0]] },
  ];
  /* Circuito llano para los entrenos por vatios (el paisaje cambia cada día) */
  const circuito = () => { const k = Object.keys(TEMAS), tema = k[Math.floor(Date.now() / 864e5) % k.length]; return construir({ id: "circuito-" + tema, nombre: "", tema, t: [[24000, 0]] }, true); };

  function azar(semilla) { let s = 7; for (const c of semilla) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  /* Carretera de verdad: r.xy son sus puntos en metros (este, sur), uno cada r.pasoXY. De ahí salen el mapa y las curvas.
     Las horquillas no caben en 3D (el terreno se pisaría): se suavizan y el rumbo vuelve poco a poco a la dirección general */
  const GIRO = .006;
  function deTrazado(xy, paso, N, total) {
    const M = xy.length - 1, rumbo = [], c = new Float32Array(N), crudo = new Float32Array(N), mapa = [];
    for (let i = 0; i < M; i++) { let u = Math.atan2(xy[i + 1][0] - xy[i][0], xy[i][1] - xy[i + 1][1]); const p = i ? rumbo[i - 1] : u; while (u - p > Math.PI) u -= Math.PI * 2; while (u - p < -Math.PI) u += Math.PI * 2; rumbo.push(u); }
    for (let k = 0; k < N; k++) { const i = Math.floor(k * SEG / paso - .5); crudo[k] = i < 0 || i >= M - 1 ? 0 : lim((rumbo[i + 1] - rumbo[i]) / (paso / SEG) / GIRO, -5, 5); }
    let s = 0, a = 0; for (let k = -7; k < N; k++) { s += (crudo[k + 7] || 0) - (crudo[k - 8] || 0); if (k >= 0) { c[k] = lim(s / 15 - a * 1.4, -5, 5); a += c[k] * GIRO; } }
    for (let d = 0; d <= total + 8 * SEG; d += 8 * SEG) { const f = Math.min(M - 1e-6, d / paso), i = Math.floor(f), q = f - i; mapa.push([xy[i][0] + (xy[i + 1][0] - xy[i][0]) * q, xy[i][1] + (xy[i + 1][1] - xy[i][1]) * q]); }
    return { c, mapa };
  }
  function construir(r, vuelta) {
    const total = r.t.reduce((a, x) => a + x[0], 0), N = Math.ceil((total + (vuelta ? 0 : 3000)) / SEG);
    const bruto = new Float32Array(N), g = new Float32Array(N), y = new Float32Array(N + 1), c = new Float32Array(N), obj = [];
    let pos = 0;
    r.t.forEach(([m, p]) => { const a = Math.round(pos / SEG), b = Math.round((pos + m) / SEG); for (let i = a; i < b && i < N; i++) bruto[i] = p; pos += m; });
    for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = i - 12; j <= i + 12; j++) if (j >= 0 && j < N) { s += bruto[j]; n++; } g[i] = s / n; }
    for (let i = 0; i < N; i++) y[i + 1] = y[i] + g[i] / 100 * SEG;
    const R = azar(r.id), real = r.xy && r.xy.length > 2 ? deTrazado(r.xy, r.pasoXY || 100, N, total) : null; let i = 0;
    if (real) c.set(real.c); else while (i < N) { const len = 40 + Math.floor(R() * 140), cv = R() < .3 ? 0 : (R() - .5) * 5; for (let j = 0; j < len && i < N; j++, i++) c[i] = cv * Math.min(1, j / 25, (len - j) / 25); }
    if (r.orilla) for (let j = 0; j < N; j++) c[j] = c[j] * .3 - 6 / N / GIRO;   /* da la vuelta al lago: el agua siempre a la izquierda */
    if (vuelta) for (let j = 0; j < 40; j++) { c[j] *= j / 40; c[N - 1 - j] *= j / 40; }   /* que el circuito empalme */
    const T = TEMAS[r.tema];
    for (let k = 6; k < N; k += 4 + Math.floor(R() * 9)) obj.push({ i: k, lado: R() < .5 ? -1 : 1, tipo: T.obj[Math.floor(R() * T.obj.length)], d: 1.2 + R() * 3, e: .8 + R() * .5 });
    if (!vuelta) obj.push({ i: Math.round(total / SEG), lado: 0, tipo: "meta" });
    const tramos = [];
    if (r.puerto) {   /* un puerto de verdad: el crono va de abajo a la cima, y solo se anuncia el último kilómetro */
      tramos.push({ tipo: "subida", n: r.nombre, ini: 1, fin: Math.floor(total) - 1, todo: true });
      if (total > 2500) obj.push({ i: Math.round((total - 1000) / SEG), lado: 0, tipo: "arco", texto: "1 KM", color: "#c4432f" });
    } else if (!vuelta) {
      const finR = Math.round(total / SEG); let k = 0;
      while (k < finR) { if (g[k] >= 2.2) { let j = k; while (j < finR && g[j] >= 1.2) j++; const largo = (j - k) * SEG; if (largo >= 300 && y[j] - y[k] >= 10) tramos.push({ tipo: "subida", ini: k * SEG, fin: j * SEG }); k = j; } else k++; }
      tramos.forEach((t, n) => { t.n = (r.subidas || [])[n]; if (!t.n) { t.n = "Subida " + (n + 1); t.sinNombre = true; } });
      if (r.sprint) tramos.push({ tipo: "sprint", n: r.sprint[1], ini: r.sprint[0], fin: r.sprint[0] + 400 });
      tramos.sort((a, b) => a.ini - b.ini);
      tramos.forEach(t => { const color = t.tipo === "sprint" ? "#3fb27f" : "#c4432f"; obj.push({ i: Math.round(t.ini / SEG), lado: 0, tipo: "arco", texto: t.tipo === "sprint" ? "SPRINT" : "SUBIDA", color }, { i: Math.round(t.fin / SEG), lado: 0, tipo: "arco", texto: "FIN", color }); });
    }
    obj.sort((a, b) => a.i - b.i);
    const porSeg = new Map(); obj.forEach(o => { if (!porSeg.has(o.i)) porSeg.set(o.i, []); porSeg.get(o.i).push(o); });
    let sube = 0, max = 0; for (let k = 0; k < Math.round(total / SEG); k++) { if (g[k] > 0) sube += g[k] / 100 * SEG; max = Math.max(max, g[k]); }
    const montes = [0, 1, 2].map(() => Array.from({ length: 24 }, () => R()));
    let ang = 0, mx = 0, my = 0, mapa = [[0, 0]], lazo = null;
    if (vuelta) {   /* circuito cerrado: una vuelta que acaba donde empieza, sin saltos al dar la vuelta */
      const f1 = R() * 6, f2 = R() * 6, f3 = R() * 6, rr = t => 1 + .22 * Math.sin(2 * t + f1) + .1 * Math.sin(3 * t + f2) + .05 * Math.sin(5 * t + f3);
      const M = 4000, px0 = [], pz0 = [], acum = [0];
      for (let k = 0; k <= M; k++) { const t = k / M * Math.PI * 2, r0 = rr(t); px0.push(Math.cos(t) * r0); pz0.push(-Math.sin(t) * r0); if (k) acum.push(acum[k - 1] + Math.hypot(px0[k] - px0[k - 1], pz0[k] - pz0[k - 1])); }
      const esc = N * SEG / acum[M], xs = new Float32Array(N + 1), zs = new Float32Array(N + 1), as = new Float32Array(N + 1); let j = 0;
      for (let k = 0; k <= N; k++) { const d = (k % N) / N * acum[M]; while (j < M && acum[j + 1] < d) j++; const t = (d - acum[j]) / Math.max(1e-9, acum[j + 1] - acum[j]); xs[k] = (px0[j] + (px0[j + 1] - px0[j]) * t) * esc; zs[k] = (pz0[j] + (pz0[j + 1] - pz0[j]) * t) * esc; if (k === N) { xs[k] = xs[0]; zs[k] = zs[0]; } }
      let prev = 0; for (let k = 0; k <= N; k++) { const a = Math.atan2(xs[(k + 1) % N] - xs[k % N], -(zs[(k + 1) % N] - zs[k % N])); let u = a; while (u - prev > Math.PI) u -= Math.PI * 2; while (u - prev < -Math.PI) u += Math.PI * 2; as[k] = k ? u : a; prev = as[k]; }
      for (let k = 0; k < N; k++) c[k] = (as[k + 1] - as[k]) / .004;
      lazo = { xs, zs, as }; mapa = []; for (let k = 0; k <= N; k += 8) mapa.push([xs[k], zs[k]]);
    } else if (real) mapa = real.mapa;
    else for (let k = 0; k < N; k++) { ang += c[k] * .004; mx += Math.sin(ang) * SEG; my -= Math.cos(ang) * SEG; if (k % 8 === 7) mapa.push([mx, my]); }
    return { ...r, total, N, g, y, c, obj, porSeg, mapa, lazo, tramos, vuelta: !!vuelta, sube: r.P ? r.P.sube : Math.round(sube), max: Math.round(max * 10) / 10, montes };
  }
  const segDe = (R, d) => R.vuelta ? ((Math.floor(d / SEG) % R.N) + R.N) % R.N : lim(Math.floor(d / SEG), 0, R.N - 1);
  const pendienteEn = (R, d) => R.g[segDe(R, d)];
  const alturaEn = (R, d) => { if (R.vuelta) return 0; const i = segDe(R, d), f = lim(d / SEG - i, 0, 1); return R.y[i] + (R.y[i + 1] - R.y[i]) * f; };
  /* La próxima subida (o la que estás haciendo): dónde empieza, cuánto mide y su pendiente media */
  function subidaCerca(R, d) {
    if (R.vuelta) return null;
    const fin = Math.round(R.total / SEG); let i = segDe(R, d);
    const enSubida = R.g[i] >= 2.5;
    if (!enSubida) { let k = i; while (k < fin && k < i + 600 && R.g[k] < 2.5) k++; if (k >= fin || R.g[k] < 2.5) return null; i = k; }
    else while (i > 0 && R.g[i - 1] >= 2.5) i--;
    let j = i; while (j < fin && R.g[j] >= 1.5) j++;
    const ini = i * SEG, largo = (j - i) * SEG; if (largo < 300) return null;
    const desn = R.y[j] - R.y[i];
    return { enSubida, falta: Math.max(0, ini - d), queda: Math.max(0, ini + largo - d), largo, media: desn / largo * 100 };
  }
  /* El color de cada pendiente (el mismo en la lista, en la vista previa, rodando y en las fichas de los puertos) */
  const PEND = [[-2, "#4f6274"], [3, "#5e86a3"], [6, "#c79a5b"], [9, "#ff8a3d"], [12, "#f2490f"], [99, "#c2185b"]];
  const colorPend = g => PEND.find(p => g < p[0])[1];
  /* Altimetría de un recorrido de verdad: una columna por tramo (1 km, o más si es largo) con su color y, si cabe, su pendiente */
  function altimetria(R, w = 400, h = 120, num = true) {
    const fin = Math.round(R.total / SEG), km = R.total / 1000, paso = km <= 26 ? 1 : km <= 60 ? 2 : 5, y = d => R.y[Math.min(fin, Math.round(d * 1000 / SEG))];
    let mn = Infinity, mx = -Infinity; for (let k = 0; k <= fin; k += 4) { mn = Math.min(mn, R.y[k]); mx = Math.max(mx, R.y[k]); }
    const base = num ? 18 : 3, X = d => d / km * w, Y = v => h - base - (v - mn) / Math.max(mx - mn, 90) * (h - base - 8); let s = "", linea = "";
    for (let a = 0; a < km - .05; a += paso) {
      const b = Math.min(km, a + paso < km - .15 ? a + paso : km), g = (y(b) - y(a)) / (b - a) / 10, pts = [], n = Math.max(3, Math.round((b - a) * 10));
      for (let k = 0; k <= n; k++) pts.push(`${X(a + (b - a) * k / n).toFixed(1)},${Y(y(a + (b - a) * k / n)).toFixed(1)}`);
      s += `<polygon points="${X(a).toFixed(1)},${h} ${pts.join(" ")} ${(X(b) - .8).toFixed(1)},${h}" fill="${colorPend(g)}"/>`; linea += (linea ? " " : "") + pts.join(" ");
      if (num && X(b) - X(a) > 14) s += `<text x="${((X(a) + X(b)) / 2).toFixed(1)}" y="${h - 5}" text-anchor="middle">${Math.abs(g) >= 9.95 || Math.abs(g) < .05 ? Math.round(g) : g.toFixed(1).replace(".", ",")}</text>`;
      if (b === km) break;
    }
    return `<svg viewBox="0 0 ${w} ${h}" ${num ? "" : 'preserveAspectRatio="none" '}class="alti" aria-hidden="true">${s}<polyline points="${linea}" fill="none" stroke="#f3f1ec" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
  }
  /* Perfil en SVG (lista y vista previa) */
  function perfilSvg(R, w = 160, h = 40) {
    const n = 80, fin = Math.round(R.total / SEG), ys = Array.from({ length: n + 1 }, (_, k) => R.y[Math.round(k / n * fin)]);
    const mn = Math.min(...ys), mx = Math.max(...ys, mn + 120), Y = v => h - 2 - (v - mn) / (mx - mn) * (h - 6);
    const pts = ys.map((v, k) => `${(k / n * w).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${pts} ${w},${h}" fill="rgba(255,91,31,.22)"/><polyline points="${pts}" fill="none" stroke="#ff5b1f" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
  }

  /* ---------- Dibujo ---------- */
  function forma(x, tipo, X, Y, s, T, lado, o) {   /* s = píxeles por metro en esa distancia */
    if (s * 6 < 1.2) return;
    x.save(); x.translate(X, Y);
    switch (tipo) {
      case "pino": { const h = 9 * s; x.fillStyle = "#3a2a1f"; x.fillRect(-.25 * s, -1.6 * s, .5 * s, 1.6 * s); x.fillStyle = "#16331f"; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(-2.4 * s + k * .55 * s, -1.2 * s - k * 2.2 * s); x.lineTo(2.4 * s - k * .55 * s, -1.2 * s - k * 2.2 * s); x.lineTo(0, -h + (2 - k) * .4 * s); x.closePath(); x.fill(); } break; }
      case "arbol": { x.fillStyle = "#3a2a1f"; x.fillRect(-.3 * s, -2.5 * s, .6 * s, 2.5 * s); x.fillStyle = "#2f4a1e"; x.beginPath(); x.arc(0, -4.4 * s, 2.6 * s, 0, 7); x.fill(); x.fillStyle = "#3b5a24"; x.beginPath(); x.arc(-.8 * s, -5 * s, 1.5 * s, 0, 7); x.fill(); break; }
      case "palmera": { x.strokeStyle = "#5a4430"; x.lineWidth = Math.max(1, .45 * s); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(lado * 1.2 * s, -4 * s, lado * .6 * s, -8 * s); x.stroke(); x.strokeStyle = "#245a3e"; x.lineWidth = Math.max(1, .35 * s); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; x.beginPath(); x.moveTo(lado * .6 * s, -8 * s); x.quadraticCurveTo(lado * .6 * s + Math.cos(a) * 2 * s, -8.8 * s, lado * .6 * s + Math.cos(a) * 3.2 * s, -7.4 * s + Math.abs(Math.sin(a)) * s); x.stroke(); } break; }
      case "faro": { x.fillStyle = "#ece6da"; x.beginPath(); x.moveTo(-1.1 * s, 0); x.lineTo(1.1 * s, 0); x.lineTo(.7 * s, -12 * s); x.lineTo(-.7 * s, -12 * s); x.closePath(); x.fill(); x.fillStyle = "#c4432f"; for (let k = 1; k < 4; k++) x.fillRect(-1 * s + k * .1 * s, -k * 3 * s, 2 * s - k * .2 * s, 1.2 * s); x.fillStyle = "#ffd98a"; x.fillRect(-.6 * s, -13.4 * s, 1.2 * s, 1.4 * s); break; }
      case "roca": { x.fillStyle = "#4a4744"; x.beginPath(); x.moveTo(-1.4 * s, 0); x.lineTo(-1 * s, -1 * s); x.lineTo(.2 * s, -1.5 * s); x.lineTo(1.3 * s, -.6 * s); x.lineTo(1.5 * s, 0); x.closePath(); x.fill(); break; }
      case "cactus": { x.fillStyle = "#3e6b3a"; x.fillRect(-.35 * s, -4.5 * s, .7 * s, 4.5 * s); x.fillRect(-1.4 * s, -3 * s, .5 * s, 1.6 * s); x.fillRect(-1.4 * s, -1.9 * s, 1.2 * s, .45 * s); x.fillRect(.9 * s, -3.6 * s, .5 * s, 1.6 * s); x.fillRect(.2 * s, -2.5 * s, 1.2 * s, .45 * s); break; }
      case "farola": { x.fillStyle = "#3a3b42"; x.fillRect(-.12 * s, -6 * s, .24 * s, 6 * s); x.fillRect(-lado * 1.4 * s, -6 * s, lado * 1.4 * s, .2 * s); const gx = -lado * 1.3 * s, g = x.createRadialGradient(gx, -5.8 * s, 0, gx, -5.8 * s, 3 * s); g.addColorStop(0, "rgba(255,170,90,.9)"); g.addColorStop(1, "rgba(255,120,40,0)"); x.fillStyle = g; x.beginPath(); x.arc(gx, -5.8 * s, 3 * s, 0, 7); x.fill(); break; }
      case "poste": { x.fillStyle = "#e9e5dc"; x.fillRect(-.1 * s, -1 * s, .2 * s, 1 * s); x.fillStyle = "#ff5b1f"; x.fillRect(-.1 * s, -.95 * s, .2 * s, .18 * s); break; }
      case "arco": { const w = (ANCHO + .6) * s; x.fillStyle = "#e9e5dc"; x.fillRect(-w, -4.6 * s, .2 * s, 4.6 * s); x.fillRect(w - .2 * s, -4.6 * s, .2 * s, 4.6 * s); x.fillStyle = o.color; x.fillRect(-w, -5.1 * s, 2 * w, 1.1 * s); if (s > 4) { x.fillStyle = "#fff"; x.font = `800 ${Math.round(.75 * s)}px Archivo,Impact,sans-serif`; x.textAlign = "center"; x.fillText(o.texto, 0, -4.25 * s); } break; }
      case "meta": { const w = (ANCHO + .6) * s; x.fillStyle = "#e9e5dc"; x.fillRect(-w, -5 * s, .25 * s, 5 * s); x.fillRect(w - .25 * s, -5 * s, .25 * s, 5 * s); x.fillStyle = "#ff5b1f"; x.fillRect(-w, -5.6 * s, 2 * w, 1.3 * s); if (s > 4) { x.fillStyle = "#0b0b0b"; x.font = `800 ${Math.round(.9 * s)}px Archivo,Impact,sans-serif`; x.textAlign = "center"; x.fillText("META", 0, -4.6 * s); } break; }
    }
    x.restore();
  }
  function ciclista(x, W, H, fase, inclina, yo) { const s = H / 300; figura(x, W / 2, H - 6 * s, s, fase, inclina * .04, { maillot: (yo && yo.maillot) || "#ff5b1f", casco: yo && yo.casco, diseno: "lateral", acento: "#0b0b0d", bici: "#1c1d22", esfuerzo: yo && yo.esfuerzo }); }
  /* Color más claro u oscuro (para luces y sombras) */
  const tono = (hex, k) => { const n = parseInt(String(hex).slice(1), 16); if (isNaN(n)) return hex; const f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  /* Un ciclista con su bici, visto desde atrás. s = píxeles por unidad (≈ 1 cm); o = colores y estilo */
  function figura(x, cx, by, s, fase, giro, o) {
    o = o || {};
    const mai = o.maillot || "#ff5b1f", cas = o.casco || "#f3f1ec", piel = o.piel || "#d9a882", cul = o.culote || "#141518", bici = o.bici || "#26272c", cal = o.calcetin || "#f3f1ec";
    const zap = o.zapatilla || "#f3f1ec", acento = o.acento || tono(mai, -.45), balanceo = Math.sin(fase) * 1.4 * (o.esfuerzo || 1);
    x.save(); x.globalAlpha = o.alfa == null ? 1 : o.alfa; x.translate(cx, by); x.rotate(giro); x.scale(s, s); x.lineCap = "round"; x.lineJoin = "round";
    /* sombra en el asfalto */
    const sg = x.createRadialGradient(0, 0, 2, 0, 0, 30); sg.addColorStop(0, "rgba(0,0,0,.5)"); sg.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = sg; x.save(); x.scale(1.5, .28); x.beginPath(); x.arc(0, 0, 30, 0, 7); x.fill(); x.restore();
    /* rueda trasera de canto: cubierta, llanta y buje con cassette */
    x.fillStyle = "#0c0d10"; x.beginPath(); x.roundRect ? x.roundRect(-3.2, -70, 6.4, 70, 3.2) : x.rect(-3.2, -70, 6.4, 70); x.fill();
    x.fillStyle = "rgba(255,255,255,.08)"; x.fillRect(-1.6, -66, 1, 62);
    x.fillStyle = "#3a3c42"; x.fillRect(-1.2, -70, 2.4, 3); x.fillRect(-1.2, -3, 2.4, 3);
    x.fillStyle = "#8b8f97"; x.beginPath(); x.ellipse(2.4, -35, 3.6, 5.5, 0, 0, 7); x.fill();
    x.strokeStyle = "#5b5f66"; x.lineWidth = .7; for (let k = -4; k <= 4; k += 2) { x.beginPath(); x.moveTo(.2, -35 + k); x.lineTo(5.6, -35 + k); x.stroke(); }
    /* vainas, tirantes, tija y sillín */
    x.strokeStyle = bici; x.lineWidth = 2.6;
    x.beginPath(); x.moveTo(-5, -35); x.lineTo(-1.8, -84); x.moveTo(5, -35); x.lineTo(1.8, -84); x.stroke();
    x.lineWidth = 2; x.beginPath(); x.moveTo(-5, -35); x.lineTo(-3, -30); x.moveTo(5, -35); x.lineTo(3, -30); x.stroke();
    x.strokeStyle = "#2b2d32"; x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, -84); x.lineTo(0, -92); x.stroke();
    /* piernas: la que baja empuja, la que sube recoge (de atrás se ve subir y bajar el pie) */
    const pierna = (lado, a) => {
      const hx = lado * 7.5 + balanceo * .4, hy = -95, px = lado * 11.5, py = -31 + Math.sin(a) * 16, pz = Math.cos(a);
      const d = Math.hypot(px - hx, py - hy), L = 44, dobla = Math.sqrt(Math.max(0, L * L - (d / 2) ** 2));
      const kx = (hx + px) / 2 + lado * Math.min(9, dobla * .22), ky = (hy + py) / 2 - dobla * .35;
      const lejos = pz > 0;   /* el pie que va delante queda un poco tapado */
      x.strokeStyle = cul; x.lineWidth = 12.5; x.beginPath(); x.moveTo(hx, hy); x.lineTo(kx, ky); x.stroke();
      x.strokeStyle = tono(cul, .12); x.lineWidth = 3; x.beginPath(); x.moveTo(hx + lado * 3, hy + 2); x.lineTo(kx + lado * 2, ky - 2); x.stroke();
      x.strokeStyle = tono(piel, lejos ? -.12 : 0); x.lineWidth = 8.5; x.beginPath(); x.moveTo(kx, ky + 3); x.lineTo(px, py - 8); x.stroke();
      x.strokeStyle = tono(piel, .18); x.lineWidth = 2; x.beginPath(); x.moveTo(kx + lado * 1.5, ky + 5); x.lineTo(px + lado * 1.4, py - 14); x.stroke();
      x.strokeStyle = cal; x.lineWidth = 7.5; x.beginPath(); x.moveTo(px, py - 11); x.lineTo(px, py - 4); x.stroke();
      x.fillStyle = zap; x.beginPath(); x.ellipse(px, py - 1, 5, 4, 0, 0, 7); x.fill();
      x.fillStyle = "#1a1b1f"; x.fillRect(px - 5, py + 1.5, 10, 1.6);
    };
    const a1 = fase, a2 = fase + Math.PI;
    (Math.cos(a1) > 0 ? [[-1, a1], [1, a2]] : [[1, a2], [-1, a1]]).forEach(([l, a]) => pierna(l, a));
    /* sillín y culote */
    x.fillStyle = "#121316"; x.beginPath(); x.ellipse(0, -93, 7, 2.6, 0, 0, 7); x.fill();
    x.save(); x.translate(balanceo * .5, 0);
    const cg = x.createLinearGradient(-16, 0, 16, 0); cg.addColorStop(0, tono(cul, .1)); cg.addColorStop(.5, cul); cg.addColorStop(1, tono(cul, -.3));
    x.fillStyle = cg; x.beginPath(); x.ellipse(0, -101, 16, 11.5, 0, 0, 7); x.fill();
    /* espalda: el maillot visto desde atrás, inclinado hacia el manillar */
    x.translate(balanceo * .5, 0);
    const torso = () => { x.beginPath(); x.moveTo(-15, -104); x.bezierCurveTo(-17, -114, -19, -124, -17, -131); x.quadraticCurveTo(0, -138, 17, -131); x.bezierCurveTo(19, -124, 17, -114, 15, -104); x.closePath(); };
    const mg = x.createLinearGradient(-18, -136, 18, -104); mg.addColorStop(0, tono(mai, .22)); mg.addColorStop(.55, mai); mg.addColorStop(1, tono(mai, -.28));
    x.fillStyle = mg; torso(); x.fill();
    x.save(); torso(); x.clip();
    if (o.diseno === "franja") { x.fillStyle = acento; x.fillRect(-20, -124, 40, 6); }
    else if (o.diseno === "lateral") { x.fillStyle = acento; x.beginPath(); x.moveTo(-20, -104); x.lineTo(-11, -104); x.lineTo(-14, -134); x.lineTo(-20, -134); x.fill(); x.beginPath(); x.moveTo(20, -104); x.lineTo(11, -104); x.lineTo(14, -134); x.lineTo(20, -134); x.fill(); }
    else if (o.diseno === "cuello") { x.fillStyle = acento; x.fillRect(-20, -137, 40, 7); }
    else if (o.diseno === "rayas") { x.fillStyle = acento; for (let k = 0; k < 3; k++) x.fillRect(-20, -129 + k * 7, 40, 2.4); }
    x.strokeStyle = "rgba(0,0,0,.28)"; x.lineWidth = .9; x.beginPath(); x.moveTo(-14, -110); x.lineTo(14, -110); x.moveTo(-5, -110); x.lineTo(-5, -104); x.moveTo(5, -110); x.lineTo(5, -104); x.stroke();   /* bolsillos */
    x.fillStyle = "rgba(255,255,255,.1)"; x.beginPath(); x.ellipse(-6, -127, 7, 4, -.3, 0, 7); x.fill();
    x.restore();
    /* brazos hacia el manillar y las manetas */
    x.fillStyle = "#1a1b1f"; x.fillRect(-23, -106, 4, 7); x.fillRect(19, -106, 4, 7);
    [-1, 1].forEach(l => { x.strokeStyle = mai; x.lineWidth = 7; x.beginPath(); x.moveTo(l * 16, -130); x.lineTo(l * 19.5, -122); x.stroke();
      x.strokeStyle = piel; x.lineWidth = 5.4; x.beginPath(); x.moveTo(l * 19.5, -121); x.lineTo(l * 21, -107); x.stroke(); });
    /* cuello y casco con aberturas */
    x.fillStyle = tono(piel, -.1); x.fillRect(-3.5, -138, 7, 5);
    const hg = x.createRadialGradient(-3, -146, 1, 0, -142, 13); hg.addColorStop(0, tono(cas, .35)); hg.addColorStop(1, tono(cas, -.25));
    x.fillStyle = hg; x.beginPath(); x.ellipse(0, -142, 10.5, 8.2, 0, Math.PI * 1.02, Math.PI * 1.98); x.lineTo(9.8, -139); x.quadraticCurveTo(0, -135.5, -9.8, -139); x.closePath(); x.fill();
    x.strokeStyle = "rgba(0,0,0,.45)"; x.lineWidth = 1.2; for (const k of [-5, 0, 5]) { x.beginPath(); x.moveTo(k * .9, -148.5); x.lineTo(k * 1.2, -142); x.stroke(); }
    x.fillStyle = "#16171a"; x.fillRect(-6, -139.5, 12, 1.6);
    x.restore(); x.restore();
  }
  /* ---------- Ciclista y bici en 3D (metros), proyectados con la cámara: se ven las dos ruedas, el cuadro y los pedales ---------- */
  function bici3d(x, proy, X0, G0, Z0, sube, ppm, fase, o) {
    const mai = o.maillot || "#ff5b1f", cas = o.casco || "#f3f1ec", piel = o.piel || "#d9a882", cul = o.culote || "#141518", cuadro = o.bici || "#26272c";
    const cal = o.calcetin || "#f3f1ec", zap = o.zapatilla || "#f3f1ec", acento = o.acento || tono(mai, -.45), inc = sube;   /* el cuadro se inclina con la pendiente */
    const P = (lx, ly, lz) => proy(X0 + lx, G0 + ly + inc * lz, Z0 + lz);
    const lw = m => Math.max(1, m * ppm);
    x.save(); x.globalAlpha = o.alfa == null ? 1 : o.alfa; x.lineCap = "round"; x.lineJoin = "round";
    const linea = (pts, c, w) => { x.strokeStyle = c; x.lineWidth = lw(w); x.beginPath(); pts.forEach((p, k) => { const q = P(...p); k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.stroke(); };
    /* sombra */
    const sh = [[-.28, 0, -.25], [.28, 0, -.25], [.28, 0, 1.25], [-.28, 0, 1.25]].map(p => P(p[0], .001, p[2]));
    x.fillStyle = "rgba(0,0,0,.32)"; x.beginPath(); sh.forEach((q, k) => k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill();
    const rueda = (zc, delante) => {   /* rueda en el plano y-z */
      const pts = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2; pts.push([0, .34 + .34 * Math.sin(a), zc + .34 * Math.cos(a)]); }
      linea(pts, "#0d0e11", .055); linea(pts.map(p => [p[0], .34 + (p[1] - .34) * .84, zc + (p[2] - zc) * .84]), delante ? "#5a5d64" : "#6b6e76", .022);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; linea([[0, .34, zc], [0, .34 + .27 * Math.sin(a), zc + .27 * Math.cos(a)]], "rgba(160,165,175,.35)", .006); }   /* radios */
      const c = P(0, .34, zc); x.fillStyle = "#8b8f97"; x.beginPath(); x.arc(c[0], c[1], lw(.03), 0, 7); x.fill();
    };
    const BB = [0, .29, .41], SC = [0, .78, .29], HT = [0, .84, .9], HB = [0, .66, .95], RA = [0, .34, 0], FA = [0, .34, 1.0];
    rueda(1.0, true);
    linea([HB, FA], cuadro, .035); linea([HT, HB], cuadro, .045);
    linea([[-.21, .93, .97], [-.21, .97, .9], [0, .97, .9], [.21, .97, .9], [.21, .93, .97]], "#1a1b1f", .03);   /* manillar */
    linea([BB, HB], cuadro, .05); linea([SC, HT], cuadro, .04);
    /* piernas y bielas: primero la que queda más lejos de la cámara */
    const pedal = (lado, a) => [lado * .1, BB[1] - .17 * Math.cos(a), BB[2] + .17 * Math.sin(a)];
    const pierna = (lado, a) => {
      const H = [lado * .085, .97, .27], F = pedal(lado, a), dy = F[1] - H[1], dz = F[2] - H[2], d = Math.hypot(dy, dz), L = .46, h = Math.sqrt(Math.max(0, L * L - (d / 2) ** 2));
      const my = (H[1] + F[1]) / 2, mz = (H[2] + F[2]) / 2, py = dz / d, pz = -dy / d, K = [lado * .11, my + py * h * (pz < 0 ? -1 : 1), mz + Math.abs(pz) * h];
      linea([BB, F], "#2b2d32", .025);
      linea([H, K], cul, .15); linea([K, [F[0], F[1] + .1, F[2] - .02]], piel, .1);
      linea([[F[0], F[1] + .12, F[2] - .02], [F[0], F[1] + .05, F[2]]], cal, .09);
      linea([[F[0], F[1] + .02, F[2] - .07], [F[0], F[1], F[2] + .1]], zap, .07);
    };
    const lados = [[-1, fase], [1, fase + Math.PI]].sort((p, q) => Math.abs(X0 + q[0] * .1) - Math.abs(X0 + p[0] * .1));
    pierna(...lados[0]);
    rueda(0, false);
    linea([RA, BB], cuadro, .03); linea([RA, SC], cuadro, .03); linea([BB, SC], cuadro, .045); linea([SC, [0, .92, .27]], "#2b2d32", .03);
    linea([[0, .93, .2], [0, .93, .36]], "#121316", .07);   /* sillín */
    pierna(...lados[1]);
    /* cuerpo: culote, espalda inclinada hacia el manillar, brazos y casco */
    const hL = P(-.15, 1.0, .25), hR = P(.15, 1.0, .25), sR = P(.2, 1.36, .66), sL = P(-.2, 1.36, .66), nk = P(0, 1.39, .7);
    const quad = (pts, f) => { x.fillStyle = f; x.beginPath(); pts.forEach((q, k) => k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); };
    quad([P(-.15, .9, .22), P(.15, .9, .22), hR, hL], cul);
    const gq = x.createLinearGradient(hL[0], hL[1], sR[0], sR[1]); gq.addColorStop(0, tono(mai, -.25)); gq.addColorStop(.6, mai); gq.addColorStop(1, tono(mai, .2));
    x.fillStyle = gq; x.beginPath(); x.moveTo(hL[0], hL[1]); x.lineTo(hR[0], hR[1]); x.quadraticCurveTo((hR[0] + sR[0]) / 2 + lw(.05), (hR[1] + sR[1]) / 2, sR[0], sR[1]); x.quadraticCurveTo(nk[0], nk[1] - lw(.04), sL[0], sL[1]); x.quadraticCurveTo((hL[0] + sL[0]) / 2 - lw(.05), (hL[1] + sL[1]) / 2, hL[0], hL[1]); x.fill();
    if (o.diseno && o.diseno !== "liso") { const m1 = P(-.18, 1.2, .48), m2 = P(.18, 1.2, .48), m3 = P(.19, 1.26, .55), m4 = P(-.19, 1.26, .55); quad(o.diseno === "lateral" ? [hL, P(-.07, 1.0, .25), P(-.09, 1.36, .66), sL] : [m1, m2, m3, m4], acento);
      if (o.diseno === "lateral") quad([hR, P(.07, 1.0, .25), P(.09, 1.36, .66), sR], acento); }
    [-1, 1].forEach(l => { linea([[l * .2, 1.34, .65], [l * .23, 1.14, .79]], mai, .085); linea([[l * .23, 1.12, .8], [l * .21, .96, .97]], piel, .065); });
    const hc = P(0, 1.47, .8), hr = lw(.135), hg = x.createRadialGradient(hc[0] - hr * .3, hc[1] - hr * .4, hr * .1, hc[0], hc[1], hr * 1.2); hg.addColorStop(0, tono(cas, .35)); hg.addColorStop(1, tono(cas, -.3));
    x.fillStyle = hg; x.beginPath(); x.ellipse(hc[0], hc[1], hr, hr * .78, 0, 0, 7); x.fill();
    if (hr > 5) { x.strokeStyle = "rgba(0,0,0,.4)"; x.lineWidth = Math.max(1, hr * .1); for (const k of [-.45, 0, .45]) { x.beginPath(); x.moveTo(hc[0] + k * hr, hc[1] - hr * .6); x.lineTo(hc[0] + k * hr * 1.1, hc[1] + hr * .1); x.stroke(); } }
    x.restore();
  }
  /* El coche escoba visto desde atrás (cuando te ha pasado), con la misma perspectiva que los ciclistas */
  function furgoneta(x, proy, X0, G0, Z0, ppm, alfa) {
    const [cx, by] = proy(X0, G0, Z0), luz = Math.floor(performance.now() / 260) % 2 === 0; x.save(); x.globalAlpha = alfa; x.translate(cx, by); x.scale(ppm, ppm);
    x.fillStyle = "rgba(0,0,0,.35)"; x.beginPath(); x.ellipse(0, 0, 1.3, .14, 0, 0, 7); x.fill();
    x.fillStyle = "#0d0e11"; x.fillRect(-.95, -.4, .3, .4); x.fillRect(.65, -.4, .3, .4);
    x.fillStyle = "#f3f1ec"; x.beginPath(); x.roundRect ? x.roundRect(-1, -2.3, 2, 2.05, .16) : x.rect(-1, -2.3, 2, 2.05); x.fill();
    x.fillStyle = "#16202b"; x.fillRect(-.8, -2.08, .74, .6); x.fillRect(.06, -2.08, .74, .6);
    x.fillStyle = "#ff5b1f"; x.fillRect(-1, -1.36, 2, .42); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(-.015, -2.2, .03, 1.85);
    x.fillStyle = "#e0342a"; x.fillRect(-.98, -.86, .16, .36); x.fillRect(.82, -.86, .16, .36);
    x.strokeStyle = "#b98a4a"; x.lineWidth = .07; x.beginPath(); x.moveTo(-.7, -2.3); x.lineTo(-.95, -3); x.moveTo(.7, -2.3); x.lineTo(.95, -3); x.stroke();
    x.fillStyle = "#d8b070"; [-1, 1].forEach(l => { x.beginPath(); x.moveTo(l * .88, -2.92); x.lineTo(l * 1.06, -2.98); x.lineTo(l * 1.28, -3.48); x.lineTo(l * .84, -3.36); x.closePath(); x.fill(); });
    x.fillStyle = luz ? "#ffb400" : "#7a5a12"; x.fillRect(-.46, -2.46, .4, .16); x.fillStyle = luz ? "#7a5a12" : "#ffb400"; x.fillRect(.06, -2.46, .4, .16);
    x.restore();
  }
  /* e: { pos (m), cad (rpm), mov (bool), dt (s) } */
  let fase = 0, cielo = 0;
  function dibujar(x, W, H, R, e) {
    const ladoYo = e.ladoYo == null ? -.95 : e.ladoYo, camX = ladoYo + .8;   /* la cámara va detrás de ti y un poco a tu derecha */
    const T = TEMAS[R.tema], hz = H * .44, base = Math.floor(e.pos / SEG), frac = e.pos / SEG - base, camY = alturaEn(R, e.pos) * EXAGERA + ALTO;
    const ix = n => R.vuelta ? (base + n) % R.N : Math.min(R.N - 1, base + n);
    if (e.mov) cielo += R.c[ix(0)] * e.dt * (e.v || 0) * .02;
    fase += e.mov ? (e.cad || 0) / 60 * Math.PI * 2 * e.dt : 0;
    /* cielo, sol o luna, montañas */
    const g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, T.cielo[0]); g.addColorStop(1, T.cielo[1]); x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
    if (T.sol || T.luna) {   /* sol o luna con su halo */
      const sx = (((W * .72 - cielo * 2) % W) + W) % W, sy = hz * .55, r = H * .055, c = T.sol || T.luna;
      const hg = x.createRadialGradient(sx, sy, r * .6, sx, sy, r * 6); hg.addColorStop(0, tono(c, 0).replace("rgb", "rgba").replace(")", ",.35)")); hg.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = hg; x.fillRect(sx - r * 6, sy - r * 6, r * 12, r * 12);
      x.fillStyle = c; x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill();
    }
    /* nubes suaves que se mueven despacio */
    if (R.tema !== "noche") { x.fillStyle = "rgba(255,255,255,.07)"; const t = performance.now() / 1000;
      for (let k = 0; k < 7; k++) { const v = R.montes[0][k * 3 % 24], cxn = ((k * W / 6 + t * (4 + v * 6) - cielo * 4) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * .15, cyn = hz * (.12 + v * .5), w = W * (.08 + v * .1);
        for (let j = 0; j < 4; j++) { x.beginPath(); x.ellipse(cxn + (j - 1.5) * w * .45, cyn + Math.sin(j * 2.1 + k) * w * .06, w * (.35 + (j % 2) * .15), w * .12, 0, 0, 7); x.fill(); } } }
    if (T.luna) { x.fillStyle = "rgba(255,255,255,.55)"; for (let k = 0; k < 40; k++) { const a = Math.sin(k * 99.7) * 43758.5, b = Math.sin(k * 51.3) * 23421.1; x.fillRect(((a - Math.floor(a)) * W + cielo * 3) % W, (b - Math.floor(b)) * hz * .8, 1.2, 1.2); } }
    R.montes.forEach((pts, k) => {
      const tramo = W / [9, 7, 5][k], f = [6, 12, 22][k], av = cielo * f, sx = -(((av % tramo) + tramo) % tramo), i0 = Math.floor(av / tramo), amp = [.3, .19, .1][k] * H;
      const mg = x.createLinearGradient(0, hz - amp, 0, hz); mg.addColorStop(0, T.montes[k]); mg.addColorStop(1, tono(T.montes[k], k === 0 ? .18 : -.18));
      x.fillStyle = mg; x.beginPath(); x.moveTo(0, hz + 2);
      for (let i = 0; i <= [9, 7, 5][k] + 1; i++) { const j = i + i0, v = pts[((j % 24) + 24) % 24], pico = k < 2 ? (j % 2 ? .25 + v * .3 : .55 + v * .45) : .3 + v * .7; x.lineTo(sx + i * tramo, hz - pico * amp - [.02, .01, 0][k] * H); }
      x.lineTo(W, hz + 2); x.closePath(); x.fill();
    });
    x.fillStyle = T.suelo[0]; x.fillRect(0, hz, W, H - hz);
    /* carretera: de cerca a lejos se proyecta, y se pinta de lejos a cerca */
    const P = []; let dx = -R.c[ix(0)] * frac * .015, xa = 0;
    for (let n = 0; n < VISTA; n++) {
      const i = ix(n), z1 = (n - frac) * SEG, z2 = z1 + SEG, iy = R.vuelta ? 0 : base + n;
      const y1 = (R.vuelta ? 0 : R.y[Math.min(R.N, iy)]) * EXAGERA, y2 = (R.vuelta ? 0 : R.y[Math.min(R.N, iy + 1)]) * EXAGERA;
      const pr = (wx, wy, wz) => { const s = PROF / Math.max(.3, wz); return { X: W / 2 + s * (wx - camX) * W / 2, Y: hz - s * (wy - camY) * W / 2, s: s * W / 2 }; };
      const a = pr(xa, y1, z1), b = pr(xa + dx, y2, z2);
      P.push({ a, b, i, n, xw1: xa, xw2: xa + dx, y1, y2 });
      xa += dx; dx += R.c[i] * .015;
    }
    /* corredores (y tu fantasma) colocados en el tramo de carretera que les toca */
    /* Todos los ciclistas (tú incluido) con la misma perspectiva que la carretera: profundidad z desde la cámara */
    const zTu = PROF * ALTO * (W / 2) / Math.max(40, H * .985 - hz);
    const sueloEn = z => alturaEn(R, e.pos + z) * EXAGERA;
    const centroEn = z => { const n = lim(Math.floor(z / SEG + frac), 0, P.length - 1), q = P[n], t = lim((z - (n - frac) * SEG) / SEG, 0, 1); return q.xw1 + (q.xw2 - q.xw1) * t; };
    const proy = (wx, wy, wz) => { const sc = PROF / Math.max(.25, wz); return [W / 2 + sc * (wx - camX) * W / 2, hz - sc * (wy - camY) * W / 2, sc * W / 2]; };
    const corredores = [{ z: zTu, lado: ladoYo, yo: true, o: { estilo: { ...(e.yo || {}), diseno: "lateral", acento: "#0b0b0d", bici: "#1c1d22" }, color: (e.yo && e.yo.maillot) || "#ff5b1f", casco: e.yo && e.yo.casco, fase } }];
    /* los que vienen por detrás aparecen difuminados al ponerse a tu altura (no tapan la cámara) */
    for (const o of e.otros || []) { const z = o.d + zTu, ve = lim((z - zTu * .55) / (zTu * .4), 0, 1); if (ve > 0 && z < VISTA * SEG * .9) corredores.push({ z, lado: o.lado, o: ve < 1 ? { ...o, alfa: (o.alfa || 1) * ve * ve } : o }); }
    const enTramo = new Map();
    corredores.forEach(c => { const n = lim(Math.floor(c.z / SEG + frac), 0, VISTA - 1); if (!enTramo.has(n)) enTramo.set(n, []); enTramo.get(n).push(c); });
    enTramo.forEach(l => l.sort((p, q) => q.z - p.z));
    const etiquetas = [];
    for (let k = P.length - 1; k >= 0; k--) {
      const { a, b, i, n } = P[k];
      const alt = Math.floor((base + n) / 3) % 2, ca = a.s * ANCHO, cb = b.s * ANCHO;
      const niebla = lim(n / VISTA, 0, 1) ** 1.6;
      x.fillStyle = T.suelo[alt]; x.fillRect(0, b.Y, W, a.Y - b.Y + 1);
      const quad = (c, wa, wb) => { x.fillStyle = c; x.beginPath(); x.moveTo(a.X - wa, a.Y + 1); x.lineTo(b.X - wb, b.Y); x.lineTo(b.X + wb, b.Y); x.lineTo(a.X + wa, a.Y + 1); x.closePath(); x.fill(); };
      quad(T.borde[alt], ca * 1.12, cb * 1.12); quad(T.asfalto[alt], ca, cb);
      if (alt) quad(T.linea, ca * .025, cb * .025);
      if (niebla > .02) { x.globalAlpha = niebla * .85; x.fillStyle = T.niebla; x.fillRect(0, b.Y, W, a.Y - b.Y + 1); x.globalAlpha = 1; }
      for (const o of R.porSeg.get(i) || []) {
        if (o.tipo === "meta" || o.tipo === "arco") forma(x, o.tipo, a.X, a.Y, a.s, T, 0, o);
        else forma(x, o.tipo, a.X + o.lado * (ca * 1.12 + o.d * a.s), a.Y, a.s * o.e, T, o.lado);
      }
      for (const c of enTramo.get(n) || []) {
        const o = c.o, z0 = c.z, x0 = centroEn(z0) + c.lado, g0 = sueloEn(z0), sube = sueloEn(z0 + 1) - g0, ppm = PROF / z0 * W / 2;
        if (ppm * 1.6 < 4) continue;
        const nb = c.yo ? 0 : niebla;
        if (o.escoba) { furgoneta(x, proy, x0, g0, z0, ppm, (o.alfa || 1) * (1 - nb * .8)); continue; }
        bici3d(x, proy, x0, g0, z0, sube, ppm, o.fase || 0, { ...(o.estilo || {}), maillot: o.color, casco: o.casco || (o.estilo || {}).casco, alfa: (o.alfa || 1) * (1 - nb * .8), esfuerzo: c.yo && e.yo ? e.yo.esfuerzo : 1 });
        if (o.nombre && ppm > 9) { const [lx, ly] = proy(x0, g0 + 1.72, z0 + .7); etiquetas.push({ X: lx, Y: ly, fs: Math.min(13, Math.max(9, ppm * .09)), t: o.nombre, fan: o.fantasma, al: 1 - nb }); }
      }
    }
    /* nombres: primero los más cercanos; si dos se pisan, solo el del más cercano */
    const puestas = [];
    etiquetas.sort((p, q) => q.Y - p.Y).forEach(l => {
      x.font = `600 ${l.fs}px Inter,sans-serif`; const w = x.measureText(l.t).width + 12, h = l.fs + 8, r = { x: l.X - w / 2, y: l.Y - h, w, h };
      if (puestas.some(q => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h)) return; puestas.push(r);
      x.globalAlpha = .82 * l.al; x.fillStyle = "#0b0b0d"; x.beginPath(); x.roundRect ? x.roundRect(r.x, r.y, w, h, h / 2) : x.rect(r.x, r.y, w, h); x.fill();
      x.fillStyle = l.fan ? "#9cc3df" : "#f3f1ec"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(l.t, l.X, r.y + h / 2 + .5); x.textBaseline = "alphabetic"; x.globalAlpha = 1;
    });

    /* acabado de cine: esquinas un poco más oscuras */
    const vg = x.createRadialGradient(W / 2, H * .55, Math.min(W, H) * .35, W / 2, H * .55, Math.max(W, H) * .75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.38)");
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    if (e.mapa !== false) mapa(x, W, H, R, e);
  }
  /* Posición en el mapa a d metros del inicio */
  function enMapa(R, d) {
    const L = R.vuelta ? R.N * SEG : R.total, dd = R.vuelta ? ((d % L) + L) % L : lim(d, 0, R.total), f = dd / (8 * SEG), i = Math.min(R.mapa.length - 2, Math.floor(f)), t = f - i;
    const a = R.mapa[i], b = R.mapa[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  /* Mapa: lo que queda, con el color de su pendiente; lo hecho, en gris; tú, una flecha que apunta hacia donde vas */
  function mapa(x, W, H, R, e) {
    const fin = R.vuelta ? R.mapa.length : Math.min(R.mapa.length, Math.round(R.total / (8 * SEG)) + 1), pts = R.mapa.slice(0, fin);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [a, b] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const m = W < 520 ? 9 : 14, bw = lim(W * .24, 104, 230), bh = bw * (W < 520 ? .8 : .74), bx = W - bw - (W < 520 ? 8 : 12), by = H - bh - (W < 520 ? 8 : 12), k = Math.min((bw - m * 2) / Math.max(1, x1 - x0), (bh - m * 2) / Math.max(1, y1 - y0));
    const P = ([a, b]) => [bx + m + (a - x0) * k + ((bw - m * 2) - (x1 - x0) * k) / 2, by + m + (b - y0) * k + ((bh - m * 2) - (y1 - y0) * k) / 2], Q = pts.map(P);
    const caja = () => { x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, bh, 14) : x.rect(bx, by, bw, bh); };
    const fo = x.createLinearGradient(0, by, 0, by + bh); fo.addColorStop(0, "rgba(16,17,20,.78)"); fo.addColorStop(1, "rgba(7,7,9,.86)"); x.fillStyle = fo; caja(); x.fill(); x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = 1; x.stroke();
    x.lineCap = "round"; x.lineJoin = "round";
    const traza = (a, b, color, an) => { if (b <= a) return; x.strokeStyle = color; x.lineWidth = an; x.beginPath(); for (let i = a; i <= b; i++) i > a ? x.lineTo(Q[i][0], Q[i][1]) : x.moveTo(Q[i][0], Q[i][1]); x.stroke(); };
    const n = Q.length - 1, gr = W < 520 ? 2.5 : 3.5, yo = P(enMapa(R, e.pos)), va = R.vuelta ? 0 : Math.min(n, Math.floor(lim(e.pos, 0, R.total) / (8 * SEG)));
    traza(0, n, "rgba(0,0,0,.6)", gr + 3); traza(0, va, "rgba(243,241,236,.32)", gr);
    const col = i => { const d = i * 8 * SEG; return colorPend(R.real ? R.P.kms[Math.min(R.P.kms.length - 1, Math.floor(d / 1000))].g : R.g[Math.min(R.g.length - 1, i * 8)]); };
    for (let i = va, c; i < n;) { c = col(i); let j = i + 1; while (j < n && col(j) === c) j++; traza(i, j, c, gr); i = j; }
    /* salida o meta: banderita de cuadros */
    { const [u, v] = Q[R.vuelta ? 0 : n], q = W < 520 ? 2 : 2.6; x.fillStyle = "#0b0b0d"; x.fillRect(u - q * 2 - 1, v - q * 2 - 1, q * 4 + 2, q * 4 + 2); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { x.fillStyle = (a + b) % 2 ? "#0b0b0d" : "#f3f1ec"; x.fillRect(u - q * 2 + a * q, v - q * 2 + b * q, q, q); } }
    for (const o of e.otrosMapa || []) { const [u, v] = P(enMapa(R, o.pos)); x.fillStyle = o.escoba ? "#ffb400" : o.fantasma ? "#9cc3df" : o.real ? "#ffb48f" : "#f3f1ec"; x.strokeStyle = "rgba(0,0,0,.7)"; x.lineWidth = 1.5; x.beginPath(); x.arc(u, v, o.escoba ? 4.5 : o.fantasma || o.real ? 3.5 : 2.4, 0, 7); x.fill(); x.stroke(); }
    const [u, v] = yo, A = P(enMapa(R, e.pos - 30)), B = P(enMapa(R, e.pos + 60)), an = Math.atan2(B[1] - A[1], B[0] - A[0]), t = W < 520 ? 6 : 8;
    x.fillStyle = "rgba(255,91,31,.25)"; x.beginPath(); x.arc(u, v, t * 1.7, 0, 7); x.fill();
    x.save(); x.translate(u, v); x.rotate(an); x.fillStyle = "#ff5b1f"; x.strokeStyle = "#fff"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(t, 0); x.lineTo(-t * .75, t * .72); x.lineTo(-t * .35, 0); x.lineTo(-t * .75, -t * .72); x.closePath(); x.fill(); x.stroke(); x.restore();
  }

  /* En modo 3D: este lienzo solo pone encima los nombres y el mapa */
  function superponer(x, W, H, R, e, etq) {
    x.clearRect(0, 0, W, H);
    const puestas = [];
    (etq || []).sort((p, q) => p.d - q.d).forEach(l => {
      const fs = l.d < 25 ? 13 : l.d < 80 ? 11 : 10; x.font = `600 ${fs}px Inter,sans-serif`; const w = x.measureText(l.t).width + 12, h = fs + 8, r = { x: l.X - w / 2, y: l.Y - h, w, h };
      if (puestas.some(q => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h)) return; puestas.push(r);
      x.globalAlpha = .85; x.fillStyle = "#0b0b0d"; x.beginPath(); x.roundRect ? x.roundRect(r.x, r.y, w, h, h / 2) : x.rect(r.x, r.y, w, h); x.fill();
      x.fillStyle = l.fan ? "#9cc3df" : l.real ? "#ffb48f" : "#f3f1ec"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(l.t, l.X, r.y + h / 2 + .5); x.textBaseline = "alphabetic"; x.globalAlpha = 1;
    });
    if (e.mapa !== false) mapa(x, W, H, R, e);
  }
  window.RodilloMotor = { TEMAS, RUTAS, construir, circuito, pendienteEn, alturaEn, subidaCerca, perfilSvg, altimetria, colorPend, dibujar, superponer, SEG };
})();
