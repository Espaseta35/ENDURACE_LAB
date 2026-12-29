/* ENDURACE LAB · Ciclistas, bicis y público del rodillo en 3D.
   El modelo (ciclistas.bin) lo hace _build/ciclistas/: el cuerpo parte de MakeHuman (CC0); ropa, casco y bici son propios.
   Aquí se carga, se viste con tus colores y se mueve: piernas a los pedales, manos al manillar y tronco según el esfuerzo. */
import * as THREE from "/rodillo3d/three.module.min.js";

const V3 = THREE.Vector3, lim = (x, a, b) => Math.max(a, Math.min(b, x)), BB = new V3(0, .270, -.091), BIELA = .1725, EJE = [new V3(0, .339, .495), new V3(0, .339, -.495)], G82 = 82 * Math.PI / 180;
/* materiales de la bici (1-13) y del ciclista (20-32) */
const PINT = 1, CARB = 2, GOMA = 3, METAL = 4, CINTA = 5, SILL = 6, PILOTO = 7, PANT = 8, NEGRO = 9, DISCO = 10, BIDON = 11, LLANTA = 12, RADIO = 13, PIEL = 20, MAILLOT = 21, CULOTE = 22, CALCETIN = 23, GUANTE = 24, ZAPA = 25, SUELA = 26, CASCO = 27, FOAM = 28, LENTE = 29, MONTURA = 30, PELO = 31, CORREA = 32;

export async function cargarModelo(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("modelo " + r.status);
  let b = await r.arrayBuffer(); if (new Uint8Array(b, 0, 2)[0] === 0x1f) b = await new Response(new Response(b).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new Uint32Array(b, 0, 1)[0], man = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, M = {};
  for (const k in man.mallas) { const e = man.mallas[k], v = e.nv; M[k] = { nv: v, ni: e.ni, p: new Int16Array(b, o + e.p, v * 3), n: new Int8Array(b, o + e.n, v * 3), i: new Uint16Array(b, o + e.i, e.ni) };
    if (e.r != null) Object.assign(M[k], { r: new Int16Array(b, o + e.r, v * 3), z: new Uint8Array(b, o + e.z, v), j: new Uint8Array(b, o + e.j, v * 4), w: new Uint8Array(b, o + e.w, v * 4), a: new Uint8Array(b, o + e.a, v) }); if (e.b != null) M[k].b = new Int8Array(b, o + e.b, v * 2); }
  return { M, hueso: man.hueso };
}

/* un ciclista y su bici, juntos en una sola malla */
function geometria(c, b, mujer) {
  const n = c.nv + b.nv, g = new THREE.BufferGeometry(), une = (T, k, t) => { const x = new T(n * t); x.set(c[k]); x.set(b[k], c.nv * t); return x; }, p = new Float32Array(n * 3), r = new Float32Array(n * 3), P = une(Int16Array, "p", 3), R = une(Int16Array, "r", 3);
  for (let i = 0; i < n * 3; i++) { p[i] = P[i] / 16000; r[i] = R[i] / 16000; }
  if (mujer) for (let i = c.nv; i < n; i++) if (b.j[(i - c.nv) * 4] === 19 && b.z[i - c.nv] !== PINT && p[i * 3 + 1] > .80 && p[i * 3 + 2] < -.12) p[i * 3 + 1] -= .026;
  const ix = new Uint32Array(c.ni + b.ni); ix.set(c.i); for (let i = 0; i < b.ni; i++) ix[c.ni + i] = b.i[i] + c.nv;
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(une(Int8Array, "n", 3), 3, true)); g.setAttribute("rep", new THREE.BufferAttribute(r, 3)); g.setAttribute("zona", new THREE.BufferAttribute(une(Uint8Array, "z", 1), 1)); g.setAttribute("oc", new THREE.BufferAttribute(une(Uint8Array, "a", 1), 1, true));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(une(Uint8Array, "j", 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(une(Uint8Array, "w", 4), 4, true)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(ix) : ix, 1)); return g;
}

