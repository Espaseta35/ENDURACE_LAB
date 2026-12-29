/* ENDURACE LAB · Tu plan hasta la carrera (pestaña «Planes» de Entrenos).
   Las cuentas las hace plan-motor.js; las sesiones y el envío al reloj, editor.js (window.EditorLab).
   Gratis: ver el plan entero y llevarte 2 semanas al reloj, al calendario del móvil o en PDF.
   LAB PRO: llevártelo entero y que se adapte si fallas un día, viajas o te pones malo. */
(() => {
  const E = window.EditorLab, M = window.PlanMotor, $ = s => document.querySelector(s);
  if (!E || !M || !$("#pl")) return;
  const { esc, ps, mmss, store, iso, masDias } = E, { CARR, NFASE, hm, r5 } = M;
  const LS = "endurace-plan-carrera", LSG = "endurace-plan-gratis", LIBRES = 2, hoy = () => iso(new Date());
  const dia = f => new Date(f + "T12:00:00");
  const larga = f => dia(f).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const corta = f => dia(f).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).replace(".", "");
  const sem = f => dia(f).toLocaleDateString("en-GB", { weekday: "long" });
  const horas = m => hm(r5(m));
  const Mide = (e, p) => { if (window.Medir) Medir(e, p); };
  const LETRA = ["M", "T", "W", "T", "F", "S", "S"], DIAL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  /* ---------- Lo que se guarda: solo las respuestas; el plan se calcula al abrir ---------- */
  /* La sesión que ya está en el navegador, para que LAB PRO salga bien desde el primer momento; al final se comprueba con la cuenta */
  const local = (() => { try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)), v = k && JSON.parse(localStorage.getItem(k)); return (v && v.user) || null; } catch (e) { return null; } })();
  let PC = store.get(LS, null), U = { ses: E.SESION, pro: !!(local && window.Cuenta && Cuenta.esPro(local)) }, plan = null, autos = [], hechos = new Set(), abierta = -1, panel = "";
  if (PC && (!PC.conf || !CARR[PC.conf.k])) PC = null;
  /* Las 2 semanas gratis cuentan desde la primera vez que te llevas el plan: { desde, hasta, carrera }. Rehacerlo o borrarlo no da otras 2; el siguiente, cuando pase esa carrera, sí. */
  let GR = store.get(LSG, null);
  let nube = 0;   /* aplaza el guardado en la cuenta para no hacerlo en cada toque */
  function guardar() {
    if (PC) { PC.mod = Date.now(); store.set(LS, PC); } else { try { localStorage.removeItem(LS); localStorage.removeItem("endurace-plan-hoy"); } catch (e) {} }
    clearTimeout(nube);
    if (U.ses && window.Cuenta && Cuenta.activo) nube = setTimeout(async () => { try { const d = await Cuenta.datos(); await Cuenta.guardarDatos({ ...d, plan: PC || null, planFuera: PC ? undefined : Date.now(), ...(GR ? { planGratis: GR } : {}) }); } catch (e) { console.warn("plan", e); } }, 1200);
  }

  /* ---------- Tus ritmos ---------- */
  const ref = d => store.get("endurace-editor-ref-" + d, "") || E.DEP[d].def || "";
  function ritmos() {
    const t = ps(ref("Run")); if (!E.MR.Run.ok(t)) return {};
    return { ...E.ritmosDe("Run", t), p5: E.marca(t, 5000) / 5, p10: t / 10, p21: E.marca(t, 21097.5) / 21.0975 };
  }
  const ritmoCarrera = () => { const r = ritmos(), k = PC.conf.k; return { "5k": r.p5, "10k": r.p10, media: r.p21, maraton: r.M }[k] || 0; };

  /* ---------- Una sesión del plan, lista para pintar o enviar ---------- */
  const TIPO = { fza: "Strength", Run: "Running", Swim: "Swimming", Ride: "Bike", Tri: "Triathlon" };
  function completa(y) {
    const para = M.PARA[y.tipo] || (E.PARA[y.dep] || {})[y.tipo] || null;
    if (y.dep === "fza" || y.que === "carrera") return { ...y, fecha: y.f, para, des: "" };
    const x = E.sesion({ dep: y.dep, tipo: y.tipo, min: y.min, nivel: y.nivel }, y.f, y.pasos ? { dep: y.dep, tipo: y.tipo, min: y.min, nivel: y.nivel, nombre: y.nombre, pasos: y.pasos, propio: false, para: para ? para.join(" ") : "" } : null);
    x.pl = huella(JSON.stringify(x.garmin)); x.pie = `\n\nPlan ENDURACE LAB · ref. ${x.pl}`;
    return { ...x, f: y.f, rol: y.rol, que: y.que, clave: y.clave, suavizada: y.suavizada, min: y.min, para, des: x.pasos.length > 1 ? E.desglose(x) : "" };
  }
  /* Huella corta del entreno: si cambia, hay que cambiarlo también en el reloj */
  function huella(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  /* Si ya ha empezado la semana, el plan arranca el lunes (salvo que la carrera sea esta misma semana) */
  function arranque(f) { const h = hoy(), lun = M.lunesDe(h), esta = M.lunesDe(f) === lun; return { ini: h === lun || esta ? lun : masDias(lun, 7), ...(esta && h !== lun ? { desde: h } : {}) }; }

  /* ---------- Formulario ---------- */
  const DEF = { Run: { dias: [1, 3, 6], largo: 6, ahora: 180 }, Tri: { dias: [0, 1, 3, 5, 6], largo: 5, ahora: 300 }, Ride: { dias: [1, 3, 5], largo: 5, ahora: 240 } };
  let F = { k: "", f: "", n: "", dias: null, largo: null, ahora: null, max: null, fuerza: 2, tocado: {} };
  if (PC) Object.assign(F, PC.conf, { tocado: { dias: 1, ahora: 1, max: 1 } });
  function eligeCarrera(k, mover) {
    const C = CARR[k], d = DEF[C.dep]; F.k = k;
    if (!F.tocado.dias) { F.dias = d.dias.slice(); F.largo = d.largo; while (F.dias.length < C.dmin) F.dias = [...new Set([...F.dias, [2, 4, 0][C.dmin - F.dias.length - 1]])].sort(); }
    if (!F.tocado.ahora) F.ahora = { im: 540, h70: 360 }[k] || d.ahora;
    if (!F.tocado.max) F.max = Math.min(C.pico, Math.max(F.ahora + 60, r30(F.ahora * 1.6)));
    pintarForm();
    if (mover) setTimeout(() => $("#pl-resto").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  const r30 = m => Math.round(m / 30) * 30;
  const hh = m => m < 30 ? "Nothing yet" : m % 60 ? `${Math.floor(m / 60) || ""}${m >= 60 ? " h " : ""}${m >= 60 ? "30" : "Half an hour"}` : `${m / 60} h`;
  function pintarForm() {
    $("#pl-carr").innerHTML = Object.entries(CARR).map(([k, c]) => `<button type="button" role="radio" data-plk="${k}" aria-checked="${F.k === k}"><b>${c.n}</b><small>From ${c.sem} weeks</small></button>`).join("");
    const C = CARR[F.k]; $("#pl-resto").hidden = !C; if (!C) return;
    const f = $("#pl-f"); f.min = hoy(); if (document.activeElement !== f) f.value = F.f || ""; if (document.activeElement !== $("#pl-n")) $("#pl-n").value = F.n || "";
    const q = F.f && F.f >= hoy() ? M.dif(arranque(F.f).ini, M.lunesDe(F.f)) / 7 + 1 : 0;
    $("#pl-f-nota").textContent = !q ? "" : M.lunesDe(F.f) === M.lunesDe(hoy()) ? "It's this week: I'll only plan the last few days." : q < C.sem ? `You have ${q} ${q === 1 ? "week" : "weeks"} of plan. For ${C.un} the usual is ${C.sem} or more, so we'll focus on what matters.` : q > C.max ? `There's plenty of time: the plan will start ${C.max} weeks before the race.` : `You have ${q} weeks of plan. That's enough time.`;
    $("#pl-dias").innerHTML = LETRA.map((l, i) => `<button type="button" data-pld="${i}" aria-pressed="${F.dias.includes(i)}" aria-label="${DIAL[i]}">${l}</button>`).join("");
    if (!F.dias.includes(F.largo)) F.largo = F.dias.includes(6) ? 6 : F.dias.includes(5) ? 5 : F.dias[F.dias.length - 1];
    $("#pl-largo").innerHTML = F.dias.map(d => `<option value="${d}"${d === F.largo ? " selected" : ""}>${DIAL[d]}</option>`).join("");
    $("#pl-dias-nota").textContent = F.dias.length < C.dmin ? `For ${C.un} you need at least ${C.dmin} days.` : F.dias.length === 7 ? "I'll leave you one rest day." : "";
    F.max = Math.max(F.max, F.ahora, 60);
    [["ahora", 900], ["max", 1080]].forEach(([k, tope]) => { const s = $("#pl-" + k); s.max = tope; s.value = F[k]; s.style.setProperty("--p", (s.value - s.min) / (tope - s.min) * 100 + "%"); $(`#pl-${k}-o`).textContent = hh(F[k]); });
    pintarMarcas(C);
    $("#pl-fuerza").querySelectorAll("button").forEach(b => b.setAttribute("aria-checked", String(+b.dataset.plf === F.fuerza)));
  }
  function pintarMarcas(C) {
    const ds = C.dep === "Run" ? ["Run"] : C.dep === "Tri" ? ["Run", "Swim"] : [], box = $("#pl-marcas"); box.hidden = $("#pl-q-marcas").hidden = !ds.length;
    if (box.contains(document.activeElement)) return;
    box.innerHTML = ds.map(d => { const v = ref(d), t = ps(v), ok = E.MR[d].ok(t);
      return `<div class="ed-mr"><label for="pl-mr-${d}">${E.MR[d].n}<small>${E.MR[d].ayuda}</small></label><input id="pl-mr-${d}" data-plm="${d}" inputmode="numeric" autocomplete="off" placeholder="${E.MR[d].ph}" value="${esc(v)}"><div class="ed-rit" id="pl-mr-r-${d}">${ok ? E.chipsRit(d, t) : `<span class="mute">If you don't know it, leave it empty: you'll train by zones.</span>`}</div></div>`; }).join("");
  }
  $("#pl-form").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.plk) { eligeCarrera(b.dataset.plk, true); Mide("plan_carrera_elegida", { carrera: b.dataset.plk }); }
    else if (b.dataset.pld !== undefined) { const d = +b.dataset.pld; F.tocado.dias = 1; F.dias = F.dias.includes(d) ? F.dias.filter(x => x !== d) : [...F.dias, d].sort((x, y) => x - y); if (!F.dias.length) F.dias = [d]; pintarForm(); }
    else if (b.dataset.plf !== undefined) { F.fuerza = +b.dataset.plf; pintarForm(); }
    else if (b.dataset.plmia !== undefined) { const c = mias[+b.dataset.plmia], k = deCuenta(c); F.f = c.d; F.n = c.n || ""; if (k) eligeCarrera(k, true); else { pintarForm(); $("#pl-carr").scrollIntoView({ behavior: "smooth", block: "center" }); } }
    else if (b.id === "pl-volver") { pintarPlan(); arriba(); }   /* se pinta de nuevo: el plan puede acabar de llegar de tu cuenta */
  });
  $("#pl-form").addEventListener("input", e => {
    const t = e.target;
    if (t.id === "pl-f") { F.f = t.value; pintarForm(); }
    else if (t.id === "pl-n") F.n = t.value;
    else if (t.id === "pl-largo") F.largo = +t.value;
    else if (t.id === "pl-ahora") { F.ahora = +t.value; F.tocado.ahora = 1; if (!F.tocado.max) F.max = Math.min(CARR[F.k].pico, Math.max(F.ahora + 60, r30(F.ahora * 1.6))); pintarForm(); }
    else if (t.id === "pl-max") { F.max = +t.value; F.tocado.max = 1; if (F.max < F.ahora) { F.max = F.ahora; } pintarForm(); }
    else if (t.dataset.plm) { const d = t.dataset.plm, s = ps(t.value), ok = E.MR[d].ok(s); store.set("endurace-editor-ref-" + d, t.value.trim()); $("#pl-mr-r-" + d).innerHTML = ok ? E.chipsRit(d, s) : `<span class="mute">If you don't know it, leave it empty: you'll train by zones.</span>`; if (ok) E.alCambiarRitmo(d); }
  });
  $("#pl-form").addEventListener("submit", e => {
    e.preventDefault(); const C = CARR[F.k], msg = $("#pl-fmsg"); if (!C) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(F.f || "")) { msg.textContent = "Tell me the race date."; $("#pl-f").focus(); return; }
    if (F.f < hoy()) { msg.textContent = "That date has already passed."; $("#pl-f").focus(); return; }
    if (F.dias.length < C.dmin) { msg.textContent = `For ${C.un} you need at least ${C.dmin} days.`; $("#pl-dias").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    msg.textContent = "";
    PC = { v: 1, conf: { k: F.k, f: F.f, n: (F.n || "").trim(), dias: F.dias.slice(), largo: F.largo, ahora: F.ahora, max: F.max, fuerza: F.fuerza, ...arranque(F.f), ev: [] }, env: PC && PC.env && PC.env.hasta >= hoy() ? { hasta: PC.env.hasta, viejo: 1 } : null };
    autos = []; hechos = new Set(); abierta = -1; panel = ""; guardar(); calcular(); pintarPlan(true);
    if (ficha) history.replaceState(null, "", location.pathname + location.hash);   /* ya tiene plan: al recargar sale el plan, no el formulario de esa carrera */
    Mide("plan_carrera_creado", { carrera: F.k, semanas: plan.N, dias: F.dias.length });
    apuntaCarrera();
  });

  /* Tus carreras guardadas en la cuenta, para no volver a escribirlas */
  let mias = [];
  const deCuenta = c => ({ media: "media", maraton: "maraton", h70: "h70", im: "im" }[c.k] || "");
  function pintarMias() {
    const b = $("#pl-mis"); b.hidden = !mias.length; if (!mias.length) return;
    b.innerHTML = `<p class="ed-lbl">Your races</p><div class="ed-cs">${mias.map((c, i) => `<button type="button" data-plmia="${i}">${esc(c.n || "My race")} · ${corta(c.d)}</button>`).join("")}</div>`;
  }
  async function apuntaCarrera() {   /* la carrera del plan pasa a ser también tu objetivo en la cuenta */
    try { if (!U.ses) return; const L = await E.leerCarreras(), c = PC.conf; if (L.some(x => x.d === c.f)) return;
      await E.guardarCarreras([...L, { n: c.n || CARR[c.k].n, d: c.f, k: CARR[c.k].cal, p: "A" }]); } catch (e) { console.warn("carrera", e); }
  }

  /* ---------- Calcular ---------- */
  function calcular() {
    plan = PC ? M.crear({ ...PC.conf, ev: [...(PC.conf.ev || []), ...(U.pro ? autos : [])] }, ritmos()) : null;
    if (plan && plan.error) { plan = null; return; }
    if (plan) resumenHoy();
  }
  /* Lo que queda de plan, para la página «Hoy»; las salidas de bici de los próximos 14 días, para el rodillo */
  function resumenHoy() {
    const a = hoy(), b = masDias(a, 13), T = plan.semanas.flatMap(s => s.ses.map(y => ({ s, x: completa(y) }))), L = T.filter(o => o.x.fecha >= a), ant = masDias(M.lunesDe(a), -7);
    const corto = ({ s, x }) => ({ f: x.fecha, dep: x.dep, n: x.nombre, min: x.min, d: x.des, r: x.rol, i: s.i + 1, fase: etiqueta(s) });
    /* P: lo de esta semana y la pasada que ya quedó atrás (solo lo usa el correo del lunes) */
    store.set("endurace-plan-hoy", { m: PC.mod, n: PC.conf.n || plan.C.n, f: PC.conf.f, N: plan.N, L: L.map(corto), P: T.filter(o => o.x.fecha < a && o.x.fecha >= ant).map(corto) });
    if (window.CorreoLunes) CorreoLunes.sube();
    E.paraRodillo(L.map(o => o.x).filter(x => x.dep === "Ride" && x.fecha <= b && x.pasos && x.pasos.length));
  }
  const actual = () => { const h = hoy(); return plan.semanas.findIndex(s => h >= s.ini && h <= s.fin); };
  const etiqueta = s => s.tipo === "descarga" ? "Recovery" : s.tipo === "carrera" ? "Race week" : s.tipo === "fuera" ? "No training" : NFASE[s.fase];
  function nota(s) {
    if (s.tipo === "fuera") return "A week without training. Don't make up for it later: the plan already allows for it.";
    if (s.tipo === "carrera") return "Short and relaxed. The work is done.";
    if (s.tipo === "descarga") return "30% less, to absorb the last few weeks. It's not optional.";
    if (s.tipo === "puesta") return "Fewer minutes while keeping some pace. Sleep more and arrive fresh.";
    if (s.i === 0) return "You start from what you already do. If it feels like too little, that's a good sign.";
    const a = plan.semanas[s.i - 1]; if (a && a.parado) return "You come back below where you left off. In a few weeks you'll be back to it.";
    return ["Easy running and consistency: that's what improves you most right now.", "Intervals and the long session build up, little by little.", "Time to practise your race pace and what you're going to eat."][s.fase] || "";
  }

  /* ---------- Pintar el plan ---------- */
  const arriba = () => $("#pl").scrollIntoView({ behavior: "smooth", block: "start" });
  const cuando = f => { const d = M.dif(hoy(), f); return d === 0 ? "it's today!" : d === 1 ? "it's tomorrow" : d < 14 ? `${d} days to go` : `${Math.floor(d / 7)} weeks to go`; };
  function pintarPlan(subir) {
    const caja = $("#pl-plan"); if (!plan) { caja.hidden = true; $("#pl-form").hidden = false; return; }
    $("#pl-form").hidden = true; caja.hidden = false; $("#pl-cab").hidden = true;
    const c = PC.conf, C = plan.C, pasada = c.f < hoy(), ia = actual(), rc = ritmoCarrera();
    if (abierta < 0) abierta = ia >= 0 ? ia : 0;
    const maxV = Math.max(...plan.semanas.map(s => s.min - s.fuerza), 1), grupos = [];
    plan.semanas.forEach(s => { const g = grupos[grupos.length - 1]; if (g && g.fase === s.fase) g.L.push(s); else grupos.push({ fase: s.fase, L: [s] }); });
    const pico = plan.semanas.reduce((a, s) => (s.min - s.fuerza > a.min - a.fuerza ? s : a), plan.semanas[0]);
    caja.innerHTML = `
      <div class="pl-tit"><div><h2>${esc(c.n || C.n)}</h2><p>${esc(larga(c.f))} · <b>${pasada ? "it's over" : cuando(c.f)}</b></p></div><button type="button" class="ed-mini" id="pl-editar">Change</button></div>
      ${avisos()}${pasada ? "" : proxima()}
      <dl class="pl-nums">
        <div><dt>Weeks</dt><dd>${plan.N}</dd></div>
        <div><dt>Per week</dt><dd>${horas(plan.inicio)}<small> to ${horas(plan.pico)}</small></dd></div>
        <div><dt>Longest session</dt><dd>${horas(plan.largo)}</dd></div>
        ${rc ? `<div><dt>Race pace</dt><dd>${mmss(rc)}<small> /km</small></dd></div>` : `<div><dt>Sessions</dt><dd>${plan.total}</dd></div>`}
      </dl>
      <figure class="pl-graf" aria-label="Training time for each week"><figcaption>Time per week <span id="pl-tip" aria-live="polite">${tip(plan.semanas[abierta])}</span></figcaption>
        <div class="pl-bars">${grupos.map(g => `<div class="pl-gr f${g.fase}" style="flex:${g.L.length}"><div class="pl-b">${g.L.map(s => `<button type="button" data-plb="${s.i}" class="${s.tipo === "descarga" ? "dc" : ""}${s.i === ia ? " ya" : ""}" aria-label="Week ${s.i + 1}, ${horas(s.min - s.fuerza)}, ${etiqueta(s)}"><i style="height:${Math.max(4, Math.round((s.min - s.fuerza) / maxV * 100))}%">${s === pico ? `<b>${horas(s.min - s.fuerza)}</b>` : ""}</i></button>`).join("")}</div><span>${g.L.length > 1 || plan.N < 9 ? (g.fase === 3 ? "Taper" : NFASE[g.fase]) : ""}</span></div>`).join("")}</div>
        ${plan.semanas.some(s => s.tipo === "descarga") ? `<p class="pl-ley"><i></i>The dimmed bars are recovery weeks</p>` : ""}</figure>
      ${salidas(pasada)}
      <div class="pl-sems${todas || plan.N < 7 ? " todas" : ""}" id="pl-sems">${plan.semanas.map(s => semanaHtml(s, ia)).join("")}</div>
      ${todas || plan.N < 7 ? "" : `<button type="button" class="button button-outline pl-todas" id="pl-todas">See all ${plan.N} weeks</button>`}
      ${pasada ? "" : adaptar()}${invita()}${pasada || !U.ses ? "" : `<section class="pl-ad pl-correo" id="pl-correo" hidden></section>`}
      <p class="ed-help">It's a guide for healthy people, not a coach's supervision. If something hurts when you run, stop. If you have an injury or an illness, or haven't done sport for a long time, check with your doctor first.</p>
      <p class="pl-nota"><button type="button" class="ed-mini" id="pl-borrar">Delete this plan</button></p>`;
    caja.querySelectorAll("details.pl-sem[open]").forEach(llenar);
    if (window.CorreoLunes && $("#pl-correo")) CorreoLunes.tarjeta($("#pl-correo"));
    if (subir) setTimeout(arriba, 60);
  }
  const tip = s => s ? `Week ${s.i + 1} · ${corta(s.ini)} to ${corta(s.fin)} · ${s.min ? horas(s.min - s.fuerza) : "0 min"} · ${etiqueta(s)}` : "";
  function avisos() {
    const C = plan.C, previa = { maraton: "a half marathon", im: "a half Ironman", h70: "an Olympic triathlon", media: "a 10K" }[PC.conf.k];
    return plan.avisos.map(a => { const [t, p] = a.k === "nolo" ? ["I don't recommend it yet", `With what you train now, your longest session would be ${horas(a.largo)}, and for ${C.un} it's best to reach ${horas(a.meta)}. Choose a later race${previa ? ` or train for ${previa} first` : ""}.`]
      : a.k === "larga" ? ["Your endurance is borderline", `Your longest session will be ${horas(a.largo)}, and for ${C.un} it's best to reach ${horas(a.meta)}. With more days, more hours or a later date you'll be better prepared.`]
      : a.k === "semanas" ? ["Time is short", `You have ${plan.N} ${plan.N === 1 ? "week" : "weeks"} and the usual is ${a.sem} or more. The plan prepares you as far as time allows, with no sudden jumps.`]
      : a.k === "base" ? ["You're starting with little base", `For ${C.un} it's best to start from about ${horas(a.base)} a week. Take the first few weeks calmly.`]
      : [`Your plan starts on ${larga(a.ini)}`, "Your race is a long way off. Until then, follow one of the typical weeks below."];
      return `<div class="pl-av n${a.n}"><b>${t}</b><p>${p}</p></div>`; }).join("");
  }

  /* ---------- Llevárselo: reloj, calendario del móvil y PDF ---------- */
  const conectado = () => E.G.ok || !!E.clave();
  const quedan = () => plan.semanas.filter(s => s.fin >= hoy());
  /* El mensaje de debajo de los botones, siempre el que está en la página: el plan se puede repintar a mitad de un envío */
  const MSG = { set textContent(t) { const m = $("#pl-msg"); if (m) m.textContent = t; }, set innerHTML(t) { const m = $("#pl-msg"); if (m) m.innerHTML = t; } };
  const ventana = () => { const Q = quedan(); return GR && GR.carrera >= hoy() && (!Q.length || Q[0].ini >= GR.desde) ? GR : null; };
  const gratis = () => { const Q = quedan(), v = ventana(); return v ? Q.filter(s => s.fin <= v.hasta) : Q.slice(0, LIBRES); };
  const puede = s => U.pro || gratis().includes(s);
  function empieza() {   /* primera vez que te lo llevas: aquí empiezan a contar las 2 semanas */
    const Q = quedan(); if (!Q.length || ventana()) return false;
    GR = { desde: Q[0].ini, hasta: Q[Math.min(LIBRES, Q.length) - 1].fin, carrera: PC.conf.f }; store.set(LSG, GR); return true;
  }
  function salidas(pasada) {
    if (pasada) return "";
    const con = conectado(), Q = quedan(), libres = gratis(), falta = !U.pro && Q.length > libres.length, sello = falta && !libres.length ? ` <span class="pro-badge">PRO</span>` : "";
    const reloj = !con ? `<button type="button" class="button button-outline" id="pl-conecta">Send it to my watch</button>`
      : U.pro ? `<button type="button" class="button button-orange" data-plenv="4">Send ${Q.length > 4 ? "the next 4 weeks" : "what's left"} to my watch ↗</button>${Q.length > 4 ? `<button type="button" class="button button-outline" data-plenv="99">Send the whole plan</button>` : ""}`
      : `<button type="button" class="button button-orange" data-plenv="libre">${!libres.length ? "Send the next weeks to my watch ↗" : libres.length > 1 ? (libres[0].i ? "Send 2 weeks to my watch ↗" : "Send the first 2 weeks to my watch ↗") : libres[0].ini > hoy() ? "Send next week to my watch ↗" : "Send this week to my watch ↗"}${sello}</button>`;
    const env = PC.env && PC.env.viejo ? `<p class="pl-nota">Your previous plan is still on your watch. When you send this one, I'll replace it.</p>` : PC.env && PC.env.hasta >= hoy() ? `<p class="pl-nota">On your watch until ${corta(PC.env.hasta)}.</p>` : "";
    const tope = !falta ? "" : `<p class="pl-nota" id="pl-tope">${libres.length ? `You get 2 weeks for free, until ${corta(libres[libres.length - 1].fin)}.` : "You've used your 2 free weeks."} ${mesGratis() ? `The whole plan comes with <a href="pro">LAB PRO</a>. <a href="mi-cuenta?modo=crear&volver=entrenos">Create your account</a> and the first month is free.` : `The whole plan comes with <a href="pro">LAB PRO</a>.`}</p>`;
    return `<div class="pl-sal">${con ? reloj : ""}<button type="button" class="button ${con ? "button-outline" : "button-orange"}" id="pl-ics">Add it to my calendar${sello}</button>${con ? "" : reloj}<button type="button" class="button button-outline" id="pl-pdf">Download as PDF${sello}</button></div>${env}${tope}<p class="ed-msg" id="pl-msg" aria-live="polite"></p>`;
  }
  const mesGratis = () => !U.ses && (window.ENDURACE_PAGOS || {}).visibles && (window.ENDURACE_PAGOS || {}).mesGratis;   /* solo a quien aún no tiene cuenta */
  function invita() {
    if (U.ses) return "";
    const mes = mesGratis();
    return `<div class="ed-invita"><b>Don't lose your plan</b><p>Right now it's only in this browser. With a free account you have it on any phone${mes ? ", and your first month of LAB PRO is free: you take all of it to your watch, your calendar or a PDF, and it adapts by itself" : ""}.</p><div class="fila"><a class="button button-orange" href="mi-cuenta?modo=crear&volver=entrenos" data-medir="invitacion_cuenta_clic" data-donde="plan_carrera">Save my plan for free <span>→</span></a><span class="ya">Already have an account? <a href="mi-cuenta?modo=entrar&volver=entrenos">Log in</a></span></div></div>`;
  }

  /* Lo siguiente que toca, arriba del todo */
  function proxima() {
    const h = hoy(), L = plan.semanas.flatMap(s => s.ses).filter(y => y.f >= h && !(y.f === h && hechos.has(y.f + y.dep))); if (!L.length) return "";
    const f = L[0].f, H = L.filter(y => y.f === f), d = M.dif(h, f);
    return `<button type="button" class="pl-hoy" data-plb="${plan.semanas.findIndex(s => f >= s.ini && f <= s.fin)}"><small>${d === 0 ? "Today" : d === 1 ? "Tomorrow" : larga(f)}</small><b>${H.map(y => esc(completa(y).nombre)).join(" + ")}</b></button>`;
  }

  /* ---------- Semanas ---------- */
  let todas = false;
  function semanaHtml(s, ia) {
    const pasada = s.fin < hoy(), cerca = s.i >= abierta && s.i < abierta + 4;
    return `<details class="pl-sem f${s.fase}${s.tipo === "descarga" ? " dc" : ""}${pasada ? " pas" : ""}${cerca ? " cer" : ""}" data-pls="${s.i}"${s.i === abierta ? " open" : ""}><summary><span class="n">${s.i + 1}</span><span class="t"><b>${corta(s.ini)} to ${corta(s.fin)}</b><small>${s.i === ia ? "<em>This week</em> · " : ""}${etiqueta(s)}${s.tocada ? " · changed" : ""}</small></span><span class="h">${s.min ? horas(s.min - s.fuerza) : "0 min"}</span></summary><div class="pl-c"></div></details>`;
  }
  function llenar(det) {
    const c = det.querySelector(".pl-c"); if (!c || c.dataset.ok || !plan) return; c.dataset.ok = "1";
    const s = plan.semanas[+det.dataset.pls], h = hoy(), fz = new Set(store.get("endurace-fuerza", []).map(x => x.f + "f" + x.r)); let ant = "";   /* fz: rutinas de fuerza terminadas en fuerza.js */
    c.innerHTML = `<p class="pl-nota">${nota(s)}</p>${s.ses.length ? `<ol class="ed-sem">${s.ses.map(y => { const x = completa(y), d = M.dsem(y.f), mismo = ant === y.f; ant = y.f; const listo = hechos.has(y.f + y.dep) || y.dep === "fza" && fz.has(y.f + y.rol);
      return `<li class="${y.que === "carrera" ? "car " : ""}${y.clave ? "cl " : ""}${y.f === h ? "on " : ""}${mismo ? "mis" : ""}"><span class="ed-sem-d">${mismo ? "" : `${E.DIAS[d]}<small>${+y.f.slice(8)}</small>`}</span><div><b>${esc(x.nombre)}${listo ? ` <span class="pl-ok" title="Done">✓</span>` : ""}</b><small>${y.que === "carrera" ? "Your race" : `${TIPO[y.dep]} · ${hm(y.min)}${y.clave ? " · key session" : ""}${y.suavizada ? " · easier" : ""}`}</small>${x.des ? `<span class="ed-des">${esc(x.des)}</span>` : ""}
        ${x.para || y.dep === "fza" ? `<details class="pl-como"><summary>How to do it</summary>${x.para ? `<p>${x.para[0]}</p><p><b>How it should feel.</b> ${x.para[1]}</p><p><b>The key.</b> ${x.para[2]}</p>` : ""}${y.dep === "fza" ? `<a class="ed-mini" href="fuerza#${y.rol === "fa" ? "a" : "b"}">See the exercises</a>` : ""}${x.pasos && y.f >= h ? `<button type="button" class="ed-mini" data-pled="${y.id}">Change it in the editor</button>` : ""}${y.que !== "carrera" && y.dep !== "fza" && y.f >= h ? `<button type="button" class="ed-mini" data-plno="${y.id}">I can't that day</button>` : ""}</details>` : ""}</div></li>`; }).join("")}</ol>` : ""}
      ${s.fuerza ? `<p class="pl-nota">Plus ${hm(s.fuerza)} of strength.</p>` : ""}
      ${conectado() && s.fin >= h && s.ses.some(y => y.pasos || y.que !== "carrera") ? `<button type="button" class="ed-mini pl-esta" data-plsem="${s.i}">${puede(s) ? "Send only this week ↗" : `Send this week ↗ <span class="pro-badge">PRO</span>`}</button>` : ""}`;
  }
  $("#pl-plan").addEventListener("toggle", e => { const d = e.target; if (plan && d.matches && d.matches("details.pl-sem") && d.open) { abierta = +d.dataset.pls; llenar(d); $("#pl-tip").textContent = tip(plan.semanas[abierta]); } }, true);
  $("#pl-plan").addEventListener("pointerover", e => { const b = e.target.closest("[data-plb]"); if (b) $("#pl-tip").textContent = tip(plan.semanas[+b.dataset.plb]); });

  /* ---------- Enviar al reloj ----------
     Compara con lo que ya hay: añade lo nuevo y quita lo que el plan ya no lleva. Lo que hayas cambiado tú a mano no se toca. */
  async function yaEnviadas(a, b) {
    if (E.G.ok) return (await E.GA.calendario(a, b)).entrenos.filter(r => r.editor && r.editor.pl && !r.actividad).map(r => ({ id: r.id, f: r.fecha, dep: r.editor.dep, pl: r.editor.pl, mia: !!r.editor.propio }));
    const r = await fetch(`${E.IV}/athlete/0/events?oldest=${a}&newest=${b}`, { headers: E.auth(E.clave()) });
    if (r.status === 401 || r.status === 403) throw "Intervals.icu doesn't accept your key. Connect it again.";
    if (!r.ok) throw `Intervals.icu responded with an error (${r.status}).`;
    return (await r.json()).map(v => ({ id: v.id, f: String(v.start_date_local || "").slice(0, 10), dep: v.type, pl: (String(v.description || "").match(/Plan ENDURACE LAB · ref\. (\w+)/) || [])[1], mia: false })).filter(v => v.pl);
  }
  async function quitar(r) {
    if (E.G.ok) return E.GA.borrar(r.id);
    const x = await fetch(`${E.IV}/athlete/0/events/${r.id}`, { method: "DELETE", headers: E.auth(E.clave()) }); if (!x.ok && x.status !== 404) throw `Intervals.icu responded with an error (${x.status}).`;
  }
  function paraReloj(y) {
    const x = completa(y); if (y.dep !== "fza") return x;
    if (E.G.ok) return null;   /* Garmin: la fuerza se hace desde la web, con sus ejercicios */
    const pl = huella(y.nombre + y.f); return { ...x, dep: "WeightTraining", txt: `${y.nombre}\nExercises: endurace-lab.com/en/fuerza`, pie: `\n\nPlan ENDURACE LAB · ref. ${pl}`, pl, r: { exacto: true, s: y.min * 60 } };
  }
  async function enviar(sems, bt) {   /* true si ha ido bien */
    const msg = MSG, h = hoy(), S = sems.filter(s => s.fin >= h); let bien = false; if (!S.length) return bien;
    const a = S[0].ini > h ? S[0].ini : h, b = S[S.length - 1].fin, hasta = PC.env && PC.env.hasta > b ? PC.env.hasta : b;
    const T = plan.semanas.flatMap(s => s.ses).filter(y => y.f >= a && y.f <= hasta && y.que !== "carrera").map(paraReloj).filter(Boolean), L = T.filter(x => S.some(s => x.fecha >= s.ini && x.fecha <= s.fin));
    if (bt) bt.disabled = true; msg.textContent = "Checking what's already on your watch…"; let n = 0, q = 0;
    try {
      const ya = await yaEnviadas(a, hasta), igual = (r, x) => r.f === x.fecha && r.dep === x.dep && (r.mia || r.pl === x.pl);
      const nuevas = L.filter(x => !ya.some(r => igual(r, x))), sobran = ya.filter(r => !r.mia && !T.some(x => igual(r, x)));   /* más allá de lo que se envía solo se quita lo que ya no está en el plan */
      for (const r of sobran) { await quitar(r); q++; }
      for (const x of nuevas) { msg.textContent = `Sending ${n + 1} of ${nuevas.length}…`; await E.enviarUna(x); n++; }
      PC.env = { hasta: PC.env && !PC.env.viejo ? hasta : b }; empieza(); guardar(); resumenHoy(); E.calendarioCambiado(); bien = true;
      msg.textContent = !n && !q ? "Your watch was already up to date ✓" : `Done ✓ ${n ? `${n} ${n === 1 ? "workout" : "workouts"} in your calendar${E.G.ok ? " on Garmin" : " on Intervals.icu"}` : ""}${n && q ? " and " : ""}${q ? `${q} ${q === 1 ? "removed" : "removed"}` : ""}. Sync your watch.`;
      if (n) Mide("semana_enviada", { plan: "carrera", n });
    } catch (e) { msg.textContent = (n ? `I sent ${n}. ` : "") + (typeof e === "string" ? e : "I couldn't send it. Check your connection and try again."); }
    if (bt) bt.disabled = false;
    return bien;
  }
  /* Borrar el plan: también quita del reloj lo que queda por hacer */
  async function borrar(b) {
    const h = hoy(), reloj = conectado() && PC.env && PC.env.hasta >= h; if (!confirm(reloj ? "Delete your plan? I'll also remove the remaining sessions from your watch." : "Delete your plan?")) return;
    b.disabled = true;
    if (reloj) try { for (const r of (await yaEnviadas(h, PC.env.hasta)).filter(r => !r.mia)) await quitar(r); E.calendarioCambiado(); }
      catch (e) { $("#pl-msg").textContent = "I couldn't remove it from your watch. Try again."; $("#pl-msg").scrollIntoView({ block: "center" }); b.disabled = false; return; }
    PC = null; plan = null; autos = []; F = { k: "", f: "", n: "", dias: null, largo: null, ahora: null, max: null, fuerza: 2, tocado: {} }; guardar(); $("#pl-volver").hidden = true; $("#pl-cab").hidden = false; pintarForm(); pintarPlan(); arriba();
  }
  /* Candado: qué da LAB PRO justo en lo que has tocado */
  function candado(donde, txt) {
    Mide("candado_pro_visto", { donde });
    return `<div class="pl-pro"><span class="pro-badge">LAB PRO</span><p>${txt}</p>${mesGratis() ? `<a class="button button-orange" href="mi-cuenta?modo=crear&volver=entrenos" data-medir="invitacion_cuenta_clic" data-donde="${donde}">Create my account: first month free →</a><p class="pl-nota">Already have an account? <a href="mi-cuenta?modo=entrar&volver=entrenos">Log in</a></p>` : `<a class="button button-orange" href="pro#precios" data-medir="candado_pro_clic" data-donde="${donde}">See LAB PRO →</a>`}</div>`;
  }

  /* Debajo de los botones, lo que falta por llevarse. Una sola vez. */
  function yElResto(donde, txt) {
    if (U.pro || quedan().length <= gratis().length) return;
    let c = $("#pl-sal-pro"); if (c && c.dataset.d === donde) return;
    if (!c) { c = document.createElement("div"); c.id = "pl-sal-pro"; $("#pl-msg").after(c); }
    c.dataset.d = donde; c.innerHTML = candado(donde, txt); if ($("#pl-tope")) $("#pl-tope").remove();   /* el recuadro ya dice lo mismo */
  }
  /* Calendario del móvil o PDF: 2 semanas gratis y, con LAB PRO, el plan entero */
  async function bajar(id) {
    MSG.textContent = "Preparing it…";
    if (U.ses && !U.pro) await Promise.race([cuentaVista, new Promise(r => setTimeout(r, 6000))]);   /* con sesión, primero se mira si eres PRO */
    const b = $("#" + id), msg = MSG, V = U.pro ? null : gratis(); if (!b) return;
    if (V && !V.length) { msg.textContent = ""; return yElResto("descargar_plan", "You've used your 2 free weeks. With LAB PRO you take the whole plan with you, and it rearranges itself if you miss a day."); }
    b.disabled = true; msg.textContent = "Preparing it…";
    try { await salida(); const datos = { conf: PC.conf, plan, semanas: plan.semanas.map(s => ({ ...s, va: !V || V.includes(s), etiqueta: etiqueta(s), nota: nota(s), ses: s.ses.map(completa) })), ritmo: ritmoCarrera(), TIPO, ritmos: PC.conf.k in RIT_PDF ? (r => r.E ? RIT_PDF[PC.conf.k].map(k => [E.DEP.Run.RIT[k], mmss(r[k])]) : [])(ritmos()) : [] };
      if (PlanSalida.APP) history.replaceState(null, "", enlace());   /* «Abrir en el navegador» se lleva el plan */
      msg.innerHTML = await (id === "pl-ics" ? PlanSalida.ics(datos) : PlanSalida.pdf(datos)); Mide(id === "pl-ics" ? "plan_al_calendario" : "plan_en_pdf", { carrera: PC.conf.k });
      if (!PlanSalida.APP) { if (empieza()) guardar(); yElResto("descargar_plan", "Here are 2 weeks. With LAB PRO you take the whole plan with you, and it rearranges itself if you miss a day."); } }
    catch (err) { console.error(err); msg.textContent = "I couldn't prepare it. Reload the page and try again."; }
    b.disabled = false;
  }

  /* ---------- Que se adapte (LAB PRO) ---------- */
  function adaptar() {
    const ev = (PC.conf.ev || []).map((e, i) => ({ e, i })).filter(({ e }) => (e.b || e.f) >= masDias(hoy(), -14));
    return `<section class="pl-ad"><h3>Has something changed? <span class="pro-badge">PRO</span></h3><p class="pl-nota">Tell me and I'll rearrange the weeks, without piling up what you missed.</p>
      <div class="ed-cs"><button type="button" data-plad="no" aria-pressed="${panel === "no"}">I can't one day</button><button type="button" data-plad="viaje" aria-pressed="${panel === "viaje"}">I'm travelling</button><button type="button" data-plad="malo" aria-pressed="${panel === "malo"}">I'm ill</button></div>
      <div id="pl-ad-caja">${panelHtml()}</div>
      ${ev.length ? `<ul class="pl-ev">${ev.map(({ e, i }) => `<li><span>${e.t === "no" ? `You can't on ${larga(e.f)}` : `${e.m === "malo" ? "Illness" : e.run ? "Trip, you can run" : "Trip"}: ${corta(e.a)} to ${corta(e.b)}`}</span><button type="button" class="ed-mini" data-plev="${i}">Remove</button></li>`).join("")}</ul>` : ""}</section>`;
  }
  const proximas = () => plan.semanas.flatMap(s => s.ses).filter(y => y.f >= hoy() && y.f <= masDias(hoy(), 13) && y.dep !== "fza" && y.que !== "carrera" && y.que !== "transicion");
  let elegida = "";
  function panelHtml() {
    if (!panel) return "";
    const h = hoy(), max = PC.conf.f;
    if (panel === "no") { const L = proximas(); return L.length ? `<div class="pl-pan"><label>Which session can't you do?<select id="pl-ad-s">${L.map(y => `<option value="${y.id}"${y.id === elegida ? " selected" : ""}>${E.DIAS[M.dsem(y.f)]} ${+y.f.slice(8)} · ${esc(completa(y).nombre)}</option>`).join("")}</select></label><button type="button" class="button button-orange" data-plok="no">Rearrange my week</button></div>` : `<p class="pl-nota">You have no sessions in the next two weeks.</p>`; }
    const malo = panel === "malo", b = masDias(h, malo ? 2 : 6);
    return `<div class="pl-pan"><div class="pl-dos"><label>From<input type="date" id="pl-ad-a" value="${h}" min="${masDias(h, -21)}" max="${max}"></label><label>${malo ? "To (guess high)" : "To"}<input type="date" id="pl-ad-b" value="${b}" min="${masDias(h, -21)}" max="${max}"></label></div>
      ${malo ? `<p class="pl-nota">With a fever or feeling generally unwell, rest completely. If it lasts more than a week, or you notice chest pain or shortness of breath, see a doctor before you return.</p><p class="pl-nota">By rearranging your plan you agree to it saving the days you've been ill, only to work out your return. You can remove them whenever you want. <a href="privacidad#plan">Privacy</a></p>` : plan.C.dep !== "Run" ? `<label class="pl-chk"><input type="checkbox" id="pl-ad-r"> I'll be able to run</label>` : ""}
      <button type="button" class="button button-orange" data-plok="${panel}">Rearrange my plan</button></div>`;
  }
  /* Qué cambia entre un plan y otro, en frases cortas */
  function cambios(antes, despues) {
    const h = hoy(), out = [];
    despues.semanas.forEach(s => { const v = antes.semanas[s.i]; if (!v || s.fin < h) return;
      v.ses.filter(y => y.f >= h && y.dep !== "fza" && y.que !== "transicion" && y.que !== "carrera").forEach(y => {
        const z = s.ses.find(w => w.rol === y.rol), n = completa(y).nombre;
        if (!z) out.push([s.i, `Out: ${n} (${sem(y.f)} ${+y.f.slice(8)})`]);
        else if (z.f !== y.f) out.push([s.i, `${n}: from ${sem(y.f)} ${+y.f.slice(8)} to ${sem(z.f)} ${+z.f.slice(8)}`]);
        else if (y.clave && !z.clave) out.push([s.i, `Easier: ${completa(z).nombre} instead of ${n} (${sem(z.f)} ${+z.f.slice(8)})`]);
      });
      const a = v.min - v.fuerza, b = s.min - s.fuerza; if (s.i > 0 && a - b > 25 && !out.some(o => o[0] === s.i)) out.push([s.i, `Week ${s.i + 1}: down from ${horas(a)} to ${horas(b)}`]); });
    return out.map(o => o[1]);
  }
  const lista = L => `<ul class="pl-dif">${L.slice(0, 6).map(t => `<li>${esc(t)}</li>`).join("")}${L.length > 6 ? `<li>And ${L.length - 6} more changes, below in your weeks</li>` : ""}</ul>`;
  function aplicar(tipo) {
    const h = hoy(); let ev = null;
    if (tipo === "no") { const y = plan.semanas.flatMap(s => s.ses).find(y => y.id === $("#pl-ad-s").value); if (!y) return; ev = { t: "no", f: y.f, d: y.dep, c: h }; }
    else {
      let a = $("#pl-ad-a").value, b = $("#pl-ad-b").value; if (!a || !b) return; if (b < a) [a, b] = [b, a];
      ev = { t: "fuera", a, b, c: a < h ? a : h, m: tipo, ...($("#pl-ad-r") && $("#pl-ad-r").checked ? { run: true } : {}) };
    }
    const antes = plan, prueba = M.crear({ ...PC.conf, ev: [...(PC.conf.ev || []), ev, ...(U.pro ? autos : [])] }, ritmos()), dif = cambios(antes, prueba), caja = $("#pl-ad-caja");
    if (!U.pro) {
      caja.innerHTML = `<div class="pl-pan"><p><b>This is how your plan would look</b></p><div class="pl-velo">${lista(dif.length ? dif : ["No changes"])}</div>${candado("adaptar", "With LAB PRO it rearranges itself, here and on your watch.")}${tipo === "malo" ? `<p class="pl-nota">Meanwhile: rest until you're well, come back with easy runs for as many days as you were ill, and don't make up for what you missed.</p>` : ""}</div>`;
      return;
    }
    PC.conf.ev = [...(PC.conf.ev || []), ev].slice(-40); panel = ""; guardar(); calcular(); pintarPlan();
    Mide("plan_adaptado", { motivo: tipo });
    $("#pl-ad-caja").innerHTML = `<div class="pl-pan ok"><p><b>${dif.length ? "Done, your plan has changed" : "Noted. Nothing needs to move"}</b></p>${dif.length ? lista(dif) : ""}${dif.length && PC.env && PC.env.hasta >= h && conectado() ? `<button type="button" class="button button-orange" id="pl-actualiza">Change it on my watch too ↗</button>` : ""}</div>`;
  }

  /* Se adapta solo: compara lo previsto con lo que ha llegado del reloj en las últimas 2 semanas */
  async function revisar() {
    if (!U.ses || !plan || !window.Analisis) return;
    let S; try { const an = await Analisis.cargar(21); S = (an && an.S) || []; } catch (e) { return; }
    if (window.Intervals && Intervals.clave()) { try { const D = { RUNNING: "run", CYCLING: "bike", LAP_SWIMMING: "swim" }; (await Intervals.actividades(masDias(hoy(), -21), hoy())).forEach(a => { const t = /RUN/.test(a.deporte) ? "run" : /CYCL|BIK/.test(a.deporte) ? "bike" : /SWIM/.test(a.deporte) ? "swim" : D[a.deporte]; if (t && !S.some(s => s.f === a.fecha && s.t === t)) S.push({ f: a.fecha, t, h: a.segundos / 3600 }); }); } catch (e) {} }
    const h = hoy(), T = { run: "Run", bike: "Ride", swim: "Swim" }, act = S.filter(s => T[s.t] && s.f >= masDias(h, -21)).map(s => ({ f: s.f, d: T[s.t], uso: false }));
    const base = M.crear(PC.conf, ritmos()); if (base.error) return;
    const prev = base.semanas.flatMap(s => s.ses.map(y => ({ y, s }))).filter(({ y }) => y.dep !== "fza" && y.que !== "transicion" && y.que !== "carrera" && y.f < h && y.f >= masDias(h, -14));
    hechos = new Set(); const pend = [];
    prev.forEach(o => { const a = act.find(a => !a.uso && a.f === o.y.f && a.d === o.y.dep); if (a) { a.uso = true; hechos.add(o.y.f + o.y.dep); } else pend.push(o); });
    /* Hecha otro día de la misma semana: también vale */
    const faltan = pend.filter(({ y, s }) => { const a = act.find(a => !a.uso && a.d === y.dep && a.f >= s.ini && a.f <= s.fin); if (a) { a.uso = true; hechos.add(y.f + y.dep); return false; } return true; });
    const si = new Set(PC.conf.si || []);
    autos = act.length ? faltan.filter(({ y }) => !si.has(y.f + y.dep)).map(({ y }) => ({ t: "no", f: y.f, d: y.dep, c: masDias(y.f, 1), auto: 1 })) : [];   /* sin ningún entreno reciente no se da por hecho que hayas fallado */
    const antes = plan; calcular(); const dif = U.pro ? cambios(antes, plan) : [], estaba = $("#pl-plan").hidden; if (estaba) return;
    const m = $("#pl-msg"), t = m ? m.innerHTML : "", resto = $("#pl-sal-pro"); pintarPlan(); if (t || resto) { const n = $("#pl-msg"); if (n) { n.innerHTML = t; if (resto) { n.after(resto); if ($("#pl-tope")) $("#pl-tope").remove(); } } }   /* no se pierde el mensaje de lo que acabas de pulsar */
    const ult = autos.filter(a => a.f >= masDias(h, -7)); if (!ult.length) return;
    const n = base.semanas.flatMap(s => s.ses).find(y => y.f === ult[ult.length - 1].f && y.dep === ult[ult.length - 1].d), nom = n ? completa(n).nombre : "";
    const aviso = document.createElement("div"); aviso.className = "pl-av n1";
    aviso.innerHTML = `<b>${ult.length === 1 ? `I can't see your ${sem(ult[0].f)} session` : `I can't see ${ult.length} sessions from the last 7 days`}</b><p>${esc(nom)}${ult.length > 1 ? " and others" : ""}. ${U.pro ? (dif.length ? "I've rearranged what's left so it doesn't pile up:" : "Nothing needs to move: carry on with today's session.") : `With <a href="pro">LAB PRO</a> the plan rearranges itself.`}</p>${dif.length ? lista(dif) : ""}<div class="ac"><button type="button" class="ed-mini" id="pl-si">I did do it</button>${dif.length && PC.env && PC.env.hasta >= h && conectado() ? `<button type="button" class="ed-mini" id="pl-actualiza">Change it on my watch ↗</button>` : ""}</div>`;
    $("#pl-plan .pl-tit").after(aviso);
  }

  const RIT_PDF = Object.fromEntries(Object.entries(CARR).filter(([, c]) => c.dep !== "Ride").map(([k]) => [k, ["E", "M", "T", "I", "R"]]));
  /* Tu plan dentro de un enlace, para abrirlo en otro navegador sin cuenta */
  const enlace = () => { const { ev, si, ...c } = PC.conf; return "?mi=" + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify({ ...c, r: ref("Run"), s: ref("Swim") }))))) + "#planes"; };
  function delEnlace(t) {
    try { const { r, s, ...c } = JSON.parse(decodeURIComponent(escape(atob(t))));
      if (!CARR[c.k] || !/^\d{4}-\d{2}-\d{2}$/.test(c.f) || !/^\d{4}-\d{2}-\d{2}$/.test(c.ini) || !Array.isArray(c.dias)) return null;
      if (r && !ref("Run")) store.set("endurace-editor-ref-Run", String(r).slice(0, 8)); if (s && !ref("Swim")) store.set("endurace-editor-ref-Swim", String(s).slice(0, 8));
      return { v: 1, mod: Date.now(), env: null, conf: { k: c.k, f: c.f, n: String(c.n || "").slice(0, 60), dias: c.dias.map(Number), largo: +c.largo, ahora: +c.ahora || 0, max: +c.max || 300, fuerza: +c.fuerza || 0, ini: c.ini, ...(/^\d{4}-/.test(c.desde || "") ? { desde: c.desde } : {}), ev: [] } };
    } catch (e) { return null; }
  }

  /* ---------- Clics del plan ---------- */
  const salida = () => window.PlanSalida ? Promise.resolve() : new Promise((ok, mal) => { const s = document.createElement("script"); s.src = $("#pl").dataset.salida; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
  $("#pl-plan").addEventListener("click", async e => {
    const t = e.target, b = t.closest("button"); if (!b) return;
    const d = b.dataset;
    if (b.id === "pl-editar") {
      const nivel = plan.semanas[Math.max(0, actual())]; F = { ...PC.conf, dias: PC.conf.dias.slice(), tocado: { dias: 1, ahora: 1, max: 1 } };
      if (nivel && nivel.i > 1) F.ahora = r30(nivel.min - nivel.fuerza) || F.ahora;   /* al rehacerlo se parte de lo que ya haces */
      $("#pl-plan").hidden = true; $("#pl-form").hidden = false; $("#pl-cab").hidden = false; $("#pl-volver").hidden = false; pintarForm(); arriba();
    }
    else if (b.id === "pl-todas") { todas = true; $("#pl-sems").classList.add("todas"); b.remove(); }
    else if (d.plb !== undefined) { const bt = $("#pl-todas"), det0 = $(`details[data-pls="${d.plb}"]`); if (bt && !det0.classList.contains("cer")) { todas = true; $("#pl-sems").classList.add("todas"); bt.remove(); }
      const det = $(`details[data-pls="${d.plb}"]`); document.querySelectorAll("details.pl-sem[open]").forEach(x => { if (x !== det) x.open = false; }); det.open = true; setTimeout(() => det.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }
    else if (d.plenv) {
      if (d.plenv === "libre") { const L = gratis(); if (!L.length || await enviar(L, b)) yElResto("enviar_plan", L.length ? "The other weeks reach your watch with LAB PRO, and the plan rearranges itself if you miss a day." : "You've used your 2 free weeks. With LAB PRO you send the rest and the plan rearranges itself if you miss a day."); }
      else await enviar(quedan().slice(0, +d.plenv), b);
    }
    else if (d.plsem !== undefined) { const s = plan.semanas[+d.plsem]; if (puede(s)) { $("#pl-msg").scrollIntoView({ behavior: "smooth", block: "center" }); await enviar([s], b); } else { b.outerHTML = candado("enviar_semana", "With LAB PRO you send every week to your watch."); } }
    else if (b.id === "pl-actualiza") { await enviar(plan.semanas.filter(s => s.fin >= hoy() && s.ini <= PC.env.hasta), b); $("#pl-msg").scrollIntoView({ behavior: "smooth", block: "center" }); }
    else if (b.id === "pl-conecta") { $("#pl-msg").innerHTML = "You only connect it once. Taking you to “My watch”…"; setTimeout(() => E.verPestana("reloj", true), 900); }
    else if (b.id === "pl-ics" || b.id === "pl-pdf") await bajar(b.id);
    else if (d.plad) { panel = panel === d.plad ? "" : d.plad; elegida = ""; $("#pl-ad-caja").innerHTML = panelHtml(); document.querySelectorAll("[data-plad]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.plad === panel))); }
    else if (d.plok) aplicar(d.plok);
    else if (d.plno) { panel = "no"; elegida = d.plno; $("#pl-ad-caja").innerHTML = panelHtml(); document.querySelectorAll("[data-plad]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.plad === "no"))); $(".pl-ad").scrollIntoView({ behavior: "smooth", block: "center" }); }
    else if (d.plev !== undefined) { PC.conf.ev.splice(+d.plev, 1); guardar(); calcular(); pintarPlan(); $(".pl-ad").scrollIntoView({ block: "center" }); }
    else if (b.id === "pl-borrar") await borrar(b);
    else if (b.id === "pl-si") { const h = hoy(); PC.conf.si = [...(PC.conf.si || []), ...autos.filter(a => a.f >= masDias(h, -7)).map(a => a.f + a.d)].slice(-30); guardar(); await revisar(); }
    else if (d.pled) { const y = plan.semanas.flatMap(s => s.ses).find(y => y.id === d.pled); if (y) E.abrirEnEditor(completa(y)); }
  });

  /* ---------- Arranque ---------- */
  document.addEventListener("endurace-reloj", () => { if (plan && !$("#pl-plan").hidden && !$("#pl-msg")?.textContent) pintarPlan(); });
  const QS = new URLSearchParams(location.search), q = QS.get("carrera");
  if (QS.get("mi")) { const p = delEnlace(QS.get("mi")); if (p && (!PC || confirm("Replace your plan with the one in the link?"))) { PC = p; store.set(LS, PC); } history.replaceState(null, "", location.pathname + "#planes"); }
  /* Desde la página de una carrera (carreras/…) se llega con la distancia, el día y el nombre: ?carrera=maraton&dia=2027-02-21&nombre=Maratón+de+Sevilla */
  const dia0 = QS.get("dia") || "", ficha = q && CARR[q] && /^\d{4}-\d{2}-\d{2}$/.test(dia0) && dia0 >= hoy() ? { d: dia0, n: (QS.get("nombre") || "").slice(0, 60) } : null;
  const cambiar = () => { $("#pl-plan").hidden = true; $("#pl-form").hidden = $("#pl-cab").hidden = $("#pl-volver").hidden = false; };   /* el formulario, con el plan que ya tienes a un toque */
  if (ficha) F = { ...F, f: ficha.d, n: ficha.n };
  if (q && CARR[q] && (!PC || (ficha && ficha.d !== PC.conf.f))) eligeCarrera(q); else pintarForm();
  if (PC) { calcular(); pintarPlan(); if (!plan) { PC = null; pintarPlan(); } else if (ficha && ficha.d !== PC.conf.f) cambiar(); }
  const cuentaVista = (async () => {
    if (!window.Cuenta || !Cuenta.activo) return;
    const u = await Cuenta.usuario().catch(() => null); if (!u) { U.ses = false; if (plan && !$("#pl-plan").hidden) pintarPlan(); return; }
    U = { ses: true, pro: Cuenta.esPro(u) };
    const d = await Cuenta.datosAhora(), h = hoy();
    if (d.planGratis && d.planGratis.hasta) { GR = d.planGratis; store.set(LSG, GR); }
    if (d.plan && d.plan.conf && CARR[d.plan.conf.k] && (!PC || d.plan.mod > PC.mod)) { PC = d.plan; store.set(LS, PC); abierta = -1; }
    else if (PC && !d.plan && d.planFuera > PC.mod) { PC = null; try { localStorage.removeItem(LS); localStorage.removeItem("endurace-plan-hoy"); } catch (e) {} calcular(); pintarPlan(); }   /* lo quitaste en otro aparato */
    else if (PC && !d.plan) guardar();
    mias = (Array.isArray(d.carreras) ? d.carreras : []).filter(c => c && c.d >= h).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6); pintarMias();
    if (ficha && (!PC || ficha.d !== PC.conf.f)) { calcular(); if (plan) cambiar(); if (!F.k) eligeCarrera(q); return; }   /* su formulario ya se ve: no se toca lo que estés rellenando */
    const pedida = q === "mia" && (mias.find(x => x.d === QS.get("dia")) || mias.find(x => x.p === "A") || mias[0]);
    if (pedida && (!PC || pedida.d !== PC.conf.f)) {
      const k = deCuenta(pedida); F = { ...F, k: "", f: pedida.d, n: pedida.n || "" };
      if (PC) { calcular(); cambiar(); }
      if (k) eligeCarrera(k); else pintarForm(); return;
    }
    if (PC) { calcular(); pintarPlan(); revisar(); }
    if (await Cuenta.juntarFuerza() && PC) pintarPlan();   /* la fuerza que hiciste con otro aparato */
  })().catch(e => console.warn("cuenta", e));
})();
