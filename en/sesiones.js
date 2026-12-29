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
    { id: "recup", nombre: "Recovery", d: "Loose legs after a hard day",
      para: "Very easy pedalling to get the blood flowing and let your legs recover. Effort 2 out of 10, light cadence and no force.",
      main: M => ({ pasos: [P("act", M, 50, 56, { n: "Easy", cad: [90, 100] })], usado: M, nombre: "Recovery" }) },
    { id: "z2", nombre: "Endurance", d: "Z2, your aerobic engine",
      para: "The foundation of everything: more mitochondria, more capillaries and learning to burn fat. Effort 4 out of 10, you could chat easily. Every 10 minutes, one minute of high cadence.",
      main: M => { if (M < 1500) return { pasos: [P("act", M, 65, 72, { n: "Z2" })], usado: M, nombre: "Endurance" };
        const n = Math.floor(M / 600); return { pasos: [R(n, P("act", 540, 65, 72, { n: "Z2" }), P("act", 60, 68, 72, { n: "High cadence", cad: [100, 110] }))], usado: n * 600, nombre: "Endurance" }; } },
    { id: "mixto", nombre: "Long ride with surges", d: "Z2 with tempo blocks",
      para: "Long Z2 ride with pace changes so you don't get bored and your legs learn to push when tired. Tempo blocks at 6 out of 10.",
      main: M => { const b = M < 1800 ? 600 : 900, n = Math.max(1, Math.floor(M / b)), z = b - (b === 600 ? 180 : 300);
        return { pasos: [R(n, P("act", z, 65, 72, { n: "Z2" }), P("act", b - z, 80, 88, { n: "Tempo" }))], usado: n * b, nombre: "Long ride with surges" }; } },
    { id: "tempo", nombre: "Tempo", d: "Half Ironman pace",
      para: "Sustained blocks at half or full Ironman pace: learning to hold watts for a long time. Effort 6 out of 10, focused but far from the limit.",
      main: M => { const on = M < 1200 ? M * .7 : M < 2700 ? 600 : 1200, s = series(M, on, on >= 1200 ? 300 : 180, 78, 86, undefined, 5400); return { ...s, nombre: `Tempo ${s.n} × ${mins(s.on)}` }; } },
    { id: "ss", nombre: "Sweet spot", d: "Just below threshold",
      para: "Between tempo and threshold: the best balance between FTP gains and fatigue. Effort 7 out of 10, hard but sustainable.",
      main: M => { const on = M < 1200 ? 300 : M < 2400 ? 480 : M < 3600 ? 600 : M < 4800 ? 900 : 1200, s = series(M, on, Math.min(300, on / 3), 88, 93, undefined, 4500); return { ...s, nombre: `Sweet spot ${s.n} × ${mins(s.on)}` }; } },
    { id: "umbral", nombre: "Threshold", d: "The key session to raise your FTP",
      para: "Blocks close to your FTP. Start the first at the low end of the range and finish the last at the top. Effort 8 out of 10.",
      main: M => { const on = M < 1200 ? 240 : M < 2700 ? 480 : M < 4200 ? 600 : 900, s = series(M, on, on / 2, 95, 100, undefined, 2700); return { ...s, nombre: `Threshold ${s.n} × ${mins(s.on)}` }; } },
    { id: "sobre", nombre: "Sobre-bajo", d: "Above and below threshold",
      para: "You alternate 2 minutes just under your FTP with 1 minute above it. It teaches your body to clear lactate without slowing down. Great for races with surges.",
      main: M => { const k = M < 1200 ? 2 : 3, set = 180 * k, off = 240, n = Math.max(1, Math.min(4, Math.floor(M / (set + off))));
        return { pasos: [R(n, R(k, P("act", 120, 92, 95, { n: "Under" }), P("act", 60, 105, 108, { n: "Over" })), P("rec", off, 50, 55))], usado: n * (set + off), nombre: `Over-unders ${n} × ${k * 3} min` }; } },
    { id: "vo2", nombre: "VO2max", d: "Hard intervals of 1 to 4 minutes",
      para: "Very hard intervals with equal recovery: they raise your aerobic ceiling. Effort 9 out of 10, the last two really hurt. Recover by pedalling easy, without stopping.",
      main: M => { const on = M < 900 ? 60 : M < 1800 ? 120 : M < 4200 ? 180 : 240, s = series(M, on, on, on <= 60 ? 120 : 110, on <= 60 ? 125 : 118, undefined, 1500); return { ...s, nombre: `VO2max ${s.n} × ${mins(s.on)}` }; } },
    { id: "3030", nombre: "30/30", d: "Half a minute hard, half easy",
      para: "30 seconds hard and 30 easy, in blocks of 10. You build up lots of time at VO2max without it dragging on. The first ones feel easy: don't overdo them.",
      main: M => { if (M < 900) { const n = Math.max(3, Math.floor(M / 60)); return { pasos: [R(n, P("act", 30, 120, 125), P("rec", 30, 50))], usado: n * 60, nombre: `30/30 · ${n} reps` }; }
        const n = Math.max(1, Math.min(3, Math.floor(M / 900))); return { pasos: [R(n, R(10, P("act", 30, 120, 125), P("rec", 30, 50)), P("rec", 300, 50, 55))], usado: n * 900, nombre: `30/30 · ${n} × 10` }; } },
    { id: "piramide", nombre: "Pyramid", d: "1, 2, 3, 4… and back down",
      para: "Intervals that go up a minute at a time and back down, with equal recovery. Hold the same power in all of them: the middle one is the hardest.",
      main: M => { const esc = M < 1100 ? [1, 2, 1] : M < 2000 ? [1, 2, 3, 2, 1] : [1, 2, 3, 4, 3, 2, 1], vuelta = esc.reduce((a, x) => a + x * 120, 0), n = Math.max(1, Math.min(3, Math.floor((M + 300) / (vuelta + 300))));
        const una = esc.flatMap(x => [P("act", x * 60, 106, 110), P("rec", x * 60, 50, 55)]), pasos = [];
        for (let i = 0; i < n; i++) { pasos.push(...una); if (i < n - 1) pasos.push(P("rec", 300, 55, 60)); }
        return { pasos, usado: n * vuelta + (n - 1) * 300, nombre: `Pyramid ${esc.join("-")}${n > 1 ? " × " + n : ""}` }; } },
    { id: "sprint", nombre: "Sprints", d: "Maximum power, no ERG mode",
      para: "15-second all-out sprints with long recovery. During sprints the trainer lets go: you supply the force. Seated or standing, maximum cadence.",
      main: M => { const ciclo = M < 1200 ? 180 : 300, n = Math.max(1, Math.min(10, Math.floor(M / ciclo))); return { pasos: [R(n, P("act", 15, 150, 150, { n: "Sprint", libre: true, nota: "All out: the trainer lets go" }), P("rec", ciclo - 15, 55, 65, { n: "Easy riding" }))], usado: n * ciclo, nombre: `Sprints ${n} × 15 s` }; } },
    { id: "cadencia", nombre: "Cadence", d: "Pedalling technique",
      para: "At the same easy power you change cadence: normal, high and very high. It makes your pedal stroke smoother. If you bounce on the saddle, ease off a little.",
      main: M => { const n = Math.max(1, Math.floor(M / 360));
        return { pasos: [R(n, P("act", 180, 65, 70, { n: "Normal", cad: [85, 95] }), P("act", 120, 65, 70, { n: "High", cad: [100, 110] }), P("act", 60, 62, 68, { n: "Very high", cad: [110, 120] }))], usado: n * 360, nombre: "Cadence" }; } },
    { id: "piernas", nombre: "Fast legs", d: "High cadence in 1-minute intervals",
      para: "One minute at 105-115 rpm with low power and a minute and a half easy. Aim for smooth, fast pedalling without bouncing in the saddle: it improves your economy and gets you ready for changes of pace.",
      main: M => { const n = Math.max(3, Math.min(12, Math.floor(M / 150)));
        return { pasos: [R(n, P("act", 60, 68, 72, { n: "Fast", cad: [105, 115] }), P("rec", 90, 55, 60, { n: "Easy", cad: [85, 95] }))], usado: n * 150, nombre: `Fast legs ${n} × 1 min` }; } },
    { id: "fuerza", nombre: "Strength", d: "Sweet spot at low cadence",
      para: "Sweet spot blocks at 55-65 rpm: more force on every pedal stroke, like on a climb. Keep your upper body still and avoid jerky pedalling. If your knees complain, go up to 70 rpm.",
      main: M => { const on = M < 1500 ? 300 : M < 3000 ? 360 : 480, s = series(M, on, 240, 85, 88, { n: "Strength", cad: [55, 65] }, 3600); return { ...s, nombre: `Strength ${s.n} × ${mins(s.on)} at 60 rpm` }; } },
  ];

  /* Monta el entreno completo: calentamiento + principal + lo que sobre en suave + vuelta a la calma */
  function crear(id, min) {
    const tipo = TIPOS.find(t => t.id === id) || TIPOS[1], T = min * 60, suave = id === "recup" || id === "z2" || id === "cadencia" || id === "piernas";
    const cal = min <= 15 ? 240 : min <= 30 ? 420 : min <= 75 ? 600 : 900, calma = min <= 15 ? 120 : min <= 45 ? 240 : 420;
    const M = T - cal - calma, m = tipo.main(M), sobra = M - m.usado;
    const pasos = [P("cal", cal, 45, suave ? 65 : 75, { rampa: true, n: "Warm-up" }), ...m.pasos];
    if (sobra >= 120) pasos.push(P("act", sobra, 60, 68, { n: "Easy riding" }));
    pasos.push(P("calma", calma + (sobra >= 120 ? 0 : sobra), 60, 45, { rampa: true, n: "Cool-down" }));
    return { nombre: m.nombre === tipo.nombre ? `${tipo.nombre} ${min >= 60 ? (min % 60 ? `${Math.floor(min / 60)} h ${min % 60}` : `${min / 60} h`) : min + " min"}` : m.nombre, ed: { v: 2, dep: "Ride", base: "power", pasos }, para: tipo.para };
  }

  /* ---------- Planes de varias semanas (día 0 = lunes). t: tipo y min, ruta: recorrido, test: test de FTP ---------- */
  const d = (dia, t, min) => ({ dia, t, min }), ruta = (dia, id) => ({ dia, ruta: id }), test = dia => ({ dia, test: true });
  const PLANES = [
    { id: "ftp", nombre: "Raise your FTP", d: "6 weeks · 4 days · starts and ends with a test", semanas: [
      [test(1), d(3, "z2", 60), d(5, "ss", 75), d(6, "z2", 90)],
      [d(1, "ss", 60), d(3, "vo2", 60), d(5, "umbral", 75), d(6, "z2", 90)],
      [d(1, "ss", 75), d(3, "sobre", 60), d(5, "umbral", 90), d(6, "mixto", 105)],
      [d(1, "z2", 45), d(3, "cadencia", 45), d(5, "ss", 60), d(6, "z2", 60)],
      [d(1, "umbral", 75), d(3, "vo2", 60), d(5, "sobre", 75), d(6, "mixto", 120)],
      [d(1, "ss", 60), d(3, "3030", 45), d(5, "recup", 30), test(6)]] },
    { id: "base", nombre: "Aerobic base", d: "4 weeks · 3 or 4 days · the engine for the whole season", semanas: [
      [d(1, "z2", 45), d(3, "cadencia", 45), d(5, "z2", 75), d(6, "recup", 30)],
      [d(1, "z2", 60), d(3, "tempo", 45), d(5, "z2", 90)],
      [d(1, "z2", 60), d(3, "tempo", 60), d(5, "mixto", 105), d(6, "recup", 30)],
      [d(1, "z2", 45), d(3, "cadencia", 45), d(5, "z2", 60)]] },
    /* ruta "meta": el puerto que eliges al empezar el plan; los demás van de menos a más */
    { id: "puerto", nombre: "Get ready for a climb", d: "5 weeks · 3 or 4 days · you choose the climb and end up riding it", semanas: [
      [d(1, "ss", 60), d(3, "z2", 60), ruta(5, "pto-coll-de-rates")],
      [d(1, "umbral", 60), d(3, "cadencia", 45), ruta(5, "pto-montserrat")],
      [d(1, "sobre", 60), d(3, "z2", 60), ruta(5, "pto-morcuera"), d(6, "z2", 90)],
      [d(1, "umbral", 75), d(3, "vo2", 45), ruta(5, "pto-sa-calobra"), d(6, "mixto", 90)],
      [d(1, "ss", 45), d(3, "recup", 30), ruta(5, "meta")]] },
    { id: "corto", nombre: "Short on time", d: "4 weeks · 3 days of 30 to 45 min · well-dosed intensity", semanas: [
      [d(1, "3030", 30), d(3, "ss", 45), d(5, "vo2", 45)],
      [d(1, "sobre", 45), d(3, "z2", 30), d(5, "umbral", 45)],
      [d(1, "3030", 45), d(3, "ss", 45), d(5, "piramide", 45)],
      [d(1, "z2", 30), d(3, "cadencia", 30), d(5, "ss", 30)]] },
    { id: "vuelta", nombre: "Back on the bike", d: "3 weeks · 3 days · to get back after a break", semanas: [
      [d(1, "z2", 30), d(3, "cadencia", 30), d(5, "z2", 45)],
      [d(1, "z2", 45), d(3, "tempo", 30), d(5, "z2", 60)],
      [d(1, "z2", 45), d(3, "ss", 45), d(5, "z2", 75)]] },
  ];
  window.RodilloSesiones = { TIPOS, DURACIONES, PLANES, crear };
})();
