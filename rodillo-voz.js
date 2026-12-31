/* ENDURACE LAB · La voz del rodillo. Frases grabadas por piezas («Kilómetro 7,» + «en 4 minutos,» + «y 35.») que se unen al momento.
   voz/es.bin lleva todas las piezas seguidas (MP3) y voz/es.json, el orden: nombre, bytes y milisegundos de silencio que trae delante y detrás.
   Solo se baja el trozo que hace falta. Si algo falla, rodillo.js usa la voz del navegador. Solo en español.
   Las piezas se hacen en ~/endurace_taller/voz/rodillo (piezas.py, corta.py, empaqueta.py). */
(() => {
  const BASE = "/voz/es", V = 1, IDX = new Map(), CRU = new Map(), BUF = new Map();
  let ctx = null, lista = null, todo = null, turno = 0, fin = 0, cola = Promise.resolve(), sonando = [];
  const espera = (ms, x) => new Promise((ok, mal) => setTimeout(() => x ? mal(x) : ok(), ms));

  /* ---------- Bajar las piezas ---------- */
  const indice = () => lista || (lista = fetch(`${BASE}.json?v=${V}`).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { let a = 0; j.forEach(([id, n, d, f], i) => { IDX.set(id, { i, a, b: a + n, d: d / 1000, f: f / 1000 }); a += n; }); }).catch(e => { lista = null; throw e; }));
  const hay = id => IDX.has(id);
  async function tramo(a, b) {
    if (todo) return todo.slice(a, b);
    const r = await fetch(`${BASE}.bin?v=${V}`, { headers: { Range: `bytes=${a}-${b - 1}` } }); if (!r.ok) throw 0;
    const x = await r.arrayBuffer(); if (r.status === 206) return x;
    todo = x; return x.slice(a, b);   /* el servidor lo ha dado entero */
  }
  /* Baja las que falten; las que van seguidas en el archivo, juntas */
  function trae(ids) {
    const L = [...new Set(ids)].filter(id => hay(id) && !CRU.has(id)).map(id => ({ id, ...IDX.get(id) })).sort((a, b) => a.i - b.i), G = [];
    L.forEach(x => { const g = G[G.length - 1]; if (g && x.a - g[g.length - 1].b < 9000) g.push(x); else G.push([x]); });
    G.forEach(g => { const a = g[0].a, t = tramo(a, g[g.length - 1].b); g.forEach(x => { const p = t.then(z => z.slice(x.a - a, x.b - a)); CRU.set(x.id, p); p.catch(() => CRU.delete(x.id)); }); });
    return Promise.all(ids.filter(hay).map(id => CRU.get(id)));
  }
  const abre = x => new Promise((ok, mal) => { const p = ctx.decodeAudioData(x.slice(0), ok, mal); if (p && p.catch) p.catch(mal); });
  function pide(ids) {
    trae(ids).catch(() => {});
    return Promise.all(ids.filter(hay).map(id => { if (!BUF.has(id)) { const p = CRU.get(id).then(abre); BUF.set(id, p); p.catch(() => BUF.delete(id)); } return BUF.get(id); }));
  }

  /* ---------- Decir ---------- */
  function calla() { turno++; sonando.forEach(s => { try { s.stop(); } catch (e) {} }); sonando = []; fin = 0; }
  /* Silencio entre dos piezas, el mismo que hace la voz cuando dice la frase entera */
  const pausa = (a, b) => /^y:/.test(b) ? .09 : a === "f:lesacas" || a === "f:sacado" ? .05 : /^b:/.test(b) ? .08 : /^wa:/.test(b) ? .125 : /^(en|enf|ens|p|a):/.test(b) || a === "f:media" ? .16 : /^(d|k|w|c|cd|hz|hp|r):|^f:atope/.test(b) ? .24 : .33;
  /* Promesa: true si lo ha dicho (o ya no tocaba) y false si no ha podido */
  function di(ids, urgente) {
    if (!ctx || !ids || !ids.length) return Promise.resolve(false);
    if (urgente) { calla(); cola = Promise.resolve(); }
    let vale = true; const mio = turno, t0 = performance.now(), hazlo = async () => {
      await indice(); const L = ids.filter(hay); if (!L.length) return false;
      const B = await pide(L); if (ctx.state !== "running") { await Promise.race([ctx.resume(), espera(600)]); if (ctx.state !== "running") return false; }
      if (!vale || mio !== turno || performance.now() - t0 > 9000) return true;   /* ha llegado otro aviso o este ya es viejo */
      /* deja sonar el pitido y luego habla; la cuenta atrás, al instante */
      let t = Math.max(ctx.currentTime + (/^f:(n\d|ya)$/.test(L[0]) ? .02 : .24), fin ? fin + .25 : 0);
      B.forEach((b, k) => { const x = IDX.get(L[k]); if (k) t += pausa(L[k - 1], L[k]) - IDX.get(L[k - 1]).f - x.d;
        const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(t); s.onended = () => { sonando = sonando.filter(y => y !== s); }; sonando.push(s); t += b.duration; });
      fin = t; return true;
    };
    return cola = cola.then(() => Promise.race([hazlo(), espera(3500, "tarde")])).catch(() => { vale = false; return mio !== turno; });
  }
  /* Al abrir la página: la cuenta atrás. Al empezar: lo fijo y lo de esta sesión. Luego, lo que venga */
  const CUENTA = ["f:n3", "f:n2", "f:n1", "f:ya"], FIJAS = ["diez", "ultmin", "subecad", "subecada", "bajacada", "fin", "media"].map(x => "f:" + x);
  const antes = () => indice().then(() => trae(CUENTA)).catch(() => {});
  function prepara(c, ids) { ctx = c || ctx; if (!ctx) return; indice().then(() => pide(CUENTA)).then(() => pide(FIJAS.concat(ids || []))).catch(() => {}); }

  /* ---------- De datos a piezas ---------- */
  const cerca = (x, L) => L.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
  const c5 = (x, a, b) => Math.min(b, Math.max(a, Math.round(x / 5) * 5));
  const vatios = w => "w:" + (w <= 602 ? c5(w, 30, 600) : Math.min(1000, Math.round(w / 20) * 20));
  const coma = x => String(Math.round(x * 10) / 10).replace(".", ",");
  const NOMBRES = [[/^z(?:ona)?\s*([1-7])\b/, m => "z" + m[1]], [/vuelta a la calma/, "vuelta"], [/enfri/, "enf"], [/calma/, "calma"], [/calent/, "cal"], [/recup/, "rec"], [/descans/, "desc"], [/t[eé]cnic/, "tec"], [/continuo/, "cont"], [/rodar suave/, "rodar"], [/^suave/, "suave"],
    [/cadencia alta/, "cadalta"], [/muy alta/, "muyalta"], [/^alta$/, "alta"], [/^normal$/, "normal"], [/r[aá]pid/, "rapido"], [/^bajo$/, "bajo"], [/^sobre$/, "sobre"], [/sprint/, "sprint"], [/tempo/, "tempo"], [/sweet/, "sweet"], [/vo2/, "vo2"], [/umbral/, "umbral"], [/fuerza/, "fuerza"], [/activa/, "act"], [/progres/, "prog"], [/resist/, "resist"], [/subida/, "subida"], [/\btest\b/, "test"], [/^series?\b/, "serie"]];
  function nombre(n) { const t = String(n || "").trim().toLowerCase(); for (const [r, k] of NOMBRES) { const m = t.match(r); if (m) return "n:" + (typeof k === "function" ? k(m) : k); } return "n:bloque"; }
  function dura(q) {
    if (q.open) return null;
    if (q.s) return "d:" + (q.s < 60 ? Math.max(1, Math.round(q.s)) : q.s < 113 ? cerca(q.s, [60, 75, 90, 105]) : q.s <= 645 ? Math.round(q.s / 30) * 30 : q.s < 3570 ? Math.round(q.s / 60) * 60 : cerca(q.s, [3600, 4500, 5400, 6300, 7200, 9000, 10800]));
    const k = q.m / 1000; return "k:" + (k < 10 ? coma(Math.max(.5, Math.round(k * 2) / 2)) : Math.min(40, Math.round(k)));
  }
  /* q: el paso; a y b: sus vatios de salida y de llegada */
  function paso(q, a, b) {
    const o = q.hrz ? [q.hrPct ? "hp:" + Math.min(110, Math.max(60, Math.round(q.hrPct[0]))) : "hz:" + Math.min(5, Math.max(1, q.hrz))] : q.libre ? ["f:atope"] : q.rampa ? ["wd:" + c5(a, 30, 500), "wa:" + c5(b, 30, 600)] : [vatios((a + b) / 2)];
    const c = !q.cad ? [] : q.cad[1] !== q.cad[0] ? ["cd:" + c5(q.cad[0], 40, 130), "a:" + c5(q.cad[1], 40, 130)] : ["c:" + c5(q.cad[0], 40, 130)];
    return [nombre(q.n), dura(q), ...o, ...c].filter(Boolean);
  }
  const pend = g => Math.abs(g) < .25 ? "p:0" : g < 0 ? "b:" + (g > -5.25 ? coma(Math.max(.5, Math.round(-g * 2) / 2)) : Math.min(12, Math.round(-g))) : "p:" + (g >= 9.95 ? Math.min(20, Math.round(g)) : coma(Math.max(.3, g)));
  function en(s) { s = Math.round(s); const m = Math.floor(s / 60), x = s % 60; return s < 30 || m > 25 ? [] : !m ? ["ens:" + s] : x ? ["en:" + m, "y:" + x] : ["enf:" + m]; }
  function margen(s) { s = Math.max(1, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return !m ? ["d:" + s] : !x || m > 20 ? ["d:" + Math.min(59, m) * 60] : ["mn:" + m, "y:" + x]; }
  const km = (n, s, g) => [n <= 60 || n % 5 === 0 ? "km:" + n : null, ...en(s), "sig", pend(g)].filter(Boolean);
  const ultimo = (corto, resto, g) => [corto ? "um:" + Math.max(100, resto) : "f:ultkm", pend(g)];
  const kmEscoba = (n, m, ult, corto, resto) => ["km:" + n, "f:lesacas", ...margen(m), ...(ult ? [corto ? "qm:" + Math.max(100, resto) : "f:quedault"] : [])];
  const deTramo = t => t.sinNombre ? t.n.replace(/^Subida (\d+)$/, "s:$1") : "r:" + t.n;
  const tramo0 = t => t.tipo === "sprint" ? (hay("r:" + t.n) ? ["r:" + t.n] : ["f:sprint"]) : t.sinNombre ? [deTramo(t)] : ["f:subida", deTramo(t)];
  const tramo1 = (t, mejor) => [deTramo(t), mejor ? "f:mejor" : "f:tramofin"];
  const cad = (sube, r) => [sube ? "f:subecada" : "f:bajacada", "a:" + c5(r, 40, 130)];
  const vuelta = (n, p) => [n <= 40 ? "v:" + n : null, "f:media", vatios(p)].filter(Boolean);
  window.RodilloVoz = { di, calla, antes, prepara, paso, km, ultimo, kmEscoba, margen, tramo0, tramo1, cad, vuelta, pend };
})();
