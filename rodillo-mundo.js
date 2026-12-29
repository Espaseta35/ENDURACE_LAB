/* ENDURACE LAB · El mundo del rodillo: puertos y carreteras de verdad, tus salidas y el coche escoba.
   - Puertos y costa: puertos-datos.js (altura y trazado cada 100 m). motor.js los convierte en carretera.
   - Tus salidas: el recorrido de tus actividades de Garmin o de un archivo .GPX. Se quedan en este navegador.
   - El coche escoba: 12 etapas. Un coche sale 40 s detrás de ti a un ritmo calculado con tu FTP; hay que llegar antes de que te coja.
   Lo usa rodillo.js (window.RodilloMundo). La física es la misma que velocidad() en rodillo.js. */
(() => {
  const MT = window.RodilloMotor; if (!MT) return; const EN = document.documentElement.lang === "en";
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  const n1 = v => v.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), n0 = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, EN ? "," : ".");
  const ms = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  const hm = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`; }, hc = s => hm(s).replace(/(h \d+) min/, "$1");

  /* ---------- Carreteras: una altura y un punto cada 100 m, guardados como letras (como las polilíneas) ---------- */
  function abre(s) { const L = []; let v = 0, d = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i) - 63; v |= (c & 31) << d; if (c & 32) d += 5; else { L.push(v & 1 ? ~(v >> 1) : v >> 1); v = 0; d = 0; } } return L; }
  function cierra(L) { let s = ""; for (let v of L) { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } s += String.fromCharCode(v + 63); } return s; }
  const suma = L => { let a = 0; return L.map(v => a += v); }, saltos = L => L.map((v, i) => i ? v - L[i - 1] : v);
  /* f: [id, nombre, zona, salida, paisaje, tipo, km, alturas, trazado]. Tipo: p = puerto, c = costa, s = salida tuya */
  const ZONAS_EN = { Pirineos: "Pyrenees", Alpes: "Alps", Provenza: "Provence" }, NOMBRES_EN = { "costa-calella": "Calella coast", garraf: "Garraf coast", formentor: "Cape Formentor" };   /* puertos-datos.js está solo en español */
  function carretera(f) {
    if (EN && f[5] !== "s") f = [f[0], NOMBRES_EN[f[0]] || f[1], ZONAS_EN[f[2]] || f[2], ...f.slice(3)];
    const [slug, n, zona, desde, tema, tipo, km, a, ll] = f, alt = suma(abre(a)).map(v => v / 10), N = alt.length - 1, paso = km * 1000 / N; let xy = null, sube = 0;
    if (ll) { const la = [], lo = []; abre(ll).forEach((v, i) => (i % 2 ? lo : la).push(v)); const A = suma(la), O = suma(lo), k = Math.cos(A[0] / 1e5 * Math.PI / 180) * 1.1132; xy = A.map((y, i) => [(O[i] - O[0]) * k, (A[0] - y) * 1.10574]); }
    for (let i = 0; i < N; i++) sube += Math.max(0, alt[i + 1] - alt[i]);
    const z = d => { const x = lim(d * 1000 / paso, 0, N), i = Math.min(N - 1, Math.floor(x)); return alt[i] + (alt[i + 1] - alt[i]) * (x - i); };
    const kms = [], fin = Math.max(1, Math.ceil(km - .15)); for (let j = 0; j < fin; j++) { const b = j === fin - 1 ? km : j + 1; kms.push({ a: j, b, g: (z(b) - z(j)) / (b - j) / 10 }); }
    let duro = 0; kms.forEach((t, j) => { if (t.b - t.a > .5 && t.g > kms[duro].g) duro = j; });
    return { id: (tipo === "s" ? "tu-" : "pto-") + slug, slug, n, zona, desde, tema, tipo, km, alt, xy, paso, kms, duro, sube: Math.round(sube), media: (alt[N] - alt[0]) / km / 10, ini: Math.round(alt[0]), cima: Math.round(Math.max(...alt)), z };
  }
  let TODAS = null;
  const todas = () => TODAS || (TODAS = (window.PuertosDatos || []).map(carretera));
  const una = slug => todas().find(p => p.slug === slug) || null;
  /* Lo que necesita motor.js para dibujarla y rodar por ella */
  const definicion = P => P.def || (P.def = { id: P.id, nombre: P.n, d: P.zona, tema: P.tema, xy: P.xy, pasoXY: P.paso, puerto: P.tipo === "p", real: true, alt0: P.alt[0], P,
    t: P.alt.slice(1).map((z, i) => [P.paso, (z - P.alt[i]) / P.paso * 100]) });
  const porId = id => { const P = [...todas(), ...guardadas()].find(p => p.id === id); return P ? definicion(P) : null; };
  /* Perfil pequeño, con el color de cada kilómetro */
  function mini(P, w = 160, h = 40) {
    const mn = Math.min(...P.alt), alto = Math.max(Math.max(...P.alt) - mn, 90), X = d => (d / P.km * w).toFixed(1), Y = v => (h - 3 - (v - mn) / alto * (h - 8)).toFixed(1); let s = "", linea = "";
    for (const t of P.kms) { const L = []; for (let k = 0; k <= 5; k++) { const d = t.a + (t.b - t.a) * k / 5; L.push(`${X(d)},${Y(P.z(d))}`); } linea += L.join(" ") + " "; s += `<polygon points="${X(t.a)},${h} ${L.join(" ")} ${X(t.b)},${h}" fill="${MT.colorPend(t.g)}"/>`; }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${s}<polyline points="${linea}" fill="none" stroke="#f3f1ec" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>`;
  }

  /* ---------- Tiempos: qué velocidad sale con unos vatios en cada pendiente ---------- */
  const EXTRA = 9, VMAX = 60 / 3.6;
  function velocidad(p, g, m) { const s = Math.sin(Math.atan(g / 100)), c = Math.cos(Math.atan(g / 100)), k = m * 9.81 * (.004 * c + s); let a = 0, b = 30; for (let i = 0; i < 26; i++) { const v = (a + b) / 2; .5 * 1.2 * .32 * v ** 3 + k * v - p * .97 > 0 ? b = v : a = v; } return Math.min((a + b) / 2, VMAX); }
  const pend = P => P.g || (P.g = P.alt.slice(1).map((z, i) => (z - P.alt[i]) / P.paso * 100));
  /* Segundos acumulados cada 100 m; pot(i) = vatios en ese trozo */
  function tiempos(P, pot, peso) { const g = pend(P), T = [0]; g.forEach((x, i) => T.push(T[i] + P.paso / Math.max(.6, velocidad(pot(i), x, peso + EXTRA)))); return T; }
  /* Lo que se puede aguantar baja cuanto más dura: una hora = tu FTP */
  const aguante = s => lim((3600 / s) ** .07, .85, 1.16);
  /* «A buen ritmo»: el 88 % de lo que aguantarías a tope en ese tiempo */
  function ritmo(P, ftp, peso) {
    const k = ftp + "|" + peso; if (P.rit && P.rit.k === k) return P.rit; let s = P.km / 18 * 3600, w = 0;
    for (let i = 0; i < 5; i++) { w = ftp * .88 * aguante(s); const T = tiempos(P, () => w, peso); s = T[T.length - 1]; }
    return P.rit = { k, w: Math.round(w), s };
  }

  /* ---------- El coche escoba ---------- */
  const ETAPAS = ["cabo-de-gata", "la-manga", "flysch", "costa-calella", "garraf", "coll-de-rates", "formentor", "montserrat", "morcuera", "sa-calobra", "lagos-de-covadonga", "angliru"];
  const LS_ESC = "endurace-rodillo-escoba", VENTAJA = 40, dureza = n => .7 + .02 * (n - 1);
  /* Su ritmo: un tanto por ciento de lo que aguantas en ese tiempo (del 70 % en la primera al 92 % en la última), algo más subiendo y menos bajando */
  function coche(n, ftp, peso) {
    const P = una(ETAPAS[n - 1]); if (!P) return null;
    const f = pend(P).map(g => g > 2 ? 1.08 : g < -2 ? .5 : .98); let s = P.km / 26 * 3600, q = 1, w = 0, T = [0];
    for (let i = 0; i < 9; i++) { w = ftp * dureza(n) * aguante(s); T = tiempos(P, k => w * f[k] * q, peso); s = T[T.length - 1]; let m = 0; f.forEach((x, k) => m += (x * q) ** 4 * (T[k + 1] - T[k])); q /= (m / s) ** .25; }
    return { n, P, w: Math.round(w), T, s, pc: Math.round(w / ftp * 100) };
  }
  const dondeVa = (C, t) => { t -= VENTAJA; if (t <= 0) return 0; const T = C.T, N = T.length - 1; if (t >= C.s) return C.P.km * 1000 + (t - C.s) * 8; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= t ? a = m : b = m; } return (a + (t - T[a]) / (T[a + 1] - T[a])) * C.P.paso; };
  const pasaPor = (C, d) => { const x = lim(d / C.P.paso, 0, C.T.length - 1), i = Math.min(C.T.length - 2, Math.floor(x)); return C.T[i] + (C.T[i + 1] - C.T[i]) * (x - i); };
  /* Segundos que le sacas en el metro d si llevas t segundos (0 o menos: te ha cogido) */
  const margen = (C, d, t) => pasaPor(C, d) + VENTAJA - t;
  const metas = C => [0, VENTAJA + C.s * .02, VENTAJA + C.s * .05];
  const estrellas = (C, m) => m <= 0 ? 0 : metas(C).filter(x => m >= x).length;
  const escoba = () => store.get(LS_ESC, {}) || {};
  const abierta = n => n === 1 || !!(escoba()[n - 1] || {}).e || !!(escoba()[n] || {}).e;
  const logradas = () => ETAPAS.filter((_, i) => (escoba()[i + 1] || {}).e).length;
  /* Apunta el resultado si mejora el que había */
  function apuntar(n, r) { const E = escoba(), y = E[n]; if (!y || r.e > (y.e || 0) || (r.e === (y.e || 0) && r.m > y.m)) { E[n] = r; store.set(LS_ESC, E); return true; } return false; }
  const signos = (e, de = 3) => `<span class="es-st" aria-label="${e} de ${de} estrellas">${Array.from({ length: de }, (_, i) => `<i${i < e ? ' class="on"' : ""}>★</i>`).join("")}</span>`;

  /* ---------- Tus salidas (Garmin) y archivos .GPX ---------- */
  const LS_TUS = "endurace-rodillo-salidas", MAXG = 24; let TUS = null;
  function guardadas() { if (!TUS) TUS = (store.get(LS_TUS, []) || []).map(f => { try { const P = carretera(f); P.enCuenta = !!f[9]; return P; } catch (e) { return null; } }).filter(Boolean); return TUS; }
  const metros = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742000 * Math.asin(Math.min(1, Math.sqrt(h))); };
  /* D: metros; A: altura; LL: puntos [lat, lon] o null. Deja un punto cada 100 m, con la altura suavizada (los GPS tiemblan) */
  function preparar(id, nombre, zona, D, A, LL) {
    const total = D[D.length - 1]; if (!(total >= 1000)) throw "corta"; if (total > 120000) throw "larga";
    const en = (X, d, i) => { const q = D[i + 1] > D[i] ? (d - D[i]) / (D[i + 1] - D[i]) : 0; return X[i] + (X[i + 1] - X[i]) * lim(q, 0, 1); };
    const fino = [], M = Math.round(total / 20); let i = 0; for (let k = 0; k <= M; k++) { const d = total * k / M; while (i < D.length - 2 && D[i + 1] < d) i++; fino.push(en(A, d, i)); }
    const N = Math.max(10, Math.round(total / 100)), alt = [], la = [], lo = []; i = 0;
    for (let k = 0; k <= N; k++) {
      const d = total * k / N, c = Math.round(d / total * M); let s = 0, p = 0; for (let j = -6; j <= 6; j++) { const x = fino[lim(c + j, 0, M)], q = 7 - Math.abs(j); s += x * q; p += q; } alt.push(s / p);
      if (LL) { while (i < D.length - 2 && D[i + 1] < d) i++; la.push(Math.round(en(LL.map0, d, i) * 1e5)); lo.push(Math.round(en(LL.map1, d, i) * 1e5)); }
    }
    for (let k = 1; k <= N; k++) alt[k] = alt[k - 1] + lim(alt[k] - alt[k - 1], -total / N * .18, total / N * .22);   /* ninguna carretera pasa de ahí */
    const mx = Math.max(...alt), mn = Math.min(...alt), tema = mx > 1000 ? "alpes" : mn < 25 && mx < 400 ? "costa" : "campo";
    const f = [id, String(nombre || "").slice(0, 60), zona, "", tema, "s", Math.round(total / 10) / 100, cierra(saltos(alt.map(z => Math.round(z * 10)))), LL ? cierra(saltos(la).flatMap((v, k) => [v, saltos(lo)[k]])) : ""];
    let L = [f, ...(store.get(LS_TUS, []) || []).filter(x => x[0] !== id)].slice(0, MAXG); while (!store.set(LS_TUS, L) && L.length > 1) L = L.slice(0, -1);
    TUS = null; subirSalida(id); return carretera(f);
  }
  const columnas = P => ({ map0: P.map(p => p[0]), map1: P.map(p => p[1]) });
  function deGpx(txt, archivo) {
    const x = new DOMParser().parseFromString(txt, "application/xml"); let L = [...x.getElementsByTagName("trkpt")]; if (L.length < 2) L = [...x.getElementsByTagName("rtept")]; if (L.length < 2) throw "vacio";
    const P = [], A = [], D = []; let ult = null, conAlt = 0;
    for (const e of L) { const p = [+e.getAttribute("lat"), +e.getAttribute("lon")]; if (!isFinite(p[0]) || !isFinite(p[1])) continue; const d = P.length ? metros(P[P.length - 1], p) : 0; if (P.length && d < 1) continue;
      const z = e.getElementsByTagName("ele")[0], v = z ? +z.textContent : NaN; if (isFinite(v)) { ult = v; conAlt++; } P.push(p); D.push(D.length ? D[D.length - 1] + d : 0); A.push(ult); }
    if (P.length < 2) throw "vacio"; const pri = A.find(v => v != null); for (let i = 0; i < A.length; i++) if (A[i] == null) A[i] = pri ?? 0;
    const nom = x.querySelector("trk > name, rte > name, metadata > name"), n = (nom && nom.textContent.trim()) || String(archivo || "").replace(/\.[^.]+$/, "") || "Mi ruta";
    let h = 7; for (const c of n + Math.round(D[D.length - 1])) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return { P: preparar("g" + h.toString(36), n, "Archivo GPX", D, A, columnas(P)), llano: conAlt < P.length * .5 };
  }
  /* Tus últimas salidas de bici al aire libre (con la distancia y el desnivel; el recorrido se pide al elegirla) */
  async function salidasGarmin() {
    const A = window.Analisis && await Analisis.cargar(120); if (!A) return null;
    return { u: A.u, L: A.S.filter(s => s.t === "bike" && !s.cinta && s.aid && s.km >= 5 && s.km <= 120).sort((a, b) => b.f.localeCompare(a.f)).slice(0, 8) };
  }
  const fechaCorta = f => new Date(f + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
  async function deGarmin(s, u) {
    const d = await Garmin.detalle(s.aid, u && u.id), S = d && d.series; if (!S || !Array.isArray(S.d) || !Array.isArray(S.alt)) throw "sindatos";
    const D = [], A = [], I = []; let ult = null, max = -1; S.d.forEach((m, i) => { if (S.alt[i] != null) ult = S.alt[i]; if (m == null || ult == null || m <= max) return; max = m; D.push(m); A.push(ult); I.push(i); });
    if (D.length < 10) throw "sindatos"; const d0 = D[0]; for (let i = 0; i < D.length; i++) D[i] -= d0;
    let LL = null; if (Array.isArray(d.ruta) && d.ruta.length > 10) {
      if (d.ruta.length === S.d.length) LL = columnas(I.map(i => d.ruta[i]));
      else { const c = [0]; for (let i = 1; i < d.ruta.length; i++) c.push(c[i - 1] + metros(d.ruta[i - 1], d.ruta[i])); const k = c[c.length - 1] / D[D.length - 1]; let j = 0; LL = columnas(D.map(m => { while (j < c.length - 2 && c[j + 1] < m * k) j++; const q = lim((m * k - c[j]) / Math.max(1, c[j + 1] - c[j]), 0, 1), a = d.ruta[j], b = d.ruta[j + 1]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; })); }
    }
    return preparar("a" + s.aid, s.n || "Tu salida", fechaCorta(s.f), D, A, LL);
  }
  function olvidar(id) { store.set(LS_TUS, (store.get(LS_TUS, []) || []).filter(f => "tu-" + f[0] !== id)); TUS = null; if (window.Cuenta && Cuenta.quitarGuardado) Cuenta.quitarGuardado("ruta:" + id.slice(3)); }
  /* También en tu cuenta, para verlas en todos tus aparatos. f[9] = 1: ya está subida (si luego no aparece en la cuenta, es que la borraste en otro sitio) */
  async function subirSalida(id) {
    const f = (store.get(LS_TUS, []) || []).find(x => x[0] === id); if (!f || !window.Cuenta || !Cuenta.ponerGuardado || !(await Cuenta.ponerGuardado("ruta:" + id, f.slice(0, 9)))) return;
    const L = store.get(LS_TUS, []) || [], g = L.find(x => x[0] === id); if (g) { g[9] = 1; store.set(LS_TUS, L); if (TUS) TUS.forEach(P => { if (P.slug === id) P.enCuenta = true; }); }
  }
  async function sincronizarSalidas() {
    const N = window.Cuenta && Cuenta.leerGuardado ? await Cuenta.leerGuardado("ruta:") : null; if (!N) return false;
    const L = store.get(LS_TUS, []) || [], nube = N.map(x => x.datos).filter(f => Array.isArray(f) && f.length >= 8 && f[5] === "s" && typeof f[7] === "string"), hay = new Set(nube.map(f => f[0]));
    const quedan = L.filter(f => !f[9] || hay.has(f[0])), M = [...quedan, ...nube.filter(f => !quedan.some(x => x[0] === f[0])).map(f => [...f.slice(0, 9), 1])].slice(0, MAXG), cambia = JSON.stringify(M) !== JSON.stringify(L);
    if (cambia) { store.set(LS_TUS, M); TUS = null; } for (const f of M) if (!f[9]) await subirSalida(f[0]); return cambia;
  }

  /* ---------- Textos de la vista previa ---------- */
  /* En las rutas llanas, el dibujo es más bajo y sin números */
  const dibujo = (P, R) => { const llana = Math.max(...P.kms.map(t => Math.abs(t.g))) < 2.5; return `<div class="ro-alti">${MT.altimetria(R, 400, llana ? 74 : 130, !llana && P.kms.length <= 24)}</div>`; };
  function previaPuerto(P, R, ftp, peso) {
    const r = ritmo(P, ftp, peso), d = P.kms[P.duro], k = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    return `${dibujo(P, R)}
      <dl class="st ro-cif">${k("Distancia", n1(P.km) + " km")}${k("Desnivel", n0(P.sube) + " m")}${P.tipo === "p" ? k("Media", n1(P.media) + "&nbsp;%") : k("Punto más alto", n0(P.cima) + " m")}${k("Lo más duro", `${n1(d.g)}&nbsp;%<small>km ${d.a + 1}</small>`)}</dl>
      <p class="ro-sum">A buen ritmo, con <b>${r.w} W</b>, son unos <b>${hm(r.s)}</b>. ${P.tipo === "p" ? `Sales a ${n0(P.ini)} m de altura y acabas a ${n0(P.cima)} m.` : "El rodillo pone la pendiente de cada tramo."}</p>
      ${P.tipo === "p" && !EN ? `<p class="ro-sum"><a class="ro-enl" href="/puertos/${P.slug}">Ver la ficha del puerto</a></p>` : ""}`;
  }
  function previaEtapa(n, R, ftp, peso) {
    const C = coche(n, ftp, peso), M = metas(C), y = escoba()[n];
    return `${dibujo(C.P, R)}
      <p class="ro-sum"><b>${n1(C.P.km)} km</b> · ${n0(C.P.sube)} m de desnivel · ${esc(C.P.zona)}</p>
      <p class="ro-sum">El coche escoba sale <b>40 segundos</b> detrás de ti y va a <b>${C.w} W</b>, el ${C.pc}&nbsp;% de tu FTP. Tienes que llegar antes de <b>${ms(C.s + VENTAJA)}</b> sin que te coja.</p>
      <ul class="es-met"><li>${signos(1)}<span>Llega antes que el coche</span></li><li>${signos(2)}<span>Sácale ${ms(M[1])}</span></li><li>${signos(3)}<span>Sácale ${ms(M[2])}</span></li></ul>
      ${y && y.e ? `<p class="ro-nota">Tu mejor resultado: le sacaste <b>${ms(y.m)}</b>.</p>` : ""}`;
  }

  /* ---------- El retrovisor: el coche crece según se acerca ---------- */
  function furgo(x, cx, by, s, luz) {   /* vista de frente; s = píxeles por metro */
    x.save(); x.translate(cx, by); x.scale(s, s);
    x.fillStyle = "rgba(0,0,0,.4)"; x.beginPath(); x.ellipse(0, 0, 1.25, .16, 0, 0, 7); x.fill();
    x.fillStyle = "#0d0e11"; x.fillRect(-.95, -.42, .3, .42); x.fillRect(.65, -.42, .3, .42);
    x.fillStyle = "#f3f1ec"; x.beginPath(); x.moveTo(-1, -.28); x.lineTo(1, -.28); x.lineTo(1, -1.15); x.lineTo(.86, -2.2); x.lineTo(-.86, -2.2); x.lineTo(-1, -1.15); x.closePath(); x.fill();
    x.fillStyle = "#16202b"; x.beginPath(); x.moveTo(-.86, -1.2); x.lineTo(.86, -1.2); x.lineTo(.74, -1.98); x.lineTo(-.74, -1.98); x.closePath(); x.fill();
    x.fillStyle = "rgba(255,255,255,.14)"; x.beginPath(); x.moveTo(-.6, -1.2); x.lineTo(-.2, -1.2); x.lineTo(-.05, -1.98); x.lineTo(-.45, -1.98); x.closePath(); x.fill();
    x.fillStyle = "#ff5b1f"; x.fillRect(-1, -1.12, 2, .2);
    x.fillStyle = "#24262b"; x.fillRect(-.6, -.72, 1.2, .26);
    x.fillStyle = "#fff3cf"; x.beginPath(); x.ellipse(-.78, -.62, .16, .13, 0, 0, 7); x.ellipse(.78, -.62, .16, .13, 0, 0, 7); x.fill();
    /* luces del techo y dos escobas atadas */
    x.strokeStyle = "#b98a4a"; x.lineWidth = .07; x.beginPath(); x.moveTo(-.7, -2.24); x.lineTo(-.95, -2.95); x.moveTo(.7, -2.24); x.lineTo(.95, -2.95); x.stroke();
    x.fillStyle = "#d8b070"; [-1, 1].forEach(l => { x.beginPath(); x.moveTo(l * .88, -2.86); x.lineTo(l * 1.06, -2.92); x.lineTo(l * 1.28, -3.42); x.lineTo(l * .84, -3.3); x.closePath(); x.fill(); });
    x.fillStyle = "#2a2c32"; x.fillRect(-.5, -2.36, 1, .16); x.fillStyle = luz ? "#ffb400" : "#7a5a12"; x.fillRect(-.46, -2.46, .38, .16); x.fillStyle = luz ? "#7a5a12" : "#ffb400"; x.fillRect(.08, -2.46, .38, .16);
    x.restore();
  }
  function espejo(x, W, H, dist, m, t, tema) {
    const T = MT.TEMAS[tema] || MT.TEMAS.campo, hz = H * .42, luz = Math.floor(t * 4) % 2 === 0;
    x.clearRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, T.cielo[0]); g.addColorStop(1, T.cielo[1]); x.fillStyle = g; x.fillRect(0, 0, W, hz + 1);
    x.fillStyle = T.montes[2]; x.beginPath(); x.moveTo(0, hz + 1); [.1, .24, .4, .58, .76, .9, 1].forEach((p, i) => x.lineTo(W * p, hz - H * (i % 2 ? .1 : .04))); x.lineTo(W, hz + 1); x.closePath(); x.fill();
    x.fillStyle = T.suelo[0]; x.fillRect(0, hz, W, H - hz); x.fillStyle = T.asfalto[0]; x.beginPath(); x.moveTo(W * .5 - 2, hz); x.lineTo(W * .5 + 2, hz); x.lineTo(W * .98, H); x.lineTo(W * .02, H); x.closePath(); x.fill();
    x.strokeStyle = T.linea; x.lineWidth = Math.max(1, W * .008); x.setLineDash([H * .07, H * .07]); x.lineDashOffset = t * 60 % (H * .14); x.beginPath(); x.moveTo(W * .5, H); x.lineTo(W * .5, hz + H * .06); x.stroke(); x.setLineDash([]);
    if (dist != null) {
      const s = H * .36 * 6 / (6 + Math.max(0, dist)), by = hz + (H * .97 - hz) * 6 / (6 + Math.max(0, dist)) + 1;
      if (s > 1.1) furgo(x, W * .5, by, s, luz); else { x.fillStyle = "#f3f1ec"; x.fillRect(W * .5 - 1.5, by - 3, 3, 3); }
      if (luz) { const r = Math.max(5, s * 1.6), gg = x.createRadialGradient(W * .5, by - s * 2.3, 0, W * .5, by - s * 2.3, r * 2); gg.addColorStop(0, "rgba(255,180,0,.55)"); gg.addColorStop(1, "rgba(255,180,0,0)"); x.fillStyle = gg; x.fillRect(0, 0, W, H); }
    }
    x.fillStyle = "rgba(255,255,255,.05)"; x.beginPath(); x.moveTo(W * .1, 0); x.lineTo(W * .34, 0); x.lineTo(W * .12, H); x.lineTo(-W * .12, H); x.closePath(); x.fill();
  }

  /* ---------- El dorsal para compartir (1080 × 1350): el de una etapa o el de un puerto ---------- */
  function dorsal(D) {   /* etapa: { n, m, t, e } · puerto: { P, t, w } */
    const et = !D.P, P = D.P || una(ETAPAS[D.n - 1]), c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d");
    const f = (p, s, a = 112) => { x.font = `${p} ${s}px Archivo, Impact, sans-serif`; try { x.fontStretch = a >= 112 ? "semi-expanded" : "normal"; } catch (e) {} }, mide = (t, max, p, s) => { f(p, s); while (x.measureText(t).width > max && s > 20) f(p, s -= 2); return s; };
    const caja = (a, b, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); }, tit = et ? "LE GANÉ AL COCHE ESCOBA" : "PUERTO SUBIDO EN CASA", franja = et ? `ETAPA ${D.n} DE 12` : P.zona.toUpperCase(), pie = et ? P.n.toUpperCase() : `${n1(P.km)} KM AL ${n1(P.media)} %`;
    x.fillStyle = "#0b0b0d"; x.fillRect(0, 0, 1080, 1350); const g = x.createRadialGradient(540, 420, 60, 540, 420, 900); g.addColorStop(0, "rgba(255,91,31,.26)"); g.addColorStop(1, "rgba(255,91,31,0)"); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.textAlign = "center"; x.fillStyle = "#f3f1ec"; mide(tit, 940, 800, 74); x.fillText(tit, 540, 150);
    /* el papel del dorsal, con sus imperdibles */
    x.save(); x.translate(540, 560); x.rotate(-.025); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 50; x.shadowOffsetY = 18; x.fillStyle = "#f6f3ec"; caja(-400, -310, 800, 620, 34); x.fill(); x.shadowColor = "transparent";
    x.save(); caja(-400, -310, 800, 620, 34); x.clip(); x.fillStyle = "#ff5b1f"; x.fillRect(-400, -310, 800, 118); x.fillStyle = "#17181b"; x.fillRect(-400, 214, 800, 96); x.restore();
    x.fillStyle = "#0b0b0d"; mide(franja, 560, 800, 58); x.fillText(franja, 0, -230); x.fillStyle = "#f6f3ec"; mide(pie, 640, 800, 56); x.fillText(pie, 0, 281);
    x.fillStyle = "#17181b";
    if (et) { f(900, 300, 125); x.fillText(String(D.n), 0, 88); x.font = "700 88px Inter, sans-serif"; [0, 1, 2].forEach(i => { x.fillStyle = i < D.e ? "#ff5b1f" : "#d8d3c8"; x.fillText("★", (i - 1) * 116, 192); }); }
    else { const W = P.n.toUpperCase().split(" "), L = []; if (W.length < 2) L.push(W[0]); else { let k = 1, mejor = 1e9; for (let i = 1; i < W.length; i++) { const v = Math.max(W.slice(0, i).join(" ").length, W.slice(i).join(" ").length); if (v < mejor) { mejor = v; k = i; } } L.push(W.slice(0, k).join(" "), W.slice(k).join(" ")); }
      const s = Math.min(...L.map(t => mide(t, 700, 900, L.length > 1 ? 150 : 200))); f(900, s); L.forEach((t, i) => x.fillText(t, 0, 11 + s * .36 + (i - (L.length - 1) / 2) * s * 1.02)); }
    for (const [a, b] of [[-355, -265], [355, -265], [-355, 262], [355, 262]]) { x.fillStyle = "#0b0b0d"; x.beginPath(); x.arc(a, b, 11, 0, 7); x.fill(); x.strokeStyle = "#b9bcc2"; x.lineWidth = 6; x.beginPath(); x.moveTo(a - 26, b - 12); x.lineTo(a + 26, b + 10); x.stroke(); }
    x.restore();
    /* las tres cifras y el perfil */
    [["TIEMPO", ms(D.t)], et ? ["LE SAQUÉ", ms(D.m)] : ["POTENCIA", D.w + " W"], ["DESNIVEL", n0(P.sube) + " m"]].forEach(([k, v], i) => { const X = 200 + i * 340; x.fillStyle = "#8d8b86"; x.font = "700 27px Inter, sans-serif"; x.fillText(k, X, 985); x.fillStyle = "#f3f1ec"; mide(v, 300, 800, 68); x.fillText(v, X, 1056); });
    const mn = Math.min(...P.alt), al = Math.max(Math.max(...P.alt) - mn, 90), X = d => 80 + d / P.km * 920, Y = v => 1240 - (v - mn) / al * 112;
    for (const t of P.kms) { x.fillStyle = MT.colorPend(t.g); x.beginPath(); x.moveTo(X(t.a), 1246); for (let k = 0; k <= 8; k++) { const d = t.a + (t.b - t.a) * k / 8; x.lineTo(X(d), Y(P.z(d))); } x.lineTo(X(t.b) - 2, 1246); x.closePath(); x.fill(); }
    x.fillStyle = "#c9c6c0"; x.font = "600 29px Inter, sans-serif"; x.textAlign = "left"; x.fillText(et ? `${n1(P.km)} km · ${P.zona}` : `Cima a ${n0(P.cima)} m`, 80, 1304); x.textAlign = "right"; x.fillStyle = "#ff5b1f"; x.font = "700 29px Inter, sans-serif"; x.fillText("endurace-lab.com", 1000, 1304);
    return c;
  }

  window.RodilloMundo = { ETAPAS, VENTAJA, todas, una, porId, definicion, mini, ritmo, coche, dondeVa, pasaPor, margen, metas, estrellas, escoba, abierta, logradas, apuntar, signos, guardadas, deGpx, salidasGarmin, deGarmin, olvidar, sincronizarSalidas, fechaCorta, previaPuerto, previaEtapa, furgo, espejo, dorsal, ms, hm, hc, n0, n1 };
})();