let letras = null;
function texLetras() {   /* el nombre de la espalda y del cuadro */
  if (letras) return letras; const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 1024, 128); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; let t = 104; do { x.font = `900 ${t}px Archivo, "Arial Black", sans-serif`; t -= 4; } while (x.measureText("ENDURACE LAB").width > 980); x.fillText("ENDURACE LAB", 512, 68);
  letras = new THREE.CanvasTexture(c); letras.anisotropy = 8; letras.generateMipmaps = true; return letras;
}
const RUG = { [PINT]: .24, [CARB]: .38, [GOMA]: .86, [METAL]: .3, [CINTA]: .85, [SILL]: .6, [PILOTO]: .4, [PANT]: .2, [NEGRO]: .5, [DISCO]: .35, [BIDON]: .42, [LLANTA]: .3, [RADIO]: .4, [PIEL]: .56, [MAILLOT]: .74, [CULOTE]: .66, [CALCETIN]: .88, [GUANTE]: .82, [ZAPA]: .36, [SUELA]: .5, [CASCO]: .24, [FOAM]: .9, [LENTE]: .06, [MONTURA]: .35, [PELO]: .6, [CORREA]: .9 };
const FIJOS = { [CARB]: "#17181b", [GOMA]: "#0c0c0e", [METAL]: "#a9adb3", [CINTA]: "#121215", [SILL]: "#121214", [PILOTO]: "#c4100c", [PANT]: "#6fb6b8", [NEGRO]: "#111215", [DISCO]: "#8c9096", [LLANTA]: "#131418", [RADIO]: "#24262a", [GUANTE]: "#141518", [SUELA]: "#121316", [FOAM]: "#0c0d0f", [LENTE]: "#101a2c", [MONTURA]: "#0d0e10", [PELO]: "#2c1c12", [CORREA]: "#101113" };
const DIS = { liso: 0, lateral: 1, franja: 2, rayas: 3, cuello: 4 };
function material(o, dp, ghost) {
  const col = Array.from({ length: 34 }, () => new THREE.Vector4(.5, .5, .5, .6)), pon = (z, c) => { const k = new THREE.Color(c); col[z].set(k.r, k.g, k.b, RUG[z]); };
  const pinta = o => { for (const z in FIJOS) pon(+z, FIJOS[z]); pon(PINT, o.bici || "#26272c"); pon(BIDON, o.acento && o.acento !== "#0b0b0d" ? o.acento : "#e9e5dc"); pon(PIEL, o.piel || "#d9a882"); pon(MAILLOT, o.maillot || "#ff5b1f"); pon(CULOTE, o.culote || "#141518"); pon(CALCETIN, o.calcetin || "#f3f1ec"); pon(ZAPA, o.zapatilla || "#f3f1ec"); pon(CASCO, o.casco || "#f3f1ec"); if (ghost) for (const z of [PINT, CARB, GOMA, CINTA, SILL, NEGRO, LLANTA, GUANTE, SUELA, FOAM, LENTE, MONTURA, PELO]) pon(z, "#7fa9c6"); };
  pinta(o); const U = { zc: { value: col }, acento: { value: new THREE.Color(o.acento || "#0b0b0d") }, dis: { value: DIS[o.diseno] || 0 }, logo: { value: o.logo ? 1 : 0 }, ojos: { value: 0 }, tLet: { value: texLetras() }, medidas: { value: new THREE.Vector4(dp.cadera, dp.cuello, dp.hombro[0], dp.hombro[1]) } };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.envMapIntensity = .9;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = "attribute vec3 rep; attribute float zona; attribute float oc; uniform vec4 zc[34]; varying vec4 vC; varying vec3 vRep; varying float vZ; varying float vO;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vC = zc[int(zona + .5)]; vRep = rep; vZ = zona; vO = oc;");
    s.fragmentShader = "varying vec4 vC; varying vec3 vRep; varying float vZ; varying float vO; uniform vec3 acento; uniform float dis; uniform float logo; uniform float ojos; uniform sampler2D tLet; uniform vec4 medidas;\n" + s.fragmentShader
      .replace("#include <color_fragment>", `vec3 cz = vC.rgb; float rz = vC.a, mz = 0.0; int Z = int(vZ + .5); vec2 lu = vec2(-1.0); float lk = 0.0;
        if (ojos > .5 && (Z == 21 || Z > 26 || (Z == 20 && vRep.y > medidas.y - .04 && abs(vRep.x) < medidas.z))) discard;
        if (Z == 21) { float h = (vRep.y - medidas.x) / (medidas.y - medidas.x), ax = abs(vRep.x), manga = smoothstep(medidas.z + .012, medidas.z + .018, ax) ; float a = 0.0;
          if (dis > .5 && dis < 1.5) a = smoothstep(.098, .104, ax + max(0.0, .5 - h) * .02) * (1.0 - smoothstep(.70, .72, h)) * (1.0 - manga);
          else if (dis > 1.5 && dis < 2.5) a = smoothstep(.50, .505, h) * (1.0 - smoothstep(.66, .665, h)) * (1.0 - manga);
          else if (dis > 2.5 && dis < 3.5) a = step(.5, fract(h * 5.0)) * step(h, .75) * (1.0 - manga);
          else if (dis > 3.5) a = smoothstep(.79, .795, h + ax * .25);
          a = max(a, smoothstep(.0, .001, h - .985 - (vRep.z + .0) * -.35) * 1.0);
          cz = mix(cz, acento, a);
          if (vRep.z > .0 && ax < .0035 && h < 1.0) cz *= .35;
          if (vRep.z < .02) lu = vec2(.5 - vRep.x / .188, (h - .64) / .050); else lu = vec2(.5 + vRep.x / .17, (h - .665) / .045);
          lk = logo * (1.0 - a);
          float t = sin(vRep.x * 2600.0) * sin(vRep.y * 2600.0); cz *= 1.0 + t * .035;
        } else if (Z == 22) { float ax = abs(vRep.x); cz *= 1.0 + sin(vRep.y * 2400.0) * .03; }
        else if (Z == 23) { cz *= .96 + .04 * sin(vRep.y * 1700.0); }
        else if (Z == 20) { cz *= mix(vec3(.93, .82, .78), vec3(1.0), smoothstep(.2, .9, vO)); }
        else if (Z == 1) { mz = .12; vec2 d = vec2(vRep.y - .698, vRep.z - .318), e = vec2(-.7255, -.6880); float s = dot(d, e), q = dot(d, vec2(.6880, -.7255)); float u = (s - .10) / .33; lu = vec2(vRep.x > 0.0 ? u : 1.0 - u, q / .041 + .5); lk = logo * step(.008, abs(vRep.x)); }
        else if (Z == 4) mz = .9; else if (Z == 10) mz = .85; else if (Z == 29) mz = .75;
        if (lk > .0 && lu.x > .0 && lu.x < 1.0 && lu.y > .0 && lu.y < 1.0) cz = mix(cz, vec3(.94), texture2D(tLet, lu).r * lk);
        diffuseColor.rgb = cz;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rz;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = mz;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        float oo = mix(.22, 1.0, vO); reflectedLight.indirectDiffuse *= oo; reflectedLight.indirectSpecular *= oo * oo; reflectedLight.directDiffuse *= mix(.55, 1.0, vO); reflectedLight.directSpecular *= smoothstep(.1, .6, vO);
        if (Z == 20 || Z == 21 || Z == 22) { float bo = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * bo * .10; }
        if (Z == 7) totalEmissiveRadiance += vec3(1.8, .05, .03); if (Z == 8) totalEmissiveRadiance += vec3(.05, .16, .17);`); };
  m.customProgramCacheKey = () => "ciclista"; m.userData = { U, pinta }; return m;
}

