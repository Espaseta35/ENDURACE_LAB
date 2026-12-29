/* ENDURACE LAB · Entrenos para el rodillo: 14 tipos y cualquier duración de 15 min a 2 h.
   Cada tipo monta el calentamiento, la parte principal y la vuelta a la calma para que la suma dé justo el tiempo elegido.
   Intensidades en % de tu FTP (formato del creador de entrenos, v2). Lo usa rodillo.js (window.RodilloSesiones). */
(() => {
  const P = (t, s, lo, hi = lo, extra) => Object.assign({ k: "paso", t, dt: "time", dv: Math.round(s), lo, hi }, extra || {});
  const R = (n, ...pasos) => ({ k: "rep", n, pasos });
  const r30 = s => Math.max(30, Math.round(s / 30) * 30);
  const mins = s => s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s / 60} min`;
  const DURACIONES = [15, 30, 45, 60, 75, 90, 105, 120];

  /* Repeticiones de «on» y «off» que caben en M segundos */
  function series(M, on, off, lo, hi, extra, trabajoMax = 1e9) {
    on = r30(Math.min(on, M * .6)); off = r30(Math.min(off, M * .4));
    const n = Math.max(1, Math.min(Math.floor(trabajoMax / on), Math.floor(M / (on + off))));
    return { pasos: [R(n, P("act", on, lo, hi, extra), P("rec", off, 50, 55))], usado: n * (on + off), n, on, off };
  }

  const TIPOS = [
    { id: "recup", nombre: "Recuperación", d: "Piernas sueltas tras un día duro",
      para: "Pedaleo muy suave para que la sangre circule y las piernas se recuperen. Esfuerzo 2 de 10, cadencia ágil y sin fuerza.",
      main: M => ({ pasos: [P("act", M, 50, 56, { n: "Suave", cad: [90, 100] })], usado: M, nombre: "Recuperación" }) },
    { id: "z2", nombre: "Resistencia", d: "Z2, el motor aeróbico",
      para: "La base de todo: más mitocondrias, más capilares y aprender a usar la grasa. Esfuerzo 4 de 10, podrías hablar sin problema. Cada 10 minutos, un minuto de cadencia alta.",
      main: M => { if (M < 1500) return { pasos: [P("act", M, 65, 72, { n: "Z2" })], usado: M, nombre: "Resistencia" };
        const n = Math.floor(M / 600); return { pasos: [R(n, P("act", 540, 65, 72, { n: "Z2" }), P("act", 60, 68, 72, { n: "Cadencia alta", cad: [100, 110] }))], usado: n * 600, nombre: "Resistencia" }; } },
    { id: "mixto", nombre: "Fondo con cambios", d: "Z2 con bloques de tempo",
      para: "Rodaje largo en Z2 con cambios de ritmo para no aburrirte y acostumbrar las piernas a apretar cansadas. Los bloques de tempo, a 6 de 10.",
      main: M => { const b = M < 1800 ? 600 : 900, n = Math.max(1, Math.floor(M / b)), z = b - (b === 600 ? 180 : 300);
        return { pasos: [R(n, P("act", z, 65, 72, { n: "Z2" }), P("act", b - z, 80, 88, { n: "Tempo" }))], usado: n * b, nombre: "Fondo con cambios" }; } },
    { id: "tempo", nombre: "Tempo", d: "Ritmo de medio Ironman",
      para: "Bloques sostenidos a ritmo de medio Ironman o Ironman: aprender a mantener vatios mucho tiempo. Esfuerzo 6 de 10, concentrado pero lejos del límite.",
      main: M => { const on = M < 1200 ? M * .7 : M < 2700 ? 600 : 1200, s = series(M, on, on >= 1200 ? 300 : 180, 78, 86, undefined, 5400); return { ...s, nombre: `Tempo ${s.n} × ${mins(s.on)}` }; } },
    { id: "ss", nombre: "Sweet spot", d: "Justo por debajo del umbral",
      para: "Entre el tempo y el umbral: el mejor equilibrio entre lo que mejora tu FTP y lo que cansa. Esfuerzo 7 de 10, duro pero sostenible.",
      main: M => { const on = M < 1200 ? 300 : M < 2400 ? 480 : M < 3600 ? 600 : M < 4800 ? 900 : 1200, s = series(M, on, Math.min(300, on / 3), 88, 93, undefined, 4500); return { ...s, nombre: `Sweet spot ${s.n} × ${mins(s.on)}` }; } },
    { id: "umbral", nombre: "Umbral", d: "La sesión clave para subir tu FTP",
      para: "Bloques cerca de tu FTP. Empieza el primero en la parte baja del rango y acaba el último en la alta. Esfuerzo 8 de 10.",
      main: M => { const on = M < 1200 ? 240 : M < 2700 ? 480 : M < 4200 ? 600 : 900, s = series(M, on, on / 2, 95, 100, undefined, 2700); return { ...s, nombre: `Umbral ${s.n} × ${mins(s.on)}` }; } },
    { id: "sobre", nombre: "Sobre-bajo", d: "Por encima y por debajo del umbral",
      para: "Alternas 2 minutos justo por debajo de tu FTP con 1 minuto por encima. Enseña al cuerpo a limpiar el lactato sin bajar el ritmo. Muy útil para carreras con cambios.",
      main: M => { const k = M < 1200 ? 2 : 3, set = 180 * k, off = 240, n = Math.max(1, Math.min(4, Math.floor(M / (set + off))));
        return { pasos: [R(n, R(k, P("act", 120, 92, 95, { n: "Bajo" }), P("act", 60, 105, 108, { n: "Sobre" })), P("rec", off, 50, 55))], usado: n * (set + off), nombre: `Sobre-bajo ${n} × ${k * 3} min` }; } },
    { id: "vo2", nombre: "VO2máx", d: "Series duras de 1 a 4 minutos",
      para: "Series muy duras con la misma recuperación: suben tu techo aeróbico. Esfuerzo 9 de 10, las dos últimas cuestan de verdad. Recupera pedaleando suave, sin parar.",
      main: M => { const on = M < 900 ? 60 : M < 1800 ? 120 : M < 4200 ? 180 : 240, s = series(M, on, on, on <= 60 ? 120 : 110, on <= 60 ? 125 : 118, undefined, 1500); return { ...s, nombre: `VO2máx ${s.n} × ${mins(s.on)}` }; } },
    { id: "3030", nombre: "30/30", d: "Medio minuto fuerte, medio suave",
      para: "30 segundos fuertes y 30 suaves, en bloques de 10. Acumulas mucho tiempo a VO2máx sin que se haga eterno. Las primeras parecen fáciles: no te pases.",
      main: M => { if (M < 900) { const n = Math.max(3, Math.floor(M / 60)); return { pasos: [R(n, P("act", 30, 120, 125), P("rec", 30, 50))], usado: n * 60, nombre: `30/30 · ${n} repeticiones` }; }
        const n = Math.max(1, Math.min(3, Math.floor(M / 900))); return { pasos: [R(n, R(10, P("act", 30, 120, 125), P("rec", 30, 50)), P("rec", 300, 50, 55))], usado: n * 900, nombre: `30/30 · ${n} × 10` }; } },
    { id: "piramide", nombre: "Pirámide", d: "1, 2, 3, 4… y vuelta a bajar",
      para: "Series que suben de un minuto en un minuto y vuelven a bajar, con la misma recuperación. Mantén la misma potencia en todas: la del medio es la que más cuesta.",
      main: M => { const esc = M < 1100 ? [1, 2, 1] : M < 2000 ? [1, 2, 3, 2, 1] : [1, 2, 3, 4, 3, 2, 1], vuelta = esc.reduce((a, x) => a + x * 120, 0), n = Math.max(1, Math.min(3, Math.floor((M + 300) / (vuelta + 300))));
        const una = esc.flatMap(x => [P("act", x * 60, 106, 110), P("rec", x * 60, 50, 55)]), pasos = [];
        for (let i = 0; i < n; i++) { pasos.push(...una); if (i < n - 1) pasos.push(P("rec", 300, 55, 60)); }
        return { pasos, usado: n * vuelta + (n - 1) * 300, nombre: `Pirámide ${esc.join("-")}${n > 1 ? " × " + n : ""}` }; } },
    { id: "sprint", nombre: "Sprints", d: "Potencia máxima, sin modo ERG",
      para: "Sprints de 15 segundos a tope con recuperación larga. En los sprints el rodillo se suelta: tú pones la fuerza. Sentado o de pie, máxima cadencia.",
      main: M => { const ciclo = M < 1200 ? 180 : 300, n = Math.max(1, Math.min(10, Math.floor(M / ciclo))); return { pasos: [R(n, P("act", 15, 150, 150, { n: "Sprint", libre: true, nota: "A tope: el rodillo se suelta" }), P("rec", ciclo - 15, 55, 65, { n: "Rodar suave" }))], usado: n * ciclo, nombre: `Sprints ${n} × 15 s` }; } },
    { id: "cadencia", nombre: "Cadencia", d: "Técnica de pedaleo",
      para: "A la misma potencia suave, cambias de cadencia: normal, alta y muy alta. Mejora la fluidez del pedaleo. Si botas en el sillín, baja un poco.",
      main: M => { const n = Math.max(1, Math.floor(M / 360));
        return { pasos: [R(n, P("act", 180, 65, 70, { n: "Normal", cad: [85, 95] }), P("act", 120, 65, 70, { n: "Alta", cad: [100, 110] }), P("act", 60, 62, 68, { n: "Muy alta", cad: [110, 120] }))], usado: n * 360, nombre: "Cadencia" }; } },
    { id: "piernas", nombre: "Piernas rápidas", d: "Cadencia alta en series de 1 minuto",
      para: "Un minuto a 105-115 rpm con poca potencia y minuto y medio suave. Busca pedalear redondo y rápido sin botar en el sillín: mejora tu economía y te prepara para los cambios de ritmo.",
      main: M => { const n = Math.max(3, Math.min(12, Math.floor(M / 150)));
        return { pasos: [R(n, P("act", 60, 68, 72, { n: "Rápido", cad: [105, 115] }), P("rec", 90, 55, 60, { n: "Suave", cad: [85, 95] }))], usado: n * 150, nombre: `Piernas rápidas ${n} × 1 min` }; } },
    { id: "fuerza", nombre: "Fuerza", d: "Sweet spot a poca cadencia",
      para: "Bloques en sweet spot a 55-65 rpm: más fuerza en cada pedalada, como en un puerto. Tronco quieto y sin tirones. Si notas las rodillas, sube a 70 rpm.",
      main: M => { const on = M < 1500 ? 300 : M < 3000 ? 360 : 480, s = series(M, on, 240, 85, 88, { n: "Fuerza", cad: [55, 65] }, 3600); return { ...s, nombre: `Fuerza ${s.n} × ${mins(s.on)} a 60 rpm` }; } },
  ];

  /* Monta el entreno completo: calentamiento + principal + lo que sobre en suave + vuelta a la calma */
  function crear(id, min) {
    const tipo = TIPOS.find(t => t.id === id) || TIPOS[1], T = min * 60, suave = id === "recup" || id === "z2" || id === "cadencia" || id === "piernas";
    const cal = min <= 15 ? 240 : min <= 30 ? 420 : min <= 75 ? 600 : 900, calma = min <= 15 ? 120 : min <= 45 ? 240 : 420;
    const M = T - cal - calma, m = tipo.main(M), sobra = M - m.usado;
    const pasos = [P("cal", cal, 45, suave ? 65 : 75, { rampa: true, n: "Calentamiento" }), ...m.pasos];
    if (sobra >= 120) pasos.push(P("act", sobra, 60, 68, { n: "Rodar suave" }));
    pasos.push(P("calma", calma + (sobra >= 120 ? 0 : sobra), 60, 45, { rampa: true, n: "Vuelta a la calma" }));
    return { nombre: m.nombre === tipo.nombre ? `${tipo.nombre} ${min >= 60 ? (min % 60 ? `${Math.floor(min / 60)} h ${min % 60}` : `${min / 60} h`) : min + " min"}` : m.nombre, ed: { v: 2, dep: "Ride", base: "power", pasos }, para: tipo.para };
  }

  /* ---------- Planes de varias semanas (día 0 = lunes). t: tipo y min, ruta: recorrido, test: test de FTP ---------- */
  const d = (dia, t, min) => ({ dia, t, min }), ruta = (dia, id) => ({ dia, ruta: id }), test = dia => ({ dia, test: true });
  const PLANES = [
    { id: "ftp", nombre: "Sube tu FTP", d: "6 semanas · 4 días · empieza y acaba con un test", semanas: [
      [test(1), d(3, "z2", 60), d(5, "ss", 75), d(6, "z2", 90)],
      [d(1, "ss", 60), d(3, "vo2", 60), d(5, "umbral", 75), d(6, "z2", 90)],
      [d(1, "ss", 75), d(3, "sobre", 60), d(5, "umbral", 90), d(6, "mixto", 105)],
      [d(1, "z2", 45), d(3, "cadencia", 45), d(5, "ss", 60), d(6, "z2", 60)],
      [d(1, "umbral", 75), d(3, "vo2", 60), d(5, "sobre", 75), d(6, "mixto", 120)],
      [d(1, "ss", 60), d(3, "3030", 45), d(5, "recup", 30), test(6)]] },
    { id: "base", nombre: "Base aeróbica", d: "4 semanas · 3 o 4 días · el motor para toda la temporada", semanas: [
      [d(1, "z2", 45), d(3, "cadencia", 45), d(5, "z2", 75), d(6, "recup", 30)],
      [d(1, "z2", 60), d(3, "tempo", 45), d(5, "z2", 90)],
      [d(1, "z2", 60), d(3, "tempo", 60), d(5, "mixto", 105), d(6, "recup", 30)],
      [d(1, "z2", 45), d(3, "cadencia", 45), d(5, "z2", 60)]] },
    /* ruta "meta": el puerto que eliges al empezar el plan; los demás van de menos a más */
    { id: "puerto", nombre: "Prepara un puerto", d: "5 semanas · 3 o 4 días · eliges el puerto y acabas subiéndolo", semanas: [
      [d(1, "ss", 60), d(3, "z2", 60), ruta(5, "pto-coll-de-rates")],
      [d(1, "umbral", 60), d(3, "cadencia", 45), ruta(5, "pto-montserrat")],
      [d(1, "sobre", 60), d(3, "z2", 60), ruta(5, "pto-morcuera"), d(6, "z2", 90)],
      [d(1, "umbral", 75), d(3, "vo2", 45), ruta(5, "pto-sa-calobra"), d(6, "mixto", 90)],
      [d(1, "ss", 45), d(3, "recup", 30), ruta(5, "meta")]] },
    { id: "corto", nombre: "Poco tiempo", d: "4 semanas · 3 días de 30 a 45 min · intensidad bien dosificada", semanas: [
      [d(1, "3030", 30), d(3, "ss", 45), d(5, "vo2", 45)],
      [d(1, "sobre", 45), d(3, "z2", 30), d(5, "umbral", 45)],
      [d(1, "3030", 45), d(3, "ss", 45), d(5, "piramide", 45)],
      [d(1, "z2", 30), d(3, "cadencia", 30), d(5, "ss", 30)]] },
    { id: "vuelta", nombre: "Vuelta a la bici", d: "3 semanas · 3 días · para volver después de un parón", semanas: [
      [d(1, "z2", 30), d(3, "cadencia", 30), d(5, "z2", 45)],
      [d(1, "z2", 45), d(3, "tempo", 30), d(5, "z2", 60)],
      [d(1, "z2", 45), d(3, "ss", 45), d(5, "z2", 75)]] },
  ];
  window.RodilloSesiones = { TIPOS, DURACIONES, PLANES, crear };
})();
