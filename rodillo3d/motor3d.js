/* ENDURACE LAB · Motor 3D del rodillo (WebGL con Three.js, licencia MIT, servido desde esta web).
   - Mundo hecho por código a partir del recorrido de motor.js: carretera, laderas, bosque, pueblos, montañas, nubes y mar.
   - Ciclistas, bicis y público: ciclista.js y ciclistas.bin.
   - Encima, en el lienzo 2D: nombres y mapa. Si no hay WebGL, rodillo.js sigue con el dibujo 2D. */
import * as THREE from "/rodillo3d/three.module.min.js";
import { EffectComposer } from "/rodillo3d/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "/rodillo3d/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "/rodillo3d/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "/rodillo3d/jsm/postprocessing/OutputPass.js";
import { cargarModelo, fabrica } from "/rodillo3d/ciclista.js?v=2";
import { crearPaisaje } from "/rodillo3d/paisaje.js?v=3";

const MODELO = await cargarModelo("/rodillo3d/ciclistas.bin?v=1");
const SEG = 5, EXA = 1.5, ANCHO = 3.6, GIRO = .006, COLA = 300;   /* COLA: la carretera sigue 1,5 km después de la meta */
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const UP = new THREE.Vector3(0, 1, 0), VIENTO = { value: 0 };
const EN = document.documentElement.lang === "en", T_ESCOBA = EN ? "BROOM WAGON" : "COCHE ESCOBA";