export function fabrica(MOD, { movil, sombras }) {
  const geos = {}, geo = (s, nc, nb) => geos[s + nc + nb] || (geos[s + nc + nb] = geometria(MOD.M[s + nc], MOD.M["b" + nb], s === "m"));
  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4(), _x = new V3(), _y = new V3(), _z = new V3();
  const rotX = a => new THREE.Matrix4().makeRotationX(a);
  /* giro que lleva (dirección a, normal na) a (dirección b, normal nb), alrededor de p → q */
  const marco = (M, d, n) => { _x.copy(d).normalize(); _z.copy(n).addScaledVector(_x, -n.dot(_x)).normalize(); _y.crossVectors(_z, _x); return M.makeBasis(_x, _y, _z); };
  const seg = (M, p, d, n, q, d2, n2) => { marco(_m, d2, n2); marco(_r, d, n).transpose(); M.multiplyMatrices(_m, _r); _x.copy(p).applyMatrix4(M); M.setPosition(q.x - _x.x, q.y - _x.y, q.z - _x.z); return M; };
  const gira = (M, padre, eje, rx, rz = 0, ry = 0) => { M.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)); _x.copy(eje).applyMatrix4(M); M.setPosition(eje.x - _x.x, eje.y - _x.y, eje.z - _x.z); return padre ? M.premultiply(padre) : M; };
  const DAT = {}; for (const s of ["h", "m"]) { const H = MOD.hueso[s], v = k => new V3(...H[k]), D = DAT[s] = { dp: H.de_pie }; for (const k of ["cadera", "lumbar", "pecho", "cuello", "cabeza"]) D[k] = v(k); D.hc = v("muslo.L").add(v("muslo.R")).multiplyScalar(.5);
    D.L = ["L", "R"].map((l, i) => { const o = {}; for (const k of ["hombro", "brazo", "ante", "mano", "muslo", "pierna", "pie"]) o[k] = v(k + "." + l); o.s = Math.sign(o.muslo.x); o.base = 5 + i * 7; o.l1 = o.muslo.distanceTo(o.pierna); o.l2 = o.pierna.distanceTo(o.pie); o.b1 = o.brazo.distanceTo(o.ante); o.b2 = o.ante.distanceTo(o.mano);
      o.d1 = o.pierna.clone().sub(o.muslo); o.d2 = o.pie.clone().sub(o.pierna); o.n = new V3().crossVectors(o.d1, o.d2).normalize(); o.e1 = o.ante.clone().sub(o.brazo); o.e2 = o.mano.clone().sub(o.ante); o.m = new V3().crossVectors(o.e1, o.e2).normalize();
      const med = o.muslo.clone().add(o.pie).multiplyScalar(.5); o.polo = o.pierna.clone().sub(med).normalize(); o.polob = o.ante.clone().sub(o.brazo.clone().add(o.mano).multiplyScalar(.5)).normalize(); o.ped = new V3(o.s * .118, BB.y - BIELA * Math.cos(G82), BB.z + BIELA * Math.sin(G82)); return o; }); }
  const sombraG = new THREE.CircleGeometry(1, 20), sombraT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.85)"); g.addColorStop(.5, "rgba(0,0,0,.42)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const k1 = new V3(), k2 = new V3(), h = new V3(), a = new V3(), p = new V3(), d1 = new V3(), d2 = new V3(), n = new V3(), po = new V3();
  /* rodilla o codo: dónde queda la articulación entre a y b */
  const dobla = (out, A, B, l1, l2, polo) => { d1.copy(B).sub(A); const L = Math.min(d1.length(), (l1 + l2) * .9985); d1.normalize(); po.copy(polo).addScaledVector(d1, -polo.dot(d1)).normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); return out.copy(A).addScaledVector(d1, l1 * c).addScaledVector(po, l1 * Math.sqrt(Math.max(0, 1 - c * c))); };

  function nuevo(o) {
    const s = o.cuerpo === "m" ? "m" : "h", D = DAT[s], fantasma = !!o.fantasma, mat = material(o, D.dp, fantasma), G = new THREE.Group(), bici = new THREE.Group(); G.add(bici);
    const huesos = Array.from({ length: 27 }, () => new THREE.Bone()), sk = new THREE.Skeleton(huesos, huesos.map(() => new THREE.Matrix4())); sk.update = () => {}; const M = huesos.map(() => new THREE.Matrix4());
    const nb = o.tu && !movil ? [0, 0] : [1, 1], malla = new THREE.SkinnedMesh(geo(s, nb[0], nb[1]), mat); malla.bindMode = "detached"; malla.bind(sk, new THREE.Matrix4()); malla.bindMode = "detached"; malla.boundingSphere = new THREE.Sphere(new V3(0, .85, 0), 1.35); malla.castShadow = !!sombras && !fantasma; malla.receiveShadow = !!sombras; bici.add(malla);
    const ms = new THREE.MeshBasicMaterial({ map: sombraT, transparent: true, opacity: fantasma ? .15 : sombras ? .5 : .8, depthWrite: false }), so = new THREE.Mesh(sombraG, ms); so.rotation.x = -Math.PI / 2; so.scale.set(.34, 1.0, 1); so.position.y = .012; G.add(so);
    const base = o.alfa != null ? o.alfa : 1; if (base < 1) { mat.transparent = true; mat.opacity = base; }
    return { G, bici, malla, sk, M, mat, s, D, tu: !!o.tu, base, alfa: base, giro: 0, rad: 0, pie: 0, inc: 0, fAnt: null, quieto: 0, az: Math.random() * 3, tr: Math.random() * 6.28, ef: null, alto: false, q: 0, tq: -1e9, lod: nb.join(""), fr: Math.floor(Math.random() * 3) };
  }
  function detalle(c, dist) {   /* menos triángulos cuanto más lejos; con margen, para que no cambie de ida y vuelta justo en el límite */
    if (c.dl && Math.abs(dist / c.dl - 1) < .06) return; c.dl = dist; let t; if (c.tu) t = dist < 7 ? (movil ? "10" : "00") : dist < 14 ? "11" : "21"; else t = dist < 5 && !movil ? "01" : dist < 20 ? "11" : "21";
    if (movil && c.tu && dist < 7) t = "00".replace("00", "01"); if (t !== c.lod) { c.lod = t; c.malla.geometry = geo(c.s, +t[0], +t[1]); }
  }
  /* e: fase de las bielas, dt, v (m/s), esfuerzo (1 = umbral), g pendiente, curva */
  function mueve(c, e) {
    const D = c.D, M = c.M, f = e.fase || 0, dt = e.dt, t = performance.now() / 1000 + c.az * 1.7, eo = lim(e.esfuerzo || .8, .3, 1.7);
    /* c.az es fijo en cada ciclista (que no se muevan todos a la vez); c.fr solo cuenta fotogramas. El esfuerzo entra poco a poco: los vatios bailan y el cuerpo no */
    if (c.ef == null) c.ef = eo; c.ef += (eo - c.ef) * Math.min(1, dt * 1.2); const ef = c.ef;
    const cad = c.fAnt == null ? 0 : lim((f - c.fAnt) / Math.max(dt, .001), 0, 14); c.fAnt = f; c.quieto += ((cad > .5 ? 1 : 0) - c.quieto) * Math.min(1, dt * 3);
    /* de pie en lo más duro, a ratos */
    c.alto = e.g > (c.alto ? .07 : .085) || ef > 1.28; const quiere = c.quieto > .5 && c.alto && Math.sin(t * .23 + c.az * 2.1) > -.15 ? 1 : 0; if (quiere !== c.q && Math.abs(t - c.tq) > 3) { c.q = quiere; c.tq = t; } c.pie += (c.q - c.pie) * Math.min(1, dt * 1.6); const P = c.pie * c.pie * (3 - 2 * c.pie);
    const va = c.quieto * (.6 + ef * .5), sf = Math.sin(f), cf = Math.cos(f), res = Math.sin(c.tr += dt * (1.6 + ef * .9)) * .006;
    /* al levantarte, la bici se inclina hacia el lado contrario de la pierna que empuja y el cuerpo se queda casi quieto encima; en las curvas se tumba un poco */
    c.inc += (lim((e.curva || 0) * (e.v || 0) * (e.v || 0) / 9.8, -.3, .3) - c.inc) * Math.min(1, dt * 3); const vaiven = cf * (.004 * va + .100 * P * c.quieto); c.sube = P; c.bici.rotation.z = -c.inc + vaiven;
    /* bici */
    c.giro += (e.v || 0) * dt / .339; c.rad += Math.min((e.v || 0) / .339, 7.5) * dt; M[19].identity(); gira(M[20], null, EJE[0], c.giro); gira(M[21], null, EJE[1], c.giro); gira(M[22], null, BB, f); gira(M[25], null, EJE[0], c.rad); gira(M[26], null, EJE[1], c.rad);
    /* cadera, espalda y cabeza */
    const hx = cf * .006 * va + P * (cf * .022 + vaiven * (D.hc.y + .05)), hy = P * (.050 + .012 * Math.cos(2 * f)) - .002 * va * Math.cos(2 * f), hz = P * .215;
    gira(M[0], null, D.hc, -P * .16 + .010 * sf * sf * va, -vaiven * .95 * P + cf * .022 * va * (1 - P), sf * .025 * va); M[0].premultiply(_t.makeTranslation(hx, hy, hz));
    gira(M[1], M[0], D.lumbar, -P * .05 + res * .8, -cf * .012 * va); gira(M[2], M[1], D.pecho, P * .06 + res, -cf * .010 * va * (1 - P), -sf * .018 * va); gira(M[3], M[2], D.cuello, P * .06 - res + .02 * Math.sin(t * .7), cf * .012 * va); gira(M[4], M[3], D.cabeza, P * .07 - res + .025 * Math.sin(t * .43), cf * .010 * va, .05 * Math.sin(t * .31) * Math.sin(t * .17));
    for (const o of D.L) { const B = o.base;
      /* pierna: el pie va con el pedal; la punta baja al subir la pierna */
      const fi = f + (o.s > 0 ? 0 : Math.PI), py = -BIELA * Math.cos(fi), pz = -BIELA * Math.sin(fi), gp = (1 - pz / BIELA) * .13 + (-py / BIELA + 1) * .035 + P * .12;
      p.set(o.ped.x, BB.y + py, BB.z + pz); M[o.s > 0 ? 23 : 24].makeRotationX(gp + .12).setPosition(0, p.y, p.z);
      M[B + 6].makeRotationX(gp); _x.copy(o.ped).applyMatrix4(M[B + 6]); M[B + 6].setPosition(p.x - _x.x, p.y - _x.y, p.z - _x.z); a.copy(o.pie).applyMatrix4(M[B + 6]); h.copy(o.muslo).applyMatrix4(M[0]); dobla(k1, h, a, o.l1, o.l2, o.polo);
      d1.copy(k1).sub(h); d2.copy(a).sub(k1); n.crossVectors(d1, d2); if (n.lengthSq() < 1e-6 || n.dot(o.n) < 0) n.copy(o.n); n.normalize().lerp(o.n, .5).normalize(); const A = d1.clone(), C = d2.clone(), N = n.clone(); seg(M[B + 4], o.muslo, o.d1, o.n, h, A, N); seg(M[B + 5], o.pierna, o.d2, o.n, k1, C, N);
      /* brazo: la mano no suelta la maneta */
      M[B].copy(M[2]); h.copy(o.brazo).applyMatrix4(M[B]); a.copy(o.mano); const T = h.distanceTo(a), mx = (o.b1 + o.b2) * .992; if (T > mx) { d1.copy(a).sub(h).multiplyScalar(1 - mx / T); h.add(d1); }
      dobla(k2, h, a, o.b1, o.b2, o.polob); d1.copy(k2).sub(h); d2.copy(a).sub(k2); n.crossVectors(d1, d2); if (n.lengthSq() < 1e-7 || n.dot(o.m) < 0) n.copy(o.m); n.normalize(); const A2 = d1.clone(), C2 = d2.clone(), N2 = n.clone(); seg(M[B + 1], o.brazo, o.e1, o.m, h, A2, N2); seg(M[B + 2], o.ante, o.e2, o.m, k2, C2, N2); M[B + 3].identity(); }
    const F = c.sk.boneMatrices; for (let i = 0; i < 27; i++) M[i].toArray(F, i * 16); if (c.sk.boneTexture) c.sk.boneTexture.needsUpdate = true;
  }
  const libera = c => { c.mat.dispose(); if (c.sk.boneTexture) c.sk.boneTexture.dispose(); };
  const tintar = (c, o) => { c.mat.userData.pinta(o); };
  /* el público: cuerpos de verdad, de pie, con ropa de calle; levantan los brazos en la tarjeta gráfica */
  function publico(lista, T0) {
    const grupos = []; for (const s of ["h", "m"]) for (const nv of [0, 1]) { const m = MOD.M["p" + s + nv], g = new THREE.BufferGeometry(), q = new Float32Array(m.nv * 3); for (let i = 0; i < m.nv * 3; i++) q[i] = m.p[i] / 16000; g.setAttribute("position", new THREE.BufferAttribute(q, 3)); g.setAttribute("normal", new THREE.BufferAttribute(m.n, 3, true)); g.setAttribute("bra", new THREE.BufferAttribute(m.b, 2, true)); g.setIndex(new THREE.BufferAttribute(m.i, 1));
      const L = lista.filter(o => o.s === s), n0 = L.length, G = new THREE.InstancedBufferGeometry().copy(g), dp = MOD.hueso[s].de_pie; const at = (k, t) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n0) * t), t); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, a); return a; }, A = { sitio: at("sitio", 4), modo: at("modo", 4), cCam: at("cCam", 3), cPan: at("cPan", 3), cPie: at("cPie", 3), cPel: at("cPel", 3) };
      const mt = new THREE.MeshStandardMaterial({ roughness: .85 }), H = dp.hombro, C = dp.codo; mt.onBeforeCompile = sh => { sh.uniforms.uT = T0; sh.vertexShader = "attribute vec2 bra; attribute vec4 sitio, modo; attribute vec3 cCam, cPan, cPie, cPel; uniform float uT; varying vec3 vRep, vCam, vPan, vPie, vPel; varying float vBra, vCor;\nmat2 gr(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
          float l = sign(bra.x), wb = smoothstep(.15, .7, abs(bra.x)), wc = smoothstep(.15, .7, bra.y), ale = step(.5, modo.y); vec3 q = position; float bat = ale * sin(uT * (5.0 + modo.x) + modo.x * 9.0);
          float ab = mix(-.62, mix(1.75, 1.05, modo.z), ale) + bat * .16, fl = mix(.25, mix(.75, 1.7, modo.z), ale) + bat * .22;
          mat2 r2 = gr(l * fl * wc), r1 = gr(l * ab * wb); q.xy = r2 * (q.xy - vec2(l * ${C[0].toFixed(3)}, ${C[1].toFixed(3)})) + vec2(l * ${C[0].toFixed(3)}, ${C[1].toFixed(3)}); q.xy = r1 * (q.xy - vec2(l * ${H[0].toFixed(3)}, ${H[1].toFixed(3)})) + vec2(l * ${H[0].toFixed(3)}, ${H[1].toFixed(3)});
          objectNormal.xy = r1 * r2 * objectNormal.xy; float be = sin(uT * .9 + modo.x * 6.0) * .03; q.x += be * max(0.0, q.y - .9); q.y += ale * step(.6, modo.w) * abs(sin(uT * 4.4 + modo.x * 7.0)) * .12; q *= .94 + .1 * modo.w; mat2 ry = gr(-sitio.w); q.xz = ry * q.xz; objectNormal.xz = ry * objectNormal.xz;
          vRep = position; vCam = cCam; vPan = cPan; vPie = cPie; vPel = cPel; vBra = abs(bra.x); vCor = modo.z;`)
        .replace("#include <begin_vertex>", "vec3 transformed = q + sitio.xyz;");
        sh.fragmentShader = "varying vec3 vRep, vCam, vPan, vPie, vPel; varying float vBra, vCor;\n" + sh.fragmentShader.replace("#include <color_fragment>", `vec3 c = vPie; float y = vRep.y, ax = abs(vRep.x);
          if (y < ${(dp.cadera + .03).toFixed(3)} && vBra < .3) c = y > mix(.09, ${(dp.cadera * .55).toFixed(3)}, step(.45, vCor)) ? vPan : vPie; if (y < .075) c = vec3(.06);
          if (y >= ${(dp.cadera + .03).toFixed(3)} && y < ${(dp.cuello + .012).toFixed(3)} && ax < ${(H[0] + (C[0] - H[0]) * .62).toFixed(3)}) c = vCam;
          if (y > ${(dp.cuello + .195).toFixed(3)} || (y > ${(dp.cuello + .10).toFixed(3)} && vRep.z < .02)) c = vPel; ${s === "m" ? `if (y > ${(dp.cuello + .02).toFixed(3)} && vRep.z < .0) c = vPel;` : ""}
          diffuseColor.rgb = c;`); };
      mt.customProgramCacheKey = () => "publico" + s; const me = new THREE.Mesh(G, mt); me.frustumCulled = false; me.castShadow = false; me.receiveShadow = true; grupos.push({ me, A, nv, L, G }); }
    const tc = new THREE.Color(); let ult = null;
    const reparte = cam => { if (ult && ult.distanceToSquared(cam) < 9) return; ult = cam.clone(); for (const g of grupos) { let n = 0; for (const o of g.L) { const d = (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2, cerca = d < (movil ? 100 : 400); if (d > 52900 || cerca === !!g.nv) continue; if (n >= (g.nv ? 900 : 80)) continue; g.A.sitio.setXYZW(n, o.x, o.y, o.z, o.r); g.A.modo.setXYZW(n, o.f, o.salta ? 1 : 0, o.u, o.v); for (const [k, c] of [["cCam", o.cam], ["cPan", o.pant], ["cPie", o.piel], ["cPel", o.pelo]]) { tc.set(c); g.A[k].setXYZ(n, tc.r, tc.g, tc.b); } n++; } g.G.instanceCount = n; for (const k in g.A) g.A[k].needsUpdate = true; } };
    return { mallas: grupos.map(g => g.me), reparte };
  }
  return { nuevo, mueve, detalle, libera, tintar, publico };
}
