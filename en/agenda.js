/* ENDURACE LAB · Los entrenos que te pone tu entrenador en TrainingPeaks (o los de tu calendario de Garmin), en tu calendario y en «Hoy».
   Pegas el enlace de tu calendario en Entrenos → Mi reloj. Lo lee la función «agenda» de Supabase (el navegador no puede: esas
   webs no lo dejan) y aquí se entiende el archivo (.ics). El enlace se queda en el servidor: no vuelve nunca a la web.
   Mientras la tabla «agendas» no exista, aquí no se ve nada. Necesita cuenta-config.js y cuenta.js. */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const masDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const SITIO = { trainingpeaks: "TrainingPeaks", garmin: "Garmin" };
  const DEP = { RUNNING: "Running", CYCLING: "Bike", LAP_SWIMMING: "Swimming", STRENGTH_TRAINING: "Strength", MULTI_SPORT: "Bike and run", WALKING: "Walking", HIKING: "Hiking", ROWING: "Rowing", CROSS_COUNTRY_SKIING: "Esquí de fondo", YOGA: "Yoga", RACE: "Race", REST: "Rest", OTHER: "Workout" };
  const deporte = c => DEP[c] || DEP.OTHER, sitio = o => SITIO[o] || "";

  /* ---------- El archivo del calendario (.ics) ---------- */
  const TIPOS = [
    ["REST", /^(day ?off|rest( day)?|descanso( total)?|d[ií]a (libre|de descanso)|repos|riposo|ruhetag)$/],
    ["LAP_SWIMMING", /^(swim|nataci|nada|natation|schwimm|nuoto|nata[cç])/],
    ["MULTI_SPORT", /^(brick|multi|transici|duatl|triatl)/],
    ["CYCLING", /^(mtn|mtb|btt|bik|bici|cycl|ride|cicli|v[eé]lo|rad)/],
    ["RUNNING", /^(run|trail|carrera|correr|course|lauf|corsa|corrida)/],
    ["STRENGTH_TRAINING", /^(strength|fuerza|gym|gimnasio|muscu|force|kraft|forza|for[cç]a)/],
    ["WALKING", /^(walk|camina|andar|marche)/], ["HIKING", /^(hik|sender|randonn)/], ["ROWING", /^(row|remo|aviron)/],
    ["CROSS_COUNTRY_SKIING", /^(xc|x-c|cross.?country|esqu[ií]|ski)/], ["YOGA", /^(yoga|pilates)/],
    ["RACE", /^((a|b|c|goal) )?(race|event|competici)/],
    ["OTHER", /^(cross ?-?train|x-?train|custom|other|otro|personali|entrenamiento cruzado|note|nota)/],
  ];
  const tipoDe = t => { t = String(t || "").trim().toLowerCase(); const x = TIPOS.find(([, r]) => r.test(t)); return x ? x[0] : ""; };
  const SOLO = /^(swim|bike|run|brick|cross ?-?train|race|day off|mtn bike|strength|custom|xc-?ski|rowing|walk|other)$/i;   /* sin título: solo el tipo */
  /* Sin tipo escrito (Garmin), se busca una pista en el nombre y, si no, en el texto */
  const PISTAS = [
    ["LAP_SWIMMING", /\b(swim\w*|nataci\w*|nadar|nado|piscina|crol|crawl)/], ["CYCLING", /\b(bike|bici\w*|ride|cicl\w*|cycl\w*|rodillo|ftp|vatios|watts)\b/],
    ["RUNNING", /\b(run\w*|carrera|correr|rodaje|trote|fartlek|cuestas|series|tempo|tirada|jog\w*)\b/], ["STRENGTH_TRAINING", /\b(fuerza|strength|gym|gimnasio|core|pesas)\b/],
  ];
  const pista = t => { t = String(t || "").toLowerCase(); const x = PISTAS.find(([, r]) => r.test(t)); return x ? x[0] : ""; };
  const suelto = v => { let t = String(v || "").replace(/\\([nN,;\\])/g, (_, c) => c === "n" || c === "N" ? "\n" : c);
    if (/<\/?(p|br|div|b|i|ul|li|span|strong|em|a)\b/i.test(t)) t = t.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, "\n").replace(/<[^>]{1,200}>/g, "");
    return t.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").trim(); };
  /* «0:50» (horas y minutos), «1:05:30», «1 h 5 min», «45 min» → minutos */
  function aMin(v) {
    v = String(v || "").trim().toLowerCase(); let m;
    if ((m = v.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\b/))) return Math.round(+m[1] * 60 + +m[2] + (+m[3] || 0) / 60) || null;
    if ((m = v.match(/^(\d{1,2})\s*h(?:\w*\s*(\d{1,2}))?/))) return +m[1] * 60 + (+m[2] || 0) || null;
    if ((m = v.match(/^(\d{1,3})\s*(?:min|m\b|')/))) return +m[1] || null;
    return null;
  }
  const num = v => { const m = String(v || "").match(/[\d.,]+/); return m ? parseFloat(m[0].replace(/,(?=\d{3}\b)/g, "").replace(",", ".")) || 0 : 0; };
  function distancia(v) { const n = num(v), u = (String(v).match(/[\d.,]+\s*([a-z]+)/i) || [])[1]; return n > 0 && u ? `${n.toLocaleString("en-GB", { maximumFractionDigits: 1 })} ${u.toLowerCase()}` : ""; }
  /* Día de un evento: solo fecha, hora local o, si acaba en Z, la hora de aquí (las 0:00 en punto son «todo el día») */
  function dia(c) {
    const m = String((c || {}).v || "").trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return "";
    const f = `${m[1]}-${m[2]}-${m[3]}`; if (isNaN(Date.parse(f))) return "";
    return m[7] && +m[4] + +m[5] + (+m[6] || 0) ? iso(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]))) : f;
  }
  function eventos(txt) {
    const ev = []; let e = null, nivel = 0, ult = "";
    for (const l of String(txt || "").replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n")) {
      const m = l.match(/^([A-Z][A-Z0-9-]*)((?:;(?:"[^"]*"|[^":])*)?):(.*)$/);
      if (!m) { if (e && nivel === 1 && ult) e[ult].v += "\n" + l; continue; }   /* texto partido sin avisar */
      const k = m[1], v = m[3];
      if (k === "BEGIN") { if (e) nivel++; else if (v.trim() === "VEVENT") { e = {}; nivel = 1; } ult = ""; }
      else if (k === "END") { if (e && --nivel === 0) { ev.push(e); e = null; } ult = ""; }
      else if (e && nivel === 1) { e[k] = { p: m[2], v }; ult = k; }
    }
    return ev;
  }
  /* Un evento → un entreno. En TrainingPeaks el nombre es «Run: Series» y el texto trae el tipo, lo que escribe tu entrenador y lo previsto */
  function entreno(e, fecha, hoy) {
    let nombre = suelto((e.SUMMARY || {}).v).replace(/\s+/g, " "), tp = "", min = null, dist = "", tss = null, hecho = null, plan = false, real = false; const notas = [];
    for (const l of suelto((e.DESCRIPTION || {}).v).split("\n")) {
      const m = l.trim().match(/^([^:]{2,30}?)\s*:\s*(.*)$/), k = m ? m[1].toLowerCase() : "", v = m ? m[2] : "";
      if (/^(workout type|tipo de (entreno|entrenamiento))$/.test(k)) tp = v;
      else if (/^(planned (time|duration)|(tiempo|duraci[oó]n) (planificad|previst)[oa])$/.test(k)) { min = aMin(v); plan = plan || !!min; }
      else if (/^(planned distance|distancia (planificada|prevista))$/.test(k)) { dist = distancia(v); plan = plan || !!dist; }
      else if (/^(planned tss|tss (planificado|previsto))$/.test(k)) { tss = Math.round(num(v)) || null; plan = plan || !!tss; }
      else if (/^planned /.test(k)) continue;
      else if (/^(actual (time|duration)|(tiempo|duraci[oó]n) real)$/.test(k)) { real = true; hecho = aMin(v); }
      else if (/^(actual |distancia real)/.test(k)) real = true;
      else if (real && /^(speed|pace|velocidad|ritmo|average|avg|max|normalized|elevation|calories|energy|work|tss|if)\b/.test(k) && /^[\d.,:\s]*\S{0,12}(\s?\S{0,8})?$/.test(v)) continue;   /* resumen de lo hecho */
      else notas.push(l.trim());
    }
    const nota = notas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (hecho && !plan && !nota && fecha <= hoy) return null;   /* una actividad suelta, no un entreno que te hayan puesto */
    const m = nombre.match(/^([^:]{2,24}):\s*(.*)$/), pre = m ? tipoDe(m[1]) : "";
    let dep = tipoDe(tp) || pre || tipoDe((e.CATEGORIES || {}).v);
    if (m && (pre || (tp && m[1].trim().toLowerCase() === tp.trim().toLowerCase()))) nombre = m[2].trim();
    if (!dep) dep = SOLO.test(nombre) || tipoDe(nombre) === "REST" ? tipoDe(nombre) : pista(nombre) || pista(nota) || "OTHER";
    if (dep === "REST" && (min || dist)) dep = "OTHER";
    if (!nombre || SOLO.test(nombre) || nombre.toLowerCase() === tp.trim().toLowerCase()) nombre = deporte(dep);
    return { fecha, deporte: dep, nombre: nombre.slice(0, 120), minutos: min, desglose: dist, notas: nota.slice(0, 2000), tss, hecho };
  }
  function leerICS(txt, hoy = iso(new Date())) {
    const ev = eventos(txt), dias = [], entrenos = [];
    for (const e of ev) {
      const f = dia(e.DTSTART); if (!f) continue; dias.push(f);
      if (f < masDias(hoy, -7) || f > masDias(hoy, 70) || /CANCEL/i.test((e.STATUS || {}).v || "")) continue;
      const x = entreno(e, f, hoy); if (x) entrenos.push(x);
    }
    entrenos.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ini = dias.filter(f => f <= hoy).sort()[0];   /* desde qué día llega; el primero puede venir a medias */
    return { eventos: dias.length, entrenos: entrenos.slice(0, 200), desde: ini ? (d => d < masDias(hoy, -7) ? masDias(hoy, -7) : d)(masDias(ini, 1)) : null };
  }

  /* ---------- Hablar con la función ---------- */
  const MSG = {
    raro: "That link doesn’t make sense. Copy it again, all of it.",
    sitio: "I can only read links from TrainingPeaks or Garmin Connect.",
    pagina: "That link opens a page, not your calendar. See below where to find the right one.",
    malo: "«SITIO» doesn’t recognise that link. Copy it again, all of it.",
    cerrado: "«SITIO» won’t let me read that calendar right now. Try again in a while.",
    caido: "«SITIO» isn’t answering right now. Try again in a while.",
    grande: "That calendar is too big to read.",
    prisa: "Too many tries in a row. Wait a minute.",
    sesion: "Log in to your account again to continue.",
    sin: "There’s no saved link any more. Paste it again.",
    guardar: "Could not save. Please try again.",
  };
  const mensaje = (c, o) => (MSG[c] || "I couldn’t reach the server. Check your connection and try again.").replace("«SITIO»", sitio(o) || "TrainingPeaks");
  async function llamar(body) {
    const { data, error } = await (await Cuenta.sb()).functions.invoke((window.ENDURACE_CUENTA || {}).agenda || "agenda", { body });
    if (!error) return data;
    let c = ""; try { c = (await error.context.json()).error; } catch (e) {}
    throw c || "red";
  }
  /* ¿Está en marcha y tienes un enlace puesto? { lista, hay, origen, leido, entrenos, error } */
  let E = null;
  function estado(fresco) {
    if (!E || fresco) E = (async () => {
      try {
        const u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario() : null; if (!u) { E = null; return { lista: false, sinCuenta: !!(window.Cuenta && Cuenta.activo) }; }   /* sin sesión no se recuerda: puede entrar luego */
        const { data, error } = await (await Cuenta.sb()).from("agendas").select("origen,leido,entrenos,error").eq("user_id", u.id).maybeSingle();
        return error ? { lista: false } : { lista: true, hay: !!data, ...(data || {}) };
      } catch (e) { return { lista: false }; }
    })();
    return E;
  }
  const avisar = () => dispatchEvent(new CustomEvent("agenda"));   /* el calendario y «Hoy» se vuelven a pintar */
  async function guardar(r) {
    const d = leerICS(r.texto), vacio = !d.eventos && r.origen === "garmin";   /* a Garmin le falla a veces y lo manda vacío: entonces no se borra nada */
    const x = await llamar({ accion: "guardar", hoy: iso(new Date()), vacio, entrenos: d.entrenos, desde: d.desde });
    await estado(true); if (x.cambios) avisar();
    return { ...x, vacio };
  }
  /* Lee el calendario si hace más de 3 horas que no se mira (una vez por visita, o cuando lo pides) */
  let curso = null, visto = false;
  function traer(forzar) {
    if (curso) return curso;
    if (visto && !forzar) return Promise.resolve({ cambios: 0 });
    visto = true;
    curso = (async () => {
      const e = await estado(); if (!e.hay || (!forzar && e.leido && Date.now() - Date.parse(e.leido) < 3 * 3600e3)) return { cambios: 0 };
      const r = await llamar({ accion: "leer", forzar: !!forzar });
      return r.reciente ? { cambios: 0, reciente: true } : guardar(r);
    })();
    const fin = () => { curso = null; pies(); if (!document.getElementById("ag-url")) tarjeta(); }; curso.then(fin, async () => { await estado(true); fin(); }); pies();
    return curso;
  }
  const poner = async url => guardar(await llamar({ accion: "poner", url }));
  async function quitar() { await llamar({ accion: "quitar" }); await estado(true); avisar(); }

  /* Al desconectar Garmin se vacía el calendario: un enlace de Garmin se quita también y uno de TrainingPeaks se vuelve a leer */
  async function sinGarmin() {
    try { const e = await estado(true); if (e.hay && e.origen === "garmin") { await quitar(); tarjeta(); } else if (e.hay) await traer(true); } catch (e) { console.warn("agenda", e); }
  }

  function hace(t) {
    const m = Math.round((Date.now() - Date.parse(t)) / 60000); if (!(m >= 1)) return "just now";
    const h = Math.round(m / 60), d = Math.round(h / 24);
    return m < 60 ? `${m} min ago` : h < 24 ? `${h} h ago` : d === 1 ? "1 day ago" : `${d} days ago`;
  }
  const porDelante = n => n === 1 ? "1 workout ahead" : `${n} workouts ahead`;
  /* El enlace guardado que no va: ¿hay que cambiarlo o basta con esperar? */
  const roto = e => e.error === "malo" || e.error === "pagina";
  const problema = e => e.error === "vacio" ? "Garmin is sending your calendar empty. Check you copied the whole link. If you did, I’ll try again automatically."
    : roto(e) ? "«SITIO» no longer recognises your link. Paste a new one.".replace("«SITIO»", sitio(e.origen)) : mensaje(e.error, e.origen);

  /* ---------- Línea debajo del calendario ---------- */
  async function pies() {
    const el = document.getElementById("ed-cal-ag"); if (!el) return;
    const e = await estado(); el.hidden = !e.lista; if (!e.lista) return;
    el.innerHTML = curso ? "Checking your coach’s workouts…"
      : !e.hay ? `Does someone coach you on TrainingPeaks? <button type="button" class="ag-ir" data-ag="ir">Bring their workouts here →</button>`
      : e.error && roto(e) ? `${esc(problema(e))} <button type="button" class="ag-ir" data-ag="ir">Change it →</button>`
      : `${e.error ? esc(problema(e)) : `Workouts from ${esc(sitio(e.origen))}, read ${e.leido ? hace(e.leido) : "just now"}.`} <button type="button" class="ag-ir" data-ag="ya">Update</button>`;
  }

  /* ---------- Tarjeta de Entrenos → Mi reloj ---------- */
  const COMO = `<details class="ag-como"><summary>Where to find the link</summary>
        <h3>TrainingPeaks</h3><p>You need a Premium account. Sometimes your coach pays for it.</p>
        <ol><li>Open trainingpeaks.com on a computer.</li><li>Click your name and go to <b>Settings → Account → Calendar</b>.</li><li>Copy the link that starts with “webcal”. If clicking it opens another app, right-click it and choose “Copy link”.</li></ol>
        <h3>Garmin Connect</h3><p>It’s free and works if your workouts reach your watch. Garmin sometimes sends it empty: if you can, use the TrainingPeaks one.</p>
        <ol><li>Open connect.garmin.com on a computer and go to the <b>Calendar</b>.</li><li>Click the three dots and choose <b>Publish Calendar</b>.</li><li>Copy the link.</li></ol>
      </details>`;
  async function tarjeta(msg, cambiar) {
    const box = document.getElementById("ed-agenda"); if (!box) return;
    const e = await estado(); box.hidden = !e.lista && !e.sinCuenta; if (box.hidden) return;
    if (e.sinCuenta) {   /* aún no ha entrado en su cuenta */
      box.innerHTML = `<h2>YOUR COACH’S WORKOUTS</h2>
      <p style="margin:0 0 12px">Does someone coach you on TrainingPeaks? With your free account you’ll see their workouts here, with their notes. Also in “Today”.</p>
      <div class="ag-b"><a class="button button-orange" href="mi-cuenta?modo=crear&volver=agenda" data-medir="invitacion_cuenta_clic" data-donde="agenda">Create my free account</a></div>
      <p class="ed-help">Already have one? <a href="mi-cuenta?modo=entrar&volver=agenda">Log in</a></p>
      ${COMO}`;
      return;
    }
    const form = !e.hay || cambiar;
    box.innerHTML = `<h2>YOUR COACH’S WORKOUTS</h2>` + (form ? `
      <p style="margin:0 0 12px">Does someone coach you on TrainingPeaks? Paste the link to your calendar and you’ll see their workouts here, with their notes. Also in “Today”.</p>
      <label class="ed-k">Link to your calendar<input id="ag-url" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="webcal://…"></label>
      <div class="ag-b"><button type="button" class="button button-orange" data-ag="poner">Get my workouts</button>${e.hay ? `<button type="button" class="ed-mini" data-ag="volver">Cancel</button>` : ""}</div>` : `
      ${e.error ? `<p class="ag-aviso">${esc(problema(e))}</p>` : `<p style="margin:0">Connected to <b>${esc(sitio(e.origen))}</b>.${e.leido ? ` ${porDelante(e.entrenos)}. Updated ${hace(e.leido)}.` : ""}</p>`}
      <div class="ag-b"><button type="button" class="ed-mini" data-ag="ya">Update now</button><button type="button" class="ed-mini" data-ir="cal">See the calendar</button><button type="button" class="ed-mini" data-ag="cambiar">Change the link</button><button type="button" class="ed-mini ed-del" data-ag="quitar">Remove</button></div>`) + `
      <p class="ed-msg" id="ag-msg" aria-live="polite">${msg || ""}</p>` + (form ? `
      ${COMO}
      <p class="ed-help">We store the link, your workouts and your coach’s notes in your account. Nobody sees the link and you can remove it at any time. <a href="privacidad#agenda">Privacy</a></p>` : "");
  }
  function ir() { if (window.EditorLab) EditorLab.verPestana("reloj"); history.replaceState(null, "", location.pathname + location.search + "#reloj"); const c = document.getElementById("ed-agenda"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); }
  const di = t => { const m = document.getElementById("ag-msg"); if (m) m.textContent = t; };
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-ag]"); if (!b) return;
    const q = b.dataset.ag;
    if (q === "ir") { ir(); return; }
    if (q === "cambiar" || q === "volver") { await tarjeta("", q === "cambiar"); return; }
    if (q === "quitar") {
      if (!confirm("Remove the link? Your coach’s workouts that you haven’t done are deleted from the calendar. The ones you’ve done stay.")) return;
      b.disabled = true; di("Removing it…");
      try { await quitar(); await tarjeta("Removed ✓"); } catch (c) { b.disabled = false; di(mensaje(c)); }
      return;
    }
    if (q === "ya") {
      b.disabled = true; di("Checking your workouts…"); const e = await estado();
      try { const r = await traer(true); await tarjeta(r.reciente ? "I’ve just checked. It’s up to date." : r.vacio ? "" : r.cambios ? "Updated ✓" : "No changes. It’s up to date."); }
      catch (c) { await tarjeta(esc(mensaje(c, e.origen))); }
      return;
    }
    if (q === "poner") {
      const i = document.getElementById("ag-url"), url = (i.value || "").trim(), o = /garmin/i.test(url) ? "garmin" : "trainingpeaks";
      if (!url) { i.focus(); di("Paste the link to your calendar here."); return; }
      b.disabled = true; di("Reading your calendar…");
      try {
        const r = await poner(url);
        await tarjeta(r.vacio ? "" : r.entrenos ? `Done ✓ They’re in your calendar: ${porDelante(r.entrenos)}.` : "The link works, but there are no workouts ahead. I’ll check it again automatically.");
      } catch (c) { b.disabled = false; di(mensaje(c, o)); }
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "ag-url") { e.preventDefault(); const b = document.querySelector('[data-ag="poner"]'); if (b && !b.disabled) b.click(); } });

  window.Agenda = { estado, traer, sinGarmin, leerICS, deporte, pies };
  const montar = async () => { const a = location.hash === "#agenda"; pies(); await tarjeta(); if (a && document.getElementById("ed-agenda")) ir(); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", montar) : montar();
})();
