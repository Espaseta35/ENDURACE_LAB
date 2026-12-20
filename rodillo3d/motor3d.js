/* ENDURACE LAB · Motor 3D del rodillo (WebGL con Three.js, licencia MIT, servido desde esta web).
   - Mundo hecho por código a partir del recorrido de motor.js: carretera con curvas y pendiente, terreno con relieve,
     montañas, mar en la costa, árboles y objetos, cielo, sol, niebla y sombras.
   - Ciclistas y bicis en 3D (ruedas, cuadro, bielas, piernas que pedalean) y cámara que te sigue.
   - Encima, en el lienzo 2D: nombres y mapa. Si no hay WebGL, rodillo.js sigue con el dibujo 2D. */
import * as THREE from "/rodillo3d/three.module.min.js";

const SEG = 5, EXA = 2.2, ANCHO = 3.6, GIRO = .006;
const lim = (x, a, b) => Math.max(a, Math.min(b, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const ruido = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y) => ruido(x, y) * .55 + ruido(x * 2.07, y * 2.07) * .3 + ruido(x * 4.3, y * 4.3) * .15;
const RELIEVE = { costa: 30, alpes: 150, campo: 34, desierto: 46, noche: 26 };
const UP = new THREE.Vector3(0, 1, 0);

export function crear(lienzo) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" }); } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  const movil = matchMedia("(max-width:900px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, movil ? 1.25 : 1.75));
  renderer.shadowMap.enabled = !movil; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const camara = new THREE.PerspectiveCamera(58, 2, .1, 7000);
  let escena = null, mundo = null, ciclistas = new Map(), camPos = null, camMira = null;

  /* ---------- Texturas hechas en un lienzo ---------- */
  function texturaCarretera(T) {
    const c = document.createElement("canvas"); c.width = 128; c.height = 512; const x = c.getContext("2d");
    x.fillStyle = T.asfalto[0]; x.fillRect(0, 0, 128, 512);
    for (let k = 0; k < 2600; k++) { x.fillStyle = `rgba(${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${k % 2 ? 255 : 0},${.03 + Math.random() * .04})`; x.fillRect(Math.random() * 128, Math.random() * 512, 1.5, 1.5); }
    x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(30, 0, 14, 512); x.fillRect(84, 0, 14, 512);   /* rodadas */
    x.fillStyle = "#ece8df"; x.fillRect(4, 0, 4, 512); x.fillRect(120, 0, 4, 512);
    x.fillStyle = T.linea; x.fillRect(62, 0, 4, 230);   /* raya central discontinua */
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }
  function texturaBorde(T) {
    const c = document.createElement("canvas"); c.width = 8; c.height = 64; const x = c.getContext("2d");
    x.fillStyle = T.borde[0]; x.fillRect(0, 0, 8, 32); x.fillStyle = T.borde[1]; x.fillRect(0, 32, 8, 32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t;
  }
  function texturaBrillo(color, fuerza = 1) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color); g.addColorStop(.25, color); g.addColorStop(1, "rgba(0,0,0,0)"); x.globalAlpha = fuerza; x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function texturaTexto(texto, fondo) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 96; const x = c.getContext("2d");
    x.fillStyle = fondo; x.fillRect(0, 0, 512, 96); x.fillStyle = "#fff"; x.font = "800 62px Archivo,Impact,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(texto, 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /* ---------- El mundo de un recorrido ---------- */
  function construir(R, T) {
    if (escena) liberar();
    escena = new THREE.Scene();
    const N = R.N, px = new Float32Array(N + 1), py = new Float32Array(N + 1), pz = new Float32Array(N + 1), an = new Float32Array(N + 1);
    let a = 0, x0 = 0, z0 = 0;
    for (let k = 0; k <= N; k++) { px[k] = x0; pz[k] = z0; py[k] = R.vuelta ? 0 : R.y[Math.min(k, N)] * EXA; an[k] = a; const c = R.c[Math.min(k, N - 1)]; a += c * GIRO; x0 += Math.sin(a) * SEG; z0 -= Math.cos(a) * SEG; }
    const relieve = RELIEVE[R.tema] || 30, mar = R.tema === "costa";
    /* altura del terreno a una distancia lateral (lado <0 izquierda) del punto k */
    const terreno = (k, dl) => {
      const d = Math.abs(dl), cx = px[k] + Math.cos(an[k]) * dl, cz = pz[k] + Math.sin(an[k]) * dl;
      let h = py[k] - .12 + fbm(cx / 140, cz / 140) * relieve * suave(8, 230, d) + fbm(cx / 25, cz / 25) * 2.2 * suave(5, 40, d);
      if (mar && dl < 0) h = py[k] - .12 - suave(9, 70, d) * (18 + fbm(cx / 60, cz / 60) * 8);
      return h;
    };
    /* carretera, bordes y terreno */
    const cr = [], cb1 = [], cb2 = [], uv = [], ub = [];
    const cols = [-260, -170, -110, -70, -42, -24, -13, -7, -ANCHO - .7, ANCHO + .7, 7, 13, 24, 42, 70, 110, 170, 260];
    const tv = [], tc = [], ti = [], paso = 2;
    const cSuelo0 = new THREE.Color(T.suelo[0]), cSuelo1 = new THREE.Color(T.suelo[1]), cRoca = new THREE.Color(R.tema === "desierto" ? "#8a4a2a" : "#5c5a57"), cNieve = new THREE.Color("#f2f4f8"), cArena = new THREE.Color("#c9b28a"), tmp = new THREE.Color();
    let filas = 0;
    for (let k = 0; k <= N; k++) {
      const nx = Math.cos(an[k]), nz = Math.sin(an[k]), y = py[k] + .02, v = k * SEG / 24;
      cr.push(px[k] - nx * ANCHO, y, pz[k] - nz * ANCHO, px[k] + nx * ANCHO, y, pz[k] + nz * ANCHO); uv.push(0, v, 1, v);
      cb1.push(px[k] - nx * (ANCHO + .55), y - .005, pz[k] - nz * (ANCHO + .55), px[k] - nx * ANCHO, y, pz[k] - nz * ANCHO);
      cb2.push(px[k] + nx * ANCHO, y, pz[k] + nz * ANCHO, px[k] + nx * (ANCHO + .55), y - .005, pz[k] + nz * (ANCHO + .55)); ub.push(0, k * SEG / 5, 1, k * SEG / 5);
      if (k % paso === 0) {
        for (const dl of cols) {
          const h = terreno(k, dl); tv.push(px[k] + nx * dl, h, pz[k] + nz * dl);
          const n = fbm((px[k] + nx * dl) / 30, (pz[k] + nz * dl) / 30), alto = h - py[k];
          tmp.copy(cSuelo0).lerp(cSuelo1, n);
          if (R.tema === "alpes") { if (alto > 95) tmp.lerp(cRoca, suave(95, 130, alto)); if (alto > 150) tmp.lerp(cNieve, suave(150, 185, alto)); }
          if (mar && dl < 0 && Math.abs(dl) > 8) tmp.lerp(cArena, suave(8, 18, Math.abs(dl)));
          if (R.tema === "desierto") tmp.lerp(cRoca, suave(28, 60, alto) * .6);
          tc.push(tmp.r, tmp.g, tmp.b);
        }
        filas++;
      }
    }
    const tira = (pos, uvs, filasN) => { const g = new THREE.BufferGeometry(), idx = []; for (let k = 0; k < filasN - 1; k++) { const a0 = k * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); } g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const carretera = new THREE.Mesh(tira(cr, uv, N + 1), new THREE.MeshStandardMaterial({ map: texturaCarretera(T), roughness: .92 }));
    carretera.receiveShadow = true; escena.add(carretera);
    const mb = new THREE.MeshStandardMaterial({ map: texturaBorde(T), roughness: .8 });
    [cb1, cb2].forEach(p => { const m = new THREE.Mesh(tira(p, ub, N + 1), mb); m.receiveShadow = true; escena.add(m); });
    const nc = cols.length;
    for (let k = 0; k < filas - 1; k++) for (let j = 0; j < nc - 1; j++) { if (j === nc / 2 - 1) continue; const a0 = k * nc + j, b0 = a0 + nc; ti.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
    const gt = new THREE.BufferGeometry(); gt.setAttribute("position", new THREE.Float32BufferAttribute(tv, 3)); gt.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3)); gt.setIndex(ti); gt.computeVertexNormals();
    const suelo = new THREE.Mesh(gt, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); suelo.receiveShadow = true; escena.add(suelo);
    /* límites, suelo lejano, mar y montañas de fondo */
    let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity, mnY = Infinity; for (let k = 0; k <= N; k += 10) { mnX = Math.min(mnX, px[k]); mxX = Math.max(mxX, px[k]); mnZ = Math.min(mnZ, pz[k]); mxZ = Math.max(mxZ, pz[k]); mnY = Math.min(mnY, py[k]); }
    const cxm = (mnX + mxX) / 2, czm = (mnZ + mxZ) / 2, rad = Math.max(mxX - mnX, mxZ - mnZ) / 2 + 400;
    const lejos = new THREE.Mesh(new THREE.CircleGeometry(rad + 4000, 48), new THREE.MeshLambertMaterial({ color: mar ? "#1b3f57" : T.suelo[1] }));
    lejos.rotation.x = -Math.PI / 2; lejos.position.set(cxm, mnY - (mar ? 3 : 8), czm); escena.add(lejos);
    if (mar) { const agua = new THREE.Mesh(new THREE.CircleGeometry(rad + 3000, 64), new THREE.MeshStandardMaterial({ color: "#1f4a66", roughness: .18, metalness: .25, transparent: true, opacity: .92 })); agua.rotation.x = -Math.PI / 2; agua.position.set(cxm, mnY - 2.4, czm); escena.add(agua); }
    const rnd = (() => { let s = 1234 + R.id.length * 77; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    for (let k = 0; k < 34; k++) {
      const ang = rnd() * Math.PI * 2, d = rad + 600 + rnd() * 2200, h = (R.tema === "alpes" ? 500 : 180) + rnd() * (R.tema === "alpes" ? 900 : 380);
      if (mar && Math.cos(ang) < -.2) continue;
      const m = new THREE.Mesh(new THREE.ConeGeometry(h * (1.2 + rnd() * .9), h, 5 + Math.floor(rnd() * 3), 1), new THREE.MeshLambertMaterial({ color: T.montes[Math.floor(rnd() * 3)], flatShading: true }));
      m.position.set(cxm + Math.cos(ang) * d, mnY - 10 + h / 2, czm + Math.sin(ang) * d); m.rotation.y = rnd() * 6; escena.add(m);
      if (R.tema === "alpes") { const cima = new THREE.Mesh(new THREE.ConeGeometry(h * (1.2 + .3) * .3, h * .3, m.geometry.parameters.radialSegments, 1), new THREE.MeshLambertMaterial({ color: "#f2f4f8", flatShading: true })); cima.position.copy(m.position); cima.position.y += h * .36; cima.rotation.y = m.rotation.y; escena.add(cima); }
    }
    /* objetos del recorrido y árboles repartidos por el campo (en lotes, para que vaya fluido) */
    const lotes = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3();
    const poner = (tipo, k, dl, esc, giro) => { const kk = lim(Math.round(k), 0, N); const nx = Math.cos(an[kk]), nz = Math.sin(an[kk]); (lotes[tipo] = lotes[tipo] || []).push({ x: px[kk] + nx * dl, y: Math.abs(dl) < ANCHO + 1.2 ? py[kk] : terreno(kk, dl), z: pz[kk] + nz * dl, s: esc, r: giro == null ? rnd() * 6 : giro, lado: Math.sign(dl), an: an[kk] }); };
    for (const o of R.obj) { if (o.tipo === "meta" || o.tipo === "arco") continue; poner(o.tipo, o.i, o.lado * (ANCHO + 1.4 + o.d * 1.6), o.e * (o.tipo === "faro" ? 1 : 1.1), null); }
    const prin = T.obj.filter(t => !["poste", "faro", "farola"].includes(t)); const relleno = prin.length ? prin : ["roca"];
    for (let k = 0; k < N; k += 2) for (let n = 0; n < 2; n++) { const lado = rnd() < .5 ? -1 : 1; if (mar && lado < 0) continue; const dl = lado * (12 + rnd() ** 1.6 * 170); poner(relleno[Math.floor(rnd() * relleno.length)], k + rnd() * 2, dl, .8 + rnd() * .8); }
    const MAT = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const PIEZAS = {
      pino: [[new THREE.CylinderGeometry(.18, .25, 2, 5), MAT("#4a3424"), 0, 1], [new THREE.ConeGeometry(2.2, 4.2, 6), MAT("#1f4a2c"), 0, 3.6], [new THREE.ConeGeometry(1.6, 3.4, 6), MAT("#24563a"), 0, 5.8]],
      arbol: [[new THREE.CylinderGeometry(.22, .3, 2.6, 5), MAT("#4a3424"), 0, 1.3], [new THREE.IcosahedronGeometry(2.4, 0), MAT("#3c5f26"), 0, 4.2], [new THREE.IcosahedronGeometry(1.6, 0), MAT("#4a7030"), .9, 5.4]],
      palmera: [[new THREE.CylinderGeometry(.16, .26, 7.5, 6), MAT("#6b5038"), 0, 3.75], [new THREE.ConeGeometry(2.6, 1.3, 7), MAT("#2d6b45"), 0, 7.6]],
      roca: [[new THREE.DodecahedronGeometry(1, 0), MAT("#5d5a56"), 0, .5]],
      cactus: [[new THREE.CylinderGeometry(.28, .32, 4, 7), MAT("#3e6b3a"), 0, 2], [new THREE.CylinderGeometry(.18, .2, 1.6, 6), MAT("#3e6b3a"), .75, 2.6]],
      poste: [[new THREE.BoxGeometry(.12, 1, .12), MAT("#e9e5dc"), 0, .5], [new THREE.BoxGeometry(.13, .14, .13), MAT("#ff5b1f"), 0, .88]],
      faro: [[new THREE.CylinderGeometry(.9, 1.3, 13, 10), MAT("#ece6da"), 0, 6.5], [new THREE.CylinderGeometry(1.05, 1.15, 1.6, 10), MAT("#c4432f"), 0, 4], [new THREE.CylinderGeometry(.97, 1.03, 1.6, 10), MAT("#c4432f"), 0, 9], [new THREE.CylinderGeometry(.6, .6, 1.4, 8), new THREE.MeshBasicMaterial({ color: "#ffd98a" }), 0, 13.7]],
      farola: [[new THREE.CylinderGeometry(.08, .1, 6.5, 6), MAT("#3a3b42"), 0, 3.25], [new THREE.BoxGeometry(.6, .18, .3), new THREE.MeshBasicMaterial({ color: "#ffcf8a" }), 0, 6.5]],
    };
    const brillos = [];
    for (const tipo in lotes) {
      const L = lotes[tipo], piezas = PIEZAS[tipo]; if (!piezas) continue;
      piezas.forEach(([geo, mat, ox, oy]) => {
        const im = new THREE.InstancedMesh(geo, mat, L.length); im.castShadow = !movil && tipo !== "roca"; im.receiveShadow = false;
        L.forEach((o, n) => { const sx = tipo === "roca" ? o.s * (1 + hash(n, 3)) : o.s; P3.set(o.x + Math.cos(o.r) * ox * o.s, o.y + oy * o.s, o.z + Math.sin(o.r) * ox * o.s); Q.setFromAxisAngle(UP, o.r); S3.set(sx, tipo === "roca" ? o.s * .6 : o.s, sx); M4.compose(P3, Q, S3); im.setMatrixAt(n, M4); });
        im.instanceMatrix.needsUpdate = true; escena.add(im);
      });
      if (tipo === "farola") L.forEach(o => brillos.push(new THREE.Vector3(o.x, o.y + 6.5 * o.s, o.z)));
    }
    if (brillos.length) { const tex = texturaBrillo("rgba(255,170,90,1)"); brillos.forEach(p => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 })); sp.position.copy(p); sp.scale.set(7, 7, 1); escena.add(sp); }); }
    /* arcos de los tramos y la meta */
    for (const o of R.obj) if (o.tipo === "arco" || o.tipo === "meta") {
      const k = lim(o.i, 0, N), nx = Math.cos(an[k]), nz = Math.sin(an[k]), color = o.tipo === "meta" ? "#ff5b1f" : o.color, g = new THREE.Group();
      [-1, 1].forEach(l => { const p = new THREE.Mesh(new THREE.BoxGeometry(.25, 5.2, .25), MAT("#e9e5dc")); p.position.set(l * (ANCHO + .7), 2.6, 0); g.add(p); });
      const ban = new THREE.Mesh(new THREE.BoxGeometry(2 * (ANCHO + .7), 1.1, .2), [MAT(color), MAT(color), MAT(color), MAT(color), new THREE.MeshBasicMaterial({ map: texturaTexto(o.tipo === "meta" ? "META" : o.texto, color) }), new THREE.MeshBasicMaterial({ map: texturaTexto(o.tipo === "meta" ? "META" : o.texto, color) })]);
      ban.position.y = 5.3; g.add(ban); g.position.set(px[k], py[k], pz[k]); g.rotation.y = -an[k]; escena.add(g);
    }
    /* cielo, sol, luces y niebla */
    const cielo = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { arriba: { value: new THREE.Color(T.cielo[0]) }, abajo: { value: new THREE.Color(T.cielo[1]) }, horiz: { value: new THREE.Color(T.niebla) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 arriba; uniform vec3 abajo; uniform vec3 horiz; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(abajo, arriba, pow(min(1.0, h * 1.7), 0.65)) : mix(abajo, horiz, min(1.0, -h * 6.0)); gl_FragColor = vec4(c, 1.0); \n#include <colorspace_fragment>\n }" }));
    cielo.renderOrder = -1; escena.add(cielo);
    const noche = R.tema === "noche", dirSol = new THREE.Vector3(-.45, noche ? .55 : .32, -.8).normalize();
    const astro = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaBrillo(T.sol || T.luna || "#ffffff"), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    astro.scale.set(900, 900, 1); escena.add(astro);
    escena.add(new THREE.HemisphereLight(noche ? "#3a3f66" : T.cielo[1], noche ? "#0c0d12" : T.suelo[0], noche ? .55 : 1.1));
    const sol = new THREE.DirectionalLight(noche ? "#9fb0ff" : (T.sol || "#ffffff"), noche ? .5 : 2.2);
    sol.castShadow = !movil; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 200 }); sol.shadow.bias = -.0008;
    escena.add(sol); escena.add(sol.target);
    escena.fog = new THREE.Fog(T.niebla, 140, noche ? 900 : 2600);
    mundo = { R, T, N, px, py, pz, an, cielo, astro, sol, dirSol };
  }

  function liberar() {
    escena.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    ciclistas = new Map(); escena = null; mundo = null;
  }

  /* Punto del recorrido a d metros: posición, rumbo y pendiente */
  function enRuta(d) {
    const W = mundo, L = W.N * SEG; if (W.R.vuelta) d = ((d % L) + L) % L; else d = lim(d, 0, L - .01);
    const f = d / SEG, i = Math.min(W.N - 1, Math.floor(f)), t = f - i;
    const x = W.px[i] + (W.px[i + 1] - W.px[i]) * t, y = W.py[i] + (W.py[i + 1] - W.py[i]) * t, z = W.pz[i] + (W.pz[i + 1] - W.pz[i]) * t, a = W.an[i] + (W.an[i + 1] - W.an[i]) * t;
    return { x, y, z, a, g: (W.py[i + 1] - W.py[i]) / SEG / EXA };
  }

  /* ---------- Ciclista y bici en 3D (adelante = +z en su sistema) ---------- */
  const CIL = new THREE.CylinderGeometry(1, 1, 1, 8), ESF = new THREE.SphereGeometry(1, 12, 10), RUEDA = new THREE.TorusGeometry(.335, .022, 6, 28), LLANTA = new THREE.TorusGeometry(.3, .012, 4, 28);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function entre(m, a, b, r) { _a.copy(b).sub(a); const L = _a.length(); m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(r, L, r); m.quaternion.setFromUnitVectors(UP, _a.normalize()); }
  function nuevoCiclista(o) {
    const transp = o.alfa != null && o.alfa < 1;
    const mats = [], base = transp ? o.alfa : 1;
    const mat = (c, r = .65) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0, transparent: transp, opacity: base }); mats.push(m); return m; };
    const mMai = mat(o.maillot || "#ff5b1f", .55), mAc = mat(o.acento || "#0b0b0d", .55), mCul = mat(o.culote || "#141518", .5), mPiel = mat(o.piel || "#d9a882", .7), mCas = mat(o.casco || "#f3f1ec", .35);
    const mBici = new THREE.MeshStandardMaterial({ color: o.bici || "#26272c", roughness: .3, metalness: .55, transparent: transp, opacity: base }); mats.push(mBici);
    const mGoma = mat("#0d0e11", .9), mMetal = new THREE.MeshStandardMaterial({ color: "#9aa0a8", roughness: .3, metalness: .8, transparent: transp, opacity: base }); mats.push(mMetal);
    const mCal = mat(o.calcetin || "#f3f1ec"), mZap = mat(o.zapatilla || "#f3f1ec", .4);
    const G = new THREE.Group(), bici = new THREE.Group(); G.add(bici);
    const pieza = (geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = !movil && !transp; bici.add(x); return x; };
    const RA = V(0, .34, -.5), FA = V(0, .34, .5), BB = V(0, .29, -.09), SC = V(0, .79, -.21), HT = V(0, .85, .4), HB = V(0, .66, .45);
    const ruedas = [RA, FA].map(c => { const g = new THREE.Group(); g.position.copy(c); const t = new THREE.Mesh(RUEDA, mGoma), l = new THREE.Mesh(LLANTA, mMetal); t.rotation.y = l.rotation.y = Math.PI / 2; t.castShadow = !movil && !transp; g.add(t, l);
      const rad = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .6, 3), mMetal); for (let k = 0; k < 6; k++) { const r = rad.clone(); r.rotation.x = k / 6 * Math.PI; g.add(r); } bici.add(g); return g; });
    [[RA, BB, .016], [RA, SC, .014], [BB, SC, .022], [SC, HT, .02], [BB, HB, .026], [HT, HB, .024], [HB, FA, .016]].forEach(([a, b, r]) => entre(pieza(CIL, mBici), a, b, r));
    [[-.05], [.05]].forEach(([dx]) => { entre(pieza(CIL, mBici), V(dx, .34, -.5), V(dx * .4, .29, -.09), .012); });
    entre(pieza(CIL, mMetal), SC, V(0, .92, -.23), .012);
    const sillin = pieza(new THREE.BoxGeometry(.13, .04, .27), mGoma); sillin.position.set(0, .94, -.2);
    entre(pieza(CIL, mGoma), V(-.21, .97, .4), V(.21, .97, .4), .014);
    [-1, 1].forEach(l => { entre(pieza(CIL, mGoma), V(l * .21, .97, .4), V(l * .21, .93, .5), .014); entre(pieza(CIL, mGoma), V(l * .21, .93, .5), V(l * .21, .84, .47), .013); });
    const biela = [pieza(CIL, mMetal), pieza(CIL, mMetal)], muslo = [pieza(CIL, mCul), pieza(CIL, mCul)], gemelo = [pieza(CIL, mPiel), pieza(CIL, mPiel)], calc = [pieza(CIL, mCal), pieza(CIL, mCal)], zapa = [pieza(new THREE.BoxGeometry(.09, .07, .26), mZap), pieza(new THREE.BoxGeometry(.09, .07, .26), mZap)];
    const rodilla = [pieza(ESF, mPiel), pieza(ESF, mPiel)];
    /* cuerpo: culote, espalda, brazos y casco */
    const cul = pieza(ESF, mCul); cul.position.set(0, 1.0, -.22); cul.scale.set(.17, .13, .16);
    const espalda = pieza(new THREE.CapsuleGeometry(.16, .3, 6, 12), mMai); entre(espalda, V(0, 1.03, -.19), V(0, 1.33, .15), 1); espalda.scale.set(1.25, 1, .85);
    if (o.diseno && o.diseno !== "liso") { const banda = pieza(new THREE.CapsuleGeometry(.162, o.diseno === "franja" ? .05 : .3, 6, 12), mAc); entre(banda, V(0, 1.18, -.02), V(0, 1.24, .04), 1); banda.scale.set(o.diseno === "lateral" ? 1.27 : 1.26, 1, o.diseno === "lateral" ? .5 : .86); if (o.diseno === "lateral") entre(banda, V(0, 1.03, -.19), V(0, 1.33, .15), 1), banda.scale.set(1.27, 1, .5); }
    [-1, 1].forEach(l => { entre(pieza(CIL, mMai), V(l * .19, 1.33, .13), V(l * .22, 1.17, .29), .05); entre(pieza(CIL, mPiel), V(l * .22, 1.17, .29), V(l * .21, .97, .47), .038); });
    const cuello = pieza(CIL, mPiel); entre(cuello, V(0, 1.38, .2), V(0, 1.45, .26), .045);
    const casco = pieza(ESF, mCas); casco.position.set(0, 1.5, .27); casco.scale.set(.135, .11, .165);
    const visera = pieza(new THREE.BoxGeometry(.18, .025, .05), mGoma); visera.position.set(0, 1.45, .43);
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: transp ? .12 : .28, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.scale.set(.38, 1.05, 1); sombra.position.y = .015; G.add(sombra);
    escena.add(G);
    return { G, bici, ruedas, biela, muslo, gemelo, calc, zapa, rodilla, BB, giro: 0, mats, base, alfa: base };
  }
  const H3 = new THREE.Vector3(), F3 = new THREE.Vector3(), K3 = new THREE.Vector3();
  function moverCiclista(c, d, lado, fase, dt, v) {
    const p = enRuta(d), nx = Math.cos(p.a), nz = Math.sin(p.a);
    c.G.position.set(p.x + nx * lado, p.y + .02, p.z + nz * lado); c.G.rotation.y = Math.PI - p.a; c.bici.rotation.x = -Math.atan(p.g * EXA * .6);
    c.giro += (v || 0) * dt / .335; c.ruedas.forEach(r => { r.rotation.x = c.giro; });
    [-1, 1].forEach((l, k) => {
      const a = fase + (k ? Math.PI : 0); F3.set(l * .1, c.BB.y - .17 * Math.cos(a), c.BB.z + .17 * Math.sin(a)); H3.set(l * .085, .97, -.23);
      const dy = F3.y - H3.y, dz = F3.z - H3.z, dd = Math.hypot(dy, dz), L = .46, h = Math.sqrt(Math.max(0, L * L - (dd / 2) ** 2));
      K3.set(l * .11, (H3.y + F3.y) / 2 + dz / dd * h, (H3.z + F3.z) / 2 - dy / dd * h);
      entre(c.biela[k], c.BB, F3, .012); entre(c.muslo[k], H3, K3, .075); c.rodilla[k].position.copy(K3); c.rodilla[k].scale.setScalar(.05);
      _b.set(F3.x, F3.y + .1, F3.z - .02); entre(c.gemelo[k], K3, _b, .05);
      _a.set(F3.x, F3.y + .03, F3.z); entre(c.calc[k], _b, _a, .045);
      c.zapa[k].position.set(F3.x, F3.y + .01, F3.z + .03);
    });
  }

  /* ---------- Dibujar ---------- */
  function dibujar(e) {
    if (!mundo) return null;
    const W = lienzo.clientWidth, H = lienzo.clientHeight; if (!W || !H) return null;
    if (lienzo.width !== Math.round(W * renderer.getPixelRatio()) || lienzo.height !== Math.round(H * renderer.getPixelRatio())) { renderer.setSize(W, H, false); camara.aspect = W / H; camara.updateProjectionMatrix(); }
    const dt = e.dt || .016, vistos = new Set();
    /* tú */
    const yo = "__yo", estYo = { ...(e.yo || {}), diseno: "lateral", acento: "#0b0b0d", bici: "#1c1d22", maillot: (e.yo && e.yo.maillot) || "#ff5b1f" };
    const clave = o => o.nombre + "|" + (o.alfa || 1);
    if (!ciclistas.has(yo) || ciclistas.get(yo).sig !== estYo.maillot + estYo.casco) { if (ciclistas.has(yo)) escena.remove(ciclistas.get(yo).G); const c = nuevoCiclista(estYo); c.sig = estYo.maillot + estYo.casco; ciclistas.set(yo, c); }
    const ladoYo = e.ladoYo == null ? -.95 : e.ladoYo;
    moverCiclista(ciclistas.get(yo), e.pos, ladoYo, e.fase || 0, dt, e.v); vistos.add(yo);
    /* los demás */
    const etiquetas = [];
    for (const o of e.otros || []) {
      if (Math.abs(o.d) > 600) continue; const k = clave(o);
      if (!ciclistas.has(k)) ciclistas.set(k, nuevoCiclista({ ...(o.estilo || {}), maillot: o.color, casco: o.casco || (o.estilo || {}).casco, alfa: o.alfa }));
      const c = ciclistas.get(k); moverCiclista(c, e.pos + o.d, o.lado, o.fase || 0, dt, e.v); vistos.add(k);
      if (o.nombre && o.d > -3 && o.d < 220) etiquetas.push({ c, n: o.nombre, fan: o.fantasma, d: o.d });
    }
    ciclistas.forEach((c, k) => { c.G.visible = vistos.has(k); });
    /* quien queda muy cerca de la cámara se difumina para no taparla */
    ciclistas.forEach((c, k) => { if (k === yo || !c.G.visible) return; const dcam = c.G.position.distanceTo(camara.position), a = c.base * lim((dcam - 1.4) / 1.8, 0, 1);
      if (Math.abs(a - c.alfa) > .02) { c.alfa = a; c.mats.forEach(m => { m.transparent = a < 1; m.opacity = a; m.depthWrite = a > .6; m.needsUpdate = true; }); } c.G.visible = a > .02; });
    /* cámara detrás de ti, un poco alta y a la derecha; sigue suave las curvas */
    const p = enRuta(e.pos), dx = Math.sin(p.a), dz = -Math.cos(p.a), nx = Math.cos(p.a), nz = Math.sin(p.a), ay = enRuta(e.pos + 8).y;
    const cp = new THREE.Vector3(p.x + nx * (ladoYo + .55) - dx * 2.9, p.y + 1.65, p.z + nz * (ladoYo + .55) - dz * 2.9), cm = new THREE.Vector3(p.x + nx * (ladoYo + .1) + dx * 7, (p.y + ay) / 2 + .85, p.z + nz * (ladoYo + .1) + dz * 7);
    if (!camPos || camPos.distanceTo(cp) > 30) { camPos = cp.clone(); camMira = cm.clone(); }
    const k = Math.min(1, dt * 5); camPos.lerp(cp, k); camMira.lerp(cm, k);
    camara.position.copy(camPos); camara.lookAt(camMira);
    /* cielo, sol y sombras siguen a la cámara */
    mundo.cielo.position.copy(camara.position); mundo.astro.position.copy(camara.position).addScaledVector(mundo.dirSol, 4200);
    mundo.sol.position.set(p.x, p.y, p.z).addScaledVector(mundo.dirSol, 90); mundo.sol.target.position.set(p.x, p.y, p.z); mundo.sol.target.updateMatrixWorld();
    renderer.render(escena, camara);
    /* posiciones en pantalla para los nombres */
    const out = [];
    for (const l of etiquetas) { _a.copy(l.c.G.position); _a.y += 1.85; _a.project(camara); if (_a.z < 1 && _a.z > -1 && Math.abs(_a.x) < 1.1 && _a.y > -1.1 && _a.y < 1.1) out.push({ X: (_a.x + 1) / 2 * W, Y: (1 - _a.y) / 2 * H, t: l.n, fan: l.fan, d: l.d }); }
    return out;
  }

  return {
    ok: true,
    mundo(R) { construir(R, window.RodilloMotor.TEMAS[R.tema]); camPos = null; },
    dibujar,
  };
}
