/* ENDURACE LAB · Editor de entrenamientos (natación, bici y carrera).
   Construyes el entreno por pasos, se traduce al formato de texto de Intervals.icu y se envía a tu calendario
   con tu clave de API (se guarda solo en este navegador). Desde Intervals llega a Garmin, Coros, Suunto o Wahoo. */
(() => {
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ps = s => { s = String(s).trim().replace(/[.,']/g, ":"); const p = s.split(":").map(Number); return s && p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
  const ft = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const MIS = (() => { try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)); const v = k && JSON.parse(localStorage.getItem(k)); return (v && v.user && v.user.user_metadata && v.user.user_metadata.perfil) || {}; } catch (e) { return {}; } })();
  /* Plan de semana: sesión iniciada y marcas que pide (van arriba porque pintarPlan se llama pronto) */
  const SESION = (() => { try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } })();
  const MR = {
    Run: { n: "Tu 10K", ayuda: 'El que harías hoy a tope. ¿Tienes otra marca? <a href="calculadora-ritmo-maraton">Pásala a 10K aquí</a>', ph: "50:00", ok: t => t >= 1500 && t <= 6000 },
    Swim: { n: "Tu ritmo por 100 m", ayuda: "El que aguantas en un 400 a tope", ph: "2:00", ok: t => t >= 60 && t <= 300 },
  };
  const medidoR = {};

  /* ---------- Deportes ---------- */
  const DEP = {
    Run: { ref: "Tu 10K, para calcular tus ritmos", ph: "45:00", def: MIS.m10k || "",
      RIT: { E: "Suave", M: "Maratón", T: "Umbral", I: "Series largas", R: "Series cortas" },
      OPC: [["rit", "Mi ritmo"], ["ritx", "Ritmo exacto"], ["zr", "Zona de ritmo"], ["zhr", "Zona de pulso"]], unidad: "/km" },
    Swim: { ref: "Tu ritmo umbral por 100 m (CSS)", ph: "1:55", def: MIS.nado || "",
      RIT: { S: "Suave", A: "Aeróbico", C: "Umbral (CSS)", F: "Rápido", V: "Sprint" },
      OPC: [["rit", "Mi ritmo"], ["ritx", "Ritmo exacto"], ["zr", "Zona de ritmo"]], unidad: "/100m" },
    Ride: { ref: "", RIT: {}, OPC: [["zw", "Zona de potencia"], ["ftp", "% de FTP"], ["zhr", "Zona de pulso"]] },
  };
  /* Ritmos de carrera: VDOT de Daniels a partir del 10K */
  const O2 = v => -4.6 + .182258 * v + .000104 * v * v;
  const PCT = t => .8 + .1894393 * Math.exp(-.012778 * t) + .2989558 * Math.exp(-.1932605 * t);
  const PACE = o => 60000 / ((-.182258 + Math.sqrt(.182258 ** 2 + 4 * .000104 * (4.6 + o))) / (2 * .000104));
  let ritmos = {};
  /* Tiempo (s) que saldría en otra distancia con el mismo nivel que tu 10K */
  function marca(t10, metros) {
    const V = O2(10000 / (t10 / 60)) / PCT(t10 / 60); let lo = metros * .12, hi = metros * .72;
    for (let i = 0; i < 50; i++) { const md = (lo + hi) / 2, mm = md / 60; O2(metros / mm) / PCT(mm) > V ? lo = md : hi = md; }
    return lo;
  }
  function ritmosDe(dep, t) {
    if (dep === "Ride" || !t) return {};
    if (dep === "Swim") return { S: t + 15, A: t + 7, C: t, F: t - 4, V: t - 9 };
    const tm = t / 60, V = O2(10000 / tm) / PCT(tm), r = { E: PACE(.66 * V), T: PACE(.88 * V), I: PACE(.975 * V), R: PACE(1.044 * V) };
    r.M = marca(t, 42195) / 42.195;
    return r;
  }
  function calcRitmos() {
    const d = DEP[W.dep], t = ps($("#ed-ref").value);
    ritmos = ritmosDe(W.dep, t);
    if (W.dep === "Ride") return;
    if (!t) { $("#ed-rit").innerHTML = `<span class="mute">Pon ${W.dep === "Run" ? "tu 10K" : "tu ritmo por 100 m"} para calcular tus ritmos.</span>`; return; }
    $("#ed-rit").innerHTML = Object.keys(d.RIT).map(k => `<span><b>${d.RIT[k]}</b> ${mmss(ritmos[k])}${d.unidad === "/100m" ? "/100" : ""}</span>`).join("");
  }

  /* ---------- Plantillas ---------- */
  const NOMBRES = { cal: "Calentamiento", tec: "Técnica", trab: "Serie", rec: "Recuperación", rodaje: "Continuo", calma: "Calma", correr: "Correr", andar: "Caminar" };
  const tipoOk = v => (v !== "tec" || W.dep === "Swim") && ((v !== "correr" && v !== "andar") || W.dep === "Run");
  const P = (tipo, dt, dv, tt, ta, tb = "") => ({ k: "paso", tipo, dt, dv, tt, ta, tb });
  const R = (n, ...pasos) => ({ k: "rep", n, pasos });
  /* carrera */
  const rC = (dt, dv, ta, tipo = "trab") => P(tipo, dt, dv, "rit", ta);
  const calC = () => rC("time", 900, "E", "cal"), calmaC = () => rC("time", 600, "E", "calma"), recC = s => rC("time", s, "E", "rec");
  /* natación */
  const rN = (m, ta, tipo = "trab") => P(tipo, "dist", m, "rit", ta);
  const descN = s => P("rec", "time", s, "zr", "1");
  const calN = () => rN(300, "S", "cal"), calmaN = () => rN(200, "S", "calma");
  /* bici */
  const W_ = (s, a, b = "", tipo = "trab") => P(tipo, "time", s, "ftp", a, b);
  const Z = (s, z, tipo = "rodaje") => P(tipo, "time", s, "zw", z);
  const calB = () => Z(900, "2", "cal"), calmaB = () => Z(600, "1", "calma");

  /* ---------- Entrenos dinámicos: tipo + tiempo disponible + nivel ---------- */
  const TIPOS = {
    Run: [["empezar", "Correr y caminar", "Si estás empezando a correr"], ["suave", "Suave", "Rodar tranquilo y recuperar"], ["cortas", "Series cortas", "Velocidad: 200 a 400 m rápidos"], ["largas", "Series largas", "Subir tu VO2máx"], ["umbral", "Umbral", "Aguantar más rápido más tiempo"], ["largo", "Largo", "Resistencia para tu carrera"]],
    Swim: [["tecnica", "Técnica", "Nadar mejor con menos esfuerzo"], ["aerob", "Aeróbico", "Base y resistencia en el agua"], ["css", "Umbral", "Tu ritmo de competición"], ["veloc", "Velocidad", "Series cortas y rápidas"], ["abiertas", "Aguas abiertas", "Ritmo continuo como en carrera"]],
    Ride: [["suave", "Suave", "Piernas sueltas, recuperar"], ["resist", "Resistencia", "Horas en Z2, el motor aeróbico"], ["tempo", "Tempo", "Ritmo de half e Ironman"], ["umbral", "Umbral", "Subir tu FTP"], ["vo2", "VO2máx", "Series duras de 2 a 4 min"]],
  };
  const DEF_R = { Run: { E: 360, M: 300, T: 285, I: 265, R: 250 }, Swim: { S: 150, A: 142, C: 135, F: 131, V: 126 } };
  const rit = k => ritmos[k] || (DEF_R[W.dep] || {})[k] || 300;
  const lim = (x, a, b) => Math.max(a, Math.min(b, Math.round(x)));
  /* Cada tipo de entreno: para qué sirve, cómo debe sentirse y la clave para hacerlo bien */
  const PARA = {
    Run: {
      empezar: ["Alternas minutos corriendo muy suave con minutos caminando. Así se adaptan poco a poco tendones y articulaciones, que tardan más que el corazón en acostumbrarse.", "Corriendo deberías poder hablar sin ahogarte. Si no puedes, ve más despacio: no hay ritmo demasiado lento.", "Cuando acabes dos sesiones seguidas con ganas de más, sube de nivel."],
      suave: ["Rodaje cómodo que construye tu base aeróbica: más capilares, más mitocondrias y un corazón que bombea más sangre en cada latido. Es la base de casi todo lo que entrenas.", "Esfuerzo 3 de 10. Puedes hablar con frases completas todo el rato.", "Si el pulso se dispara en las cuestas, camina un poco. Ir más rápido aquí no te hace mejor: te quita fuerzas para las series."],
      cortas: ["Series cortas y rápidas con recuperación completa. Mejoran tu velocidad, tu economía de carrera y la técnica cuando corres rápido.", "Rápido pero suelto, 8 de 10. La última tiene que salir igual de rápida que la primera.", "Recupera trotando muy suave o andando. Si una serie sale claramente más lenta, para ahí: el trabajo ya está hecho."],
      largas: ["Series de 3 a 5 minutos a ritmo de 5K. Es el estímulo que más sube tu VO2máx, tu techo aeróbico.", "Duro, 8 o 9 de 10. Al final de cada serie te cuesta hablar, pero podrías aguantar un poco más.", "No salgas fuerte en la primera: todas al mismo ritmo. Las recuperaciones, trotando."],
      umbral: ["Bloques «cómodamente duros» cerca de tu ritmo umbral. Te enseñan a aguantar un ritmo alto durante más tiempo sin que se dispare la fatiga.", "7 de 10. Puedes decir frases cortas, pero no mantener una conversación.", "Si notas que vas a tope, baja 5 segundos por km. El umbral se entrena controlado, no reventado."],
      largo: ["Tirada larga a ritmo suave. Entrena la resistencia, el uso de la grasa como combustible y las piernas para el final de la carrera.", "Suave al principio y algo más exigente al final por acumulación. Siempre deberías poder hablar.", "Ensaya aquí lo que vas a comer y beber en carrera. A partir de 75 a 90 minutos, lleva hidratos."],
    },
    Swim: {
      tecnica: ["Ejercicios cortos de técnica con nado suave. En natación, nadar mejor ahorra más energía que nadar más fuerte.", "Suave y concentrado, 3 o 4 de 10. La atención va en el gesto, no en el reloj.", "Elige un solo detalle por sesión (el agarre, la respiración o la posición de la cadera) y repítelo hasta que salga solo."],
      aerob: ["Series aeróbicas con poco descanso. Construyen tu base en el agua y te enseñan a sostener un ritmo.", "Cómodo y constante, 5 de 10. Respiras con calma cada 2 o 3 brazadas.", "Todas las series al mismo ritmo. Si las últimas salen más lentas, alarga un poco el descanso."],
      css: ["Series a tu ritmo umbral (CSS) con descansos cortos. Es el ritmo que podrás sostener en un triatlón olímpico o en 1.500 m.", "Exigente pero controlado, 7 de 10.", "Mira el reloj en cada serie. Salir 2 segundos más rápido en la primera te hunde las últimas."],
      veloc: ["Series cortas y rápidas con descanso amplio: velocidad y potencia de brazada.", "Muy rápido, 9 de 10, sin perder la técnica.", "Si la brazada se rompe, descansa más. La velocidad sin técnica no sirve en carrera."],
      abiertas: ["Nado continuo y bloques a ritmo de carrera: lo más parecido a un triatlón.", "Ritmo de carrera, 6 o 7 de 10, constante de principio a fin.", "Practica levantar la vista cada 6 a 8 brazadas para orientarte, aunque estés en la piscina."],
    },
    Ride: {
      suave: ["Pedaleo muy suave para recuperar las piernas y activar la circulación.", "Muy fácil, 2 de 10. Cadencia ágil y sin fuerza.", "Hoy no toca apretar: el objetivo es llegar más fresco mañana."],
      resist: ["Rodaje en Z2: la base aeróbica que sostiene todo lo demás y que enseña al cuerpo a usar grasa como combustible.", "Cómodo, 4 de 10. Podrías hablar sin problema.", "Mantén 85 a 95 rpm y come algo cada 45 minutos si pasas de hora y media."],
      tempo: ["Bloques a ritmo de medio Ironman o Ironman: aprender a sostener vatios durante mucho tiempo.", "Sostenido, 6 de 10. Concentrado pero lejos del límite.", "Mantén la posición de carrera (acoplado, si lo usas) para que el cuerpo se acostumbre."],
      umbral: ["Bloques cerca de tu FTP: la sesión clave para subir tu umbral.", "Duro y constante, 8 de 10.", "Empieza el primer bloque en la parte baja del rango y acaba el último en la parte alta."],
      vo2: ["Series de 2 a 4 minutos muy duras con la misma recuperación: suben tu techo aeróbico.", "Muy duro, 9 de 10. Las dos últimas cuestan de verdad.", "Recupera pedaleando muy suave, sin parar. Si en una serie no llegas al rango, acaba ahí."],
    },
  };
  const paraTxt = (dep, tipo) => { const x = (PARA[dep] || {})[tipo]; return x ? `${x[0]} ${x[1]} ${x[2]}` : ""; };
  const paraHtml = (dep, tipo) => { const x = (PARA[dep] || {})[tipo]; return x ? `<span>${x[0]}</span><span class="ed-feel"><b>Cómo debe sentirse</b>${x[1]}</span><span class="ed-tip"><b>La clave</b>${x[2]}</span>` : ""; };
  function construir() {
    if (!TIPOS[W.dep].some(t => t[0] === W.tipo)) W.tipo = { salida: "resist", ritmo: "umbral", rectas: "suave", transicion: "suave" }[W.tipo] || TIPOS[W.dep][0][0];
    const T = W.min * 60, n = W.nivel, d = W.dep, out = [];
    let nombre = "";
    if (d === "Run") {
      const cal = lim(T * .18, 480, 1200), calma = lim(T * .12, 300, 900), main = T - cal - calma;
      const C = () => P("cal", "time", cal, "rit", "E"), K = () => P("calma", "time", calma, "rit", "E"), rec = s => P("rec", "time", s, "rit", "E");
      if (W.tipo === "empezar") {
        const run = [60, 120, 240][n], walk = [120, 60, 60][n], k = lim((T - 600) / (run + walk), 3, 20);
        out.push(P("andar", "time", 300, "zhr", "1"), R(k, P("correr", "time", run, "zhr", "2"), P("andar", "time", walk, "zhr", "1")), P("andar", "time", 300, "zhr", "1"));
        nombre = `Correr y caminar ${k} × ${run / 60} min`;
      } else if (W.tipo === "suave") {
        if (n === 2 && W.min >= 35) { out.push(P("rodaje", "time", T - 300, "rit", "E"), R(6, P("trab", "time", 20, "rit", "R"), rec(30))); nombre = `Rodaje suave ${W.min} min + rectas`; }
        else { out.push(P("rodaje", "time", T, "rit", "E")); nombre = `Rodaje suave ${W.min} min`; }
      } else if (W.tipo === "cortas") {
        const m = [200, 400, 400][n], r = [90, 90, 75][n], u = m / 1000 * rit("R") + r, k = lim(main / u, 4, 20);
        out.push(C(), R(k, P("trab", "dist", m, "rit", "R"), rec(r)), K()); nombre = `Series ${k} × ${m} m`;
      } else if (W.tipo === "largas") {
        if (n === 0) { const k = lim(main / 300, 3, 8); out.push(C(), R(k, P("trab", "time", 180, "rit", "I"), rec(120)), K()); nombre = `Series ${k} × 3 min`; }
        else { const m = n === 1 ? 800 : 1000, r = n === 1 ? 120 : 150, u = m / 1000 * rit("I") + r, k = lim(main / u, 3, 10); out.push(C(), R(k, P("trab", "dist", m, "rit", "I"), rec(r)), K()); nombre = `Series ${k} × ${m === 1000 ? "1 km" : m + " m"}`; }
      } else if (W.tipo === "umbral") {
        const b = [300, 480, 600][n], r = [120, 120, 90][n], k = lim(main / (b + r), 2, 6);
        out.push(C(), R(k, P("trab", "time", b, "rit", "T"), rec(r)), K()); nombre = `Umbral ${k} × ${b / 60} min`;
      } else {
        const fin = [0, .1, .2][n];
        out.push(P("rodaje", "time", Math.round(T * (1 - fin) / 60) * 60, "rit", "E"));
        if (fin) out.push(P("trab", "time", Math.round(T * fin / 60) * 60, "rit", "M"));
        nombre = `Tirada larga ${W.min >= 60 ? Math.floor(W.min / 60) + " h" + (W.min % 60 ? " " + (W.min % 60) : "") : W.min + " min"}${fin ? " con final a ritmo maratón" : ""}`;
      }
    } else if (d === "Swim") {
      const cal = [200, 300, 400][n], calma = 200, v = m => m / 100 * rit("A"), main = T - v(cal) - v(calma);
      const C = () => P("cal", "dist", cal, "rit", "S"), K = () => P("calma", "dist", calma, "rit", "S"), desc = s => P("rec", "time", s, "zr", "1");
      if (W.tipo === "tecnica") { const k = lim((main * .5) / (50 / 100 * rit("S") + 20), 4, 12), j = lim((main * .5) / (rit("A") + 15), 2, 10); out.push(C(), R(k, P("tec", "dist", 50, "rit", "S"), desc(20)), R(j, P("trab", "dist", 100, "rit", "A"), desc(15)), K()); nombre = `Técnica ${k} × 50 + ${j} × 100`; }
      else if (W.tipo === "aerob") { const m = n === 2 ? 200 : 100, ds = n === 0 ? 20 : 15, k = lim(main / (m / 100 * rit("A") + ds), 3, 20); out.push(C(), R(k, P("trab", "dist", m, "rit", "A"), desc(ds)), K()); nombre = `Aeróbico ${k} × ${m}`; }
      else if (W.tipo === "css") { const m = [100, 100, 200][n], ds = [25, 15, 20][n], k = lim(main / (m / 100 * rit("C") + ds), 3, 16); out.push(C(), R(k, P("trab", "dist", m, "rit", "C"), desc(ds)), K()); nombre = `${k} × ${m} a ritmo umbral`; }
      else if (W.tipo === "veloc") { const k = lim((main * .7) / (50 / 100 * rit("F") + 25), 4, 16); out.push(C(), R(k, P("trab", "dist", 50, "rit", "F"), desc(25)), R(4, P("trab", "dist", 25, "rit", "V"), desc(40)), K()); nombre = `Velocidad ${k} × 50 + 4 × 25`; }
      else { const cont = Math.max(200, Math.round(main * .6 / rit("A") * 100 / 100) * 100), k = lim((main * .4) / (rit("C") + 15), 2, 8); out.push(C(), P("rodaje", "dist", cont, "rit", "A"), R(k, P("trab", "dist", 100, "rit", "C"), desc(15)), K()); nombre = `Aguas abiertas: ${cont.toLocaleString("es-ES")} m + ${k} × 100`; }
    } else {
      const cal = lim(T * .15, 600, 1200), calma = lim(T * .1, 300, 900), main = T - cal - calma;
      const C = () => P("cal", "time", cal, "zw", "2"), K = () => P("calma", "time", calma, "zw", "1"), rec = s => P("rec", "time", s, "zw", "1");
      const F = (s, a, b) => P("trab", "time", s, "ftp", a, b);
      if (W.tipo === "suave") { out.push(P("rodaje", "time", T, "zw", "1")); nombre = `Recuperación ${W.min} min`; }
      else if (W.tipo === "resist") {
        if (n === 2 && W.min >= 60) { out.push(P("rodaje", "time", T - 1500, "zw", "2"), R(5, F(15, "150", ""), rec(285))); nombre = `Resistencia ${W.min} min + sprints`; }
        else { out.push(P("rodaje", "time", T, "zw", "2")); nombre = `Resistencia Z2 ${W.min} min`; }
      } else if (W.tipo === "tempo") { const b = [600, 900, 1200][n], k = lim(main / (b + 300), 1, 4), z = n === 2 ? ["85", "90"] : ["76", "85"]; out.push(C(), R(k, F(b, ...z), rec(300)), K()); nombre = `${n === 2 ? "Sweet spot" : "Tempo"} ${k} × ${b / 60} min`; }
      else if (W.tipo === "umbral") { const b = [480, 720, 1200][n], k = lim(main / (b + 300), 1, 4); out.push(C(), R(k, F(b, "95", "100"), rec(n === 2 ? 600 : 300)), K()); nombre = `Umbral ${k} × ${b / 60} min`; }
      else { const b = [120, 180, 240][n], k = lim(main / (b * 2), 3, 8); out.push(C(), R(k, F(b, "110", "120"), rec(b)), K()); nombre = `VO2máx ${k} × ${b / 60} min`; }
    }
    /* Que el entreno quepa en el tiempo elegido: si sobra, se quitan series o se acortan; en natación, si falta, se añade nado aeróbico */
    const total = () => out.reduce((t, b) => t + (b.k === "rep" ? b.n * b.pasos.reduce((x, p) => x + segs(p), 0) : segs(b)), 0);
    let ajustado = false, vueltas = 0;
    while (total() > T * 1.1 && vueltas++ < 60) {
      const r1 = out.find(b => b.k === "rep" && b.n > 2);
      if (r1) { r1.n--; ajustado = true; continue; }
      const cc = out.find(b => b.k === "paso" && (b.tipo === "cal" || b.tipo === "calma") && b.dv > (d === "Swim" ? 100 : 300));
      if (cc) { cc.dv = d === "Swim" ? cc.dv - 50 : Math.max(300, cc.dv - 60); continue; }
      const r2 = out.find(b => b.k === "rep" && b.pasos.some(p => p.dt === "time" && p.dv > 60));
      if (r2) { r2.pasos.forEach(p => { if (p.dt === "time" && p.dv > 60) p.dv = Math.max(60, Math.round(p.dv * .85 / 15) * 15); }); ajustado = true; continue; }
      break;
    }
    if (d === "Swim" && T - total() >= 300) {
      const m = Math.round((T - total()) / rit("A") * 100 / 100) * 100;
      if (m >= 200) { out.splice(out.length - 1, 0, P("rodaje", "dist", m, "rit", "A")); nombre += ` + ${m.toLocaleString("es-ES")} m suaves`; }
    }
    if (ajustado) { const r = out.find(b => b.k === "rep"), w = r && r.pasos.find(p => p.tipo === "trab" || p.tipo === "correr"); if (r && w) nombre = nombre.replace(/\s\d+ × .*$/, "") + ` ${r.n} × ${durH(w)}`; }
    /* minutos enteros y la calma rellena lo que sobra, para que el total cuadre con el tiempo elegido */
    if (d !== "Swim") {
      out.forEach(p => { if (p.k === "paso" && (p.tipo === "cal" || p.tipo === "calma")) p.dv = Math.max(300, Math.round(p.dv / 60) * 60); });
      const k = out.find(p => p.k === "paso" && p.tipo === "calma");
      if (k) { const otros = out.filter(p => p !== k).reduce((a, b) => a + (b.k === "rep" ? b.n * b.pasos.reduce((x, p) => x + segs(p), 0) : segs(b)), 0); k.dv = Math.max(300, Math.round((T - otros) / 60) * 60); }
    }
    W.pasos = out; W.nombre = nombre; W.propio = false; ab = null;
  }

  /* ---------- Modelo y borrador ---------- */
  const manana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
  let W = store.get("endurace-editor-borrador", null);
  if (!W || !DEP[W.dep] || !W.tipo) W = { dep: "Run", tipo: "suave", min: 45, nivel: 1, nombre: "", fecha: manana(), pasos: [] };
  const DEF_TT = { Run: "rit", Swim: "rit", Ride: "zw" };
  const DEF_TA = { rit: { Run: "E", Swim: "A" }, ritx: "", zr: "2", zhr: "2", zw: "2", ftp: "75" };
  const ta0 = tt => tt === "rit" ? DEF_TA.rit[W.dep] : DEF_TA[tt];
  function nuevoPaso(tipo = "trab") {
    const tt = DEF_TT[W.dep];
    const swim = W.dep === "Swim";
    return { k: "paso", tipo, dt: swim ? "dist" : "time", dv: swim ? (tipo === "cal" ? 300 : 100) : (tipo === "cal" || tipo === "calma" ? 900 : 300), tt, ta: tipo === "trab" && W.dep === "Run" ? "T" : tipo === "trab" && swim ? "C" : ta0(tt), tb: "" };
  }

  /* ---------- Traducción al texto de Intervals.icu ---------- */
  const durTxt = p => {
    if (p.dt === "dist") { const m = Math.round(p.dv); if (W.dep === "Swim" || m < 1000) return m < 1000 || m % 1000 ? (m >= 1000 ? (m / 1000).toString() + "km" : m + "mtr") : m / 1000 + "km"; return m % 1000 === 0 ? m / 1000 + "km" : (m / 1000).toFixed(2).replace(/0+$/, "") + "km"; }
    const s = Math.round(p.dv), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return ((h ? h + "h" : "") + (m ? m + "m" : "") + (x ? x + "s" : "")) || "1m";
  };
  function objTxt(p) {
    const u = DEP[W.dep].unidad || "/km";
    switch (p.tt) {
      case "rit": { const r = ritmos[p.ta]; if (!r) return `Z${{ S: 1, E: 2, A: 2, M: 3, T: 4, C: 4, I: 5, F: 5, R: 5, V: 5 }[p.ta] || 2} Pace`; const m = W.dep === "Swim" ? 2 : p.ta === "E" ? 15 : 5; return `${mmss(r + m)}-${mmss(r - m)}${u} Pace`; }
      case "ritx": { const a = ps(p.ta), b = ps(p.tb); if (!a) return "Z2 Pace"; return b && b !== a ? `${mmss(Math.max(a, b))}-${mmss(Math.min(a, b))}${u} Pace` : `${mmss(a)}${u} Pace`; }
      case "zr": return `Z${p.ta} Pace`;
      case "zhr": return `Z${p.ta} HR`;
      case "zw": return `Z${p.ta}`;
      case "ftp": return p.tb && +p.tb !== +p.ta ? `${p.ta}-${p.tb}%` : `${p.ta}%`;
    }
    return "Z2 HR";
  }
  const linea = p => `- ${NOMBRES[p.tipo] || "Paso"} ${durTxt(p)} ${objTxt(p)}`;
  function texto() {
    const out = [];
    W.pasos.forEach(b => { if (b.k === "rep") out.push("", `${b.n}x`, ...b.pasos.map(linea), ""); else out.push(linea(b)); });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  /* Estimación de tiempo y distancia */
  function resumen() {
    let s = 0, m = 0, exacto = true;
    const ritmoDe = p => p.tt === "rit" ? ritmos[p.ta] : p.tt === "ritx" ? (ps(p.ta) + (ps(p.tb) || ps(p.ta))) / 2 : null;
    const por = W.dep === "Swim" ? 100 : 1000;
    const sumar = (p, n = 1) => {
      const r = W.dep !== "Ride" ? ritmoDe(p) : null;
      if (p.dt === "time") { s += p.dv * n; if (W.dep === "Swim" && p.tipo === "rec") return; if (r) m += p.dv / r * por * n; else if (W.dep !== "Ride") exacto = false; }
      else { m += p.dv * n; if (r) s += p.dv / por * r * n; else exacto = false; }
    };
    W.pasos.forEach(b => b.k === "rep" ? b.pasos.forEach(p => sumar(p, b.n)) : sumar(b));
    return { s, m, exacto };
  }

  /* ---------- Pintar ---------- */
  function ctlObjetivo(p, ruta) {
    const d = DEP[W.dep];
    const sel = `<select data-r="${ruta}" data-f="tt" aria-label="Tipo de objetivo">${d.OPC.map(([v, n]) => `<option value="${v}"${p.tt === v ? " selected" : ""}>${n}</option>`).join("")}</select>`;
    let val = "";
    if (p.tt === "rit") val = `<select data-r="${ruta}" data-f="ta" aria-label="Ritmo">${Object.keys(d.RIT).map(k => `<option value="${k}"${p.ta === k ? " selected" : ""}>${d.RIT[k]}${ritmos[k] ? " · " + mmss(ritmos[k]) : ""}</option>`).join("")}</select>`;
    else if (p.tt === "ritx") val = `<span class="ed-pair"><input data-r="${ruta}" data-f="ta" value="${esc(p.ta || "")}" placeholder="${W.dep === "Swim" ? "1:50" : "4:10"}" inputmode="numeric" aria-label="Ritmo"> – <input data-r="${ruta}" data-f="tb" value="${esc(p.tb || "")}" placeholder="opcional" inputmode="numeric" aria-label="Hasta"> ${W.dep === "Swim" ? "/100 m" : "/km"}</span>`;
    else if (p.tt === "ftp") val = `<span class="ed-pair"><input data-r="${ruta}" data-f="ta" value="${esc(p.ta || "")}" placeholder="75" inputmode="numeric" aria-label="% FTP"> – <input data-r="${ruta}" data-f="tb" value="${esc(p.tb || "")}" placeholder="opcional" inputmode="numeric" aria-label="Hasta"> %${MIS.ftp && p.ta ? ` <small>(${Math.round(MIS.ftp * p.ta / 100)}${p.tb ? "–" + Math.round(MIS.ftp * p.tb / 100) : ""} W)</small>` : ""}</span>`;
    else { const max = p.tt === "zw" ? 7 : 5; val = `<select data-r="${ruta}" data-f="ta" aria-label="Zona">${Array.from({ length: max }, (_, i) => `<option value="${i + 1}"${+p.ta === i + 1 ? " selected" : ""}>Z${i + 1}</option>`).join("")}</select>`; }
    return sel + val;
  }
  function ctlPaso(p, ruta) {
    const swim = W.dep === "Swim";
    const dur = p.dt === "time" ? `<input data-r="${ruta}" data-f="dv" data-u="time" value="${ft(p.dv)}" inputmode="numeric" aria-label="Duración">`
      : swim || p.dv < 1000 ? `<input data-r="${ruta}" data-f="dv" data-u="m" value="${p.dv}" inputmode="numeric" aria-label="Distancia en metros"><span class="ed-u">m</span>`
      : `<input data-r="${ruta}" data-f="dv" data-u="km" value="${(p.dv / 1000).toString().replace(".", ",")}" inputmode="decimal" aria-label="Distancia en km"><span class="ed-u">km</span>`;
    return `<div class="ed-step t-${p.tipo}">
      <div class="ed-row">
        <select data-r="${ruta}" data-f="tipo" aria-label="Tipo de paso">${Object.entries(NOMBRES).filter(([v]) => tipoOk(v)).map(([v, n]) => `<option value="${v}"${p.tipo === v ? " selected" : ""}>${n}</option>`).join("")}</select>
        <button type="button" class="ed-x" data-del="${ruta}" aria-label="Quitar paso">×</button>
      </div>
      <div class="ed-row">
        <select data-r="${ruta}" data-f="dt" aria-label="Por tiempo o distancia"><option value="time"${p.dt === "time" ? " selected" : ""}>${swim ? "Tiempo (descanso)" : "Tiempo"}</option><option value="dist"${p.dt === "dist" ? " selected" : ""}>Distancia</option></select>
        <span class="ed-dur">${dur}</span>
      </div>
      <div class="ed-row">${ctlObjetivo(p, ruta)}</div>
    </div>`;
  }
  function pintar() {
    const d = DEP[W.dep];
    $("#ed-dep").querySelectorAll("button").forEach(b => b.setAttribute("aria-checked", String(b.dataset.d === W.dep)));
    $("#ed-tipos").innerHTML = TIPOS[W.dep].map(([k, n, dsc]) => `<button type="button" role="radio" data-tipo="${k}" aria-checked="${W.tipo === k}"><b>${n}</b><small>${dsc}</small></button>`).join("");
    const sl = $("#ed-min"); sl.max = W.dep === "Swim" ? 90 : W.dep === "Ride" ? 240 : 180; sl.value = Math.min(W.min, +sl.max); sl.style.setProperty("--p", ((sl.value - sl.min) / (sl.max - sl.min) * 100) + "%");
    $("#ed-min-o").textContent = W.min >= 60 ? `${Math.floor(W.min / 60)} h${W.min % 60 ? " " + W.min % 60 + " min" : ""}` : `${W.min} min`;
    $("#ed-nivel").querySelectorAll("button").forEach(b => b.setAttribute("aria-checked", String(+b.dataset.n === W.nivel)));
    $("#ed-para").innerHTML = W.propio ? "Entreno editado a tu manera." : paraHtml(W.dep, W.tipo);
    pintarVista();
    $("#ed-nombre").value = W.nombre; $("#ed-fecha").value = W.fecha;
    $("#ed-rit-wrap").hidden = W.dep === "Ride";
    const rod = $("#ed-rodillo"); if (rod) rod.hidden = W.dep !== "Ride" || !W.pasos.length;
    $("#ed-ref-k").textContent = d.ref || ""; $("#ed-ref").placeholder = d.ph || "";
    const r = resumen();
    $("#ed-txt").textContent = texto() || "—";
    const dist = W.dep === "Swim" ? `${Math.round(r.m).toLocaleString("es-ES")} m` : `${(r.m / 1000).toFixed(1).replace(".", ",")} km`;
    enPlan();
    $("#ed-sum").innerHTML = W.pasos.length ? `<span><b>${ft(r.s)}</b>${r.exacto ? "" : " aprox."}</span>${r.m ? `<span><b>${dist}</b>${r.exacto ? "" : " aprox."}</span>` : ""}` : "";
    store.set("endurace-editor-borrador", W); document.dispatchEvent(new Event("endurace-editor"));   /* grupo.js rehace su enlace */
  }
  const en = ruta => { const [i, j] = String(ruta).split(".").map(Number); return j === undefined || isNaN(j) ? W.pasos[i] : W.pasos[i].pasos[j]; };


  /* ---------- Vista sencilla: barra de intensidad y lista ---------- */
  const INT_R = { E: .28, S: .28, A: .45, M: .55, T: .75, C: .75, I: .9, F: .88, R: 1, V: 1 };
  function intensidad(p) {
    if (p.tt === "rit") return INT_R[p.ta] || .4;
    if (p.tt === "ritx") { const a = ps(p.ta); const ref = W.dep === "Swim" ? rit("C") : rit("T"); return a ? Math.max(.25, Math.min(1, .75 * ref / a)) : .5; }
    if (p.tt === "zw") return Math.min(1, +p.ta / 6);
    if (p.tt === "ftp") return Math.min(1, ((+p.ta + (+p.tb || +p.ta)) / 2) / 125);
    return Math.min(1, +p.ta / 5);
  }
  const segs = p => p.dt === "time" ? p.dv : W.dep === "Swim" ? p.dv / 100 * (p.tt === "rit" ? rit(p.ta) : rit("A")) : W.dep === "Run" ? p.dv / 1000 * (p.tt === "rit" ? rit(p.ta) : rit("E")) : p.dv / 8;
  const color = x => { const a = [91, 124, 153], b = [255, 107, 44], t = Math.max(0, Math.min(1, (x - .25) / .75)); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`; };
  const durH = p => { if (p.dt === "dist") return p.dv >= 1000 && W.dep !== "Swim" ? (p.dv / 1000).toString().replace(".", ",") + " km" : p.dv + " m"; const s = p.dv; return s < 60 ? s + " s" : s % 60 ? ft(s) : s >= 3600 ? `${Math.floor(s / 3600)} h${s % 3600 ? " " + (s % 3600) / 60 + " min" : ""}` : s / 60 + " min"; };
  function objH(p) {
    const d = DEP[W.dep];
    if (p.tt === "rit") return `${(d.RIT[p.ta] || "").toLowerCase()}${ritmos[p.ta] ? " · " + mmss(ritmos[p.ta]) + (W.dep === "Swim" ? "/100 m" : "/km") : ""}`;
    if (p.tt === "ritx") return `a ${p.ta}${p.tb ? "–" + p.tb : ""}${W.dep === "Swim" ? "/100 m" : "/km"}`;
    if (p.tt === "zr") return p.tipo === "rec" && W.dep === "Swim" ? "descanso" : `zona ${p.ta} de ritmo`;
    if (p.tt === "zhr") return `zona ${p.ta} de pulso`;
    if (p.tt === "zw") return `zona ${p.ta}`;
    if (p.tt === "ftp") return `${p.ta}${p.tb ? "–" + p.tb : ""} % FTP${MIS.ftp ? ` · ${Math.round(MIS.ftp * p.ta / 100)}${p.tb ? "–" + Math.round(MIS.ftp * p.tb / 100) : ""} W` : ""}`;
    return "";
  }
  function pintarVista() {
    const planos = []; W.pasos.forEach(b => b.k === "rep" ? Array.from({ length: b.n }, () => planos.push(...b.pasos)) : planos.push(b));
    const tot = planos.reduce((a, p) => a + segs(p), 0) || 1;
    $("#ed-bar").innerHTML = planos.map(p => { const x = intensidad(p); return `<i style="flex:${segs(p) / tot};height:${Math.round(20 + x * 80)}%;background:${color(x)}"></i>`; }).join("");
    $("#ed-list").innerHTML = W.pasos.length ? W.pasos.map((b, i) => b.k === "rep"
      ? `<li class="ed-repb"><div class="ed-rep-h2"><span>Repetir</span><button type="button" class="ed-rd" data-act="rep-" data-i="${i}" aria-label="Una vez menos">−</button><b>${b.n}</b><button type="button" class="ed-rd" data-act="rep+" data-i="${i}" aria-label="Una vez más">+</button><span>veces</span><span class="ed-sp"></span><button type="button" class="ed-mini" data-act="delrep" data-i="${i}">Quitar bloque</button></div><ol>${b.pasos.map((p, j) => item(p, i + "." + j)).join("")}</ol><button type="button" class="ed-mini ed-addin" data-act="addin" data-i="${i}">+ Paso en el bloque</button></li>`
      : item(b, String(i))).join("") : '<li class="mute">Elige un tipo de entreno arriba o añade un paso.</li>';
  }


  /* ---------- Edición táctil ---------- */
  let ab = null;   /* paso desplegado */
  const INTS = {
    Run: [["E", "Suave"], ["M", "Maratón"], ["T", "Umbral"], ["I", "Series largas"], ["R", "Series cortas"]].map(([k, n]) => [k, n, { tt: "rit", ta: k, tb: "" }]),
    Swim: [["S", "Suave"], ["A", "Aeróbico"], ["C", "Umbral"], ["F", "Rápido"], ["V", "Sprint"]].map(([k, n]) => [k, n, { tt: "rit", ta: k, tb: "" }]).concat([["d", "Descanso", { tt: "zr", ta: "1", tb: "" }]]),
    Ride: [["z1", "Recuperación", { tt: "zw", ta: "1", tb: "" }], ["z2", "Resistencia", { tt: "zw", ta: "2", tb: "" }], ["tp", "Tempo", { tt: "ftp", ta: "76", tb: "85" }], ["ss", "Sweet spot", { tt: "ftp", ta: "88", tb: "93" }], ["um", "Umbral", { tt: "ftp", ta: "95", tb: "100" }], ["vo", "VO2máx", { tt: "ftp", ta: "110", tb: "120" }], ["sp", "Sprint", { tt: "ftp", ta: "150", tb: "" }]],
  };
  const igual = (p, o) => p.tt === o.tt && String(p.ta) === String(o.ta) && String(p.tb || "") === String(o.tb || "");
  function paso(dv, dt, mas) {
    if (dt === "time") { const st = dv < 120 ? 15 : dv < 600 ? 60 : dv < 3600 ? 300 : 600; return Math.max(15, dv + (mas ? st : -st)); }
    const st = W.dep === "Swim" ? (dv < 100 ? 25 : dv < 400 ? 50 : 100) : (dv < 1000 ? 100 : dv < 5000 ? 500 : 1000);
    return Math.max(W.dep === "Swim" ? 25 : 100, dv + (mas ? st : -st));
  }
  function item(p, ruta) {
    const x = intensidad(p), abierto = ab === ruta;
    const durIn = p.dt === "time" ? `<input data-r="${ruta}" data-f="dv" data-u="time" value="${ft(p.dv)}" inputmode="numeric" aria-label="Duración">`
      : W.dep === "Swim" || p.dv < 1000 ? `<input data-r="${ruta}" data-f="dv" data-u="m" value="${p.dv}" inputmode="numeric" aria-label="Metros"><small>m</small>`
      : `<input data-r="${ruta}" data-f="dv" data-u="km" value="${String(p.dv / 1000).replace(".", ",")}" inputmode="decimal" aria-label="Kilómetros"><small>km</small>`;
    return `<li class="ed-it${abierto ? " open" : ""}" style="--c:${color(x)}">
      <div class="ed-it-row"><button type="button" class="ed-it-h" data-act="open" data-p="${ruta}" aria-expanded="${abierto}"><i class="ed-dot"></i><b>${durH(p)}</b><span>${NOMBRES[p.tipo]}${objH(p) ? " · " + objH(p) : ""}</span><em aria-hidden="true">${abierto ? "✓" : "✎"}</em></button><button type="button" class="ed-x2" data-act="del" data-p="${ruta}" aria-label="Quitar este paso" title="Quitar paso">×</button></div>
      ${abierto ? `<div class="ed-it-b">
        <p class="ed-lbl">${p.dt === "time" ? "Duración" : "Distancia"}</p>
        <div class="ed-stp"><button type="button" class="ed-rd" data-act="dur-" data-p="${ruta}" aria-label="Menos">−</button><span class="ed-val">${durIn}</span><button type="button" class="ed-rd" data-act="dur+" data-p="${ruta}" aria-label="Más">+</button><button type="button" class="ed-mini" data-act="dt" data-p="${ruta}">${p.dt === "time" ? "Cambiar a distancia" : "Cambiar a tiempo"}</button></div>
        <p class="ed-lbl">Intensidad</p>
        <div class="ed-cs">${INTS[W.dep].map(([k, n, o]) => `<button type="button" data-act="int" data-p="${ruta}" data-v="${k}" aria-pressed="${igual(p, o)}">${n}</button>`).join("")}</div>
        <p class="ed-lbl">Tipo de paso</p>
        <div class="ed-cs">${Object.entries(NOMBRES).filter(([v]) => tipoOk(v)).map(([v, n]) => `<button type="button" data-act="tipo" data-p="${ruta}" data-v="${v}" aria-pressed="${p.tipo === v}">${n}</button>`).join("")}</div>
        <div class="ed-ops"><button type="button" class="ed-mini" data-act="up" data-p="${ruta}">↑ Subir</button><button type="button" class="ed-mini" data-act="down" data-p="${ruta}">↓ Bajar</button><button type="button" class="ed-mini" data-act="dup" data-p="${ruta}">Duplicar</button><button type="button" class="ed-mini ed-del" data-act="del" data-p="${ruta}">Quitar</button></div>
        <details class="ed-more"><summary>Más opciones: zonas o ritmo exacto</summary><div class="ed-row">${ctlObjetivo(p, ruta)}</div></details>
      </div>` : ""}
    </li>`;
  }
  const lista = ruta => { const [i, j] = String(ruta).split(".").map(Number); return j === undefined || isNaN(j) ? [W.pasos, i, ""] : [W.pasos[i].pasos, j, i + "."]; };
  function accion(b) {
    const a = b.dataset.act, r = b.dataset.p, i = +b.dataset.i;
    if (a === "open") { ab = ab === r ? null : r; pintar(); return; }
    if (a === "rep+" || a === "rep-") { W.pasos[i].n = Math.max(1, Math.min(50, W.pasos[i].n + (a === "rep+" ? 1 : -1))); }
    else if (a === "delrep") { W.pasos.splice(i, 1); ab = null; }
    else if (a === "addin") { W.pasos[i].pasos.push(nuevoPaso("trab")); ab = i + "." + (W.pasos[i].pasos.length - 1); }
    else {
      const p = en(r), [L, k, pre] = lista(r);
      if (a === "dur+" || a === "dur-") p.dv = paso(p.dv, p.dt, a === "dur+");
      else if (a === "dt") { p.dt = p.dt === "time" ? "dist" : "time"; p.dv = p.dt === "time" ? (W.dep === "Swim" ? 20 : 300) : (W.dep === "Swim" ? 100 : 1000); }
      else if (a === "int") Object.assign(p, INTS[W.dep].find(x => x[0] === b.dataset.v)[2]);
      else if (a === "tipo") p.tipo = b.dataset.v;
      else if (a === "up" && k > 0) { [L[k - 1], L[k]] = [L[k], L[k - 1]]; ab = pre + (k - 1); }
      else if (a === "down" && k < L.length - 1) { [L[k + 1], L[k]] = [L[k], L[k + 1]]; ab = pre + (k + 1); }
      else if (a === "dup") { L.splice(k + 1, 0, JSON.parse(JSON.stringify(p))); ab = pre + (k + 1); }
      else if (a === "del") { L.splice(k, 1); if (pre && !L.length) W.pasos.splice(+pre.slice(0, -1), 1); ab = null; }
    }
    W.propio = true; pintar();
  }

  /* ---------- Eventos ---------- */
  document.addEventListener("change", e => {
    const el = e.target, r = el.dataset.r;
    if (el.dataset.rep !== undefined) { W.pasos[+el.dataset.rep].n = Math.max(1, Math.min(50, parseInt(el.value) || 1)); pintar(); return; }
    if (r === undefined) return;
    const p = en(r), f = el.dataset.f;
    if (f === "dv") {
      const u = el.dataset.u, v = parseFloat(String(el.value).replace(",", "."));
      if (u === "time") { const s = ps(el.value); if (s) p.dv = s; }
      else if (v) p.dv = u === "km" ? Math.round(v * 1000) : (W.dep !== "Swim" && v < 50 ? Math.round(v * 1000) : Math.round(v));
    }
    else if (f === "dt") { p.dt = el.value; p.dv = p.dt === "time" ? (W.dep === "Swim" ? 20 : 300) : (W.dep === "Swim" ? 100 : 1000); }
    else if (f === "tt") { p.tt = el.value; p.ta = ta0(el.value); p.tb = ""; }
    else p[f] = el.value;
    W.propio = true;
    pintar();
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act) { accion(b); return; }
    if (b.dataset.del !== undefined) { const [i, j] = b.dataset.del.split(".").map(Number); if (j === undefined || isNaN(j)) W.pasos.splice(i, 1); else { W.pasos[i].pasos.splice(j, 1); if (!W.pasos[i].pasos.length) W.pasos.splice(i, 1); } pintar(); }
    else if (b.dataset.addin !== undefined) { W.pasos[+b.dataset.addin].pasos.push(nuevoPaso("trab")); pintar(); }
    else if (b.dataset.tipo) { W.tipo = b.dataset.tipo; construir(); pintar(); }
    else if (b.dataset.n !== undefined && b.closest("#ed-nivel")) { W.nivel = +b.dataset.n; construir(); pintar(); }
    else if (b.dataset.d && b.closest("#ed-dep")) { if (W.dep !== b.dataset.d) { W.dep = b.dataset.d; W.tipo = W.dep === "Swim" ? "aerob" : "suave"; if (W.dep === "Swim") W.min = Math.min(W.min, 60); refInicial(); calcRitmos(); construir(); } pintar(); }
  });
  $("#ed-min").addEventListener("input", e => { W.min = +e.target.value; construir(); pintar(); });
  $("#ed-add").addEventListener("click", () => { W.propio = true; W.pasos.push(nuevoPaso(W.pasos.length ? "trab" : "cal")); ab = String(W.pasos.length - 1); pintar(); });
  $("#ed-add-rep").addEventListener("click", () => { W.pasos.push({ k: "rep", n: 4, pasos: [nuevoPaso("trab"), Object.assign(nuevoPaso("rec"), W.dep === "Swim" ? { dt: "time", dv: 20, tt: "zr", ta: "1" } : {})] }); W.propio = true; ab = null; pintar(); });
  $("#ed-nombre").addEventListener("input", e => { W.nombre = e.target.value; store.set("endurace-editor-borrador", W); });
  $("#ed-fecha").addEventListener("input", e => { W.fecha = e.target.value; store.set("endurace-editor-borrador", W); });
  $("#ed-ref").addEventListener("input", () => { store.set("endurace-editor-ref-" + W.dep, $("#ed-ref").value); calcRitmos(); if (!W.propio) construir(); pintar(); });
  const refInicial = () => { $("#ed-ref").value = store.get("endurace-editor-ref-" + W.dep, "") || DEP[W.dep].def || ""; };
  $("#ed-copiar").addEventListener("click", async () => { try { await navigator.clipboard.writeText(texto()); $("#ed-copiar").textContent = "Copiado ✓"; setTimeout(() => $("#ed-copiar").textContent = "Copiar texto", 1500); } catch (e) {} });

  /* ---------- Formato de Garmin (Training API) ---------- */
  const G_DEP = { Run: "RUNNING", Ride: "CYCLING", Swim: "LAP_SWIMMING" };
  const G_INT = { cal: "WARMUP", calma: "COOLDOWN", rec: "RECOVERY", trab: "INTERVAL", rodaje: "ACTIVE", tec: "ACTIVE", correr: "ACTIVE", andar: "RECOVERY" };
  const ZR_RUN = { 1: ["E", 30], 2: ["E", 0], 3: ["M", 0], 4: ["T", 0], 5: ["I", 0] };
  const vel = (seg, por) => +(por / seg).toFixed(4);   /* ritmo (s por km o por 100 m) → m/s */
  function gObjetivo(p, o) {
    const swim = W.dep === "Swim", por = swim ? 100 : 1000;
    let r = null, m = 0;
    if (p.tt === "rit" && ritmos[p.ta]) { r = ritmos[p.ta]; m = swim ? 2 : p.ta === "E" ? 15 : 5; }
    else if (p.tt === "ritx" && ps(p.ta)) { const a = ps(p.ta), b = ps(p.tb) || a; r = (a + b) / 2; m = Math.max(swim ? 2 : 3, Math.abs(a - b) / 2); }
    else if (p.tt === "zr" && !swim && ritmos[(ZR_RUN[p.ta] || [])[0]]) { r = ritmos[ZR_RUN[p.ta][0]] + ZR_RUN[p.ta][1]; m = 10; }
    if (swim) {
      if (r) Object.assign(o, { secondaryTargetType: "PACE_ZONE", secondaryTargetValueLow: vel(r + m, 100), secondaryTargetValueHigh: vel(r - m, 100) });
      else if (p.tt === "zr") Object.assign(o, { secondaryTargetType: "SWIM_INSTRUCTION", secondaryTargetValueLow: [3, 3, 4, 5, 6][(+p.ta || 2) - 1] });
      return o;
    }
    if (r) return Object.assign(o, { targetType: "PACE", targetValueLow: vel(r + m, por), targetValueHigh: vel(r - m, por) });
    if (p.tt === "zhr") return Object.assign(o, { targetType: "HEART_RATE", targetValue: +p.ta });
    if (p.tt === "zw") return Object.assign(o, { targetType: "POWER", targetValue: +p.ta });
    if (p.tt === "ftp" && +p.ta) { const a = +p.ta, b = +p.tb || a + 5; return Object.assign(o, { targetType: "POWER", targetValueLow: Math.min(a, b), targetValueHigh: Math.max(a, b), targetValueType: "PERCENT" }); }
    return Object.assign(o, { targetType: "OPEN" });
  }
  function aGarmin() {
    const swim = W.dep === "Swim"; let n = 0;
    const paso = p => {
      const descanso = swim && p.tipo === "rec" && p.dt === "time";
      const o = { type: "WorkoutStep", stepOrder: ++n, intensity: descanso ? "REST" : G_INT[p.tipo] || "ACTIVE", description: NOMBRES[p.tipo] || "",
        durationType: descanso ? "FIXED_REST" : p.dt === "time" ? "TIME" : "DISTANCE", durationValue: Math.round(p.dv), durationValueType: p.dt === "dist" ? "METER" : null,
        targetType: null, targetValue: null, targetValueLow: null, targetValueHigh: null, targetValueType: null,
        secondaryTargetType: null, secondaryTargetValue: null, secondaryTargetValueLow: null, secondaryTargetValueHigh: null, secondaryTargetValueType: null,
        strokeType: swim && !descanso ? "FREESTYLE" : null, drillType: null, equipmentType: swim ? "NONE" : null,
        exerciseCategory: null, exerciseName: null, weightValue: null, weightDisplayUnit: null };
      return descanso ? o : gObjetivo(p, o);
    };
    const pasos = [];
    W.pasos.forEach(b => {
      if (b.k !== "rep") { pasos.push(paso(b)); return; }
      const rep = { type: "WorkoutRepeatStep", stepOrder: ++n, repeatType: "REPEAT_UNTIL_STEPS_CMPLT", repeatValue: b.n, skipLastRestStep: swim, steps: [] };
      rep.steps = b.pasos.map(paso); pasos.push(rep);
      /* En natación el reloj se salta el último descanso del bloque: se añade aparte (lo pide Garmin) */
      const ult = b.pasos[b.pasos.length - 1];
      if (swim && ult && ult.tipo === "rec" && ult.dt === "time") pasos.push(paso(ult));
    });
    const pool = swim ? { poolLength: 25, poolLengthUnit: "METER" } : { poolLength: null, poolLengthUnit: null };
    return { workoutName: (W.nombre || "").trim() || "Entreno ENDURACE LAB", description: ((W.propio ? "Entreno hecho a tu medida en ENDURACE LAB." : W.para || paraTxt(W.dep, W.tipo)) + "\n\nCreado con ENDURACE LAB · endurace-lab.com").trim().slice(0, 1024),
      sport: G_DEP[W.dep], ...pool, isSessionTransitionEnabled: false,
      segments: [{ segmentOrder: 1, sport: G_DEP[W.dep], ...pool, steps: pasos }] };
  }

  /* ---------- Garmin: conexión y envío ---------- */
  const GA = window.Garmin, G = { ok: false };
  async function pintarGarmin() {
    const caja = $("#ed-garmin"); if (!caja) return;
    if (!GA || !GA.beta) { caja.hidden = true; $("#ed-enviar-garmin").hidden = true; return; }
    caja.hidden = false;
    const e = await GA.estado(); G.ok = !!e.conectado; G.visto = !e.error;
    $("#ed-g-on").hidden = !G.ok; $("#ed-g-off").hidden = G.ok;
    $("#ed-g-sin").hidden = !e.sinCuenta;
    $("#ed-enviar-garmin").hidden = !G.ok; puntoReloj();
    const sa = $("#ed-g-sinact"); if (sa) sa.hidden = !(G.ok && (e.permisos || []).length && !(e.permisos || []).includes("ACTIVITY_EXPORT"));
    const gp = $("#ed-g-gps"); if (gp) gp.checked = !!e.gps;
    const des = $("#ed-g-des"); if (des) { $("#ed-g-des-l").hidden = e.descanso == null; des.checked = !!e.descanso; $("#ed-g-des-p").hidden = !(e.descanso && !e.salud); }
    const per = e.permisos || [], sh = $("#ed-g-sinhist"); if (sh) sh.hidden = !(G.ok && per.length && !per.includes("HISTORICAL_DATA_EXPORT"));
    pintarCal();
    $("#ed-enviar").className = G.ok ? "button button-outline" : "button button-orange";
    $("#ed-enviar").textContent = G.ok ? "Enviar a Intervals.icu" : "Enviar a mi reloj ↗";
    pintarPlan(); document.dispatchEvent(new Event("endurace-reloj"));
  }
  /* Recorridos GPS (desactivado por defecto) y recuperar actividades que no llegaron */
  $("#ed-g-gps") && $("#ed-g-gps").addEventListener("change", async e => {
    const si = e.target.checked, m = $("#ed-g-msg2");
    if (!si && !confirm("¿Dejar de guardar tus recorridos GPS? Se borrarán los que ya tenías guardados.")) { e.target.checked = true; return; }
    m.textContent = "Guardando…";
    try { await GA.gps(si); m.textContent = si ? "Hecho ✓ Los entrenos que lleguen desde ahora traerán su recorrido. Para los anteriores, pulsa «Recuperar mis actividades»." : "Hecho ✓ Ya no se guardan tus recorridos y se han borrado los que había."; }
    catch (err) { e.target.checked = !si; m.textContent = String(err); }
  });
  /* Descanso: sueño, pulso en reposo y HRV (desactivado por defecto; la tarjeta está en Hoy, descanso.js) */
  $("#ed-g-des") && $("#ed-g-des").addEventListener("change", async e => {
    const si = e.target.checked, m = $("#ed-g-msg2");
    if (!si && !confirm("¿Dejar de usar tu descanso? Se borrarán las noches que ya tenías guardadas.")) { e.target.checked = true; return; }
    m.textContent = "Guardando…"; e.target.disabled = true;
    try {
      const r = await GA.descanso(si) || {}; $("#ed-g-des-p").hidden = !(si && !r.salud); if (window.Medir) Medir("descanso_garmin", { si });
      m.textContent = !si ? "Hecho ✓ Ya no usamos tu descanso y se ha borrado lo que había." : r.salud ? "Hecho ✓ Duerme con el reloj puesto y mañana lo verás en «Hoy»." : "Casi está: falta tu permiso en Garmin.";
    } catch (err) { e.target.checked = !si; m.textContent = String(err); }
    e.target.disabled = false;
  });
  $("#ed-g-des-ir") && $("#ed-g-des-ir").addEventListener("click", async () => { const m = $("#ed-g-msg2"); m.textContent = "Abriendo Garmin…"; try { await GA.conectar("/entrenos#reloj"); } catch (err) { m.textContent = String(err); } });
  $("#ed-g-recuperar") && $("#ed-g-recuperar").addEventListener("click", async e => {
    const m = $("#ed-g-msg2"), b = e.target; b.disabled = true; m.textContent = "Pidiéndoselo a Garmin…";
    try {
      const r = await GA.recuperar(14) || {}, n = +r.plan || 0;
      const plan = n ? (n === 1 ? "He vuelto a traer 1 entreno planificado de tu calendario de Garmin. " : `He vuelto a traer ${n} entrenos planificados de tu calendario de Garmin. `) : "";
      m.textContent = r.historico === false ? plan + "Para recuperar tus actividades anteriores, Garmin necesita el permiso de datos históricos. Las nuevas te llegarán solas."
        : r.yaPedido ? plan + "Ya lo habías pedido hace poco. Garmin las está mandando: vuelve en unos minutos."
        : plan + "Hecho ✓ Garmin mandará tus actividades de las últimas 2 semanas en unos minutos. Después recarga el calendario.";
      if (n) { CAL.datos = null; pintarCal(); }
    }
    catch (err) { m.textContent = String(err); }
    finally { setTimeout(() => { b.disabled = false; }, 30000); }
  });
  $("#ed-g-conectar") && $("#ed-g-conectar").addEventListener("click", async () => { const m = $("#ed-g-msg"); m.textContent = "Abriendo Garmin…"; try { await GA.conectar("/entrenos"); } catch (e) { m.textContent = String(e); } });
  $("#ed-g-desconectar") && $("#ed-g-desconectar").addEventListener("click", async () => { if (!confirm("¿Desconectar tu cuenta de Garmin? Dejaremos de poder enviarle entrenos y se borrarán los entrenos y actividades de Garmin guardados en tu cuenta.")) return; try { await GA.desconectar(); if (window.Agenda) await Agenda.sinGarmin(); } catch (e) { $("#ed-g-msg").textContent = String(e); } pintarGarmin(); });
  $("#ed-enviar-garmin") && $("#ed-enviar-garmin").addEventListener("click", async () => {
    const msg = $("#ed-msg"), bt = $("#ed-enviar-garmin");
    if (!W.pasos.length) { msg.textContent = "Añade al menos un paso."; return; }
    if (!W.fecha) { msg.textContent = "Elige el día del entreno."; return; }
    msg.textContent = "Enviando a Garmin…"; bt.disabled = true;
    try {
      await GA.enviar(aGarmin(), W.fecha, paraCal(W)); CAL.datos = null;
      msg.innerHTML = `Enviado a tu calendario de Garmin Connect para el ${new Date(W.fecha + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })} ✓ Sincroniza el reloj y lo verás en el calendario del día.`;
    } catch (e) { msg.textContent = String(e); }
    bt.disabled = false;
  });

  /* ---------- Intervals.icu ---------- */
  const IV = "https://intervals.icu/api/v1", LSK = "endurace-intervals";
  const clave = () => { try { return localStorage.getItem(LSK) || ""; } catch (e) { return ""; } };
  const auth = k => ({ Authorization: "Basic " + btoa("API_KEY:" + k) });
  const pintarConexion = () => { const k = clave(); $("#ed-conectado").hidden = !k; $("#ed-conectar").hidden = !!k; if (k) $("#ed-iv").open = true; puntoReloj(); };
  $("#ed-guardar-clave").addEventListener("click", async () => {
    const k = $("#ed-clave").value.trim(), msg = $("#ed-clave-msg");
    if (k.length < 10) { msg.textContent = "Esa clave es demasiado corta. Cópiala entera desde Intervals.icu."; return; }
    msg.textContent = "Comprobando…";
    try {
      const r = await fetch(IV + "/athlete/0", { headers: auth(k) });
      if (r.status === 401 || r.status === 403) throw "Intervals.icu no acepta esa clave.";
      if (!r.ok) throw `Intervals.icu ha respondido con un error (${r.status}).`;
      const a = await r.json(); localStorage.setItem(LSK, k); $("#ed-clave").value = "";
      msg.textContent = ""; $("#ed-quien").textContent = a.name || a.firstname || "tu cuenta"; pintarConexion();
    } catch (e) { msg.textContent = typeof e === "string" ? e : "No he podido conectar con Intervals.icu. Revisa tu conexión."; }
  });
  $("#ed-desconectar").addEventListener("click", () => { try { localStorage.removeItem(LSK); } catch (e) {} pintarConexion(); });
  $("#ed-enviar").addEventListener("click", async () => {
    const msg = $("#ed-msg"), k = clave();
    if (!W.pasos.length) { msg.textContent = "Añade al menos un paso."; return; }
    if (!W.fecha) { msg.textContent = "Elige el día del entreno."; return; }
    if (!k) { msg.textContent = "Primero conecta tu reloj en la pestaña «Mi reloj»."; setTimeout(() => verPestana("reloj", true), 1200); return; }
    const r = resumen();
    const cuerpo = { category: "WORKOUT", start_date_local: W.fecha + "T00:00:00", type: W.dep, name: W.nombre.trim() || "Entreno ENDURACE LAB", description: texto() + "\n\nCreado con ENDURACE LAB · endurace-lab.com" };
    if (r.exacto && r.s) cuerpo.moving_time = Math.round(r.s);
    msg.textContent = "Enviando…"; $("#ed-enviar").disabled = true;
    try {
      const res = await fetch(IV + "/athlete/0/events", { method: "POST", headers: { ...auth(k), "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      if (res.status === 401 || res.status === 403) throw "Intervals.icu no acepta tu clave. Vuelve a conectarla.";
      if (!res.ok) throw `Intervals.icu ha respondido con un error (${res.status}).`;
      const ev = await res.json();
      msg.innerHTML = `Enviado a tu calendario de Intervals.icu para el ${new Date(W.fecha + "T00:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })} ✓ <a href="https://intervals.icu/calendar" target="_blank" rel="noopener">Ver en Intervals</a>`;
      const hist = store.get("endurace-editor-enviados", []); hist.unshift({ id: ev.id, n: cuerpo.name, f: W.fecha, d: W.dep }); store.set("endurace-editor-enviados", hist.slice(0, 20));
    } catch (e) { msg.textContent = typeof e === "string" ? e : "No he podido enviarlo. Revisa tu conexión e inténtalo de nuevo."; }
    $("#ed-enviar").disabled = false;
  });

  /* ---------- Planes de semana: para quien no sabe qué entrenar ---------- */
  const S = (d, dep, tipo, min, nivel) => ({ d, dep, tipo, min, nivel });
  const PLANES = [
    { k: "empezar", n: "Empezar a correr", dsc: "Desde cero · 3 días", para: "Tres días de correr y caminar, con un día de descanso entre medias. Cuando acabes las tres sesiones con ganas de más, sube de nivel en el editor: poco a poco, correr pasará a ser la parte larga.", s: [S(1, "Run", "empezar", 30, 0), S(3, "Run", "empezar", 30, 0), S(5, "Run", "empezar", 35, 0)] },
    { k: "10k", n: "Mejorar mi 10K", dsc: "Ya corres · 3 días", para: "Series para subir tu VO2máx, un rodaje suave para asimilarlas y una tirada larga para la resistencia. Deja al menos un día entre las series y la tirada. En 6 a 8 semanas lo notarás en tu 10K.", s: [S(1, "Run", "largas", 50, 1), S(3, "Run", "suave", 40, 1), S(6, "Run", "largo", 70, 0)] },
    { k: "half", n: "Media maratón", dsc: "Ya corres · 4 días", para: "Umbral, rodaje suave, series cortas y tirada larga: cada sesión dura lleva un día suave detrás. Si un día no te encuentras bien, cámbiala por un rodaje suave; una sesión no cambia tu media, una lesión sí.", s: [S(1, "Run", "umbral", 55, 1), S(2, "Run", "suave", 40, 1), S(4, "Run", "cortas", 45, 1), S(6, "Run", "largo", 100, 1)] },
    { k: "tri", n: "Empezar en triatlón", dsc: "Nadar, bici y correr · 5 días", para: "Dos días de agua, uno largo de bici y dos de carrera, todo a intensidad baja: primero construyes la base y la técnica, y la intensidad llega después. Si te falta tiempo, recorta la carrera antes que la natación.", s: [S(0, "Swim", "tecnica", 40, 0), S(1, "Run", "suave", 35, 0), S(3, "Swim", "aerob", 40, 0), S(5, "Ride", "resist", 90, 0), S(6, "Run", "largo", 50, 0)] },
    { k: "bici", n: "Mejorar en bici", dsc: "Rodillo o carretera · 3 días", para: "Umbral y tempo entre semana y una salida larga en Z2 el fin de semana. Pon tu FTP en Mi cuenta para ver los vatios y repite el test cada 6 semanas para que sigan siendo tuyos.", s: [S(1, "Ride", "umbral", 60, 1), S(3, "Ride", "tempo", 60, 1), S(5, "Ride", "resist", 120, 1)] },
    { k: "nado", n: "Nadar mejor", dsc: "Piscina · 3 días", para: "Técnica, base aeróbica y ritmo umbral (CSS). Pon tu ritmo por 100 m para que las series vayan a tu ritmo y actualízalo cada mes con un 400 y un 200 a tope.", s: [S(0, "Swim", "tecnica", 45, 0), S(2, "Swim", "aerob", 45, 1), S(4, "Swim", "css", 45, 1)] },
  ];
  const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], DEPN = { Run: "Carrera", Swim: "Natación", Ride: "Bici" };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const lunes = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return iso(d); };
  const masDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  let PL = store.get("endurace-editor-plan", null);
  if (!PL || !PLANES.some(p => p.k === PL.k) || !PL.ini || PL.ini < iso(new Date())) PL = Object.assign({ k: "", ini: lunes() }, PL && PLANES.some(p => p.k === PL.k) ? { k: PL.k } : {});
  /* Desde las páginas de planes (/planes/…): entrenos?plan=10k#planes abre ese plan */
  const PLAN_URL = (() => { const q = new URLSearchParams(location.search).get("plan"); return q && PLANES.some(p => p.k === q) ? q : ""; })();
  if (PLAN_URL && PL.k !== PLAN_URL) PL = { k: PLAN_URL, ini: lunes() };
  /* Monta una sesión del plan sin tocar el entreno que tienes en el editor */
  function sesion(x, fecha, cambio) {
    const W0 = W, r0 = ritmos, ab0 = ab;
    W = cambio ? JSON.parse(JSON.stringify({ ...cambio, fecha })) : { dep: x.dep, tipo: x.tipo, min: x.min, nivel: x.nivel, nombre: "", fecha, pasos: [] };
    ritmos = ritmosDe(W.dep, ps(store.get("endurace-editor-ref-" + W.dep, "") || DEP[W.dep].def || ""));
    if (!cambio) construir();
    const out = { ...W, txt: texto(), r: resumen(), garmin: aGarmin(), seg: W.pasos.reduce((t, b) => t + (b.k === "rep" ? b.n * b.pasos.reduce((x, p) => x + segs(p), 0) : segs(b)), 0) };
    W = W0; ritmos = r0; ab = ab0;
    return out;
  }
  const semana = () => { const p = PLANES.find(p => p.k === PL.k), c = PL.cambios || {}; return p ? p.s.map((x, i) => sesion(x, masDias(PL.ini, x.d), c[i])) : []; };
  /* Si el entreno del editor viene de un día del plan, lo que cambies se guarda en ese día */
  const ligado = () => W.plan && W.plan.k === PL.k && PLANES.some(p => p.k === PL.k);
  function enPlan() {
    const b = $("#ed-enplan"); if (!b) return;
    if (!ligado()) { b.hidden = true; return; }
    const p = PLANES.find(p => p.k === PL.k), i = W.plan.i, f = new Date(masDias(PL.ini, p.s[i].d) + "T12:00:00");
    PL.cambios = PL.cambios || {};
    /* Solo cuenta como cambio si es distinto del entreno que propone el plan */
    const base = sesion(p.s[i], W.fecha);
    if (base.dep === W.dep && base.nombre === W.nombre && JSON.stringify(base.pasos) === JSON.stringify(W.pasos)) delete PL.cambios[i];
    else PL.cambios[i] = { dep: W.dep, tipo: W.tipo, min: W.min, nivel: W.nivel, nombre: W.nombre, pasos: W.pasos, propio: W.propio };
    store.set("endurace-editor-plan", PL); paraRodillo();
    b.hidden = false;
    b.innerHTML = `<span>Estás cambiando el <b>${f.toLocaleDateString("es-ES", { weekday: "long", day: "numeric" })}</b> de tu plan «${p.n}». Toca un paso para cambiarlo; los cambios se guardan solos en el plan.</span><span class="ed-enplan-b"><button type="button" class="ed-mini" id="ed-enplan-volver">✓ Hecho</button><button type="button" class="ed-mini" id="ed-enplan-soltar">Deshacer cambios de este día</button></span>`;
    pintarPlanLista();
  }
  document.addEventListener("click", e => {
    if (e.target.closest("#ed-enplan-volver")) { editarEnPlan(false); $("#ed-sem-list").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (e.target.closest("#ed-enplan-soltar") && ligado()) {
      const p = PLANES.find(p => p.k === PL.k), i = W.plan.i, x = p.s[i];
      delete PL.cambios[i]; W = { dep: x.dep, tipo: x.tipo, min: x.min, nivel: x.nivel, nombre: "", fecha: W.fecha, pasos: [], plan: W.plan };
      refInicial(); calcRitmos(); construir(); pintar();
    }
  });
  function pintarPlan() {
    $("#ed-planes").innerHTML = PLANES.map(p => `<button type="button" role="radio" data-plan="${p.k}" aria-checked="${PL.k === p.k}"><b>${p.n}</b><small>${p.dsc}</small></button>`).join("");
    const p = PLANES.find(p => p.k === PL.k); $("#ed-semana").hidden = !p;
    store.set("endurace-editor-plan", PL);
    paraRodillo(); pintarMisRitmos(); pintarInvita(false);
    if (!p) return;
    $("#ed-sem-ini").value = PL.ini; $("#ed-sem-para").textContent = p.para;
    $("#ed-sem-enviar").textContent = G.ok ? "Enviar la semana a mi Garmin ↗" : "Enviar la semana a mi reloj ↗";
    pintarPlanLista();
  }
  /* Desglose corto: «Calentamiento 15 min · 6 × (800 m + 2 min) · Calma 10 min» */
  function desglose(x) {
    const W0 = W; W = x;
    const d = p => durH(p), uno = p => `${NOMBRES[p.tipo]} ${d(p)}`;
    const t = x.pasos.map(b => b.k === "rep" ? `${b.n} × (${b.pasos.map(d).join(" + ")})` : uno(b)).join(" · ");
    W = W0; return t;
  }
  /* Los días de bici del plan, listos para hacerlos en el rodillo (rodillo.js los lee) */
  let bicisPlan = [];   /* las próximas del plan hasta la carrera (las pone plan.js) */
  function paraRodillo(L) { if (Array.isArray(L)) bicisPlan = L;
    try { const S = PLANES.some(p => p.k === PL.k) ? semana().filter(x => x.dep === "Ride" && x.pasos.length) : []; store.set("endurace-rodillo-plan", [...bicisPlan, ...S].map(x => ({ dep: "Ride", nombre: x.nombre, fecha: x.fecha, pasos: x.pasos }))); } catch (e) {} }
  function pintarPlanLista() {
    if (!PLANES.some(p => p.k === PL.k)) return;
    const c = PL.cambios || {};
    $("#ed-sem-list").innerHTML = semana().map((x, i) => { const f = new Date(x.fecha + "T12:00:00"), r = Math.round((x.r.exacto && x.r.s ? x.r.s : x.seg || x.min * 60) / 60); return `<li${ligado() && W.plan.i === i ? ' class="on"' : ""}><span class="ed-sem-d">${DIAS[(f.getDay() + 6) % 7]}<small>${f.getDate()}</small></span><div><b>${esc(x.nombre || "Entreno")}</b><small>${DEPN[x.dep]} · ${r >= 60 ? Math.floor(r / 60) + " h" + (r % 60 ? " " + r % 60 + " min" : "") : r + " min"}${c[i] ? ' · <em>cambiado por ti</em>' : ""}</small><span class="ed-des">${esc(desglose(x))}</span></div><button type="button" class="ed-mini" data-sem="${i}">Ver y cambiar</button></li>`; }).join("");
  }
  $("#ed-planes").addEventListener("click", e => { const b = e.target.closest("[data-plan]"); if (!b) return; PL.k = PL.k === b.dataset.plan ? "" : b.dataset.plan; PL.cambios = {}; $("#ed-sem-msg").textContent = ""; pintarPlan();
    if (PL.k) { if (window.Medir) Medir("plan_elegido", { plan: PL.k, desde: "entrenos" }); alaSemana(); } });
  function alaSemana() { setTimeout(() => { const s = $("#ed-semana"); if (s && !s.hidden) s.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }

  /* ---------- Tus ritmos dentro del plan: el plan dice «con tus ritmos», así que los pide aquí mismo ---------- */
  function depsRitmo(p) { return [...new Set(p.s.map(x => x.dep))].filter(d => MR[d] && !(d === "Run" && p.k === "empezar")); }
  function chipsRit(d, t) {
    if (!t) return `<span class="mute">Ponlo y cada entreno de la semana irá a tu ritmo.</span>`;
    const r = ritmosDe(d, t), R = DEP[d].RIT;
    return Object.keys(R).map(k => `<span><b>${R[k]}</b> ${mmss(r[k])}${d === "Swim" ? "/100" : ""}</span>`).join("");
  }
  function pintarMisRitmos() {
    const box = $("#ed-misrit"), p = PLANES.find(p => p.k === PL.k); if (!box) return;
    const ds = p ? depsRitmo(p) : []; box.hidden = !ds.length; if (!ds.length) return;
    if (box.contains(document.activeElement)) return;   /* no repintar mientras escribes */
    let falta = false;
    box.innerHTML = ds.map(d => { const v = store.get("endurace-editor-ref-" + d, "") || DEP[d].def || "", t = ps(v), ok = MR[d].ok(t); if (!ok) falta = true;
      return `<div class="ed-mr"><label for="ed-mr-${d}">${MR[d].n}<small>${MR[d].ayuda}</small></label><input id="ed-mr-${d}" data-mr="${d}" inputmode="numeric" autocomplete="off" placeholder="${MR[d].ph}" value="${esc(v)}"><div class="ed-rit" id="ed-mr-r-${d}">${chipsRit(d, ok ? t : 0)}</div></div>`; }).join("");
    box.classList.toggle("falta", falta);
  }
  $("#ed-misrit").addEventListener("input", e => {
    const i = e.target.closest("[data-mr]"); if (!i) return;
    const d = i.dataset.mr, t = ps(i.value), ok = MR[d].ok(t);
    store.set("endurace-editor-ref-" + d, i.value.trim());
    $("#ed-mr-r-" + d).innerHTML = chipsRit(d, ok ? t : 0);
    $("#ed-misrit").classList.toggle("falta", [...$("#ed-misrit").querySelectorAll("[data-mr]")].some(x => !MR[x.dataset.mr].ok(ps(x.value))));
    if (!ok) return;
    pintarPlanLista(); paraRodillo();
    if (W.dep === d) { refInicial(); calcRitmos(); }
    if (!medidoR[d]) { medidoR[d] = 1; if (window.Medir) Medir("ritmos_puestos", { dep: d, plan: PL.k }); }
  });

  /* ---------- Sin sesión: invitar a la cuenta justo cuando tiene sentido (ya tienes tu semana) ---------- */
  function pintarInvita(enviado) {
    const b = $("#ed-invita"); if (!b) return;
    if (SESION || !PLANES.some(p => p.k === PL.k)) { b.hidden = true; return; }
    b.hidden = false;
    if (!b.dataset.visto || (enviado && b.dataset.visto !== "2")) { b.dataset.visto = enviado ? "2" : "1"; if (window.Medir) Medir("invitacion_cuenta_vista", { donde: "plan", enviado: !!enviado }); }
    b.innerHTML = `<b>${enviado ? "Guarda tu semana en tu cuenta" : "Tu plan, siempre contigo"}</b>
      <p>Crea tu cuenta gratis: tus ritmos y tu carrera quedan guardados en cualquier móvil, y en <strong>Hoy</strong> ves cuánto falta para tu carrera y qué toca cada día.</p>
      <div class="fila"><a class="button button-orange" href="mi-cuenta?modo=crear&volver=entrenos" data-medir="invitacion_cuenta_clic" data-donde="plan">Crear mi cuenta gratis <span>→</span></a><span class="ya">¿Ya la tienes? <a href="mi-cuenta?modo=entrar&volver=entrenos">Entra</a></span></div>`;
  }
  $("#ed-sem-ini").addEventListener("input", e => { if (e.target.value) { PL.ini = e.target.value; pintarPlan(); } });
  $("#ed-sem-list").addEventListener("click", e => {
    const b = e.target.closest("[data-sem]"); if (!b) return;
    const p = PLANES.find(p => p.k === PL.k), i = +b.dataset.sem, x = p.s[i], c = (PL.cambios || {})[i], fecha = masDias(PL.ini, x.d);
    W = c ? { ...JSON.parse(JSON.stringify(c)), fecha } : { dep: x.dep, tipo: x.tipo, min: x.min, nivel: x.nivel, nombre: "", fecha, pasos: [] };
    W.plan = { k: PL.k, i };
    refInicial(); calcRitmos(); if (!c) construir(); else ab = null; pintar();
    editarEnPlan(true);
  });
  $("#ed-sem-enviar").addEventListener("click", async () => {
    const msg = $("#ed-sem-msg"), k = clave(), lista = semana();
    if (!lista.length) return;
    if (!G.ok && !k) { msg.textContent = "Primero conecta tu reloj en la pestaña «Mi reloj»."; setTimeout(() => verPestana("reloj", true), 1200); return; }
    const bt = $("#ed-sem-enviar"); bt.disabled = true; let ok = 0;
    try {
      for (const x of lista) { msg.textContent = G.ok ? `Enviando a Garmin ${ok + 1} de ${lista.length}…` : `Enviando ${ok + 1} de ${lista.length}…`; await enviarUna(x); ok++; }
      if (G.ok) msg.textContent = `Semana enviada: ${ok} entrenos en tu calendario de Garmin Connect ✓ Sincroniza el reloj.`;
      else msg.innerHTML = `Semana enviada: ${ok} entrenos en tu calendario de Intervals.icu ✓ <a href="https://intervals.icu/calendar" target="_blank" rel="noopener">Ver en Intervals</a>`;
      pintarInvita(true); if (window.Medir) Medir("semana_enviada", { plan: PL.k, n: ok });
    } catch (e) { msg.textContent = (ok ? `Se enviaron ${ok} de ${lista.length}. ` : "") + (typeof e === "string" ? e : "No he podido enviarlo. Revisa tu conexión e inténtalo de nuevo."); }
    bt.disabled = false;
  });
  /* Manda una sesión al reloj: directa a Garmin o, si no, al calendario de Intervals.icu. Lanza un texto si falla. */
  async function enviarUna(x) {
    if (G.ok) { const r = await GA.enviar(x.garmin, x.fecha, paraCal(x)); CAL.datos = null; return r; }
    const cuerpo = { category: "WORKOUT", start_date_local: x.fecha + "T00:00:00", type: x.dep, name: x.nombre, description: x.txt + (x.pie || "\n\nCreado con ENDURACE LAB · endurace-lab.com") };
    if (x.r && x.r.exacto && x.r.s) cuerpo.moving_time = Math.round(x.r.s);
    const res = await fetch(IV + "/athlete/0/events", { method: "POST", headers: { ...auth(clave()), "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    if (res.status === 401 || res.status === 403) throw "Intervals.icu no acepta tu clave. Vuelve a conectarla.";
    if (!res.ok) throw `Intervals.icu ha respondido con un error (${res.status}).`;
    const ev = await res.json();
    const hist = store.get("endurace-editor-enviados", []); hist.unshift({ id: ev.id, n: x.nombre, f: x.fecha, d: x.dep }); store.set("endurace-editor-enviados", hist.slice(0, 20));
    return ev;
  }


  /* ---------- Editar un día del plan dentro del propio plan ---------- */
  function editarEnPlan(si) {
    const card = $("#ed-pasos-card"), hueco = $("#ed-sem-edit");
    if (si) {
      hueco.appendChild(card); hueco.hidden = false;
      if ($("#pane-planes").hidden) verPestana("planes");
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      const crear = $("#pane-crear .ed-wrap > div"); if (card.parentNode !== crear) crear.appendChild(card);
      hueco.hidden = true; if (W.plan) { delete W.plan; pintar(); }
      pintarPlanLista();
    }
  }


  /* ---------- Calendario (día a día): lo que te pones y lo que haces, sincronizado con Garmin ---------- */
  const CAL = { mes: null, dia: iso(new Date()), datos: null, rango: "", edit: null, previo: null };
  CAL.mes = new Date(); CAL.mes.setDate(1);
  /* entrenos?dia=AAAA-MM-DD#cal abre el calendario en ese día (desde «Hoy») */
  { const q = new URLSearchParams(location.search).get("dia"); if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) { CAL.dia = q; const d = new Date(q + "T12:00:00"); CAL.mes = new Date(d.getFullYear(), d.getMonth(), 1); } }
  const snap = x => ({ dep: x.dep, tipo: x.tipo, min: x.min, nivel: x.nivel, nombre: x.nombre || "", pasos: x.pasos, propio: !!x.propio, ...(x.pl ? { pl: x.pl } : {}) });   /* pl: viene del plan hasta la carrera */
  const paraCal = x => ({ desglose: desglose(x), editor: snap(x) });
  const famG = t => /SWIM/.test(t) ? "LAP_SWIMMING" : /RUN/.test(t) ? "RUNNING" : /CYCL|BIK|RIDE/.test(t) ? "CYCLING" : t;
  const DEPG = { RUNNING: "Carrera", CYCLING: "Bici", LAP_SWIMMING: "Natación" };
  const datosAct = a => { const p = [], m = Math.round((a.segundos || 0) / 60);
    if (m) p.push(m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`);
    if (a.metros) p.push(famG(a.deporte) === "LAP_SWIMMING" ? `${Math.round(a.metros)} m` : `${(a.metros / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`);
    if (a.fc_media) p.push(`${a.fc_media} ppm`); if (a.potencia) p.push(`${a.potencia} W`);
    return p.join(" · "); };
  function rejilla() {
    const ini = new Date(CAL.mes); ini.setDate(1 - ((ini.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return iso(d); });
  }
  /* Cada día: entrenos del calendario (hecho / pendiente / no hecho) y actividades que no venían de un entreno */
  function delDia(f) {
    if (!CAL.datos) return [];
    const hoy = iso(new Date()), porId = new Map(CAL.datos.actividades.map(a => [a.summary_id, a]));
    const usadas = new Set(CAL.datos.entrenos.map(x => x.actividad).filter(Boolean));
    /* Un entreno planificado sin actividad de Garmin cuenta como hecho si ese día hay una de Intervals o subida del mismo deporte */
    const enlace = new Map();
    const fuera = x => /^ext:/.test(x.actividad || "");   /* hecho según TrainingPeaks, sin actividad nuestra */
    CAL.datos.entrenos.filter(x => x.fecha === f && (!x.actividad || fuera(x))).forEach(x => {
      const a = CAL.datos.actividades.find(a => a.fecha === f && a.origen && !usadas.has(a.summary_id) && famG(a.deporte) === famG(x.deporte));
      if (a) { enlace.set(x.id, a); usadas.add(a.summary_id); }
    });
    return [
      ...CAL.datos.entrenos.filter(x => x.fecha === f).map(x => { const a = (x.actividad && porId.get(x.actividad)) || enlace.get(x.id), ok = a || fuera(x);
        return { x, a, c: ok ? "ok" : f < hoy ? "no" : "pen", e: ok ? "✓ Hecho" : f < hoy ? "No hecho" : f === hoy ? "Hoy" : "Pendiente", n: x.nombre }; }),
      ...(CAL.datos.descansos || []).filter(x => x.fecha === f).map(x => ({ x, c: "rest", e: "Descanso", n: x.nombre })),
      ...CAL.datos.actividades.filter(a => a.fecha === f && !usadas.has(a.summary_id)).map(a => ({ a, c: "lib", e: "Hecho", n: a.nombre || DEPG[famG(a.deporte)] || "Actividad" })),
    ];
  }
  /* Entrenos que subiste con archivos (.FIT, CSV) o cargaste de Intervals: también salen en el calendario */
  const csvFilas = t => { const out = []; let f = [], c = "", q = false;
    for (let i = 0; i < t.length; i++) { const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { f.push(c); c = ""; } else if (ch === "\n") { f.push(c); out.push(f); f = []; c = ""; } else if (ch !== "\r") c += ch; }
    if (c || f.length) { f.push(c); out.push(f); } return out; };
  const tipoG = t => { t = String(t || "").toLowerCase();
    return /carrera|run|trail/.test(t) ? "RUNNING" : /cicl|bike|bici|ride|cycl/.test(t) ? "CYCLING" : /nata|swim/.test(t) ? "LAP_SWIMMING" : /camin|walk/.test(t) ? "WALKING" : /sender|hik/.test(t) ? "HIKING"
      : /fuerza|strength|gym/.test(t) ? "STRENGTH_TRAINING" : /remo|row/.test(t) ? "ROWING" : /esqu|ski/.test(t) ? "CROSS_COUNTRY_SKIING" : /yoga/.test(t) ? "YOGA" : /p[aá]del/.test(t) ? "PADEL" : t.toUpperCase().replace(/\s+/g, "_") || "OTHER"; };
  async function leerSubidos() {
    try {
      const r = await Cuenta.entrenosLeer(); if (!r || !r.csv) return [];
      const L = csvFilas(r.csv), h = (L.shift() || []).map(x => x.trim().toLowerCase()), k = n => h.indexOf(n);
      const I = { n: k("title"), t: k("workouttype"), d: k("workoutday"), h: k("timetotalinhours"), m: k("distanceinmeters"), hr: k("heartrateaverage"), pw: k("poweraverage"), src: k("fuente") };
      return L.filter(f => f[I.d] && +f[I.h] > 0 && (I.src < 0 || f[I.src] !== "garmin")).map((f, i) => ({
        summary_id: "f:" + f[I.d] + ":" + i, origen: "archivo", fecha: f[I.d].slice(0, 10), deporte: tipoG(f[I.t]), nombre: f[I.n] || "",
        segundos: Math.round(+f[I.h] * 3600), metros: +f[I.m] || 0, fc_media: Math.round(+f[I.hr]) || null, potencia: Math.round(+f[I.pw]) || null }));
    } catch (e) { console.warn("subidos", e); return []; }
  }
  /* ---------- Tus carreras (las mismas que Mi cuenta → Objetivos) dentro del calendario ---------- */
  const DISTC = { corta: "5K–10K", media: "Media maratón", maraton: "Maratón", h70: "Medio Ironman", im: "Ironman", otra: "Otra distancia" };
  const FASESC = { corta: [1, 4, 6], media: [2, 5, 7], maraton: [3, 6, 8], h70: [2, 6, 8], im: [3, 8, 10], otra: [2, 5, 7] };
  const NFASEC = ["Base", "Desarrollo", "Específico", "Puesta a punto"];
  async function leerCarreras() {
    try {
      const d = await Cuenta.datosAhora(); if (Array.isArray(d.carreras)) return d.carreras.filter(c => c && c.d);
      const p = await Cuenta.perfil().catch(() => null); return p && p.carrera && p.carrera.d ? [{ n: p.carrera.n || "", d: p.carrera.d, k: p.carrera.k || "maraton", p: "A" }] : [];
    } catch (e) { return []; }
  }
  /* Fase de entrenamiento de un día respecto a la próxima carrera A */
  function faseDe(f) {
    const L = (CAL.carreras || []).filter(c => c.p === "A" && c.d >= f).sort((a, b) => a.d.localeCompare(b.d)), c = L[0]; if (!c) return -1;
    const sem = (new Date(c.d + "T12:00:00") - new Date(f + "T12:00:00")) / 6048e5, [t, e, b] = FASESC[c.k] || FASESC.otra;
    return sem <= t ? 3 : sem <= t + e ? 2 : sem <= t + e + b ? 1 : sem <= t + e + b + 8 ? 0 : -1;
  }
  async function guardarCarreras(lista) {
    lista = lista.slice().sort((a, b) => a.d.localeCompare(b.d)).slice(-24);
    const d = await Cuenta.datos(); await Cuenta.guardarDatos({ ...d, carreras: lista }); CAL.carreras = lista;
    try {   /* la próxima carrera A también va a tu perfil (la usan la cuenta atrás y LAB PRO) */
      const p = await Cuenta.perfil(); const hoy = iso(new Date()), fut = lista.filter(c => c.d >= hoy), sig = fut.find(c => c.p === "A") || fut[0];
      if (p && p.consentimiento) await Cuenta.guardarPerfil({ carrera: sig ? { n: sig.n, d: sig.d, k: sig.k } : null });
    } catch (e) {}
  }
  function formCarrera(f, i) {
    const c = i >= 0 ? CAL.carreras[i] : { n: "", d: f, k: "maraton", p: "A" };
    return `<form class="ed-race-f" data-race-i="${i}"><label>Nombre<input name="n" value="${esc(c.n || "")}" maxlength="80" placeholder="Ej.: Maratón de Valencia" required></label>
      <div class="ed-race-r"><label>Día<input name="d" type="date" value="${esc(c.d)}" required></label><label>Distancia<select name="k">${Object.entries(DISTC).map(([k, n]) => `<option value="${k}"${c.k === k ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <div class="ed-race-p" role="radiogroup" aria-label="Prioridad">${[["A", "Principal"], ["B", "Importante"], ["C", "Preparación"]].map(([k, n]) => `<label><input type="radio" name="p" value="${k}"${c.p === k ? " checked" : ""}><b>${k}</b> ${n}</label>`).join("")}</div>
      <div class="ac"><button type="submit" class="ed-mini">${i >= 0 ? "Guardar cambios" : "Añadir carrera"}</button><button type="button" class="ed-mini" data-race-cancel>Cancelar</button></div></form>`;
  }

  /* Tus actividades de Intervals.icu: las que no estén ya por Garmin; si coinciden con un entreno subido con archivo,
     manda la de Intervals (tiene página de detalle) */
  function conIntervals(datos, iv) {
    const igual = (x, a) => x.fecha === a.fecha && Math.abs((x.segundos || 0) - a.segundos) <= 300;
    const nuevas = iv.filter(a => !datos.actividades.some(x => !x.origen && igual(x, a)));
    const resto = datos.actividades.filter(x => x.origen !== "archivo" || !nuevas.some(a => igual(x, a)));
    return { ...datos, actividades: [...resto, ...nuevas] };
  }
  /* Junta lo de Garmin con lo subido, sin repetir (mismo día y casi la misma duración) */
  function conSubidos(datos, desde, hasta) {
    const g = datos.actividades, extra = (CAL.subidos || []).filter(a => a.fecha >= desde && a.fecha <= hasta && !g.some(x => x.fecha === a.fecha && (Math.abs((x.segundos || 0) - a.segundos) <= 300 || (famG(x.deporte) === famG(a.deporte) && a.metros > 0 && Math.abs((x.metros || 0) - a.metros) <= a.metros * .03))));
    return { ...datos, actividades: [...g, ...extra] };
  }
  async function pintarCal(sincro) {
    const tab = $("#ed-tab-cal"); if (!tab) return;
    tab.hidden = !(GA && GA.beta) || conCuenta();   /* con cuenta, el calendario tiene su botón en el menú */
    if ($("#pane-cal").hidden) return;
    if (CAL.subidos == null && window.Cuenta && Cuenta.activo) { CAL.subidos = []; CAL.carreras = []; try { if (await Cuenta.usuario()) { [CAL.subidos, CAL.carreras] = await Promise.all([leerSubidos(), leerCarreras()]); CAL.sesion = true; } } catch (e) {} }
    const hay = G.ok || (CAL.subidos && CAL.subidos.length) || CAL.sesion || (window.Intervals && Intervals.clave());
    $("#ed-cal-sin").hidden = !!hay; $("#ed-cal-con").hidden = !hay; $("#ed-cal-g").hidden = G.ok || !G.visto;
    if (!hay) return;
    const dias = rejilla(), rango = dias[0] + "|" + dias[41], msg = $("#ed-cal-msg");
    $("#ed-cal-mes").textContent = CAL.mes.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    if (!CAL.datos || CAL.rango !== rango || sincro || CAL.conG !== G.ok) {
      CAL.rango = rango; CAL.conG = G.ok; dibujarCal(dias);
      if (G.ok || CAL.sesion) {   /* sin Garmin también hay entrenos: los que te pone tu entrenador */
        if (G.ok) { msg.textContent = "Actualizando tu calendario…"; if (sincro || !CAL.datos) await GA.sincronizar(dias[0], dias[41]); }
        try { CAL.datos = await GA.calendario(dias[0], dias[41]); msg.textContent = ""; }
        catch (e) { msg.textContent = String(e); CAL.datos = { entrenos: [], actividades: [] }; }
      } else CAL.datos = { entrenos: [], actividades: [] };
      CAL.datos = conSubidos(CAL.datos, dias[0], dias[41]);
      if (window.Intervals && Intervals.clave()) { try { CAL.datos = conIntervals(CAL.datos, await Intervals.actividades(dias[0], dias[41])); } catch (e) { console.warn("intervals", e); } }
      if (CAL.rango !== rango) return;   /* has cambiado de mes mientras cargaba */
    }
    dibujarCal(dias); if (suave) abrirSuave(); else irAlDia();
    if (window.Agenda) { Agenda.pies(); Agenda.traer().catch(e => console.warn("agenda", e)); }
  }
  /* Han llegado entrenos nuevos de tu entrenador (agenda.js) */
  addEventListener("agenda", () => { CAL.rango = ""; if (!$("#pane-cal").hidden) pintarCal(); });
  function dibujarCal(dias) {
    const hoy = iso(new Date()), mes = CAL.mes.getMonth();
    $("#ed-cal").innerHTML = DIAS.map(d => `<span class="dn">${d}</span>`).join("") + dias.map(f => {
      const d = new Date(f + "T12:00:00"), it = delDia(f), ne = it.filter(r => r.c !== "rest").length, fa = faseDe(f), rc = (CAL.carreras || []).filter(c => c.d === f);
      return `<button type="button" data-dia="${f}" class="${d.getMonth() !== mes ? "fuera" : ""}${f === hoy ? " hoy" : ""}${fa >= 0 ? " ph" + fa : ""}" aria-pressed="${f === CAL.dia}" aria-label="${d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}${ne ? ", " + ne + " entreno" + (ne > 1 ? "s" : "") : ""}"><span class="num">${d.getDate()}</span>${rc.map(c => `<span class="ev race p-${esc(c.p)}">🏁 ${esc(c.n || DISTC[c.k] || "Carrera")}</span>`).join("")}${it.map(r => `<span class="ev ${r.c}">${esc(r.n)}</span>`).join("")}</button>`;
    }).join("");
    let ley = $("#ed-cal-ley"); if (!ley) { ley = document.createElement("div"); ley.id = "ed-cal-ley"; ley.className = "ed-cal-ley"; $("#ed-cal").after(ley); }
    const sigA = (CAL.carreras || []).filter(c => c.p === "A" && c.d >= hoy).sort((a, b) => a.d.localeCompare(b.d))[0];
    ley.innerHTML = sigA ? NFASEC.map((n, i) => `<span class="ph${i}"><i></i>${n}</span>`).join("") + `<span class="mute">hasta ${esc(sigA.n || "tu carrera A")}</span>` : CAL.sesion ? `<span class="mute">Toca un día y añade tu carrera: verás aquí tus fases de entrenamiento.</span>` : "";
    pintarDia();
  }
  /* Lo que hiciste ese día: tus números en tarjetas y, si había entreno previsto, cuánto lo cumpliste */
  function fichaAct(a, x) {
    if (!window.Compartir) return `<div class="d">${esc(datosAct(a))}</div>`;
    const d = Compartir.datos(a), pct = x && x.minutos && a.segundos ? Math.round(a.segundos / 60 / x.minutos * 100) : null;
    if (window.Nado) Nado.completar(a).then(si => { const c = si && document.querySelector(`[data-ficha="${CSS.escape(String(a.summary_id))}"]`); if (c) c.outerHTML = fichaAct(a, x); });   /* natación: el tiempo sin descansos sale del detalle */
    return `<div class="ed-act" data-ficha="${esc(a.summary_id)}"><div class="ed-act-h"><b>${esc(d.hero.v)}</b><small>${esc(d.hero.u.toLowerCase())}</small>${pct ? `<span class="ed-act-ok${pct < 80 || pct > 120 ? " med" : ""}">${pct >= 80 && pct <= 120 ? "✓ Plan cumplido" : "Plan"} · ${pct} %</span>` : ""}</div>` +
      `<dl>${d.st.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>`;
  }
  /* Barras de intensidad de un entreno guardado (para la imagen) */
  function barrasDe(ed) {
    if (!ed || !Array.isArray(ed.pasos) || !ed.pasos.length) return [];
    const lista = []; ed.pasos.forEach(b => b.k === "rep" ? Array.from({ length: b.n }, () => lista.push(...b.pasos)) : lista.push(b));
    let out;
    if (ed.v === 2) out = lista.map(p => ({ s: p.dt === "time" ? p.dv : p.dt === "dist" ? (ed.dep === "Swim" ? p.dv / 100 * 120 : ed.dep === "Run" ? p.dv / 1000 * 300 : p.dv / 8) : 120, x: p.t === "desc" ? .15 : Math.max(.2, Math.min(1, ((p.lo + (p.hi || p.lo)) / 2) / 120)) }));
    else {
      const W0 = W, r0 = ritmos; W = ed; ritmos = ritmosDe(W.dep, ps(store.get("endurace-editor-ref-" + W.dep, "") || DEP[W.dep].def || ""));
      try { out = lista.map(p => ({ s: segs(p), x: intensidad(p) })); } finally { W = W0; ritmos = r0; }
    }
    const tot = out.reduce((t, b) => t + b.s, 0) || 1;
    return out.map(b => ({ f: b.s / tot, x: b.x }));
  }
  /* Los bloques de un entreno del calendario, con los ritmos de la persona */
  function bloquesDe(x) {
    if (!window.Bloques) return "";
    const ed = x.editor; if (!ed || ed.v === 2 || !DEP[ed.dep]) return Bloques.html(x);
    const W0 = W, r0 = ritmos; W = ed; ritmos = ritmosDe(W.dep, ps(store.get("endurace-editor-ref-" + W.dep, "") || DEP[W.dep].def || ""));
    try { return Bloques.html(x, objH); } finally { W = W0; ritmos = r0; }
  }
  function semanaDe(f) {
    if (!CAL.datos) return null;
    const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const ini = iso(d); d.setDate(d.getDate() + 6); const fin = iso(d);
    const a = CAL.datos.actividades.filter(x => x.fecha >= ini && x.fecha <= fin), m = Math.round(a.reduce((t, x) => t + (x.segundos || 0), 0) / 60);
    return { n: a.length, h: m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min` };
  }
  document.addEventListener("click", async e => {
    const t = e.target.closest && e.target.closest("[data-race-add],[data-race-ed],[data-race-del],[data-race-cancel]"); if (!t) return;
    if (t.matches("[data-race-add]")) { CAL.editRace = -1; pintarDia(); return; }
    if (t.matches("[data-race-cancel]")) { CAL.editRace = null; pintarDia(); return; }
    if (t.matches("[data-race-ed]")) { CAL.editRace = +t.dataset.raceEd; pintarDia(); return; }
    const i = +t.dataset.raceDel, c = CAL.carreras[i]; if (!c || !confirm(`¿Borrar «${c.n || "esta carrera"}» de tus objetivos?`)) return;
    try { await guardarCarreras(CAL.carreras.filter((_, k) => k !== i)); CAL.editRace = null; dibujarCal(rejilla()); } catch (err) { $("#ed-dia-msg").textContent = "No se ha podido borrar. Inténtalo de nuevo."; }
  });
  document.addEventListener("submit", async e => {
    const f = e.target.closest && e.target.closest(".ed-race-f"); if (!f) return; e.preventDefault();
    const c = { n: f.n.value.trim(), d: f.d.value, k: f.k.value, p: (f.querySelector("input[name=p]:checked") || {}).value || "A" }, i = +f.dataset.raceI;
    if (!c.n) { f.n.focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.d)) { f.d.focus(); return; }
    const L = (CAL.carreras || []).slice(); if (i >= 0) L[i] = c; else L.push(c);
    f.querySelector("button[type=submit]").disabled = true;
    try { await guardarCarreras(L); CAL.editRace = null; CAL.dia = c.d; const d = new Date(c.d + "T12:00:00"); if (d.getMonth() !== CAL.mes.getMonth() || d.getFullYear() !== CAL.mes.getFullYear()) { CAL.mes = new Date(d.getFullYear(), d.getMonth(), 1); pintarCal(); } else dibujarCal(rejilla()); $("#ed-dia-msg").textContent = i >= 0 ? "Cambios guardados ✓" : "Carrera añadida ✓"; }
    catch (err) { console.error(err); $("#ed-dia-msg").textContent = "No se ha podido guardar. Inténtalo de nuevo."; f.querySelector("button[type=submit]").disabled = false; }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-compartir-dia]"); if (!b || !CAL.datos || !window.Compartir) return;
    const acts = CAL.datos.actividades.filter(x => x.fecha === b.dataset.compartirDia); if (acts.length) Compartir.abrir({ fecha: b.dataset.compartirDia, acts, semana: semanaDe(b.dataset.compartirDia) });
  });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-compartir]"); if (!b || !CAL.datos || !window.Compartir) return;
    const a = CAL.datos.actividades.find(x => String(x.summary_id) === b.dataset.compartir); if (!a) return;
    const x = CAL.datos.entrenos.find(y => y.actividad === a.summary_id);
    Compartir.abrir({ ...a, plan: x ? { nombre: x.nombre, minutos: x.minutos, desglose: x.desglose, barras: barrasDe(x.editor) } : null, semana: semanaDe(a.fecha) });
  });
  /* Un entreno leído de TrainingPeaks o de Garmin: solo se ve; se cambia allí */
  function deEntrenador(r) {
    const x = r.x, A = window.Agenda, t = m => m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`, h = r.a ? null : (x.actividad || "").match(/^ext:(\d+)/);
    const l = [r.c === "rest" ? "" : A ? A.deporte(x.deporte) : "", x.desglose, x.minutos ? t(x.minutos) : ""].filter(Boolean).join(" · ");
    return (l ? `<div class="d">${r.a || h ? "Previsto: " : ""}${esc(l)}</div>` : "") + (h ? `<div class="d">Hecho en ${t(+h[1])}</div>` : "") + (x.notas ? `<div class="ed-nota">${esc(x.notas)}</div>` : "") + `<div class="d ed-orig">${x.origen === "garmin" ? "De tu calendario de Garmin" : "De TrainingPeaks"}</div>`;
  }
  function pintarDia() {
    const f = CAL.dia, d = new Date(f + "T12:00:00"), it = delDia(f), hoy = iso(new Date());
    const rc = (CAL.carreras || []).map((c, i) => ({ c, i })).filter(x => x.c.d === f);
    const carrerasHtml = rc.map(({ c, i }) => CAL.editRace === i ? formCarrera(f, i) : `<div class="ed-race p-${esc(c.p)}"><span class="ed-race-b">${esc(c.p)}</span><div><b>🏁 ${esc(c.n || "Carrera")}</b><small>${c.p === "A" ? "Carrera principal" : c.p === "B" ? "Carrera importante" : "Carrera de preparación"} · ${esc(DISTC[c.k] || "")}</small></div><span class="ac"><button type="button" class="ed-mini" data-race-ed="${i}">Editar</button><button type="button" class="ed-mini ed-del" data-race-del="${i}">Borrar</button></span></div>`).join("")
      + (CAL.editRace === -1 ? formCarrera(f, -1) : "");
    $("#ed-dia").innerHTML = `<h3>${d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}${faseDe(f) >= 0 ? `<small class="ed-fase ph${faseDe(f)}">${NFASEC[faseDe(f)]}</small>` : ""}</h3>` + carrerasHtml +
      (it.length ? `<ul class="ed-hl">${it.map(r => `<li class="${r.c}"><div class="t"><span class="n">${esc(r.n)}</span><span class="e ${r.c === "lib" ? "ok" : r.c}">${r.e}</span></div>` +
        (r.a && r.a.origen === "intervals" ? `<div class="d ed-orig">De Intervals.icu</div>` + fichaAct(r.a, r.x) + `<a class="ed-abrir" href="entreno?iv=${encodeURIComponent(r.a.iv_id)}">Abrir el entreno: gráficas, zonas y más →</a><button type="button" class="ed-share" data-compartir="${esc(r.a.summary_id)}">Compartir mi entreno ↗</button>` : "") +
        (r.a && r.a.origen && r.a.origen !== "intervals" ? `<div class="d ed-orig">Subido por ti</div>` + fichaAct(r.a, r.x) + `<button type="button" class="ed-share" data-compartir="${esc(r.a.summary_id)}">Compartir mi entreno ↗</button>` : "") +
        (r.a && !r.a.origen ? fichaAct(r.a, r.x) + `<a class="ed-abrir" href="entreno?id=${encodeURIComponent(r.a.summary_id)}">Abrir el entreno: gráficas, zonas y más →</a><details class="an" data-an="${esc(r.a.summary_id)}" data-plan="${r.x ? r.x.id : ""}"><summary>Ver análisis del entreno</summary><div class="an-b">Analizando…</div></details><button type="button" class="ed-share" data-compartir="${esc(r.a.summary_id)}">Compartir mi entreno ↗</button>` : "") +
        (r.x && r.x.origen ? deEntrenador(r) : r.x && !r.a && bloquesDe(r.x) ? `<div class="d">${DEPG[r.x.deporte] || ""}${r.x.minutos ? " · " + r.x.minutos + " min" : ""}</div>` + bloquesDe(r.x) : r.x && r.x.desglose ? `<div class="d">${r.a ? "Previsto: " : ""}${esc(r.x.desglose)}</div>` : r.x ? `<div class="d">${DEPG[r.x.deporte] || ""}${r.x.minutos ? " · " + r.x.minutos + " min" : ""}</div>` : "") +
        (r.x && r.x.autor ? `<div class="d"><b>De tu entrenador</b>${r.x.notas ? ": " + esc(r.x.notas) : ""}</div>` : "") +
        (r.x && !r.a && famG(r.x.deporte) === "CYCLING" && r.x.editor ? `<a class="ed-abrir" href="rodillo?e=c:${encodeURIComponent(r.x.id)}">Hacerlo en el rodillo →</a>` : "") +
        (r.x && !r.x.origen ? `<div class="ac">${r.x.editor && !r.x.editor.v ? `<button type="button" class="ed-mini" data-cal-ed="${r.x.id}">Cambiar entreno</button>` : ""}<input type="date" value="${r.x.fecha}" data-cal-f="${r.x.id}" aria-label="Nueva fecha"><button type="button" class="ed-mini" data-cal-mv="${r.x.id}">Mover</button><button type="button" class="ed-mini ed-del" data-cal-del="${r.x.id}">Borrar</button></div>` : "") +
        `</li>`).join("")}</ul>` : `<p class="ed-para" style="margin:0 0 12px">${f < hoy ? "Este día no tienes nada." : "Día libre."}</p>`) +
      (it.filter(r => r.a).length > 1 ? `<button type="button" class="ed-share ed-share-dia" data-compartir-dia="${f}">Compartir mi día entero ↗</button>` : "") +
      (CAL.sesion && f >= hoy && !rc.length && CAL.editRace == null ? `<button type="button" class="ed-mini ed-race-add" data-race-add>🏁 Añadir una carrera este día</button>` : "") +
      (G.ok && f >= hoy ? `<button type="button" class="button button-outline" data-cal-nuevo style="margin-top:14px">+ Ponerme un entreno este día</button>` : "") +
      `<p class="ed-msg" id="ed-dia-msg" aria-live="polite"></p>`;
  }
  /* Análisis escrito de un entreno hecho (gratis: resumen y zona; el resto, vista previa de LAB PRO) */
  let AN = null;
  document.addEventListener("toggle", async e => {
    const det = e.target; if (!det.matches || !det.matches("details.an") || !det.open || det.dataset.ok) return;
    const caja = det.querySelector(".an-b");
    try {
      if (!window.Analisis) throw "No he podido cargar el análisis.";
      if (!AN) AN = await Analisis.cargar(400);
      const s = AN && AN.S.find(x => x.id === det.dataset.an);
      if (!s) { caja.textContent = "Aún no tengo los datos de este entreno. Vuelve a abrirlo en un rato."; return; }
      const plan = det.dataset.plan ? (CAL.datos && CAL.datos.entrenos.find(x => String(x.id) === det.dataset.plan)) : null;
      const html = Analisis.texto(s, AN, plan), pro = window.Cuenta && Cuenta.esPro && Cuenta.esPro(AN.u);
      if (pro) caja.innerHTML = html;
      else {
        const ps = html.match(/<p(?![^>]*an-nota)[^>]*>[\s\S]*?<\/p>/g) || [], nota = (html.match(/<p class="an-nota">[\s\S]*?<\/p>/) || [""])[0];
        caja.innerHTML = ps.slice(0, 2).join("") + (ps.length > 2 ? `<div class="an-pro"><div class="an-blur">${ps.slice(2).join("")}</div><div class="an-lock"><span>LAB PRO</span><b>Análisis completo</b><small>Si cumpliste el plan, cómo vas frente a tus entrenos parecidos y tu carga de la semana.</small><a class="ed-mini" href="pro#precios">Desbloquear →</a></div></div>` : "") + nota;
      }
      det.dataset.ok = "1";
    } catch (err) { caja.textContent = typeof err === "string" ? err : "No he podido analizar este entreno."; }
  }, true);
  const filaCal = id => CAL.datos && CAL.datos.entrenos.find(x => String(x.id) === String(id));
  /* Cambiar un entreno del calendario: se edita aquí mismo y se sustituye en Garmin */
  function editarEnCal(x) {
    CAL.previo = W; CAL.edit = x.id;
    W = { ...JSON.parse(JSON.stringify(x.editor)), fecha: x.fecha };
    refInicial(); calcRitmos(); ab = null; pintar();
    const hueco = $("#ed-cal-edit"), f = new Date(x.fecha + "T12:00:00");
    hueco.innerHTML = `<div class="ed-enplan"><span>Estás cambiando el entreno del <b>${f.toLocaleDateString("es-ES", { weekday: "long", day: "numeric" })}</b>.</span><span class="ed-enplan-b"><button type="button" class="ed-mini" id="ed-cal-guardar">✓ Guardar entreno</button><button type="button" class="ed-mini" id="ed-cal-cancelar">Cancelar</button></span></div><p class="ed-msg" id="ed-cal-emsg" aria-live="polite"></p>`;
    hueco.appendChild($("#ed-pasos-card")); hueco.hidden = false;
    hueco.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  /* Desde Hoy («Suavizar el entreno»): menos series, un punto más suaves y lo seguido más corto. No se guarda hasta que lo confirmas */
  function suavizar(ed) {
    const r = (v, q) => Math.max(q, Math.round(v / q) * q), swim = ed.dep === "Swim", BAJA = { R: "I", I: "T", T: "M", M: "E", V: "F", F: "C", C: "A" }, seguro = p => /^(cal|calma|rec|andar|correr|tec)$/.test(p.tipo);
    const lento = t => { const s = ps(t); return s ? mmss(r(s * 1.05, swim ? 1 : 5)) : t; };
    const baja = p => seguro(p) ? p : p.tt === "rit" ? { ...p, ta: BAJA[p.ta] || p.ta } : p.tt === "ritx" ? { ...p, ta: lento(p.ta), tb: p.tb ? lento(p.tb) : "" }
      : /^z/.test(p.tt) ? { ...p, ta: String(+p.ta > 2 ? +p.ta - 1 : p.ta) } : p.tt === "ftp" && +p.ta > 75 ? { ...p, ta: String(Math.round(p.ta * .92)), tb: p.tb ? String(Math.round(p.tb * .92)) : "" } : p;
    const corto = p => p.dt === "time" ? (p.dv >= 1500 ? r(p.dv * .75, 300) : p.dv >= 300 ? r(p.dv * .75, 60) : p.dv) : swim ? (p.dv >= 200 ? r(p.dv * .75, 50) : p.dv) : p.dv >= 2000 ? r(p.dv * .75, 500) : p.dv;
    return { ...ed, propio: true, nombre: `${(ed.nombre || "Entreno").slice(0, 50)} · suave`, pasos: ed.pasos.map(b => b.k === "rep" ? { ...b, n: Math.max(1, Math.round(b.n * .6)), pasos: b.pasos.map(baja) } : seguro(b) ? b : { ...baja(b), dv: corto(b) }) };
  }
  let suave = new URLSearchParams(location.search).get("suave");
  /* Desde «Hoy» (?dia=…): en el móvil el día queda debajo del mes; se baja hasta él una vez, si aún no te has movido */
  let bajar = new URLSearchParams(location.search).has("dia"), tocado = false;
  if (bajar) ["wheel", "touchstart", "keydown", "mousedown"].forEach(t => addEventListener(t, () => { tocado = true; }, { once: true, passive: true }));
  function irAlDia() {
    if (!bajar) return; bajar = false; const d = $("#ed-dia");
    if (d && !tocado && !$("#pane-cal").hidden && scrollY < 40 && d.getBoundingClientRect().top > innerHeight / 2) window.scrollTo({ top: d.getBoundingClientRect().top + scrollY - 84, behavior: "instant" });
  }
  function abrirSuave() {
    if (!suave || !CAL.datos) return; const x = filaCal(suave); suave = null; history.replaceState(null, "", location.pathname + "?dia=" + CAL.dia + "#cal");
    if (!x || x.actividad || !x.editor || x.editor.v || x.origen) return;
    editarEnCal({ ...x, editor: suavizar(x.editor) }); $("#ed-cal-emsg").textContent = "Lo he dejado más corto y más suave. Míralo y, si te parece bien, guárdalo.";
  }
  function cerrarEdicionCal() {
    const crear = $("#pane-crear .ed-wrap > div"), card = $("#ed-pasos-card");
    if (card.parentNode !== crear) crear.appendChild(card);
    $("#ed-cal-edit").hidden = true; $("#ed-cal-edit").innerHTML = "";
    if (CAL.previo) { W = CAL.previo; refInicial(); calcRitmos(); ab = null; pintar(); }
    CAL.edit = null; CAL.previo = null;
  }
  document.addEventListener("click", async e => {
    const t = e.target;
    if (t.closest("#ed-cal-ant, #ed-cal-sig")) { CAL.mes.setMonth(CAL.mes.getMonth() + (t.closest("#ed-cal-ant") ? -1 : 1)); pintarCal(); return; }
    if (t.closest("#ed-cal-hoy")) { CAL.mes = new Date(); CAL.mes.setDate(1); CAL.dia = iso(new Date()); pintarCal(); return; }
    if (t.closest("[data-ir]")) { irA(t.closest("[data-ir]").dataset.ir); return; }
    const dia = t.closest("[data-dia]");
    if (dia) { CAL.editRace = null; CAL.dia = dia.dataset.dia; const d = new Date(CAL.dia + "T12:00:00"); if (d.getMonth() !== CAL.mes.getMonth()) { CAL.mes = new Date(d.getFullYear(), d.getMonth(), 1); pintarCal(); } else { dibujarCal(rejilla()); $("#ed-dia").scrollIntoView({ behavior: "smooth", block: "nearest" }); } return; }
    if (t.closest("[data-cal-nuevo]")) { W.fecha = CAL.dia; store.set("endurace-editor-borrador", W); pintar(); irA("crear"); return; }
    const msgDia = () => $("#ed-dia-msg");
    const ed = t.closest("[data-cal-ed]"); if (ed) { const x = filaCal(ed.dataset.calEd); if (x) editarEnCal(x); return; }
    const mv = t.closest("[data-cal-mv]");
    if (mv) {
      const id = mv.dataset.calMv, f = (document.querySelector(`[data-cal-f="${id}"]`) || {}).value, x = filaCal(id);
      if (!f || !x || f === x.fecha) { msgDia().textContent = "Elige otra fecha."; return; }
      mv.disabled = true; msgDia().textContent = "Moviéndolo en tu Garmin…";
      try { await GA.mover(id, f); CAL.dia = f; CAL.datos = null; const d = new Date(f + "T12:00:00"); CAL.mes = new Date(d.getFullYear(), d.getMonth(), 1); await pintarCal(); msgDia().textContent = "Movido ✓ Sincroniza el reloj."; }
      catch (err) { msgDia().textContent = String(err); mv.disabled = false; }
      return;
    }
    const del = t.closest("[data-cal-del]");
    if (del) {
      if (!confirm("¿Borrar este entreno? Se quitará también de tu calendario de Garmin y del reloj.")) return;
      del.disabled = true; msgDia().textContent = "Borrándolo…";
      try { await GA.borrar(del.dataset.calDel); CAL.datos = null; await pintarCal(); msgDia().textContent = "Borrado ✓"; }
      catch (err) { msgDia().textContent = String(err); del.disabled = false; }
      return;
    }
    if (t.closest("#ed-cal-cancelar")) { cerrarEdicionCal(); return; }
    const gu = t.closest("#ed-cal-guardar");
    if (gu && CAL.edit) {
      if (!W.pasos.length) { $("#ed-cal-emsg").textContent = "Añade al menos un paso."; return; }
      gu.disabled = true; $("#ed-cal-emsg").textContent = "Guardándolo en tu Garmin…";
      try { await GA.cambiar(CAL.edit, aGarmin(), paraCal(W)); cerrarEdicionCal(); CAL.datos = null; await pintarCal(); $("#ed-dia-msg").textContent = "Cambiado ✓ Sincroniza el reloj."; }
      catch (err) { $("#ed-cal-emsg").textContent = String(err); gu.disabled = false; }
    }
  });

  /* ---------- Pestañas: calendario · planes · crear entreno · mi reloj ---------- */
  const PEST = ["cal", "planes", "crear", "reloj"];
  /* Con cuenta, Calendario y Entrenar son dos pantallas: cada una con su botón en el menú */
  function conCuenta() { try { return Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } }
  /* Por la dirección, para que el menú marque dónde estás y «atrás» vuelva a la otra pantalla */
  function irA(k) { if (location.hash === "#" + k || !conCuenta()) verPestana(k, true); else location.hash = k; }
  function verPestana(k, sube) {
    if (!PEST.includes(k)) k = "planes";
    const solo = k === "cal" && conCuenta(), cambia = conCuenta() && (k === "cal") === $("#pane-cal").hidden;
    document.documentElement.classList.toggle("ver-cal", solo);
    if (k !== "planes" && !$("#ed-sem-edit").hidden) editarEnPlan(false);
    if (k !== "cal" && CAL.edit) cerrarEdicionCal();
    document.querySelectorAll(".ed-tabs [data-pest]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.pest === k)));
    PEST.forEach(x => { $("#pane-" + x).hidden = x !== k; });
    if (k === "cal") pintarCal(true);
    store.set("endurace-entrenos-pest", k);
    if (cambia) scrollTo({ top: 0, behavior: "instant" });
    else if (sube) $(".ed-tabs").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  addEventListener("hashchange", () => { const k = location.hash.slice(1); if (PEST.includes(k)) verPestana(k); });
  $(".ed-tabs").addEventListener("click", e => { const b = e.target.closest("[data-pest]"); if (!b) return; verPestana(b.dataset.pest); history.replaceState(null, "", "#" + b.dataset.pest); });
  const puntoReloj = () => { const d = $("#ed-tab-dot"); if (d) d.hidden = !(clave() || G.ok); };

  /* Lo que necesita plan.js (el plan hasta la carrera) para usar este mismo motor de sesiones y de envío */
  function abrirEnEditor(x) { W = { dep: x.dep, tipo: x.tipo, min: x.min, nivel: x.nivel, nombre: x.nombre, fecha: x.fecha, pasos: JSON.parse(JSON.stringify(x.pasos)), propio: !!x.propio }; refInicial(); calcRitmos(); ab = null; pintar(); verPestana("crear", true); history.replaceState(null, "", "#crear"); }
  window.EditorLab = { actual: () => W, MIS, DEP, MR, G, GA, PARA, DEPN, DIAS, SESION, store, ps, esc, mmss, iso, masDias, marca, ritmosDe, chipsRit, sesion, desglose, suavizar, enviarUna, clave, auth, IV, verPestana, abrirEnEditor, paraRodillo, leerCarreras, guardarCarreras,
    alCambiarRitmo: d => { if (W.dep === d) { refInicial(); calcRitmos(); } pintarMisRitmos(); pintarPlanLista(); }, calendarioCambiado: () => { CAL.datos = null; } };

  /* ---------- Arranque ---------- */
  refInicial();
  calcRitmos();
  if (!W.pasos.length) construir();
  pintarConexion();
  if (!location.hash && conCuenta() && store.get("endurace-entrenos-pest", "planes") === "cal") history.replaceState(null, "", location.pathname + location.search + "#cal");
  verPestana(location.hash.slice(1) || store.get("endurace-entrenos-pest", "planes"));
  pintar();
  pintarPlan();
  if (PLAN_URL) { const desde = document.referrer.includes(location.host) ? new URL(document.referrer).pathname : "fuera"; addEventListener("load", () => setTimeout(() => window.Medir && Medir("plan_elegido", { plan: PLAN_URL, desde }), 1500)); if ((location.hash.slice(1) || "planes") === "planes") alaSemana(); }
  if (W.plan && PL.k === W.plan.k && (location.hash.slice(1) || store.get("endurace-entrenos-pest", "planes")) === "planes") editarEnPlan(true);
  pintarGarmin();
})();
