/* ENDURACE LAB · «Hoy»: tu entreno de hoy, lo último que hiciste, tu semana, tu carrera y tu forma.
   Solo con sesión iniciada (sin sesión, la página manda a Mi cuenta). Usa cuenta.js, garmin.js, analisis.js y compartir.js.
   Si hay un plan hasta la carrera (plan.js), sus sesiones salen aquí aunque no se hayan enviado al reloj. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const masDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const lunes = f => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const larga = f => new Date(f + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const hm = m => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
  const HOY = iso(new Date()), GA = () => window.Garmin, AN = () => window.Analisis;
  const DEPN = { RUNNING: "Running", CYCLING: "Bike", LAP_SWIMMING: "Swimming" };
  const FAMG = t => /SWIM/i.test(t) ? "LAP_SWIMMING" : /RUN/i.test(t) ? "RUNNING" : /CYCL|BIK|RIDE/i.test(t) ? "CYCLING" : t;

  /* Barras de intensidad de un entreno guardado (aproximadas, solo para el dibujo) */
  const INT_R = { E: .28, S: .28, A: .45, M: .55, T: .75, C: .75, I: .9, F: .88, R: 1, V: 1 };
  function barras(ed) {
    if (!ed || !Array.isArray(ed.pasos) || !ed.pasos.length) return "";
    const L = []; ed.pasos.forEach(b => b.k === "rep" ? Array.from({ length: b.n }, () => L.push(...b.pasos)) : L.push(b));
    const B = L.map(p => {
      const s = p.dt === "time" ? p.dv : p.dt === "dist" ? (ed.dep === "Swim" ? p.dv / 100 * 120 : ed.dep === "Run" ? p.dv / 1000 * 300 : p.dv / 8) : 120;
      const x = ed.v === 2 ? (p.t === "desc" ? .15 : Math.min(1, ((p.lo + (p.hi || p.lo)) / 2) / 120))
        : p.tt === "rit" ? (INT_R[p.ta] || .4) : p.tt === "zw" ? Math.min(1, +p.ta / 6) : p.tt === "ftp" ? Math.min(1, ((+p.ta + (+p.tb || +p.ta)) / 2) / 125) : Math.min(1, (+p.ta || 2) / 5);
      return { s, x: Math.max(.15, x) };
    });
    return B.map(b => { const c = Math.max(0, Math.min(1, (b.x - .25) / .75)); return `<i style="flex:${b.s};height:${Math.round(18 + b.x * 82)}%;background:rgb(${Math.round(91 + 164 * c)},${Math.round(124 - 33 * c)},${Math.round(153 - 122 * c)})"></i>`; }).join("");
  }
  /* Una actividad del análisis (Garmin o subida) en el formato que entiende Compartir */
  const aCompartir = s => ({ summary_id: s.id || "s:" + s.f + ":" + s.n, fecha: s.f, deporte: s.id ? s.tipo : ({ run: "RUNNING", bike: "CYCLING", swim: "LAP_SWIMMING" }[s.t] || s.tipo || "OTHER"),
    nombre: s.n, segundos: Math.round(s.h * 3600), metros: Math.round((s.km || 0) * 1000), fc_media: s.hr || null, fc_max: s.hrMax || null, potencia: s.pw || null, desnivel: s.sube || null, activity_id: s.aid || null, nado: s.nado || null });
  const llano = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const dato = v => esc(v).replace(/ (\/100 m|\/km|km\/h|ppm|bpm|kcal)$/, "<small> $1</small>");

  /* ---------- Tarjetas ---------- */
  function estado(P, pro) {
    const el = $("hoy-chip"); if (!el) return;
    if (!pro) { el.innerHTML = `<a href="pro">Your daily status, with LAB PRO →</a>`; el.className = "chip chip-pro"; el.hidden = false; return; }
    const u = P[P.length - 1]; if (!u) return;
    const t = u.tsb, [c, txt] = t < -30 ? ["rojo", "Very high fatigue · today, easy or rest"] : t < -10 ? ["ambar", "Building · look after sleep and food"] : t <= 5 ? ["verde", "Balanced · good day for your key session"] : t <= 25 ? ["azul", "Fresh · ideal for racing or a test"] : ["gris", "Very rested · time to build again"];
    el.className = "chip chip-" + c; el.innerHTML = `<i></i>${txt}`; el.hidden = false;
  }
  /* Tu plan hasta la carrera. Lo prepara Entrenos en este aparato; si está solo en tu cuenta, se invita a abrirlo */
  const TIPO = { Run: "Running", Ride: "Bike", Swim: "Swimming", fza: "Strength", Tri: "Triathlon" };
  function miPlan(d) {
    let r = null; try { r = JSON.parse(localStorage.getItem("endurace-plan-hoy")); } catch (e) {}
    const c = d.plan && d.plan.conf ? d.plan : null; if (r && (!Array.isArray(r.L) || r.f < HOY)) r = null;
    if (c && c.conf.f >= HOY && (!r || c.mod > (r.m || 0))) return { n: c.conf.n || "your race", f: c.conf.f, L: [], abrir: true };
    return r;
  }
  const ejercicios = y => `<a href="fuerza#${y.r === "fb" ? "b" : "a"}">${esc(y.n)}</a>`;
  function planCard(box, pl) {
    const T = pl.L.filter(y => y.f === HOY), sig = pl.L.find(y => y.f > HOY), cab = t => `<p class="k">YOUR PLAN · ${esc(t)}</p>`;
    const cuando = sig ? (sig.f === masDias(HOY, 1) ? "Tomorrow" : larga(sig.f)) : "";
    if (pl.abrir) box.innerHTML = cab(pl.n) + `<p class="ent-n">You have a plan running</p><p class="ent-d">Open it on this device and you'll see each day's session here.</p><div class="row"><a class="b1" href="entrenos#planes">Open my plan</a></div>`;
    else if (!T.length) box.innerHTML = cab(pl.n) + `<p class="ent-n">Today is a rest day</p><p class="ent-d">${sig ? `${cuando[0].toUpperCase() + cuando.slice(1)}: ${esc(sig.n)}.` : "Rest is training too."}</p><div class="row"><a class="b1" href="entrenos#planes">See my plan</a></div>`;
    else {
      const y = T.find(z => z.dep !== "fza") || T[0], otras = T.filter(z => z !== y), car = y.r === "carrera";
      box.innerHTML = cab(`WEEK ${y.i} OF ${pl.N}`) + `<p class="ent-n">${esc(y.n)}</p>${car ? `<p class="ent-d">Today's the day. Start slower than your body wants to.</p>` : y.d ? `<p class="ent-d">${esc(y.d)}</p>` : ""}
        <div class="meta">${car ? "" : `<span>${TIPO[y.dep] || ""} <b>${hm(y.min)}</b></span><span>${esc(y.fase)}</span>`}</div>${otras.length ? `<p class="ent-d">Also: ${otras.map(z => z.dep === "fza" ? ejercicios(z) : esc(z.n)).join(" and ")}</p>` : ""}
        <div class="row"><a class="b1" href="${y.dep === "fza" ? `fuerza#${y.r === "fb" ? "b" : "a"}` : "entrenos#planes"}">${y.dep === "fza" ? "See the exercises" : "See my plan"}</a>${y.dep === "Ride" && !car ? `<a class="b2" href="rodillo">Do it on the trainer</a>` : ""}</div>`;
    }
  }
  /* Los que lee agenda.js de TrainingPeaks o de Garmin: se ven aquí, pero se cambian allí */
  const nomDep = d => DEPN[FAMG(d)] || (window.Agenda ? Agenda.deporte(d) : "Workout");
  const deDonde = e => !e.origen ? "" : `<span>${e.origen === "garmin" ? "From your Garmin calendar" : "From TrainingPeaks"}</span>`;
  function hoyCard(cal, pl) {
    const box = $("hoy-ent"), x = cal.entrenos.filter(e => e.fecha === HOY), libre = (cal.descansos || []).find(e => e.fecha === HOY);
    if (!x.length && pl) return planCard(box, pl);
    if (!x.length && libre) {
      box.innerHTML = `<p class="k">TODAY'S WORKOUT</p><p class="ent-n">Rest day today</p>${libre.notas ? `<p class="ent-d ent-nt">${esc(libre.notas)}</p>` : ""}
        <div class="meta">${deDonde(libre)}</div><div class="row"><a class="b1" href="entrenos#cal">See my calendar</a></div>`;
      return;
    }
    if (!x.length) {
      box.innerHTML = `<p class="k">TODAY'S WORKOUT</p><p class="ent-n">Nothing planned for today</p><p class="ent-d">Make your plan up to race day or add a single workout at your paces.</p>
        <div class="row"><a class="b1" href="entrenos#planes">Make my plan</a><a class="b2" href="entrenos#crear">Create a workout</a></div>`;
      if (window.Agenda) Agenda.estado().then(a => { const r = box.querySelector(".row"); if (a.lista && !a.hay && r) r.insertAdjacentHTML("beforeend", `<a class="b2" href="entrenos#agenda">Get them from my coach</a>`); });
      return;
    }
    /* Si hay varios, primero el que falta por hacer */
    const e = x.find(y => !y.actividad) || x[0], hecho = !!e.actividad, otros = x.filter(y => y !== e), fuera = !!e.origen, fz = pl && pl.L.find(y => y.f === HOY && y.dep === "fza");
    box.innerHTML = `<p class="k">TODAY'S WORKOUT · ${esc(nomDep(e.deporte).toUpperCase())}${x.length > 1 ? ` · ${x.indexOf(e) + 1} OF ${x.length}` : ""}</p>
      <p class="ent-n">${esc(e.nombre)}</p>${e.desglose && !fuera ? `<p class="ent-d">${esc(e.desglose)}</p>` : ""}${fuera && e.notas ? `<p class="ent-d ent-nt">${esc(e.notas)}</p>` : ""}
      <div class="meta">${e.minutos ? `<span><b>${hm(e.minutos)}</b>${fuera ? "" : " approx."}</span>` : ""}${fuera && e.desglose ? `<span><b>${esc(e.desglose)}</b></span>` : ""}${e.schedule_id ? `<span>On your watch <b>✓</b></span>` : ""}${e.autor ? `<span>From your coach</span>` : ""}${deDonde(e)}${hecho ? `<span class="ok">✓ Done</span>` : ""}</div>
      ${barras(e.editor) ? `<div class="bars" aria-hidden="true">${barras(e.editor)}</div>` : ""}${fz ? `<p class="ent-d">Also: ${ejercicios(fz)}</p>` : ""}${otros.length ? `<p class="ent-d">Also today: ${otros.map(y => `${esc(y.nombre)}${y.actividad ? " ✓" : y.minutos ? ` (${hm(y.minutos)})` : ""}`).join(" · ")}</p>` : ""}
      <div class="row"><a class="b1" href="entrenos?dia=${HOY}#cal">See the workout</a>${fuera ? "" : `<a class="b2" href="entrenos?dia=${HOY}#cal">Move to another day</a>`}${!hecho && FAMG(e.deporte) === "CYCLING" && e.editor ? `<a class="b2" href="rodillo?e=c:${e.id}">Do it on the trainer</a>` : ""}${hecho || fuera ? "" : `<button type="button" class="b2" id="hoy-no" data-id="${e.id}">I can't today</button>`}</div><p class="msg" id="hoy-msg" aria-live="polite"></p>`;
  }
  function ultimoCard(S) {
    const box = $("hoy-ult"), s = S.filter(x => x.f <= HOY).slice(-1)[0];
    if (!s) { box.innerHTML = `<p class="k">YOUR LATEST WORKOUT</p><h2>No workouts yet</h2><p class="ent-d">Connect your Garmin and they'll arrive on their own, or upload a file with your history.</p><div class="row"><a class="b1" href="entrenos#reloj">Connect my Garmin</a><a class="b2" href="laboratorio#informe">Upload a file</a></div>`; return; }
    const a = aCompartir(s); pintaUltimo(box, a, s, S);
    if (window.Nado) Nado.completar(a).then(si => { if (si) pintaUltimo(box, a, s, S); });   /* natación: el tiempo sin descansos sale del detalle de la sesión */
  }
  function pintaUltimo(box, a, s, S) {
    const d = window.Compartir ? Compartir.datos(a) : null, cuando = s.f === HOY ? "TODAY" : s.f === masDias(HOY, -1) ? "YESTERDAY" : larga(s.f).toUpperCase();
    box.innerHTML = `<p class="k">YOUR LATEST WORKOUT · ${esc(cuando)}</p><h2>${esc(d ? d.nombre : "")}${s.n && !(d && llano(s.n) === llano(d.nombre)) ? " · " + esc(s.n) : ""}</h2>
      ${d ? `<div class="big">${esc(d.hero.v)}<small>${esc(d.hero.u)}</small></div><dl class="st">${d.st.slice(0, 3).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${dato(v)}</dd></div>`).join("")}</dl>` : ""}
      <div class="row"><button type="button" class="b1" id="hoy-share">Share ↗</button><a class="b2" href="entrenos?dia=${s.f}#cal">See the day</a></div>`;
    const b = $("hoy-share"); if (b && window.Compartir) b.addEventListener("click", () => Compartir.abrir({ ...a, plan: null, semana: semanaRes(S, s.f) }));
  }
  const semanaRes = (S, f) => { const i = lunes(f), fin = masDias(i, 6), L = S.filter(s => s.f >= i && s.f <= fin); return { n: L.length, h: hm(L.reduce((t, s) => t + s.h * 60, 0)) }; };
  function semanaCard(S, cal, pl) {
    const i = lunes(HOY), dias = Array.from({ length: 7 }, (_, k) => masDias(i, k));
    const plan = cal.entrenos.filter(e => e.fecha >= i && e.fecha <= dias[6]);
    if (pl) pl.L.filter(y => y.f >= HOY && y.f <= dias[6] && y.dep !== "fza" && !plan.some(e => e.fecha === y.f)).forEach(y => plan.push({ fecha: y.f, nombre: y.n, minutos: y.min }));   /* lo del plan que aún no está en el reloj */
    const hechos = S.filter(s => s.f >= i && s.f <= dias[6]);
    $("hoy-wk").innerHTML = dias.map((f, k) => {
      const p = plan.filter(e => e.fecha === f), h = hechos.filter(s => s.f === f);
      const cls = h.length ? "ok2" : p.length ? (f < HOY ? "no" : "pe") : "";
      const txt = h.length ? (h[0].n || (window.Compartir ? Compartir.datos(aCompartir(h[0])).nombre : "Done")) : p.length ? p[0].nombre : (cal.descansos || []).some(e => e.fecha === f) ? "Rest" : f < HOY ? "—" : "Free";
      return `<a href="entrenos?dia=${f}#cal" class="${cls}${f === HOY ? " hoyd" : ""}">${new Date(f + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short" }).replace(".", "").toUpperCase()}<b>${+f.slice(8)}</b><small>${esc(txt)}</small><i></i></a>`;
    }).join("");
    const mh = hechos.reduce((t, s) => t + s.h * 60, 0), mp = plan.reduce((t, e) => t + (e.minutos || 0), 0), tss = Math.round(hechos.reduce((t, s) => t + (s.tss || 0), 0));
    $("hoy-tot").innerHTML = (plan.length ? `<span><b>${plan.filter(e => e.actividad).length} of ${plan.length}</b> done</span>` : `<span><b>${hechos.length}</b> ${hechos.length === 1 ? "workout" : "workouts"}</span>`)
      + `<span><b>${hm(mh)}</b>${mp ? ` of ${hm(mp)} planned` : " trained"}</span>` + (tss ? `<span><b>${tss}</b> TSS</span>` : "");
  }
  /* Tu carrera A más cercana y en qué fase estás (las mismas fases que la cuenta atrás) */
  const FASES = { corta: [1, 4, 6], media: [2, 5, 7], maraton: [3, 6, 8], h70: [2, 6, 8], im: [3, 8, 10], otra: [2, 5, 7] };
  const NFASE = ["Base", "Build", "Specific", "Taper"];
  const QUE = ["Easy volume and consistency: build your aerobic engine and strength.", "Time to build load gradually and add threshold work.", "Train at race pace and test your nutrition and kit.", "Cut the volume, keep some short intensity and sleep a lot."];
  function carreraCard(L, pl) {
    const box = $("hoy-car"), fut = (L || []).filter(c => c && c.d && c.d >= HOY).sort((a, b) => a.d.localeCompare(b.d)), c = fut.find(x => x.p === "A") || fut[0];
    if (!c) { box.innerHTML = `<p class="k">YOUR RACE</p><p class="car-n">What's your goal?</p><p class="car-d">Add your race and you'll see how long is left and what to train each week.</p><a class="b2" href="mi-cuenta#calendario">Add my race</a>`; return; }
    const dias = Math.round((new Date(c.d + "T12:00:00") - new Date(HOY + "T12:00:00")) / 864e5), sem = dias / 7, [t, e, b] = FASES[c.k] || FASES.otra;
    const f = sem <= t ? 3 : sem <= t + e ? 2 : sem <= t + e + b ? 1 : 0;
    const falta = dias === 0 ? "it's today!" : dias < 14 ? `${dias} days to go` : `${Math.floor(sem)} weeks to go`;
    box.innerHTML = `<p class="k">YOUR RACE ${esc(c.p || "")}</p><p class="car-n">${esc(c.n || "Your race")}</p><p class="car-d">${new Date(c.d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" })} · <b>${falta}</b></p>
      <div class="fases">${NFASE.map((_, i) => `<span class="${i < f ? "h" : i === f ? "a" : ""}"></span>`).join("")}</div>
      <div class="fl">${NFASE.map((n, i) => `<span${i === f ? ' class="on"' : ""}>${n}</span>`).join("")}</div><p class="car-d" style="margin:12px 0 0">${QUE[f]}</p>${pl && pl.f === c.d ? "" : `<a class="b2" style="margin-top:14px" href="entrenos?carrera=mia&dia=${c.d}#planes">Make my plan up to that day</a>`}`;
  }
  function formaCard(P) {
    const box = $("hoy-for"), L = P.slice(-42);
    if (L.length < 7) { box.innerHTML = `<p class="k">YOUR FITNESS</p><p class="ent-d">After a week of workouts you'll see your fitness and fatigue here.</p><a class="b2" href="progreso">See my progress →</a>`; return; }
    const W = 600, H = 120, vs = L.flatMap(x => [x.ctl, x.atl]), mx = Math.max(...vs) * 1.05 || 1, mn = Math.max(0, Math.min(...vs) * .85), X = i => i / (L.length - 1) * W, Y = v => H - (v - mn) / ((mx - mn) || 1) * (H - 8) - 4;
    const linea = k => L.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(x[k]).toFixed(1)}`).join(" "), u = L[L.length - 1];
    box.innerHTML = `<p class="k">YOUR FITNESS · LAST 6 WEEKS</p><div class="leg"><span><i style="background:#ff5b1f"></i>Fitness ${Math.round(u.ctl)}</span><span><i style="background:#9a968f"></i>Fatigue ${Math.round(u.atl)}</span><span>Freshness <b>${u.tsb > 0 ? "+" : ""}${Math.round(u.tsb)}</b></span></div>
      <svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Fitness and fatigue over the last 6 weeks"><path d="${linea("atl")}" fill="none" stroke="#9a968f" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="${linea("ctl")}" fill="none" stroke="#ff5b1f" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>
      <div class="row" style="margin-top:10px"><a class="b2" href="progreso">See my progress →</a></div>`;
  }

  /* «Hoy no puedo»: pasa el entreno al siguiente día libre (en la web y en el reloj) */
  async function noPuedo(id, cal) {
    const ocupado = new Set(cal.entrenos.filter(e => e.fecha > HOY).map(e => e.fecha));
    let f = masDias(HOY, 1); for (let i = 0; i < 7 && ocupado.has(f); i++) f = masDias(f, 1);
    if (!confirm(`Move today's workout to ${larga(f)}? It also changes on your watch.`)) return;
    const m = $("hoy-msg"); m.textContent = "Moving it…";
    try { await GA().mover(id, f); m.textContent = `Moved to ${larga(f)} ✓ Sync your watch.`; setTimeout(arrancar, 900); } catch (e) { m.textContent = String(e); }
  }

  let revisado = false;
  async function arrancar() {
    if (!window.Cuenta || !Cuenta.activo) { $("hoy-cargando").textContent = "The account service isn't available right now."; return; }
    const u = await Cuenta.usuario().catch(() => null);
    if (!u) { location.replace("mi-cuenta?volver=hoy"); return; }
    let d = (u.user_metadata && u.user_metadata.perfil) || {};
    $("hoy-fecha").textContent = larga(HOY).toUpperCase();
    $("hoy-nombre").textContent = (d.nombre || (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || "").split(" ")[0] || "again";
    const [an, cal, perfil, noches] = await Promise.all([
      AN() ? AN().cargar(120).catch(() => null) : null,
      GA() ? GA().calendario(lunes(HOY), masDias(HOY, 14)).catch(() => ({ entrenos: [], actividades: [] })) : { entrenos: [], actividades: [] },
      Cuenta.perfil().catch(() => null),
      GA() && GA().noches ? GA().noches(masDias(HOY, -29)) : [],
      Cuenta.datosAhora().then(x => { d = x; }).catch(() => {}),   /* por si lo has cambiado en otro aparato */
    ]);
    const S = (an && an.S) || [], P = S.length && AN() ? AN().pmc(S) : [];
    $("hoy-cargando").hidden = true; $("hoy-grid").hidden = false;
    estado(P, Cuenta.esPro && Cuenta.esPro(u));
    const pl = miPlan(d); hoyCard(cal, pl);
    if (window.Descanso) {
      const mios = cal.entrenos.filter(e => e.fecha === HOY), e = mios.find(x => !x.actividad) || null, delPlan = !mios.length && pl && pl.L.some(y => y.f === HOY && y.r !== "carrera");
      Descanso.pinta($("hoy-des"), { hoy: HOY, e, hay: !!e || !!delPlan, hecho: mios.length ? !e : S.some(s => s.f === HOY), filas: noches });
    } ultimoCard(S); semanaCard(S, cal, pl); formaCard(P);
    const L = Array.isArray(d.carreras) ? d.carreras : perfil && perfil.carrera && perfil.carrera.d ? [{ ...perfil.carrera, p: "A" }] : [];
    carreraCard(L, pl);
    const no = $("hoy-no"); if (no) no.addEventListener("click", () => noPuedo(no.dataset.id, cal));
    if (window.Agenda) Agenda.traer().catch(e => console.warn("agenda", e));   /* si llegan cambios de tu entrenador, avisa y se repinta */
    /* Un ajuste que no cuadra con lo que entrenas: solo el más importante, y no se toca mientras lo estás leyendo */
    if (window.Revision && an && !revisado) { revisado = true; Revision.pinta($("hoy-rev"), an, { max: 1, min: 2, alCambiar: () => arrancar() }).catch(e => console.warn("revision", e)); }
  }
  addEventListener("agenda", () => arrancar());
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", arrancar) : arrancar();
})();