export function crear(lienzo) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: "high-performance" }); } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  const movil = matchMedia("(max-width:900px)").matches || (navigator.hardwareConcurrency || 8) <= 4;
  /* un móvil con pantalla muy fina suele tener buena gráfica: sombras y más vegetación */
  const fuerte = !movil || (window.devicePixelRatio || 1) >= 2.9;
  let ratio = Math.min(window.devicePixelRatio || 1, movil ? (fuerte ? 2 : 1.5) : 1.75); renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = fuerte; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .6; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = /^(localhost|127\.)/.test(location.hostname) && /[?&]depura/.test(location.search);
  const rtC = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: fuerte ? 4 : 2 });
  const composer = new EffectComposer(renderer, rtC), pasoEscena = new RenderPass(new THREE.Scene(), null), brillo = new UnrealBloomPass(new THREE.Vector2(256, 256), .12, .5, 1);
  composer.addPass(pasoEscena); if (!movil) composer.addPass(brillo); composer.addPass(new OutputPass());
  const camara = new THREE.PerspectiveCamera(56, 2, .1, 9000), FAB = fabrica(MODELO, { movil, sombras: fuerte }), PAIS = crearPaisaje({ renderer, movil, fuerte, FAB, VIENTO, SEG, EXA, ANCHO, GIRO, COLA, EN });
  let escena = null, mundo = null, listo = null, ciclistas = new Map(), camPos = null, camMira = null, camModo = null, furgo = null;

  function construir(R, T) { if (mundo) liberar(); mundo = PAIS.construir(R, T); escena = mundo.escena; listo = null; brillo.strength = R.tema === "noche" ? .4 : .1; }
  function liberar() { ciclistas.forEach(c => FAB.libera(c)); ciclistas = new Map(); PAIS.liberar(mundo); escena = null; mundo = null; furgo = null; }

  /* Punto del recorrido a d metros: posición, rumbo y pendiente */
  function enRuta(d) {
    const W = mundo, L = W.N * SEG; if (W.R.vuelta) d = ((d % L) + L) % L; else d = lim(d, 0, L - .01);
    const f = d / SEG, i = Math.min(W.N - 1, Math.floor(f)), t = f - i;
    const x = W.px[i] + (W.px[i + 1] - W.px[i]) * t, y = W.py[i] + (W.py[i + 1] - W.py[i]) * t, z = W.pz[i] + (W.pz[i + 1] - W.pz[i]) * t, a = W.an[i] + (W.an[i + 1] - W.an[i]) * t;
    const da = W.an[Math.min(W.N, i + 3)] - W.an[Math.max(0, i - 3)]; return { x, y, z, a, k: i, curva: lim(da / (6 * SEG), -.05, .05), g: (W.py[i + 1] - W.py[i]) / SEG / EXA };
  }

  /* cada ciclista: sitio en la carretera y movimiento */
  function moverCiclista(c, d, lado, fase, dt, v, esfuerzo) {
    const p = enRuta(d), nx = Math.cos(p.a), nz = Math.sin(p.a);
    c.G.position.set(p.x + nx * lado, p.y + .02, p.z + nz * lado); c.G.rotation.y = Math.PI - p.a; c.bici.rotation.x = -Math.atan(p.g * EXA);
    const dist = c.G.position.distanceTo(camara.position); FAB.detalle(c, dist); c.fr++; if (dist > 60 && c.fr % 3) return; FAB.mueve(c, { fase, dt: dist > 60 ? dt * 3 : dt, v, esfuerzo, g: p.g, curva: p.curva });
  }

  /* ---------- El coche escoba: una furgoneta con dos escobas en el techo (adelante = +z) ---------- */
  function textoLona(texto, fondo) { const c = document.createElement("canvas"); c.width = 512; c.height = 96; const x = c.getContext("2d"); x.fillStyle = fondo; x.fillRect(0, 0, 512, 96); x.fillStyle = "#fff"; x.font = "800 58px Archivo,Impact,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(texto, 256, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function nuevaFurgo() {
    const G = new THREE.Group(), m = (c, r = .5, k = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }), une = (g, mat) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = !movil; G.add(o); return o; };
    const blanco = m("#eeece6", .28, .05), cristal = m("#0d1318", .06, .5), naranja = m("#ff5b1f", .35), negro = m("#131417", .8), palo = m("#b98a4a", .8), paja = m("#c9a262", .95), rojo = new THREE.MeshStandardMaterial({ color: "#a5130d", emissive: "#ff2010", emissiveIntensity: .9, roughness: .3 });
    /* perfil de lado, con morro y techo redondeados, y extrusión con canto suave */
    const perfil = (P, an, bisel, mat) => { const s = new THREE.Shape(); P.forEach((p, i) => i ? (p.length > 2 ? s.quadraticCurveTo(p[0], p[1], p[2], p[3]) : s.lineTo(p[0], p[1])) : s.moveTo(p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: an - bisel * 2, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -(an - bisel * 2) / 2); g.rotateY(-Math.PI / 2); return une(g, mat); };
    perfil([[-2.2, .42], [2.55, .42], [2.66, .44, 2.66, .72], [2.62, .98, 2.4, 1.05], [1.75, 1.22], [1.2, 2.0], [1.08, 2.2, .8, 2.22], [-2.05, 2.22], [-2.24, 2.2, -2.24, 2.0], [-2.26, .5]], 1.98, .07, blanco);
    perfil([[1.68, 1.27], [1.18, 1.98], [1.16, 1.95], [1.64, 1.24]], 1.72, .02, cristal).position.set(0, .075, .115); { const pr = une(new THREE.BoxGeometry(1.5, .2, .06), negro); pr.position.set(0, .72, 2.72); for (const l of [-1, 1]) { const fa = une(new THREE.BoxGeometry(.34, .2, .1), new THREE.MeshStandardMaterial({ color: '#f4f6f8', emissive: '#fff6df', emissiveIntensity: .5, roughness: .1 })); fa.position.set(l * .76, .93, 2.56); } }
    for (const l of [-1, 1]) { const v = une(new THREE.PlaneGeometry(1.0, .56), cristal); v.position.set(l * .998, 1.66, .55); v.rotation.y = l * Math.PI / 2; const f = une(new THREE.PlaneGeometry(4.3, .3), naranja); f.position.set(l * .998, 1.06, .0); f.rotation.y = l * Math.PI / 2;
      const t = une(new THREE.BoxGeometry(.13, .46, .05), rojo); t.position.set(l * .9, 1.2, -2.28); const c = une(new THREE.PlaneGeometry(.72, .56), cristal); c.position.set(l * .44, 1.72, -2.262); c.rotation.y = Math.PI; const e = une(new THREE.BoxGeometry(.1, .2, .16), negro); e.position.set(l * 1.1, 1.45, 1.35);
      for (const z of [1.72, -1.4]) { const r = une(new THREE.CylinderGeometry(.35, .35, .24, 28), negro); r.rotation.z = Math.PI / 2; r.position.set(l * .88, .35, z); const ta = une(new THREE.CylinderGeometry(.2, .2, .25, 18), m("#a9adb3", .35, .8)); ta.rotation.z = Math.PI / 2; ta.position.copy(r.position); }
      const es = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1.2, 8), palo), b = new THREE.Mesh(new THREE.CylinderGeometry(.21, .06, .5, 14), paja); a.position.y = .5; b.position.y = 1.3; es.add(a, b); es.position.set(l * .72, 2.2, -1.8); es.rotation.z = -l * .28; G.add(es); }
    const pa = une(new THREE.BoxGeometry(2.0, .24, .12), negro); pa.position.set(0, .5, -2.3);
    const rot = une(new THREE.PlaneGeometry(1.5, .28), new THREE.MeshStandardMaterial({ map: textoLona(T_ESCOBA, "#ff5b1f"), roughness: .5 })); rot.position.set(0, 1.16, -2.266); rot.rotation.y = Math.PI;
    const luces = [-1, 1].map(l => { const x = new THREE.Mesh(new THREE.BoxGeometry(.42, .13, .2), new THREE.MeshBasicMaterial({ color: "#ffb400" })); x.position.set(l * .26, 2.3, .4); G.add(x); return x; });
    escena.add(G); return { G, luces };
  }
  function moverFurgo(pos, o) {
    if (!o || Math.abs(o.d) > 900) { if (furgo) furgo.G.visible = false; return; }
    if (!furgo) furgo = nuevaFurgo(); const p = enRuta(pos + o.d), nx = Math.cos(p.a), nz = Math.sin(p.a);
    furgo.G.visible = true; furgo.G.position.set(p.x + nx * o.lado, p.y, p.z + nz * o.lado); furgo.G.rotation.set(0, 0, 0); furgo.G.rotateY(Math.PI - p.a); furgo.G.rotateX(-Math.atan(p.g * EXA));
    const on = Math.floor(performance.now() / 260) % 2; furgo.luces.forEach((l, k) => l.material.color.set(k === on ? "#ffc21a" : "#5a4210"));
  }

  /* ---------- El retrovisor: la misma carretera, mirando hacia atrás ---------- */
  const cam2 = new THREE.PerspectiveCamera(30, 2, .3, 6000); let turno = 0;
  function retrovisor(q, e, mio) {
    if (turno++ % (movil ? 6 : 3)) return; const c = q.lienzo, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; const dpr = Math.min(2, window.devicePixelRatio || 1), pr = renderer.getPixelRatio(), an = Math.min(lienzo.width, Math.round(w * dpr)), al = Math.min(lienzo.height, Math.round(h * dpr));
    const hay = q.dist != null, cerca = hay ? lim(q.dist, 6, 320) : 0, antes = furgo && furgo.G.visible; if (hay) moverFurgo(e.pos, { d: -cerca, lado: .9 }); else if (furgo) furgo.G.visible = false;
    const p = enRuta(e.pos), b = enRuta(e.pos - 26); cam2.position.set(p.x, p.y + 1.7, p.z); cam2.lookAt(b.x, b.y + 1.0, b.z); if (cam2.aspect !== w / h) { cam2.aspect = w / h; cam2.updateProjectionMatrix(); }
    const vis = mio.G.visible, au = renderer.shadowMap.autoUpdate; mio.G.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(null); renderer.setViewport(0, 0, an / pr, al / pr); renderer.setScissor(0, 0, an / pr, al / pr); renderer.setScissorTest(true); renderer.render(escena, cam2);
    if (c.width !== an || c.height !== al) { c.width = an; c.height = al; } const x = c.getContext("2d"); x.setTransform(-1, 0, 0, 1, an, 0); x.drawImage(lienzo, 0, lienzo.height - al, an, al, 0, 0, an, al); x.setTransform(1, 0, 0, 1, 0, 0);
    if (hay && furgo && Math.floor(performance.now() / 260) % 2) { const v = furgo.G.position.clone(); v.y += 2.3; v.project(cam2); if (v.z < 1) { const X = (1 - v.x) / 2 * an, Y = (1 - v.y) / 2 * al, r = Math.max(5 * dpr, al * 1.5 / cerca), g = x.createRadialGradient(X, Y, 0, X, Y, r * 2); g.addColorStop(0, "rgba(255,190,30,.85)"); g.addColorStop(1, "rgba(255,180,0,0)"); x.fillStyle = g; x.fillRect(0, 0, an, al); } }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, lienzo.width / pr, lienzo.height / pr); renderer.shadowMap.autoUpdate = au; mio.G.visible = vis; if (furgo) furgo.G.visible = !!antes; if (e.escoba) moverFurgo(e.pos, e.escoba);
  }

  /* ---------- Dibujar ---------- */
  let lento = .016, plano = 0, tPlano = 0;
  function tamano() { const W = lienzo.clientWidth, H = lienzo.clientHeight; if (!W || !H) return null; const r = renderer.getPixelRatio(); if (lienzo.width !== Math.floor(W * r) || lienzo.height !== Math.floor(H * r)) { renderer.setSize(W, H, false); composer.setPixelRatio(r); composer.setSize(W, H); camara.aspect = W / H; camara.updateProjectionMatrix(); } return [W, H]; }
  /* Si va lento, prueba con menos nitidez. Solo se queda así si de verdad va más fluido: con el ahorro de batería, el móvil
     limita la web a 30 imágenes por segundo y bajar la nitidez no arregla nada, solo la emborrona. */
  const MIN = .8; let dts = [], prueba = null, quieto = 0, desde = 0, tCartel = 0;
  const pon = r => { ratio = r; renderer.setPixelRatio(r); dts = []; desde = performance.now() + 500; };
  function afina(dt) {
    const t = performance.now(); if (!listo || !listo.ok) { desde = t + 2500; dts = []; return; }
    if (dt > .2 || t < desde) return; dts.push(dt); lento += (dt - lento) * .05; if (dts.length < 45) return;
    const m = dts.sort((a, b) => a - b)[22]; dts = [];
    if (prueba && prueba.sube) { if (m > prueba.m * 1.15) pon(prueba.r); prueba = null; quieto = Math.max(m, .024); return; }
    if (prueba) {
      if (m < prueba.m * .85) { const p = prueba; prueba = { r: ratio, m, sube: true }; if (m < .024) return pon(p.r * .8); prueba = null; quieto = 0; return; }
      pon(prueba.r); prueba = null; quieto = m;
      if (m > .042 && mundo.sol.castShadow) { mundo.sol.castShadow = false; quieto = 0; } return;
    }
    if (m > Math.max(.024, quieto * 1.25) && ratio > MIN) { prueba = { r: ratio, m }; pon(Math.max(MIN, ratio * .6)); }
  }
  /* con ?fps en la dirección se ve la fluidez y la nitidez */
  const cartel = /[?&]fps/.test(location.search) && lienzo.parentElement ? lienzo.parentElement.appendChild(document.createElement("p")) : null;
  if (cartel) { cartel.id = "rv-fps"; cartel.style.cssText = "position:absolute;left:10px;bottom:10px;margin:0;padding:4px 9px;border-radius:8px;background:rgba(0,0,0,.7);color:#fff;font:600 12px Inter,sans-serif;z-index:3"; }
  const CAMS = { detras: [-3.5, 1.75, .62, 7, .85, .1], cerca: [-2.0, 1.35, .42, 5, .9, .05], lateral: [.15, 1.1, 3.0, .35, .92, 0], alta: [-8.5, 6.2, .4, 9, .6, 0], frente: [4.3, 1.35, .95, -1.4, 1.0, 0], ojos: [.46, 1.60, 0, 2.7, .55, 0], baja: [-2.4, .42, .85, 4, 1.0, 0], dron: [16, 9, 13, 0, .8, 0], rueda: [1.9, .55, 1.15, -.4, .75, 0], cuneta: [10, 1.2, 5.6, 0, 1.0, 0] }, CINE = ["detras", "cuneta", "lateral", "dron", "frente", "baja", "rueda", "alta"];
  function dibujar(e) {
    if (!mundo) return null; const Z = tamano(); if (!Z) return null; const [W, H] = Z;
    /* en la salida te adelanta 9 m, que se van perdiendo al rodar: si no, la cámara no tiene sitio detrás y no se te ve en la cuenta atrás */
    if (!mundo.R.vuelta) e = { ...e, pos: Math.min(e.pos + 9 * Math.exp(-Math.max(0, e.pos) / 30), (mundo.N - 64) * SEG) };
    const dt = Math.min(e.dt || .016, .1), vistos = new Set(); afina(e.dt || .016); if (cartel && performance.now() - tCartel > 500) { tCartel = performance.now(); cartel.textContent = `${Math.round(1 / lento)} fps · x${ratio.toFixed(2)}`; }
    const yo = "__yo", Y = e.yo || {}, sig = Y.maillot + Y.casco + Y.cuerpo + Y.piel;
    if (!ciclistas.has(yo) || ciclistas.get(yo).sig !== sig) { if (ciclistas.has(yo)) { escena.remove(ciclistas.get(yo).G); FAB.libera(ciclistas.get(yo)); } const mai = Y.maillot || "#ff5b1f", c = FAB.nuevo({ tu: true, logo: true, diseno: "lateral", acento: "#111216", bici: "#1c1d22", maillot: mai, casco: Y.casco, cuerpo: Y.cuerpo, piel: Y.piel }); c.sig = sig; escena.add(c.G); ciclistas.set(yo, c); }
    const ladoYo = e.ladoYo == null ? -.95 : e.ladoYo, mio = ciclistas.get(yo); moverCiclista(mio, e.pos, ladoYo, e.fase || 0, dt, e.v, Y.esfuerzo || 1); vistos.add(yo); mio.mat.userData.U.ojos.value = e.camara === "ojos" ? 1 : 0;
    const etiquetas = [];
    for (const o of e.otros || []) {
      if (Math.abs(o.d) > 600) continue; const k = o.nombre + "|" + (o.alfa || 1);
      if (!ciclistas.has(k)) { const E = o.estilo || {}, c = FAB.nuevo({ ...E, maillot: o.color, casco: o.casco || E.casco, alfa: o.alfa, fantasma: o.fantasma }); escena.add(c.G); ciclistas.set(k, c); }
      const c = ciclistas.get(k); moverCiclista(c, e.pos + o.d, o.lado, o.fase || 0, dt, e.v, .8); vistos.add(k);
      if (o.nombre && o.d > -3 && o.d < 220) etiquetas.push({ c, n: o.nombre, fan: o.fantasma, real: o.real, d: o.d });
    }
    ciclistas.forEach((c, k) => { c.G.visible = vistos.has(k); });
    moverFurgo(e.pos, e.escoba);
    /* quien queda muy cerca de la cámara se difumina para no taparla */
    ciclistas.forEach((c, k) => { if (k === yo || !c.G.visible) return; const dc = Math.hypot(c.G.position.x - camara.position.x, c.G.position.z - camara.position.z), a = c.base * lim((dc - 1.1) / 1.2, 0, 1); if (Math.abs(a - c.alfa) > .02) { const tr = a < 1; c.alfa = a; if (c.mat.transparent !== tr) { c.mat.transparent = tr; c.mat.needsUpdate = true; } c.mat.opacity = a; } c.G.visible = a > .02; });
    /* cámara */
    let modo = e.camara; if (modo === "cine") { tPlano += dt; if (tPlano > 8) { tPlano = 0; plano = (plano + 1) % CINE.length; camPos = null; } modo = CINE[plano]; }
    const p = enRuta(e.pos), dx = Math.sin(p.a), dz = -Math.cos(p.a), nx = Math.cos(p.a), nz = Math.sin(p.a), cc = CAMS[modo] || CAMS.detras, alt = a => enRuta(e.pos + a).y, ahora = performance.now() / 1000;
    /* la cámara sigue la curva: su sitio y su mira salen de la propia carretera */
    const en = (a, l, y) => { const q = enRuta(e.pos + a), t = Math.max(-1, Math.min(1, a / 8)); return new THREE.Vector3(q.x + Math.cos(q.a) * (ladoYo + l), q.y + y, q.z + Math.sin(q.a) * (ladoYo + l)); };
    const cp = en(cc[0], cc[2], cc[1]), cm = en(cc[3], cc[5], cc[4]); cp.y += Math.sin(ahora * .9) * .012 + Math.sin(ahora * 7) * .003 * Math.min(1, (e.v || 0) / 10);
    if (modo === "ojos") {   /* donde están tus ojos, sin el balanceo de la bici: la cabeza se mantiene quieta */
      const q = new THREE.Vector3(0, 1.61, -.075).applyMatrix4(mio.M[4]), giro = mio.bici.rotation.z, s = mio.oy == null ? 1 : Math.min(1, dt * 2); mio.oy = (mio.oy || 0) + (q.y - (mio.oy || 0)) * s; mio.oz = (mio.oz || 0) + (q.z - (mio.oz || 0)) * s;
      mio.bici.rotation.z = 0; mio.malla.updateWorldMatrix(true, false); cp.set(0, mio.oy, mio.oz).applyMatrix4(mio.malla.matrixWorld); mio.bici.rotation.z = giro; mio.malla.updateWorldMatrix(true, false); cp.x += nx * Math.sin(e.fase || 0) * .008;
    }
    if (modo === "dron" || modo === "cuneta" || modo === "alta") { const lib = mundo.suelo(cp.x, cp.z) + (modo === "cuneta" ? 1.0 : 2.5); if (cp.y < lib) cp.y = lib; }
    const fov = (modo === "ojos" ? 76 : modo === "frente" || modo === "rueda" ? 42 : modo === "lateral" ? 46 : 54) + lim((e.v || 0) * .28, 0, 9) * (W < H ? 1.6 : 1); if (Math.abs(camara.fov - fov) > .05) { camara.fov += (fov - camara.fov) * (camPos ? Math.min(1, dt * 2) : 1); camara.updateProjectionMatrix(); }
    if (camModo !== modo) { camModo = modo; camPos = null; }
    if (!camPos || camPos.distanceTo(cp) > 30) { camPos = cp.clone(); camMira = cm.clone(); }
    /* se mueve contigo y solo suaviza lo que cambia respecto a ti */
    const av = (e.v || 0) * dt, k = modo === "ojos" ? 1 : 1 - Math.exp(-dt * 6); camPos.x += dx * av; camPos.z += dz * av; camMira.x += dx * av; camMira.z += dz * av; camPos.lerp(cp, k); camMira.lerp(cm, k); camara.position.copy(camPos); camara.lookAt(camMira);
    if (modo !== "ojos") { mundo.sol.shadow.radius = 2; }
    VIENTO.value = ahora; PAIS.sigue(mundo, camara, p, dt);
    pasoEscena.scene = escena; pasoEscena.camera = camara; renderer.info.reset();
    /* la primera vez, la gráfica prepara los materiales por detrás para no congelar la pantalla */
    if (!listo) {
      const L = listo = { ok: false }, ya = () => { L.ok = true; }, tenue = FAB.nuevo({ maillot: "#9cc3df", alfa: .45, fantasma: true }); escena.add(tenue.G); ciclistas.set("__tenue", tenue); if ((e.escoba || e.espejo) && !furgo) furgo = nuevaFurgo();
      const antes = renderer.getRenderTarget(); renderer.setRenderTarget(rtC); try { renderer.compileAsync(escena, camara).then(ya, ya); } catch (err) { ya(); } renderer.setRenderTarget(antes); setTimeout(ya, 8000);
    }
    if (!listo.ok) return null;
    if (e.espejo) retrovisor(e.espejo, e, mio);
    composer.render(dt);
    const out = [], _a = new THREE.Vector3();
    for (const l of etiquetas) { _a.copy(l.c.G.position); _a.y += 1.92; _a.project(camara); if (_a.z < 1 && _a.z > -1 && Math.abs(_a.x) < 1.1 && _a.y > -1.1 && _a.y < 1.1) out.push({ X: (_a.x + 1) / 2 * W, Y: (1 - _a.y) / 2 * H, t: l.n, fan: l.fan, real: l.real, d: l.d }); }
    return out;
  }

  return {
    ok: true, info: () => ({ ms: lento * 1000, ratio, tri: renderer.info.render.triangles, lla: renderer.info.render.calls }),
    mundo(R) { construir(R, window.RodilloMotor.TEMAS[R.tema]); camPos = null; },
    dibujar,
  };
}
