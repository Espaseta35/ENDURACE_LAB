/* ENDURACE LAB · Motor del plan hasta tu carrera.
   Solo hace cuentas: no toca la página. Entra lo que pide el formulario y salen todas las semanas con sus sesiones.
   plan.js lo pinta, lo guarda y lo envía al reloj.

   Es prudente a propósito:
   · La primera semana es lo que la persona ya entrena ahora.
   · Sube como mucho un 8 % por semana (15 min si entrena poco), y solo lo que haga falta para llegar a su tope.
   · Una semana de cada cuatro es de descarga (un 30 % menos).
   · Las series se limitan a una parte pequeña de los minutos de carrera de esa semana.
   · Nunca dos días duros de carrera seguidos.
   · Después de parar, se vuelve por debajo de donde se dejó y se recupera en 1 a 4 semanas, según lo que durara. */
(() => {
  /* ---------- Fechas (siempre a mediodía, para que el cambio de hora no mueva el día) ---------- */
  const dia = f => new Date(f + "T12:00:00");
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const masDias = (f, n) => { const d = dia(f); d.setDate(d.getDate() + n); return iso(d); };
  const dsem = f => (dia(f).getDay() + 6) % 7;                 /* 0 = lunes */
  const lunesDe = f => masDias(f, -dsem(f));
  const dif = (a, b) => Math.round((dia(b) - dia(a)) / 864e5); /* días de a hasta b */
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const r5 = m => Math.round(m / 5) * 5;
  const hm = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + String(m % 60).padStart(2, "0") : ""}` : `${m} min`;

  /* ---------- Carreras ----------
     F: semanas de puesta a punto, específico y desarrollo (las mismas fases que el calendario).
     pico: minutos por semana a los que tiene sentido llegar · base: minutos desde los que conviene partir
     sem: semanas recomendadas · max: a partir de ahí el plan empieza más tarde · dmin: días mínimos
     largo: tope de la sesión larga · meta: sesión larga que conviene alcanzar · frac: parte del tiempo de carrera */
  const CARR = {
    "5k": { n: "5K", un: "un 5K", km: 5, dep: "Run", cal: "corta", F: [1, 4, 6], pico: 300, base: 0, sem: 6, max: 16, dmin: 2, largo: 75, meta: 35, frac: 1 },
    "10k": { n: "10K", un: "un 10K", km: 10, dep: "Run", cal: "corta", F: [1, 4, 6], pico: 360, base: 60, sem: 8, max: 20, dmin: 2, largo: 90, meta: 55, frac: .9 },
    media: { n: "Media maratón", un: "una media maratón", km: 21.0975, dep: "Run", cal: "media", F: [2, 5, 7], pico: 450, base: 120, sem: 10, max: 24, dmin: 3, largo: 120, meta: 85, frac: .72 },
    maraton: { n: "Maratón", un: "un maratón", km: 42.195, dep: "Run", cal: "maraton", F: [3, 6, 8], pico: 600, base: 180, sem: 16, max: 30, dmin: 3, largo: 150, meta: 130, frac: .55 },
    sprint: { n: "Triatlón sprint", un: "un triatlón sprint", dep: "Tri", cal: "otra", F: [2, 5, 7], pico: 420, base: 90, sem: 8, max: 20, dmin: 3, largo: 100, largoR: 60, meta: 60, bl: 1.9, rl: 1.2, ext: 1, tr: 10, blo: [3, 8, "95", "100"] },
    olimpico: { n: "Triatlón olímpico", un: "un triatlón olímpico", dep: "Tri", cal: "otra", F: [2, 5, 7], pico: 540, base: 180, sem: 12, max: 24, dmin: 4, largo: 150, largoR: 80, meta: 90, bl: 2.4, rl: 1.4, ext: 2, tr: 15, blo: [3, 12, "88", "93"] },
    h70: { n: "Medio Ironman", un: "un medio Ironman", dep: "Tri", cal: "h70", F: [2, 6, 8], pico: 720, base: 300, sem: 16, max: 30, dmin: 4, largo: 240, largoR: 105, meta: 165, bl: 3, rl: 1.5, ext: 3, tr: 20, blo: [3, 20, "76", "83"] },
    im: { n: "Ironman", un: "un Ironman", dep: "Tri", cal: "im", F: [3, 8, 10], pico: 960, base: 480, sem: 24, max: 36, dmin: 5, largo: 330, largoR: 150, meta: 270, bl: 3.6, rl: 1.8, ext: 3, tr: 25, blo: [3, 30, "68", "74"] },
    fondo: { n: "Marcha en bici", un: "una marcha en bici", dep: "Ride", cal: "otra", F: [2, 5, 7], pico: 600, base: 150, sem: 10, max: 24, dmin: 2, largo: 300, meta: 150, blo: [3, 15, "76", "85"] },
  };
  const NFASE = ["Base", "Desarrollo", "Específico", "Puesta a punto"];

  /* ---------- Sesiones ---------- */
  const P = (tipo, dt, dv, tt, ta, tb = "") => ({ k: "paso", tipo, dt, dv, tt, ta, tb });
  const R = (n, ...pasos) => ({ k: "rep", n, pasos });
  const E = (s, tipo = "rodaje") => P(tipo, "time", s, "rit", "E");
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const PARA = {
    rectas: ["Un rodaje suave que acaba con unas cuantas rectas de 20 segundos. Despiertan las piernas y mejoran tu técnica sin cansarte.", "Suave todo el rato, 3 de 10. En las rectas, rápido y suelto, sin esprintar.", "Recupera trotando hasta que respires tranquilo antes de la siguiente."],
    ritmo: ["Bloques al ritmo que quieres llevar el día de la carrera. Sirven para que ese ritmo te salga solo.", "7 de 10. Tiene que parecerte controlado, sobre todo en el primer bloque.", "Clava el ritmo: ni más deprisa ni más despacio. Prueba aquí las zapatillas y lo que vas a tomar."],
    transicion: ["Correr nada más bajar de la bici. Las piernas pesan al principio y se aprende a encontrar el paso.", "Raro los primeros minutos y cómodo después, 4 de 10.", "Cámbiate rápido y empieza más despacio de lo que te pide el cuerpo."],
    salida: ["La salida larga construye el fondo: aguantar horas gastando poco y comiendo bien.", "Cómodo, 4 de 10. Si hay bloques a ritmo de carrera, 6 de 10.", "Come y bebe como en la carrera, desde los primeros 20 minutos."],
    fuerza: ["Fuerza corta para correr con más economía: el mismo ritmo te cuesta menos.", "Las dos últimas repeticiones cuestan, pero la técnica no se rompe.", "Si coincide con un día de series, haz la fuerza después, nunca antes."],
    carrera: ["El día para el que has entrenado.", "Sal más despacio de lo que te pide el cuerpo.", "Nada nuevo: ni zapatillas, ni ropa, ni geles."],
  };
  /* Repeticiones posibles: [minutos de trabajo, series, minutos de cada una] */
  const UMB = [[12, 3, 4], [15, 3, 5], [18, 3, 6], [20, 4, 5], [24, 3, 8], [30, 3, 10], [36, 3, 12], [40, 4, 10]];
  const VO2 = [[8, 4, 2], [12, 4, 3], [15, 5, 3], [18, 6, 3], [20, 5, 4], [24, 6, 4]];
  const MAR = [[20, 2, 10], [30, 2, 15], [40, 2, 20], [45, 3, 15], [60, 3, 20]];
  /* Correr y caminar para quien empieza de cero: series, segundos corriendo, segundos caminando */
  const CACO = [[8, 60, 90], [6, 120, 90], [5, 180, 90], [4, 300, 120], [3, 420, 120], [2, 720, 120], [2, 900, 60]];

  const elige = (L, tot, cabe) => { let m = L[0]; for (const x of L) if (x[0] <= tot + .5 && cabe(x)) m = x; return m; };
  /* Calentamiento + parte principal + calma, hasta sumar los minutos previstos */
  function monta(min, bloque, mBloque) {
    let total = r5(Math.max(min, mBloque + 18)); if (total - mBloque < 18) total += 5;
    const cal = lim(Math.round((total - mBloque) * .6), 10, 25), calma = total - mBloque - cal;
    return { min: total, pasos: [E(cal * 60, "cal"), bloque, E(Math.round(calma) * 60, "calma")] };
  }
  const Ses = {
    suave: m => ({ tipo: "suave", nombre: `Rodaje suave ${hm(m)}`, min: m, pasos: [E(m * 60)] }),
    rectas: (m, x) => { const n = x.niv ? 6 : 4; return { tipo: "rectas", nombre: `Rodaje ${hm(m)} + ${n} rectas`, min: m, pasos: [E((m - n) * 60), R(n, P("trab", "time", 20, "rit", "R"), E(40, "rec"))] }; },
    umbral: (m, x) => { const [, n, b] = elige(UMB, lim(x.vRun * .12, 12, [20, 30, 40][x.niv]), y => y[1] * (y[2] + 1.5) + 18 <= m + 5);
      return { tipo: "umbral", nombre: `Umbral ${n} × ${b} min`, ...monta(m, R(n, P("trab", "time", b * 60, "rit", "T"), E(90, "rec")), n * (b + 1.5)) }; },
    vo2: (m, x) => { const [, n, b] = elige(VO2, lim(x.vRun * .08, 8, [12, 18, 24][x.niv]), y => y[1] * (y[2] + (y[2] === 2 ? 1.5 : y[2] - 1)) + 18 <= m + 5), rec = b === 2 ? 90 : (b - 1) * 60;
      return { tipo: "largas", nombre: `Series ${n} × ${b} min`, ...monta(m, R(n, P("trab", "time", b * 60, "rit", "I"), E(rec, "rec")), n * (b + rec / 60)) }; },
    cortas: (m, x) => { const d = x.niv === 0 ? 200 : 400, r = (x.rit.R || 250) * d / 1000, rec = d === 200 ? 90 : 120, n = lim(Math.round(lim(x.vRun * .05, 4, 12) * 60 / r), 5, d === 200 ? 10 : 10);
      return { tipo: "cortas", nombre: `Series ${n} × ${d} m`, ...monta(m, R(n, P("trab", "dist", d, "rit", "R"), E(rec, "rec")), n * (r + rec) / 60) }; },
    ritmo: (m, x) => {
      const k = x.k, sin = !x.rit.p10;
      if (k === "maraton" || k === "h70" || k === "im") {
        const [, n, b] = elige(MAR, lim(x.vRun * .22, 20, x.corto ? 20 : 60), y => y[1] * (y[2] + 3) + 18 <= m + 5);
        return { tipo: "ritmo", nombre: k === "maraton" ? `Ritmo de maratón ${n} × ${b} min` : `Ritmo de carrera ${n} × ${b} min`, ...monta(m, R(n, P("trab", "time", b * 60, "rit", "M"), E(180, "rec")), n * (b + 3)) };
      }
      const [km, p, nom, parte, tope] = k === "5k" ? [1, x.rit.p5 || 280, "5K", .1, 5] : k === "10k" ? [x.niv ? 2 : 1, x.rit.p10 || 290, "10K", .13, x.niv ? 4 : 6] : [x.niv ? 3 : 2, x.rit.p21 || 305, "media", .18, 4];
      const rec = km === 1 ? 90 : 120, tot = lim(x.vRun * parte, km * p / 60 * 2, x.corto ? km * p / 60 * 2 : 50);
      const n = lim(Math.min(Math.round(tot * 60 / (km * p)), Math.floor((m + 5 - 18) * 60 / (km * p + rec))), 2, tope);
      const obj = sin ? P("trab", "dist", km * 1000, "rit", k === "5k" ? "I" : "T") : P("trab", "dist", km * 1000, "ritx", mmss(p + 3), mmss(p - 3));
      return { tipo: "ritmo", nombre: `Ritmo de ${nom} ${n} × ${km} km`, ...monta(m, R(n, obj, E(rec, "rec")), n * (km * p + rec) / 60) };
    },
    largo: (m, x) => { const cola = x.cola ? lim(r5(m * x.cola), 10, 40) : 0;
      return { tipo: "largo", nombre: `Tirada larga ${hm(m)}${cola ? " con final a ritmo maratón" : ""}`, min: m, pasos: cola ? [E((m - cola) * 60), P("trab", "time", cola * 60, "rit", "M")] : [E(m * 60)] }; },
    caco: (et, mas = 0) => { const [n0, c, a] = CACO[lim(et, 0, CACO.length - 1)], n = n0 + mas;
      return { tipo: "empezar", nombre: `Correr y caminar ${n} × ${c / 60} min`, min: Math.round(10 + n * (c + a) / 60), pasos: [P("andar", "time", 300, "zhr", "1"), R(n, P("correr", "time", c, "zhr", "2"), P("andar", "time", a, "zhr", "1")), P("andar", "time", 300, "zhr", "1")] }; },
    transicion: m => ({ tipo: "transicion", nombre: `Correr al bajar de la bici ${m} min`, min: m, pasos: [E(m * 60)] }),
    /* Salida larga en bici: en Z2 y, cerca de la carrera, con bloques a su ritmo */
    salida: (m, x) => {
      const [n, b, lo, hi] = x.C.blo, con = x.bloques && n * (b + 5) <= m * .55;
      const fin = con ? m - 15 - n * (b + 5) : 0;
      return { dep: "Ride", tipo: "salida", nombre: `Salida larga ${hm(m)}${con ? ` con ${n} × ${b} min a ritmo de carrera` : ""}`, min: m,
        pasos: con ? [P("rodaje", "time", fin * 60, "zw", "2"), R(n, P("trab", "time", b * 60, "ftp", lo, hi), P("rec", "time", 300, "zw", "2")), P("calma", "time", 900, "zw", "1")] : [P("rodaje", "time", m * 60, "zw", "2")] };
    },
  };

  /* Reparte los minutos de la semana según el peso de cada sesión, respetando mínimos y máximos */
  function reparte(V, L) {
    const libres = new Set(L); let queda = V;
    for (let v = 0; v < 8 && libres.size; v++) {
      const W = [...libres].reduce((t, x) => t + x.w, 0); let cambio = false;
      for (const x of [...libres]) {
        const m = queda * x.w / W;
        if (m < x.lo) { x.min = x.lo; } else if (m > x.hi) { x.min = x.hi; } else continue;
        libres.delete(x); cambio = true;
      }
      if (cambio) { queda = Math.max(0, V - L.filter(x => !libres.has(x)).reduce((t, x) => t + x.min, 0)); continue; }
      for (const x of libres) x.min = queda * x.w / W;
      break;
    }
    L.forEach(x => { x.min = Math.max(15, r5(x.min || x.lo)); });
    return L;
  }

  /* ---------- Colocar las sesiones en los días ----------
     Prueba todas las combinaciones (son pocas) y se queda con la que mejor separa los días duros. */
  function coloca(ses, dias, o) {
    const uso = Array.from({ length: 7 }, () => null); (o.fijas || []).forEach(x => { if (!uso[x.d] || x.dura > uso[x.d].dura) uso[x.d] = x; });
    const L = ses.slice(0, dias.length);
    const propio = (x, d) => (x.largo && o.pref != null && d !== o.pref ? 60 + Math.abs(d - o.pref) : 0) + (o.pronto && o.pronto(d, x) ? 500 : 0) + (d < 5 && x.min > 75 ? (x.min - 75) / 15 : 0) + (o.previo && o.previo[x.rol] != null && o.previo[x.rol] !== d ? 3 : 0);
    const vecinos = () => { let c = 0;
      for (let d = 0; d < 7; d++) { const a = uso[d], b = uso[(d + 1) % 7]; if (!a || !b) continue;
        if (a.dura >= 2 && b.dura >= 2) c += a.dep === "Run" && b.dep === "Run" ? 24 : 9;
        else if (a.dura + b.dura >= 2.8) c += 2;
        if (o.tri && a.dep === b.dep) c += a.dep === "Run" ? 3 : 1.5; }
      return c; };
    let mejor = null, cm = Infinity;
    const rec = (k, c) => {
      if (c >= cm) return;
      if (k === L.length) { const t = c + vecinos(); if (t < cm - 1e-9) { cm = t; mejor = L.map(x => x._d); } return; }
      for (const d of dias) if (!uso[d]) { uso[d] = L[k]; L[k]._d = d; rec(k + 1, c + propio(L[k], d)); uso[d] = null; }
    };
    rec(0, 0);
    L.forEach((x, i) => { x.d = mejor ? mejor[i] : dias[i]; delete x._d; });
    return L;
  }
  /* Segunda sesión del día (nadar además de correr, la transición o la fuerza) */
  function acopla(x, L, dias, o = {}) {
    let md = null, cm = Infinity;
    for (const d of dias) {
      const hoy = L.filter(y => y.d === d), man = L.filter(y => y.d === (d + 1) % 7), ay = L.filter(y => y.d === (d + 6) % 7);
      let c = hoy.reduce((t, y) => t + y.min, 0) / 30 + (hoy.some(y => y.dep === x.dep) ? 8 : 0) + (hoy.some(y => y.largo) ? 6 : 0) + hoy.length * 1.5;
      if (x.dep === "fza") c = (hoy.some(y => y.largo) ? 12 : 0) + (man.some(y => y.dura >= 2) ? 6 : 0) + (man.some(y => y.largo) ? 4 : 0) + (hoy.some(y => y.dura >= 2 && !y.largo) ? -1 : 0) + (hoy.length > 1 ? 3 : 0) + (hoy.some(y => y.dep === "fza") ? 40 : 0) + ([...man, ...ay].some(y => y.dep === "fza") ? 9 : 0);
      else if (x.dura >= 2) c += (hoy.some(y => y.dura >= 2) ? 6 : 0) + ([...man, ...ay].some(y => y.dura >= 2) ? 4 : 0);
      if (o.previo && o.previo[x.rol] === d) c -= 1.5;
      if (c < cm) { cm = c; md = d; }
    }
    if (md == null || (x.dep === "fza" && cm >= 12)) return false;   /* mejor sin fuerza que el día de la sesión larga */
    x.d = md; L.push(x); return true;
  }

  /* ---------- Qué sesiones tocan ---------- */
  /* Calidad de carrera por fase: [principal, segunda]; se van alternando por semanas */
  const CAL = {
    "5k": [[["umbral", "cortas"], ["rectas"]], [["vo2"], ["umbral"]], [["ritmo", "vo2"], ["cortas", "umbral"]], [["ritmo"], ["rectas"]]],
    "10k": [[["umbral", "cortas"], ["rectas"]], [["vo2", "umbral"], ["cortas", "rectas"]], [["ritmo", "vo2"], ["umbral", "cortas"]], [["ritmo"], ["rectas"]]],
    media: [[["umbral", "cortas"], ["rectas"]], [["umbral", "vo2"], ["cortas", "rectas"]], [["ritmo", "umbral"], ["cortas", "rectas"]], [["ritmo"], ["rectas"]]],   /* la larga con final rápido solo cae en semanas sin segundas series */
    maraton: [[["umbral", "cortas"], ["rectas"]], [["umbral", "vo2"], ["rectas"]], [["ritmo", "umbral"], ["rectas"]], [["ritmo"], ["rectas"]]],
    sprint: [[["rectas", "cortas"]], [["umbral", "vo2"]], [["umbral", "vo2"]], [["umbral"]]],
    olimpico: [[["rectas", "umbral"]], [["umbral", "vo2"]], [["umbral", "vo2"]], [["umbral"]]],
    h70: [[["rectas", "umbral"]], [["umbral", "vo2"]], [["ritmo", "umbral"]], [["ritmo"]]],
    im: [[["rectas", "umbral"]], [["umbral"]], [["ritmo", "umbral"]], [["ritmo"]]],
  };
  const DURA = { suave: 0, rectas: .5, umbral: 2, vo2: 2, cortas: 2, ritmo: 2, largo: 2, caco: 1 };

  function sesiones(s, x) {
    const { C, k, nD } = x, { V, fase, tipo, i, niv } = s, desc = tipo === "descarga", de = L => L[s.cuenta % L.length];   /* cuenta: semanas de carga dentro de la fase */
    const arranque = i === 0 && niv < 2;
    let L = [];
    if (C.dep === "Run") {
      const n = lim(Math.round(V / (V < 200 ? 28 : 35)), 2, Math.min(nD, 6)), cal = CAL[k][fase];
      const qa = s.suave || desc || arranque || x.cero ? "rectas" : de(cal[0]), qb = fase >= 1 && fase < 3 && niv >= 1 && !x.cero && !desc && !s.suave && V >= 200 ? de(cal[1] || ["rectas"]) : i % 2 ? "rectas" : "suave";
      const pesoL = { "5k": 1.35, "10k": 1.5, media: 1.75, maraton: [1.8, 2, 2.3, 1.6][fase] }[k] * (n >= 5 ? 1.1 : 1);
      L = [{ rol: "largo", que: "largo", largo: true, w: pesoL, lo: 25, hi: C.largo }, { rol: "qa", que: qa, w: 1.15, lo: 25, hi: 70 }, { rol: "s1", que: "suave", w: 1, lo: 20, hi: 75 },
        { rol: "qb", que: qb, w: DURA[qb] >= 2 ? 1.1 : 1, lo: 20, hi: 65 }, { rol: "s2", que: "suave", w: .95, lo: 20, hi: 75 }, { rol: "s3", que: "suave", w: .9, lo: 20, hi: 70 }].slice(0, n);
      L.forEach((y, p) => { y.dep = "Run"; y.prio = p; });
      reparte(V, L);
      /* La tirada larga no puede crecer de golpe aunque cambie el reparto */
      if (s.topeL && L[0].min > s.topeL) { const sobra = L[0].min - s.topeL; L[0].min = r5(s.topeL); const S = L.filter(y => y.que === "suave" || y.que === "rectas"); S.forEach(y => { y.min = r5(Math.min(y.hi, y.min + sobra / S.length)); }); }
    } else if (C.dep === "Ride") {
      const n = lim(Math.round(V / 45), 2, Math.min(nD, 6)), dos = fase >= 1 && fase < 3 && niv >= 1 && !desc && !s.suave;
      const qa = s.suave || desc || arranque ? "resist" : de([["tempo"], ["umbral", "tempo"], ["umbral", "vo2"], ["tempo"]][fase]), qb = dos ? ["", "vo2", "tempo"][fase] || "resist" : "resist";
      L = [{ rol: "bl", que: "salida", largo: true, w: 2.4, lo: 45, hi: C.largo, dura: 1.8 }, { rol: "bq", que: qa, w: 1.1, lo: 40, hi: qa === "vo2" ? 60 : 90, dura: qa === "resist" ? .5 : 2 }, { rol: "bm", que: "resist", w: 1.2, lo: 35, hi: 120, dura: .5 },
        { rol: "bq2", que: qb, w: 1, lo: 40, hi: qb === "vo2" ? 60 : 90, dura: qb === "resist" ? .5 : 2 }, { rol: "bs", que: "suave", w: .7, lo: 30, hi: 45, dura: 0 }, { rol: "bm2", que: "resist", w: 1.1, lo: 40, hi: 120, dura: .5 }].slice(0, n);
      L.forEach((y, p) => { y.dep = "Ride"; y.prio = p; });
      reparte(V, L);
      if (s.topeL && L[0].min > s.topeL) L[0].min = r5(s.topeL);
    } else {
      const nM = Math.min(nD, 6), media = V / nM, ext = Math.min(C.ext, media > 110 ? 3 : media > 90 ? 2 : media > 72 ? 1 : 0), n = lim(Math.min(nM + ext, Math.round(V / (desc ? 38 : 32))), 3, 9);
      const rq = s.suave || desc || arranque || x.cero ? "rectas" : de(CAL[k][fase][0]), bq = s.suave || desc || arranque ? "resist" : de([["tempo"], ["umbral", "vo2"], k === "h70" || k === "im" ? ["tempo", "umbral"] : ["umbral", "vo2"], ["tempo"]][fase]);
      const s1 = s.suave || desc ? "aerob" : ["tecnica", "css", "css", "veloc"][fase], s2 = ["aerob", "aerob", "abiertas", "aerob"][fase];
      const uno = n === 3 ? (i % 2 && fase > 0 ? "rq" : "rl") : null;
      L = [{ rol: "bl", dep: "Ride", que: "salida", largo: true, w: C.bl, lo: 40, hi: C.largo, dura: 1.8 }, uno === "rq" ? null : { rol: "rl", dep: "Run", que: "largo", w: C.rl, lo: 25, hi: C.largoR, dura: 2 }, uno === "rq" ? { rol: "rq", dep: "Run", que: rq, w: 1.1, lo: 25, hi: 60, dura: DURA[rq] } : null,
        { rol: "s1", dep: "Swim", que: s1, w: .9, lo: 25, hi: 65, dura: .8 }, uno ? null : { rol: "rq", dep: "Run", que: rq, w: 1, lo: 25, hi: 60, dura: DURA[rq] }, { rol: "s2", dep: "Swim", que: s2, w: .9, lo: 25, hi: 70, dura: .5 },
        { rol: "bq", dep: "Ride", que: bq, w: 1.2, lo: 40, hi: bq === "vo2" ? 60 : 80, dura: bq === "resist" ? .5 : 2 }, { rol: "rs", dep: "Run", que: "suave", w: .8, lo: 20, hi: 50, dura: 0 }, { rol: "s3", dep: "Swim", que: "tecnica", w: .7, lo: 25, hi: 50, dura: .5 }, { rol: "bm", dep: "Ride", que: "resist", w: 1.4, lo: 45, hi: 120, dura: .5 }].filter(Boolean).slice(0, n);
      L.forEach((y, p) => { y.prio = p; y.extra = p >= nM; });
      reparte(V, L);
      const rl = L.find(y => y.rol === "rl"); if (rl && s.topeR && rl.min > s.topeR) rl.min = r5(s.topeR);
      if (s.topeL && L[0].min > s.topeL) L[0].min = r5(s.topeL);
    }
    L.forEach(y => { if (y.dura == null) y.dura = DURA[y.que] ?? 0; });
    return L;
  }

  /* Pone nombre y pasos a cada sesión, una vez que se sabe qué día y cuántos minutos */
  function viste(y, s, x) {
    const vRun = s.vRun || s.V, ctx = { rit: x.rit, niv: s.niv, k: x.k, C: x.C, vRun, corto: s.tipo === "puesta", cola: 0, bloques: false };
    let o;
    if (y.dep === "Run") {
      if (x.cero && s.etapa < CACO.length && y.que !== "transicion") o = Ses.caco(s.etapa, y.que === "largo" ? 1 : 0);
      else {
        if (y.que === "largo" && s.tipo === "carga" && !s.suave && s.niv >= 1 && (x.k === "media" || x.k === "maraton") && s.fase >= 1) ctx.cola = s.cuenta % 2 ? (s.fase === 1 ? .12 : .25) : 0;
        o = y.hecha && y.hecha.que === y.que && !y._suave ? y.hecha.o : (Ses[y.que] || Ses.suave)(y.min, ctx);
      }
    } else if (y.que === "salida") { ctx.bloques = s.fase === 2 && s.tipo === "carga" && !s.suave && s.cuenta % 2 === 0; o = Ses.salida(y.min, ctx); }
    else o = { tipo: y.que, nombre: "", min: y.min, pasos: null };   /* natación y bici de calidad: las monta el editor */
    return { rol: y.rol, dep: y.dep, d: y.d, dura: y.dura, prio: y.prio, largo: !!y.largo, clave: y.dura >= 1.8, nivel: s.niv, que: y.que, ...o };
  }

  /* Unas series necesitan un mínimo de minutos: lo que pidan de más sale de los rodajes, para que la semana no crezca */
  function cuadra(L, s, x) {
    let sobra = 0;
    L.forEach(y => { if (y.dep !== "Run" || y.que === "largo" || !(DURA[y.que] >= 2)) return; const o = viste({ ...y, d: 0 }, s, x); y.hecha = { que: y.que, o: { tipo: o.tipo, nombre: o.nombre, min: o.min, pasos: o.pasos } }; sobra += o.min - y.min; y.min = o.min; });
    const deja = [...L.filter(y => y.que === "suave" || y.que === "rectas" || y.que === "resist" || y.que === "aerob").sort((a, b) => b.min - a.min), ...L.filter(y => y.largo)];
    for (let v = 0; v < 12 && sobra >= 5; v++) for (const y of deja) if (sobra >= 5 && y.min - 5 >= (y.largo ? 30 : y.lo)) { y.min -= 5; sobra -= 5; }
  }

  /* ---------- Semana de la carrera ---------- */
  function semanaCarrera(s, x, dias, ayer) {   /* ayer: el domingo anterior hubo tirada larga o series, así que el lunes no se aprieta */
    const { C, conf } = x, dc = dsem(conf.f), antes = dias.filter(d => d < dc), L = [];
    const pon = (d, dep, que, min, rol, extra) => L.push({ rol, dep, que, min, d, dura: que === "ritmo" || que === "umbral" ? 1.5 : 0, prio: L.length, ...extra });
    const lejos = antes.filter(d => dc - d >= 3), cerca = antes.filter(d => dc - d === 2), vispera = antes.filter(d => dc - d === 1), corto = lim(r5(s.V * .28), 25, 40);
    const q = ayer && lejos[0] === 0 ? 1 : 0, ult = lejos[lejos.length - 1], resto = ult === lejos[q] ? lejos[0] : ult;
    if (C.dep === "Run") {
      if (lejos.length) pon(lejos[q] ?? lejos[0], "Run", x.cero ? "suave" : lejos[q] == null ? "rectas" : "ritmo", corto + 5, "qa");
      if (lejos.length > 1) pon(resto, "Run", "suave", corto, "s1");
      if (cerca.length && lejos.length < 2) pon(cerca[0], "Run", "suave", 25, "s2");
      if (vispera.length && antes.length > 2 && !x.cero) pon(vispera[0], "Run", "rectas", 20, "s3");
    } else if (C.dep === "Ride") {
      if (lejos.length) pon(lejos[q] ?? lejos[0], "Ride", lejos[q] == null ? "resist" : "tempo", 50, "bq");
      if (lejos.length > 1) pon(resto, "Ride", "resist", 50, "bm");
      if (vispera.length) pon(vispera[0], "Ride", "suave", 30, "bs");
    } else {
      const orden = [["Run", "rectas", 30, "rq"], ["Swim", "aerob", 30, "s1"], ["Ride", "resist", 45, "bq"], ["Run", "suave", 20, "rs"]];
      antes.filter(d => dc - d >= 2).slice(0, 4).forEach((d, i) => pon(d, orden[i][0], orden[i][1], orden[i][2], orden[i][3]));
      if (vispera.length && antes.length > 3) pon(vispera[0], "Swim", "aerob", 20, "s2");
    }
    return L;
  }

  /* ---------- El plan ---------- */
  /* Cuánto se vuelve después de parar: el cuerpo pierde poco en una semana y bastante en un mes */
  const vuelta = (dias, malo) => malo ? (dias <= 3 ? .9 : dias <= 7 ? .75 : dias <= 14 ? .6 : .5) : dias <= 3 ? 1 : dias <= 7 ? .9 : dias <= 14 ? .75 : dias <= 21 ? .65 : .55;
  const semVuelta = dias => dias <= 3 ? 1 : dias <= 7 ? 2 : dias <= 14 ? 3 : 4;

  function crear(conf, rit) {
    const C = CARR[conf.k], dias = [...new Set(conf.dias || [])].filter(d => d >= 0 && d < 7).sort((a, b) => a - b);
    const sal = { conf, C, semanas: [], avisos: [], error: "" };
    if (!C || !/^\d{4}-\d{2}-\d{2}$/.test(conf.f || "")) { sal.error = "falta"; return sal; }
    if (dias.length < C.dmin) { sal.error = "dias"; return sal; }
    const fin = lunesDe(conf.f), desde = conf.desde || conf.ini; let ini = lunesDe(conf.ini);
    let N = dif(ini, fin) / 7 + 1;
    if (N < 1 || conf.f < desde) { sal.error = "fecha"; return sal; }
    if (N > C.max) { ini = masDias(fin, -7 * (C.max - 1)); N = C.max; sal.tarde = true; }
    sal.ini = ini; sal.N = N;
    const x = { C, k: conf.k, conf, rit: rit || {}, nD: dias.length, cero: C.dep !== "Ride" && conf.ahora < (C.dep === "Tri" ? 90 : 60), pref: dias.includes(conf.largo) ? conf.largo : dias[dias.length - 1] };
    const [t0, e0, b0] = C.F, t = N >= t0 + e0 ? t0 : N >= 6 ? Math.min(2, t0) : 1, cargaN = Math.max(0, N - t);
    /* Lo que cabe de verdad en sus días: sin esto, la descarga se calcularía sobre minutos que no existen */
    const topes = C.dep === "Run" ? [C.largo, 70, 75, 65, 75, 70].slice(0, dias.length) : C.dep === "Ride" ? [C.largo, 90, 120, 90, 45, 120].slice(0, dias.length) : [C.largo, C.largoR, 65, 60, 70, 80, 50, 50, 120].slice(0, Math.min(dias.length, 6) + C.ext);
    const techo = Math.max(75, Math.min(conf.max, Math.max(C.pico, conf.ahora), topes.reduce((q, y) => q + y, 0) * .95)), v0 = Math.min(techo, Math.max(conf.ahora, C.dep === "Tri" ? 110 : x.cero ? 90 : 75));
    /* Descargas: contando hacia atrás desde la puesta a punto, una de cada cuatro */
    const descarga = new Set(); for (let j = 3; j < cargaN; j += 4) { let i = cargaN - 1 - j; if (i === 1) i = 2; if (i >= 2 && !(x.cero && i < 8)) descarga.add(i); }
    let g = 0, lineal = 0, previa = 0, previaL = 0, pasoV = 15;
    const reparteSubida = (v, pasos) => { const p = Math.max(1, pasos); g = lim(Math.pow(techo / v, 1 / p) - 1, 0, .08); lineal = Math.min(15, Math.max(0, (techo - v) / p)); };
    reparteSubida(v0, cargaN - descarga.size - 3);
    /* Quien empieza de cero no suma minutos mientras alterna correr y caminar: primero cambia el reparto */
    const sube = v => previa && v < previa - 2 ? Math.min(previa, v + pasoV)   /* recuperar lo que ya se entrenaba antes de parar */
      : x.cero && C.dep === "Run" && etapa < CACO.length ? v : Math.min(techo, v < 180 ? v + Math.max(lineal, x.cero ? 10 : 0) : v * (1 + g));
    const ev = (conf.ev || []).slice().sort((a, b) => (a.c || a.f || a.a).localeCompare(b.c || b.f || b.a));
    if (desde > ini) ev.unshift({ t: "fuera", a: ini, b: masDias(desde, -1), c: ini, m: "inicio" });
    let etapa = 0, carga = v0, primera = true, seguidas = 0, topeL = null, topeR = null, previo = {}, suaveHasta = "", ultDuro = null, ultLargo = "", faseAnt = -1, cuenta = 0;

    for (let i = 0; i < N; i++) {
      const lun = masDias(ini, 7 * i), dom = masDias(lun, 6), quedan = N - 1 - i;
      const fase = quedan < t ? 3 : quedan < t + e0 ? 2 : quedan < t + e0 + b0 ? 1 : 0;
      const s = { i, ini: lun, fin: dom, fase, etapa, ses: [], caidas: [], topeL, topeR };
      const evs = ev.filter(e => e.t === "no" ? e.f >= lun && e.f <= dom : e.t === "fuera" && e.a <= dom && e.b >= lun);
      if (quedan === 0) { s.tipo = "carrera"; s.V = carga * .42; }
      else if (quedan < t) { s.tipo = "puesta"; s.V = carga * (t === 3 ? [0, .6, .78] : [0, .65])[quedan]; }
      else if ((descarga.has(i) && seguidas >= 2) || seguidas >= 4 && !(x.cero && i < 8)) { s.tipo = "descarga"; s.V = carga * .7; }
      else { s.tipo = "carga"; if (!primera && !s.repite) carga = sube(carga); s.V = carga; }
      s.V = Math.max(60, s.V); s.niv = x.cero && etapa < 10 ? 0 : s.V < 150 ? 0 : s.V < (C.dep === "Run" ? 330 : 420) ? 1 : 2; s.suave = suaveHasta >= lun && suaveHasta >= dom;

      if (fase !== faseAnt) { faseAnt = fase; cuenta = 0; } s.cuenta = cuenta; if (s.tipo === "carga") cuenta++;

      /* Qué toca y qué día */
      let L;
      const domingo = masDias(lun, -1), ayer = ultDuro === domingo || ultLargo === domingo;
      if (s.tipo === "carrera") L = semanaCarrera(s, x, dias, ayer);
      else {
        L = sesiones(s, x); s.vRun = C.dep === "Run" ? s.V : Math.max(60, L.filter(y => y.dep === "Run").reduce((q, y) => q + y.min, 0)); if (!x.cero) cuadra(L, s, x);
        const pr = L.filter(y => !y.extra), ex = L.filter(y => y.extra);
        coloca(pr, dias, { pref: x.pref, previo, tri: C.dep === "Tri", fijas: [] });
        L = pr; ex.forEach(y => acopla(y, L, dias, { previo }));
      }
      /* Nunca dos días duros de carrera seguidos: si no hay hueco, la sesión de series pasa a ser suave */
      const calma = () => { for (let v = 0; v < 3; v++) for (const y of L) { if (y.dep !== "Run" || y.dura < 2 || y.que === "largo") continue;
        const duro = z => z !== y && z.dep === "Run" && z.dura >= 2;
        const d1 = L.some(z => duro(z) && Math.abs(z.d - y.d) <= 1), d0 = y.d === 0 && ultDuro === masDias(lun, -1) || y.d === 6 && (L.some(z => duro(z) && z.d === 0) || (C.dep === "Run" && x.pref === 0));
        if (d1 || d0) { y.que = "rectas"; y.dura = .5; } } };
      calma();
      if (s.tipo !== "carrera") L.forEach(y => { previo[y.rol] = y.d; });
      const runMin = L.filter(y => y.dep === "Run").reduce((q, y) => q + y.min, 0); s.vRun = C.dep === "Run" ? s.V : Math.max(60, runMin);
      const previsto = L.reduce((q, y) => q + y.min, 0) || 1;

      /* Lo que ha cambiado: días sin entrenar, viajes y enfermedades */
      const fuera = new Set();
      for (const e of evs) {
        const corte = e.c || e.f || e.a, off = [];
        for (let d = 0; d < 7; d++) { const f = masDias(lun, d); if (e.t === "no" ? f === e.f : f >= e.a && f <= e.b) off.push(d); }
        if (e.t === "fuera" && e.run) {   /* de viaje, pero se puede correr */
          L.filter(y => off.includes(y.d) && y.dep !== "Run").forEach(y => { s.caidas.push({ d: y.d, nombre: "", dep: y.dep, que: y.que }); if (L.some(z => z !== y && z.d === y.d && z.dep === "Run")) y._fuera = 1; else Object.assign(y, { dep: "Run", que: "suave", rol: "rv" + y.d, min: lim(r5(y.min * .5), 25, 45), dura: 0, largo: false }); });
          L = L.filter(y => !y._fuera); continue;
        }
        const solo = e.t === "no" && e.d; off.forEach(d => fuera.add(d));   /* si solo se cae un deporte, el otro de ese día se queda */
        const tocada = y => off.includes(y.d) && (!solo || y.dep === e.d);
        const libre = d => dias.includes(d) && !fuera.has(d) && masDias(lun, d) >= corte && !(s.tipo === "carrera" && d >= dsem(conf.f) - 1);
        const mueve = L.filter(tocada).filter(y => !y.extra && y.que !== "transicion"), caen = L.filter(tocada).filter(y => !mueve.includes(y));
        L = L.filter(y => !tocada(y));
        caen.forEach(y => s.caidas.push({ d: y.d, dep: y.dep, que: y.que, min: y.min }));
        /* Las que se quedan sin día compiten por los que quedan con las que aún no se han hecho */
        const fijas = L.filter(y => masDias(lun, y.d) < corte || y.extra || fuera.has(y.d)), pend = L.filter(y => !fijas.includes(y)), hueco = [0, 1, 2, 3, 4, 5, 6].filter(d => libre(d) && !fijas.some(y => y.d === d && !y.extra));
        const turno = y => y.prio + (mueve.includes(y) && y.dura < 1.5 ? 100 : 0);   /* una sesión suave que se pierde no le quita el sitio a nadie */
        const trasDuro = (y, d) => d === 0 && ultDuro === domingo && y.dep === "Run" && (y.dura >= 2 || y.que === "largo");   /* el domingo ya hubo carrera dura */
        const pronto = (d, y) => (y.largo && ultLargo && dif(ultLargo, masDias(lun, d)) < 5) || trasDuro(y, d);   /* la larga, al menos 5 días después de la anterior */
        const todas = [...mueve, ...pend].filter(y => { const no = (y.largo || y.que === "largo") && !hueco.some(d => !pronto(d, y)); if (no) s.caidas.push({ d: y.d, dep: y.dep, que: y.que, min: y.min }); return !no; }).sort((a, b) => turno(a) - turno(b)), entran = todas.slice(0, hueco.length), salen = todas.slice(hueco.length);
        if (mueve.length) {
          coloca(entran, hueco, { pref: x.pref, previo: Object.fromEntries(pend.map(y => [y.rol, y.d])), tri: C.dep === "Tri", fijas, pronto });
          L = [...fijas, ...entran];
        }
        salen.forEach(y => s.caidas.push({ d: y.d, dep: y.dep, que: y.que, min: y.min }));
        calma();
      }
      /* Vuelta suave: tantos días como duró la enfermedad (máximo 10), o 2 tras un viaje de 5 días o más */
      L.forEach(y => { const f = masDias(lun, y.d); if (suaveHasta && f <= suaveHasta) y._suave = 1; });
      for (const e of evs) if (e.t === "fuera" && !e.run && e.m !== "inicio" && e.b <= dom && (e.m === "malo" || dif(e.a, e.b) >= 4)) { const hasta = masDias(e.b, e.m === "malo" ? lim(dif(e.a, e.b) + 1, 2, 10) : 2); if (hasta > suaveHasta) suaveHasta = hasta; const v = vuelta(dif(e.a, e.b) + 1, e.m === "malo"); L.forEach(y => { const f = masDias(lun, y.d); if (f <= e.b) return; if (f <= hasta) y._suave = Math.min(.75, v); else y.min = Math.max(20, r5(y.min * v)); }); }
      L.forEach(y => { if (!y._suave) return; y.suavizada = y.dura >= 1.5; y.min = Math.max(20, r5(y.min * y._suave)); y.dura = 0;   /* las semanas siguientes ya vienen con menos minutos: ahí solo se quita la intensidad */
        y.que = y.dep === "Run" ? "suave" : y.dep === "Ride" ? (y.que === "salida" ? "salida" : "resist") : "aerob"; });

      /* Correr al bajar de la bici, en la fase específica */
      const bl = L.find(y => y.rol === "bl");
      if (C.tr && bl && fase === 2 && s.tipo === "carga" && !bl._suave && !x.cero && (s.cuenta % 2 === 0 || conf.k === "h70" || conf.k === "im")) {
        const rs = L.find(y => y.rol === "rs"), de = rs && rs.min - C.tr >= 20 ? rs : bl.min - C.tr >= 60 ? bl : null; if (de) de.min -= C.tr;   /* sale del rodaje suave o de la propia salida: la semana no crece */
        L.push({ rol: "tr", dep: "Run", que: "transicion", min: C.tr, d: bl.d, dura: 0, prio: 8 });
      }
      /* Fuerza: dos ratos cortos; uno en la puesta a punto y ninguno la semana de la carrera */
      const nF = s.tipo === "carrera" || evs.some(e => e.m === "malo") || s.suave ? 0 : s.tipo === "puesta" ? Math.min(1, conf.fuerza || 0) : conf.fuerza || 0;
      const dF = dias.filter(d => !fuera.has(d));
      for (let q = 0; q < nF && dF.length; q++) acopla({ rol: "f" + "ab"[q], dep: "fza", que: "fuerza", min: 20, dura: 0, prio: 20 + q }, L, dF, { previo });
      L.filter(y => y.dep === "fza").forEach(y => { previo[y.rol] = y.d; });

      s.ses = L.map(y => y.dep === "fza" ? { rol: y.rol, dep: "fza", d: y.d, dura: 0, prio: y.prio, clave: false, que: "fuerza", tipo: "fuerza", nombre: y.rol === "fa" ? "Fuerza A: pierna y core" : "Fuerza B: cadera y espalda", min: 20, pasos: null } : { ...viste(y, s, x), suavizada: !!y.suavizada });
      if (s.tipo === "carrera") s.ses.push({ rol: "carrera", dep: C.dep, d: dsem(conf.f), dura: 2, prio: -1, clave: true, que: "carrera", tipo: "carrera", nombre: conf.n || C.n, min: 0, pasos: null });
      s.ses.forEach(y => { y.f = masDias(lun, y.d); y.id = i + "-" + y.rol; });
      s.ses.sort((a, b) => a.d - b.d || (a.dep === "fza") - (b.dep === "fza") || (a.que === "transicion") - (b.que === "transicion") || a.prio - b.prio);
      s.min = s.ses.reduce((q, y) => q + y.min, 0); s.fuerza = s.ses.filter(y => y.dep === "fza").reduce((q, y) => q + y.min, 0);

      /* Lo que queda para la semana siguiente */
      const real = s.ses.filter(y => y.dep !== "fza" && y.que !== "transicion").reduce((q, y) => q + y.min, 0), hecho = Math.min(1, real / previsto);
      const parones = evs.filter(e => e.t === "fuera" && !e.run && e.m !== "inicio" && e.b <= dom && e.b >= lun), sigue = evs.some(e => e.t === "fuera" && !e.run && e.m !== "inicio" && e.b > dom);
      s.hecho = hecho; if (evs.some(e => e.m !== "inicio")) s.tocada = true;
      if (!s.ses.length) s.tipo = "fuera";
      if (parones.length) { const p = parones[parones.length - 1], nd = dif(p.a, p.b) + 1, f = vuelta(nd, p.m === "malo"); previa = Math.max(previa, carga); previaL = Math.max(previaL, topeL || 0); carga = Math.max(60, carga * f); pasoV = Math.max(15, (previa - carga) / semVuelta(nd)); if (dif(p.b, dom) >= 4) carga = Math.min(previa, carga + pasoV);   /* volvió a principios de semana: esa ya cuenta como la de vuelta */
        reparteSubida(previa, [...Array(Math.max(0, cargaN - 1 - i)).keys()].filter(j => !descarga.has(i + 1 + j)).length - semVuelta(nd) - 1); seguidas = 0; primera = true; if (f < .9) { etapa = Math.max(0, etapa - (f < .7 ? 2 : 1)); topeL = topeL && topeL * f; topeR = topeR && topeR * f; } s.parado = true; }
      else if (sigue) { seguidas = 0; primera = true; }
      else if (s.tipo === "carga") {
        seguidas++; primera = hecho < .67;   /* si se perdió un tercio de la semana, la siguiente no sube */
        if (hecho >= .6) etapa++;
        const l = s.ses.find(y => y.largo), rl = s.ses.find(y => y.rol === "rl");
        if (l) topeL = Math.max(topeL || 0, l.min + Math.max(10, l.min * (l.min < previaL ? .2 : .1))); if (rl) topeR = Math.max(topeR || 0, rl.min + 10);
      } else if (s.tipo === "descarga") { seguidas = 0; primera = false; if (x.cero && hecho >= .6) etapa++; }
      const lg = s.ses.find(y => y.largo); if (lg) ultLargo = lg.f;
      const ult = s.ses.filter(y => y.dep === "Run" && y.dura >= 2).pop(); ultDuro = ult ? ult.f : null;
      sal.semanas.push(s);
    }
    avisa(sal, x);
    return sal;
  }

  /* ---------- Avisos: lo que hay que saber antes de empezar ---------- */
  function avisa(sal, x) {
    const { conf, C, N, semanas } = sal, S = semanas.flatMap(s => s.ses), largo = Math.max(0, ...S.filter(y => y.largo).map(y => y.min));
    const tCarrera = C.dep === "Run" && x.rit.p10 ? C.km * (conf.k === "5k" ? x.rit.p5 : conf.k === "10k" ? x.rit.p10 : conf.k === "media" ? x.rit.p21 : x.rit.M) / 60 : 0;
    const meta = r5(tCarrera ? lim(tCarrera * C.frac, C.meta * .75, C.largo * .95) : C.meta);
    const V = semanas.filter(s => s.tipo === "carga").map(s => s.min - s.fuerza);
    Object.assign(sal, { largo, meta, tCarrera, inicio: semanas.length ? semanas[0].min - semanas[0].fuerza : 0, pico: V.length ? Math.max(...V) : 0, total: S.filter(y => y.que !== "carrera" && y.dep !== "fza").length });
    const corto = N < C.sem, lejos = largo < meta * .9;
    if ((conf.k === "maraton" || conf.k === "im" || conf.k === "h70" || conf.k === "media") && (conf.ahora < C.base * .5 || (lejos && largo < meta * .7))) sal.avisos.push({ n: 2, k: "nolo", meta, largo });
    else if (lejos) sal.avisos.push({ n: 2, k: "larga", meta, largo });
    else if (corto) sal.avisos.push({ n: 1, k: "semanas", sem: C.sem });
    else if (conf.ahora < C.base) sal.avisos.push({ n: 1, k: "base", base: C.base });
    if (sal.tarde) sal.avisos.push({ n: 0, k: "tarde", ini: sal.ini });
  }

  window.PlanMotor = { CARR, NFASE, PARA, crear, masDias, lunesDe, dsem, dif, iso, hm, r5 };
})();
