/* ENDURACE LAB · Rodillo: haz tus entrenos de bici en casa con el rodillo conectado por Bluetooth.
   - Rodillo inteligente (FTMS: Wahoo, Tacx, Elite, Saris, Garmin…) o potenciómetro (Cycling Power), y pulsómetro.
   - Más sensores: potenciómetro aparte (el ERG se guía por él), sensor de cadencia y sensor de velocidad (rodillo clásico con potencia estimada).
   - Modo ERG: el rodillo pone los vatios de cada paso del entreno. Modo libre: tú eliges la pendiente.
   - Entrenos: tu calendario (los tuyos y los de tu entrenador), el que tienes en el editor y sesiones rápidas.
   - Puertos de verdad, tus salidas y el coche escoba (rodillo-mundo.js), con los recorridos inventados de motor.js.
   - Al acabar: resumen, guardar en tu cuenta, subir a Intervals.icu o descargar el archivo .TCX.
   Solo Chrome y Edge (ordenador y Android) tienen Bluetooth en la web. Usa cuenta.js y garmin.js si están. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const ft = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const hm = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`; };
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const BT = !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  /* Dónde se abre: dentro de una app (Instagram, TikTok, Facebook…) en Android, en un iPhone o iPad, o en otro navegador.
     El navegador de esas apps no da Bluetooth a las webs: hay que abrir la página en Chrome */
  const UA = navigator.userAgent || "", ANDROID = /Android/i.test(UA), IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const SITIO = ANDROID && /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|; wv\)/i.test(UA) ? "app" : BT ? "" : IOS ? "ios" : "otro";
  const LS_FTP = "endurace-rodillo-ftp", LS_PESO = "endurace-rodillo-peso", LS_REC = "endurace-rodillo-grabacion", LS_IV = "endurace-intervals";
  const claveIV = () => { try { return localStorage.getItem(LS_IV) || ""; } catch (e) { return ""; } };

  /* Lo tuyo se junta siempre con lo que ya haya en tu cuenta: en las marcas gana la mejor y en lo demás, lo último que tocaste */
  const masNuevo = (a, b) => !a ? b : !b ? a : (b.mod || 0) > (a.mod || 0) ? b : a;
  const JUNTA = {
    rodillo: (a, b) => { if (!a || !b) return a || b; const g = (b.xp || 0) > (a.xp || 0) ? b : a; return { ...g, logros: { ...a.logros, ...b.logros }, rutas: { ...a.rutas, ...b.rutas } }; },
    rodilloMejores: (a, b) => { const G = { ...a }; for (const k in b || {}) if (b[k] && (!G[k] || b[k].w > G[k].w)) G[k] = b[k]; return G; },
    rodilloTramos: (a, b) => { const M = { ...a }; for (const k in b || {}) if (!M[k] || b[k] < M[k]) M[k] = b[k]; return M; },
    rodilloEscoba: (a, b) => { const E = { ...a }; for (const n in b || {}) if (b[n] && (!E[n] || b[n].e > E[n].e || (b[n].e === E[n].e && b[n].m > E[n].m))) E[n] = b[n]; return E; },
    rodilloPlan: (a, b) => { const p = masNuevo(a, b); return a && b && a.id && a.id === b.id && a.ini === b.ini ? { ...p, hechos: { ...a.hechos, ...b.hechos } } : p; },
    rodilloRutas: (a, b) => { const A = a || [], B = Array.isArray(b) ? b : []; return [...new Set([...A, ...B].map(r => r.id))].map(id => masNuevo(A.find(r => r.id === id), B.find(r => r.id === id))).sort((x, y) => (y.mod || 0) - (x.mod || 0)).slice(0, 24); },
    rodilloSocial: masNuevo, rodilloYo: masNuevo
  };
  /* El perfil viaja en cada petición: de tus recorridos solo suben los que caben */
  const cabe = L => { let n = 0; return L.filter(r => (n += JSON.stringify(r).length) < 3000); }, juntos = (k, a, b) => k === "rodilloRutas" ? cabe(JUNTA[k](a, b)) : JUNTA[k] ? JUNTA[k](a, b) : a;
  const enCuenta = async campos => { try { if (window.Cuenta && Cuenta.activo && await Cuenta.usuario()) await Cuenta.cambiarDatos(d => Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, juntos(k, v, d[k])]))); } catch (e) { console.warn("cuenta", e); } };

  /* ---------- Perfil: FTP y peso ---------- */
  const META = (() => { try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)); const v = k && JSON.parse(localStorage.getItem(k)); return (v && v.user && v.user.user_metadata && v.user.user_metadata.perfil) || {}; } catch (e) { return {}; } })();
  let FTP = +store.get(LS_FTP, 0) || +META.ftp || 200, PESO = +store.get(LS_PESO, 0) || +META.peso || 75;

  /* ---------- Entrenos: del formato del editor (v1) y del creador del entrenador (v2) a pasos planos ---------- */
  /* Cada paso: n (nombre), s (segundos) o m (metros) u open, lo/hi (% FTP), rampa, hrz (zona de pulso), cad, nota */
  const NOM1 = { cal: "Calentamiento", tec: "Técnica", trab: "Serie", rec: "Recuperación", rodaje: "Continuo", calma: "Calma" };
  const NOM2 = { cal: "Calentamiento", act: "Serie", rec: "Recuperación", calma: "Enfriamiento", desc: "Descanso" };
  const ZW = { 1: [45, 55], 2: [62, 72], 3: [78, 88], 4: [92, 102], 5: [108, 118], 6: [125, 145], 7: [150, 170] };
  const ZH = { 1: [48, 55], 2: [62, 70], 3: [78, 86], 4: [92, 100], 5: [104, 112] };
  const deHr = pct => pct < 81 ? ZH[1] : pct < 90 ? ZH[2] : pct < 94 ? ZH[3] : pct < 100 ? ZH[4] : ZH[5];
  function planos(ed) {
    if (!ed || !Array.isArray(ed.pasos)) return [];
    const out = [], v2 = ed.v === 2;
    const uno = p => {
      const q = { n: v2 ? p.n || NOM2[p.t] || "Paso" : NOM1[p.tipo] || "Paso", s: 0, m: 0, open: false, lo: 60, hi: 60, rampa: false, hrz: 0, cad: null, nota: p.nota || "" };
      if (p.dt === "dist") q.m = +p.dv || 0; else if (p.dt === "open") q.open = true; else q.s = +p.dv || 0;
      if (v2) {
        if (p.t === "desc") { q.lo = q.hi = 40; }
        else if (ed.base === "hr") { const a = deHr(+p.lo || 70), b = deHr(+p.hi || +p.lo || 70); q.lo = a[0]; q.hi = b[1]; q.hrz = 1; q.hrPct = [+p.lo, +p.hi || +p.lo]; }
        else { q.lo = +p.lo || 60; q.hi = +p.hi || q.lo; q.rampa = !!p.rampa && q.hi !== q.lo; }
        if (p.cad && +p.cad[0]) q.cad = [+p.cad[0], +p.cad[1] || +p.cad[0]];
      } else if (p.tt === "ftp") { q.lo = +p.ta || 60; q.hi = +p.tb || q.lo; }
      else if (p.tt === "zw") { [q.lo, q.hi] = ZW[+p.ta] || ZW[2]; }
      else if (p.tt === "zhr") { [q.lo, q.hi] = ZH[+p.ta] || ZH[2]; q.hrz = +p.ta || 2; }
      if (p.libre) q.libre = true;
      if (q.s || q.m || q.open) out.push(q);
    };
    const recorrer = l => (l || []).forEach(b => b.k === "rep" ? Array.from({ length: Math.max(1, +b.n || 1) }, () => recorrer(b.pasos)) : uno(b));   /* bloques dentro de bloques */
    recorrer(ed.pasos);
    return out;
  }
  /* Duración estimada de un paso (los de distancia, a unos 30 km/h) */
  const segsDe = q => q.s || (q.m ? q.m / 8.3 : 300);
  const durTotal = L => L.reduce((a, q) => a + segsDe(q), 0);
  const pctMedio = q => (q.lo + q.hi) / 2;

  /* Sesiones rápidas (en % de tu FTP) */
  const P = (n, s, lo, hi = lo, extra) => Object.assign({ k: "paso", t: n, dt: "time", dv: s, lo, hi }, extra || {});
  const R = (n, ...pasos) => ({ k: "rep", n, pasos });
  const RAPIDAS = [
    { id: "z2", nombre: "Resistencia 45 min", d: "Z2 continuo, el motor aeróbico", ed: { v: 2, dep: "Ride", base: "power", pasos: [P("cal", 600, 50, 65, { rampa: true }), P("act", 1800, 65, 72), P("calma", 300, 55, 45, { rampa: true })] } },
    { id: "ss", nombre: "Sweet spot 3 × 10 min", d: "Justo por debajo del umbral", ed: { v: 2, dep: "Ride", base: "power", pasos: [P("cal", 600, 50, 75, { rampa: true }), R(3, P("act", 600, 88, 92), P("rec", 300, 55)), P("calma", 300, 50)] } },
    { id: "um", nombre: "Umbral 2 × 15 min", d: "Para subir tu FTP", ed: { v: 2, dep: "Ride", base: "power", pasos: [P("cal", 720, 50, 80, { rampa: true }), R(2, P("act", 900, 95, 100), P("rec", 360, 55)), P("calma", 420, 50)] } },
    { id: "vo2", nombre: "VO2máx 5 × 3 min", d: "Series duras con la misma recuperación", ed: { v: 2, dep: "Ride", base: "power", pasos: [P("cal", 720, 50, 80, { rampa: true }), R(5, P("act", 180, 112, 118), P("rec", 180, 50)), P("calma", 480, 50)] } },    { id: "ftp", nombre: "Test de FTP 20 min", d: "Tu FTP es el 95 % de tu media en los 20 min", ed: { v: 2, dep: "Ride", base: "power", pasos: [P("cal", 900, 50, 75, { rampa: true }), R(3, P("act", 60, 110), P("rec", 60, 50)), P("rec", 300, 50), P("act", 1200, 100, 100, { libre: true, nota: "Sin ERG: da todo lo que puedas, constante de principio a fin" }), P("calma", 600, 45)] }, test: true },
  ];

  /* ---------- Estado ---------- */
  const S = {
    sel: null,          /* { nombre, pasos, origen, fecha, test } */
    modo: "erg",        /* erg | libre */
    ajuste: 100,        /* % de intensidad del ERG */
    pendiente: 0,       /* % en modo libre */
    vivo: { p: 0, cad: 0, hr: 0, bal: 0 }, vistos: { p: 0, cad: 0, hr: 0 }, fuente: {}, sen: { kmh: 0 },
    p3: [],             /* últimos 3 s de potencia */
    corriendo: false, pausa: false, autoPausa: false, fin: false,
    t: 0, i: 0, tPaso: 0, dPaso: 0, dist: 0, v: 0,
    muestras: [], inicio: null, objetivo: 0, ultimoEnvio: { w: -1, g: null, t: 0 },
  };
  const MT = window.RodilloMotor;
  const kmTxt = m => (m / 1000).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const DEV = { rodillo: null, pulso: null, pot: null, cad: null, vel: null, sim: false, ftms: false, cp: null, cola: Promise.resolve(), vistoRod: 0, est: { pot: {}, cad: {}, vel: {}, extra: {} } };

  /* ---------- Fuentes: cada aparato apunta aquí lo que mide y cada segundo me quedo con el mejor ---------- */
  /* Potencia: potenciómetro > rodillo > estimada (rodillo clásico). Cadencia: sensor > potenciómetro > rodillo. Pulso: pulsómetro > rodillo */
  const FU = { p: {}, cad: {}, hr: {}, bal: {} };
  const GIRA = {};   /* fuentes de cadencia que ya han dado alguna vuelta: solo de esas me creo un 0 */
  const apunta = (k, f, v) => { if (k === "p" && v > 2500) return;   /* dato imposible: fallo de la señal */
    const a = FU[k][f] || {}; FU[k][f] = { v, t: Date.now(), s: (a.s || 0) + v, n: (a.n || 0) + 1 }; if (k === "cad" && v > 20) GIRA[f] = true; };
  const ORDEN = { p: ["pm", "rod", "virt"], cad: ["cad", "vel", "pm", "rod", "rodx"], hr: ["pul", "rod"], bal: ["pm", "rod"] };
  const CADUCA = { p: 2500, cad: 3000, hr: 4000, bal: 3500 };   /* ms sin datos nuevos hasta darlo por perdido */
  const fresca = (k, f) => !!(FU[k][f] && Date.now() - FU[k][f].t < CADUCA[k]);
  function fuentes() {
    for (const k of ["p", "cad", "hr", "bal"]) {
      const f = (k === "cad" && ORDEN[k].find(x => fresca(k, x) && GIRA[x])) || ORDEN[k].find(x => fresca(k, x)); S.fuente[k] = f || null;
      if (f) { const x = FU[k][f]; S.vivo[k] = k === "p" && x.v && x.n ? Math.round(x.s / x.n) : x.v; if (k !== "bal") S.vistos[k] = FU[k][f].t; } else if (k === "bal") S.vivo.bal = 0;
    }
    for (const f in FU.p) FU.p[f].s = FU.p[f].n = 0;   /* la potencia de cada segundo es la media de lo que ha llegado en ese segundo */
    sinPedalear();
  }
  /* Si no das pedales no hay vatios, aunque la rueda del rodillo siga girando y él los mande.
     Si pasan 6 s y la potencia ni se inmuta, lo que falla es la cadencia: me fío otra vez de los vatios hasta que vuelva */
  const BIELA = { cad: () => DEV.est.cad, vel: () => DEV.est.vel, pm: () => DEV.est.pot, rod: () => DEV, rodx: () => DEV.est.extra };
  function sinPedalear() {
    const f = S.fuente.cad, p = S.vivo.p, b = f && BIELA[f]().biela, baja = p < (S.pPedal || 0) * .85;
    /* los que cuentan vueltas de biela tardan en decir 0: si llegan avisos sin vueltas y la potencia ya cae, has parado */
    if (b && S.vivo.cad > 0 && baja && FU.cad[f].t - b.ult > Math.max(1400, 78000 / S.vivo.cad)) S.vivo.cad = 0;
    if (S.vivo.cad > 0) { S.cadFalla = false; S.sinPed = 0; S.tPedal = b ? b.ult : Date.now(); if (p) S.pPedal = p; return; }
    if (!f || !GIRA[f]) { S.sinPed = 0; return; }
    if (!p || S.cadFalla) return;
    S.sinPed = (S.sinPed || 0) + 1;
    if (S.sinPed > 6 && !baja) { S.cadFalla = true; return; }
    if (S.sinPed > 1 || baja) { S.vivo.p = 0; if (baja) limpiaInercia(); }   /* un solo aviso suelto con la potencia igual puede ser un corte del sensor */
  }
  /* Lo que se apuntó entre tu última pedalada y darme cuenta de que habías parado era la inercia de la rueda: fuera del entreno */
  function limpiaInercia() {
    const M = S.muestras; for (let k = M.length - 1; k >= 0 && k >= M.length - 6 && S.tPedal && M[k].ts - 1000 > S.tPedal; k--) if (M[k].p) { S.sumP -= M[k].p; S.s30 -= M[k].p; M[k].p = 0; }
  }
  /* Rodillo clásico (sin Bluetooth) con sensor de velocidad: potencia estimada con una curva típica de cada tipo (de km/h a vatios) */
  const LS_CLAS = "endurace-rodillo-clasico", LS_PMERG = "endurace-rodillo-pm-erg", LS_PMR = "endurace-rodillo-pm-ratio";
  let CLAS = Object.assign({ tipo: "", rueda: 2105 }, store.get(LS_CLAS, {}) || {}), PM_ERG = store.get(LS_PMERG, true) !== false;
  const CURVAS = { fluido: m => 5.24482 * m + .019168 * m ** 3, magnetico: m => 6.5 * m + .0085 * m ** 3, libres: m => 3.2 * m + .006 * m ** 3 };   /* m: millas por hora */
  const potenciaClasica = kmh => kmh > 1 && CURVAS[CLAS.tipo] ? Math.round(CURVAS[CLAS.tipo](kmh / 1.609)) : 0;
  const RUEDAS = [[2096, "700 × 23"], [2105, "700 × 25"], [2136, "700 × 28"], [2155, "700 × 32"], [2288, "29 × 2,1"], [2148, "27,5 × 2,1"], [2055, "26 × 2,0"]];

  /* ---------- Bluetooth ---------- */
  /* Tres formas de controlar un rodillo: FTMS (el estándar), Wahoo antiguo (su canal propio) y Tacx antiguo (FE-C por Bluetooth) */
  const UUID = { ftms: 0x1826, ibd: 0x2ad2, cpt: 0x2ad9, estado: 0x2ada, cps: 0x1818, cpm: 0x2a63, hrs: 0x180d, hrm: 0x2a37, csc: 0x1816, cscm: 0x2a5b, cscf: 0x2a5c, bat: 0x180f, batl: 0x2a19,
    wahoo: "a026e005-0a7d-4ab3-97fa-f1500f9feb8b", fec: "6e40fec1-b5a3-f393-e0a9-e50e24dcca9e", fecRx: "6e40fec2-b5a3-f393-e0a9-e50e24dcca9e", fecTx: "6e40fec3-b5a3-f393-e0a9-e50e24dcca9e" };
  function escribir(bytes) {
    if (!DEV.cp) return Promise.resolve();
    const buf = new Uint8Array(bytes);
    DEV.cola = DEV.cola.then(() => (DEV.cp.writeValueWithResponse ? DEV.cp.writeValueWithResponse(buf) : DEV.cp.writeValue(buf))).catch(e => console.warn("rodillo", e));
    return DEV.cola;
  }
  const i16 = v => { v = Math.round(v); return [v & 0xff, (v >> 8) & 0xff]; };
  const u16 = v => { v = Math.max(0, Math.round(v)); return [v & 0xff, (v >> 8) & 0xff]; };
  /* mensaje ANT (FE-C) con su suma de control */
  const fec = pagina => { const m = [0xa4, 0x09, 0x4f, 0x05, ...pagina]; let c = 0; m.forEach(b => { c ^= b; }); return [...m, c]; };
  function ponerVatios(w) {
    w = lim(w, 0, 2000);
    if (DEV.ctl === "wahoo") { DEV.wahooSim = false; return escribir([0x42, ...u16(w)]); }
    if (DEV.ctl === "fec") return escribir(fec([0x31, 0xff, 0xff, 0xff, 0xff, 0xff, ...u16(w * 4)]));
    return escribir([0x05, ...i16(w)]);
  }
  /* Simulación: viento 0, pendiente en 0,01 %, rodadura 0,004 y aerodinámica 0,51 kg/m */
  function ponerPendiente(g) {
    g = lim(g, -10, 20);
    if (DEV.ctl === "wahoo") { if (!DEV.wahooSim) { DEV.wahooSim = true; escribir([0x43, ...u16((PESO + 9) * 100), ...u16(40), ...u16(510)]); } return escribir([0x46, ...u16((g / 100 + 1) * 32768)]); }
    if (DEV.ctl === "fec") return escribir(fec([0x33, 0xff, 0xff, 0xff, 0xff, ...u16(g * 100 + 20000), 0xff]));
    return escribir([0x11, 0, 0, ...i16(g * 100), 40, 51]);
  }
  /* Tacx FE-C: página 25 (potencia y cadencia) y 16 (velocidad) */
  function leerFec(dv) {
    if (dv.byteLength < 12 || dv.getUint8(0) !== 0xa4) return; const pg = dv.getUint8(4); DEV.vistoRod = Date.now();
    if (pg === 0x19) { const cad = dv.getUint8(6), w = dv.getUint8(9) | ((dv.getUint8(10) & 0x0f) << 8); apunta("cad", "rod", cad === 0xff ? 0 : cad); apunta("p", "rod", w === 0xfff ? 0 : w); }
    else if (pg === 0x10) { const v = dv.getUint16(8, true); if (v !== 0xffff) S.vivo.kmh = v / 1000 * 3.6; }
  }
  /* respuestas del rodillo FTMS: control denegado y calibración */
  function respuestaFtms(dv) {
    if (dv.byteLength < 3 || dv.getUint8(0) !== 0x80) return; const op = dv.getUint8(1), res = dv.getUint8(2);
    if (op === 0x00 && res !== 1) { $("ro-msg").textContent = "Tu rodillo no deja que lo controle: cierra Zwift, la app de la marca o cualquier otra app conectada y vuelve a conectarlo."; aviso("El rodillo no acepta el control"); }
    if (op === 0x13) calibracionRespuesta(res, dv);
  }
  function estadoFtms(dv) { if (dv.byteLength >= 2 && dv.getUint8(0) === 0x14) calibracionEstado(dv.getUint8(1)); }

  function leerBici(dv) {   /* Indoor Bike Data (FTMS) */
    const f = dv.getUint16(0, true); let o = 2; DEV.vistoRod = Date.now();
    if (!(f & 1)) { S.vivo.kmh = dv.getUint16(o, true) / 100; o += 2; }   /* velocidad instantánea */
    if (f & 2) o += 2;                    /* velocidad media */
    if (f & 4) { apunta("cad", "rod", dv.getUint16(o, true) / 2); o += 2; }
    if (f & 8) o += 2;                    /* cadencia media */
    if (f & 16) o += 3;                   /* distancia */
    if (f & 32) o += 2;                   /* resistencia */
    if (f & 64) { apunta("p", "rod", Math.max(0, dv.getInt16(o, true))); o += 2; }
    if (f & 128) o += 2;                  /* potencia media */
    if (f & 256) o += 5;                  /* energía */
    if (f & 512 && o < dv.byteLength) { const h = dv.getUint8(o); if (h) apunta("hr", "rod", h); }
  }
  /* Cadencia con las vueltas de biela (sensor, potenciómetro o rodillo): cuenta vueltas entre avisos; a 0 si siguen llegando avisos y no hay ninguna (de 2,2 a 3 s, según la cadencia que llevabas) */
  function cadBielas(est, rev, t, fuente) {
    const c = est.biela, ahora = Date.now();
    let cad = c ? c.cad : 0, ult = c ? c.ult : ahora;
    if (c) {
      const dr = (rev - c.rev + 65536) % 65536, dt = ((t - c.t + 65536) % 65536) / 1024;
      /* dt de más de 4 s: es la primera vuelta tras estar parado y daría una cadencia falsa, así que no cuenta */
      if (dt > 0 && dt < 4 && dr > 0 && dr < 20) { const v = dr / dt * 60; if (v < 240) { cad = Math.round(v); ult = ahora; } }
      else if (ahora - ult > lim(132000 / (cad || 60), 2200, 3000)) cad = 0;
    }
    est.biela = { rev, t, cad, ult };
    if (c) apunta("cad", fuente, cad);   /* con el primer aviso aún no hay cadencia: sigue mandando el aparato que la tuviera */
  }
  /* Velocidad con las vueltas de rueda (sensor de velocidad); con un rodillo clásico, de ahí sale la potencia estimada */
  function velRueda(est, rev, t) {
    const c = est.rueda, ahora = Date.now();
    let kmh = c ? c.kmh : 0, ult = c ? c.ult : ahora;
    if (c) {
      const dr = rev - c.rev, dt = ((t - c.t + 65536) % 65536) / 1024;
      if (dt > 0 && dt < 4 && dr > 0 && dr < 100) { const v = dr * CLAS.rueda / 1000 / dt * 3.6; if (v < 100) { kmh = kmh ? kmh * .4 + v * .6 : v; ult = ahora; } }
      else if (ahora - ult > 3000) kmh = 0;
    }
    est.rueda = { rev, t, kmh, ult }; if (!c) return;
    S.sen.kmh = kmh; S.sen.visto = ahora;
    if (CLAS.tipo) apunta("p", "virt", potenciaClasica(kmh));
  }
  /* Cycling Power Measurement: potencia, reparto izquierda/derecha y cadencia. «fuente»: rod (rodillo), pm (potenciómetro) o rodx (solo la cadencia de un rodillo) */
  function leerPotencia(dv, fuente = "rod", est = DEV) {
    if (dv.byteLength < 4) return;
    const f = dv.getUint16(0, true), soloCad = fuente === "rodx"; if (fuente === "rod") DEV.vistoRod = Date.now();
    if (!soloCad) apunta("p", fuente, Math.max(0, dv.getInt16(2, true)));
    let o = 4;
    if (f & 1) { const b = dv.getUint8(o); if (!soloCad && b > 0 && b < 200) apunta("bal", fuente, b / 2); o += 1; }   /* % de la pierna izquierda, en medios */
    if (f & 4) o += 2; if (f & 16) o += 6;
    if (f & 32 && o + 4 <= dv.byteLength) cadBielas(est, dv.getUint16(o, true), dv.getUint16(o + 2, true), fuente);
  }
  /* Sensor de cadencia o de velocidad (Cycling Speed and Cadence): vueltas de rueda y de biela */
  function leerCsc(dv, est, fuente) {
    if (dv.byteLength < 1) return;
    const f = dv.getUint8(0); let o = 1;
    if (f & 1 && o + 6 <= dv.byteLength) { velRueda(est, dv.getUint32(o, true), dv.getUint16(o + 4, true)); o += 6; }
    if (f & 2 && o + 4 <= dv.byteLength) cadBielas(est, dv.getUint16(o, true), dv.getUint16(o + 2, true), fuente);
  }
  function leerPulso(dv) { const f = dv.getUint8(0); apunta("hr", "pul", f & 1 ? dv.getUint16(1, true) : dv.getUint8(1)); }
  /* Batería del aparato (si la da) */
  async function bateria(dev, srv) { try { const c = await (await srv.getPrimaryService(UUID.bat)).getCharacteristic(UUID.batl); dev._bat = (await c.readValue()).getUint8(0); } catch (e) {} }
  /* Suscribirse a un aviso (sin duplicar el oyente si se reconecta) */
  async function avisos(srv, servicio, carac, fn) {
    const c = await (await srv.getPrimaryService(servicio)).getCharacteristic(carac);
    if (!c._ro) { c._ro = true; c.addEventListener("characteristicvaluechanged", e => fn(e.target.value)); }
    await c.startNotifications(); return c;
  }

  async function abrirRodillo(dev) {
    const srv = await dev.gatt.connect();
    DEV.cp = null; DEV.ctl = null; DEV.wahooSim = false;
    let ftms = null, fecS = null; try { ftms = await srv.getPrimaryService(UUID.ftms); } catch (e) {}
    if (!ftms) try { fecS = await srv.getPrimaryService(UUID.fec); } catch (e) {}
    if (ftms) {
      const datos = await ftms.getCharacteristic(UUID.ibd);
      datos.addEventListener("characteristicvaluechanged", e => leerBici(e.target.value));
      await datos.startNotifications();
      try { const est = await ftms.getCharacteristic(UUID.estado); est.addEventListener("characteristicvaluechanged", e => estadoFtms(e.target.value)); await est.startNotifications(); } catch (e) {}
      try {
        DEV.cp = await ftms.getCharacteristic(UUID.cpt);
        DEV.cp.addEventListener("characteristicvaluechanged", e => respuestaFtms(e.target.value));
        await DEV.cp.startNotifications(); DEV.ctl = "ftms";
        await escribir([0x00]); await escribir([0x07]);   /* pedir el control y arrancar */
      } catch (e) { DEV.cp = null; DEV.ctl = null; console.warn("rodillo sin control", e); }
      DEV.ftms = true;
      /* muchos rodillos no mandan la cadencia con los datos de la bici, sino por su servicio de potencia o de cadencia: la cojo de ahí */
      try { await avisos(srv, UUID.cps, UUID.cpm, dv => leerPotencia(dv, "rodx", DEV.est.extra)); } catch (e) {}
      try { await avisos(srv, UUID.csc, UUID.cscm, dv => leerCsc(dv, DEV.est.extra, "rodx")); } catch (e) {}
    } else if (fecS) {   /* Tacx antiguo: FE-C por Bluetooth */
      const rx = await fecS.getCharacteristic(UUID.fecRx); rx.addEventListener("characteristicvaluechanged", e => leerFec(e.target.value)); await rx.startNotifications();
      DEV.cp = await fecS.getCharacteristic(UUID.fecTx); DEV.ctl = "fec"; DEV.ftms = false;
    } else {
      const cps = await srv.getPrimaryService(UUID.cps), m = await cps.getCharacteristic(UUID.cpm);
      m.addEventListener("characteristicvaluechanged", e => leerPotencia(e.target.value));
      await m.startNotifications(); DEV.ftms = false;
      try {   /* Wahoo antiguo: canal de control propio dentro del servicio de potencia */
        DEV.cp = await cps.getCharacteristic(UUID.wahoo); try { await DEV.cp.startNotifications(); } catch (e) {}
        DEV.ctl = "wahoo"; await escribir([0x20, 0xee, 0xfc]);
      } catch (e) { DEV.cp = null; DEV.ctl = null; }
    }
    S.ultimoEnvio = { w: -1, g: null, t: 0 }; S.ergW = null;
    await bateria(dev, srv);
  }
  /* Los otros aparatos: pulsómetro, potenciómetro y sensores de cadencia o velocidad */
  async function abrirPulso(dev) { const srv = await dev.gatt.connect(); await avisos(srv, UUID.hrs, UUID.hrm, leerPulso); await bateria(dev, srv); }
  async function abrirPot(dev) { const srv = await dev.gatt.connect(); DEV.est.pot = {}; await avisos(srv, UUID.cps, UUID.cpm, dv => leerPotencia(dv, "pm", DEV.est.pot)); await bateria(dev, srv); }
  const abrirCsc = que => async dev => {
    const srv = await dev.gatt.connect(), est = DEV.est[que] = {};
    await avisos(srv, UUID.csc, UUID.cscm, dv => leerCsc(dv, est, que));
    try { const v = await (await (await srv.getPrimaryService(UUID.csc)).getCharacteristic(UUID.cscf)).readValue(); const fe = v.getUint8(0); dev._csc = { rueda: !!(fe & 1), biela: !!(fe & 2) }; } catch (e) {}
    await bateria(dev, srv);
  };
  const ABRIR = { pulso: abrirPulso, pot: abrirPot, cad: abrirCsc("cad"), vel: abrirCsc("vel") };
  /* ---------- Calibración (spin-down, rodillos FTMS que la permiten) ---------- */
  const CAL = { activo: false, lo: 0, hi: 0, t0: 0 };
  function calibrar() {
    const caja = $("ro-cal"); if (!caja) return;
    caja.hidden = false;
    if (DEV.ctl !== "ftms") { pintarCal("No puedo calibrar este rodillo desde aquí. Hazlo con la app de la marca (Wahoo, Tacx, Elite…) y vuelve.", "fin"); return; }
    Object.assign(CAL, { activo: true, lo: 0, hi: 0, t0: Date.now(), fase: "pide" }); pintarCal("Preparando la calibración…", "pide");
    escribir([0x13, 0x01]);
    setTimeout(() => { if (CAL.activo && Date.now() - CAL.t0 > 89000) { CAL.activo = false; pintarCal("La calibración no ha terminado. Vuelve a probar.", "fin"); } }, 90000);
  }
  function calibracionRespuesta(res, dv) {
    if (!CAL.activo) return;
    if (res !== 1) { CAL.activo = false; pintarCal(res === 2 ? "Tu rodillo no permite calibrar desde aquí. Hazlo con la app de la marca." : "El rodillo no ha aceptado la calibración. Deja de pedalear un momento y vuelve a probar.", "fin"); return; }
    if (dv.byteLength >= 7) { CAL.lo = dv.getUint16(3, true) / 100; CAL.hi = dv.getUint16(5, true) / 100; }
    CAL.fase = "acelera"; pintarCal("", "acelera");
  }
  function calibracionEstado(e) {
    if (!CAL.activo) return;
    if (e === 4) { CAL.fase = "para"; pintarCal("Deja de pedalear y espera a que se pare la rueda.", "para"); }
    else if (e === 2) { CAL.activo = false; pintarCal("Rodillo calibrado ✓ Ya mide mejor la potencia.", "fin"); }
    else if (e === 3) { CAL.activo = false; pintarCal("La calibración ha fallado. Vuelve a probar sin tocar los pedales cuando te lo pida.", "fin"); }
  }
  function pintarCal(txt, fase) {
    const caja = $("ro-cal"); if (!caja) return;
    const vel = fase === "acelera" ? `<p class="ro-cal-v"><b id="ro-cal-kmh">${(S.vivo.kmh || 0).toFixed(1).replace(".", ",")}</b> km/h</p><p>Pedalea hasta pasar de <b>${CAL.hi ? Math.ceil(CAL.hi) : 35} km/h</b> y luego para.</p>` : "";
    caja.innerHTML = `<p class="k">Calibrar el rodillo</p>${vel}${txt ? `<p>${txt}</p>` : ""}<button type="button" class="b2 sm" data-cal-cerrar>${fase === "fin" ? "Cerrar" : "Cancelar"}</button>`;
  }
  /* ---------- Aparatos guardados: el rodillo y el pulsómetro que elegiste se conectan solos la próxima vez ---------- */
  const LS_DISP = "endurace-rodillo-aparatos";
  const guardados = () => store.get(LS_DISP, {}) || {};
  const recordar = (que, dev) => { const g = guardados(); g[que] = { id: dev.id, name: dev.name || "" }; store.set(LS_DISP, g); };
  const olvidar = que => { const g = guardados(); delete g[que]; store.set(LS_DISP, g); };
  const QUES = ["rodillo", "pulso", "pot", "cad", "vel"];
  const BUSCANDO = { rodillo: false, pulso: false, pot: false, cad: false, vel: false };
  const NOMBRE_Q = { rodillo: "tu rodillo", pulso: "tu pulsómetro", pot: "tu potenciómetro", cad: "tu sensor de cadencia", vel: "tu sensor de velocidad" };
  /* Con un aparato basta para empezar: rodillo, potenciómetro, o sensor de velocidad con rodillo clásico */
  const hayAparato = () => !!(DEV.rodillo || DEV.sim || DEV.pot || (CLAS.tipo && (DEV.vel || DEV.cad)));
  /* El rodillo es de LAB PRO: sin PRO se ve todo y se puede probar la demo con el simulador.
     La primera etapa del coche escoba se hace con tu rodillo solo con tener cuenta (S.sel.gratis) */
  let PRO = null, SESION = false;
  const pase = () => PRO || !!(SESION && S.sel && S.sel.gratis);
  async function comprobarPro() {
    try { const u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario() : null; SESION = !!u; PRO = !!(u && Cuenta.esPro && Cuenta.esPro(u)); } catch (e) { PRO = false; }
    pintarDisp(); if (LISTA.length) { pintarPuertos(); pintarEtapas(); } pintarNivel(); traerFantasma(S.sel); if (PRO) conectarGuardados();
  }
  const OPC = [UUID.ftms, UUID.fec, UUID.cps, UUID.hrs, UUID.csc, UUID.bat];
  const FILTRO = { rodillo: { filters: [{ services: [UUID.ftms] }, { services: [UUID.fec] }, { services: [UUID.cps] }], optionalServices: OPC }, pulso: { filters: [{ services: [UUID.hrs] }], optionalServices: OPC },
    pot: { filters: [{ services: [UUID.cps] }], optionalServices: OPC }, cad: { filters: [{ services: [UUID.csc] }], optionalServices: OPC }, vel: { filters: [{ services: [UUID.csc] }], optionalServices: OPC } };
  const ERROR = { rodillo: "No he podido conectar con tu rodillo. Comprueba que está encendido y que no lo tiene otra app (Zwift, la app de la marca…).", pulso: "No he podido conectar el pulsómetro. Si es una banda, mójala y póntela antes de conectar.",
    pot: "No he podido conectar el potenciómetro. Gira las bielas para despertarlo y vuelve a probar.", cad: "No he podido conectar el sensor de cadencia. Gira las bielas para despertarlo y vuelve a probar.", vel: "No he podido conectar el sensor de velocidad. Gira la rueda para despertarlo y vuelve a probar." };

  async function usarRodillo(dev) {
    DEV.rodillo = dev; DEV.sim = false;
    if (!dev._ro) { dev._ro = true; dev.addEventListener("gattserverdisconnected", () => reconectar(dev)); }
    try { await abrirRodillo(dev); } catch (e) { if (DEV.rodillo === dev) DEV.rodillo = null; throw e; }
    recordar("rodillo", dev);
  }
  /* Pulsómetro, potenciómetro y sensores: si se cortan, reintento unas cuantas veces */
  async function usarSensor(que, dev) {
    const abrir = ABRIR[que], k0 = "_ro_" + que;
    if (!dev[k0]) { dev[k0] = true; dev.addEventListener("gattserverdisconnected", async () => { if (DEV[que] !== dev) return; pintarDisp(); for (let k = 0; k < 6 && DEV[que] === dev; k++) { await new Promise(r => setTimeout(r, 1500 * (k + 1))); try { await abrir(dev); pintarDisp(); return; } catch (e) {} } }); }
    await abrir(dev); DEV[que] = dev; recordar(que, dev);
  }
  const usar = (que, dev) => que === "rodillo" ? usarRodillo(dev) : usarSensor(que, dev);
  /* Elegir en la lista del navegador. «solo»: buscar solo el aparato guardado (por su nombre) */
  async function elegirAparato(que, solo) {
    const msg = $("ro-msg"); if (!BT || !pase()) return;
    const g = guardados()[que], opc = solo && g && g.name ? { filters: [{ name: g.name }], optionalServices: OPC } : FILTRO[que];
    try {
      const dev = await navigator.bluetooth.requestDevice(opc);
      msg.textContent = "Conectando con " + (dev.name || NOMBRE_Q[que]) + "…";
      await usar(que, dev); msg.textContent = "";
    } catch (e) { msg.textContent = e && e.name === "NotFoundError" ? "" : ERROR[que]; }
    pintarDisp();
  }
  /* Conectar el guardado: sin preguntar si el navegador lo recuerda; si no, la lista solo con ese aparato */
  async function conectarGuardado(que) {
    if (!pase()) return;
    const g = guardados()[que]; if (!g) return elegirAparato(que);
    const dev = await aparatoRecordado(g);
    if (!dev) return elegirAparato(que, true);
    await conectarSolo(que, dev, true);
  }
  async function aparatoRecordado(g) {
    if (!BT || !navigator.bluetooth.getDevices) return null;
    try { return (await navigator.bluetooth.getDevices()).find(d => d.id === g.id) || null; } catch (e) { return null; }
  }
  /* Intenta conectar; si el aparato aún no está encendido, espera a que aparezca (hasta 2 minutos) */
  async function conectarSolo(que, dev, avisar) {
    if (DEV[que] === dev) return;
    BUSCANDO[que] = true; pintarDisp();
    const intentar = async () => { try { await usar(que, dev); BUSCANDO[que] = false; pintarDisp(""); return true; } catch (e) { return false; } };
    if (await intentar()) return;
    if (dev.watchAdvertisements) {
      const ac = new AbortController();
      dev.addEventListener("advertisementreceived", async () => { ac.abort(); if (BUSCANDO[que] && !(await intentar())) { BUSCANDO[que] = false; pintarDisp(avisar ? ERROR[que] : ""); } }, { once: true });
      setTimeout(() => { if (!ac.signal.aborted) { ac.abort(); BUSCANDO[que] = false; pintarDisp(); } }, 120000);
      try { await dev.watchAdvertisements({ signal: ac.signal }); return; } catch (e) {}
    }
    BUSCANDO[que] = false; pintarDisp(avisar ? ERROR[que] : "");
  }
  /* Al abrir la página: los aparatos guardados se conectan solos */
  async function conectarGuardados() {
    const G = guardados();
    for (const que of QUES) { if (!G[que] || DEV[que]) continue; const dev = await aparatoRecordado(G[que]); if (dev) conectarSolo(que, dev, false); }
  }
  /* Si se corta, insiste: 6 intentos y, si estás rodando, sigue probando cada 5 s (la pausa automática para el crono) */
  async function reconectar(dev) {
    if (DEV.rodillo !== dev || DEV.reconectando) return;
    DEV.reconectando = true; DEV.cp = null; pintarDisp("Se ha desconectado el rodillo. Reconectando…"); if (S.corriendo) aviso("Reconectando el rodillo…");
    for (let k = 0; DEV.rodillo === dev && (k < 6 || S.corriendo); k++) {
      await new Promise(r => setTimeout(r, Math.min(5000, 1200 * (k + 1))));
      try { if (dev.gatt.connected) dev.gatt.disconnect(); await abrirRodillo(dev); DEV.reconectando = false; pintarDisp(""); if (S.corriendo) { enviarAlRodillo(true); aviso("Rodillo reconectado ✓"); } return; } catch (e) {}
    }
    DEV.reconectando = false;
    if (DEV.rodillo === dev) { DEV.rodillo = null; pintarDisp("No he podido reconectar el rodillo. Vuelve a conectarlo."); }
  }
  function desconectar(que) {
    const d = DEV[que]; DEV[que] = null; BUSCANDO[que] = false;
    if (que === "rodillo") { DEV.cp = null; DEV.ctl = null; DEV.sim = false; }
    try { d && d.gatt && d.gatt.connected && d.gatt.disconnect(); } catch (e) {}
    pintarDisp();
  }
  /* Sin rodillo: datos simulados para probar la pantalla */
  function simular() {
    if (!DEV.sim) return;
    const activo = S.corriendo && !S.pausa;
    const cuesta = S.sel && S.sel.ruta && ESC && !S.rutaHecha ? lim(MT.pendienteEn(S.sel.ruta, S.dist), 0, 8) : 0;
    const obj = activo ? (S.modo === "erg" && S.objetivo ? S.objetivo : S.esc ? S.esc.C.w * (1.03 + .1 * Math.sin(S.t / 70)) : S.sel && S.sel.ruta ? FTP * (.66 + cuesta * .025) : FTP * .62 + S.pendiente * 18) : 0;
    const p = obj ? Math.max(0, obj * (1 + (Math.random() - .5) * .07)) : 0, q = paso(), qc = q && !S.enLibre && q.cad;
    S.vivo.p = Math.round(p); S.vivo.cad = p ? Math.round(qc ? (qc[0] + qc[1]) / 2 + (Math.random() - .5) * (qc[1] - qc[0] + 8) : 86 + Math.random() * 6) : 0;
    S.vivo.bal = p ? Math.round((48.5 + Math.random() * 2.5) * 2) / 2 : 0;
    const hrObj = p ? 92 + 85 * p / FTP : 80; S.vivo.hr = Math.round((S.vivo.hr || 78) + (hrObj - (S.vivo.hr || 78)) * .06);
    S.vistos.p = S.vistos.cad = Date.now(); if (!DEV.pulso) S.vistos.hr = Date.now();
  }

  /* ---------- Física: velocidad virtual a partir de tu potencia ---------- */
  function velocidad(p, g, masa = PESO + 9, vAntes = S.v, aire = 1) {
    const m = masa, sen = Math.sin(Math.atan(g / 100)), cos = Math.cos(Math.atan(g / 100)), F = v => .5 * 1.2 * .32 * aire * v ** 3 + m * 9.81 * (.004 * cos + sen) * v - p * .97;
    if (p <= 0 && g > -.5) return Math.max(0, vAntes - (g > 0 ? 1.2 : .5));
    let a = 0, b = 30; for (let k = 0; k < 40; k++) { const c = (a + b) / 2; F(c) > 0 ? b = c : a = c; }
    return (a + b) / 2;
  }

  /* ---------- Gente rodando contigo (y tu fantasma) ---------- */
  const NOMBRES_GRUPO = ["Marta", "Leo", "Nuria", "Iker", "Sara", "Pau", "Lucía", "Dani", "Irene", "Hugo", "Alba", "Marc", "Clara", "Rubén", "Aitana", "Bruno"], ELLAS = ["Marta", "Nuria", "Sara", "Lucía", "Irene", "Alba", "Clara", "Aitana"];
  const COLORES_GRUPO = ["#2f6fd6", "#3fb27f", "#e0566b", "#f2c14e", "#9b6bd6", "#e9e5dc", "#14a3b8", "#ff8a3d", "#7fd9a0", "#c4432f"];
  let GRUPO = [];
  const PIELES = ["#f1c9a5", "#e0ac84", "#c68a62", "#9a6440", "#6e4429"], DISENOS = ["liso", "franja", "lateral", "cuello", "rayas"], BICIS = ["#1c1d22", "#e9e5dc", "#c4432f", "#2f6fd6", "#3a3b42", "#d4af37"];
  const estiloAzar = () => { const r = a => a[Math.floor(Math.random() * a.length)]; return { piel: r(PIELES), diseno: r(DISENOS), acento: r(["#0b0b0d", "#f3f1ec", "#ff5b1f", "#1c1d22"]), bici: r(BICIS), casco: r(["#f3f1ec", "#1c1d22", "#e9e5dc", "#2f6fd6"]), calcetin: r(["#f3f1ec", "#1c1d22", "#ff5b1f"]), zapatilla: r(["#f3f1ec", "#1c1d22"]), culote: r(["#141518", "#141518", "#1f2a44"]) }; };
  function crearGrupo() {
    if (S.esc) { GRUPO = []; return; }
    const base = FTP / PESO, nombres = NOMBRES_GRUPO.slice().sort(() => Math.random() - .5);
    GRUPO = Array.from({ length: 9 }, (_, k) => ({ nombre: nombres[k], color: COLORES_GRUPO[k % COLORES_GRUPO.length], wkg: base * (.5 + Math.random() * .4), peso: 58 + Math.random() * 28,
      d: (Math.random() - .4) * 260, v: 8, lado: (k % 2 ? 1 : -1) * (.4 + Math.random() * 1.6), fase: Math.random() * 6, cad: 80 + Math.random() * 14, ritmo: Math.random() * 6, estilo: { ...estiloAzar(), cuerpo: ELLAS.includes(nombres[k]) ? "m" : "h" } }));
    /* Liebres: siempre al mismo W/kg (las tres más cerca de tu ritmo de fondo) */
    if (S.carrera) GRUPO.forEach((b, k) => { b.d = -(k % 3) * 2.2; b.lado = -2.2 + (k % 5) * 1.1; b.wkg = base * (.6 + Math.random() * .35); });
    const ritmo = base * .68;
    [1.5, 2, 2.5, 3, 3.5, 4, 4.5].sort((a, b) => Math.abs(a - ritmo) - Math.abs(b - ritmo)).slice(0, 3).sort((a, b) => a - b).forEach((w, k) =>
      GRUPO.push({ nombre: `Liebre ${String(w).replace(".", ",")} W/kg`, liebre: true, color: "#f3f1ec", casco: "#ff5b1f", wkg: w, peso: 72, d: S.carrera ? -6 - k * 2 : 20 + k * 45, v: 8, lado: [-.6, .6, 0][k], fase: k, cad: 90, ritmo: 0, estilo: { ...estiloAzar(), diseno: "franja", acento: "#ff5b1f", bici: "#1c1d22" } }));
    if (S.dist) GRUPO.forEach(b => { b.d += S.dist; });   /* pruebas con ?salto=: salen contigo */
  }
  const LADO_YO = -.95;
  const largoVuelta = () => ESC && ESC.vuelta ? ESC.N * MT.SEG : 0;
  const relativo = d => { const L = largoVuelta(); if (!L) return d - S.dist; return (((d - S.dist) % L) + L * 1.5) % L - L / 2; };
  function moverGrupo() {
    if (!ESC) return;
    for (const b of GRUPO) {
      const g = ESC.vuelta ? 0 : MT.pendienteEn(ESC, b.d), cambio = 1 + .08 * Math.sin(S.t / 41 + b.ritmo) + .05 * Math.sin(S.t / 13 + b.ritmo * 2);
      const p = b.liebre ? b.wkg * b.peso : b.wkg * b.peso * cambio * (g > 2 ? 1.15 : g < -2 ? .35 : 1);
      b.v += (velocidad(p, g, b.peso + 8, b.v) - b.v) * .4;
      b.d += b.v; if (!ESC.vuelta) b.d = Math.min(b.d, ESC.total + 2800);
      if (S.carrera && !ESC.vuelta && !b.tFin && b.d >= ESC.total) b.tFin = S.t;
      b.fase += b.cad / 60 * Math.PI * 2;
      /* si te alcanza o lo alcanzas, se aparta a un lado para pasar sin atravesarte */
      const rel = relativo(b.d), lv = b.lv == null ? b.lado : b.lv;
      if (Math.abs(rel) < 6 && lv > LADO_YO - .85) b.ladoObj = lim(LADO_YO - 1, -2.6, 2.6);   /* adelanta o se deja adelantar por tu izquierda (la cámara va a tu derecha) */
      else if (Math.abs(rel) > 12) b.ladoObj = b.lado;
    }
  }
  /* El fantasma: tu última vez en este recorrido (distancia cada 5 s, guardada en este navegador) */
  const LS_FANT = id => "endurace-rodillo-fantasma-" + id;
  function fantasmaEn(t) { const F = S.fant; if (!F) return null; const f = t / 5, i = Math.floor(f); if (i >= F.d.length - 1) return null; return F.d[i] + (F.d[i + 1] - F.d[i]) * (f - i); }
  const tiempoFantasma = d => tiempoDe(S.fant, d);
  function tiempoDe(F, d) { if (!F || !F.d.length || d > F.d[F.d.length - 1]) return null; let lo = 0, hi = F.d.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; F.d[m] < d ? lo = m + 1 : hi = m; } if (!lo) return 0; const a = F.d[lo - 1], b = F.d[lo]; return (lo - 1 + (b > a ? (d - a) / (b - a) : 0)) * 5; }
  function guardarFantasma() {
    const R = S.sel && S.sel.ruta; if (!R || S.demo || S.dist < 500 || !S.traza || S.traza.length < 3) return;
    store.set(LS_FANT(R.id), { fecha: iso(new Date(S.inicio)), t: S.rutaHecha ? S.tRuta : null, d: S.traza });
  }
  const mmss = s => { s = Math.round(Math.abs(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  function pintarGrupo() {
    const caja = $("rv-grupo"); if (!caja) return; if (S.esc) { caja.innerHTML = ""; return; }
    const filas = [...GRUPO.map(b => ({ n: b.nombre, rel: relativo(b.d), c: b.color })), ...realesVivos().map(q => ({ n: q.alias + " ●", rel: relativo(q.d), c: q.color || "#3fb27f" }))];
    const gF = S.fant && S.sel.ruta ? tiempoFantasma(S.dist) : null;
    const cerca = filas.sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel)).slice(0, 4).sort((a, b) => b.rel - a.rel);
    const v = Math.max(S.v, 3), gap = r => (r > 0 ? "+" : "−") + mmss(r / v);
    caja.innerHTML = `<p class="k">Cerca de ti</p>` + [...cerca.filter(f => f.rel > 0), { yo: true }, ...cerca.filter(f => f.rel <= 0)].map(f => f.yo ? `<div class="rg-f rg-yo"><i></i><span>Tú${S.rueda ? " · a rueda" : ""}</span><b>${(S.v * 3.6).toFixed(1).replace(".", ",")} km/h</b></div>` : `<div class="rg-f"><i style="background:${f.c}"></i><span>${esc(f.n)}</span><b>${gap(f.rel)}</b></div>`).join("")
      + (S.carrera && S.sel.ruta && !S.rutaHecha ? `<div class="rg-f rg-pos"><i></i><span>Posición</span><b>${1 + GRUPO.filter(b => b.tFin || relativo(b.d) > 0).length + realesVivos().filter(q => relativo(q.d) > 0).length} de ${GRUPO.length + realesVivos().length + 1}</b></div>` : "")
      + (S.fant && S.sel.ruta ? `<div class="rg-f rg-fan"><i></i><span>Última vez</span><b>${gF == null ? (S.fant.t ? "acabó en " + ft(S.fant.t) : "–") : (S.t - gF <= 0 ? "ganas por " : "pierdes por ") + mmss(S.t - gF)}</b></div>` : "");
  }

  /* ---------- Social: tu nombre, clasificaciones y rodar con gente real (todo opcional) ---------- */
  const LS_SOCIAL = "endurace-rodillo-social";
  const social = () => Object.assign({ alias: "", clasif: false, real: false }, store.get(LS_SOCIAL, {}) || {});
  const aliasYo = () => (social().alias || (META.nombre || "").split(" ")[0] || "Ciclista").slice(0, 20);
  function guardarSocial(o) { o = { ...o, mod: Date.now() }; store.set(LS_SOCIAL, o); enCuenta({ rodilloSocial: o }); }
  const MIID = Math.random().toString(36).slice(2, 10);
  /* gente real: canal en directo de Supabase (solo nombre, color y posición; no se guarda) */
  const REALES = new Map(); let CANAL = null;
  async function abrirCanal(nombre) {
    cerrarCanal(); const so = social(); if (!so.real || S.demo || !PRO || !window.Cuenta || !Cuenta.activo) return;
    try { const sb = await Cuenta.sb(); CANAL = sb.channel(nombre, { config: { broadcast: { self: false } } });
      CANAL.on("broadcast", { event: "pos" }, ({ payload: q }) => { if (q && q.id && q.id !== MIID && isFinite(q.d)) { const a = REALES.get(q.id) || {}; REALES.set(q.id, { ...q, ds: a.ds, fv: a.fv, visto: Date.now(), lado: q.lado != null ? q.lado : 1 }); } }).subscribe(); } catch (e) { CANAL = null; }
  }
  function cerrarCanal() { try { CANAL && CANAL.unsubscribe(); } catch (e) {} CANAL = null; REALES.clear(); }
  function enviarPos() { if (!CANAL) return; try { CANAL.send({ type: "broadcast", event: "pos", payload: { id: MIID, alias: aliasYo(), color: ciclistaYo().maillot, d: Math.round(S.dist), v: +S.v.toFixed(2), cad: Math.round(S.vivo.cad), lado: .6, salida: S.salida ? S.salida.id : null } }); } catch (e) {} }
  const realesVivos = () => { const ahora = Date.now(); REALES.forEach((q, k) => { if (ahora - q.visto > 8000) REALES.delete(k); }); return [...REALES.values()]; };
  /* clasificaciones de los tramos (tabla rodillo_marcas; solo LAB PRO y si quieres salir) */
  async function subirMarca(clave, seg, vatios) {
    const so = social(); if (!so.clasif || S.demo || !PRO) return;
    try { const sb = await Cuenta.sb(), u = await Cuenta.usuario(); if (!u) return;
      const { data: ya } = await sb.from("rodillo_marcas").select("segundos").eq("user_id", u.id).eq("tramo", clave).maybeSingle();
      if (ya && ya.segundos <= seg) return;
      await sb.from("rodillo_marcas").upsert({ user_id: u.id, tramo: clave, segundos: seg, alias: aliasYo(), vatios: Math.round(vatios) || null, wkg: vatios ? +(vatios / PESO).toFixed(2) : null, fecha: iso(new Date()) }, { onConflict: "user_id,tramo" });
    } catch (e) {}
  }
  async function clasificacion(R) {
    try { if (!window.Cuenta || !Cuenta.activo || !(await Cuenta.usuario())) return null; const sb = await Cuenta.sb(), claves = (R.tramos || []).map((t, i) => R.id + ":" + i); if (!claves.length) return null;
      const { data, error } = await sb.from("rodillo_marcas").select("tramo,segundos,alias,wkg").in("tramo", claves).order("segundos").limit(200); if (error) return null;
      return claves.map((k, i) => ({ t: R.tramos[i], filas: (data || []).filter(x => x.tramo === k).slice(0, 5) }));
    } catch (e) { return null; }
  }

  /* ---------- Tramos con crono (las subidas y el sprint de cada recorrido) ---------- */
  const LS_TRAMOS = "endurace-rodillo-tramos";
  function vigilarTramos(R, antes) {
    if (!R || !R.tramos || S.demo === undefined) return;
    if (S.tramo) {
      const t = R.tramos[S.tramo.i];
      if (S.dist >= t.fin) {
        const seg = S.t - S.tramo.t0, M = store.get(LS_TRAMOS, {}) || {}, k = R.id + ":" + S.tramo.i, mejor = M[k], record = !mejor || seg < mejor;
        { const L = S.muestras.slice(-seg); subirMarca(k, seg, L.reduce((a, m) => a + m.p, 0) / Math.max(1, L.length)); }
        if (record && !S.demo) { M[k] = seg; store.set(LS_TRAMOS, M); enCuenta({ rodilloTramos: M }); }
        S.tramosHechos.push({ n: t.n, tipo: t.tipo, seg, mejor, record: record && !!mejor, primero: !mejor });
        if (!t.todo) aviso(record && mejor ? `${t.n}: ${ft(seg)} · ¡tu mejor marca!` : mejor ? `${t.n}: ${ft(seg)} · tu mejor ${ft(mejor)}` : `${t.n}: ${ft(seg)}`); if (!t.todo) decir(record && mejor ? `${t.n}. Mejor marca.` : `${t.n} terminado.`, false, RV && RV.tramo1(t, record && mejor)); pitar(); S.tramo = null;
      }
      return;
    }
    R.tramos.forEach((t, i) => { if (!S.tramo && antes < t.ini && S.dist >= t.ini && S.dist < t.fin) {
      S.tramo = { i, t0: S.t }; const mejor = (store.get(LS_TRAMOS, {}) || {})[R.id + ":" + i];
      if (t.todo) { if (mejor && !S.esc) aviso(`Tu mejor tiempo aquí: ${ft(mejor)}`); return; }
      if (t.sinNombre) { aviso(`${t.n} · ${kmTxt(t.fin - t.ini)} km${mejor ? " · tu mejor " + ft(mejor) : ""}`); decir(`${t.n}.`, false, RV && RV.tramo0(t)); pitar(.5); return; }
      aviso(`${t.tipo === "sprint" ? "Sprint" : "Subida"}: ${t.n}${mejor ? " · tu mejor " + ft(mejor) : ""}`); decir(`${t.tipo === "sprint" ? "Empieza el sprint" : "Empieza la subida"}: ${t.n}.`, false, RV && RV.tramo0(t)); pitar(.5); } });
  }

  /* ---------- Carreteras de verdad: el tiempo de cada kilómetro ---------- */
  const pct = g => (Math.abs(g) >= 9.95 ? String(Math.round(g)) : Math.abs(g) < .05 ? "0" : g.toFixed(1).replace(".", ",")).replace("-", "−");
  const alPct = g => Math.abs(g) < .25 ? "en llano" : g < 0 ? `bajando al ${pct(-g)} %` : `al ${pct(g)} %`, alVoz = g => Math.abs(g) < .25 ? "en llano" : g < 0 ? `bajando al ${pct(-g)} por ciento` : `al ${pct(g)} por ciento`;
  const minVoz = s => { s = Math.round(s); const m = Math.floor(s / 60), x = s % 60; return !m ? `${x} segundos` : `${m} ${m === 1 ? "minuto" : "minutos"}${x ? ` y ${x}` : ""}`; };
  function vigilarKm(R) {
    if (!R || !R.real || S.rutaHecha) return; const K = R.P.kms, k = K[S.kmI]; if (!k || S.dist < Math.min(k.b * 1000, R.total)) return;
    const seg = S.t - S.kmT, L = S.muestras.slice(-Math.max(1, seg)); if (!S.kmParcial) S.kmsH.push({ i: S.kmI, seg, p: L.length ? Math.round(L.reduce((a, m) => a + m.p, 0) / L.length) : 0 });
    S.kmParcial = false; S.kmT = S.t; S.kmI++; const sig = K[S.kmI]; if (!sig) return;
    const n = S.kmI, ultimo = S.kmI === K.length - 1, resto = Math.round((R.total - S.dist) / 100) * 100, corto = resto < 950;
    if (S.esc) { if (!S.esc.cogido) { aviso(`Km ${n} en ${ft(seg)} · le sacas ${mmss(S.esc.m)}`); decir(`Kilómetro ${n}. Le sacas ${minVoz(S.esc.m)}.${ultimo ? corto ? ` Quedan ${resto} metros.` : " Queda el último kilómetro." : ""}`, false, RV && RV.kmEscoba(n, S.esc.m, ultimo, corto, resto)); } return; }
    if (!R.puerto && K.length > 12 && n % 5) return;   /* en rutas largas y llanas, cada 5 km */
    aviso(ultimo ? corto ? `Últimos ${resto} m · ${alPct(sig.g)}` : `Último kilómetro · ${alPct(sig.g)}` : `Km ${n} en ${ft(seg)} · ahora, ${alPct(sig.g)}`);
    decir(ultimo ? corto ? `Últimos ${resto} metros, ${alVoz(sig.g)}.` : `Último kilómetro, ${alVoz(sig.g)}.` : `Kilómetro ${n}, en ${minVoz(seg)}. El siguiente, ${alVoz(sig.g)}.`, false, RV && (ultimo ? RV.ultimo(corto, resto, sig.g) : RV.km(n, seg, sig.g)));
  }

  /* ---------- El coche escoba, en marcha (el ritmo lo calcula rodillo-mundo.js) ---------- */
  function vigilarEscoba() {
    const E = S.esc; if (E.fin) return; const reloj = S.t + E.t0;
    E.m = MU.margen(E.C, S.dist, reloj); E.d = MU.dondeVa(E.C, reloj);
    if (reloj === MU.VENTAJA) { aviso("El coche escoba ya ha salido"); decir("El coche escoba ya ha salido.", false, ["f:escya"]); }
    if (!E.cogido && E.m <= 0) { E.cogido = S.dist; aviso(`Te ha cogido en el km ${kmTxt(S.dist)} · puedes seguir hasta la meta`); decir("Te ha cogido el coche escoba. Puedes seguir hasta la meta.", true, ["f:esccog"]); pitar(); }
    else if (!E.cogido) {
      const nivel = E.m < 10 ? 2 : E.m < 20 ? 1 : 0;
      if (nivel > E.nivel && S.t > 5) { aviso(nivel === 2 ? "¡Lo tienes encima!" : "El coche escoba está a 20 segundos"); decir(nivel === 2 ? "Lo tienes encima. ¡Aprieta!" : "El coche escoba está a 20 segundos.", true, [nivel === 2 ? "f:encima" : "f:esc20"]); pitar(); }
      E.nivel = E.m > 26 ? 0 : Math.max(nivel, E.m > 14 ? Math.min(E.nivel, 1) : E.nivel);
    }
    if (S.rutaHecha) {
      E.fin = true; E.m = MU.margen(E.C, E.C.P.km * 1000, S.tRuta + E.t0); E.e = E.cogido ? 0 : MU.estrellas(E.C, E.m);
      if (E.e) { aviso(`¡Etapa superada! Le has sacado ${mmss(E.m)}`); decir(`Etapa superada. Le has sacado ${minVoz(E.m)}.`, true, RV && ["f:superada", "f:sacado", ...RV.margen(E.m)]); } else aviso(`Has llegado en ${ft(S.tRuta)}`);
      if (E.e && !S.demo && MU.apuntar(E.n, { e: E.e, m: Math.round(E.m), t: S.tRuta, f: iso(new Date()) })) enCuenta({ rodilloEscoba: MU.escoba() });
    }
  }
  function pintarEscoba() {
    const c = $("rv-esc"); if (!c) return; const E = S.esc; c.hidden = !E; if (!E) return;
    const lejos = E.d - S.dist, m = E.fin || !E.cogido ? E.m : MU.margen(E.C, S.dist, S.t + E.t0);
    c.dataset.estado = E.cogido ? "cogido" : E.fin ? "bien" : m < 10 ? "encima" : m < 20 ? "cerca" : "bien";
    $("rv-esc-m").textContent = (Math.round(m) ? m > 0 ? "+" : "−" : "") + mmss(m);
    $("rv-esc-d").textContent = E.fin ? (E.e ? "Etapa superada" : "Has llegado") : E.cogido ? `Va ${Math.max(0, Math.round(lejos))} m por delante` : S.t + E.t0 < MU.VENTAJA ? `Sale en ${MU.VENTAJA - S.t - E.t0} s` : `Va ${Math.max(0, Math.round(-lejos))} m detrás`;
  }

  /* ---------- Nivel, logros y tu ciclista (en este navegador y en tu cuenta) ---------- */
  const LS_PROG = "endurace-rodillo-progreso", LS_YO = "endurace-rodillo-ciclista";
  const LOGROS = [
    ["primero", "Primer entreno", "Tu primera sesión en el rodillo"], ["diez", "10 entrenos", "Diez sesiones en el rodillo"], ["hora", "Una hora", "Una hora seguida"], ["dos", "Dos horas", "Dos horas seguidas"],
    ["ruta", "Primer recorrido", "Completa un recorrido"], ["cuervo", "Puerto del Cuervo", "Corona el Puerto del Cuervo"], ["muro", "El muro", "Sube El muro de medianoche"], ["todas", "Los diez", "Completa los 10 recorridos inventados"],
    ["puerto", "Primer puerto", "Corona un puerto de verdad"], ["grande", "Más de mil", "Corona un puerto de más de 1.000 m de desnivel"], ["escoba1", "Escapado", "Supera una etapa del coche escoba"], ["escoba12", "Las doce etapas", "Supera las 12 etapas del coche escoba"],
    ["km100", "100 km", "100 km en el rodillo"], ["km500", "500 km", "500 km en el rodillo"], ["sube1000", "1.000 m", "1.000 m de desnivel acumulado"], ["sube5000", "5.000 m", "5.000 m de desnivel acumulado"],
    ["marca", "Mejor marca", "Bate tu mejor tiempo en un tramo"], ["fantasma", "Más rápido", "Gana a tu última vez en un recorrido"], ["rueda", "A rueda", "10 minutos a rueda en un entreno"], ["test", "Test hecho", "Haz un test de FTP"],
  ];
  const COLORES_YO = [["#ff5b1f", 1], ["#2f6fd6", 1], ["#3fb27f", 2], ["#f2c14e", 3], ["#e0566b", 4], ["#9b6bd6", 5], ["#14a3b8", 7], ["#f3f1ec", 9], ["#1c1d22", 12], ["#d4af37", 15]];
  const CASCOS_YO = [["#f3f1ec", 1], ["#1c1d22", 1], ["#ff5b1f", 3], ["#2f6fd6", 6], ["#d4af37", 10]];
  const progreso = () => Object.assign({ xp: 0, km: 0, sube: 0, n: 0, seg: 0, logros: {}, rutas: {} }, store.get(LS_PROG, {}) || {});
  const nivelDe = xp => Math.floor((-1 + Math.sqrt(1 + 8 * xp / 100)) / 2) + 1, xpNivel = L => 100 * (L - 1) * L / 2;
  const ciclistaYo = () => { const y = store.get(LS_YO, {}) || {}, L = nivelDe(progreso().xp), ok = (lista, c) => (lista.find(x => x[0] === c) || [0, 99])[1] <= L; return { maillot: ok(COLORES_YO, y.maillot) ? y.maillot : "#ff5b1f", casco: ok(CASCOS_YO, y.casco) ? y.casco : "#f3f1ec", cuerpo: y.cuerpo === "m" ? "m" : "h", piel: PIELES.includes(y.piel) ? y.piel : PIELES[1] }; };
  function pintarNivel() {
    const caja = $("ro-nivel"); if (!caja) return;
    const P = progreso(), L = nivelDe(P.xp), a = xpNivel(L), b = xpNivel(L + 1), yo = ciclistaYo(), hechos = LOGROS.filter(l => P.logros[l[0]]).length;
    const abiertos = [...caja.querySelectorAll("details[open]")].map(d => d.dataset.d), op = d => ` data-d="${d}"${abiertos.includes(d) ? " open" : ""}`;   /* al repintar, lo abierto sigue abierto */
    const sw = (lista, tipo, actual) => lista.map(([c, n]) => `<button type="button" class="ro-sw" data-yo-${tipo}="${c}" style="--c:${c}" aria-pressed="${c === actual}" ${n > L ? `disabled title="Nivel ${n}"` : `title="${tipo === "m" ? "Maillot" : "Casco"}"`}>${n > L ? n : ""}</button>`).join("");
    caja.innerHTML = `<p class="k">Tu nivel en el rodillo</p>
      <div class="ro-lv"><b>${L}</b><div><div class="ro-lvb"><i style="width:${Math.round((P.xp - a) / (b - a) * 100)}%"></i></div><small>${P.xp - a} de ${b - a} puntos para el nivel ${L + 1}</small></div></div>
      <p class="ro-tot"><span><b>${Math.round(P.km).toLocaleString("es-ES")}</b> km</span><span><b>${Math.round(P.sube).toLocaleString("es-ES")}</b> m de desnivel</span><span><b>${P.n}</b> entrenos</span></p>
      <details class="ro-logros"${op("yo")}><summary>Tu ciclista</summary><div class="ro-yo"><span>Maillot</span><div class="ro-sws">${sw(COLORES_YO, "m", yo.maillot)}</div><span>Casco</span><div class="ro-sws">${sw(CASCOS_YO, "c", yo.casco)}</div><span>Piel</span><div class="ro-sws">${PIELES.map((c, i) => `<button type="button" class="ro-sw" style="--c:${c}" aria-pressed="${yo.piel === c}" data-yo-p="${c}" aria-label="Tono de piel ${i + 1}"></button>`).join("")}</div><span>Cuerpo</span><div class="ro-sws">${[["h", "Hombre"], ["m", "Mujer"]].map(([k, t]) => `<button type="button" class="b2 sm" data-yo-k="${k}" aria-pressed="${yo.cuerpo === k}">${t}</button>`).join("")}</div></div></details>
      <details class="ro-logros"${op("soc")}><summary>Con más gente</summary><div class="ro-soc"><label>Tu nombre<input id="ro-alias" maxlength="20" value="${esc(social().alias)}" placeholder="${esc(aliasYo())}"></label>
        <label class="ro-chk"><input type="checkbox" id="ro-clasif"${social().clasif ? " checked" : ""}> Salir en las clasificaciones de los tramos</label>
        <label class="ro-chk"><input type="checkbox" id="ro-real"${social().real ? " checked" : ""}> Rodar con gente real (ven tu nombre y dónde vas, nada más)</label></div></details>
      <details class="ro-logros"${op("log")}><summary>Logros · ${hechos} de ${LOGROS.length}</summary><div>${LOGROS.map(([k, n, d]) => `<span class="ro-lg${P.logros[k] ? " ok" : ""}" title="${d}"><b>${P.logros[k] ? "✓" : "·"}</b>${n}<small>${d}</small></span>`).join("")}</div></details>
      ${SESION ? `<p class="ro-nota">Se guarda en tu cuenta: entrenos, nivel, marcas, etapas, plan, recorridos y ciclista. Lo tendrás en cualquier aparato.</p>` : `<p class="ro-nota">Esto solo está en este navegador. <a href="mi-cuenta?volver=rodillo">Entra en tu cuenta</a> y lo tendrás en cualquier aparato.</p>`}
      ${(r => r && r.guardado && r.M && Date.now() - r.t < 7 * 864e5 ? `<button type="button" class="ro-olvidar" id="ro-ultimo">Ver tu último entreno: ${esc(r.nombre)}</button>` : "")(store.get(LS_REC, null))}`;
  }
  /* Al terminar: puntos, totales y logros nuevos (la demo no cuenta) */
  function sumarProgreso(st) {
    if (S.demo || st.s < 60) return null;
    const P = progreso(), L0 = nivelDe(P.xp), km = st.d / 1000, R = S.sel.ruta, nuevos = [];
    const xp = Math.round(km * 10 + (st.sube || 0) * .5 + st.s / 60);
    Object.assign(P, { xp: P.xp + xp, km: P.km + km, sube: P.sube + (st.sube || 0), n: P.n + 1, seg: P.seg + st.s });
    if (R && S.rutaHecha) P.rutas[R.id] = true;
    const cumple = { primero: 1, diez: P.n >= 10, hora: st.s >= 3600, dos: st.s >= 7200, ruta: R && S.rutaHecha, cuervo: R && S.rutaHecha && R.id === "cuervo", muro: R && S.rutaHecha && R.id === "muro",
      puerto: R && S.rutaHecha && R.puerto, grande: R && S.rutaHecha && R.puerto && R.P.sube >= 1000, escoba1: MU && MU.logradas() >= 1, escoba12: MU && MU.logradas() >= 12,
      todas: (MT ? MT.RUTAS : []).every(r => P.rutas[r.id]), km100: P.km >= 100, km500: P.km >= 500, sube1000: P.sube >= 1000, sube5000: P.sube >= 5000,
      marca: (S.tramosHechos || []).some(t => t.record), fantasma: S.fantAntes && S.fantAntes.t && S.rutaHecha && S.tRuta < S.fantAntes.t, rueda: (S.tRueda || 0) >= 600, test: S.sel.test && st.s >= 2400 };
    for (const [k] of LOGROS) if (cumple[k] && !P.logros[k]) { P.logros[k] = iso(new Date()); nuevos.push(k); }
    store.set(LS_PROG, P);
    const mej = sumarMejores(S.muestras);
    if (S.sel.origen === "planr") { const PA = planActivo(); if (PA && st.s >= .6 * (S.sel.ruta ? 1200 : durTotal(S.sel.pasos))) { PA.hechos = PA.hechos || {}; PA.hechos[S.sel.fecha] = iso(new Date()); guardarPlan(PA); } }
    enCuenta({ rodillo: P });
    return { xp, L0, L: nivelDe(P.xp), nuevos, mej };
  }
  /* ---------- Tus mejores potencias (curva de potencia) ---------- */
  const LS_MEJ = "endurace-rodillo-mejores", DURS = [5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600];
  const durN = s => s < 60 ? s + " s" : s < 3600 ? s / 60 + " min" : "1 h";
  function mejoresDe(M) {
    const out = {};
    for (const d of DURS) { if (M.length < d) break; let s = 0, b = 0; for (let i = 0; i < M.length; i++) { s += M[i].p; if (i >= d) s -= M[i - d].p; if (i >= d - 1) b = Math.max(b, s / d); } out[d] = Math.round(b); }
    return out;
  }
  function sumarMejores(M) {
    const hoy = mejoresDe(M), G = store.get(LS_MEJ, {}) || {}, rec = [];
    for (const d of DURS) if (hoy[d] && (!G[d] || hoy[d] > G[d].w)) { if (G[d]) rec.push(d); G[d] = { w: hoy[d], f: iso(new Date()) }; }
    /* lo que aguantas más tiempo también vale para menos tiempo: la curva solo baja */
    for (let k = DURS.length - 2; k >= 0; k--) { const a = G[DURS[k]], b = G[DURS[k + 1]]; if (b && (!a || a.w < b.w)) G[DURS[k]] = { ...b }; }
    store.set(LS_MEJ, G);
    enCuenta({ rodilloMejores: G });
    return { hoy, G, rec };
  }
  function curvaSvg(hoy, G) {
    const W = 520, H = 150, L = Math.log, x = d => 30 + (L(d) - L(5)) / (L(3600) - L(5)) * (W - 40), top = Math.max(...DURS.map(d => Math.max(hoy[d] || 0, (G[d] || {}).w || 0)), 100) * 1.08, y = w => H - 22 - w / top * (H - 34);
    const linea = (f, c, w) => { const p = DURS.filter(d => f(d)).map(d => `${x(d).toFixed(1)},${y(f(d)).toFixed(1)}`); return p.length > 1 ? `<polyline points="${p.join(" ")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>` : ""; };
    return `<svg viewBox="0 0 ${W} ${H}" class="rf-curva" aria-label="Curva de potencia">${[5, 30, 60, 300, 1200, 3600].map(d => `<text x="${x(d)}" y="${H - 6}" text-anchor="middle">${durN(d)}</text>`).join("")}${linea(d => (G[d] || {}).w, "rgba(243,241,236,.45)", 1.5)}${linea(d => hoy[d], "#ff5b1f", 2.5)}</svg>`;
  }

  /* ---------- Planes del rodillo (varias semanas; se guardan en este navegador y en tu cuenta) ---------- */
  const LS_PLANR = "endurace-rodillo-plan-activo";
  const lunesDe = f => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const masD = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const planActivo = () => { const P = store.get(LS_PLANR, null); return P && SES && SES.PLANES.find(p => p.id === P.id) ? P : null; };
  function guardarPlan(P) { P = { ...(P || { id: null }), mod: Date.now() }; store.set(LS_PLANR, P); enCuenta({ rodilloPlan: P }); }
  /* Cada día del plan: fecha, semana y qué toca (con la duración ajustada a tu tiempo) */
  function diasPlan(P) {
    const def = SES.PLANES.find(p => p.id === P.id), out = [];
    def.semanas.forEach((sem, w) => sem.forEach(x => {
      const min = x.min ? Math.min(120, Math.max(15, Math.round(x.min * (P.mult || 1) / 15) * 15)) : 0;
      out.push({ ...x, min, fecha: masD(P.ini, w * 7 + x.dia), semana: w + 1 });
    }));
    return out;
  }
  function itemPlan(x) {
    const P = planActivo(), hoy = iso(new Date()), cuandoP = x.fecha === hoy ? "Hoy" : corto(x.fecha), base = { key: "pr:" + x.fecha, origen: "planr", fecha: x.fecha, sub: `${cuandoP} · semana ${x.semana} de tu plan` };
    if (x.test) { const r = RAPIDAS.find(r => r.test); return { ...base, nombre: r.nombre, pasos: planos(r.ed), test: true }; }
    if (x.ruta) { const R = rutaPorId(x.ruta === "meta" ? P.meta || "pto-lagos-de-covadonga" : x.ruta); return R ? { ...base, nombre: R.nombre, sub: base.sub + ` · ${kmTxt(R.total)} km`, pasos: [], ruta: R } : null; }
    const s = SES.crear(x.t, x.min); return { ...base, nombre: s.nombre, pasos: planos(s.ed), para: s.para };
  }
  function pintarPlanR() {
    const caja = $("ro-plan"); if (!caja || !SES) return;
    const P = planActivo(), hoy = iso(new Date()); caja.classList.toggle("con", !!P);
    if (!P) {
      caja.innerHTML = `<details class="ro-logros"><summary>Planes de varias semanas</summary><p class="ro-nota" style="margin:10px 0">Semanas enteras de entrenos que se van poniendo solos. Tú solo pedaleas.</p>
        <div class="ro-planes">${SES.PLANES.map(p => `<button type="button" class="ro-pl" data-plan-ver="${p.id}"><b>${p.nombre}</b><small>${p.d}</small></button>`).join("")}</div>
        <div class="ro-pl-cfg" id="ro-pl-cfg" hidden></div></details>`;
      return;
    }
    const def = SES.PLANES.find(p => p.id === P.id), D = diasPlan(P), fin = masD(P.ini, def.semanas.length * 7 - 1), sem = Math.min(def.semanas.length, Math.max(1, Math.floor((new Date(hoy + "T12:00:00") - new Date(P.ini + "T12:00:00")) / 6048e5) + 1));
    const ini = masD(P.ini, (sem - 1) * 7), hechos = D.filter(x => P.hechos && P.hechos[x.fecha]).length, nombreDia = ["L", "M", "X", "J", "V", "S", "D"];
    const celda = k => { const f = masD(ini, k), x = D.find(y => y.fecha === f), it = x && itemPlan(x), est = !x ? "lib" : P.hechos && P.hechos[f] ? "ok" : f < hoy ? "no" : f === hoy ? "hoy" : "fut";
      return `<button type="button" class="ro-dia ${est}" ${x ? `data-plan-dia="${f}"` : "disabled"}><span>${nombreDia[k]}</span><b>${x ? (est === "ok" ? "✓" : est === "no" ? "×" : (it.ruta ? "⛰" : x.test ? "T" : x.min + "'")) : ""}</b><small>${x ? esc(it.nombre.split(" ")[0]) : ""}</small></button>`; };
    caja.innerHTML = `<p class="k">Tu plan del rodillo</p><h3 class="ro-pl-t">${esc(def.nombre)}</h3>
      <p class="ro-nota" style="margin:0 0 10px">${P.meta && MU && MU.porId(P.meta) ? `Tu puerto: ${esc(MU.porId(P.meta).nombre)} · ` : ""}${hoy > fin ? "¡Plan terminado!" : hoy < P.ini ? "Empieza el " + corto(P.ini) : `Semana ${sem} de ${def.semanas.length}`} · ${hechos} de ${D.length} sesiones hechas</p>
      <div class="ro-semana">${Array.from({ length: 7 }, (_, k) => celda(k)).join("")}</div>
      <button type="button" class="ro-olvidar" data-plan-dejar>${hoy > fin ? "Elegir otro plan" : "Dejar el plan"}</button>`;
  }
  function configPlan(id, meta) {
    const caja = $("ro-pl-cfg"), def = SES.PLANES.find(p => p.id === id); if (!caja || !def) return;
    caja.closest("details").open = true;
    document.querySelectorAll(".ro-pl").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.planVer === id)));
    const hoy = iso(new Date()), dow = (new Date().getDay() + 6) % 7, ini = dow <= 1 ? lunesDe(hoy) : masD(lunesDe(hoy), 7);
    caja.hidden = false;
    caja.innerHTML = `<p><b>${esc(def.nombre)}</b> · ${esc(def.d)}</p><p class="ro-nota" style="margin:4px 0 8px">Tiempo que tienes</p>
      <div class="ro-chips" role="group" aria-label="Tiempo">${[["Menos", .75], ["Normal", 1], ["Más", 1.25]].map(([n, m]) => `<button type="button" class="ro-chip" data-plan-mult="${m}" aria-pressed="${m === 1}">${n}</button>`).join("")}</div>
      ${MU && def.semanas.some(s => s.some(x => x.ruta === "meta")) ? `<label class="ro-meta">El puerto que preparas<select id="ro-meta">${MU.todas().filter(p => p.tipo === "p").map(p => `<option value="${p.id}"${p.id === (meta || "pto-lagos-de-covadonga") ? " selected" : ""}>${esc(p.n)}</option>`).join("")}</select></label>` : ""}
      <p class="ro-nota">Empieza el ${corto(ini)}.</p><button type="button" class="b1 sm" data-plan-empezar="${id}" data-ini="${ini}">Empezar el plan</button>`;
  }

  /* ---------- Tu FTP y tu peso: los mismos aquí y en «Mis datos» ---------- */
  const LS_IGUAL = "endurace-rodillo-igual";   /* lo último que estaba igual en los dos sitios */
  function ponerYo(campo, v, nube) {
    if (campo === "ftp") { FTP = v; store.set(LS_FTP, v); $("ro-ftp").value = v; } else { PESO = v; store.set(LS_PESO, v); $("ro-peso").value = v; }
    if (SESION || nube) store.set(LS_IGUAL, { ...(store.get(LS_IGUAL, {}) || {}), [campo]: v });
    if (!nube) enCuenta({ [campo]: v });
  }
  /* Si aquí tenías otro número de antes, no se adivina: se pregunta una vez */
  function preguntarYo(L) {
    const c = $("ro-duda"); if (!c) return; c.hidden = !L.length; if (!L.length) return; const x = L[0], u = x.campo === "ftp" ? "W" : "kg", n = v => String(v).replace(".", ",") + " " + u;
    c.innerHTML = `<span>${x.campo === "ftp" ? `En tu cuenta tienes un FTP de <b>${n(x.nube)}</b> y aquí, <b>${n(x.aqui)}</b>.` : `En tu cuenta pesas <b>${n(x.nube)}</b> y aquí, <b>${n(x.aqui)}</b>.`} ¿Cuál es el bueno?</span><span class="row">${[x.aqui, x.nube].map(v => `<button type="button" class="b2 sm" data-duda="${v}">${n(v)}</button>`).join("")}</span>`;
    c.onclick = e => { const b = e.target.closest("[data-duda]"); if (!b) return; ponerYo(x.campo, +b.dataset.duda); alCambiarYo(); preguntarYo(L.slice(1)); };
  }

  /* Si en este aparato entra otra persona, no se mezclan: lo de la anterior se guarda aparte y vuelve cuando vuelva a entrar */
  const LS_DE = "endurace-rodillo-de", SUYO = /^endurace-rodillo-(progreso|mejores|tramos|plan-activo|misrutas|social|ciclista|ftp|peso|igual|escoba|salidas|fantasma-.*|grabacion|pendientes|sel|tab|ses)$/;
  function otraPersona(id) {
    const de = store.get(LS_DE, null); if (de === id) return false; store.set(LS_DE, id); if (!de || store.get(LS_DE, null) !== id) return false;
    const caja = {}; Object.keys(localStorage).filter(k => SUYO.test(k)).forEach(k => { caja[k] = localStorage.getItem(k); localStorage.removeItem(k); });
    try { localStorage.setItem("endurace-rodillo-caja-" + de, JSON.stringify(caja)); } catch (e) {}
    const mia = store.get("endurace-rodillo-caja-" + id, null); if (mia) { for (const k in mia) localStorage.setItem(k, mia[k]); localStorage.removeItem("endurace-rodillo-caja-" + id); }
    return true;
  }
  /* Al entrar se junta lo de tu cuenta con lo de este aparato, y lo que falte en la cuenta se sube */
  async function traerProgreso() {
    try {
      const u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario() : null; if (!u) return; if (otraPersona(u.id)) return location.reload();
      const d = await Cuenta.datosAhora(), sube = {}, SITIO = { rodillo: LS_PROG, rodilloMejores: LS_MEJ, rodilloTramos: LS_TRAMOS, rodilloEscoba: "endurace-rodillo-escoba", rodilloPlan: LS_PLANR, rodilloRutas: LS_MISRUTAS, rodilloSocial: LS_SOCIAL, rodilloYo: LS_YO }, nuevo = {};
      for (const k in SITIO) {
        const aqui = store.get(SITIO[k], null); if (!aqui && !d[k]) continue;
        const v = JUNTA[k](aqui || undefined, d[k]); if (!Cuenta.mismo(v, aqui)) { store.set(SITIO[k], v); nuevo[k] = 1; } if (!Cuenta.mismo(juntos(k, v, d[k]), d[k])) sube[k] = v;
      }
      const dudas = []; let nuevoYo = false;
      for (const [campo, ls, min, max] of [["ftp", LS_FTP, 60, 600], ["peso", LS_PESO, 30, 160]]) {
        const aqui = +store.get(ls, 0) || 0, nube = +d[campo] >= min && +d[campo] <= max ? +d[campo] : 0, igual = (store.get(LS_IGUAL, {}) || {})[campo];
        if (nube && (!aqui || aqui === nube || aqui === igual)) { nuevoYo = nuevoYo || (campo === "ftp" ? FTP : PESO) !== nube; ponerYo(campo, nube, true); } else if (nube) dudas.push({ campo, aqui, nube }); else if (aqui) { sube[campo] = aqui; ponerYo(campo, aqui, true); }
      }
      if (Object.keys(sube).length) enCuenta(sube);
      if (MU && await MU.sincronizarSalidas()) { nuevo.salidas = 1; for (const k in HECHAS) if (k.startsWith("tu-")) delete HECHAS[k]; }
      if (nuevo.rodilloRutas) RUTAS_C = null;
      preguntarYo(dudas); pintarNivel(); pintarPlanR(); if (Object.keys(nuevo).length && !S.corriendo) { await cargarLista(); pintarEtapas(); } if (nuevoYo) alCambiarYo();
    } catch (e) { console.warn("traer", e); }
  }

  /* ---------- El entreno en marcha ---------- */
  const paso = () => S.sel && S.sel.pasos[S.i];
  function objetivoDe(q, t) {
    if (!q) return 0;
    const fr = q.s ? lim(t / q.s, 0, 1) : q.m ? lim(S.dPaso / q.m, 0, 1) : 0;
    const pct = q.rampa ? q.lo + (q.hi - q.lo) * fr : pctMedio(q);
    return Math.round(FTP * pct / 100 * S.ajuste / 100);
  }
  function enviarAlRodillo(forzar) {
    if (!DEV.cp) return;
    const ahora = Date.now();
    const q = paso(), erg = S.modo === "erg" && !(q && q.libre && !S.enLibre);
    if (erg && S.corriendo && !S.pausa && S.objetivo) {
      /* suave: sube como mucho 35 W por segundo y, si la cadencia cae, el rodillo afloja para que no te claves.
         Con potenciómetro, el rodillo se corrige para que lo que marquen tus pedales sea el objetivo */
      const meta = Math.round(S.objetivo * (S.factorCad || 1) * (pmGuia() ? S.pmRatio || 1 : 1)), seg = Math.max(.25, (ahora - (S.ultimoEnvio.t || 0)) / 1000);
      S.ergW = S.ergW == null ? meta : S.ergW + lim(meta - S.ergW, -80 * seg, 35 * seg);
      const w = Math.round(S.ergW);
      if (forzar || (w !== S.ultimoEnvio.w && ahora - S.ultimoEnvio.t > 900)) { ponerVatios(w); S.ultimoEnvio = { w, g: null, t: ahora }; }
    } else {
      const R = S.sel && S.sel.ruta, g = !(S.corriendo && !S.pausa) ? 0 : R ? Math.round(((S.rutaHecha ? 0 : MT.pendienteEn(R, S.dist)) * S.dificultad / 100 - (S.rueda ? .8 : 0)) * 10) / 10 : S.pendiente;
      if (forzar || (g !== S.ultimoEnvio.g && (!R || ahora - S.ultimoEnvio.t > 1500))) { ponerPendiente(g); S.ultimoEnvio = { w: -1, g, t: ahora }; }
    }
  }
  /* ¿El ERG se guía por el potenciómetro? (si lo has conectado, lo dejas activado y manda datos) */
  const pmGuia = () => !!(PM_ERG && DEV.pot && DEV.cp && fresca("p", "pm"));
  /* Vueltas: las marcas tú (botón o tecla L) */
  function vuelta() {
    if (!S.corriendo || S.esperaSalida > 0 || S.cuenta > 0) return;
    const v = cerrarVuelta(); if (!v) { aviso("Vuelta demasiado corta"); return; }
    aviso(`Vuelta ${v.n} · ${ft(v.s)} · ${v.p} W`); decir(`Vuelta ${v.n}. ${v.p} vatios de media.`, true, RV && RV.vuelta(v.n, v.p)); pitar(); pintarX();
  }
  function cerrarVuelta() {
    const M = S.muestras.slice(S.vIni.k); if (M.length < 5) return null;
    const med = k => { const L = M.filter(m => m[k] > 0); return L.length ? Math.round(L.reduce((a, m) => a + m[k], 0) / L.length) : 0; };
    const v = { n: S.vueltas.length + 1, s: M.length, p: Math.round(M.reduce((a, m) => a + m.p, 0) / M.length), hr: med("hr"), cad: med("cad"), d: Math.round(S.dist - S.vIni.d) };
    S.vueltas.push(v); S.vIni = { k: S.muestras.length, d: S.dist }; return v;
  }
  /* Datos en directo: NP, IF, TSS, trabajo, W/kg, media, reparto izquierda/derecha y la vuelta en curso */
  function pintarX() {
    const caja = $("rv-xs"); if (!caja || $("ro-ride").hidden) return;
    const n = S.muestras.length, np = S.n4 ? Math.round((S.sum4 / S.n4) ** .25) : n ? Math.round(S.sumP / n) : 0, IF = FTP ? np / FTP : 0, tss = FTP ? n * np * IF / (FTP * 36) : 0;
    const vn = n - S.vIni.k, vp = vn ? Math.round(S.muestras.slice(S.vIni.k).reduce((a, m) => a + m.p, 0) / vn) : 0, c = v => String(v).replace(".", ",");
    const it = (k, v, opc) => `<span${opc ? ' class="opc"' : ""}><small>${k}</small>${v}</span>`;
    caja.innerHTML = it("NP", np + " W") + it("IF", c(IF.toFixed(2))) + it("TSS", Math.round(tss)) + it("W/kg", c((p3() / PESO).toFixed(1))) + it("Media", (n ? Math.round(S.sumP / n) : 0) + " W", true) + it("Trabajo", Math.round(S.sumP / 1000) + " kJ", true)
      + (S.vivo.bal > 0 ? it("Izq · Der", `${c(S.vivo.bal)} · ${c(100 - S.vivo.bal)}`, true) : "")
      + (pmGuia() ? it("ERG", "por tu potenciómetro", true) : "")
      + it(`Vuelta ${S.vueltas.length + 1}`, `${ft(vn)} · ${vp} W`);
  }
  function siguientePaso() {
    if (!S.sel) return;
    S.i++; S.tPaso = 0; S.dPaso = 0;
    if (S.i >= S.sel.pasos.length) { S.i = S.sel.pasos.length; S.enLibre = true; aviso("Entreno completado · sigue rodando o pulsa Terminar"); pintarRide(); }
    else { S.objetivo = objetivoDe(paso(), 0); aviso(paso().libre ? "Sin ERG · " + paso().n.toLowerCase() + " a tope" : paso().n + " · " + objTxt(paso())); pintarRide(); }
    if (S.i >= S.sel.pasos.length) decir("Entreno completado. Muy bien.", true, ["f:fin"]); else decirPaso(paso());
    pitar(); enviarAlRodillo(true);
  }
  function tic() {
    simular(); if (!DEV.sim) fuentes();
    const ahora = Date.now(); S.ticTs = ahora;
    ["p", "cad", "hr"].forEach(k => { if (ahora - S.vistos[k] > CADUCA[k]) S.vivo[k] = 0; });
    S.p3.push(S.vivo.p); if (S.p3.length > 10) S.p3.shift();
    if (S.corriendo && S.esperaSalida > 0) {   /* esperando a que empiece la salida en grupo */
      S.esperaSalida = Math.max(0, Math.round((new Date(S.salida.empieza) - Date.now()) / 1000)); const c = $("rv-cuenta");
      if (c) { c.hidden = false; c.innerHTML = `<small>La salida empieza en</small>${ft(S.esperaSalida)}<small>${realesVivos().length} en la salida</small>`; }
      enviarPos(); pintarVivo(); return;
    }
    if (S.corriendo && S.cuenta > 0) {   /* 3, 2, 1… */
      S.cuenta--; const c = $("rv-cuenta"); if (c) { c.hidden = false; c.innerHTML = S.cuenta > 3 ? "<small>Prepárate</small>" : S.cuenta ? String(S.cuenta) : "¡YA!"; } if (S.cuenta > 3) {} else if (S.cuenta) { decir(String(S.cuenta), true, ["f:n" + S.cuenta]); pitar(.5); } else { decir("Ya", true, ["f:ya"]); pitar(); setTimeout(() => { if (c) c.hidden = true; }, 900); }
      enviarPos(); pintarVivo(); return;
    }
    if (S.corriendo && !S.pausa) {
      /* pausa automática: si dejas de pedalear (solo con rodillo de verdad) */
      /* contra el coche escoba no hay pausa automática: si paras, se acerca. Solo si el aparato deja de mandar datos */
      const parado = !DEV.sim && S.vivo.p === 0 && S.vivo.cad === 0 && (!S.esc || DEV.reconectando || !hayAparato() || ahora - Math.max(S.vistos.p, S.vistos.cad, DEV.rodillo ? DEV.vistoRod : 0) > 4000);
      S.quieto = parado ? (S.quieto || 0) + 1 : 0;
      if (S.quieto >= 3 && S.t > 0) { if (!S.autoPausa) { S.autoPausa = true; aviso("En pausa · vuelve a pedalear para seguir"); } }
      else if (S.autoPausa && !parado) { S.autoPausa = false; aviso("Seguimos"); }
      if (!S.autoPausa) {
        const q = paso();
        S.objetivo = q && !S.enLibre ? objetivoDe(q, S.tPaso) : 0;
        const R = S.sel.ruta, delante = [...GRUPO.map(b => relativo(b.d)), ...realesVivos().map(q => relativo(q.d))].filter(r => r > .5 && r < 9).sort((a, b) => a - b)[0];
        S.rueda = delante != null && S.v > 5; if (S.rueda && !S.ruedaAntes) aviso("A rueda · ahorras fuerzas"); S.ruedaAntes = S.rueda;
        const vt = velocidad(S.vivo.p, R ? (S.rutaHecha ? 0 : MT.pendienteEn(R, S.dist)) : S.modo === "libre" ? S.pendiente : 0, PESO + 9, S.v, S.rueda ? .68 : 1);
        S.v += (vt - S.v) * .45;
        const antes = S.dist;
        S.t++; S.tPaso++; S.dist += S.v; S.dPaso += S.v;
        if (S.rueda) S.tRueda = (S.tRueda || 0) + 1;
        vigilarTramos(R, antes); vigilarKm(R);
        { const r = S.vivo.p / Math.max(1, FTP); let z = 0; while (z < 5 && r > ZBORDES[z]) z++; if (S.vivo.p > 0) S.zonas[z]++; }
        const qc = q && !S.enLibre && q.cad ? q.cad : null;
        S.muestras.push({ ts: ahora, p: S.vivo.p, hr: S.vivo.hr, cad: Math.round(S.vivo.cad), d: Math.round(S.dist), w: S.objetivo, i: S.enLibre ? -1 : S.i, ...(R ? { alt: Math.round((MT.alturaEn(R, S.dist) + (R.alt0 || 0)) * 10) / 10 } : {}), ...(qc ? { cl: qc[0], ch: qc[1] } : {}), ...(S.vivo.bal > 0 ? { b: S.vivo.bal } : {}) });
        /* NP en directo: media móvil de 30 s elevada a 4 */
        { const M = S.muestras, k = M.length - 1; S.sumP += M[k].p; S.s30 += M[k].p - (k >= 30 ? M[k - 30].p : 0); if (k >= 29) { S.sum4 += (S.s30 / 30) ** 4; S.n4++; } }
        if (S.vivo.cad > 0) { S.sumCad += S.vivo.cad; S.nCad++; }
        /* cadencia objetivo: si te sales del rango 8 s, te aviso (y luego cada 30 s) */
        if (qc && S.vivo.cad > 0) {
          S.cadObjS++; const fuera = S.vivo.cad < qc[0] - 3 ? -1 : S.vivo.cad > qc[1] + 3 ? 1 : 0;
          if (!fuera) { S.cadOkS++; S.tCadFuera = 0; }
          else if (++S.tCadFuera === 8 || (S.tCadFuera > 8 && (S.tCadFuera - 8) % 30 === 0)) {
            const r = `${qc[0]}${qc[1] !== qc[0] ? "–" + qc[1] : ""} rpm`;
            aviso(fuera < 0 ? `Cadencia baja · sube a ${r}` : `Cadencia alta · baja a ${r}`); decir(fuera < 0 ? `Sube la cadencia a ${Math.round((qc[0] + qc[1]) / 2)}` : `Baja la cadencia a ${Math.round((qc[0] + qc[1]) / 2)}`, true, RV && RV.cad(fuera < 0, (qc[0] + qc[1]) / 2));
          }
        } else S.tCadFuera = 0;
        /* potenciómetro + rodillo: aprendo cuánto se desvía el rodillo (con datos estables) para que el ERG apunte bien */
        if (pmGuia() && fresca("p", "rod") && S.objetivo > 0 && S.tPaso > 5) { const pm = FU.p.pm.v, rd = FU.p.rod.v; if (pm > 40 && rd > 40 && Math.abs(pm - S.objetivo) < S.objetivo * .3) S.pmRatio = lim((S.pmRatio || 1) * .95 + rd / pm * .05, .8, 1.25); }
        if (R && !R.vuelta && !S.rutaHecha && S.dist >= R.total) { S.rutaHecha = true; S.tRuta = S.t; const marca = R.puerto && S.tramosHechos.length && S.tramosHechos[0].record; aviso(R.puerto ? `${R.nombre} en ${ft(S.t)}${marca ? " · ¡tu mejor marca!" : ""}` : "Recorrido completado en " + ft(S.t)); decir(marca ? "Has llegado arriba. Es tu mejor marca." : R.puerto ? "Has llegado arriba. Muy bien." : "Recorrido completado.", true, [marca ? "f:arribamarca" : R.puerto ? "f:arriba" : "f:completo"]); pitar(); enviarAlRodillo(true); }
        if (S.esc) vigilarEscoba();
        if (q && !S.enLibre) {
          const queda = q.s ? q.s - S.tPaso : q.m ? (q.m - S.dPaso) / Math.max(S.v, 1) : Infinity;
          if (queda <= 3.5 && queda > 2.5) pitar(.5);
          if (q.s >= 40 && queda <= 10.5 && queda > 9.5) decir("Diez segundos", false, ["f:diez"]);
          if (q.s >= 240 && queda <= 60.5 && queda > 59.5) decir("Último minuto", false, ["f:ultmin"]);
          if ((q.s && S.tPaso >= q.s) || (q.m && S.dPaso >= q.m)) siguientePaso();
        }
        if (S.t % 15 === 0) guardarLocal();
        enviarPos();
        moverGrupo();
        if (R && S.t % 5 === 0) S.traza.push(Math.round(S.dist));
      }
    }
    /* cadencia baja en ERG: aviso y el rodillo afloja (y vuelve poco a poco). Si el paso pide poca cadencia, el límite baja con él */
    const qp = paso(), umbralCad = qp && !S.enLibre && qp.cad ? Math.min(58, qp.cad[0] - 10) : 58;
    const ergYa = S.corriendo && !S.pausa && S.modo === "erg" && S.objetivo > 0 && !S.enLibre, baja = ergYa && S.vivo.cad > 0 && S.vivo.cad < umbralCad;
    S.tCadBaja = baja ? (S.tCadBaja || 0) + 1 : 0;
    if (S.tCadBaja === 3) { aviso("Sube la cadencia · el rodillo afloja para que no te claves"); decir("Sube la cadencia", true, ["f:subecad"]); }
    /* si paras en ERG, el rodillo se queda a la mitad y al volver sube poco a poco: nada de arrancar contra toda la carga */
    S.tErgPar = ergYa && !DEV.sim && !S.vivo.cad && !S.vivo.p && Object.keys(GIRA).length ? (S.tErgPar || 0) + 1 : 0;
    S.factorCad = S.tErgPar >= 2 ? .5 : S.tCadBaja >= 3 ? lim(S.vivo.cad / 80, .45, 1) : Math.min(1, (S.factorCad || 1) + .08);
    /* si el rodillo deja de mandar datos a mitad, lo reconecto */
    if (DEV.rodillo && !DEV.sim && S.corriendo && !DEV.reconectando && DEV.ctl && Date.now() - DEV.vistoRod > 7000) reconectar(DEV.rodillo);
    if (CAL.activo) { const k = $("ro-cal-kmh"); if (k) k.textContent = (S.vivo.kmh || 0).toFixed(1).replace(".", ","); }
    enviarAlRodillo(false);
    if (S.corriendo && S.pausa && Math.floor(ahora / 1000) % 15 === 0) guardarLocal();   /* en pausa sigue vivo: otra pestaña no lo da por cortado */
    pintarVivo();
  }

  /* ---------- Sonido corto al cambiar de paso ---------- */
  /* ---------- Avisos por voz: la grabada (rodillo-voz.js) y, si no está, la del navegador ---------- */
  const LS_VOZ = "endurace-rodillo-voz", EN = document.documentElement.lang === "en";
  let vozOn = store.get(LS_VOZ, true) !== false;
  const RV = !EN && window.RodilloVoz; let rvFalla = false;   /* si la grabada falla, el resto de la sesión habla el navegador: nunca dos voces */
  function decir(t, urgente, piezas) {
    if (!vozOn || !t) return;
    if (RV && piezas && AC && !rvFalla) RV.di(piezas, urgente).then(ok => { if (!ok) { rvFalla = true; if (vozOn) decirNav(t, urgente); } });
    else decirNav(t, urgente);
  }
  function decirNav(t, urgente) {
    if (!window.speechSynthesis) return;
    try { const u = new SpeechSynthesisUtterance(t); u.lang = EN ? "en-GB" : "es-ES"; u.rate = 1.05; const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(EN ? "en" : "es")); if (v) u.voice = v; if (urgente) speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
  }
  const durVoz = q => q.open ? "" : q.s ? (q.s >= 60 ? `${Math.round(q.s / 60)} ${Math.round(q.s / 60) === 1 ? "minuto" : "minutos"}` : `${q.s} segundos`) : `${(q.m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} kilómetros`;
  function objVoz(q) {
    if (q.hrz) return q.hrPct ? `pulso al ${q.hrPct[0]} por ciento del umbral` : `pulso en zona ${q.hrz}`;
    if (q.libre) return "a tope";
    const a = Math.round(FTP * q.lo / 100 * S.ajuste / 100), b = Math.round(FTP * q.hi / 100 * S.ajuste / 100);
    return q.rampa ? `de ${a} a ${b} vatios` : `${Math.round((a + b) / 2)} vatios`;
  }
  const cadVoz = q => !q.cad ? "" : q.cad[1] !== q.cad[0] ? ` Cadencia ${q.cad[0]} a ${q.cad[1]}.` : ` Cadencia ${q.cad[0]}.`;
  const pzPaso = q => { const w = x => FTP * x / 100 * S.ajuste / 100; return RV.paso(q, w(q.lo), w(q.hi)); };
  const decirPaso = q => q && decir(`${q.n}. ${durVoz(q)}. ${objVoz(q)}.${cadVoz(q)}`, true, RV && pzPaso(q));
  /* Al empezar, baja lo que se va a decir en esta sesión para que suene al momento */
  function prepararVoz() {
    if (!RV || !vozOn) return; rvFalla = false; const x = S.sel, R = x.ruta, L = [];
    if (S.esc) L.push("e:" + x.etapa, "f:esc40", "f:escya", "f:esccog", "f:encima", "f:esc20", "f:superada", "f:sacado", "f:lesacas", "f:quedault"); else if (R) L.push("f:arodar");
    if (R) { L.push("r:" + R.nombre, "sig", "f:ultkm", "f:subida", "f:mejor", "f:tramofin", R.puerto ? "f:arriba" : "f:completo", "f:arribamarca"); (R.tramos || []).forEach(t => { if (!t.todo) L.push(...RV.tramo1(t)); }); if (R.real) R.P.kms.forEach((k, i) => { if (!S.esc && i) L.push(RV.pend(k.g)); }); }
    x.pasos.forEach(q => L.push(...pzPaso(q)));
    RV.prepara(AC, L);
  }
  function pintarVoz() { const b = $("rv-voz"); if (b) { b.textContent = vozOn ? "Voz" : "Sin voz"; b.setAttribute("aria-pressed", String(vozOn)); } }
  function cambiarVoz() { vozOn = !vozOn; store.set(LS_VOZ, vozOn); pintarVoz(); if (!vozOn) { if (window.speechSynthesis) speechSynthesis.cancel(); if (RV) RV.calla(); } else { if (S.corriendo) prepararVoz(); decir("Avisos por voz activados", true, ["f:voz"]); } }
  let AC = null;
  function pitar(vol = 1) {
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain();
      o.frequency.value = vol < 1 ? 660 : 880; g.gain.setValueAtTime(.12 * vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + .25);
      o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .26); } catch (e) {}
  }
  let tAviso = 0;
  function aviso(t) { const el = $("rv-aviso"); if (!el) return; el.textContent = t; el.classList.add("on"); clearTimeout(tAviso); tAviso = setTimeout(() => el.classList.remove("on"), 3500); }

  /* ---------- Textos ---------- */
  function objTxt(q) {
    if (!q) return "";
    if (q.libre && q.n === "Libre") return "a tu ritmo";
    if (q.hrz) return q.hrPct ? `pulso ${q.hrPct[0]}${q.hrPct[1] !== q.hrPct[0] ? "–" + q.hrPct[1] : ""} % de tu umbral` : `pulso en zona ${q.hrz}`;
    const a = Math.round(FTP * q.lo / 100 * S.ajuste / 100), b = Math.round(FTP * q.hi / 100 * S.ajuste / 100);
    return a === b ? `${a} W` : q.rampa ? `${a} → ${b} W` : `${a}–${b} W`;
  }
  const durTxt = q => q.open ? "hasta que pases" : q.s ? hm(q.s).replace(" 00 min", " h") : q.m >= 1000 ? (q.m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " km" : q.m + " m";
  const COL = ["#4f6274", "#5e86a3", "#a08a6a", "#d9783c", "#ff5b1f", "#ff3b0a"];
  const colorDe = pct => COL[pct <= 55 ? 0 : pct <= 75 ? 1 : pct <= 90 ? 2 : pct <= 105 ? 3 : pct <= 120 ? 4 : 5];
  function barras(L) {
    const tot = durTotal(L) || 1;
    return L.map(q => { const pc = pctMedio(q); return `<i style="flex:${segsDe(q) / tot};height:${Math.round(lim(pc / 1.5, 14, 100))}%;background:${colorDe(pc)}"></i>`; }).join("");
  }

  /* ---------- Pantalla 1: preparar ---------- */
  function pintarDisp(txt) {
    const r = $("ro-rod"), h = $("ro-hr"), G = guardados(), dis = BT ? "" : " disabled";
    const caja = (que, nombre, extra) => {
      const g = G[que], n = g && g.name ? g.name : NOMBRE_Q[que], d = DEV[que];
      const bat = d && d._bat != null ? `<small class="ro-bat${d._bat <= 15 ? " baja" : ""}">${d._bat <= 15 ? "batería baja · " : "batería "}${d._bat} %</small>` : "";
      if (d) return `<span class="ro-ok"><i></i>${esc(d.name || nombre)}${extra || ""}${bat}</span><span class="row">${que === "rodillo" && DEV.cp ? `<button type="button" class="b2 sm" data-calibrar>Calibrar</button>` : ""}<button type="button" class="b2 sm" data-cambiar="${que}">Cambiar</button><button type="button" class="b2 sm" data-q="${que}">Desconectar</button></span>`;
      if (BUSCANDO[que]) return `<span class="ro-busca"><i></i>Buscando ${esc(n)}… enciéndelo</span><button type="button" class="b2 sm" data-cambiar="${que}">Elegir otro</button>`;
      if (g) return `<span class="row"><button type="button" class="${que === "rodillo" ? "b1" : "b2"}" data-guardado="${que}"${dis}>Conectar ${esc(n)}</button><button type="button" class="b2 sm" data-cambiar="${que}"${dis}>Elegir otro</button><button type="button" class="ro-olvidar" data-olvidar="${que}">Olvidar</button></span>`;
      return null;
    };
    const caja0 = $("ro-pro"); if (caja0 && PRO !== null) { const mes = PRO === false && !SESION && !!(window.ENDURACE_PAGOS || {}).mesGratis; $("ro-mes").hidden = !mes; caja0.hidden = PRO !== false || mes; caja0.querySelector("[data-entrar]").hidden = SESION; }
    const mas = { pot: "Conectar potenciómetro", cad: "Conectar sensor de cadencia", vel: "Conectar sensor de velocidad" };
    if (!pase() && !DEV.sim) {
      const libre = PRO !== null && !SESION && S.sel && S.sel.gratis;   /* la primera etapa: basta con tener cuenta */
      r.innerHTML = `<span class="ro-lock">${PRO === null ? "Comprobando tu cuenta…" : libre ? "Gratis con tu cuenta" : "Con LAB PRO"}</span>${libre ? `<a class="b1" href="mi-cuenta?volver=rodillo">Entrar o crear cuenta</a>` : ""}<button type="button" class="b2" id="ro-c-sim">Probar la demo</button>`;
      h.innerHTML = `<span class="ro-lock">${PRO === null ? "" : "Con LAB PRO"}</span>`;
      Object.keys(mas).forEach(q => { const el = $("ro-" + q); if (el) el.innerHTML = `<span class="ro-lock">${PRO === null ? "" : "Con LAB PRO"}</span>`; });
      if (txt != null) $("ro-msg").textContent = txt;
      pintarSen(); pintarEmpezar(); return;
    }
    r.innerHTML = DEV.sim ? `<span class="ro-ok"><i></i>Simulador (sin rodillo)</span><button type="button" class="b2 sm" data-q="rodillo">Quitar</button>` + (PRO ? "" : `<span class="ro-demo">Demo con datos simulados</span>`)
      : (caja("rodillo", "Rodillo", DEV.rodillo && !DEV.cp ? " · solo potencia, sin modo ERG" : "") || `<button type="button" class="b1" id="ro-c-rod"${dis}>Conectar rodillo</button>`) + (DEV.rodillo || BUSCANDO.rodillo ? "" : `<button type="button" class="b2" id="ro-c-sim">Probar sin rodillo</button>`);
    h.innerHTML = !pase() ? `<span class="ro-lock">Con LAB PRO</span>` : caja("pulso", "Pulsómetro") || `<button type="button" class="b2" id="ro-c-hr"${dis}>Conectar pulsómetro</button>`;
    Object.keys(mas).forEach(q => { const el = $("ro-" + q); if (el) el.innerHTML = !pase() ? `<span class="ro-lock">Con LAB PRO</span>` : caja(q, NOMBRE_Q[q]) || `<button type="button" class="b2" data-conectar="${q}"${dis}>${mas[q]}</button>`; });
    if (txt != null) $("ro-msg").textContent = txt;
    pintarSen(); pintarEmpezar();
    const rv = $("rv-disp"); if (rv) rv.textContent = DEV.rodillo || DEV.sim || (S.corriendo && !S.conRodillo && hayAparato()) ? "" : "Rodillo desconectado";
  }
  /* Ajustes de los sensores: el ERG con tu potenciómetro y el rodillo clásico (tipo y rueda) */
  function pintarSen() {
    const caja = $("ro-sen"), det = $("ro-mas"); if (!caja) return;
    const G = guardados(), algo = ["pot", "cad", "vel"].some(q => DEV[q] || BUSCANDO[q] || G[q]);
    if (det && algo && !det.dataset.abierto) { det.open = true; det.dataset.abierto = "1"; }
    const conRueda = DEV.vel || (DEV.cad && DEV.cad._csc && DEV.cad._csc.rueda);
    let h = "";
    if (DEV.pot && DEV.rodillo) h += `<label class="ro-chk"><input type="checkbox" id="ro-pmerg"${PM_ERG ? " checked" : ""}> <span>El modo ERG se guía por tu potenciómetro: el rodillo se corrige para que tus pedales marquen los vatios del paso.</span></label>`;
    if (conRueda || CLAS.tipo) h += `<div class="ro-clas"><label>Tu rodillo, si no es inteligente<select id="ro-clas-t"><option value="">Es inteligente o uso potenciómetro</option>${[["fluido", "Clásico de fluido"], ["magnetico", "Clásico magnético"], ["libres", "Rodillos libres"]].map(([v, n]) => `<option value="${v}"${CLAS.tipo === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>`
      + `<label>Tu rueda<select id="ro-clas-r">${RUEDAS.map(([mm, n]) => `<option value="${mm}"${CLAS.rueda === mm ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>`
      + (CLAS.tipo ? `<p class="ro-nota">Calculo tu potencia con la velocidad de la rueda y una curva típica de ese tipo de rodillo. Es aproximada: úsala para comparar tus sesiones, no con otros rodillos.</p>` : "");
    caja.innerHTML = h; caja.hidden = !h;
  }
  /* El botón grande y la barra del móvil: empezar, conectar o probar la demo, según lo que falte */
  function pintarEmpezar() {
    const b = $("ro-empezar"); if (!b) return;
    const x = S.sel, cerrada = !!(x && x.etapa && !MU.abierta(x.etapa)), demo = !!x && !cerrada && PRO !== null && !pase() && !DEV.sim, listo = !!x && !cerrada && hayAparato() && (pase() || DEV.sim);
    b.disabled = !(listo || demo); b.dataset.hacer = demo ? "demo" : "empezar"; b.textContent = demo ? "Probar la demo" : x && x.etapa ? "Empezar la etapa" : "Empezar";
    $("ro-falta").textContent = !x ? "Elige un entreno." : cerrada ? `Supera la etapa ${x.etapa - 1} para abrir esta.` : demo ? "Con datos simulados, para ver cómo es." : !hayAparato() ? (DEV.vel || DEV.cad ? "Conecta tu rodillo o elige qué rodillo clásico tienes." : "Conecta tu rodillo para empezar.") : "";
    const bar = $("ro-barra"); if (!bar) return; bar.hidden = !x; if (!x) return;
    $("ro-barra-n").textContent = x.nombre; $("ro-barra-d").textContent = x.P ? `${MU.n1(x.P.km)} km · ${x.etapa ? MU.n0(x.P.sube) + " m" : MU.hm(MU.ritmo(x.P, FTP, PESO).s)}` : x.ruta ? kmTxt(x.ruta.total) + " km" : x.pasos.length ? hm(durTotal(x.pasos)) : "Sin pasos";
    const bb = $("ro-barra-b"); bb.dataset.hacer = cerrada ? "" : listo ? "empezar" : demo ? "demo" : "conectar"; bb.disabled = cerrada || PRO === null; bb.textContent = cerrada ? "Cerrada" : listo ? "Empezar" : demo ? "Probar la demo" : "Conectar";
  }
  function fila(x, i) {
    const L = x.pasos, t = durTotal(L);
    return `<button type="button" class="ro-it${fotoDe(x) ? " con-foto" : ""}" data-sel="${i}" aria-pressed="${!!(S.sel && S.sel.key === x.key)}">
      ${fotoHtml(x, "ro-mf")}<span class="ro-it-t"><b>${esc(x.nombre)}</b><small>${esc(x.sub || "")}${t && L.length ? (x.sub ? " · " : "") + hm(t) : ""}</small></span>
      ${x.P ? `<span class="ro-elev">${MU.mini(x.P)}</span>` : x.ruta ? `<span class="ro-elev">${MT.perfilSvg(x.ruta)}</span>` : L.length ? `<span class="bars ro-bars">${barras(L)}</span>` : `<span class="ro-libre">Sin pasos</span>`}</button>`;
  }
  /* la foto de cada recorrido, hecha con el propio rodillo (rodillo3d/fotos) */
  const fotoDe = x => x.origen === "ruta" ? x.ruta.id : x.P && x.origen !== "tuya" ? x.P.slug : "";
  const fotoHtml = (x, cl) => { const f = fotoDe(x); return f ? `<img class="${cl}" src="/rodillo3d/fotos/${f}.webp" alt="" width="640" height="360" loading="lazy" decoding="async">` : ""; };
  let LISTA = [], RUTAS_C = null, I_SES = -1;

  /* ---------- El mundo: puertos de verdad, tus salidas y el coche escoba (rodillo-mundo.js) ---------- */
  const MU = window.RodilloMundo || null, LS_TAB = "endurace-rodillo-tab", HECHAS = {};
  let VER = Object.assign({ tab: store.get("endurace-ya-entro", 0) ? "entrenos" : "puertos",   /* quien llega por primera vez ve los puertos */
    g: "puertos", t: "", sel: {} }, store.get(LS_TAB, {}) || {}), GAR = null;
  const guardarVer = () => store.set(LS_TAB, VER);
  function rutaPorId(id) { RUTAS_C = RUTAS_C || (MT ? MT.RUTAS.map(r => MT.construir(r)) : []); const R = RUTAS_C.find(r => r.id === id); if (R) return R; const d = MU && MU.porId(id); return d ? HECHAS[id] || (HECHAS[id] = MT.construir(d)) : null; }
  /* La carretera se construye la primera vez que hace falta, no al pintar la lista */
  const conRuta = (x, id) => Object.defineProperty(x, "ruta", { get: () => rutaPorId(id) });
  function itemsMundo() {
    if (!MU) return { puertos: [], costa: [], tuyas: [], etapas: [] };
    const it = (P, origen) => conRuta({ key: "pto:" + (origen === "tuya" ? "tu-" : "") + P.slug, nombre: P.n, sub: `${P.zona} · ${MU.n1(P.km)} km · ${MU.n0(P.sube)} m`, pasos: [], P, origen, tab: "puertos", g: origen === "puerto" ? "puertos" : origen === "costa" ? "mar" : "tuyas" }, P.id), T = MU.todas();
    return { puertos: T.filter(p => p.tipo === "p").map(p => it(p, "puerto")), costa: T.filter(p => p.tipo === "c").map(p => it(p, "costa")), tuyas: MU.guardadas().map(p => it(p, "tuya")),
      etapas: MU.ETAPAS.map((sl, i) => { const P = MU.una(sl); return conRuta({ key: "esc:" + (i + 1), nombre: `Etapa ${i + 1} · ${P.n}`, sub: P.zona, pasos: [], P, origen: "etapa", etapa: i + 1, gratis: i === 0, tab: "escoba" }, P.id); }) };
  }
  const siguienteEtapa = () => { if (!MU) return 1; for (let n = 1; n <= 12; n++) if (!(MU.escoba()[n] || {}).e) return n; return 12; };
  const GRUPOS_R = [["puertos", "Puertos"], ["mar", "Junto al mar"], ["tuyas", "Tus salidas"], ["inventados", "Inventados"], ["grupo", "En grupo"]];
  const TIEMPOS_R = [["", "Todos"], ["45", "Menos de 45 min"], ["75", "De 45 a 75 min"], ["mas", "Más de 75 min"]];
  const chips = (L, on, dato, n) => `<div class="ro-chips" role="group" aria-label="${n}">${L.map(([k, t]) => `<button type="button" class="ro-chip" data-${dato}="${k}" aria-pressed="${k === on}">${t}</button>`).join("")}</div>`;
  const tarjeta = x => { const P = x.P, i = LISTA.indexOf(x), mejor = P.tipo === "p" && (store.get(LS_TRAMOS, {}) || {})[P.id + ":0"]; return `<button type="button" class="ro-pt" data-sel="${i}" aria-pressed="${!!(S.sel && S.sel.key === x.key)}"><span class="ro-pt-g${fotoDe(x) ? " con-foto" : ""}">${fotoHtml(x, "ro-pf")}${MU.mini(P, 220, 62)}</span><b>${esc(P.n)}</b><small>${esc(P.zona)}</small><span class="ro-pt-d"><span>${MU.n1(P.km)} km</span><span>${P.tipo === "p" ? MU.n1(P.media) + " %" : MU.n0(P.sube) + " m"}</span><span>${MU.hc(MU.ritmo(P, FTP, PESO).s)}</span></span>${mejor ? `<span class="ro-pt-m">Tu mejor: ${ft(mejor)}</span>` : ""}</button>`; };
  const FUENTE = `<p class="ro-fuente">Trazado: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Alturas: © Instituto Geográfico Nacional (CC BY 4.0) e IGN de Francia (Licence Ouverte 2.0).</p>`;   /* sus licencias piden citarlos donde se usan */
  function pintarPuertos() {
    const c = $("ro-puertos"); if (!c || !MU) return; const de = g => LISTA.filter(x => x.tab === "puertos" && x.g === g), g = GRUPOS_R.some(q => q[0] === VER.g) ? VER.g : "puertos"; let h = "";
    if (g === "puertos" || g === "mar") {
      const min = x => MU.ritmo(x.P, FTP, PESO).s / 60, L = de(g).filter(x => g === "mar" || !VER.t || (VER.t === "45" ? min(x) < 45 : VER.t === "75" ? min(x) >= 45 && min(x) <= 75 : min(x) > 75));
      h = (g === "puertos" ? `<p class="ro-nota">Puertos de verdad, con la pendiente de su carretera cada 100 metros. El tiempo es el tuyo a buen ritmo, con tu FTP y tu peso.</p>${chips(TIEMPOS_R, VER.t, "tiempo-r", "Cuánto tardas")}` : `<p class="ro-nota">Carreteras junto al mar para rodar largo sin grandes cuestas.</p>`)
        + (L.length ? `<div class="ro-pts">${L.map(tarjeta).join("")}</div>` : `<p class="ro-nota">Con tu FTP y tu peso no hay puertos de ese tiempo.</p>`)
        + FUENTE;
    } else if (g === "tuyas") {
      const L = de(g);
      h = `<p class="ro-nota">Repite en casa una salida que ya has hecho en la calle, o abre la ruta de tu próxima marcha. ${MU.guardadas().some(P => P.enCuenta) ? "Se guardan en tu cuenta." : "Se quedan en este navegador."}</p>${L.length ? `<div class="ro-pts">${L.map(tarjeta).join("")}</div>` : ""}
        <div class="ro-g ro-tuyas"><button type="button" class="ro-it ro-file" data-gar-ver><span class="ro-it-t"><b>Elegir una salida de Garmin</b><small>Tus últimas salidas de bici al aire libre</small></span></button>
        <label class="ro-it ro-file"><span class="ro-it-t"><b>Abrir un archivo .GPX</b><small>De Strava, Garmin, Komoot o la web de la marcha</small></span><input type="file" id="ro-gpx" accept=".gpx,application/gpx+xml" hidden></label></div><p class="ro-msg" id="ro-gpx-msg" aria-live="polite"></p><div id="ro-gar"></div>`;
    } else if (g === "inventados") {
      h = `<p class="ro-nota">Diez recorridos creados para el rodillo, con esprines y subidas con crono, y los que hagas tú.</p><div class="ro-g">${de(g).map(x => fila(x, LISTA.indexOf(x))).join("")}<button type="button" class="ro-it ro-file" data-ed-nuevo><span class="ro-it-t"><b>+ Crear un recorrido</b><small>Tú eliges los tramos: distancia y pendiente</small></span></button><div class="ro-editor cd" id="ro-editor" hidden></div></div>`;
    } else {
      const op = (L, f) => L.map(f).join("");
      h = `<p class="ro-nota">Quedad a una hora y subid juntos el mismo recorrido.</p><div class="ro-g">${de(g).map(x => fila(x, LISTA.indexOf(x))).join("") || `<p class="ro-nota">No hay ninguna salida en los próximos días.</p>`}${PRO ? `<details class="ro-sal"><summary>+ Organizar una salida en grupo</summary><div class="ro-ed-f"><label>Nombre<input id="ro-sal-n" maxlength="80" placeholder="Salida del jueves"></label><label>Recorrido<select id="ro-sal-r"><optgroup label="Puertos">${op(MU.todas().filter(p => p.tipo === "p"), p => `<option value="${p.id}">${esc(p.n)}</option>`)}</optgroup><optgroup label="Junto al mar">${op(MU.todas().filter(p => p.tipo === "c"), p => `<option value="${p.id}">${esc(p.n)}</option>`)}</optgroup><optgroup label="Inventados">${op(RUTAS_C || [], R => `<option value="${R.id}">${esc(R.nombre)}</option>`)}</optgroup></select></label><label>Día y hora<input id="ro-sal-f" type="datetime-local"></label></div><div class="row"><button type="button" class="b1 sm" data-sal-crear>Crear salida</button></div><p class="ro-msg" id="ro-sal-msg"></p></details>` : ""}</div>`;
    }
    c.innerHTML = chips(GRUPOS_R, g, "grupo-r", "Qué recorridos") + h; if (GAR && g === "tuyas") pintarGar();
  }
  /* La vuelta del coche escoba: las 12 etapas */
  function pintarEtapas() {
    const c = $("ro-escoba"); if (!c || !MU) return; const E = MU.escoba(), n = MU.logradas(), sig = siguienteEtapa(), est = Object.values(E).reduce((a, r) => a + (r.e || 0), 0);
    c.innerHTML = `<div class="es-cab"><p>Un coche escoba sale 40 segundos detrás de ti y no para. Su ritmo sale de tu FTP, así que cuesta lo mismo a todo el mundo. Llega a meta antes de que te coja y se abre la siguiente etapa.</p><p class="es-tot"><b>${n}</b> de 12 etapas <span>·</span> <b>${est}</b> de 36 estrellas</p></div>
      <ol class="es-l">${LISTA.filter(x => x.etapa).map(x => { const P = x.P, r = E[x.etapa], ab = MU.abierta(x.etapa); return `<li><button type="button" class="es-et${ab ? "" : " cerrada"}${x.etapa === sig ? " sig" : ""}" data-sel="${LISTA.indexOf(x)}" aria-pressed="${!!(S.sel && S.sel.key === x.key)}"><span class="es-n">${x.etapa}</span><span class="es-t"><b>${esc(P.n)}</b><small>${esc(P.zona)} · ${MU.n1(P.km)} km · ${MU.n0(P.sube)} m</small></span><span class="es-g">${MU.mini(P, 120, 30)}</span><span class="es-r">${r && r.e ? MU.signos(r.e) : !ab ? `<span class="es-c">Cerrada</span>` : x.gratis && PRO !== true ? `<span class="es-c on">Gratis</span>` : x.etapa === sig ? `<span class="es-c on">Te toca</span>` : MU.signos(0)}</span></button></li>`; }).join("")}</ol>` + FUENTE;
  }
  /* Tus salidas de Garmin: se piden al pulsar, y el recorrido, al elegir una */
  async function verGarmin() {
    const c = $("ro-gar"); if (!c) return; c.innerHTML = `<p class="mute">Buscando tus salidas…</p>`;
    try { if (!window.Cuenta || !Cuenta.activo || !(await Cuenta.usuario())) { c.innerHTML = `<p class="ro-nota"><a href="mi-cuenta?volver=rodillo">Entra en tu cuenta</a> para ver tus salidas de Garmin.</p>`; return; }
      GAR = await MU.salidasGarmin(); if (!GAR || !GAR.L.length) { GAR = null; c.innerHTML = `<p class="ro-nota">No encuentro salidas de bici de los últimos meses. Si usas Garmin, <a href="entrenos#reloj">conecta tu reloj</a>; si no, abre un archivo .GPX.</p>`; return; } pintarGar();
    } catch (e) { GAR = null; c.innerHTML = `<p class="ro-nota">No he podido leer tus salidas. Inténtalo de nuevo o abre un archivo .GPX.</p>`; }
  }
  function pintarGar() { const c = $("ro-gar"); if (c && GAR) c.innerHTML = `<p class="k">Tus últimas salidas</p><div class="ro-g">${GAR.L.map((s, i) => `<button type="button" class="ro-it ro-gs" data-gar="${i}"><span class="ro-it-t"><b>${esc(s.n || "Salida en bici")}</b><small>${MU.fechaCorta(s.f)}</small></span><span class="ro-libre">${MU.n1(s.km)} km${s.sube ? " · " + MU.n0(s.sube) + " m" : ""}</span></button>`).join("")}</div>`; }
  function meterSalida(P) { const m = itemsMundo().tuyas; LISTA = [...LISTA.filter(x => x.origen !== "tuya"), ...m]; const i = LISTA.findIndex(x => x.P && x.P.id === P.id); VER.g = "tuyas"; delete HECHAS[P.id]; pintarPuertos(); if (i >= 0) elegir(i); }
  async function usarGarmin(i) {
    const s = GAR && GAR.L[i], m = $("ro-gpx-msg"); if (!s) return; m.textContent = "Preparando el recorrido…";
    try { const P = await MU.deGarmin(s, GAR.u); m.textContent = ""; meterSalida(P); } catch (e) { m.textContent = e === "larga" ? "Es demasiado larga: el máximo son 120 km." : "Esa salida no trae las alturas. Prueba con otra o abre su archivo .GPX."; }
  }
  async function abrirGpx(f) {
    const m = $("ro-gpx-msg"); m.textContent = "Leyendo la ruta…";
    try { if (f.size > 25e6) throw "larga"; const r = MU.deGpx(await f.text(), f.name); meterSalida(r.P); const m2 = $("ro-gpx-msg"); if (m2) m2.textContent = r.llano ? "Ese archivo no trae alturas, así que la ruta saldrá llana." : ""; }
    catch (e) { console.warn("gpx", e); m.textContent = e === "corta" ? "La ruta tiene que medir al menos 1 km." : e === "larga" ? "Es demasiado larga: el máximo son 120 km." : "No he podido leer esa ruta. Abre un archivo .GPX."; }
  }
  /* Pestañas. Al abrir una, se elige lo último que tenías en ella */
  function abrirTab(t, elige) {
    if (!["entrenos", "puertos", "escoba"].includes(t) || (t !== "entrenos" && !MU)) t = "entrenos"; VER.tab = t; guardarVer();
    document.querySelectorAll("[data-tab]").forEach(b => { const on = b.dataset.tab === t; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; const p = $(b.getAttribute("aria-controls")); if (p) p.hidden = !on; });
    if (!elige) return; const x = t === "escoba" ? LISTA.find(x => x.etapa === siguienteEtapa()) : LISTA.find(x => (x.tab || "entrenos") === t && x.key === VER.sel[t]) || (t === "puertos" ? LISTA.find(x => x.tab === t) : PORDEF); if (x) elegir(LISTA.indexOf(x), true);
  }
  let PORDEF = null;
  /* ---------- Tus recorridos: los creas tú con tramos de distancia y pendiente ---------- */
  const LS_MISRUTAS = "endurace-rodillo-misrutas";
  const misRutas = () => (store.get(LS_MISRUTAS, []) || []).filter(r => r && Array.isArray(r.t) && r.t.length);
  /* Cada ruta lleva la fecha de su último cambio, y de las borradas queda solo el nombre interno: así se juntan bien las de varios aparatos */
  function guardarMisRutas(L) {
    const antes = store.get(LS_MISRUTAS, []) || [], mod = Date.now(), sin = r => JSON.stringify({ ...r, mod: 0 });
    const vivas = L.slice(0, 12).map(r => { const v = antes.find(x => x.id === r.id); return v && sin(v) === sin(r) ? v : { ...r, mod }; });
    const todo = [...vivas, ...antes.filter(r => !vivas.some(x => x.id === r.id)).map(r => r.t ? { id: r.id, mod } : r).slice(0, 12)];
    store.set(LS_MISRUTAS, todo); enCuenta({ rodilloRutas: todo });
  }
  const TEMAS_N = [["costa", "Costa"], ["campo", "Campo"], ["alpes", "Montaña"], ["desierto", "Desierto"], ["noche", "Noche"]];
  let EDITOR = null;
  function editorRuta(r) {
    EDITOR = r ? JSON.parse(JSON.stringify(r)) : { id: "u" + Date.now().toString(36), nombre: "", tema: "campo", t: [[3000, 0], [2000, 5], [2000, -4], [3000, 0]] };
    pintarEditor();
  }
  function pintarEditor() {
    const caja = $("ro-editor"); if (!caja) return; if (!EDITOR) { caja.hidden = true; caja.innerHTML = ""; return; }
    const E = EDITOR, total = E.t.reduce((a, x) => a + x[0], 0); let prev = "";
    try { prev = MT.perfilSvg(MT.construir({ ...E, id: E.id + "v" }), 400, 70); } catch (e) {}
    caja.hidden = false;
    caja.innerHTML = `<p class="k">Tu recorrido</p><div class="ro-ed-f"><label>Nombre<input id="ro-ed-n" maxlength="40" value="${esc(E.nombre)}" placeholder="Mi recorrido"></label>
      <label>Paisaje<select id="ro-ed-t">${TEMAS_N.map(([k, n]) => `<option value="${k}"${E.tema === k ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <div class="ro-elev ro-elev-big">${prev}</div><p class="ro-sum"><b>${kmTxt(total)} km</b> · ${E.t.length} tramos</p>
      <ol class="ro-ed-l">${E.t.map(([m, g], i) => `<li><label>km<input data-ed-m="${i}" value="${String(m / 1000).replace(".", ",")}" inputmode="decimal"></label><label>% pendiente<input data-ed-g="${i}" value="${String(g).replace(".", ",")}" inputmode="decimal"></label><button type="button" class="ro-olvidar" data-ed-q="${i}">Quitar</button></li>`).join("")}</ol>
      <div class="row"><button type="button" class="b2 sm" data-ed-mas>+ Añadir tramo</button><button type="button" class="b1 sm" data-ed-ok>Guardar recorrido</button><button type="button" class="b2 sm" data-ed-no>Cancelar</button>${misRutas().some(r => r.id === E.id) ? `<button type="button" class="ro-olvidar" data-ed-borrar>Borrar</button>` : ""}</div><p class="ro-msg" id="ro-ed-msg"></p>`;
  }
  function editorCambio(el) {
    if (!EDITOR) return; const num = v => +String(v).replace(",", ".");
    if (el.id === "ro-ed-n") EDITOR.nombre = el.value.slice(0, 40);
    else if (el.id === "ro-ed-t") { EDITOR.tema = el.value; pintarEditor(); }
    else if (el.dataset.edM != null) { const v = num(el.value); if (v > 0 && v <= 30) { EDITOR.t[+el.dataset.edM][0] = Math.round(v * 1000); pintarEditor(); } }
    else if (el.dataset.edG != null) { const v = num(el.value); if (isFinite(v) && v >= -15 && v <= 20) { EDITOR.t[+el.dataset.edG][1] = Math.round(v * 10) / 10; pintarEditor(); } }
  }

  /* ---------- Salidas en grupo (tabla rodillo_salidas) ---------- */
  let SALIDAS = [];
  async function cargarSalidas() {
    try { if (!window.Cuenta || !Cuenta.activo || !(await Cuenta.usuario())) return []; const sb = await Cuenta.sb();
      const { data, error } = await sb.from("rodillo_salidas").select("id,nombre,ruta,empieza").gte("empieza", new Date(Date.now() - 30 * 60000).toISOString()).lte("empieza", new Date(Date.now() + 8 * 864e5).toISOString()).order("empieza").limit(20);
      return error ? [] : data || []; } catch (e) { return []; }
  }
  async function crearSalida() {
    const msg = $("ro-sal-msg"), n = ($("ro-sal-n").value || "").trim(), r = $("ro-sal-r").value, f = $("ro-sal-f").value;
    if (n.length < 3 || !f) { msg.textContent = "Pon un nombre y la fecha y hora."; return; }
    const cuando = new Date(f); if (!(cuando > new Date())) { msg.textContent = "La salida tiene que ser en el futuro."; return; }
    try { const sb = await Cuenta.sb(); const { error } = await sb.from("rodillo_salidas").insert({ nombre: n.slice(0, 80), ruta: r, empieza: cuando.toISOString() }); if (error) throw error; msg.textContent = "Salida creada ✓"; cargarLista(); }
    catch (e) { msg.textContent = "No he podido crearla. Las salidas en grupo son de LAB PRO."; }
  }
  /* Entrenos para el rodillo (sesiones.js): eliges tipo y duración */
  const SES = window.RodilloSesiones, LS_SES = "endurace-rodillo-ses";
  const durH = m => m < 60 ? m + " min" : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`;
  const elegido = () => store.get(LS_SES, null) || { id: "ss", min: 60 };
  /* Los 12 tipos para la duración elegida */
  function sesionItems() {
    const c = elegido();
    return SES.TIPOS.map(t => { const s = SES.crear(t.id, c.min); return { key: `s:${t.id}:${c.min}`, tipo: t.id, nombre: s.nombre, sub: t.nombre + " · " + t.d, pasos: planos(s.ed), origen: "sesion", para: s.para }; });
  }
  let SES_TODAS = false;   /* cinco a la vista (más el elegido); el resto, con un toque */
  function panelSesiones() {
    const c = elegido(), n = SES.TIPOS.length, k0 = SES.TIPOS.findIndex(t => t.id === c.id);
    return `<div class="ro-ses"><div class="ro-chips ro-dur" role="group" aria-label="Duración">${SES.DURACIONES.map(m => `<button type="button" class="ro-chip" data-ses-m="${m}" aria-pressed="${m === c.min}">${durH(m)}</button>`).join("")}</div>
      <div class="ro-g">${I_SES >= 0 ? LISTA.slice(I_SES, I_SES + n).map((x, k) => SES_TODAS || k < 5 || k === k0 ? fila(x, I_SES + k) : "").join("") : ""}</div>${SES_TODAS || n <= 5 ? "" : `<button type="button" class="b2 sm ro-todas" data-ses-todas>Ver los ${n} entrenos</button>`}</div>`;
  }
  document.addEventListener("click", e => { if (!(e.target.closest && e.target.closest("[data-ses-todas]"))) return; SES_TODAS = true; document.querySelector(".ro-ses").outerHTML = panelSesiones(); });
  function cambiarSesion(campo, v) {
    const c = elegido(); c[campo] = v; store.set(LS_SES, c);
    if (I_SES < 0) return;
    const nuevos = sesionItems(), estaba = S.sel && S.sel.origen === "sesion";
    LISTA.splice(I_SES, nuevos.length, ...nuevos);
    const caja = document.querySelector(".ro-ses"); if (caja) caja.outerHTML = panelSesiones();
    if (estaba) elegir(I_SES + Math.max(0, SES.TIPOS.findIndex(t => t.id === c.id)), true);
  }

  /* ---------- Otros entrenos preparados: Intervals.icu y archivos (.zwo, .erg, .mrc) ---------- */
  const corto = f => new Date(f + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  const cuando = f => f === iso(new Date()) ? "Hoy" : corto(f);
  /* workout_doc de Intervals.icu → pasos (potencia en % FTP, vatios o zona; pulso en % umbral o zona) */
  function deIntervals(doc) {
    const out = [];
    const uno = p => {
      if (Array.isArray(p.steps) && p.steps.length) { for (let r = 0; r < Math.max(1, +p.reps || 1); r++) p.steps.forEach(uno); return; }
      const q = { n: p.warmup ? "Calentamiento" : p.cooldown ? "Calma" : "Serie", s: +p.duration || 0, m: p.duration ? 0 : +p.distance || 0, open: false, lo: 60, hi: 60, rampa: false, hrz: 0, cad: null, nota: p.text || "" };
      const v = (o, k) => +(o[k] ?? o.value ?? 0);
      if (p.power) {
        const a = v(p.power, "start"), b = v(p.power, "end"), u = p.power.units;
        if (u === "w") { q.lo = a / FTP * 100; q.hi = b / FTP * 100; } else if (u === "power_zone") { [q.lo, q.hi] = ZW[Math.round(a)] || ZW[2]; } else { q.lo = a; q.hi = b; }
        q.rampa = !!p.ramp && q.lo !== q.hi;
      } else if (p.hr) {
        const a = v(p.hr, "start"), b = v(p.hr, "end");
        if (p.hr.units === "hr_zone") { [q.lo, q.hi] = ZH[Math.round(a)] || ZH[2]; q.hrz = Math.round(a) || 2; } else { q.lo = deHr(a)[0]; q.hi = deHr(b)[1]; q.hrz = 1; q.hrPct = [Math.round(a), Math.round(b)]; }
      } else if (p.freeride) { q.libre = true; }
      if (p.cadence) q.cad = [v(p.cadence, "start"), v(p.cadence, "end")];
      if (q.s || q.m) out.push(q);
    };
    (doc && doc.steps || []).forEach(uno);
    return out;
  }
  async function deIntervalsCal() {
    const k = claveIV(); if (!k) return [];
    try {
      const d = new Date(), a = new Date(d), b = new Date(d); a.setDate(d.getDate() - 3); b.setDate(d.getDate() + 21);
      const r = await fetch(`https://intervals.icu/api/v1/athlete/0/events?oldest=${iso(a)}&newest=${iso(b)}&category=WORKOUT`, { headers: { Authorization: "Basic " + btoa("API_KEY:" + k) } });
      if (!r.ok) return [];
      return (await r.json()).filter(e => /Ride/i.test(e.type || "") && e.workout_doc).map(e => ({ key: "iv:" + e.id, nombre: e.name || "Entreno de Intervals", sub: cuando(String(e.start_date_local).slice(0, 10)) + " · Intervals.icu", pasos: deIntervals(e.workout_doc), origen: "intervals", fecha: String(e.start_date_local).slice(0, 10) })).filter(x => x.pasos.length);
    } catch (e) { return []; }
  }
  /* .zwo (Zwift, TrainingPeaks): potencias en tanto por uno del FTP */
  function deZwo(txt) {
    const doc = new DOMParser().parseFromString(txt, "application/xml"), w = doc.querySelector("workout"); if (!w) throw "zwo";
    const out = [], n = x => +x || 0, at = (el, k) => el.getAttribute(k), cad = el => at(el, "Cadence") ? [n(at(el, "Cadence")), n(at(el, "Cadence"))] : null;
    const paso = (nom, s, a, b, el, extra) => { if (s > 0) out.push(Object.assign({ n: nom, s, m: 0, open: false, lo: Math.round(a * 100), hi: Math.round(b * 100), rampa: Math.round(a * 100) !== Math.round(b * 100), hrz: 0, cad: cad(el), nota: "" }, extra || {})); };
    for (const el of w.children) {
      const t = el.tagName, s = n(at(el, "Duration"));
      if (t === "Warmup" || t === "Cooldown" || t === "Ramp") paso(t === "Warmup" ? "Calentamiento" : t === "Cooldown" ? "Calma" : "Serie", s, n(at(el, "PowerLow")), n(at(el, "PowerHigh")), el);
      else if (t === "SteadyState") paso("Serie", s, n(at(el, "Power") || at(el, "PowerLow")), n(at(el, "Power") || at(el, "PowerHigh")), el);
      else if (t === "IntervalsT") { for (let r = 0; r < Math.max(1, n(at(el, "Repeat"))); r++) { const on = n(at(el, "OnPower") || at(el, "PowerOnHigh")), off = n(at(el, "OffPower") || at(el, "PowerOffLow")); paso("Serie", n(at(el, "OnDuration")), on, on, el); paso("Recuperación", n(at(el, "OffDuration")), off, off, el); } }
      else if (t === "FreeRide" || t === "MaxEffort") paso("Libre", s, .6, .6, el, { libre: true });
    }
    return { nombre: (doc.querySelector("name") || {}).textContent || "", pasos: out };
  }
  /* .erg (vatios) y .mrc (% FTP): puntos minuto-valor; dos puntos seguidos distintos forman una rampa */
  function deErg(txt) {
    const vatios = /MINUTES\s+WATTS/i.test(txt), datos = (txt.split(/\[COURSE DATA\]/i)[1] || "").split(/\[END COURSE DATA\]/i)[0];
    const P = datos.trim().split(/\r?\n/).map(l => l.trim().split(/\s+/).map(Number)).filter(x => x.length >= 2 && x.every(Number.isFinite));
    if (P.length < 2) throw "erg";
    const pct = v => vatios ? v / FTP * 100 : v, out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const s = Math.round((P[i + 1][0] - P[i][0]) * 60); if (s <= 0) continue;
      const a = Math.round(pct(P[i][1])), b = Math.round(pct(P[i + 1][1]));
      out.push({ n: "Serie", s, m: 0, open: false, lo: a, hi: b, rampa: a !== b, hrz: 0, cad: null, nota: "" });
    }
    const nom = (txt.match(/(?:FILE NAME|DESCRIPTION)\s*=\s*(.+)/i) || [])[1];
    return { nombre: nom ? nom.trim() : "", pasos: out };
  }
  const LS_ARCH = "endurace-rodillo-archivos";
  async function abrirArchivo(file) {
    const msg = $("ro-msg");
    try {
      if (file.size > 2e6) throw "grande";
      const txt = await file.text(), ext = file.name.split(".").pop().toLowerCase();
      const r = ext === "zwo" ? deZwo(txt) : deErg(txt);
      if (!r.pasos.length) throw "vacio";
      const x = { key: "f:" + file.name + ":" + file.size, nombre: (r.nombre || file.name.replace(/\.[^.]+$/, "")).slice(0, 80), sub: "Archivo " + ext.toUpperCase(), pasos: r.pasos, origen: "archivo" };
      store.set(LS_ARCH, [x, ...store.get(LS_ARCH, []).filter(y => y.key !== x.key)].slice(0, 6));
      store.set("endurace-rodillo-sel", x.key); msg.textContent = "";
      await cargarLista();
    } catch (e) { console.warn("archivo", e); msg.textContent = "No he podido leer ese archivo. Abre un entreno .zwo, .erg o .mrc."; }
  }

  async function cargarLista() {
    const caja = $("ro-lista"), hoy = iso(new Date()), hace3 = iso(new Date(Date.now() - 3 * 864e5));
    const rap = RAPIDAS.map(r => ({ key: "r:" + r.id, nombre: r.nombre, sub: r.d, pasos: planos(r.ed), origen: "rapida", test: !!r.test }));
    const libre = { key: "libre", nombre: "Rodar libre", sub: "Sin pasos: tú eliges la pendiente", pasos: [], origen: "libre" };
    const ed = store.get("endurace-editor-borrador", null);
    const delEditor = ed && ed.dep === "Ride" && planos(ed).length ? [{ key: "editor", nombre: ed.nombre || "El entreno de tu editor", sub: "El que estás creando en Entrenos", pasos: planos(ed), origen: "editor" }] : [];
    /* tu plan de semana (Entrenos → Planes): los días de bici */
    const plan = (store.get("endurace-rodillo-plan", []) || []).filter(x => x && x.fecha >= hace3 && planos(x).length)
      .map((x, i) => ({ key: "p:" + x.fecha + ":" + i, nombre: x.nombre || "Bici de tu plan", sub: cuando(x.fecha) + " · tu plan de semana", pasos: planos(x), origen: "plan", fecha: x.fecha }));
    const archivos = store.get(LS_ARCH, []) || [];
    let cal = [], bib = [], iv = [];
    const u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario().catch(() => null) : null;
    await Promise.all([
      (async () => { try {
        if (!window.Garmin || !u) return;
        const d = new Date(), a = new Date(d), b = new Date(d); a.setDate(d.getDate() - 14); b.setDate(d.getDate() + 28);
        const r = await Garmin.calendario(iso(a), iso(b));
        cal = (r.entrenos || []).filter(x => /CYCL|BIK|RIDE/i.test(x.deporte || "") && x.editor && planos(x.editor).length)
          .sort((x, y) => (x.fecha === hoy ? -1 : 0) - (y.fecha === hoy ? -1 : 0) || x.fecha.localeCompare(y.fecha))
          .map(x => ({ key: "c:" + x.id, nombre: x.nombre || "Entreno de bici", sub: cuando(x.fecha) + (x.autor ? " · de tu entrenador" : ""), pasos: planos(x.editor), origen: "calendario", fecha: x.fecha, notas: x.notas || "" }));
      } catch (e) { console.warn("calendario", e); } })(),
      (async () => { try {   /* tu biblioteca de entrenos (si eres entrenador) */
        if (!u) return;
        const { data, error } = await (await Cuenta.sb()).from("biblioteca").select("id,carpeta,nombre,datos").eq("user_id", u.id).eq("deporte", "CYCLING").order("carpeta").order("nombre");
        if (error) return;
        bib = (data || []).filter(x => planos(x.datos).length).map(x => ({ key: "b:" + x.id, nombre: x.nombre || "Entreno", sub: "Biblioteca · " + (x.carpeta || "General"), pasos: planos(x.datos), origen: "biblioteca" }));
      } catch (e) {} })(),
      (async () => { iv = await deIntervalsCal(); })(),
    ]);
    RUTAS_C = RUTAS_C || (MT ? MT.RUTAS.map(r => MT.construir(r)) : []);
    const inv = { tab: "puertos", g: "inventados" }, mias = misRutas().map(r => { try { const R = MT.construir(r); return { key: "u:" + r.id, nombre: r.nombre || "Mi recorrido", sub: `Tuyo · ${kmTxt(R.total)} km · ${R.sube} m`, pasos: [], ruta: R, origen: "mia", mia: r, ...inv }; } catch (e) { return null; } }).filter(Boolean);
    SALIDAS = await cargarSalidas();
    const salidas = SALIDAS.map(x => { const R = rutaPorId(x.ruta); if (!R) return null; const f = new Date(x.empieza); return { key: "g:" + x.id, nombre: x.nombre, sub: `${f.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" })} · ${f.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} · ${R.nombre}`, pasos: [], ruta: R, origen: "salida", salida: x, tab: "puertos", g: "grupo" }; }).filter(Boolean);
    const rutas = RUTAS_C.map(R => ({ key: "m:" + R.id, nombre: R.nombre, sub: `${R.d} · ${kmTxt(R.total)} km · ${R.sube} m`, pasos: [], ruta: R, origen: "ruta", ...inv })), W = itemsMundo();
    const ses = SES ? sesionItems() : [], tests = rap.filter(x => x.test);
    const PA = SES ? planActivo() : null, ini7 = lunesDe(hoy);
    const planR = PA ? diasPlan(PA).filter(x => x.fecha >= ini7 && x.fecha <= masD(ini7, 6)).map(itemPlan).filter(Boolean) : [];
    LISTA = [...planR, ...cal, ...plan, ...iv, ...delEditor, ...bib, ...ses, ...archivos, ...tests, libre, ...W.puertos, ...W.costa, ...W.tuyas, ...salidas, ...rutas, ...mias, ...W.etapas];
    I_SES = ses.length ? LISTA.indexOf(ses[0]) : -1;
    const grupo = (t, L, extra = "") => L.length || extra ? `<p class="k">${t}</p><div class="ro-g">${L.map(x => fila(x, LISTA.indexOf(x))).join("")}${extra}</div>` : "";
    const abrir = `<label class="ro-it ro-file"><span class="ro-it-t"><b>+ Abrir un archivo de entreno</b><small>.zwo, .erg o .mrc, de TrainingPeaks, Zwift y otras apps</small></span><input type="file" id="ro-archivo" accept=".zwo,.erg,.mrc" hidden></label>`;
    caja.innerHTML = grupo("Tu plan del rodillo esta semana", planR) + grupo("De tu calendario", cal) + grupo("De tu plan de semana", plan) + grupo("De Intervals.icu", iv) + grupo("De tu editor", delEditor) + grupo("De tu biblioteca", bib) + (ses.length ? `<p class="k">Entrenos para el rodillo</p>${panelSesiones()}` : "") +
      grupo("Tus archivos", archivos, abrir) + grupo("Tests", tests) + grupo("Sin entreno", [libre]) +
      (cal.length || plan.length || iv.length ? "" : `<p class="ro-nota">Los entrenos de bici que tengas en tu calendario o en tu plan de semana saldrán aquí. <a href="entrenos#crear">Crea uno en Entrenos</a>.</p>`);
    pintarPuertos(); pintarEtapas();
    /* qué queda elegido: lo que pide el enlace (?e= o ?ver=), el entreno de hoy o lo último que tenías */
    const q = new URLSearchParams(location.search), prev = store.get("endurace-rodillo-sel", ""), deHoy = [...planR, ...cal, ...plan, ...iv].find(x => x.fecha === hoy && !(PA && PA.hechos && PA.hechos[x.fecha] && x.origen === "planr")), en = k => LISTA.find(x => x.key === k);
    PORDEF = [en(prev)].find(x => x && x.origen === "archivo") || deHoy || [en(VER.sel.entrenos), en(prev)].find(x => x && !x.tab) || LISTA[I_SES >= 0 ? I_SES + Math.max(0, SES.TIPOS.findIndex(t => t.id === elegido().id)) : LISTA.indexOf(libre)];
    const pedido = PRIMERA && q.get("e") && en(q.get("e")), x = pedido || (PRIMERA ? null : en(prev)); const ver = PRIMERA && !pedido && q.get("ver"); PRIMERA = false;
    if (x) { if (x.g) { VER.g = x.g; pintarPuertos(); } abrirTab(x.tab || "entrenos"); elegir(LISTA.indexOf(x), true); } else abrirTab(ver || (deHoy ? "entrenos" : VER.tab), true);
  }
  let PRIMERA = true;
  function elegir(i, sinScroll) {
    S.sel = LISTA[i]; if (!S.sel) return; store.set("endurace-rodillo-sel", S.sel.key);
    const tab = S.sel.tab || "entrenos"; VER.sel[tab] = S.sel.key; if (tab !== VER.tab) abrirTab(tab); else guardarVer();
    if (S.sel.origen === "sesion") { const c = elegido(); c.id = S.sel.tipo; store.set(LS_SES, c); }
    document.querySelectorAll("[data-sel]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sel === String(i))));
    const L = S.sel.pasos, box = $("ro-prev");
    box.hidden = false;
    box.innerHTML = `${fotoHtml(S.sel, "ro-gf")}<p class="k">Vas a hacer</p><h2>${esc(S.sel.nombre)}</h2>
      ${S.sel.etapa ? MU.previaEtapa(S.sel.etapa, S.sel.ruta, FTP, PESO) : S.sel.P ? MU.previaPuerto(S.sel.P, S.sel.ruta, FTP, PESO) : S.sel.ruta ? `<div class="ro-elev ro-elev-big">${MT.perfilSvg(S.sel.ruta, 400, 90)}</div><p class="ro-sum"><b>${kmTxt(S.sel.ruta.total)} km</b> · ${S.sel.ruta.sube} m de desnivel · máximo ${String(S.sel.ruta.max).replace(".", ",")} %</p><p class="ro-sum">El rodillo pone la pendiente de cada tramo. Si se te hace duro, baja la dificultad durante la ruta.</p>` : L.length ? `<div class="bars ro-big">${barras(L)}</div><p class="ro-sum"><b>${hm(durTotal(L))}</b> · ${L.length} pasos · con tu FTP de ${FTP} W</p>
      <ol class="ro-pasos">${L.slice(0, 40).map(q => `<li><i style="background:${colorDe(pctMedio(q))}"></i><b>${durTxt(q)}</b><span>${esc(q.n)} · ${objTxt(q)}${q.cad ? ` · ${q.cad[0]}${q.cad[1] !== q.cad[0] ? "–" + q.cad[1] : ""} rpm` : ""}</span></li>`).join("")}${L.length > 40 ? `<li class="mute">y ${L.length - 40} pasos más</li>` : ""}</ol>` : `<p class="ro-sum">Rueda a tu aire. Cambias la pendiente con los botones o con las flechas del teclado.</p>`}
      ${S.sel.para ? `<p class="ro-nota">${esc(S.sel.para)}</p>` : ""}
      ${S.sel.ruta && !S.sel.etapa ? `<label class="ro-chk ro-carrera"><input type="checkbox" id="ro-carrera"${store.get("endurace-rodillo-carrera", false) || S.sel.salida ? " checked" : ""}${S.sel.salida ? " disabled" : ""}> <span><b>Modo carrera</b>: salida conjunta con el grupo y las liebres, y clasificación al llegar</span></label><div id="ro-clasi"></div>` : ""}${S.sel.mia ? `<button type="button" class="b2 sm" data-ed-editar>Editar este recorrido</button>` : ""}${S.sel.origen === "tuya" ? `<button type="button" class="ro-olvidar" data-olvida-ruta="${esc(S.sel.P.id)}">Quitar de tus salidas</button>` : ""}
      ${S.sel.notas ? `<p class="ro-nota"><b>De tu entrenador</b> ${esc(S.sel.notas)}</p>` : ""}`;
    traerFantasma(S.sel); if (PRO) pintarEmpezar(); else pintarDisp();   /* sin PRO, lo que se puede conectar depende de lo elegido */
    if (S.sel.ruta && !S.sel.etapa && (S.sel.ruta.tramos || []).length) clasificacion(S.sel.ruta).then(C => { const c = $("ro-clasi"); if (!c || !C || !C.some(x => x.filas.length)) return;
      c.innerHTML = `<p class="k">Clasificación de los tramos</p>` + C.filter(x => x.filas.length).map(x => `<div class="ro-cl"><b>${esc(x.t.n)}</b><ol>${x.filas.map(f => `<li><span>${esc(f.alias)}</span><em>${ft(f.segundos)}</em></li>`).join("")}</ol></div>`).join(""); });
    if (!sinScroll && matchMedia("(max-width:900px)").matches) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- Pantalla 2: rodando ---------- */
  let lock = null;
  async function empezar() {
    if (!S.sel || !hayAparato() || (!pase() && !DEV.sim) || (S.sel.etapa && !MU.abierta(S.sel.etapa))) return;
    Object.assign(S, { corriendo: true, pausa: false, autoPausa: false, fin: false, enLibre: false, t: 0, i: 0, tPaso: 0, dPaso: 0, dist: 0, v: 0, muestras: [], inicio: Date.now(), ajuste: 100, pendiente: 0, quieto: 0, demo: DEV.sim,
      sumP: 0, s30: 0, sum4: 0, n4: 0, sumCad: 0, nCad: 0, cadObjS: 0, cadOkS: 0, tCadFuera: 0, vueltas: [], vIni: { k: 0, d: 0 }, pmRatio: lim(+store.get(LS_PMR, 1) || 1, .8, 1.25), conRodillo: !!DEV.rodillo });
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (e) {}
    const conPasos = S.sel.pasos.length > 0;
    S.modo = conPasos && (DEV.cp || DEV.sim) ? "erg" : "libre";
    if (!conPasos) S.enLibre = true;
    S.dificultad = 100; S.rutaHecha = false; ESC = S.sel.ruta || (MT ? MT.circuito() : null);
    const ch = $("ro-carrera"); S.carrera = !!(S.sel.ruta && !S.sel.etapa && (S.sel.salida || (ch && ch.checked))); if (ch && !S.sel.salida) store.set("endurace-rodillo-carrera", ch.checked);
    S.salida = S.sel.salida || null; S.cuenta = S.sel.etapa ? 9 : S.carrera ? 4 : 0; S.esperaSalida = S.salida ? Math.max(0, Math.round((new Date(S.salida.empieza) - Date.now()) / 1000)) : 0;
    { const salto = location.hostname === "localhost" ? +new URLSearchParams(location.search).get("salto") : 0; if (salto > 0) S.dist = salto;
      const RP = S.sel.ruta && S.sel.ruta.P; S.kmI = RP ? Math.max(0, RP.kms.findIndex(k => k.b * 1000 > S.dist)) : 0; S.kmT = 0; S.kmsH = []; S.kmParcial = salto > 0;
      const C = S.sel.etapa ? MU.coche(S.sel.etapa, FTP, PESO) : null; S.esc = C ? { n: S.sel.etapa, C, t0: S.dist ? MU.pasaPor(C, S.dist) : 0, m: MU.VENTAJA, d: S.dist, cogido: null, fin: false, e: 0, nivel: 0 } : null; }   /* solo para pruebas: empezar en el metro que digas */
    VIS.pos = null; activar3d(); S.zonas = [0, 0, 0, 0, 0, 0]; S.traza = [0];
    if (S.esc) cerrarCanal(); else abrirCanal(S.salida ? "rodillo-salida-" + S.salida.id : "rodillo-" + (S.sel.ruta ? S.sel.ruta.id : "circuito-" + (ESC ? ESC.tema : ""))); S.tramo = null; S.tramosHechos = []; S.tRueda = 0; S.fant = S.sel.ruta ? store.get(LS_FANT(S.sel.ruta.id), null) : null; S.fantAntes = S.fant; if (S.esc) S.fant = null; crearGrupo();
    prepararVoz();
    S.objetivo = conPasos ? objetivoDe(paso(), 0) : 0;
    $("ro-prep").hidden = true; $("ro-ride").hidden = false; $("ro-fin").hidden = true;
    $("rv-pausa").textContent = "Pausa"; $("ro-ride").classList.remove("pausado");
    document.documentElement.classList.add("ro-rodando");
    try { if (matchMedia("(max-width:900px)").matches && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
    try { lock = await navigator.wakeLock.request("screen"); } catch (e) {}
    pintarRide(); pintarDisp(); enviarAlRodillo(true);
    if (conPasos && S.modo === "libre") aviso(DEV.rodillo ? "Tu rodillo no deja controlar la resistencia: sigue los vatios a tu ritmo" : "Sin rodillo inteligente: sigue los vatios a tu ritmo");
    else { const q = paso(); aviso(S.sel.ruta ? S.sel.nombre + " · " + kmTxt(S.sel.ruta.total) + " km" : q ? q.n + " · " + objTxt(q) : "A rodar"); if (q && !S.sel.ruta) decirPaso(q); else decir(S.esc ? `${S.sel.nombre}. El coche escoba sale 40 segundos detrás de ti.` : S.sel.nombre + ". A rodar.", true, S.esc ? ["e:" + S.sel.etapa, "r:" + S.sel.ruta.nombre, "f:esc40"] : ["r:" + S.sel.nombre, "f:arodar"]); }
    pintarVoz(); pintarSuave();
  }
  function pausar() {
    if (!S.corriendo) return;
    S.pausa = !S.pausa; S.autoPausa = false;
    $("rv-pausa").textContent = S.pausa ? "Seguir" : "Pausa";
    $("ro-ride").classList.toggle("pausado", S.pausa);
    enviarAlRodillo(true); aviso(S.pausa ? "En pausa" : "Seguimos");
  }
  function terminar() {
    if (!S.corriendo) return;
    if (S.t < 60 && !confirm("Llevas menos de un minuto. ¿Terminar de todos modos?")) return;
    S.corriendo = false; S.fin = true;
    enviarAlRodillo(true);
    if (DEV.pot && S.pmRatio && S.pmRatio !== 1) store.set(LS_PMR, Math.round(S.pmRatio * 1000) / 1000);
    if (S.vueltas.length) cerrarVuelta();   /* la última vuelta, hasta el final */
    try { lock && lock.release(); } catch (e) {} lock = null;
    try { document.fullscreenElement && document.exitFullscreen(); } catch (e) {}
    document.documentElement.classList.remove("ro-rodando");
    guardarLocal(); guardarFantasma(); cerrarCanal(); { const c = $("rv-cuenta"); if (c) c.hidden = true; }
    resumen();
  }
  /* Salir de la pantalla de rodar: con más de un minuto, al resumen (para guardarlo); si no, vuelta al principio */
  function salir() {
    if (!S.corriendo) return;
    if (S.t >= 60) { if (confirm("¿Terminar el entreno? Se guardará en tu cuenta.")) terminar(); return; }
    if (!confirm("¿Salir? Aún no llevas ni un minuto: no se guardará nada.")) return;
    S.corriendo = false; enviarAlRodillo(true);
    try { lock && lock.release(); } catch (e) {} lock = null;
    try { document.fullscreenElement && document.exitFullscreen(); } catch (e) {}
    document.documentElement.classList.remove("ro-rodando");
    $("ro-ride").hidden = true; $("ro-prep").hidden = false;
  }
  function ayuda() { const c = $("rv-teclas"); if (c) c.hidden = !c.hidden; }
  function cambiarModo() {
    if (S.sel.ruta) { aviso("En los recorridos el rodillo pone la pendiente"); return; }
    if (!S.sel.pasos.length || S.enLibre) { aviso("Ahora no hay pasos: estás en modo libre"); return; }
    if (S.modo === "libre" && !DEV.cp && !DEV.sim) { aviso("Tu rodillo no deja controlar la resistencia"); return; }
    S.modo = S.modo === "erg" ? "libre" : "erg"; enviarAlRodillo(true); pintarRide();
    aviso(S.modo === "erg" ? "Modo ERG · el rodillo pone los vatios" : "Modo libre · tú pones el ritmo");
  }
  const ergActivo = () => S.modo === "erg" && !S.enLibre && S.sel.pasos.length > 0 && !(paso() && paso().libre);
  function ajustar(d) {
    if (S.sel.ruta) { S.dificultad = lim(S.dificultad + d * 10, 0, 150); aviso(`Dificultad ${S.dificultad} %`); enviarAlRodillo(true); pintarRide(); return; }
    if (ergActivo()) { S.ajuste = lim(S.ajuste + d * 5, 50, 150); S.objetivo = objetivoDe(paso(), S.tPaso); aviso(`Intensidad ${S.ajuste} %`); }
    else { S.pendiente = lim(Math.round((S.pendiente + d * .5) * 10) / 10, -5, 15); aviso(`Pendiente ${S.pendiente.toLocaleString("es-ES")} %`); }
    enviarAlRodillo(true); pintarRide();
  }
  function pintarRide() {
    $("rv-nombre").textContent = S.sel.nombre;
    const erg = ergActivo();
    $("rv-modo").textContent = erg ? "ERG" : "Libre";
    $("rv-modo").setAttribute("aria-pressed", String(erg));
    const ruta = !!S.sel.ruta;
    $("rv-modo").hidden = ruta; $("rv-paso-k").textContent = S.sel.etapa ? "Hasta la meta" : ruta ? "Recorrido" : "Este paso";
    $("rv-aj-k").textContent = ruta ? "Dificultad" : erg ? "Intensidad" : "Pendiente";
    $("rv-aj").textContent = ruta ? S.dificultad + " %" : erg ? S.ajuste + " %" : S.pendiente.toLocaleString("es-ES") + " %";
    dibujarPerfil();
  }
  const LS_SUAVE = "endurace-rodillo-suave", SUAVES = [3, 10, 1];
  const suaveN = () => SUAVES.includes(store.get(LS_SUAVE, 3)) ? store.get(LS_SUAVE, 3) : 3;
  /* Media de los últimos segundos, sin arrastrar lo que ya no vale: si paras, 0 al momento; y con 3 s, un cambio grande (más de 30 W y del 25 %) empieza la media de nuevo */
  const p3 = () => {
    const L = S.p3, n = suaveN(); let s = L[L.length - 1] || 0, c = 1; if (!s) return 0;
    for (let k = L.length - 2; k >= 0 && c < n; k--, c++) { const m = s / c; if (!L[k] || (n < 10 && Math.abs(L[k] - m) > Math.max(30, m * .25))) break; s += L[k]; }
    return Math.round(s / c);
  };
  function pintarSuave() { const n = suaveN(), dt = $("rv-p-box") && $("rv-p-box").querySelector("dt"); if (dt) dt.textContent = "Potencia · " + (n === 1 ? "al instante" : n + " s"); }
  /* tiempo en cada zona de potencia durante la sesión */
  const ZBORDES = [.55, .75, .9, 1.05, 1.2], COLZ = ["#4f6274", "#5e86a3", "#a08a6a", "#d9783c", "#ff5b1f", "#ff3b0a"];
  function pintarZonas() {
    const caja = $("rv-zonas"); if (!caja || !S.zonas) return; const tot = S.zonas.reduce((a, b) => a + b, 0); if (!tot) { caja.innerHTML = ""; return; }
    caja.innerHTML = S.zonas.map((n, k) => n ? `<i style="flex:${n};background:${COLZ[k]}" title="Z${k + 1}: ${ft(n)}"></i>` : "").join("");
  }
  /* Cadencia: el número, el objetivo del paso (o tu media) y una barra con el rango (de 40 a 130 rpm) */
  function pintarCad(qc) {
    const cad = Math.round(S.vivo.cad || 0), caja = $("rv-cad-box"), cg = $("rv-cg"), pos = v => (lim(v, 40, 130) - 40) / 90 * 100;
    $("rv-cad").textContent = cad || "–";
    const media = S.nCad ? Math.round(S.sumCad / S.nCad) : 0;
    $("rv-cad-obj").innerHTML = qc ? `objetivo <b>${qc[0]}${qc[1] !== qc[0] ? "–" + qc[1] : ""}</b>` : media ? `media <b>${media}</b>` : "";
    caja.dataset.estado = S.tCadBaja >= 3 ? "bajo" : qc && cad ? (cad < qc[0] - 3 ? "c-bajo" : cad > qc[1] + 3 ? "c-alto" : "c-ok") : "";
    cg.hidden = !qc;
    if (qc) { const b = $("rv-cg-b"); b.style.left = pos(qc[0]) + "%"; b.style.width = Math.max(2, pos(qc[1]) - pos(qc[0])) + "%"; $("rv-cg-m").style.left = pos(cad || 40) + "%"; }
  }
  function pintarVivo() {
    if ($("ro-ride").hidden) return;
    const q = paso(), libre = S.enLibre || !S.sel.pasos.length;
    $("rv-p").textContent = p3(); if (S.t % 5 === 0) pintarZonas();
    $("rv-hr").textContent = S.vivo.hr || "–";
    pintarCad(!libre && q && q.cad ? q.cad : null); pintarX();
    $("rv-v").textContent = (S.v * 3.6).toFixed(1).replace(".", ",");
    $("rv-d").textContent = (S.dist / 1000).toFixed(2).replace(".", ",");
    $("rv-t").textContent = ft(S.t);
    const tot = S.sel.pasos.length ? durTotal(S.sel.pasos) : 0;
    $("rv-queda").textContent = tot && !libre ? "quedan " + ft(Math.max(0, tot - tiempoHecho())) : "";
    const obj = $("rv-obj");
    if (!libre && q) {
      const w = S.objetivo || objetivoDe(q, S.tPaso), dif = p3() - w;
      obj.innerHTML = q.hrz ? `objetivo <b>${objTxt(q)}</b>` : `objetivo <b>${w} W</b>`;
      $("rv-p-box").dataset.estado = q.hrz || !S.vivo.p ? "" : Math.abs(dif) <= w * .05 ? "ok" : dif > 0 ? "alto" : "bajo";
      const queda = q.s ? q.s - S.tPaso : q.m ? q.m - S.dPaso : null;
      $("rv-paso-t").textContent = q.open ? ft(S.tPaso) : q.s ? ft(queda) : (Math.max(0, queda) / 1000).toFixed(2).replace(".", ",") + " km";
      $("rv-paso-n").textContent = `${q.n} · ${objTxt(q)}${q.cad ? ` · ${q.cad[0]}–${q.cad[1]} rpm` : ""}`;
      $("rv-paso-nota").textContent = q.nota || "";
      const sig = S.sel.pasos[S.i + 1];
      $("rv-sig").innerHTML = sig ? `Después: <b>${durTxt(sig)}</b> ${esc(sig.n.toLowerCase())} · ${objTxt(sig)}` : "Último paso";
      $("rv-paso-bar").style.width = (q.s ? lim(S.tPaso / q.s, 0, 1) : q.m ? lim(S.dPaso / q.m, 0, 1) : 0) * 100 + "%";
      $("rv-skip").hidden = false;
    } else if (S.sel.ruta) {
      const R = S.sel.ruta, g = S.rutaHecha ? 0 : MT.pendienteEn(R, S.dist), sc = S.rutaHecha ? null : MT.subidaCerca(R, S.dist), pc = v => (Math.abs(v) < .05 ? 0 : v).toFixed(1).replace(".", ",").replace("-", "−");
      obj.innerHTML = `pendiente <b>${pc(g)} %</b>`;
      $("rv-p-box").dataset.estado = "";
      $("rv-paso-t").textContent = S.rutaHecha ? "¡Hecho!" : kmTxt(Math.max(0, R.total - S.dist)) + " km";
      $("rv-paso-n").textContent = S.rutaHecha ? `Completado en ${ft(S.tRuta)}` : `pendiente ${pc(g)} %`;
      $("rv-paso-nota").textContent = "";
      $("rv-sig").innerHTML = R.real && !S.rutaHecha ? (() => { const K = R.P.kms, i = Math.min(S.kmI, K.length - 1), sg = K[i + 1], mejor = R.puerto && (store.get(LS_TRAMOS, {}) || {})[R.id + ":0"]; return `Km <b>${i + 1}</b> de ${K.length}, ${alPct(K[i].g)}${sg ? ` · después, ${alPct(sg.g)}` : " · el último"}${mejor && !S.esc ? ` · tu mejor ${ft(mejor)}` : ""}`; })() : S.tramo ? (() => { const t = R.tramos[S.tramo.i], mejor = (store.get(LS_TRAMOS, {}) || {})[R.id + ":" + S.tramo.i]; return `<b>${esc(t.n)}</b> · ${ft(S.t - S.tramo.t0)} · quedan ${kmTxt(Math.max(0, t.fin - S.dist))} km${mejor ? ` · tu mejor ${ft(mejor)}` : ""}`; })() : S.rutaHecha ? "Sigue rodando o pulsa Terminar" : !sc ? "No quedan más subidas" : sc.enSubida ? `Subiendo: quedan <b>${kmTxt(sc.queda)} km</b> al ${pc(sc.media)} %` : sc.falta < 50 ? `Empieza una subida: <b>${kmTxt(sc.largo)} km</b> al ${pc(sc.media)} %` : `Subida en ${Math.round(sc.falta / 50) * 50} m: <b>${kmTxt(sc.largo)} km</b> al ${pc(sc.media)} %`;
      $("rv-paso-bar").style.width = lim(S.dist / R.total, 0, 1) * 100 + "%";
      $("rv-skip").hidden = true; $("rv-queda").textContent = "";
    } else {
      obj.innerHTML = `pendiente <b>${S.pendiente.toLocaleString("es-ES")} %</b>`;
      $("rv-p-box").dataset.estado = "";
      $("rv-paso-t").textContent = ft(S.t); $("rv-paso-n").textContent = S.sel.pasos.length ? "Entreno completado · rodando libre" : "Rodando libre";
      $("rv-paso-nota").textContent = ""; $("rv-sig").textContent = ""; $("rv-paso-bar").style.width = "0"; $("rv-skip").hidden = true;
    }
    $("rv-estado").textContent = S.pausa ? "En pausa" : S.autoPausa ? "Pausa automática" : "";
    pintarGrupo(); pintarEscoba();
    if (S.t % 2 === 0) dibujarPerfil();
  }
  /* Tiempo del plan ya recorrido (los pasos hechos + lo que llevas del actual) */
  const tiempoHecho = () => S.sel.pasos.slice(0, S.i).reduce((a, q) => a + segsDe(q), 0) + Math.min(S.tPaso, segsDe(paso() || { s: 0 }));

  /* ---------- Perfil del entreno con tu potencia encima ---------- */
  function lienzo(c) {
    const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [x, r.width, r.height];
  }
  function dibujarPerfil() {
    const c = $("rv-perfil"); if (!c || !c.offsetParent || !S.sel) return;
    const [x, W, H] = lienzo(c); x.clearRect(0, 0, W, H);
    if (S.sel.ruta) { perfilRuta(x, W, H, S.sel.ruta); return; }
    const L = S.sel.pasos, plan = L.length ? durTotal(L) : 0, tot = Math.max(plan, S.t, 600);
    let pmax = 0; for (let k = Math.max(0, S.muestras.length - 3600); k < S.muestras.length; k++) pmax = Math.max(pmax, S.muestras[k].p);
    const top = Math.max(FTP * 1.6, pmax) * 1.05, Y = w => H - 4 - (w / top) * (H - 12), X = t => t / tot * W;
    /* marcas de tiempo y línea del FTP */
    x.font = "600 10px Inter,sans-serif"; const tk = tot > 5400 ? 1800 : tot > 2400 ? 600 : 300;
    for (let t = tk; t < tot; t += tk) { const xx = Math.round(X(t)) + .5; x.strokeStyle = "rgba(255,255,255,.06)"; x.beginPath(); x.moveTo(xx, 0); x.lineTo(xx, H); x.stroke(); x.fillStyle = "rgba(243,241,236,.35)"; x.textAlign = "center"; x.fillText(Math.round(t / 60) + "'", xx, H - 3); }
    x.strokeStyle = "rgba(255,255,255,.16)"; x.setLineDash([3, 5]); x.beginPath(); x.moveTo(0, Y(FTP)); x.lineTo(W, Y(FTP)); x.stroke(); x.setLineDash([]);
    x.fillStyle = "rgba(255,255,255,.45)"; x.textAlign = "left"; x.fillText("FTP " + FTP + " W", 6, Y(FTP) - 4);
    let t0 = 0;
    L.forEach((q, i) => {
      const d = segsDe(q), k = FTP / 100 * S.ajuste / 100, a = q.rampa ? q.lo * k : pctMedio(q) * k, b = q.rampa ? q.hi * k : a;
      const col = colorDe(pctMedio(q)), gg = x.createLinearGradient(0, Math.min(Y(a), Y(b)), 0, H); gg.addColorStop(0, col); gg.addColorStop(1, tonoR(col, -.45));
      x.globalAlpha = i < S.i ? .3 : i === S.i ? 1 : .78; x.fillStyle = gg;
      x.beginPath(); x.moveTo(X(t0) + .5, H); x.lineTo(X(t0) + .5, Y(a)); x.lineTo(X(t0 + d) - .5, Y(b)); x.lineTo(X(t0 + d) - .5, H); x.closePath(); x.fill();
      if (i === S.i) { x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1; x.beginPath(); x.moveTo(X(t0) + .5, Y(a)); x.lineTo(X(t0 + d) - .5, Y(b)); x.stroke(); }
      t0 += d;
    });
    x.globalAlpha = 1;
    /* tu potencia (media de 5 s) */
    const M = S.muestras; if (M.length > 1) {
      x.save(); x.shadowColor = "rgba(255,255,255,.55)"; x.shadowBlur = 6; x.strokeStyle = "#f3f1ec"; x.lineWidth = 1.7; x.beginPath();
      const salto = Math.max(1, Math.floor(M.length / W));
      for (let k = 0; k < M.length; k += salto) { const s = M.slice(Math.max(0, k - 4), k + 1), w = s.reduce((a, m) => a + m.p, 0) / s.length; k ? x.lineTo(X(k), Y(w)) : x.moveTo(X(k), Y(w)); }
      x.stroke(); x.restore();
    }
    /* dónde vas, con el tiempo */
    const pos = L.length && !S.enLibre ? tiempoHecho() : S.t, px = X(pos);
    x.fillStyle = "rgba(9,9,10,.35)"; x.fillRect(0, 0, px, H);
    x.fillStyle = "#ff5b1f"; x.fillRect(px - 1, 0, 2, H);
    const et = ft(S.t); x.font = "700 10px Inter,sans-serif"; const ew = x.measureText(et).width + 10, ex = Math.min(W - ew - 2, Math.max(2, px - ew / 2));
    x.beginPath(); x.roundRect ? x.roundRect(ex, 2, ew, 15, 7) : x.rect(ex, 2, ew, 15); x.fill(); x.fillStyle = "#0b0b0b"; x.textAlign = "center"; x.fillText(et, ex + ew / 2, 13);
  }

  const tonoR = (hex, k) => { const n = parseInt(String(hex).slice(1), 16); if (isNaN(n)) return hex; const f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  /* ---------- Escena: el motor dibuja el recorrido (motor.js) ---------- */
  let ESC = null, ultimo = 0;
  const VIS = { pos: null, v: 0, fase: 0 };
  /* Gráficos 3D (rodillo3d/motor3d.js, WebGL). Si no hay 3D o lo apagas, se dibuja en 2D */
  const LS_GFX = "endurace-rodillo-graficos", LS_CAM = "endurace-rodillo-camara", CAMARAS = [["detras", "Detrás"], ["cerca", "Cerca"], ["lateral", "Lateral"], ["frente", "De frente"], ["ojos", "Tus ojos"], ["alta", "Desde arriba"], ["cine", "Cine"]];
  const camaraYo = () => store.get(LS_CAM, "detras");
  function pintarCam() { const b = $("rv-cam"); if (b) { b.textContent = "Cámara: " + (CAMARAS.find(c => c[0] === camaraYo()) || CAMARAS[0])[1]; b.hidden = !USA3D; } }
  function cambiarCam() { const i = CAMARAS.findIndex(c => c[0] === camaraYo()); store.set(LS_CAM, CAMARAS[(i + 1) % CAMARAS.length][0]); pintarCam(); aviso((CAMARAS.find(c => c[0] === camaraYo()) || CAMARAS[0])[1]); }
  let M3 = null, USA3D = false;
  function cargar3d() { if (M3 || store.get(LS_GFX, "3d") !== "3d") return; import("/rodillo3d/motor3d.js?v=9").then(m => { try { M3 = m.crear($("rv-3d")); } catch (e) { M3 = null; } if (S.corriendo && M3) activar3d(); }).catch(() => { M3 = null; }); }
  function activar3d() {
    USA3D = false;
    if (M3 && ESC && store.get(LS_GFX, "3d") === "3d") { try { M3.mundo(ESC); USA3D = true; } catch (e) { console.warn("3d", e); USA3D = false; } }
    const c3 = $("rv-3d"); if (c3) { c3.hidden = !USA3D; $("rv-carga").hidden = !USA3D; }
    const b = $("rv-gfx"); if (b) { b.textContent = USA3D ? "3D" : "2D"; b.setAttribute("aria-pressed", String(USA3D)); }
    pintarCam();
  }
  function escena(ts) {
    requestAnimationFrame(escena);
    const c = $("rv-road"); if (!c || !c.offsetParent || !ESC || !MT) { ultimo = ts; return; }
    const dt = Math.min(.1, (ts - ultimo) / 1000 || 0); ultimo = ts;
    const mov = S.corriendo && !S.pausa && !S.autoPausa, extra = mov ? Math.min(1, (Date.now() - (S.ticTs || 0)) / 1000) : 0;
    /* movimiento continuo: velocidad y posición en pantalla que siguen a las reales sin saltos */
    const V = VIS, objetivo = S.dist + (mov ? S.v * extra : 0);
    if (V.pos == null || Math.abs(objetivo - V.pos) > 40) { V.pos = objetivo; V.v = S.v; }
    V.v += ((mov ? S.v : 0) - V.v) * Math.min(1, dt * 2.5); V.pos += V.v * dt; V.pos += (objetivo - V.pos) * Math.min(1, dt * 1.2);
    const pos = V.pos, L = largoVuelta();
    const [x, W, H] = lienzo(c);
    const otros = GRUPO.map(b => {
      const obj = b.d + (mov ? b.v * extra : 0); if (b.vp == null || Math.abs(obj - b.vp) > 40) { b.vp = obj; b.vv = b.v; }
      b.vv += ((mov ? b.v : 0) - b.vv) * Math.min(1, dt * 2.5); b.vp += b.vv * dt; b.vp += (obj - b.vp) * Math.min(1, dt * 1.2);
      b.fv = (b.fv || b.fase) + (mov ? b.cad / 60 * Math.PI * 2 * dt : 0);
      let d = b.vp - pos; if (L) d = ((d % L) + L * 1.5) % L - L / 2;
      b.lv = b.lv == null ? b.lado : b.lv; b.lv += ((b.ladoObj == null ? b.lado : b.ladoObj) - b.lv) * Math.min(1, dt * 1.6);
      return { d, lado: b.lv, color: b.color, casco: b.casco, estilo: b.estilo, nombre: b.nombre, fase: b.fv };
    });
    for (const q of realesVivos()) { const dd = relativo(q.d + (mov ? q.v * Math.min(2, (Date.now() - q.visto) / 1000) : 0)) - (pos - S.dist); /* su sitio y sus piernas, sin saltos cuando llega un dato nuevo */ q.ds = q.ds == null || Math.abs(dd - q.ds) > 40 ? dd : q.ds + (dd - q.ds) * Math.min(1, dt * 2.5); q.fv = (q.fv || 0) + (q.cad || 85) / 60 * Math.PI * 2 * dt; otros.push({ d: q.ds, lado: q.lado, color: q.color || "#3fb27f", nombre: q.alias + " ●", real: true, fase: q.fv, estilo: { diseno: "franja", acento: "#f3f1ec" } }); }
    const otrosMapa = [...GRUPO.map(b => ({ pos: b.d })), ...realesVivos().map(q => ({ pos: q.d, real: true }))];
    /* el coche escoba: en el retrovisor mientras va detrás y en la carretera si te pasa */
    let furgo = null, retro = null; if (S.esc) {
      const E = S.esc, dC = MU.dondeVa(E.C, S.t + E.t0 + extra), lejos = dC - pos; otrosMapa.push({ pos: Math.min(dC, ESC.total), escoba: true });
      if (lejos > -9 && !(S.rutaHecha && !E.cogido)) furgo = { d: lejos, lado: camaraYo() === "lateral" ? -2.75 : 1.55, v: mov ? 8 : 0 };
      const ce = $("rv-esp"); if (ce && ce.offsetParent) { const atras = E.cogido || lejos > 2 || S.t + E.t0 < 1 ? null : -lejos; if (USA3D && M3) retro = { lienzo: ce, dist: atras }; else { const [ex, eW, eH] = lienzo(ce); MU.espejo(ex, eW, eH, atras, E.m, performance.now() / 1000, ESC.tema); } }
    }
    VIS.fase += mov ? (S.vivo.cad || 0) / 60 * Math.PI * 2 * dt : 0;
    const fp = S.sel && S.sel.ruta ? fantasmaEn(S.t + extra) : null;
    if (fp != null) { otros.push({ d: fp - pos, lado: .9, color: "#9cc3df", nombre: "Tu última vez", fase: performance.now() / 1000 * 9, alfa: .45, fantasma: true, estilo: { diseno: "liso", bici: "#9cc3df", casco: "#cfe3f1", culote: "#5e86a3", piel: "#cfe3f1", calcetin: "#cfe3f1", zapatilla: "#cfe3f1" } }); otrosMapa.push({ pos: fp, fantasma: true }); }
    if (USA3D && M3) {
      let etq = null; try { etq = M3.dibujar({ pos: Math.max(0, pos), otros, escoba: furgo, espejo: retro, ladoYo: LADO_YO, fase: VIS.fase, v: V.v, dt, camara: camaraYo(), yo: { ...ciclistaYo(), esfuerzo: lim(S.vivo.p / Math.max(FTP, 1), .4, 1.6) } }); } catch (err) { console.warn("3d", err); USA3D = false; activar3d(); }
      $("rv-carga").hidden = !!etq || !USA3D; MT.superponer(x, W, H, ESC, { pos: Math.max(0, pos), otrosMapa }, etq || []);
      return;
    }
    MT.dibujar(x, W, H, ESC, { pos: Math.max(0, pos), cad: S.vivo.cad, mov, dt, v: S.v, otros: furgo ? [...otros, { d: furgo.d, lado: furgo.lado, escoba: true }] : otros, otrosMapa, ladoYo: LADO_YO, yo: { ...ciclistaYo(), esfuerzo: lim(S.vivo.p / Math.max(FTP, 1), .4, 1.6) } });
  }
  /* Perfil del recorrido, coloreado por pendiente, con dónde vas */
  function perfilRuta(x, W, H, R) {
    const fin = Math.round(R.total / MT.SEG), n = Math.max(2, Math.min(fin, Math.round(W))), ys = [];
    for (let k = 0; k <= n; k++) ys.push(R.y[Math.round(k / n * fin)]);
    const mn = Math.min(...ys), mx = Math.max(...ys, mn + 40), arr = H > 60 ? 20 : 12, Y = v => H - 8 - (v - mn) / (mx - mn) * (H - 8 - arr), hecho = lim(S.dist / R.total, 0, 1), X = d => d / R.total * W;
    const gEn = k => R.real ? R.P.kms[Math.min(R.P.kms.length - 1, Math.floor(k / n * R.total / 1000))].g : R.g[Math.round(k / n * fin)];
    const silueta = () => { x.beginPath(); x.moveTo(0, H); for (let k = 0; k <= n; k++) x.lineTo(k / n * W, Y(ys[k])); x.lineTo(W, H); x.closePath(); };
    x.save(); silueta(); x.clip();
    for (let k = 0; k < n;) { const c = MT.colorPend(gEn(k)); let q = k + 1; while (q < n && MT.colorPend(gEn(q)) === c) q++; x.fillStyle = c; x.fillRect(k / n * W, 0, (q - k) / n * W + .6, H); k = q; }
    const so = x.createLinearGradient(0, arr, 0, H); so.addColorStop(0, "rgba(10,10,12,0)"); so.addColorStop(1, "rgba(10,10,12,.62)"); x.fillStyle = so; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(10,10,12,.6)"; x.fillRect(0, 0, hecho * W, H);
    if (R.real) { x.fillStyle = "rgba(10,10,12,.35)"; for (let d = 1000; d < R.total; d += 1000) x.fillRect(X(d) - .5, 0, 1, H); }
    x.restore();
    x.strokeStyle = "rgba(243,241,236,.85)"; x.lineWidth = 1.6; x.lineJoin = "round"; x.beginPath(); for (let k = 0; k <= n; k++) k ? x.lineTo(k / n * W, Y(ys[k])) : x.moveTo(0, Y(ys[0])); x.stroke();
    /* la pendiente de cada kilómetro si cabe; si no, los kilómetros */
    x.textAlign = "center"; const anchoKm = X(1000);
    if (R.real && anchoKm > 44) { x.font = "700 11px Inter,sans-serif"; R.P.kms.forEach((q, i) => { const a = X(i * 1000), b = Math.min(W, X((i + 1) * 1000)); if (b - a < 34) return; x.fillStyle = b < hecho * W ? "rgba(243,241,236,.45)" : "#fff"; x.fillText(numeroG(q.g), (a + b) / 2, H - 5); }); }
    else { x.font = "600 10px Inter,sans-serif"; x.fillStyle = "rgba(243,241,236,.75)"; const kmT = R.total > 60000 ? 20000 : R.total > 15000 ? 5000 : 2000; for (let d = kmT; d < R.total - kmT * .3; d += kmT) x.fillText(d / 1000 + " km", X(d), H - 4); }
    (R.tramos || []).filter(t => !t.todo).forEach(t => { x.fillStyle = t.tipo === "sprint" ? "#3fb27f" : "#f3f1ec"; x.beginPath(); x.roundRect ? x.roundRect(X(t.ini), 2, Math.max(4, X(t.fin - t.ini)), 3, 1.5) : x.rect(X(t.ini), 2, Math.max(4, X(t.fin - t.ini)), 3); x.fill(); });
    x.font = "600 10px Inter,sans-serif"; x.fillStyle = "rgba(243,241,236,.6)"; const des = "↑ " + Math.round(mx - mn) + " m"; if (Y(ys[Math.round(Math.min(n, 60 / W * n))]) > 26) { x.textAlign = "left"; x.fillText(des, 8, 17); } else if (Y(ys[n]) > 26) { x.textAlign = "right"; x.fillText(des, W - 8, 17); }
    const punto = (d, c, r) => { const q = lim(d, 0, R.total); x.fillStyle = c; x.strokeStyle = "rgba(0,0,0,.75)"; x.lineWidth = 1.5; x.beginPath(); x.arc(X(q), Y(MT.alturaEn(R, q)), r, 0, 7); x.fill(); x.stroke(); };
    if (!largoVuelta()) { GRUPO.forEach(b => punto(b.d, "#f3f1ec", 2.6)); realesVivos().forEach(q => punto(q.d, "#ffb48f", 3.2)); }
    if (S.esc) { const e = X(lim(MU.dondeVa(S.esc.C, S.t + S.esc.t0), 0, R.total)); x.fillStyle = "#ffb400"; x.fillRect(e - 1, 0, 2, H); x.beginPath(); x.roundRect ? x.roundRect(e - 7, 2, 14, 10, 3) : x.rect(e - 7, 2, 14, 10); x.fill(); }
    x.fillStyle = "rgba(255,91,31,.9)"; x.fillRect(hecho * W - 1, 0, 2, H); punto(S.dist, "#ff5b1f", 5.5);
  }
  const numeroG = g => (Math.round(g * 10) / 10).toLocaleString(document.documentElement.lang === "en" ? "en-GB" : "es-ES") + " %";

  /* ---------- Pantalla 3: resumen ---------- */
  function stats(M, ftp) {
    const n = M.length || 1, med = k => { const v = M.filter(m => m[k] > 0); return v.length ? Math.round(v.reduce((a, m) => a + m[k], 0) / v.length) : 0; };
    const pw = Math.round(M.reduce((a, m) => a + m.p, 0) / n);
    let np = pw; if (M.length >= 30) { let s = 0, sum4 = 0, c = 0; for (let i = 0; i < M.length; i++) { s += M[i].p; if (i >= 30) s -= M[i - 30].p; if (i >= 29) { sum4 += (s / 30) ** 4; c++; } } np = Math.round((sum4 / c) ** .25); }
    const IF = ftp ? np / ftp : 0, tss = ftp ? M.length * np * IF / (ftp * 36) : 0;
    let mejor20 = 0; if (M.length >= 1200) { let s = 0; for (let i = 0; i < M.length; i++) { s += M[i].p; if (i >= 1200) s -= M[i - 1200].p; if (i >= 1199) mejor20 = Math.max(mejor20, s / 1200); } mejor20 = Math.round(mejor20); }
    let hrMax = 0, pMax = 0, sube = 0; M.forEach((m, i) => { hrMax = Math.max(hrMax, m.hr || 0); pMax = Math.max(pMax, m.p); if (i && m.alt != null && M[i - 1].alt != null && m.alt > M[i - 1].alt) sube += m.alt - M[i - 1].alt; });
    const conB = M.filter(m => m.b > 0), bal = conB.length >= 30 ? Math.round(conB.reduce((a, m) => a + m.b, 0) / conB.length * 2) / 2 : 0;
    return { s: M.length, pw, np, IF, tss, hr: med("hr"), cad: med("cad"), hrMax, pMax, kj: Math.round(M.reduce((a, m) => a + m.p, 0) / 1000), d: M.length ? M[M.length - 1].d : 0, mejor20, sube: Math.round(sube), bal };
  }
  let FIN = null;
  const planCal = () => S.sel && S.sel.key && S.sel.key.startsWith("c:") ? +S.sel.key.slice(2) : null;   /* el entreno de tu calendario que estás haciendo */
  function resumen(rec) {
    const R = rec || { nombre: S.sel.nombre, fecha: iso(new Date(S.inicio)), inicio: S.inicio, M: S.muestras, test: S.sel.test, ftp: FTP, demo: S.demo, plan: planCal(), pasos: S.sel.pasos, vueltas: (S.vueltas || []).slice(), etapa: S.esc, km: S.sel.ruta && S.sel.ruta.real ? S.kmsH.slice() : null, P: S.sel.ruta && S.sel.ruta.P, llego: S.rutaHecha };
    FIN = R; FIN.st = stats(R.M, R.ftp || FTP);
    const st = FIN.st;
    $("ro-prep").hidden = true; $("ro-ride").hidden = true; $("ro-fin").hidden = false;
    $("rf-nombre").textContent = R.nombre;
    $("rf-fecha").textContent = new Date(R.inicio).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
    const T = [["Tiempo", ft(st.s)], ["Potencia media", st.pw + " W"], ["Potencia normalizada", st.np + " W"], ["IF", st.IF.toFixed(2).replace(".", ",")], ["TSS", Math.round(st.tss)], ["Trabajo", st.kj + " kJ"],
      ["Pulso medio", st.hr ? st.hr + " ppm" : "–"], ["Cadencia media", st.cad ? st.cad + " rpm" : "–"], ["Distancia virtual", (st.d / 1000).toFixed(1).replace(".", ",") + " km"]];
    if (st.sube) T.push(["Desnivel", st.sube + " m"]);
    if (st.bal) T.push(["Izquierda · derecha", `${String(st.bal).replace(".", ",")} · ${String(100 - st.bal).replace(".", ",")} %`]);
    if (!rec && S.fantAntes && S.fantAntes.t && S.rutaHecha) { const dif = S.tRuta - S.fantAntes.t; T.push(["Frente a tu última vez", (dif <= 0 ? "−" : "+") + mmss(dif)]); }
    $("rf-st").innerHTML = T.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    const nuevo = R.test && st.mejor20 && !R.demo ? Math.round(st.mejor20 * .95) : 0;
    $("rf-test").hidden = !nuevo;
    if (nuevo) $("rf-test").innerHTML = `<p class="k">Tu test de FTP</p><p>Media de tus 20 minutos: <b>${st.mejor20} W</b>. Tu FTP estimado es <b>${nuevo} W</b>${R.ftp ? ` (antes ${R.ftp} W)` : ""}.</p><button type="button" class="b1" id="rf-ftp">Usar ${nuevo} W como mi FTP</button>`;
    $("rf-msg").textContent = "";
    $("rf-iv").hidden = !claveIV(); $("rf-strava").hidden = !FN_STRAVA || !!R.demo;
    $("rf-guardar").textContent = "Guardar en mi cuenta"; $("rf-nube").className = "rf-nube"; $("rf-nube").textContent = "";
    $("rf-guardar").hidden = $("rf-tcx").hidden = $("rf-tcx2").hidden = !!R.demo; if (R.demo) $("rf-iv").hidden = true;
    if (R.demo) $("rf-msg").innerHTML = PRO ? "Era una demo con datos simulados: no se guarda." : `Era una demo con datos simulados. Con <a href="pro#precios">LAB PRO</a> conectas tu rodillo y tu pulsómetro, y guardas tus entrenos.`;
    pintarExtra(rec ? null : sumarProgreso(st), rec ? [] : S.tramosHechos || [], st, R);
    requestAnimationFrame(() => { dibujarFin(R.M); dibujarCad(R.M); });
    window.scrollTo({ top: 0 });
    if (R.guardado) pintarGuardado(); else if (!R.demo && (rec || st.s >= 180 || R.llego)) guardarCuenta(); else if (!R.demo) $("rf-nube").textContent = "Ha durado menos de 3 minutos, así que no lo guardo solo.";
  }
  function pintarExtra(pg, tramos, st, R) {
    const caja = $("rf-extra"); if (!caja) return;
    const LG = k => LOGROS.find(l => l[0] === k);
    const top = $("rf-etapa"), tj = R.etapa ? tarjetaEtapa(R) : R.P && R.P.tipo === "p" && R.llego && !R.demo ? tarjetaPuerto(R) : ""; top.innerHTML = tj && tj + `<div class="dt-vid" id="rf-vid" hidden></div>`; top.hidden = !tj; if (tj) ponerDorsal(R);
    let h = "";
    if (pg) h += `<div class="rf-xp"><b>+${pg.xp}</b> puntos${pg.L > pg.L0 ? ` · <span class="rf-up">¡Subes al nivel ${pg.L}!</span>` : ` · nivel ${pg.L}`}</div>`
      + (pg.nuevos.length ? `<div class="rf-lg">${pg.nuevos.map(k => `<span><b>✓</b>${LG(k)[1]}<small>${LG(k)[2]}</small></span>`).join("")}</div>` : "");
    const cu = cumplimiento(R);
    if (cu) h += `<p class="k">Cumplimiento del plan</p><div class="rf-cu"><b>${cu.total} %</b><span>Hiciste el <b>${cu.tiempo} %</b> del tiempo y estuviste en tu rango de potencia el <b>${cu.rango} %</b> del tiempo.</span></div>
      <div class="rf-pasos">${cu.pasos.map(x => `<span class="${x.e}" title="${esc(x.n)}: ${x.real} W de ${x.obj} W"><small>${esc(x.n)} ${x.num}</small><b>${x.real} W</b><small>objetivo ${x.obj}</small></span>`).join("")}</div>`;
    const cd = cadenciaDe(R.M);
    if (cd) h += `<p class="k">Tu cadencia</p><dl class="st rf-cadst"><div><dt>Media</dt><dd>${cd.media} rpm</dd></div><div><dt>Máxima</dt><dd>${cd.max} rpm</dd></div>${cd.obj != null ? `<div><dt>En tu rango</dt><dd>${cd.obj} %</dd></div>` : ""}</dl>
      <div class="rf-cadz">${cd.rangos.map(x => `<div><span>${x.n}</span><i><b style="width:${x.pc}%"></b></i><small>${x.pc} % · ${hm(x.s)}</small></div>`).join("")}</div>
      <canvas id="rf-cadg" class="rf-cadg" aria-label="Tu cadencia durante el entreno"></canvas><p class="ro-nota"><i class="lg lg-c"></i>Tu cadencia, en rpm${cd.obj != null ? ` <i class="lg lg-r"></i>Rango de cada paso` : ""}</p>`;
    const VU = R.vueltas || [];
    if (VU.length > 1) h += `<p class="k">Tus vueltas</p><div class="rf-vu"><table><thead><tr><th>Vuelta</th><th>Tiempo</th><th>Potencia</th><th>Pulso</th><th>Cadencia</th><th>Distancia</th></tr></thead><tbody>${VU.map(v => `<tr><td>${v.n}</td><td>${ft(v.s)}</td><td><b>${v.p} W</b></td><td>${v.hr ? v.hr + " ppm" : "–"}</td><td>${v.cad ? v.cad + " rpm" : "–"}</td><td>${kmTxt(v.d)} km</td></tr>`).join("")}</tbody></table></div>`;
    if (pg && pg.mej) h += `<p class="k">Tus mejores potencias</p>${pg.mej.rec.length ? `<p class="rf-rec">¡Récord en ${pg.mej.rec.map(durN).join(", ")}!</p>` : ""}${curvaSvg(pg.mej.hoy, pg.mej.G)}
      <div class="rf-mej">${DURS.filter(d => pg.mej.hoy[d]).map(d => `<span class="${pg.mej.rec.includes(d) ? "rec" : ""}"><small>${durN(d)}</small><b>${pg.mej.hoy[d]} W</b><em>mejor ${pg.mej.G[d].w}</em></span>`).join("")}</div><p class="ro-nota"><i class="lg lg-p"></i>Hoy <i class="lg lg-o"></i>Tu mejor marca en el rodillo</p>`;
    if (R.inicio === S.inicio && S.carrera && S.rutaHecha) {
      const L = [{ n: "Tú", t: S.tRuta, yo: true }, ...GRUPO.filter(b => b.tFin).map(b => ({ n: b.nombre, t: b.tFin })), ...(S.fantAntes && S.fantAntes.t ? [{ n: "Tu última vez", t: S.fantAntes.t }] : [])].sort((a, b) => a.t - b.t), pos = L.findIndex(x => x.yo) + 1;
      h += `<p class="k">Clasificación de la carrera</p><p class="rf-rec">Has llegado ${pos}.º de ${L.length + GRUPO.filter(b => !b.tFin).length}</p><ol class="rf-tr">${L.slice(0, 10).map((x, i) => `<li${x.yo ? ' class="yo"' : ""}><span>${i + 1}. ${esc(x.n)}</span><b>${ft(x.t)}</b><small>${i ? "+" + ft(x.t - L[0].t) : ""}</small></li>`).join("")}</ol>`;
    }
    if (R.km && R.km.length > 1) h += kmAkm(R);
    if (tramos.length) h += `<p class="k">Tus tramos</p><ul class="rf-tr">${tramos.map(t => `<li><span>${esc(t.n)}</span><b>${ft(t.seg)}</b>${t.record ? `<em>Mejor marca</em>` : t.primero ? `<em class="pr0">Primera vez</em>` : `<small>tu mejor ${ft(t.mejor)}</small>`}</li>`).join("")}</ul>`;
    h += `<div id="rf-forma"></div>`;
    caja.innerHTML = h; caja.hidden = !h;
    if (!R.demo && st.tss > 0) formaTras(st.tss);
  }
  /* Carretera de verdad: cada kilómetro con su pendiente, tu tiempo y la diferencia con la última vez */
  function kmAkm(R) {
    const K = R.P.kms, F = S.fantAntes, de = R.km.length > 26 ? 5 : 1, L = [];
    for (let j = 0; j < R.km.length; j += de) { const g = R.km.slice(j, j + de), a = K[g[0].i], b = K[g[g.length - 1].i], seg = g.reduce((x, k) => x + k.seg, 0), tb = tiempoDe(F, b.b * 1000 - 8), ta = tiempoDe(F, a.a * 1000);
      L.push({ n: g.length > 1 ? `${g[0].i + 1}–${g[g.length - 1].i + 1}` : g[0].i + 1, g: (R.P.z(b.b) - R.P.z(a.a)) / (b.b - a.a) / 10, seg, p: Math.round(g.reduce((x, k) => x + k.p * k.seg, 0) / Math.max(1, seg)), dif: F && ta != null && tb != null ? seg - (tb - ta) : null }); }
    const hay = L.some(x => x.dif != null), rap = Math.min(...L.map(x => x.seg));
    return `<p class="k">Kilómetro a kilómetro</p><div class="rf-vu rf-km"><table><thead><tr><th>Km</th><th>Pendiente</th><th>Tiempo</th><th>Potencia</th>${hay ? "<th>Última vez</th>" : ""}</tr></thead><tbody>${L.map(x => `<tr><td>${x.n}</td><td><i style="background:${MT.colorPend(x.g)}"></i>${pct(x.g)} %</td><td><b>${ft(x.seg)}</b></td><td>${x.p} W</td>${hay ? `<td>${x.dif == null ? "–" : `<span class="${x.dif <= 0 ? "bien" : "mal"}">${x.dif <= 0 ? "−" : "+"}${mmss(x.dif)}</span>`}</td>` : ""}</tr>`).join("")}</tbody></table></div>`;
  }
  /* El resultado de la etapa, con el dorsal para compartir */
  function tarjetaEtapa(R) {
    const E = R.etapa, n = E.n, w = hastaMeta(R), pasa = E.e > 0, luce = pasa && !R.demo, M = MU.metas(E.C); let t, d;
    if (pasa) { t = "Etapa superada"; d = `Has tardado <b>${ft(S.tRuta)}</b> y le has sacado <b>${mmss(E.m)}</b> al coche escoba. ${E.e < 3 ? `Con ${mmss(M[E.e] - E.m)} más tendrías ${E.e === 1 ? "dos estrellas" : "las tres estrellas"}.` : "Mejor, imposible: las tres estrellas."}`; }
    else if (E.cogido) { t = "Te ha cogido el coche"; d = `Fue en el km ${kmTxt(E.cogido)}. ${w < E.C.w ? `Llevabas ${w} W de media y el coche, ${E.C.w} W.` : "Ibas a su ritmo: sal un poco más fuerte y guarda algo para las cuestas."} Inténtalo otro día, con las piernas frescas.`; }
    else { t = "Etapa sin terminar"; d = `Te quedaste a ${kmTxt(Math.max(0, E.C.P.km * 1000 - R.st.d))} km de la meta${E.m > 0 ? `, con ${mmss(E.m)} de ventaja` : ""}.`; }
    return `<div class="es-fin${pasa ? " gana" : ""}"><div><p class="k">Etapa ${n} de 12</p><h2>${t}</h2>${pasa ? MU.signos(E.e) : ""}<p>${d}</p>${R.demo ? `<p class="ro-nota">Era una demo: esta etapa no cuenta.</p>` : pasa && !PRO ? `<p class="ro-nota">Las otras 11 etapas y los 23 puertos de verdad van con <a href="pro#precios">LAB PRO</a>.</p>` : ""}
      <div class="row">${luce ? `<button type="button" class="b1" data-dorsal>Compartir el dorsal</button>${botonVid(R)}` : ""}${pasa && n < 12 && !R.demo ? `<button type="button" class="b2" data-esc-ir="${n + 1}">Siguiente etapa</button>` : `<button type="button" class="b2" data-esc-ir="${n}">Repetir la etapa</button>`}</div></div>${luce ? `<div class="es-dor" id="rf-dorsal"></div>` : ""}</div>`;
  }
  /* Un puerto de verdad subido entero: tu tiempo, tus vatios y la imagen para compartir */
  const hastaMeta = R => { const L = R.llego ? R.M.slice(0, Math.max(1, S.tRuta)) : R.M; return Math.round(L.reduce((a, m) => a + m.p, 0) / Math.max(1, L.length)); };
  function tarjetaPuerto(R) {
    const w = hastaMeta(R), t = (S.tramosHechos || [])[0], kg = (w / PESO).toFixed(1).replace(".", ",");
    return `<div class="es-fin gana"><div><p class="k">${esc(R.P.n)}</p><h2>Has llegado arriba</h2><p>Has tardado <b>${ft(S.tRuta)}</b> con <b>${w} W</b> de media, ${kg} W/kg. ${t && t.record ? "Es tu mejor marca." : t && t.mejor && !t.primero ? `Tu mejor marca es ${ft(t.mejor)}.` : ""}</p>
      <div class="row"><button type="button" class="b1" data-dorsal>Compartir</button>${botonVid(R)}<button type="button" class="b2" data-otro-puerto>Elegir otro puerto</button></div></div><div class="es-dor" id="rf-dorsal"></div></div>`;
  }
  const datosDorsal = R => R.etapa ? { n: R.etapa.n, m: R.etapa.m, t: S.tRuta, e: R.etapa.e } : { P: R.P, t: S.tRuta, w: hastaMeta(R) };
  async function ponerDorsal(R) { const c = $("rf-dorsal"); if (!c) return; try { await Promise.all(["800 60px Archivo", "900 60px Archivo", "700 30px Inter"].map(f => document.fonts.load(f))); } catch (e) {} const l = MU.dorsal(datosDorsal(R)); l.setAttribute("role", "img"); l.setAttribute("aria-label", R.etapa ? `Dorsal de la etapa ${R.etapa.n}` : R.P.n); c.innerHTML = ""; c.appendChild(l); }
  /* Vídeo de la subida, con la misma pieza que el del entreno (video-ruta.js) */
  const puertoDe = R => R.etapa ? R.etapa.C.P : R.P, botonVid = R => window.MediaRecorder && R.llego && (puertoDe(R) || {}).xy ? `<button type="button" class="b2" data-vid-puerto>Crear vídeo</button>` : "";
  async function videoPuerto(b) {
    const R = FIN, c = $("rf-vid"), t = b.textContent; if (!R || !c) return; b.disabled = true; b.textContent = "Preparando…";
    try {
      if (!window.VideoRuta) await new Promise((ok, mal) => { const s = document.createElement("script"); s.src = (document.documentElement.lang === "en" ? "/en/" : "/") + "video-ruta.js?v=5"; s.onload = ok; s.onerror = mal; document.head.append(s); });
      if (!VideoRuta.formato()) { $("rf-msg").textContent = "Este navegador no puede crear vídeos. Prueba con Chrome o Safari."; return; }
      const P = puertoDe(R), B = await VideoRuta.dePuerto({ P, M: R.M.slice(0, Math.max(2, S.tRuta)), t: S.tRuta, w: hastaMeta(R), color: MT.colorPend }, p => { b.textContent = p + " %"; }); $("rf-msg").textContent = VideoRuta.mostrar(c, B, (P.slug || "puerto") + "-endurace-lab"); c.scrollIntoView({ block: "center", behavior: "smooth" });
    } catch (e) { console.warn("vídeo", e); $("rf-msg").textContent = "No se ha podido crear el vídeo. Inténtalo otra vez."; } finally { b.disabled = false; b.textContent = t; }
  }
  function compartirDorsal() {
    if (!FIN || !(FIN.etapa || FIN.P)) return; const D = datosDorsal(FIN), P = FIN.etapa ? FIN.etapa.C.P : FIN.P, txt = FIN.etapa ? `Etapa ${D.n}, ${P.n}: le he sacado ${mmss(D.m)} al coche escoba.` : `${P.n}: ${ft(D.t)} en el rodillo.`;
    MU.dorsal(D).toBlob(async b => { if (!b) return; const f = new File([b], `${FIN.etapa ? "etapa-" + D.n : P.slug || "ruta"}-endurace-lab.jpg`, { type: "image/jpeg" });
      try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: txt }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/jpeg", .92);
  }
  /* Volver a la pantalla de preparar. Si el entreno no está guardado, se recuerda arriba */
  function volverAPreparar(clave) {
    $("ro-fin").hidden = true; $("ro-prep").hidden = false; FIN = null; if (clave) store.set("endurace-rodillo-sel", clave);
    ponerAlDia(); window.scrollTo({ top: 0 }); pintarNivel(); pintarPlanR(); return cargarLista();
  }
  /* Cumplimiento: cuánto tiempo hiciste del plan y cuánto estuviste en tu rango (±10 %), paso a paso */
  function cumplimiento(R) {
    const L = R.pasos || []; if (!L.length || !R.M || R.M.length < 60) return null;
    const conObj = R.M.filter(m => m.w > 0); if (conObj.length < 30) return null;
    const plan = durTotal(L), tiempo = Math.min(100, Math.round(conObj.length / plan * 100));
    const rango = Math.round(conObj.filter(m => Math.abs(m.p - m.w) <= Math.max(10, m.w * .1)).length / conObj.length * 100);
    const pasos = [];
    L.forEach((q, i) => { if (q.lo < 76 && L.length > 8) return; const M = conObj.filter(m => m.i === i); if (M.length < 10) return;
      const real = Math.round(M.reduce((a, m) => a + m.p, 0) / M.length), obj = Math.round(M.reduce((a, m) => a + m.w, 0) / M.length), dif = (real - obj) / obj;
      const num = pasos.filter(y => y.n === q.n).length + 1;
      pasos.push({ n: q.n, num, real, obj, e: Math.abs(dif) <= .05 ? "ok" : dif > 0 ? "alto" : "bajo" }); });
    return { tiempo, rango, total: Math.round((tiempo + rango) / 2), pasos: pasos.slice(0, 24) };
  }
  /* Cadencia del entreno: media, máxima, tiempo en cada rango y cuánto estuviste dentro del rango de cada paso */
  function cadenciaDe(M) {
    const L = (M || []).filter(m => m.cad > 0); if (L.length < 30) return null;
    const RG = [[0, 70, "< 70"], [70, 80, "70–80"], [80, 90, "80–90"], [90, 100, "90–100"], [100, 110, "100–110"], [110, 999, "> 110"]];
    const rangos = RG.map(([a, b, n]) => { const s = L.filter(m => m.cad >= a && m.cad < b).length; return { n, s, pc: Math.round(s / L.length * 100) }; }).filter(x => x.s);
    const conObj = L.filter(m => m.cl), obj = conObj.length >= 20 ? Math.round(conObj.filter(m => m.cad >= m.cl - 3 && m.cad <= m.ch + 3).length / conObj.length * 100) : null;
    let max = 0; for (let i = 2; i < M.length - 2; i++) { const v = (M[i - 2].cad + M[i - 1].cad + M[i].cad + M[i + 1].cad + M[i + 2].cad) / 5; if (v > max) max = v; }   /* máxima de 5 s, sin picos sueltos */
    return { media: Math.round(L.reduce((a, m) => a + m.cad, 0) / L.length), max: Math.round(max), rangos, obj };
  }
  function dibujarCad(M) {
    const c = $("rf-cadg"); if (!c || !M || M.length < 2) return;
    const [x, W, H] = lienzo(c); x.clearRect(0, 0, W, H);
    const n = M.length, L = 42, Rm = 12, T = 8, B = 22, w = W - L - Rm, h = H - T - B, lo = 40, hi = 130;
    const X = i => L + i / (n - 1) * w, Y = v => T + h - (lim(v, lo, hi) - lo) / (hi - lo) * h, salto = Math.max(1, Math.floor(n / w));
    x.font = "600 10px Inter,sans-serif"; x.lineWidth = 1;
    for (let v = 50; v <= 130; v += 20) { const y = Math.round(Y(v)) + .5; x.strokeStyle = "rgba(255,255,255,.07)"; x.beginPath(); x.moveTo(L, y); x.lineTo(L + w, y); x.stroke(); x.fillStyle = "rgba(243,241,236,.5)"; x.textAlign = "right"; x.fillText(v, L - 6, y + 3.5); }
    const tick = n > 5400 ? 1800 : n > 2400 ? 900 : n > 900 ? 300 : 60; x.textAlign = "center";
    for (let t = 0; t <= n; t += tick) x.fillText(ft(t), X(Math.min(t, n - 1)), H - 6);
    /* rango de cada paso */
    x.fillStyle = "rgba(127,217,160,.16)";
    for (let k = 0; k < n; k++) { const m = M[k]; if (!m.cl) continue; let j = k; while (j + 1 < n && M[j + 1].cl === m.cl && M[j + 1].ch === m.ch) j++; x.fillRect(X(k), Y(m.ch + 3), Math.max(1, X(j) - X(k)), Y(m.cl - 3) - Y(m.ch + 3)); k = j; }
    /* tu cadencia (media de 10 s, sin contar los ratos parado) */
    x.strokeStyle = "#9cc3df"; x.lineWidth = 1.5; x.beginPath(); let a = false;
    for (let k = 0; k < n; k += salto) { let s = 0, c2 = 0; for (let j = Math.max(0, k - 9); j <= k; j++) if (M[j].cad > 0) { s += M[j].cad; c2++; } if (!c2) { a = false; continue; } const y = Y(s / c2); a ? x.lineTo(X(k), y) : (x.moveTo(X(k), y), a = true); }
    x.stroke();
  }
  /* Carga y forma: cuánto cansa este entreno y cómo cambia tu forma (las mismas cuentas que tu informe) */
  async function formaTras(tss) {
    const box = $("rf-forma"); if (!box) return;
    const n0 = v => Math.round(v), explica = `<p class="ro-nota">La carga (TSS) mide cuánto te cansa una sesión: una hora a tope son 100.</p>`;
    box.innerHTML = `<p class="k">Carga y forma</p><p class="rf-carga"><b>${n0(tss)}</b> de carga (TSS)</p>` + explica;
    try {
      if (!window.Analisis) return;
      const A = await Analisis.cargar(200); if (!A || !A.S.length) return;
      const P = Analisis.pmc(A.S), hoy = P[P.length - 1]; if (!hoy) return;
      const ctl = hoy.ctl + tss / 42, atl = hoy.atl + tss / 7, tsb = ctl - atl;
      const fila = (n, a, b, d) => `<div><dt>${n}</dt><dd>${n0(a)} → <b>${n0(b)}</b></dd><small>${d}</small></div>`;
      const txt = tsb < -30 ? "Mañana, descanso o algo muy suave." : tsb < -10 ? "Estás cargando: cuida el sueño y la comida." : tsb <= 5 ? "Equilibrado: buen momento para tu próxima sesión clave." : "Fresco: listo para apretar o competir.";
      box.innerHTML = `<p class="k">Carga y forma</p><p class="rf-carga"><b>${n0(tss)}</b> de carga (TSS)</p><dl class="st rf-pmc">${fila("Forma", hoy.ctl, ctl, "tu nivel de fondo")}${fila("Fatiga", hoy.atl, atl, "lo cansado que vas")}${fila("Frescura mañana", hoy.ctl - hoy.atl, tsb, "forma menos fatiga")}</dl><p class="ro-nota">${txt} Al guardar el entreno, cuenta en tu informe.</p>`;
    } catch (e) {}
  }
  /* Gráfica del resumen: zonas de potencia de fondo, rejilla, potencia, objetivo, pulso y desnivel; al pasar el ratón, los valores */
  const ZONAS_P = [[0, .55, "Z1"], [.55, .75, "Z2"], [.75, .9, "Z3"], [.9, 1.05, "Z4"], [1.05, 1.2, "Z5"], [1.2, 9, "Z6"]], COL_Z = ["#4f6274", "#5e86a3", "#a08a6a", "#d9783c", "#ff5b1f", "#ff3b0a"];
  function dibujarFin(M, mira) {
    const c = $("rf-graf"); if (!c) return;
    const [x, W, H] = lienzo(c); x.clearRect(0, 0, W, H); if (M.length < 2) return;
    const ftp = (FIN && FIN.ftp) || FTP, n = M.length, suave = k => { let a = 0, m = 0; for (let j = Math.max(0, k - 9); j <= k; j++) { a += M[j].p; m++; } return a / m; };
    let pmax = 0, hmx = 0, hmn = 999, amx = -1e9, amn = 1e9; M.forEach(m => { pmax = Math.max(pmax, m.p); if (m.hr) { hmx = Math.max(hmx, m.hr); hmn = Math.min(hmn, m.hr); } if (m.alt != null) { amx = Math.max(amx, m.alt); amn = Math.min(amn, m.alt); } });
    const L = 42, Rm = hmx ? 38 : 12, T = 10, B = 24, w = W - L - Rm, h = H - T - B;
    const paso = ftp >= 300 ? 100 : 50, top = Math.ceil(Math.max(ftp * 1.35, Math.min(pmax, ftp * 2.2)) / paso) * paso;
    const X = i => L + i / (n - 1) * w, Y = v => T + h - Math.min(v, top) / top * h;
    x.font = "600 10px Inter,sans-serif";
    /* zonas */
    ZONAS_P.forEach(([a, b, z], k) => { const y1 = Y(a * ftp), y2 = Y(Math.min(b * ftp, top)); if (y2 >= y1) return; x.fillStyle = COL_Z[k]; x.globalAlpha = .07; x.fillRect(L, y2, w, y1 - y2); x.globalAlpha = .6; x.fillStyle = COL_Z[k]; x.textAlign = "left"; x.fillText(z, L + 4, y2 + 11); x.globalAlpha = 1; });
    /* rejilla y ejes */
    x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 1; x.fillStyle = "rgba(243,241,236,.5)"; x.textAlign = "right";
    for (let v = 0; v <= top; v += paso) { const y = Math.round(Y(v)) + .5; x.beginPath(); x.moveTo(L, y); x.lineTo(L + w, y); x.stroke(); x.fillText(v + (v === top ? " W" : ""), L - 6, y + 3.5); }
    const dur = n, tick = dur > 5400 ? 1800 : dur > 2400 ? 900 : dur > 900 ? 300 : 60; x.textAlign = "center";
    for (let t = 0; t <= dur; t += tick) { const xx = Math.round(X(Math.min(t, n - 1))) + .5; x.beginPath(); x.moveTo(xx, T); x.lineTo(xx, T + h); x.stroke(); x.fillText(ft(t).replace(/^0:/, "0:"), xx, H - 7); }
    x.strokeStyle = "rgba(243,241,236,.35)"; x.setLineDash([2, 4]); x.beginPath(); x.moveTo(L, Math.round(Y(ftp)) + .5); x.lineTo(L + w, Math.round(Y(ftp)) + .5); x.stroke(); x.setLineDash([]);
    x.textAlign = "left"; x.fillStyle = "rgba(243,241,236,.6)"; x.fillText("FTP " + ftp, L + w - 52, Y(ftp) - 4);
    /* desnivel de fondo */
    const salto = Math.max(1, Math.floor(n / w));
    if (amx > amn) { const Ya = a => T + h - (a - amn) / Math.max(30, amx - amn) * h * .32; x.fillStyle = "rgba(243,241,236,.06)"; x.beginPath(); x.moveTo(L, T + h); for (let k = 0; k < n; k += salto) if (M[k].alt != null) x.lineTo(X(k), Ya(M[k].alt)); x.lineTo(L + w, T + h); x.closePath(); x.fill(); }
    /* potencia (media de 10 s) */
    const g = x.createLinearGradient(0, T, 0, T + h); g.addColorStop(0, "rgba(255,91,31,.45)"); g.addColorStop(1, "rgba(255,91,31,.02)");
    x.beginPath(); x.moveTo(L, T + h); for (let k = 0; k < n; k += salto) x.lineTo(X(k), Y(suave(k))); x.lineTo(X(n - 1), T + h); x.closePath(); x.fillStyle = g; x.fill();
    x.beginPath(); for (let k = 0; k < n; k += salto) k ? x.lineTo(X(k), Y(suave(k))) : x.moveTo(X(k), Y(suave(k))); x.strokeStyle = "#ff5b1f"; x.lineWidth = 1.6; x.stroke();
    /* objetivo */
    if (M.some(m => m.w)) { x.strokeStyle = "rgba(243,241,236,.75)"; x.lineWidth = 1.2; x.beginPath(); let a = false; for (let k = 0; k < n; k += salto) { const m = M[k]; if (!m.w) { a = false; continue; } a ? x.lineTo(X(k), Y(m.w)) : (x.moveTo(X(k), Y(m.w)), a = true); } x.stroke(); }
    /* pulso, con su eje a la derecha */
    if (hmx) { const lo = Math.floor((hmn - 5) / 10) * 10, hi = Math.ceil((hmx + 5) / 10) * 10, Yh = v => T + h - (v - lo) / (hi - lo) * h;
      x.strokeStyle = "#e0566b"; x.lineWidth = 1.3; x.beginPath(); let a = false; for (let k = 0; k < n; k += salto) { const m = M[k]; if (!m.hr) { a = false; continue; } a ? x.lineTo(X(k), Yh(m.hr)) : (x.moveTo(X(k), Yh(m.hr)), a = true); } x.stroke();
      x.fillStyle = "rgba(224,86,107,.8)"; x.textAlign = "left"; for (let v = lo; v <= hi; v += Math.max(10, Math.round((hi - lo) / 40) * 10)) x.fillText(v, L + w + 6, Yh(v) + 3.5); }
    /* mira con los valores */
    if (mira != null && mira >= 0 && mira < n) {
      const m = M[mira], xx = Math.round(X(mira)) + .5; x.strokeStyle = "rgba(243,241,236,.6)"; x.lineWidth = 1; x.beginPath(); x.moveTo(xx, T); x.lineTo(xx, T + h); x.stroke();
      x.fillStyle = "#ff5b1f"; x.beginPath(); x.arc(xx, Y(suave(mira)), 3.5, 0, 7); x.fill();
      const filas = [ft(mira), Math.round(suave(mira)) + " W", m.w ? "objetivo " + m.w + " W" : "", m.hr ? m.hr + " ppm" : "", m.cad ? m.cad + " rpm" : ""].filter(Boolean);
      x.font = "600 11px Inter,sans-serif"; const bw = Math.max(...filas.map(t => x.measureText(t).width)) + 18, bh = filas.length * 16 + 10, bx = xx + 10 + bw > W ? xx - 10 - bw : xx + 10;
      x.fillStyle = "rgba(9,9,10,.9)"; x.strokeStyle = "rgba(255,255,255,.16)"; x.beginPath(); x.roundRect ? x.roundRect(bx, T + 6, bw, bh, 8) : x.rect(bx, T + 6, bw, bh); x.fill(); x.stroke();
      x.textAlign = "left"; filas.forEach((t, k) => { x.fillStyle = k === 0 ? "rgba(243,241,236,.6)" : k === 1 ? "#ff8a3d" : "#f3f1ec"; x.fillText(t, bx + 9, T + 22 + k * 16); });
    }
    if (!c._mira) { c._mira = 1;
      const mover = ev => { if (!FIN) return; const r = c.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left; dibujarFin(FIN.M, Math.round((px - L) / w * (FIN.M.length - 1))); };
      c.addEventListener("mousemove", mover); c.addEventListener("touchmove", mover, { passive: true }); c.addEventListener("mouseleave", () => FIN && dibujarFin(FIN.M)); }
  }

  /* ---------- Archivo .TCX (lo aceptan Strava, Garmin Connect, Intervals.icu y TrainingPeaks) ---------- */
  function tcx(R) {
    const M = R.M, st = R.st, t0 = new Date(R.inicio).toISOString();
    const pts = M.map(m => `<Trackpoint><Time>${new Date(m.ts).toISOString()}</Time><DistanceMeters>${m.d}</DistanceMeters>${m.alt != null ? `<AltitudeMeters>${m.alt}</AltitudeMeters>` : ""}${m.hr ? `<HeartRateBpm><Value>${m.hr}</Value></HeartRateBpm>` : ""}${m.cad ? `<Cadence>${m.cad}</Cadence>` : ""}<Extensions><ns3:TPX><ns3:Watts>${m.p}</ns3:Watts></ns3:TPX></Extensions></Trackpoint>`).join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<Activities><Activity Sport="Biking"><Id>${t0}</Id><Lap StartTime="${t0}"><TotalTimeSeconds>${st.s}</TotalTimeSeconds><DistanceMeters>${st.d}</DistanceMeters><Calories>${st.kj}</Calories>${st.hr ? `<AverageHeartRateBpm><Value>${st.hr}</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>${st.hrMax}</Value></MaximumHeartRateBpm>` : ""}<Intensity>Active</Intensity>${st.cad ? `<Cadence>${st.cad}</Cadence>` : ""}<TriggerMethod>Manual</TriggerMethod><Track>
${pts}
</Track><Extensions><ns3:LX><ns3:AvgWatts>${st.pw}</ns3:AvgWatts><ns3:MaxWatts>${st.pMax}</ns3:MaxWatts></ns3:LX></Extensions></Lap><Notes>${esc(R.nombre)} · ENDURACE LAB</Notes><Creator xsi:type="Device_t"><Name>ENDURACE LAB Rodillo</Name></Creator></Activity></Activities>
</TrainingCenterDatabase>`;
  }
  const nombreArchivo = R => `endurace-rodillo-${R.fecha}-${String(R.nombre).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}.tcx`;
  const fitDe = R => window.RodilloFIT ? window.RodilloFIT.crear(R) : null;
  function descargar(formato) {
    const fit = formato !== "tcx" && fitDe(FIN), b = fit ? new Blob([fit], { type: "application/octet-stream" }) : new Blob([tcx(FIN)], { type: "application/vnd.garmin.tcx+xml" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = nombreArchivo(FIN).replace(/\.tcx$/, fit ? ".fit" : ".tcx"); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function aIntervals() {
    const k = claveIV(), msg = $("rf-msg"); if (!k) return;
    msg.textContent = "Subiendo a Intervals.icu…";
    try {
      const fit = fitDe(FIN), fd = new FormData(); fd.append("file", fit ? new Blob([fit], { type: "application/octet-stream" }) : new Blob([tcx(FIN)], { type: "application/xml" }), nombreArchivo(FIN).replace(/\.tcx$/, fit ? ".fit" : ".tcx"));
      const r = await fetch("https://intervals.icu/api/v1/athlete/0/activities?name=" + encodeURIComponent(FIN.nombre), { method: "POST", headers: { Authorization: "Basic " + btoa("API_KEY:" + k) }, body: fd });
      if (r.status === 401 || r.status === 403) throw "Intervals.icu no acepta tu clave. Vuelve a conectarla en Entrenos → Mi reloj.";
      if (!r.ok) throw `Intervals.icu ha respondido con un error (${r.status}).`;
      msg.innerHTML = `Subido a Intervals.icu ✓ <a href="https://intervals.icu/activities" target="_blank" rel="noopener">Verlo</a>`;
    } catch (e) { msg.textContent = typeof e === "string" ? e : "No he podido subirlo. Descarga el archivo y súbelo a mano."; }
  }
  /* ---------- Strava (función «strava» en Supabase; se activa poniendo su nombre en cuenta-config.js) ---------- */
  const FN_STRAVA = (window.ENDURACE_CUENTA || {}).strava || "";
  async function strava(body) { const { data, error } = await (await Cuenta.sb()).functions.invoke(FN_STRAVA, { body }); if (error) { let m = ""; try { m = (await error.context.json()).error; } catch (e) {} throw m || "Strava no responde ahora mismo."; } return data; }
  const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  async function aStrava() {
    const msg = $("rf-msg"); if (!FN_STRAVA || !FIN) return;
    try {
      if (!(window.Cuenta && Cuenta.activo && await Cuenta.usuario())) { msg.innerHTML = `Entra en tu cuenta para subirlo a Strava. <a href="mi-cuenta?volver=rodillo">Entrar</a>`; return; }
      msg.textContent = "Conectando con Strava…";
      const e = await strava({ accion: "estado" });
      if (!e.conectado) { const st = Math.random().toString(36).slice(2); store.set("endurace-strava-estado", st); guardarLocal(true); const r = await strava({ accion: "url", state: st }); location.href = r.url; return; }
      msg.textContent = "Subiendo a Strava…";
      const r = await strava({ accion: "subir", fit: b64(fitDe(FIN)), nombre: FIN.nombre, descripcion: "Rodillo · ENDURACE LAB" });
      msg.innerHTML = `Subido a Strava ✓ ${r.id ? `<a href="https://www.strava.com/athlete/training" target="_blank" rel="noopener">Verlo en Strava</a> (tarda un minuto en aparecer)` : ""}`;
    } catch (err) { msg.textContent = typeof err === "string" ? err : "No he podido subirlo a Strava. Descarga el archivo .FIT y súbelo a mano."; }
  }
  /* vuelta de Strava con ?code=…&state=… */
  async function volverDeStrava() {
    const q = new URLSearchParams(location.search), code = q.get("code"), st = q.get("state"); if (!code || !FN_STRAVA) return;
    history.replaceState(null, "", location.pathname);
    if (st !== store.get("endurace-strava-estado", "")) { $("ro-msg").textContent = "La conexión con Strava ha caducado. Vuelve a probar."; return; }
    try { await strava({ accion: "canjear", code }); $("ro-msg").textContent = "Strava conectado ✓ Ya puedes subir tus entrenos con un toque."; const r = store.get(LS_REC, null); if (r && r.M && r.M.length >= 60) { resumen(r); $("rf-msg").textContent = "Strava conectado ✓ Pulsa «Subir a Strava»."; } }
    catch (err) { $("ro-msg").textContent = typeof err === "string" ? err : "No he podido conectar con Strava."; }
  }

  /* Guardar en tu cuenta: una fila más en tus entrenos (los mismos que usan tu informe y tu calendario) */
  const csvFilas = t => { const out = []; let f = [], c = "", q = false;
    for (let i = 0; i < t.length; i++) { const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { f.push(c); c = ""; } else if (ch === "\n") { f.push(c); out.push(f); f = []; c = ""; } else if (ch !== "\r") c += ch; }
    if (c || f.length) { f.push(c); out.push(f); } return out; };
  const qcsv = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  /* Al terminar se guarda solo. Primero se apunta aquí (LS_COLA) y no se borra hasta que la cuenta lo tiene: si falta la sesión, el permiso o la red, sube la próxima vez que entres */
  const LS_COLA = "endurace-rodillo-pendientes", cola = () => store.get(LS_COLA, []) || [], TARDE = 2.9 * 864e5;   /* la función «rodillo» admite sesiones de hasta 3 días */
  const deCola = P => store.set(LS_COLA, cola().filter(x => x.inicio !== P.inicio)), enCola = P => store.set(LS_COLA, [...cola().filter(x => x.inicio !== P.inicio), P].slice(-12));
  /* Lo justo para guardarlo: el resumen y, como mucho, 600 puntos de las gráficas */
  function paquete(F) {
    const M = F.M, st = F.st, paso = Math.max(1, Math.ceil(M.length / 600)), P = M.filter((_, i) => i % paso === 0), hay = k => P.some(m => m[k]);
    const series = { t: P.map((_, i) => i * paso), d: P.map(m => m.d), pot: P.map(m => m.p) };
    if (hay("hr")) series.fc = P.map(m => m.hr || null); if (hay("cad")) series.cad = P.map(m => m.cad || null); if (P.some(m => m.alt != null)) series.alt = P.map(m => m.alt ?? null);
    series.v = P.map((m, i) => i ? Math.max(0, (m.d - P[i - 1].d) / paso) : 0);
    return { inicio: F.inicio, nombre: F.nombre, fecha: F.fecha, s: st.s, m: st.d, plan: F.plan || null, series,
      fila: { Title: F.nombre, WorkoutType: "Bike", WorkoutDay: F.fecha, TimeTotalInHours: +(st.s / 3600).toFixed(4), DistanceInMeters: st.d, HeartRateAverage: st.hr || "", PowerAverage: st.pw || "", IF: st.IF ? +st.IF.toFixed(2) : "", TSS: st.tss ? +st.tss.toFixed(1) : "", Fuente: "rodillo" },
      sesion: { fecha: F.fecha, inicio: F.inicio, nombre: F.nombre, segundos: st.s, metros: st.d, fc: st.hr, fcMax: st.hrMax, potencia: st.pw, kcal: st.kj, desnivel: st.sube || 0, cad: st.cad, velMedia: st.d / st.s } };
  }
  /* Una fila más en tus entrenos (los que usan tu informe y tus gráficos). quitar = true: la contraria */
  async function enEntrenos(P, quitar) {
    const nube = await Cuenta.entrenosLeer(), CAB = "Title,WorkoutType,WorkoutDay,TimeTotalInHours,DistanceInMeters,HeartRateAverage,PowerAverage,IF,TSS,Fuente";
    const L = nube && nube.csv ? csvFilas(nube.csv.trim()) : [CAB.split(",")], cab = L[0], idx = n => cab.findIndex(h => h.trim().toLowerCase() === n.toLowerCase());
    if (idx("Fuente") < 0) cab.push("Fuente");
    const esta = f => f[idx("WorkoutDay")] === P.fecha && f[idx("Title")] === P.nombre && Math.abs(+f[idx("TimeTotalInHours")] * 3600 - P.s) < 2 && Math.abs(+f[idx("DistanceInMeters")] - P.m) < 30, k = L.findIndex((f, i) => i && esta(f));
    if (quitar ? k < 0 : k > 0) return !quitar;
    if (quitar) L.splice(k, 1); else L.push(cab.map(h => { const q = Object.keys(P.fila).find(x => x.toLowerCase() === h.trim().toLowerCase()); return q ? P.fila[q] : /zone/i.test(h) ? 0 : ""; }));
    const filas = L.slice(1).filter(f => f.length > 2 && f[idx("WorkoutDay")]), dias = filas.map(f => f[idx("WorkoutDay")].slice(0, 10)).sort(); if (!filas.length) { await Cuenta.entrenosBorrar(); return true; }
    const csv = [cab.join(","), ...filas.map(f => f.map((v, i) => /^(title|workouttype|fuente)$/i.test((cab[i] || "").trim()) ? qcsv(v) : v).join(","))].join("\n") + "\n";
    await Cuenta.entrenosGuardar({ csv, n: filas.length, desde: dias[0], hasta: dias[dias.length - 1] }); return false;
  }
  /* La sesión como actividad (función «rodillo»): sale en el calendario, en la página del entreno y a tu entrenador */
  async function enServidor(P) {
    try { const { data, error } = await (await Cuenta.sb()).functions.invoke((window.ENDURACE_CUENTA || {}).rodillo || "rodillo", { body: { accion: "guardar", plan: P.plan, series: P.series, sesion: P.sesion } }); return error || !data || !data.id ? null : { id: data.id, enlazado: data.enlazado || null }; } catch (e) { return null; }
  }
  /* → { ok, srv } o { motivo: "sesion" | "permiso" | "red" } */
  let FILA_REC = Promise.resolve();
  const subirRec = P => FILA_REC = FILA_REC.catch(() => {}).then(async () => {
    let u, p; try { if (!window.Cuenta || !Cuenta.activo) return { motivo: "red" }; u = await Cuenta.usuario(); if (!u) return { motivo: "sesion" }; p = await Cuenta.perfil(); } catch (e) { return { motivo: "red" }; }
    if (!p || !p.consentimiento) return { motivo: "permiso" };
    try { if (!P.csv) { await enEntrenos(P); P.csv = true; enCola(P); } } catch (e) { console.warn("guardar", e); return { motivo: "red" }; }
    const aTiempo = Date.now() - P.inicio < TARDE; if (!P.srv && aTiempo) P.srv = await enServidor(P);
    if (P.srv || !aTiempo) deCola(P); else enCola(P);
    const r = store.get(LS_REC, null); if (r && r.inicio === P.inicio) store.set(LS_REC, { ...r, guardado: true, srv: P.srv || null });
    return { ok: true, srv: P.srv };
  });
  async function guardarCuenta() {
    const F = FIN, c = $("rf-nube"), b = $("rf-guardar"); if (!F || F.demo) return;
    const P = F.pq || (F.pq = paquete(F)); enCola(P); b.hidden = true; c.className = "rf-nube"; c.textContent = "Guardando en tu cuenta…";
    const r = await subirRec(P); if (FIN !== F) return;
    if (r.ok) { F.guardado = true; F.srv = r.srv; if (!store.get(LS_REC, null)) guardarLocal(true); return pintarGuardado(); }
    c.classList.add("falta"); b.hidden = r.motivo !== "red"; b.textContent = "Probar otra vez";
    c.innerHTML = r.motivo === "sesion" ? `Entra en tu cuenta y se guarda solo. No se pierde: te espera en este navegador. <a href="mi-cuenta?volver=rodillo">Entrar</a>`
      : r.motivo === "permiso" ? `Para guardar entrenos en tu cuenta, primero acéptalo en <a href="mi-cuenta?volver=rodillo">Mi cuenta</a>. Mientras tanto, este te espera aquí.` : "No hay conexión con tu cuenta. No se pierde: se guardará solo la próxima vez que abras el rodillo.";
  }
  function pintarGuardado() {
    const c = $("rf-nube"), s = FIN.srv; $("rf-guardar").hidden = true; c.className = "rf-nube ya";
    c.innerHTML = `<b>Guardado en tu cuenta</b><span>${s && s.enlazado ? "Marcado como hecho en tu calendario." : s ? "Ya está en tu calendario, tus gráficos y tu informe." : "Ya está en tus gráficos y tu informe. En tu calendario saldrá la próxima vez que abras el rodillo."}</span><span class="row">${s ? `<a href="entreno?id=${encodeURIComponent(s.id)}">Ver el entreno</a>` : `<a href="entrenos#cal">Ver mi calendario</a>`}<button type="button" class="ro-olvidar" id="rf-quitar">Quitarlo de mi cuenta</button></span>`;
  }
  async function quitarDeCuenta() {
    const F = FIN, c = $("rf-nube"); if (!F || !confirm("¿Quitar este entreno de tu cuenta? Saldrá también de tu calendario, tus gráficos y tu informe.")) return;
    const P = F.pq || (F.pq = paquete(F)); c.className = "rf-nube"; c.textContent = "Quitando…";
    try {
      const u = await Cuenta.usuario(), sb = await Cuenta.sb(); await enEntrenos(P, true); deCola(P);
      if (F.srv) { const { error } = await sb.from("garmin_actividades").delete().eq("user_id", u.id).eq("summary_id", F.srv.id); if (error) throw error;
        if (F.srv.enlazado && window.Garmin) try { const { data } = await sb.from("calendario").select("fecha").eq("id", F.srv.enlazado).maybeSingle(); if (data) await Garmin.mover(F.srv.enlazado, data.fecha); } catch (e) {} }   /* el del calendario vuelve a estar por hacer */
      F.guardado = false; F.srv = null; F.pq = null; const r = store.get(LS_REC, null); if (r && r.inicio === F.inicio) store.set(LS_REC, null);
      if (FIN !== F) return; c.textContent = "Quitado de tu cuenta."; const b = $("rf-guardar"); b.hidden = false; b.textContent = "Guardar en mi cuenta";
    } catch (e) { console.warn("quitar", e); if (FIN === F) { pintarGuardado(); $("rf-msg").textContent = "No he podido quitarlo. Prueba otra vez en un momento."; } }
  }
  /* Al abrir el rodillo: lo que se cortó a medias o no pudo subir se guarda ahora */
  const cuandoFue = f => f === iso(new Date()) ? "hoy" : new Date(f + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  async function ponerAlDia() {
    const caja = $("ro-rec"), r = store.get(LS_REC, null), hace = r ? Date.now() - r.t : 0, suelto = r && !r.guardado && r.M && r.M.length >= 60 && hace < 14 * 864e5 && !cola().some(P => P.inicio === r.inicio) ? r : null;
    const pinta = (txt, ...b) => { caja.hidden = false; caja.innerHTML = `<span>${txt}</span><span class="row">${b.join("")}</span>`; }, bt = (id, t, c = "b2 sm") => `<button type="button" class="${c}" id="${id}">${t}</button>`, ficha = x => `<b>${esc(x.nombre)}</b>, ${hm(x.s || x.M.length)}`;
    caja.hidden = true; let u = null; try { u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario() : null; } catch (e) {}
    const solo = suelto && suelto.M.length >= 180 && hace > 9e4, L = cola(); if (u && solo) { const P = paquete({ ...suelto, st: stats(suelto.M, suelto.ftp || FTP) }); P.corte = true; enCola(P); L.push(P); }
    if (!L.length && !suelto) return; if (S.corriendo) return;
    if (!u) return pinta(`Tienes un entreno sin guardar: ${ficha(suelto || L[0])}. Entra en tu cuenta y se guarda solo.`, `<a class="b1 sm" href="mi-cuenta?volver=rodillo">Entrar</a>`, suelto ? bt("ro-rec-ver", "Verlo") : "");
    const hechos = []; let mal = ""; for (const P of L) { const era = P.csv, x = await subirRec(P); if (x.motivo) { mal = x.motivo; break; } if (!era) hechos.push(P); }
    if (S.corriendo) return; if (mal === "permiso") return pinta(`Tienes un entreno sin guardar: ${ficha(L[0])}. Para guardarlo en tu cuenta, acéptalo en Mi cuenta.`, `<a class="b1 sm" href="mi-cuenta?volver=rodillo">Ir a Mi cuenta</a>`);
    if (mal) return pinta(`Tienes un entreno sin guardar: ${ficha(L[0])}. Ahora no hay conexión con tu cuenta: lo vuelvo a probar la próxima vez.`);
    if (hechos.length) { const P = hechos[hechos.length - 1]; pinta(hechos.length > 1 ? `He guardado en tu cuenta ${hechos.length} entrenos que faltaban.` : `Guardado en tu cuenta: ${ficha(P)} (${cuandoFue(P.fecha)})${P.corte ? ", que se cortó antes de terminar" : ""}.`, P.corte ? bt("ro-rec-ver", "Verlo") : "", bt("ro-rec-vale", "Vale")); pintarNivel(); return; }
    if (suelto && !solo) pinta(`Tienes un entreno sin guardar: ${ficha(suelto)}.`, bt("ro-rec-ver", "Ver y guardar", "b1 sm"), bt("ro-rec-no", "Descartar"));
  }
  /* «Tu última vez» en un aparato nuevo: sale del último entreno guardado con ese nombre */
  const FANT_MIRADO = new Set();
  async function traerFantasma(sel) {
    const R = sel && sel.ruta; if (!R || R.vuelta || !SESION || !window.Garmin || FANT_MIRADO.has(R.id) || store.get(LS_FANT(R.id), null)) return; FANT_MIRADO.add(R.id);
    try {
      const u = await Cuenta.usuario(), { data } = await (await Cuenta.sb()).from("garmin_actividades").select("activity_id,fecha,metros").eq("user_id", u.id).eq("dispositivo", "ENDURACE LAB · Rodillo").eq("nombre", sel.nombre).order("inicio", { ascending: false }).limit(8);
      const a = (data || []).find(x => x.metros >= R.total - 30) || (data || [])[0], D = a && await Garmin.detalle(a.activity_id, u.id), s = D && D.series; if (!s || !Array.isArray(s.d) || s.d.length < 10 || s.t.length !== s.d.length) return;
      const d = [], fin = s.t[s.t.length - 1]; let j = 0; for (let t = 0; t <= fin; t += 5) { while (j < s.t.length - 2 && s.t[j + 1] < t) j++; d.push(Math.round(s.d[j] + (s.d[j + 1] - s.d[j]) * lim((t - s.t[j]) / Math.max(1, s.t[j + 1] - s.t[j]), 0, 1))); }
      const k = d.findIndex(x => x >= R.total - 1), llega = k > 0 ? Math.round((k - 1 + (R.total - d[k - 1]) / Math.max(1, d[k] - d[k - 1])) * 5) : a.metros >= R.total - 30 ? fin : null;
      if (!store.get(LS_FANT(R.id), null)) store.set(LS_FANT(R.id), { fecha: a.fecha, t: llega, d: k > 0 ? d.slice(0, k + 1) : d });
    } catch (e) { console.warn("ultima vez", e); }
  }
  /* Copia de seguridad en el navegador por si se cierra la página a mitad */
  function guardarLocal(forzar) {
    if (!forzar && (!S.muestras.length || S.demo)) return;
    if (forzar && FIN) { store.set(LS_REC, { nombre: FIN.nombre, fecha: FIN.fecha, inicio: FIN.inicio, M: FIN.M, test: FIN.test, ftp: FIN.ftp, plan: FIN.plan, guardado: FIN.guardado, srv: FIN.srv, t: Date.now() }); return; }
    const M = S.muestras.length > 14400 ? S.muestras.slice(-14400) : S.muestras;
    store.set(LS_REC, { nombre: S.sel.nombre, fecha: iso(new Date(S.inicio)), inicio: S.inicio, M, test: S.sel.test, ftp: FTP, plan: planCal(), t: Date.now() });
  }

  /* ---------- Arranque y eventos ---------- */
  /* Con otro FTP u otro peso cambian los vatios de los entrenos, tus tiempos en los puertos y el coche escoba */
  function alCambiarYo() { if (!LISTA.length) return; pintarPuertos(); pintarEtapas(); const i = LISTA.indexOf(S.sel); if (i >= 0) elegir(i, true); }
  /* Aviso de dónde abrirlo para que el rodillo conecte */
  function pintarSitio() {
    const c = $("ro-bt"); c.hidden = !SITIO; if (!SITIO) return;
    c.querySelectorAll("[data-bt]").forEach(x => { x.hidden = x.dataset.bt !== SITIO; });
    if (SITIO === "app") { const a = $("ro-bt-chrome"); a.hidden = false; a.href = `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end`; $("ro-mes").before(c); }   /* primero abrirlo en Chrome: la cuenta de aquí no pasa allí */
    $("ro-bt-copiar").addEventListener("click", async e => {
      const b = e.currentTarget, url = location.origin + location.pathname; let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch (_) { const t = document.createElement("textarea"); t.value = url; t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); try { ok = document.execCommand("copy"); } catch (_) {} t.remove(); }
      b.textContent = ok ? "Enlace copiado" : url.replace(/^https?:\/\/(www\.)?/, "");
    });
  }
  function iniciar() {
    if (!$("ro-prep")) return;
    pintarSitio();
    $("ro-ftp").value = FTP; $("ro-peso").value = PESO;
    $("ro-ftp").addEventListener("change", e => { const v = Math.round(+e.target.value); if (v >= 60 && v <= 600) { ponerYo("ftp", v); alCambiarYo(); } else e.target.value = FTP; });
    $("ro-peso").addEventListener("change", e => { const v = +String(e.target.value).replace(",", "."); if (v >= 30 && v <= 160) { ponerYo("peso", v); alCambiarYo(); } else e.target.value = PESO; });
    document.addEventListener("click", e => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.sesM) return cambiarSesion("min", +t.dataset.sesM);
      if (t.dataset.planVer) return configPlan(t.dataset.planVer);
      if (t.dataset.planMult) { document.querySelectorAll("[data-plan-mult]").forEach(b => b.setAttribute("aria-pressed", String(b === t))); return; }
      if (t.dataset.planEmpezar) { const m = +((document.querySelector("[data-plan-mult][aria-pressed=true]") || {}).dataset || {}).planMult || 1; guardarPlan({ id: t.dataset.planEmpezar, ini: t.dataset.ini, mult: m, hechos: {}, ...($("ro-meta") ? { meta: $("ro-meta").value } : {}) }); pintarPlanR(); cargarLista(); return; }
      if (t.dataset.planDejar != null) { if (!confirm("¿Dejar este plan? Se borra lo que llevas.")) return; guardarPlan(null); pintarPlanR(); cargarLista(); return; }
      if (t.dataset.planDia) { const i = LISTA.findIndex(x => x.key === "pr:" + t.dataset.planDia); if (i >= 0) elegir(i); return; }
      if (t.dataset.edNuevo != null) return editorRuta(null);
      if (t.dataset.edEditar != null && S.sel && S.sel.mia) { editorRuta(S.sel.mia); const c = $("ro-editor"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      if (t.dataset.edMas != null && EDITOR) { if (EDITOR.t.length < 30) EDITOR.t.push([2000, 0]); return pintarEditor(); }
      if (t.dataset.edQ != null && EDITOR) { if (EDITOR.t.length > 1) EDITOR.t.splice(+t.dataset.edQ, 1); return pintarEditor(); }
      if (t.dataset.edNo != null) { EDITOR = null; return pintarEditor(); }
      if (t.dataset.edBorrar != null && EDITOR) { if (!confirm("¿Borrar este recorrido?")) return; guardarMisRutas(misRutas().filter(r => r.id !== EDITOR.id)); EDITOR = null; return cargarLista(); }
      if (t.dataset.edOk != null && EDITOR) { const tot = EDITOR.t.reduce((a, x) => a + x[0], 0); if (tot < 1000 || tot > 120000) { $("ro-ed-msg").textContent = "El recorrido tiene que medir entre 1 y 120 km."; return; }
        EDITOR.nombre = (EDITOR.nombre || "").trim() || "Mi recorrido"; const L = misRutas().filter(r => r.id !== EDITOR.id); L.unshift(EDITOR); guardarMisRutas(L); store.set("endurace-rodillo-sel", "u:" + EDITOR.id); RUTAS_C = null; EDITOR = null; return cargarLista(); }
      if (t.dataset.salCrear != null) return crearSalida();
      if (t.dataset.calibrar != null) return calibrar();
      if (t.dataset.calCerrar != null) { if (CAL.activo && DEV.ctl === "ftms") escribir([0x13, 0x02]); CAL.activo = false; $("ro-cal").hidden = true; return; }
      if (t.dataset.yoM || t.dataset.yoC || t.dataset.yoP || t.dataset.yoK) { const y = store.get(LS_YO, {}) || {}; if (t.dataset.yoM) y.maillot = t.dataset.yoM; else if (t.dataset.yoC) y.casco = t.dataset.yoC; else if (t.dataset.yoP) y.piel = t.dataset.yoP; else y.cuerpo = t.dataset.yoK; y.mod = Date.now(); store.set(LS_YO, y); enCuenta({ rodilloYo: y }); return pintarNivel(); }
      if (t.dataset.sel != null) return elegir(+t.dataset.sel);
      if (t.dataset.tab) return abrirTab(t.dataset.tab, true);
      if (t.dataset.grupoR) { VER.g = t.dataset.grupoR; guardarVer(); return pintarPuertos(); }
      if (t.dataset.tiempoR != null) { VER.t = t.dataset.tiempoR; guardarVer(); return pintarPuertos(); }
      if (t.dataset.garVer != null) return verGarmin();
      if (t.dataset.gar) return usarGarmin(+t.dataset.gar);
      if (t.dataset.olvidaRuta) { MU.olvidar(t.dataset.olvidaRuta); delete HECHAS[t.dataset.olvidaRuta]; delete VER.sel.puertos; store.set("endurace-rodillo-sel", null); return cargarLista().then(() => abrirTab("puertos", true)); }
      if (t.dataset.dorsal != null) return compartirDorsal();
      if (t.dataset.vidPuerto != null) return videoPuerto(t);
      if (t.dataset.escIr) return volverAPreparar("esc:" + t.dataset.escIr);
      if (t.dataset.otroPuerto != null) return volverAPreparar();
      if (t.dataset.hacer === "empezar") return empezar();
      if (t.dataset.hacer === "demo") { DEV.sim = true; DEV.rodillo = null; DEV.cp = null; pintarDisp(""); return empezar(); }
      if (t.dataset.hacer === "conectar") { const c = $("ro-disp"); c.scrollIntoView({ behavior: "smooth", block: "center" }); c.classList.add("mira"); setTimeout(() => c.classList.remove("mira"), 1600); return; }
      if (t.dataset.q) return desconectar(t.dataset.q);
      if (t.dataset.conectar) return elegirAparato(t.dataset.conectar);
      if (t.dataset.cambiar) { BUSCANDO[t.dataset.cambiar] = false; return elegirAparato(t.dataset.cambiar); }
      if (t.dataset.guardado) return conectarGuardado(t.dataset.guardado);
      if (t.dataset.olvidar) { olvidar(t.dataset.olvidar); return pintarDisp(""); }
      switch (t.id) {
        case "ro-c-rod": return elegirAparato("rodillo");
        case "ro-c-hr": return elegirAparato("pulso");
        case "ro-c-sim": DEV.sim = true; DEV.rodillo = null; DEV.cp = null; return pintarDisp("");
        case "rv-pausa": return pausar();
        case "rv-fin": return terminar();
        case "rv-salir": return salir();
        case "rv-cam": return cambiarCam();
        case "rv-gfx": store.set(LS_GFX, USA3D ? "2d" : "3d"); if (!M3) cargar3d(); activar3d(); return;
        case "rv-skip": return siguientePaso();
        case "rv-modo": return cambiarModo();
        case "rv-menos": return ajustar(-1);
        case "rv-mas": return ajustar(1);
        case "rf-tcx": return descargar("fit");
        case "rf-tcx2": return descargar("tcx");
        case "rf-strava": return aStrava();
        case "rv-voz": return cambiarVoz();
        case "rv-vuelta": return vuelta();
        case "rv-ayuda": return ayuda();
        case "rf-iv": return aIntervals();
        case "rf-guardar": return guardarCuenta();
        case "rf-ftp": { const v = Math.round(FIN.st.mejor20 * .95); ponerYo("ftp", v);
          t.textContent = `Tu FTP ahora es ${v} W ✓`; t.disabled = true; return; }
        case "rf-otro": return volverAPreparar(FIN && FIN.etapa && FIN.etapa.e && !FIN.demo ? "esc:" + siguienteEtapa() : null);
        case "ro-rec-ver": { const r = store.get(LS_REC, null); $("ro-rec").hidden = true; if (r) resumen(r); return; }
        case "ro-rec-no": if (confirm("¿Descartar este entreno? No se podrá recuperar.")) { store.set(LS_REC, null); $("ro-rec").hidden = true; } return;
        case "ro-rec-vale": $("ro-rec").hidden = true; return;
        case "ro-ultimo": { const r = store.get(LS_REC, null); if (r) resumen(r); return; }
        case "rf-quitar": return quitarDeCuenta();
      }
    });
    $("ro-vol").addEventListener("click", e => { try { if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) { e.preventDefault(); history.back(); } } catch (_) {} });
    document.addEventListener("input", e => { if (e.target.id === "ro-ed-n") editorCambio(e.target); });
    document.addEventListener("change", e => {
      const el = e.target; if (el.closest && el.closest("#ro-editor")) return editorCambio(el);
      if (el.id === "ro-alias") { const so = social(); so.alias = el.value.trim().slice(0, 20); guardarSocial(so); return; }
      if (el.id === "ro-pmerg") { PM_ERG = el.checked; store.set(LS_PMERG, PM_ERG); return; }
      if (el.id === "ro-clas-t" || el.id === "ro-clas-r") { if (el.id === "ro-clas-t") CLAS.tipo = el.value; else CLAS.rueda = +el.value || 2105; store.set(LS_CLAS, CLAS); return pintarDisp(); }
      if (el.id === "ro-clasif" || el.id === "ro-real") { const so = social(); so[el.id === "ro-clasif" ? "clasif" : "real"] = el.checked; guardarSocial(so); return; } if (e.target.id === "ro-archivo" && e.target.files[0]) abrirArchivo(e.target.files[0]); if (el.id === "ro-gpx" && el.files[0]) { abrirGpx(el.files[0]); el.value = ""; } });
    document.addEventListener("keydown", e => { const b = e.target.closest && e.target.closest("[role=tab]"); if (!b || !/^Arrow(Left|Right)$/.test(e.key)) return; const L = [...document.querySelectorAll("[data-tab]")], n = L[(L.indexOf(b) + (e.key === "ArrowRight" ? 1 : -1) + L.length) % L.length]; n.focus(); abrirTab(n.dataset.tab, true); });
    document.addEventListener("keydown", e => {
      if ($("ro-ride").hidden || /input|select|textarea/i.test(e.target.tagName)) return;
      if (e.code === "Space") { e.preventDefault(); pausar(); }
      else if (e.key === "Escape") { const c = $("rv-teclas"); if (c && !c.hidden) c.hidden = true; else salir(); }
      else if (e.key === "v" || e.key === "V") cambiarVoz();
      else if (e.key === "l" || e.key === "L") vuelta();
      else if (e.key === "?") ayuda();
      else if (e.key === "p" || e.key === "P") { const i = SUAVES.indexOf(suaveN()); store.set(LS_SUAVE, SUAVES[(i + 1) % SUAVES.length]); pintarSuave(); }
      else if ((e.key === "c" || e.key === "C") && USA3D) cambiarCam();
      else if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); ajustar(1); }
      else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); ajustar(-1); }
    });
    window.addEventListener("beforeunload", e => { if (S.corriendo) { guardarLocal(); e.preventDefault(); e.returnValue = ""; } });
    document.addEventListener("visibilitychange", async () => { if (document.visibilityState === "visible" && S.corriendo && !lock) { try { lock = await navigator.wakeLock.request("screen"); } catch (e) {} } });
    window.addEventListener("resize", () => { if (!$("ro-ride").hidden) dibujarPerfil(); if (!$("ro-fin").hidden && FIN) { dibujarFin(FIN.M); dibujarCad(FIN.M); } });
    ponerAlDia();
    /* la barra de abajo solo sale si el botón grande no se ve */
    if (window.IntersectionObserver) { const ve = new Map(), io = new IntersectionObserver(L => { L.forEach(e => ve.set(e.target, e.isIntersecting)); $("ro-barra").classList.toggle("tapada", [...ve.values()].some(Boolean)); }); [$("ro-empezar"), document.querySelector(".footer-bottom")].forEach(b => b && io.observe(b)); } else $("ro-barra").classList.remove("tapada");
    { const m = new URLSearchParams(location.search).get("meta"); if (m && MU && SES && !planActivo()) setTimeout(() => { abrirTab("entrenos"); const d = SES.PLANES.find(p => p.semanas.some(s => s.some(x => x.ruta === "meta"))); if (d) { configPlan(d.id, "pto-" + m); const c = $("ro-plan"); if (c) c.scrollIntoView({ block: "center" }); } }, 900); }
    $("rv-p-box").addEventListener("click", () => { const i = SUAVES.indexOf(suaveN()); store.set(LS_SUAVE, SUAVES[(i + 1) % SUAVES.length]); pintarSuave(); });
    pintarDisp(); cargarLista(); comprobarPro(); pintarNivel(); pintarPlanR(); traerProgreso(); cargar3d(); volverDeStrava();
    if (RV && vozOn) setTimeout(RV.antes, 1500);
    setInterval(tic, 1000);
    requestAnimationFrame(escena);
  }
  iniciar();
})();
