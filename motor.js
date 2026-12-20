/* ENDURACE LAB · Motor del rodillo: recorridos inventados con subidas, bajadas y curvas, dibujados en perspectiva.
   - Cada recorrido son tramos [metros, pendiente %]; se suaviza cada 5 m y se le añaden curvas y paisaje.
   - dibujar() pinta cielo, montañas, carretera con relieve, objetos a los lados y un ciclista que pedalea a tu cadencia.
   Lo usa rodillo.js (window.RodilloMotor). */
(() => {
  const SEG = 5, ALTO = 1.6, EXAGERA = 3.2, ANCHO = 3.4, VISTA = 280, PROF = 1 / Math.tan(50 * Math.PI / 180);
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
    { id: "muro", nombre: "El muro de medianoche", d: "Llano para calentar y un kilómetro al 11 %", tema: "noche", subidas: ["El muro"], sprint: [3000, "Sprint de las farolas"], t: [[5000, 0], [500, 4], [1000, 11], [400, 3], [2500, -3], [1000, 0]] },
  ];
  /* Circuito llano para los entrenos por vatios (el paisaje cambia cada día) */
  const circuito = () => { const k = Object.keys(TEMAS), tema = k[Math.floor(Date.now() / 864e5) % k.length]; return construir({ id: "circuito-" + tema, nombre: "", tema, t: [[24000, 0]] }, true); };

  function azar(semilla) { let s = 7; for (const c of semilla) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function construir(r, vuelta) {
    const total = r.t.reduce((a, x) => a + x[0], 0), N = Math.ceil((total + (vuelta ? 0 : 3000)) / SEG);
    const bruto = new Float32Array(N), g = new Float32Array(N), y = new Float32Array(N + 1), c = new Float32Array(N), obj = [];
    let pos = 0;
    r.t.forEach(([m, p]) => { const a = Math.round(pos / SEG), b = Math.round((pos + m) / SEG); for (let i = a; i < b && i < N; i++) bruto[i] = p; pos += m; });
    for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = i - 12; j <= i + 12; j++) if (j >= 0 && j < N) { s += bruto[j]; n++; } g[i] = s / n; }
    for (let i = 0; i < N; i++) y[i + 1] = y[i] + g[i] / 100 * SEG;
    const R = azar(r.id); let i = 0;
    while (i < N) { const len = 40 + Math.floor(R() * 140), cv = R() < .3 ? 0 : (R() - .5) * 5; for (let j = 0; j < len && i < N; j++, i++) c[i] = cv * Math.min(1, j / 25, (len - j) / 25); }
    if (vuelta) for (let j = 0; j < 40; j++) { c[j] *= j / 40; c[N - 1 - j] *= j / 40; }   /* que el circuito empalme */
    const T = TEMAS[r.tema];
    for (let k = 6; k < N; k += 4 + Math.floor(R() * 9)) obj.push({ i: k, lado: R() < .5 ? -1 : 1, tipo: T.obj[Math.floor(R() * T.obj.length)], d: 1.2 + R() * 3, e: .8 + R() * .5 });
    if (!vuelta) obj.push({ i: Math.round(total / SEG), lado: 0, tipo: "meta" });
    const tramos = [];
    if (!vuelta) {
      const finR = Math.round(total / SEG); let k = 0;
      while (k < finR) { if (g[k] >= 2.2) { let j = k; while (j < finR && g[j] >= 1.2) j++; const largo = (j - k) * SEG; if (largo >= 300 && y[j] - y[k] >= 10) tramos.push({ tipo: "subida", ini: k * SEG, fin: j * SEG }); k = j; } else k++; }
      tramos.forEach((t, n) => t.n = (r.subidas || [])[n] || "Subida " + (n + 1));
      if (r.sprint) tramos.push({ tipo: "sprint", n: r.sprint[1], ini: r.sprint[0], fin: r.sprint[0] + 400 });
      tramos.sort((a, b) => a.ini - b.ini);
      tramos.forEach(t => { const color = t.tipo === "sprint" ? "#3fb27f" : "#c4432f"; obj.push({ i: Math.round(t.ini / SEG), lado: 0, tipo: "arco", texto: t.tipo === "sprint" ? "SPRINT" : "SUBIDA", color }, { i: Math.round(t.fin / SEG), lado: 0, tipo: "arco", texto: "FIN", color }); });
    }
    obj.sort((a, b) => a.i - b.i);
    const porSeg = new Map(); obj.forEach(o => { if (!porSeg.has(o.i)) porSeg.set(o.i, []); porSeg.get(o.i).push(o); });
    let sube = 0, max = 0; for (let k = 0; k < Math.round(total / SEG); k++) { if (g[k] > 0) sube += g[k] / 100 * SEG; max = Math.max(max, g[k]); }
    const montes = [0, 1, 2].map(() => Array.from({ length: 24 }, () => R()));
    let ang = 0, mx = 0, my = 0; const mapa = [[0, 0]];
    for (let k = 0; k < N; k++) { ang += c[k] * .004; mx += Math.sin(ang) * SEG; my -= Math.cos(ang) * SEG; if (k % 8 === 7) mapa.push([mx, my]); }
    return { ...r, total, N, g, y, c, obj, porSeg, mapa, tramos, vuelta: !!vuelta, sube: Math.round(sube), max: Math.round(max * 10) / 10, montes };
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
  function ciclista(x, W, H, fase, inclina, yo) { const s = H / 300; figura(x, W / 2, H - 6 * s, s, fase, inclina * .04, (yo && yo.maillot) || "#ff5b1f", 1, yo && yo.casco); }
  /* Un ciclista visto desde atrás: s = escala (160 unidades ≈ 1,75 m) */
  function figura(x, cx, by, s, fase, giro, color, alfa, casco = "#f3f1ec") {
    x.save(); x.globalAlpha = alfa; x.translate(cx, by); x.rotate(giro);
    x.fillStyle = "rgba(0,0,0,.35)"; x.beginPath(); x.ellipse(0, 0, 26 * s, 6 * s, 0, 0, 7); x.fill();
    x.fillStyle = "#111215"; x.fillRect(-3 * s, -46 * s, 6 * s, 46 * s);   /* rueda de atrás, de canto */
    const pierna = (lado, a) => { const kx = lado * 9 * s, ky = -78 * s + Math.sin(a) * 10 * s, fy = -40 * s + Math.sin(a) * 14 * s;
      x.strokeStyle = "#16171b"; x.lineWidth = 9 * s; x.lineCap = "round"; x.beginPath(); x.moveTo(lado * 7 * s, -98 * s); x.lineTo(kx, ky); x.lineTo(lado * 5 * s, fy); x.stroke();
      x.strokeStyle = "#d9b08c"; x.lineWidth = 6 * s; x.beginPath(); x.moveTo(kx, ky + 6 * s); x.lineTo(lado * 5 * s, fy - 4 * s); x.stroke(); };
    pierna(-1, fase); pierna(1, fase + Math.PI);
    x.fillStyle = "#16171b"; x.beginPath(); x.ellipse(0, -104 * s, 17 * s, 13 * s, 0, 0, 7); x.fill();                  /* culote */
    x.fillStyle = color; x.beginPath(); x.moveTo(-17 * s, -108 * s); x.lineTo(17 * s, -108 * s); x.lineTo(14 * s, -146 * s); x.lineTo(-14 * s, -146 * s); x.closePath(); x.fill();   /* maillot */
    x.fillStyle = "#0b0b0b"; x.fillRect(-17 * s, -122 * s, 34 * s, 4 * s);
    x.fillStyle = "#d9b08c"; x.fillRect(-22 * s, -140 * s, 6 * s, 20 * s); x.fillRect(16 * s, -140 * s, 6 * s, 20 * s);  /* brazos */
    x.fillStyle = casco; x.beginPath(); x.ellipse(0, -156 * s, 11 * s, 9 * s, 0, 0, 7); x.fill();                    /* casco */
    x.fillStyle = color; x.fillRect(-11 * s, -157 * s, 22 * s, 2.5 * s);
    x.restore();
  }
  /* e: { pos (m), cad (rpm), mov (bool), dt (s) } */
  let fase = 0, cielo = 0;
  function dibujar(x, W, H, R, e) {
    const T = TEMAS[R.tema], hz = H * .44, base = Math.floor(e.pos / SEG), frac = e.pos / SEG - base, camY = alturaEn(R, e.pos) * EXAGERA + ALTO;
    const ix = n => R.vuelta ? (base + n) % R.N : Math.min(R.N - 1, base + n);
    if (e.mov) cielo += R.c[ix(0)] * e.dt * (e.v || 0) * .02;
    fase += e.mov ? (e.cad || 0) / 60 * Math.PI * 2 * e.dt : 0;
    /* cielo, sol o luna, montañas */
    const g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, T.cielo[0]); g.addColorStop(1, T.cielo[1]); x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
    if (T.sol || T.luna) { const sx = W * .72 - cielo * 2 % W, sy = hz * .55; x.fillStyle = T.sol || T.luna; x.globalAlpha = .9; x.beginPath(); x.arc(((sx % W) + W) % W, sy, H * .06, 0, 7); x.fill(); x.globalAlpha = 1; }
    if (T.luna) { x.fillStyle = "rgba(255,255,255,.55)"; for (let k = 0; k < 40; k++) { const a = Math.sin(k * 99.7) * 43758.5, b = Math.sin(k * 51.3) * 23421.1; x.fillRect(((a - Math.floor(a)) * W + cielo * 3) % W, (b - Math.floor(b)) * hz * .8, 1.2, 1.2); } }
    R.montes.forEach((pts, k) => {
      const tramo = W / [9, 7, 5][k], f = [6, 12, 22][k], av = cielo * f, sx = -(((av % tramo) + tramo) % tramo), i0 = Math.floor(av / tramo), amp = [.3, .19, .1][k] * H;
      x.fillStyle = T.montes[k]; x.beginPath(); x.moveTo(0, hz + 2);
      for (let i = 0; i <= [9, 7, 5][k] + 1; i++) { const j = i + i0, v = pts[((j % 24) + 24) % 24], pico = k < 2 ? (j % 2 ? .25 + v * .3 : .55 + v * .45) : .3 + v * .7; x.lineTo(sx + i * tramo, hz - pico * amp - [.02, .01, 0][k] * H); }
      x.lineTo(W, hz + 2); x.closePath(); x.fill();
    });
    x.fillStyle = T.suelo[0]; x.fillRect(0, hz, W, H - hz);
    /* carretera: de cerca a lejos se proyecta, y se pinta de lejos a cerca */
    const P = []; let dx = -R.c[ix(0)] * frac * .015, xa = 0;
    for (let n = 0; n < VISTA; n++) {
      const i = ix(n), z1 = (n - frac) * SEG, z2 = z1 + SEG, iy = R.vuelta ? 0 : base + n;
      const y1 = (R.vuelta ? 0 : R.y[Math.min(R.N, iy)]) * EXAGERA, y2 = (R.vuelta ? 0 : R.y[Math.min(R.N, iy + 1)]) * EXAGERA;
      const pr = (wx, wy, wz) => { const s = PROF / Math.max(.3, wz); return { X: W / 2 + s * wx * W / 2, Y: hz - s * (wy - camY) * W / 2, s: s * W / 2 }; };
      const a = pr(xa, y1, z1), b = pr(xa + dx, y2, z2);
      P.push({ a, b, i, n });
      xa += dx; dx += R.c[i] * .015;
    }
    /* corredores (y tu fantasma) colocados en el tramo de carretera que les toca */
    const enTramo = new Map();
    for (const o of e.otros || []) { if (o.d < SEG * .6) continue; const n = Math.floor(o.d / SEG + frac); if (n < 0 || n >= VISTA) continue; if (!enTramo.has(n)) enTramo.set(n, []); enTramo.get(n).push(o); }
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
      for (const o of enTramo.get(n) || []) {
        const sc = a.s * 1.75 / 160; if (sc * 160 < 3) continue;
        figura(x, a.X + o.lado * a.s, a.Y, sc, o.fase || 0, 0, o.color, (o.alfa || 1) * (1 - niebla * .8), o.casco);
        if (o.nombre && a.s > 9) { const fs = Math.min(13, Math.max(9, a.s * .45)); x.font = `600 ${fs}px Inter,sans-serif`; x.textAlign = "center"; const w = x.measureText(o.nombre).width + 10, ty = a.Y - sc * 175;
          x.globalAlpha = .8 * (1 - niebla); x.fillStyle = "#0b0b0d"; x.fillRect(a.X + o.lado * a.s - w / 2, ty - fs - 3, w, fs + 7); x.fillStyle = o.fantasma ? "#9cc3df" : "#f3f1ec"; x.fillText(o.nombre, a.X + o.lado * a.s, ty); x.globalAlpha = 1; }
      }
    }
    /* los que van a tu altura, a tu lado */
    const s0 = H / 300;
    (e.otros || []).filter(o => o.d > -6 && o.d < SEG * .6).sort((a, b) => b.d - a.d).forEach(o => {
      const k = 1 - o.d * .06; figura(x, W / 2 + Math.sign(o.lado || 1) * (W * .17 + Math.abs(o.lado) * W * .05) * k, H - 6 * s0 - o.d * H * .035, s0 * k, o.fase || 0, 0, o.color, o.alfa || 1, o.casco);
    });
    ciclista(x, W, H, fase, R.c[ix(2)], e.yo);
    if (e.mapa !== false) mapa(x, W, H, R, e);
  }
  /* Posición en el mapa a d metros del inicio */
  function enMapa(R, d) {
    const L = R.vuelta ? R.N * SEG : R.total, dd = R.vuelta ? ((d % L) + L) % L : lim(d, 0, R.total), f = dd / (8 * SEG), i = Math.min(R.mapa.length - 2, Math.floor(f)), t = f - i;
    const a = R.mapa[i], b = R.mapa[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  function mapa(x, W, H, R, e) {
    const fin = R.vuelta ? R.mapa.length : Math.min(R.mapa.length, Math.round(R.total / (8 * SEG)) + 1), pts = R.mapa.slice(0, fin);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [a, b] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const bw = Math.min(190, W * .26), bh = bw * .72, bx = W - bw - 12, by = H - bh - 12, k = Math.min((bw - 24) / Math.max(1, x1 - x0), (bh - 24) / Math.max(1, y1 - y0));
    const P = ([a, b]) => [bx + 12 + (a - x0) * k + ((bw - 24) - (x1 - x0) * k) / 2, by + 12 + (b - y0) * k + ((bh - 24) - (y1 - y0) * k) / 2];
    x.fillStyle = "rgba(9,9,10,.72)"; x.strokeStyle = "rgba(255,255,255,.16)"; x.lineWidth = 1; x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, bh, 12) : x.rect(bx, by, bw, bh); x.fill(); x.stroke();
    x.lineCap = "round"; x.lineJoin = "round";
    x.strokeStyle = "rgba(243,241,236,.35)"; x.lineWidth = 3; x.beginPath(); pts.forEach((p, i) => { const [u, v] = P(p); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.stroke();
    if (!R.vuelta) { const hasta = Math.min(pts.length, Math.floor(lim(e.pos, 0, R.total) / (8 * SEG)) + 1); x.strokeStyle = "#ff5b1f"; x.beginPath(); pts.slice(0, hasta).forEach((p, i) => { const [u, v] = P(p); i ? x.lineTo(u, v) : x.moveTo(u, v); }); const [u, v] = P(enMapa(R, e.pos)); x.lineTo(u, v); x.stroke();
      const [mxp, myp] = P(pts[pts.length - 1]); x.fillStyle = "#f3f1ec"; x.fillRect(mxp - 3, myp - 3, 6, 6); }
    for (const o of e.otrosMapa || []) { const [u, v] = P(enMapa(R, o.pos)); x.fillStyle = o.fantasma ? "#9cc3df" : "rgba(243,241,236,.85)"; x.beginPath(); x.arc(u, v, o.fantasma ? 3.5 : 2.5, 0, 7); x.fill(); }
    const [u, v] = P(enMapa(R, e.pos)); x.fillStyle = "#ff5b1f"; x.strokeStyle = "#0b0b0b"; x.lineWidth = 2; x.beginPath(); x.arc(u, v, 5, 0, 7); x.fill(); x.stroke();
  }

  window.RodilloMotor = { TEMAS, RUTAS, construir, circuito, pendienteEn, alturaEn, subidaCerca, perfilSvg, dibujar, SEG };
})();
