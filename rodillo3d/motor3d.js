/* ENDURACE LAB · Motor 3D del rodillo (WebGL con Three.js, licencia MIT, servido desde esta web).
   - Mundo hecho por código a partir del recorrido de motor.js: carretera con curvas y pendiente, terreno con relieve,
     montañas, mar en la costa, árboles y objetos, cielo, sol, niebla y sombras.
   - Ciclistas y bicis en 3D (ruedas, cuadro, bielas, piernas que pedalean) y cámara que te sigue.
   - Encima, en el lienzo 2D: nombres y mapa. Si no hay WebGL, rodillo.js sigue con el dibujo 2D. */
import * as THREE from "/rodillo3d/three.module.min.js";
import { EffectComposer } from "/rodillo3d/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "/rodillo3d/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "/rodillo3d/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "/rodillo3d/jsm/postprocessing/OutputPass.js";
import { Sky } from "/rodillo3d/jsm/objects/Sky.js";

const SEG = 5, EXA = 2.2, ANCHO = 3.6, GIRO = .006, COLA = 300;   /* COLA: la carretera sigue 1,5 km después de la meta */
const lim = (x, a, b) => Math.max(a, Math.min(b, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const ruido = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, y) => ruido(x, y) * .55 + ruido(x * 2.07, y * 2.07) * .3 + ruido(x * 4.3, y * 4.3) * .15;
const RELIEVE = { costa: 30, alpes: 150, campo: 34, desierto: 46, noche: 26 };
/* cielo físico de cada paisaje: altura y dirección del sol, turbidez, dispersión, niebla y exposición */
const CIELOS = { costa: { el: 5, az: 205, turb: 8, ray: 2.4, niebla: "#c9a08e", exp: .78 }, campo: { el: 8, az: 200, turb: 6, ray: 2, niebla: "#c4a58f", exp: .76 },
  desierto: { el: 13, az: 190, turb: 10, ray: 1.2, niebla: "#d6a985", exp: .68 }, alpes: { el: 30, az: 160, turb: 2.2, ray: .9, niebla: "#aebfd2", exp: .66 } };
const VIENTO = { value: 0 };
/* árboles y hierba que se mueven con el viento (en la GPU) */
function viento(mat, f) {
  mat.onBeforeCompile = sh => { sh.uniforms.uT = VIENTO; sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    #else
      vec3 ip = vec3(0.0);
    #endif
    float hg = max(position.y, 0.0);
    transformed.x += sin(uT * 1.7 + ip.x * .13 + ip.z * .07) * ${f.toFixed(3)} * hg;
    transformed.z += cos(uT * 1.3 + ip.z * .11) * ${(f * .6).toFixed(3)} * hg;`); };
  return mat;
}
const UP = new THREE.Vector3(0, 1, 0);
const EN = document.documentElement.lang === "en", T_META = EN ? "FINISH" : "META", T_ESCOBA = EN ? "BROOM WAGON" : "COCHE ESCOBA";

export function crear(lienzo) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" }); } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  const movil = matchMedia("(max-width:900px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, movil ? 1.25 : 1.75));
  renderer.shadowMap.enabled = !movil; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .6;
  /* posprocesado: brillo del sol y las luces, tono de cine y bordes suaves */
  const rtC = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: movil ? 0 : 4 });
  const composer = new EffectComposer(renderer, rtC), pasoEscena = new RenderPass(new THREE.Scene(), null), brillo = new UnrealBloomPass(new THREE.Vector2(256, 256), movil ? .22 : .32, .55, .9);
  composer.addPass(pasoEscena); composer.addPass(brillo); composer.addPass(new OutputPass());
  const pmrem = new THREE.PMREMGenerator(renderer);
  const camara = new THREE.PerspectiveCamera(58, 2, .1, 9000);
  let escena = null, mundo = null, mundoEnv = null, ciclistas = new Map(), camPos = null, camMira = null, camModo = null, publico = null;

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
  /* grano del terreno (multiplica el color de cada zona) */
  function texturaDetalle() {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), im = x.createImageData(256, 256);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const v = 200 + 55 * (fbm(i / 18, j / 18) * .7 + hash(i, j) * .3), o = (j * 256 + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  /* mapa de normales para las olas del mar */
  function texturaOlas() {
    const n = 128, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), im = x.createImageData(n, n);
    const h = (i, j) => Math.sin(i / n * Math.PI * 8 + Math.sin(j / n * Math.PI * 4) * 1.5) * .5 + Math.sin(j / n * Math.PI * 12 + i / n * Math.PI * 2) * .3 + ruido(i / 9, j / 9) * .6;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = h(i + 1, j) - h(i - 1, j), dy = h(i, j + 1) - h(i, j - 1), L = Math.hypot(dx, dy, .5), o = (j * n + i) * 4;
      im.data[o] = (-dx / L * .5 + .5) * 255; im.data[o + 1] = (-dy / L * .5 + .5) * 255; im.data[o + 2] = (.5 / L * .5 + .5) * 255; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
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
    const N = R.N + (R.vuelta ? 0 : COLA), px = new Float32Array(N + 1), py = new Float32Array(N + 1), pz = new Float32Array(N + 1), an = new Float32Array(N + 1);
    let a = 0, x0 = 0, z0 = 0;
    if (R.lazo) for (let k = 0; k <= N; k++) { px[k] = R.lazo.xs[k]; pz[k] = R.lazo.zs[k]; py[k] = 0; an[k] = R.lazo.as[k]; }   /* circuito cerrado */
    else for (let k = 0; k <= N; k++) { px[k] = x0; pz[k] = z0; py[k] = R.vuelta ? 0 : R.y[Math.min(k, R.N)] * EXA; an[k] = a; const c = R.vuelta || k < R.N ? R.c[Math.min(k, R.N - 1)] : 0; a += c * GIRO; x0 += Math.sin(a) * SEG; z0 -= Math.cos(a) * SEG; }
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
    const tv = [], tc = [], ti = [], tuv = [], paso = 2;
    const cSuelo0 = new THREE.Color(T.suelo[0]), cSuelo1 = new THREE.Color(T.suelo[1]), cRoca = new THREE.Color(R.tema === "desierto" ? "#8a4a2a" : "#5c5a57"), cNieve = new THREE.Color("#f2f4f8"), cArena = new THREE.Color("#c9b28a"), tmp = new THREE.Color();
    let filas = 0;
    for (let k = 0; k <= N; k++) {
      const nx = Math.cos(an[k]), nz = Math.sin(an[k]), y = py[k] + .02, v = k * SEG / 24;
      cr.push(px[k] - nx * ANCHO, y, pz[k] - nz * ANCHO, px[k] + nx * ANCHO, y, pz[k] + nz * ANCHO); uv.push(0, v, 1, v);
      cb1.push(px[k] - nx * (ANCHO + .55), y - .005, pz[k] - nz * (ANCHO + .55), px[k] - nx * ANCHO, y, pz[k] - nz * ANCHO);
      cb2.push(px[k] + nx * ANCHO, y, pz[k] + nz * ANCHO, px[k] + nx * (ANCHO + .55), y - .005, pz[k] + nz * (ANCHO + .55)); ub.push(0, k * SEG / 5, 1, k * SEG / 5);
      if (k % paso === 0) {
        for (const dl of cols) {
          const h = terreno(k, dl); tv.push(px[k] + nx * dl, h, pz[k] + nz * dl); tuv.push((px[k] + nx * dl) / 7, (pz[k] + nz * dl) / 7);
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
    const gt = new THREE.BufferGeometry(); gt.setAttribute("position", new THREE.Float32BufferAttribute(tv, 3)); gt.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3)); gt.setAttribute("uv", new THREE.Float32BufferAttribute(tuv, 2)); gt.setIndex(ti); gt.computeVertexNormals();
    const suelo = new THREE.Mesh(gt, new THREE.MeshStandardMaterial({ vertexColors: true, map: texturaDetalle(), roughness: 1, metalness: 0 })); suelo.receiveShadow = true; escena.add(suelo);
    /* límites, suelo lejano, mar y montañas de fondo */
    let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity, mnY = Infinity; for (let k = 0; k <= N; k += 10) { mnX = Math.min(mnX, px[k]); mxX = Math.max(mxX, px[k]); mnZ = Math.min(mnZ, pz[k]); mxZ = Math.max(mxZ, pz[k]); mnY = Math.min(mnY, py[k]); }
    const cxm = (mnX + mxX) / 2, czm = (mnZ + mxZ) / 2, rad = Math.max(mxX - mnX, mxZ - mnZ) / 2 + 400;
    const lejos = new THREE.Mesh(new THREE.CircleGeometry(rad + 4000, 48), new THREE.MeshLambertMaterial({ color: mar ? "#1b3f57" : T.suelo[1] }));
    lejos.rotation.x = -Math.PI / 2; lejos.position.set(cxm, mnY - (mar ? 3 : 8), czm); escena.add(lejos);
    let agua = null; if (mar) { const nm = texturaOlas(); nm.repeat.set(260, 260); agua = new THREE.Mesh(new THREE.CircleGeometry(rad + 3000, 64), new THREE.MeshStandardMaterial({ color: "#174a66", roughness: .06, metalness: .2, normalMap: nm, normalScale: new THREE.Vector2(.5, .5) })); agua.rotation.x = -Math.PI / 2; agua.position.set(cxm, mnY - 2.4, czm); agua.receiveShadow = true; escena.add(agua); }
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
      pino: [[new THREE.CylinderGeometry(.18, .25, 2, 6), MAT("#4a3424"), 0, 1], [new THREE.ConeGeometry(2.2, 4.2, 8), viento(MAT("#1f4a2c"), .03), 0, 3.6], [new THREE.ConeGeometry(1.6, 3.4, 8), viento(MAT("#24563a"), .04), 0, 5.8]],
      arbol: [[new THREE.CylinderGeometry(.22, .3, 2.6, 6), MAT("#4a3424"), 0, 1.3], [new THREE.IcosahedronGeometry(2.4, 1), viento(MAT("#3c5f26"), .045), 0, 4.2], [new THREE.IcosahedronGeometry(1.6, 1), viento(MAT("#4a7030"), .05), .9, 5.4]],
      palmera: [[new THREE.CylinderGeometry(.16, .26, 7.5, 6), MAT("#6b5038"), 0, 3.75], [new THREE.ConeGeometry(2.6, 1.3, 9), viento(MAT("#2d6b45"), .12), 0, 7.6]],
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
        const im = new THREE.InstancedMesh(geo, mat, L.length); im.castShadow = !movil && tipo !== "roca"; im.receiveShadow = false; const varia = mat.color && !mat.map && geo.type !== "CylinderGeometry", cv = new THREE.Color();
        L.forEach((o, n) => { const sx = tipo === "roca" ? o.s * (1 + hash(n, 3)) : o.s; P3.set(o.x + Math.cos(o.r) * ox * o.s, o.y + oy * o.s, o.z + Math.sin(o.r) * ox * o.s); Q.setFromAxisAngle(UP, o.r); S3.set(sx, tipo === "roca" ? o.s * .6 : o.s, sx); M4.compose(P3, Q, S3); im.setMatrixAt(n, M4); if (varia) im.setColorAt(n, cv.copy(mat.color).offsetHSL((hash(n, 7) - .5) * .05, (hash(n, 9) - .5) * .15, (hash(n, 11) - .5) * .14)); });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) { im.instanceColor.needsUpdate = true; mat.color.set("#ffffff"); } escena.add(im);
      });
      if (tipo === "farola") L.forEach(o => brillos.push(new THREE.Vector3(o.x, o.y + 6.5 * o.s, o.z)));
    }
    if (brillos.length) { const tex = texturaBrillo("rgba(255,170,90,1)"); brillos.forEach(p => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 })); sp.position.copy(p); sp.scale.set(7, 7, 1); escena.add(sp); }); }
    /* detalles: hierba y flores junto a la carretera, vallas, pueblos y público en las subidas */
    const lote = (geo, m, lista, color) => { if (!lista.length) return null; const im = new THREE.InstancedMesh(geo, m, lista.length); const cTmp = new THREE.Color();
      lista.forEach((o, n) => { P3.set(o.x, o.y, o.z); Q.setFromAxisAngle(UP, o.r || 0); S3.set(o.sx || 1, o.sy || 1, o.sz || 1); M4.compose(P3, Q, S3); im.setMatrixAt(n, M4); if (color) im.setColorAt(n, cTmp.set(color(o, n))); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; escena.add(im); return im; };
    const enLado = (k, dl, y0) => { const kk = lim(Math.round(k), 0, N); return { x: px[kk] + Math.cos(an[kk]) * dl, z: pz[kk] + Math.sin(an[kk]) * dl, y: y0 == null ? terreno(kk, dl) : y0, kk }; };
    const tema = R.tema, denso = movil ? 2 : 4;
    const verdes = { costa: ["#3c6b3e", "#4c7a3a", "#2f5a3a"], alpes: ["#3c6b2e", "#4f7f36", "#2e5a28"], campo: ["#5a7a2a", "#6d8a30", "#48682a"], desierto: ["#8a6a3a", "#7a5a30", "#9a7a4a"], noche: ["#1f3326", "#243a2c", "#1a2b20"] }[tema] || ["#4c7a3a"];
    const hierba = [], flores = [];
    for (let k = 0; k < N; k++) for (let n = 0; n < denso; n++) { const lado = rnd() < .5 ? -1 : 1; if (mar && lado < 0 && rnd() < .8) continue; const dl = lado * (ANCHO + 1 + rnd() ** 1.4 * 22), o = enLado(k + rnd(), dl); o.r = rnd() * 6; o.sx = o.sz = .7 + rnd() * .9; o.sy = .6 + rnd() * 1.1; hierba.push(o);
      if (tema !== "desierto" && tema !== "noche" && rnd() < .35) { const f = enLado(k + rnd(), lado * (ANCHO + 1.5 + rnd() * 14)); f.sx = f.sy = f.sz = .6 + rnd() * .6; f.y += .25; flores.push(f); } }
    lote(new THREE.ConeGeometry(.16, .42, 4), viento(new THREE.MeshLambertMaterial({ flatShading: true }), .35), hierba, () => verdes[Math.floor(rnd() * verdes.length)]);
    const tonosFlor = { costa: ["#f2a7c3", "#ffffff", "#f6d36b"], alpes: ["#ffffff", "#b49ce0", "#f6d36b"], campo: ["#f6d36b", "#ffffff", "#e0566b", "#b49ce0"] }[tema] || ["#ffffff"];
    lote(new THREE.IcosahedronGeometry(.07, 0), new THREE.MeshLambertMaterial({ flatShading: true }), flores, () => tonosFlor[Math.floor(rnd() * tonosFlor.length)]);
    /* vallas de madera en tramos del campo y la montaña */
    if (tema === "campo" || tema === "alpes") { const postes = [], tablas = [];
      for (let k = 30; k < N - 40; k += 160 + Math.floor(rnd() * 200)) { const lado = rnd() < .5 ? -1 : 1, largo = 40 + Math.floor(rnd() * 50);
        for (let j = 0; j < largo; j++) { const o = enLado(k + j, lado * (ANCHO + 2.6)); o.sx = o.sz = 1; postes.push(o);
          if (j < largo - 1) { const o2 = enLado(k + j + 1, lado * (ANCHO + 2.6)), t = { x: (o.x + o2.x) / 2, z: (o.z + o2.z) / 2, y: (o.y + o2.y) / 2 + .75, r: -an[o.kk] + Math.PI / 2, sx: SEG, sy: 1, sz: 1 }; tablas.push(t, { ...t, y: t.y - .35 }); } } }
      lote(new THREE.BoxGeometry(.1, 1.1, .1).translate(0, .55, 0), MAT("#6b4f35"), postes); lote(new THREE.BoxGeometry(1, .08, .04), MAT("#7a5a3d"), tablas); }
    /* pueblos: casas a los lados (y edificios con ventanas encendidas de noche) */
    const PAREDES = { costa: ["#f3efe6", "#ece3d2", "#f6f1e8"], campo: ["#e8dcc0", "#d9c9a8", "#efe6d2"], alpes: ["#7a5a3d", "#6b4f35", "#8a6a48"], desierto: ["#c9905e", "#b9804e", "#d6a070"], noche: ["#2a2c36", "#24262f", "#30323d"] }[tema];
    const TEJADOS = { costa: ["#c4632f", "#b8572a"], campo: ["#a3402a", "#8f3a26"], alpes: ["#3a3b42", "#2c2d33"], desierto: ["#a8703f"], noche: ["#1c1d22"] }[tema];
    const casas = [], tejados = [];
    for (let v = 0; v < (tema === "noche" ? 6 : 4); v++) { const k0 = Math.floor(N * (.1 + .8 * rnd())), n = 6 + Math.floor(rnd() * 8);
      for (let j = 0; j < n; j++) { const lado = mar ? 1 : (rnd() < .5 ? -1 : 1), dl = lado * (ANCHO + 9 + rnd() * 30), o = enLado(k0 + j * (3 + rnd() * 3), dl), alto = tema === "noche" ? 9 + rnd() * 22 : 3.2 + rnd() * 2.4, ancho = tema === "noche" ? 8 + rnd() * 8 : 5 + rnd() * 4;
        o.r = -an[o.kk] + (rnd() - .5) * .3; o.sx = ancho; o.sy = alto; o.sz = ancho * (.7 + rnd() * .5); casas.push(o);
        if (tema !== "noche") tejados.push({ ...o, y: o.y + alto, sx: o.sx * .78, sy: 1.6 + rnd() * 1.4, sz: o.sz * .78, r: o.r + Math.PI / 4 }); } }
    const geoCasa = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
    if (tema === "noche") { const c = document.createElement("canvas"); c.width = 64; c.height = 128; const x = c.getContext("2d"); x.fillStyle = "#1a1b22"; x.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) { x.fillStyle = Math.random() < .55 ? `rgba(255,${180 + Math.random() * 60},${110 + Math.random() * 60},.95)` : "#262833"; x.fillRect(5 + i * 15, 6 + j * 12, 9, 7); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      lote(geoCasa, new THREE.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: .9 }), casas); }
    else { lote(geoCasa, new THREE.MeshLambertMaterial({ flatShading: true }), casas, () => PAREDES[Math.floor(rnd() * PAREDES.length)]);
      lote(new THREE.ConeGeometry(.75, 1, 4).translate(0, .5, 0), new THREE.MeshLambertMaterial({ flatShading: true }), tejados, () => TEJADOS[Math.floor(rnd() * TEJADOS.length)]); }
    /* público animando en la parte final de cada subida */
    const gente = [];
    /* en un puerto de verdad, solo en el último kilómetro y medio (si no, serían miles) */
    for (const t of R.tramos || []) if (t.tipo === "subida") { const k1 = Math.round(t.fin / SEG), k0 = Math.max(Math.round((t.ini + (t.fin - t.ini) * .45) / SEG), k1 - (t.todo ? 1500 : 4000) / SEG);
      for (let k = k0; k < k1; k += 1 + Math.floor(rnd() * 2)) for (const lado of [-1, 1]) if (rnd() < .7) { const o = enLado(k + rnd(), lado * (ANCHO + 1.1 + rnd() * 2.2)); o.f = rnd() * 6; o.salta = rnd() < .45; o.nx = Math.cos(an[o.kk]); o.nz = Math.sin(an[o.kk]); gente.push(o); } }
    if (gente.length) { const COLS = ["#ff5b1f", "#2f6fd6", "#f2c14e", "#3fb27f", "#e0566b", "#f3f1ec", "#9b6bd6", "#1c1d22"], PIELES = ["#f1c9a5", "#e0ac84", "#c68a62", "#9a6440"], PANT = ["#22324d", "#2b2c31", "#3d3a36", "#4a5a3a"];
      gente.forEach(o => { o.cam = COLS[Math.floor(rnd() * COLS.length)]; o.piel = PIELES[Math.floor(rnd() * PIELES.length)]; o.pant = PANT[Math.floor(rnd() * PANT.length)]; });
      const dos = l => l.flatMap(o => [o, o]), M = () => new THREE.MeshLambertMaterial();
      const piernas = lote(new THREE.CapsuleGeometry(.075, .68, 4, 8).translate(0, .42, 0), M(), dos(gente), o => o.pant);
      const cuerpos = lote(new THREE.CapsuleGeometry(.19, .4, 4, 10), M(), gente, o => o.cam);
      const cabezas = lote(new THREE.SphereGeometry(.12, 12, 10), M(), gente, o => o.piel);
      const brazos = lote(new THREE.CapsuleGeometry(.05, .5, 4, 6).translate(0, -.3, 0), M(), dos(gente), o => o.piel);
      publico = { gente, piernas, cuerpos, cabezas, brazos, quieto: false };
    } else publico = null;

    /* arcos de los tramos y la meta */
    for (const o of R.obj) if (o.tipo === "arco" || o.tipo === "meta") {
      const k = lim(o.i, 0, N), nx = Math.cos(an[k]), nz = Math.sin(an[k]), color = o.tipo === "meta" ? "#ff5b1f" : o.color, g = new THREE.Group();
      [-1, 1].forEach(l => { const p = new THREE.Mesh(new THREE.BoxGeometry(.25, 5.2, .25), MAT("#e9e5dc")); p.position.set(l * (ANCHO + .7), 2.6, 0); g.add(p); });
      const ban = new THREE.Mesh(new THREE.BoxGeometry(2 * (ANCHO + .7), 1.1, .2), [MAT(color), MAT(color), MAT(color), MAT(color), new THREE.MeshBasicMaterial({ map: texturaTexto(o.tipo === "meta" ? T_META : o.texto, color) }), new THREE.MeshBasicMaterial({ map: texturaTexto(o.tipo === "meta" ? T_META : o.texto, color) })]);
      ban.position.y = 5.3; g.add(ban); g.position.set(px[k], py[k], pz[k]); g.rotation.y = -an[k]; escena.add(g);
    }
    /* cielo, sol, luces y niebla */
    const noche = R.tema === "noche", C = CIELOS[R.tema];
    const dirSol = new THREE.Vector3(); if (C) dirSol.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - C.el), THREE.MathUtils.degToRad(C.az)); else dirSol.set(-.45, .55, -.8).normalize();
    let cielo, astro = null;
    if (C) {   /* cielo con dispersión atmosférica real */
      const ponerCielo = sky => { const u = sky.material.uniforms; u.turbidity.value = C.turb; u.rayleigh.value = C.ray; u.mieCoefficient.value = .005; u.mieDirectionalG.value = .82; u.sunPosition.value.copy(dirSol); return sky; };
      cielo = ponerCielo(new Sky()); cielo.scale.setScalar(4500); escena.add(cielo);
      const env = new THREE.Scene(), sk2 = ponerCielo(new Sky()); sk2.scale.setScalar(900); env.add(sk2);
      if (mundoEnv) mundoEnv.dispose(); mundoEnv = pmrem.fromScene(env, 0, .5, 2000); escena.environment = mundoEnv.texture; sk2.geometry.dispose(); sk2.material.dispose();
      renderer.toneMappingExposure = C.exp;
    } else {   /* noche: cúpula oscura, estrellas y luna */
      cielo = new THREE.Mesh(new THREE.SphereGeometry(6000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { arriba: { value: new THREE.Color(T.cielo[0]) }, abajo: { value: new THREE.Color(T.cielo[1]) } },
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform vec3 arriba; uniform vec3 abajo; varying vec3 vP; float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } void main(){ float h = vP.y; vec3 c = mix(abajo, arriba, pow(clamp(h * 1.5, 0.0, 1.0), .6)); vec3 q = floor(vP * 420.0); float e = step(.9975, h1(q)) * smoothstep(.05, .3, h); gl_FragColor = vec4(c + e * .9, 1.0); \n#include <colorspace_fragment>\n }" }));
      cielo.renderOrder = -1; escena.add(cielo);
      astro = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaBrillo(T.luna || "#ffffff"), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); astro.scale.set(700, 700, 1); escena.add(astro);
      if (mundoEnv) { mundoEnv.dispose(); mundoEnv = null; } escena.environment = null; renderer.toneMappingExposure = 1.15;
    }
    escena.add(new THREE.HemisphereLight(noche ? "#3a3f66" : "#ffffff", noche ? "#0c0d12" : T.suelo[0], noche ? .7 : .75));
    const sol = new THREE.DirectionalLight(noche ? "#9fb0ff" : (T.sol || "#ffffff"), noche ? .7 : 3.2);
    sol.castShadow = !movil; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
    escena.add(sol); escena.add(sol.target);
    escena.fog = new THREE.Fog(C ? C.niebla : T.niebla, C ? 220 : 140, noche ? 900 : 3200);
    mundo = { R, T, N, px, py, pz, an, cielo, astro, sol, dirSol, agua };
  }

  function liberar() {
    escena.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    ciclistas = new Map(); escena = null; mundo = null; publico = null; furgo = null;
  }

  /* Punto del recorrido a d metros: posición, rumbo y pendiente */
  function enRuta(d) {
    const W = mundo, L = W.N * SEG; if (W.R.vuelta) d = ((d % L) + L) % L; else d = lim(d, 0, L - .01);
    const f = d / SEG, i = Math.min(W.N - 1, Math.floor(f)), t = f - i;
    const x = W.px[i] + (W.px[i + 1] - W.px[i]) * t, y = W.py[i] + (W.py[i + 1] - W.py[i]) * t, z = W.pz[i] + (W.pz[i + 1] - W.pz[i]) * t, a = W.an[i] + (W.an[i + 1] - W.an[i]) * t;
    return { x, y, z, a, g: (W.py[i + 1] - W.py[i]) / SEG / EXA };
  }

  /* ---------- Ciclista y bici en 3D (adelante = +z en su sistema) ---------- */
  const CIL = new THREE.CylinderGeometry(1, 1, 1, 12), CILT = new THREE.CylinderGeometry(.72, 1, 1, 12), ESF = new THREE.SphereGeometry(1, 16, 12);
  const CUBIERTA = new THREE.TorusGeometry(.335, .02, 8, 40), LLANTA = new THREE.TorusGeometry(.298, .03, 6, 40), BUJE = new THREE.CylinderGeometry(.022, .022, .1, 10), PLATO = new THREE.CylinderGeometry(.105, .105, .008, 28);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function entre(m, a, b, r) { _a.copy(b).sub(a); const L = _a.length(); m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(r, L, r); m.quaternion.setFromUnitVectors(UP, _a.normalize()); }
  const CADERA = V(0, .97, -.22);   /* el cuerpo gira un poco sobre la cadera al apretar */
  function nuevoCiclista(o) {
    const transp = o.alfa != null && o.alfa < 1, mats = [], base = transp ? o.alfa : 1;
    const mat = (c, r = .6, m = 0) => { const x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, transparent: transp, opacity: base }); mats.push(x); return x; };
    const mMai = mat(o.maillot || "#ff5b1f", .5), mAc = mat(o.acento || "#0b0b0d", .5), mCul = mat(o.culote || "#141518", .45), mPiel = mat(o.piel || "#d9a882", .65), mCas = mat(o.casco || "#f3f1ec", .3);
    const mBici = mat(o.bici || "#26272c", .28, .55), mCarb = mat("#18191d", .35, .35), mGoma = mat("#0d0e11", .9), mMetal = mat("#a3a8b0", .28, .85), mCal = mat(o.calcetin || "#f3f1ec"), mZap = mat(o.zapatilla || "#f3f1ec", .35);
    const mGuante = mat("#1a1b1f", .6), mGafa = mat("#0b0b0d", .12, .7), mBidon = mat(o.acento && o.acento !== "#0b0b0d" ? o.acento : "#e9e5dc", .4);
    const G = new THREE.Group(), bici = new THREE.Group(), cuerpo = new THREE.Group(); G.add(bici); cuerpo.position.copy(CADERA); bici.add(cuerpo);
    const sombraOn = !movil && !transp;
    const en = (padre, geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = sombraOn; padre.add(x); return x; };
    const pieza = (geo, m) => en(bici, geo, m), parte = (geo, m) => en(cuerpo, geo, m), rel = v => v.clone().sub(CADERA);
    const bola = (padre, m, p, r) => { const x = en(padre, ESF, m); x.position.copy(p); x.scale.setScalar(r); return x; };
    /* ruedas de perfil: cubierta, llanta alta de carbono, buje y radios */
    const RA = V(0, .34, -.5), FA = V(0, .34, .5), BB = V(0, .29, -.09), SC = V(0, .79, -.21), HT = V(0, .86, .4), HB = V(0, .66, .45);
    const ruedas = [RA, FA].map(c => { const g = new THREE.Group(); g.position.copy(c);
      const t = new THREE.Mesh(CUBIERTA, mGoma), l = new THREE.Mesh(LLANTA, mCarb), b = new THREE.Mesh(BUJE, mMetal); t.rotation.y = l.rotation.y = Math.PI / 2; b.rotation.z = Math.PI / 2; t.castShadow = sombraOn; g.add(t, l, b);
      for (let k = 0; k < 12; k++) { const r = new THREE.Mesh(CIL, mMetal); r.scale.set(.003, .27, .003); r.position.set(0, Math.cos(k / 12 * Math.PI * 2) * .135, Math.sin(k / 12 * Math.PI * 2) * .135); r.rotation.x = k / 12 * Math.PI * 2; g.add(r); }
      bici.add(g); return g; });
    /* cuadro aero, horquilla, bidón, plato, tija, sillín y manillar */
    [[RA, BB, .017], [RA, SC, .015], [BB, SC, .026], [SC, HT, .024], [BB, HB, .03], [HT, HB, .028]].forEach(([a, b, r]) => entre(pieza(CIL, mBici), a, b, r));
    [-1, 1].forEach(l => { entre(pieza(CIL, mBici), V(l * .045, .34, -.5), V(l * .02, .29, -.09), .011); entre(pieza(CIL, mBici), V(l * .045, .34, -.5), V(l * .02, .78, -.2), .01); entre(pieza(CILT, mBici), V(l * .045, .35, .5), V(l * .03, .66, .45), .016); });
    const bid = pieza(CIL, mBidon); entre(bid, V(0, .44, .08), V(0, .56, .22), .036); bid.position.y += .045;
    const plato = pieza(PLATO, mMetal); plato.position.set(.065, BB.y, BB.z); plato.rotation.z = Math.PI / 2;
    entre(pieza(CIL, mMetal), V(.07, BB.y, BB.z), V(.07, .34, -.5), .006);   /* cadena */
    entre(pieza(CIL, mCarb), SC, V(0, .92, -.23), .014);
    const sillin = pieza(new THREE.BoxGeometry(.14, .035, .2), mGoma); sillin.position.set(0, .935, -.24);
    const punta = pieza(new THREE.BoxGeometry(.06, .03, .12), mGoma); punta.position.set(0, .932, -.09);
    entre(pieza(CIL, mCarb), HT, V(0, .95, .47), .016);   /* potencia */
    entre(pieza(CIL, mGoma), V(-.21, .95, .47), V(.21, .95, .47), .016);
    [-1, 1].forEach(l => { entre(pieza(CIL, mGoma), V(l * .21, .95, .47), V(l * .21, .93, .55), .016); const maneta = pieza(new THREE.BoxGeometry(.035, .06, .05), mCarb); maneta.position.set(l * .21, .95, .56);
      entre(pieza(CIL, mGoma), V(l * .21, .93, .56), V(l * .21, .84, .53), .015); entre(pieza(CIL, mGoma), V(l * .21, .84, .53), V(l * .21, .82, .45), .015); });
    /* piernas (siguen a los pedales) */
    const biela = [pieza(CIL, mMetal), pieza(CIL, mMetal)], muslo = [pieza(CILT, mCul), pieza(CILT, mCul)], gemelo = [pieza(CILT, mPiel), pieza(CILT, mPiel)], calc = [pieza(CIL, mCal), pieza(CIL, mCal)];
    const zapa = [pieza(ESF, mZap), pieza(ESF, mZap)], rodilla = [bola(bici, mPiel, V(), .052), bola(bici, mPiel, V(), .052)], tobillo = [bola(bici, mCal, V(), .04), bola(bici, mCal, V(), .04)];
    [-1, 1].forEach(l => bola(bici, mCul, V(l * .085, .97, -.23), .085));
    /* cuerpo: culote, espalda, hombros, brazos doblados con guantes, cuello y casco con gafas */
    const glut = parte(ESF, mCul); glut.position.copy(rel(V(0, 1.0, -.22))); glut.scale.set(.17, .12, .15);
    const espalda = parte(new THREE.CapsuleGeometry(.16, .32, 8, 16), mMai); entre(espalda, rel(V(0, 1.02, -.2)), rel(V(0, 1.33, .15)), 1); espalda.scale.set(1.28, 1, .82);
    if (o.diseno === "franja" || o.diseno === "rayas") { const b = parte(new THREE.CapsuleGeometry(.162, o.diseno === "franja" ? .05 : .02, 6, 16), mAc); entre(b, rel(V(0, 1.16, -.04)), rel(V(0, 1.2, 0)), 1); b.scale.set(1.3, 1, .84); }
    if (o.diseno === "lateral") [-1, 1].forEach(l => { const b = parte(new THREE.CapsuleGeometry(.05, .3, 6, 10), mAc); entre(b, rel(V(l * .16, 1.04, -.18)), rel(V(l * .19, 1.31, .13)), 1); });
    if (o.diseno === "cuello") { const b = parte(ESF, mAc); b.position.copy(rel(V(0, 1.38, .18))); b.scale.set(.1, .05, .09); }
    [-1, 1].forEach(l => { const S = V(l * .2, 1.33, .13), E = V(l * .25, 1.13, .3), M = V(l * .21, .97, .55);
      bola(cuerpo, mMai, rel(S), .075); entre(parte(CILT, mMai), rel(E), rel(S), .055); bola(cuerpo, mPiel, rel(E), .042); entre(parte(CILT, mPiel), rel(M), rel(E), .042); bola(cuerpo, mGuante, rel(M), .045); });
    entre(parte(CIL, mPiel), rel(V(0, 1.37, .2)), rel(V(0, 1.44, .27)), .048);
    bola(cuerpo, mPiel, rel(V(0, 1.45, .33)), .085);
    const casco = parte(ESF, mCas); casco.position.copy(rel(V(0, 1.5, .29))); casco.scale.set(.14, .11, .175);
    const cola = parte(new THREE.ConeGeometry(.07, .12, 8), mCas); cola.position.copy(rel(V(0, 1.5, .1))); cola.rotation.x = -Math.PI / 2 - .3;
    for (const x of [-.055, 0, .055]) { const v = parte(new THREE.BoxGeometry(.014, .01, .16), mGafa); v.position.copy(rel(V(x, 1.604, .29))); }
    const gafas = parte(new THREE.BoxGeometry(.17, .04, .03), mGafa); gafas.position.copy(rel(V(0, 1.46, .41)));
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: transp ? .12 : .3, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.scale.set(.38, 1.05, 1); sombra.position.y = .015; G.add(sombra);
    escena.add(G);
    return { G, bici, cuerpo, ruedas, plato, biela, muslo, gemelo, calc, zapa, rodilla, tobillo, BB, giro: 0, mats, base, alfa: base, esfuerzo: o.esfuerzo || 1 };
  }
  const H3 = new THREE.Vector3(), F3 = new THREE.Vector3(), K3 = new THREE.Vector3(), A3 = new THREE.Vector3();
  function moverCiclista(c, d, lado, fase, dt, v, esfuerzo) {
    const p = enRuta(d), nx = Math.cos(p.a), nz = Math.sin(p.a);
    c.G.position.set(p.x + nx * lado, p.y + .02, p.z + nz * lado); c.G.rotation.y = Math.PI - p.a; c.bici.rotation.x = -Math.atan(p.g * EXA * .6);
    c.giro += (v || 0) * dt / .335; c.ruedas.forEach(r => { r.rotation.x = c.giro; }); c.plato.rotation.x = fase;
    const ef = esfuerzo || c.esfuerzo || 1; c.cuerpo.rotation.z = Math.sin(fase) * .03 * ef; c.cuerpo.rotation.x = -Math.min(.08, Math.max(0, p.g) * .8);
    [-1, 1].forEach((l, k) => {
      const a = fase + (k ? Math.PI : 0); F3.set(l * .1, c.BB.y - .17 * Math.cos(a), c.BB.z + .17 * Math.sin(a)); H3.set(l * .085, .97, -.23);
      const dy = F3.y - H3.y, dz = F3.z - H3.z, dd = Math.hypot(dy, dz), L = .46, h = Math.sqrt(Math.max(0, L * L - (dd / 2) ** 2));
      K3.set(l * .105, (H3.y + F3.y) / 2 + dz / dd * h, (H3.z + F3.z) / 2 - dy / dd * h);
      entre(c.biela[k], c.BB, F3, .011); entre(c.muslo[k], K3, H3, .085); c.rodilla[k].position.copy(K3);
      A3.set(F3.x, F3.y + .09, F3.z - .03); entre(c.gemelo[k], A3, K3, .06); c.tobillo[k].position.copy(A3);
      _b.set(F3.x, F3.y + .035, F3.z - .01); entre(c.calc[k], _b, A3, .043);
      c.zapa[k].position.set(F3.x, F3.y + .015, F3.z + .03); c.zapa[k].scale.set(.045, .038, .13);
    });
  }

  /* ---------- El coche escoba: una furgoneta con dos escobas en el techo (adelante = +z) ---------- */
  let furgo = null;
  function nuevaFurgo() {
    const G = new THREE.Group(), m = (c, r = .5, k = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), caja = (w, h, l, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); o.position.set(x, y, z); o.castShadow = !movil; G.add(o); return o; };
    const blanco = m("#f3f1ec", .35, .1), oscuro = m("#141a22", .12, .5), naranja = m("#ff5b1f", .45), negro = m("#101114", .85), rojo = new THREE.MeshBasicMaterial({ color: "#d8271c" }), palo = m("#b98a4a", .8), paja = m("#d8b070", .95);
    caja(2, 1.75, 3.7, blanco, 0, 1.32, -.35); caja(1.94, .85, 1.15, blanco, 0, .87, 2.02); caja(1.72, .74, .1, oscuro, 0, 1.68, 1.5).rotation.x = -.28;
    caja(2.03, .34, 3.72, naranja, 0, 1.1, -.35); caja(.78, .56, .06, oscuro, -.45, 1.78, -2.2); caja(.78, .56, .06, oscuro, .45, 1.78, -2.2);
    caja(.17, .4, .06, rojo, -.89, .86, -2.21); caja(.17, .4, .06, rojo, .89, .86, -2.21); caja(2.04, .5, 1.1, oscuro, 0, 1.75, .85);
    const rot = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .3), new THREE.MeshBasicMaterial({ map: texturaTexto(T_ESCOBA, "#ff5b1f") })); rot.position.set(0, 1.1, -2.215); rot.rotation.y = Math.PI; G.add(rot);
    [[-.92, 1.75], [.92, 1.75], [-.92, -1.45], [.92, -1.45]].forEach(([x, z]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .24, 18), negro); r.rotation.z = Math.PI / 2; r.position.set(x, .36, z); r.castShadow = !movil; G.add(r); });
    [-1, 1].forEach(l => { const e = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 6), palo), b = new THREE.Mesh(new THREE.ConeGeometry(.24, .55, 8), paja); a.position.y = .5; b.position.y = 1.2; b.rotation.x = Math.PI; e.add(a, b); e.position.set(l * .75, 2.18, -1.9); e.rotation.z = -l * .28; G.add(e); });
    const luces = [-1, 1].map(l => { const x = new THREE.Mesh(new THREE.BoxGeometry(.42, .16, .2), new THREE.MeshBasicMaterial({ color: "#ffb400" })); x.position.set(l * .26, 2.29, .4); G.add(x); return x; });
    escena.add(G); return { G, luces };
  }
  function moverFurgo(pos, o) {
    if (!o || Math.abs(o.d) > 900) { if (furgo) furgo.G.visible = false; return; }
    if (!furgo) furgo = nuevaFurgo(); const p = enRuta(pos + o.d), nx = Math.cos(p.a), nz = Math.sin(p.a);
    furgo.G.visible = true; furgo.G.position.set(p.x + nx * o.lado, p.y, p.z + nz * o.lado); furgo.G.rotation.set(0, 0, 0); furgo.G.rotateY(Math.PI - p.a); furgo.G.rotateX(-Math.atan(p.g * EXA * .6));
    const on = Math.floor(performance.now() / 260) % 2; furgo.luces.forEach((l, k) => l.material.color.set(k === on ? "#ffc21a" : "#5a4210"));
  }

  /* ---------- Dibujar ---------- */
  function dibujar(e) {
    if (!mundo) return null;
    const W = lienzo.clientWidth, H = lienzo.clientHeight; if (!W || !H) return null;
    if (lienzo.width !== Math.round(W * renderer.getPixelRatio()) || lienzo.height !== Math.round(H * renderer.getPixelRatio())) { renderer.setSize(W, H, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, H); camara.aspect = W / H; camara.updateProjectionMatrix(); }
    if (!mundo.R.vuelta) e = { ...e, pos: Math.min(e.pos, (mundo.N - 64) * SEG) };
    const dt = e.dt || .016, vistos = new Set();
    /* tú */
    const yo = "__yo", estYo = { ...(e.yo || {}), diseno: "lateral", acento: "#0b0b0d", bici: "#1c1d22", maillot: (e.yo && e.yo.maillot) || "#ff5b1f" };
    const clave = o => o.nombre + "|" + (o.alfa || 1);
    if (!ciclistas.has(yo) || ciclistas.get(yo).sig !== estYo.maillot + estYo.casco) { if (ciclistas.has(yo)) escena.remove(ciclistas.get(yo).G); const c = nuevoCiclista(estYo); c.sig = estYo.maillot + estYo.casco; ciclistas.set(yo, c); }
    const ladoYo = e.ladoYo == null ? -.95 : e.ladoYo;
    moverCiclista(ciclistas.get(yo), e.pos, ladoYo, e.fase || 0, dt, e.v, (e.yo && e.yo.esfuerzo) || 1); vistos.add(yo);
    /* los demás */
    const etiquetas = [];
    for (const o of e.otros || []) {
      if (Math.abs(o.d) > 600) continue; const k = clave(o);
      if (!ciclistas.has(k)) ciclistas.set(k, nuevoCiclista({ ...(o.estilo || {}), maillot: o.color, casco: o.casco || (o.estilo || {}).casco, alfa: o.alfa }));
      const c = ciclistas.get(k); moverCiclista(c, e.pos + o.d, o.lado, o.fase || 0, dt, e.v); vistos.add(k);
      if (o.nombre && o.d > -3 && o.d < 220) etiquetas.push({ c, n: o.nombre, fan: o.fantasma, real: o.real, d: o.d });
    }
    ciclistas.forEach((c, k) => { c.G.visible = vistos.has(k); });
    moverFurgo(e.pos, e.escoba);
    /* quien queda muy cerca de la cámara se difumina para no taparla */
    ciclistas.forEach((c, k) => { if (k === yo || !c.G.visible) return; const dcam = c.G.position.distanceTo(camara.position), a = c.base * lim((dcam - 1.4) / 1.8, 0, 1);
      if (Math.abs(a - c.alfa) > .02) { c.alfa = a; c.mats.forEach(m => { m.transparent = a < 1; m.opacity = a; m.depthWrite = a > .6; m.needsUpdate = true; }); } c.G.visible = a > .02; });
    /* cámara detrás de ti, un poco alta y a la derecha; sigue suave las curvas */
    const p = enRuta(e.pos), dx = Math.sin(p.a), dz = -Math.cos(p.a), nx = Math.cos(p.a), nz = Math.sin(p.a), ay = enRuta(e.pos + 8).y;
    const CAMS = { detras: [-2.9, 1.65, .55, 7, .85, .1], cerca: [-1.75, 1.2, .38, 5, .95, .05], lateral: [.35, 1.15, 3.1, 1.2, .95, 0], alta: [-7.5, 5.8, .3, 11, .6, 0] }, cc = CAMS[e.camara] || CAMS.detras;
    const bote = Math.sin((e.fase || 0) * 2) * .012 * ((e.yo && e.yo.esfuerzo) || 1) + (Math.random() - .5) * .004 * Math.min(1, (e.v || 0) / 10);
    const cp = new THREE.Vector3(p.x + nx * (ladoYo + cc[2]) + dx * cc[0], p.y + cc[1] + bote, p.z + nz * (ladoYo + cc[2]) + dz * cc[0]), cm = new THREE.Vector3(p.x + nx * (ladoYo + cc[5]) + dx * cc[3], (p.y + ay) / 2 + cc[4], p.z + nz * (ladoYo + cc[5]) + dz * cc[3]);
    const fov = 56 + lim((e.v || 0) * .3, 0, 12); if (Math.abs(camara.fov - fov) > .05) { camara.fov += (fov - camara.fov) * Math.min(1, dt * 2); camara.updateProjectionMatrix(); }
    if (camModo !== e.camara) { camModo = e.camara; camPos = null; }
    if (!camPos || camPos.distanceTo(cp) > 30) { camPos = cp.clone(); camMira = cm.clone(); }
    const k = Math.min(1, dt * 5); camPos.lerp(cp, k); camMira.lerp(cm, k);
    camara.position.copy(camPos); camara.lookAt(camMira);
    /* cielo, sol y sombras siguen a la cámara */
    mundo.cielo.position.copy(camara.position); if (mundo.astro) mundo.astro.position.copy(camara.position).addScaledVector(mundo.dirSol, 4200);
    VIENTO.value = performance.now() / 1000; if (mundo.agua) { const m = mundo.agua.material.normalMap; m.offset.x = VIENTO.value * .004; m.offset.y = VIENTO.value * .0025; }
    mundo.sol.position.set(p.x, p.y, p.z).addScaledVector(mundo.dirSol, 90); mundo.sol.target.position.set(p.x, p.y, p.z); mundo.sol.target.updateMatrixWorld();
    if (publico) {   /* el público cercano salta y levanta los brazos */
      const t = performance.now() / 1000, cerca = 90 * 90, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(1, 1, 1), P3 = new THREE.Vector3(), eje = new THREE.Vector3();
      publico.gente.forEach((o, n) => {
        const dx2 = o.x - camara.position.x, dz2 = o.z - camara.position.z, cerc = dx2 * dx2 + dz2 * dz2 < cerca, anima = o.salta && cerc, y = anima ? Math.abs(Math.sin(t * 6 + o.f)) * .22 : 0, gira = Math.atan2(-o.nz, -o.nx);
        Q.setFromAxisAngle(UP, gira);
        [-1, 1].forEach((l, j) => { P3.set(o.x + o.nz * l * .1, o.y + y, o.z - o.nx * l * .1); M4.compose(P3, Q, S3); publico.piernas.setMatrixAt(n * 2 + j, M4); });
        P3.set(o.x, o.y + y + 1.2, o.z); M4.compose(P3, Q, S3); publico.cuerpos.setMatrixAt(n, M4);
        P3.y += .5; M4.compose(P3, Q, S3); publico.cabezas.setMatrixAt(n, M4);
        [-1, 1].forEach((l, j) => { const ang = anima ? Math.PI - .35 + Math.sin(t * 8 + o.f + l) * .3 : .12; eje.set(o.nx, 0, o.nz); const qa = new THREE.Quaternion().setFromAxisAngle(_b.set(-o.nz, 0, o.nx), l * ang);
          P3.set(o.x + o.nz * l * .23, o.y + y + 1.45, o.z - o.nx * l * .23); M4.compose(P3, qa, S3); publico.brazos.setMatrixAt(n * 2 + j, M4); });
      });
      ["piernas", "cuerpos", "cabezas", "brazos"].forEach(k => { publico[k].instanceMatrix.needsUpdate = true; });
    }
    pasoEscena.scene = escena; pasoEscena.camera = camara; composer.render(dt);
    /* posiciones en pantalla para los nombres */
    const out = [];
    for (const l of etiquetas) { _a.copy(l.c.G.position); _a.y += 1.85; _a.project(camara); if (_a.z < 1 && _a.z > -1 && Math.abs(_a.x) < 1.1 && _a.y > -1.1 && _a.y < 1.1) out.push({ X: (_a.x + 1) / 2 * W, Y: (1 - _a.y) / 2 * H, t: l.n, fan: l.fan, real: l.real, d: l.d }); }
    return out;
  }

  return {
    ok: true,
    mundo(R) { construir(R, window.RodilloMotor.TEMAS[R.tema]); camPos = null; },
    dibujar,
  };
}
