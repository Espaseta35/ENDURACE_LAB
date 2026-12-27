/* ENDURACE LAB · Entrenadores.
   Fase 1: el entrenador VE el calendario, las actividades y el informe de sus atletas.
   Fase 2: si el atleta le da permiso, le PONE entrenos (creador.js) en su calendario y en su reloj.
   - Mi cuenta → Ajustes → «Tu entrenador»: el atleta crea un enlace de invitación y ve / quita a sus entrenadores.
   - /entrenador: aceptar una invitación y panel con tus atletas.
   Necesita cuenta-config.js, cuenta.js y garmin.js cargados antes. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = "endurace-invitacion", BETA = "endurace-entrenador-beta";
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const lunes = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const masDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const fechaLarga = f => new Date(f + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const beta = (() => { try { if (/[?&]entrenador=1/.test(location.search)) localStorage.setItem(BETA, "1"); if (/[?&]entrenador=0/.test(location.search)) localStorage.removeItem(BETA); return localStorage.getItem(BETA) === "1"; } catch (e) { return false; } })();
  const nombreDe = u => { const m = (u && u.user_metadata) || {}; return (m.perfil && m.perfil.nombre) || m.full_name || m.name || ""; };
  const errorTexto = e => {
    const m = String((e && (e.message || e)) || "");
    return /invitacion_no_valida/.test(m) ? "This invitation is no longer valid (it expired or was already used). Ask your athlete to send you another one."
      : /invitacion_propia/.test(m) ? "You created this invitation: send it to your coach."
      : /demasiados_entrenadores/.test(m) ? "You can have a maximum of 5 coaches. Remove one before inviting another."
      : /sin_sesion|JWT/i.test(m) ? "Your session has expired. Log in to your account again."
      : "It couldn't be done. Check your connection and try again.";
  };
  async function rpc(fn, args) { const { data, error } = await (await Cuenta.sb()).rpc(fn, args); if (error) throw error; return data; }

  /* ===================== Atleta: Mi cuenta → Ajustes ===================== */
  async function montarAtleta() {
    const box = $("de"); if (!box || !window.Cuenta || !Cuenta.activo) return;
    const u = await Cuenta.usuario(); if (!u) return;
    /* Fuera del modo prueba solo sale si ya tienes entrenador: así siempre puedes quitarle el acceso */
    if (!beta) { const { data } = await (await Cuenta.sb()).from("entrenador_atletas").select("id").eq("atleta", u.id).limit(1); if (!data || !data.length) return; }
    box.hidden = false;
    const msg = $("de-msg");
    if (!$("de-nombre").value) $("de-nombre").value = nombreDe(u);
    async function pinta() {
      const { data, error } = await (await Cuenta.sb()).from("entrenador_atletas").select("*").eq("atleta", u.id).order("creado");
      if (error) { msg.textContent = "I couldn't read your coaches."; return; }
      const act = data.filter(r => r.estado === "activo"), pen = data.find(r => r.estado === "pendiente" && new Date(r.caduca) > new Date());
      $("de-lista").innerHTML = act.map(r => `<li><span><b>${esc(r.entrenador_nombre || "Your coach")}</b><small>Sees your calendar, activities and report since ${new Date(r.aceptado).toLocaleDateString("en-GB")}</small>${"planifica" in r ? `<label class="de-plan"><input type="checkbox" data-planifica="${r.id}"${r.planifica ? " checked" : ""}> Can add workouts to my calendar and my watch</label>` : ""}</span><button type="button" class="text-link" data-quitar="${r.id}">Remove access</button></li>`).join("")
        + (pen ? `<li class="pen"><span><b>Pending invitation</b><small>Expires on ${new Date(pen.caduca).toLocaleDateString("en-GB")}. When your coach accepts it, it will appear here.</small></span><button type="button" class="text-link" data-quitar="${pen.id}">Cancel</button></li>` : "");
      $("de-lista").hidden = !act.length && !pen;
      if (pen) enlace(pen.codigo); else $("de-link").hidden = true;
    }
    function enlace(c) {
      const url = location.origin + "/entrenador?c=" + c;
      $("de-url").value = url; $("de-link").hidden = false;
    }
    $("de-crear").addEventListener("click", async () => {
      if (!$("de-ok").checked) { msg.textContent = "Tick the box to share your data with your coach."; return; }
      msg.textContent = "Creating the link…";
      try { const c = await rpc("invitar_entrenador", { nombre: $("de-nombre").value }); msg.textContent = "Link created ✓ Send it to your coach."; await pinta(); enlace(c); }
      catch (e) { console.error(e); msg.textContent = errorTexto(e); }
    });
    $("de-copiar").addEventListener("click", async () => {
      const url = $("de-url").value;
      try { if (navigator.share) await navigator.share({ title: "ENDURACE LAB", text: "Be my coach on ENDURACE LAB:", url }); else { await navigator.clipboard.writeText(url); msg.textContent = "Link copied ✓"; } }
      catch (e) { $("de-url").select(); }
    });
    $("de-lista").addEventListener("change", async e => {
      const c = e.target.closest("[data-planifica]"); if (!c) return;
      c.disabled = true;
      try { await rpc("permitir_planificar", { rel: +c.dataset.planifica, si: c.checked }); msg.textContent = c.checked ? "Done ✓ Your coach can now add workouts for you." : "Done ✓ Your coach can no longer add workouts for you (the ones already added stay)."; }
      catch (err) { console.error(err); c.checked = !c.checked; msg.textContent = errorTexto(err); }
      c.disabled = false;
    });
    $("de-lista").addEventListener("click", async e => {
      const b = e.target.closest("[data-quitar]"); if (!b) return;
      if (!confirm("Remove access? Your coach will stop seeing your data immediately.")) return;
      const { error } = await (await Cuenta.sb()).from("entrenador_atletas").delete().eq("id", b.dataset.quitar).eq("atleta", u.id);
      msg.textContent = error ? "Couldn't remove it. Try again." : "Done ✓";
      pinta();
    });
    pinta();
  }

  /* ===================== Entrenador: /entrenador ===================== */
  const P = { u: null, atletas: [], sel: null, mes: null, dia: iso(new Date()), datos: null, umb: {} };
  async function montarPanel() {
    if (!$("en-panel")) return;
    const q = new URLSearchParams(location.search); let codigo = q.get("c");
    if (codigo && /^[0-9a-f]{32}$/.test(codigo)) { try { localStorage.setItem(LS, codigo); } catch (e) {} history.replaceState(null, "", location.pathname); }
    else { codigo = null; try { codigo = localStorage.getItem(LS); } catch (e) {} }
    if (!window.Cuenta || !Cuenta.activo) { $("en-estado").textContent = "The account service isn't available right now."; return; }
    P.u = await Cuenta.usuario();
    if (codigo) await invitacion(codigo);
    if (!P.u) { $("en-entra").hidden = false; return; }
    await cargarAtletas();
  }
  async function invitacion(codigo) {
    const box = $("en-inv"); box.hidden = false;
    if (!P.u) { $("en-inv-t").textContent = "You've been invited to be their coach"; $("en-inv-p").innerHTML = "To accept, log in or create your free account. You'll come back here afterwards."; $("en-inv-entra").hidden = false; return; }
    let r = null; try { r = ((await rpc("ver_invitacion", { c: codigo })) || [])[0]; } catch (e) { console.error(e); }
    const fuera = t => { $("en-inv-t").textContent = "Invalid invitation"; $("en-inv-p").textContent = t; try { localStorage.removeItem(LS); } catch (e) {} };
    if (!r) return fuera("This link doesn't exist. Ask your athlete to send you a new one.");
    if (r.propia) return fuera("You created this invitation: send it to your coach.");
    if (!r.valida) return fuera("This invitation has expired or has already been used. Ask your athlete to send you another one.");
    $("en-inv-t").textContent = `${r.atleta_nombre || "An athlete"} wants you to be their coach`;
    $("en-inv-p").textContent = "You'll be able to see their calendar day by day, the activities they do with their watch and their fitness and fatigue report. If your athlete gives you permission, you'll also be able to add workouts for them. Your athlete can remove your access whenever they want.";
    $("en-inv-form").hidden = false; $("en-inv-nombre").value = nombreDe(P.u);
    $("en-inv-ok").onclick = async () => {
      const m = $("en-inv-msg"); m.textContent = "Accepting…";
      try { const a = await rpc("aceptar_invitacion", { c: codigo, nombre: $("en-inv-nombre").value }); try { localStorage.removeItem(LS); } catch (e) {} box.hidden = true; await cargarAtletas(a); }
      catch (e) { console.error(e); m.textContent = errorTexto(e); }
    };
    $("en-inv-no").onclick = () => { try { localStorage.removeItem(LS); } catch (e) {} box.hidden = true; };
  }
  async function cargarAtletas(abrir) {
    $("en-panel").hidden = false;
    const { data, error } = await (await Cuenta.sb()).from("entrenador_atletas").select("*").eq("entrenador", P.u.id).eq("estado", "activo").order("atleta_nombre");
    if (error) { $("en-estado").textContent = "I couldn't load your athletes."; return; }
    P.atletas = data;
    $("en-vacio").hidden = !!data.length;
    $("en-hint").hidden = data.length < 2;
    const ini = iso(lunes()), fin = masDias(ini, 6), hoy = iso(new Date());
    $("en-lista").innerHTML = data.map(a => `<li><button type="button" data-atleta="${a.atleta}"><b>${esc(a.atleta_nombre || "Athlete")}</b><small id="en-res-${a.atleta}">Loading their week…</small><small class="${a.planifica ? "si" : "no"}">${a.planifica ? "You can add workouts" : "View only: they don't let you add workouts yet"}</small></button></li>`).join("");
    for (const a of data) {
      GA().calendario(masDias(ini, -21), fin, a.atleta).then(d => {
        const sem = d.entrenos.filter(x => x.fecha >= ini && x.fecha <= fin), hechos = sem.filter(x => x.actividad).length;
        const pasados = sem.filter(x => x.fecha < hoy && !x.actividad).length, ult = d.actividades[d.actividades.length - 1];
        const el = $("en-res-" + a.atleta); if (!el) return;
        el.innerHTML = (sem.length ? `This week: <b>${hechos} of ${sem.length}</b> done${pasados ? ` · <span class="no">${pasados} not done</span>` : ""}` : "No workouts this week")
          + (ult ? ` · Last activity: ${new Date(ult.fecha + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}` : "");
      }).catch(() => { const el = $("en-res-" + a.atleta); if (el) el.textContent = "I couldn't read their week."; });
    }
    if (abrir || data.length === 1) verAtleta(abrir || data[0].atleta);
  }
  const GA = () => window.Garmin;

  /* ---------- Umbrales de cada atleta (su perfil + tus ajustes) ---------- */
  const LSU = "endurace-umbrales-";
  async function umbrales(id) {
    if (P.umb[id]) return P.umb[id];
    let u = {};
    try { u = (await rpc("umbrales_atleta", { a: id })) || {}; } catch (e) { try { u = JSON.parse(localStorage.getItem(LSU + id)) || {}; } catch (_) { u = {}; } }
    return (P.umb[id] = u);
  }
  async function pintarUmbrales() {
    const a = P.sel; if (!a) return;
    const u = await umbrales(a.atleta); if (P.sel !== a) return;
    const f = $("en-umb");
    f.ftp.value = u.ftp || ""; f.umbral.value = u.umbral || ""; f.nado.value = u.nado || ""; f.fcmax.value = u.fcmax || "";
    f.lthr.value = u.lthr || ""; f.lthr.placeholder = u.fcmax ? `≈ ${Math.round(u.fcmax * .9)}` : "Ej.: 168";
  }
  async function guardarUmbrales(e) {
    e.preventDefault();
    const a = P.sel, f = $("en-umb"), m = $("en-umb-msg"); if (!a) return;
    const n = v => { const x = parseFloat(String(v).replace(",", ".")); return isFinite(x) && x > 0 ? x : null; };
    const t = v => /^\d{1,2}[:.']\d{2}$/.test(String(v).trim()) ? String(v).trim().replace(/[.']/, ":") : null;
    const u = { ftp: n(f.ftp.value), umbral: t(f.umbral.value), nado: t(f.nado.value), fcmax: n(f.fcmax.value), lthr: n(f.lthr.value) };
    Object.keys(u).forEach(k => u[k] == null && delete u[k]);
    m.textContent = "Saving…";
    try { await rpc("guardar_umbrales", { a: a.atleta, u }); m.textContent = "Saved ✓ They're used in the workouts you assign."; }
    catch (err) { try { localStorage.setItem(LSU + a.atleta, JSON.stringify(u)); } catch (_) {} m.textContent = "Saved in this browser ✓"; }
    delete P.umb[a.atleta]; P.umb[a.atleta] = { ...(await umbrales(a.atleta)), ...u };
  }

  function verAtleta(id) {
    const a = P.atletas.find(x => x.atleta === id); if (!a) return;
    P.sel = a; P.mes = new Date(); P.mes.setDate(1); P.dia = iso(new Date()); P.datos = null;
    document.querySelectorAll("#en-lista [data-atleta]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.atleta === id)));
    $("en-ficha").hidden = false;
    $("en-nombre").textContent = a.atleta_nombre || "Athlete";
    $("en-informe").href = "laboratorio?atleta=" + encodeURIComponent(id) + "#informe";
    $("en-permiso").hidden = !!a.planifica || !("planifica" in a);
    $("en-umb-msg").textContent = "";
    pintarUmbrales();
    pintarCal();
  }
  function rejilla() { const ini = lunes(P.mes); return Array.from({ length: 42 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return iso(d); }); }
  const famG = t => /SWIM/.test(t) ? "LAP_SWIMMING" : /RUN/.test(t) ? "RUNNING" : /CYCL|BIK|RIDE/.test(t) ? "CYCLING" : t;
  const DEPG = { RUNNING: "Running", CYCLING: "Bike", LAP_SWIMMING: "Swimming" };
  const hm = m => m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")}` : `${Math.round(m)} min`;
  const datosAct = a => { const p = [], m = Math.round((a.segundos || 0) / 60);
    if (m) p.push(hm(m));
    if (a.metros) p.push(famG(a.deporte) === "LAP_SWIMMING" ? `${Math.round(a.metros)} m` : `${(a.metros / 1000).toLocaleString("en-GB", { maximumFractionDigits: 1 })} km`);
    if (a.fc_media) p.push(`${a.fc_media} bpm`); if (a.potencia) p.push(`${a.potencia} W`); return p.join(" · "); };
  /* Cumplimiento: minutos hechos frente a minutos previstos */
  const cumple = (x, a) => { if (!x || !a || !x.minutos || !a.segundos) return null; const r = a.segundos / 60 / x.minutos; return { r, c: r >= .8 && r <= 1.2 ? "c-ok" : r >= .5 && r <= 1.5 ? "c-med" : "c-mal" }; };
  const mio = x => x && P.u && x.autor === P.u.id;
  function delDia(f) {
    if (!P.datos) return [];
    const hoy = iso(new Date()), porId = new Map(P.datos.actividades.map(a => [a.summary_id, a])), usadas = new Set(P.datos.entrenos.map(x => x.actividad).filter(Boolean));
    return [
      ...P.datos.entrenos.filter(x => x.fecha === f).map(x => { const a = x.actividad && porId.get(x.actividad), k = cumple(x, a), ok = a || /^ext:/.test(x.actividad || ""); return { x, a, k, c: ok ? "ok" : f < hoy ? "no" : "pen", e: ok ? (k ? `✓ ${Math.round(k.r * 100)} %` : "✓ Done") : f < hoy ? "Not done" : f === hoy ? "Today" : "Planned", n: x.nombre }; }),
      ...P.datos.actividades.filter(a => a.fecha === f && !usadas.has(a.summary_id)).map(a => ({ a, c: "lib", e: "Done", n: a.nombre || DEPG[famG(a.deporte)] || "Activity" })),
    ];
  }
  async function pintarCal() {
    const dias = rejilla(), sel = P.sel;
    $("en-mes").textContent = P.mes.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    dibujar(dias);
    try { P.datos = await GA().calendario(dias[0], dias[41], sel.atleta); $("en-cal-msg").textContent = ""; } catch (e) { P.datos = { entrenos: [], actividades: [] }; $("en-cal-msg").textContent = String(e); }
    if (P.sel !== sel) return;
    dibujar(dias);
  }
  function dibujar(dias) {
    const hoy = iso(new Date()), mes = P.mes.getMonth(), puede = P.sel && P.sel.planifica;
    $("en-cal").innerHTML = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<span class="dn">${d}</span>`).join("") + dias.map(f => {
      const d = new Date(f + "T12:00:00"), it = delDia(f);
      return `<div role="button" tabindex="0" data-dia="${f}" class="dia ${d.getMonth() !== mes ? "fuera" : ""}${f === hoy ? " hoy" : ""}" aria-pressed="${f === P.dia}" aria-label="${fechaLarga(f)}${it.length ? ", " + it.length + " workout" + (it.length > 1 ? "s" : "") : ""}"><span class="num">${d.getDate()}</span>${it.map(r => `<span class="ev ${r.c}${r.k ? " " + r.k.c : ""}"${r.x && mio(r.x) && puede && !r.a ? ` draggable="true" data-mover="${r.x.id}"` : ""} title="${esc(r.n)}">${esc(r.n)}</span>`).join("")}</div>`;
    }).join("");
    semanas(dias);
    pintarDia();
  }
  /* Resumen por semanas: previsto, hecho y carga */
  function semanas(dias) {
    const box = $("en-sem"); if (!box) return;
    if (!P.datos) { box.innerHTML = ""; return; }
    const hoy = iso(new Date()), filas = [];
    for (let w = 0; w < 6; w++) {
      const d = dias.slice(w * 7, w * 7 + 7), ini = d[0], fin = d[6];
      const pl = P.datos.entrenos.filter(x => x.fecha >= ini && x.fecha <= fin), ac = P.datos.actividades.filter(a => a.fecha >= ini && a.fecha <= fin);
      if (!pl.length && !ac.length) continue;
      const mp = pl.reduce((s, x) => s + (x.minutos || 0), 0), mh = ac.reduce((s, a) => s + (a.segundos || 0) / 60, 0), tss = pl.reduce((s, x) => s + (x.tss || 0), 0);
      filas.push(`<tr${ini <= hoy && hoy <= fin ? ' class="act"' : ""}><th>${new Date(ini + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</th><td>${mp ? hm(mp) : "—"}</td><td>${mh ? hm(mh) : "—"}</td><td>${pl.length ? `${pl.filter(x => x.actividad).length} of ${pl.length}` : "—"}</td><td>${tss ? Math.round(tss) : "—"}</td></tr>`);
    }
    box.innerHTML = filas.length ? `<table class="en-tab"><thead><tr><th>Week</th><th>Planned</th><th>Done</th><th>Workouts</th><th>Planned TSS</th></tr></thead><tbody>${filas.join("")}</tbody></table>` : "";
  }
  function pintarDia() {
    const it = delDia(P.dia), hoy = iso(new Date()), puede = P.sel && P.sel.planifica;
    $("en-dia").innerHTML = `<h3>${fechaLarga(P.dia)}</h3>` + (it.length ? `<ul class="ed-hl">${it.map(r => `<li class="${r.c}${r.k ? " " + r.k.c : ""}"><div class="t"><span class="n">${esc(r.n)}</span>${r.x && mio(r.x) ? `<span class="e">Yours</span>` : ""}<span class="e ${r.c === "lib" ? "ok" : r.c}">${r.e}</span></div>` +
      (r.a ? `<div class="d">${esc(datosAct(r.a))}</div>` : "") + (r.x && r.x.desglose ? `<div class="d">${r.a ? "Planned: " : ""}${esc(r.x.desglose)}${r.x.tss ? ` · ${Math.round(r.x.tss)} TSS` : ""}</div>` : "") +
      (r.x && r.x.origen && !r.x.desglose && r.x.minutos ? `<div class="d">${r.a ? "Planned: " : ""}${r.x.minutos} min</div>` : "") +
      (r.x && r.x.notas ? `<div class="d nota">${esc(r.x.notas)}</div>` : "") +
      (r.x && r.x.origen ? `<div class="d ed-orig">${r.x.origen === "garmin" ? "From their Garmin calendar" : "From TrainingPeaks"}</div>` : "") +
      (r.x && mio(r.x) && puede ? `<div class="ac">${r.x.editor && r.x.editor.v === 2 ? `<button type="button" class="ed-mini" data-en-ed="${r.x.id}">Edit</button>` : ""}${r.a ? "" : `<input type="date" value="${r.x.fecha}" data-en-f="${r.x.id}" aria-label="New date"><button type="button" class="ed-mini" data-en-mv="${r.x.id}">Move</button>`}<button type="button" class="ed-mini" data-en-dup="${r.x.id}">Copy to another day</button>${r.x.editor && r.x.editor.v === 2 ? `<button type="button" class="ed-mini" data-en-bib="${r.x.id}">To my library</button>` : ""}${r.a ? "" : `<button type="button" class="ed-mini ed-del" data-en-del="${r.x.id}">Delete</button>`}</div>` : "") +
      `</li>`).join("")}</ul>` : `<p class="ed-para">No workouts on this day.</p>`) +
      (puede && P.dia >= hoy ? `<button type="button" class="button button-outline" data-en-nuevo style="margin-top:14px">+ Add a workout for them on this day</button>` : "") +
      `<p class="ed-msg" id="en-dia-msg" aria-live="polite"></p>`;
  }
  const filaCal = id => P.datos && P.datos.entrenos.find(x => String(x.id) === String(id));
  const msgDia = t => { const m = $("en-dia-msg") || $("en-cal-msg"); if (m) m.textContent = t; };
  async function recargar(f) { if (f) { P.dia = f; const d = new Date(f + "T12:00:00"); P.mes = new Date(d.getFullYear(), d.getMonth(), 1); } await pintarCal(); }
  async function moverA(id, f) {
    const x = filaCal(id); if (!x || x.fecha === f) return;
    msgDia("Moving it…");
    try { await GA().mover(id, f, P.sel.atleta); await recargar(f); msgDia("Moved ✓"); } catch (e) { msgDia(String(e)); }
  }
  async function ponerDeBib(bibId, f) {
    const r = window.Creador && Creador.deBib(bibId); if (!r || !P.sel) return;
    if (!P.sel.planifica) { msgDia("Your athlete doesn't let you add workouts yet."); return; }
    msgDia(`Adding “${r.nombre}”…`);
    try { const x = await Creador.asignar(r.datos, P.sel.atleta, f); await recargar(f); msgDia(x && x.garmin === false ? "Added ✓ (no Garmin connected: they'll see it on the web)" : "Added to their calendar and watch ✓"); }
    catch (e) { msgDia(String(e)); }
  }
  document.addEventListener("click", async e => {
    const t = e.target;
    const at = t.closest("#en-lista [data-atleta]"); if (at) { verAtleta(at.dataset.atleta); $("en-ficha").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (t.closest("#en-ant, #en-sig")) { P.mes.setMonth(P.mes.getMonth() + (t.closest("#en-ant") ? -1 : 1)); pintarCal(); return; }
    if (t.closest("#en-hoy")) { P.mes = new Date(); P.mes.setDate(1); P.dia = iso(new Date()); pintarCal(); return; }
    if (t.closest("#en-crear")) { window.Creador && Creador.abrir({ atleta: P.sel && P.sel.atleta }); return; }
    const d = t.closest("#en-cal [data-dia]");
    if (d) { P.dia = d.dataset.dia; const x = new Date(P.dia + "T12:00:00"); if (x.getMonth() !== P.mes.getMonth()) { P.mes = new Date(x.getFullYear(), x.getMonth(), 1); pintarCal(); } else dibujar(rejilla()); return; }
    if (t.closest("[data-en-nuevo]")) { Creador.abrir({ atleta: P.sel.atleta, fecha: P.dia }); return; }
    const ed = t.closest("[data-en-ed]"); if (ed) { const x = filaCal(ed.dataset.enEd); if (x) Creador.abrir({ datos: x.editor, atleta: P.sel.atleta, fecha: x.fecha, calId: x.id, fechaCal: x.fecha }); return; }
    const mv = t.closest("[data-en-mv]"); if (mv) { const f = (document.querySelector(`[data-en-f="${mv.dataset.enMv}"]`) || {}).value; if (f) moverA(mv.dataset.enMv, f); return; }
    const dup = t.closest("[data-en-dup]");
    if (dup) {
      const x = filaCal(dup.dataset.enDup); if (!x) return;
      const f = prompt("Which day do you want to copy it to? (YYYY-MM-DD)", masDias(x.fecha, 7)); if (!f || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return;
      msgDia("Copying it…");
      try { if (x.editor && x.editor.v === 2) await Creador.asignar(x.editor, P.sel.atleta, f); else throw "This workout can't be copied."; await recargar(f); msgDia("Copied ✓"); } catch (err) { msgDia(String(err)); }
      return;
    }
    const bb = t.closest("[data-en-bib]"); if (bb) { const x = filaCal(bb.dataset.enBib); if (!x) return; try { await Creador.guardarEnBib(x.editor, "General"); msgDia("Saved to your library ✓"); } catch (err) { msgDia("Couldn't save to the library."); } return; }
    const del = t.closest("[data-en-del]");
    if (del) {
      if (!confirm("Delete this workout? It will also be removed from your athlete's Garmin calendar.")) return;
      msgDia("Deleting…");
      try { await GA().borrar(del.dataset.enDel, P.sel.atleta); await pintarCal(); msgDia("Deleted ✓"); } catch (err) { msgDia(String(err)); }
      return;
    }
    if (t.closest("#en-dejar") && P.sel) {
      if (!confirm(`Stop being ${P.sel.atleta_nombre || "this athlete"}'s coach? You'll no longer see their data.`)) return;
      const { error } = await (await Cuenta.sb()).from("entrenador_atletas").delete().eq("id", P.sel.id).eq("entrenador", P.u.id);
      if (error) { $("en-cal-msg").textContent = "It couldn't be done. Try again."; return; }
      P.sel = null; $("en-ficha").hidden = true; cargarAtletas();
    }
  });
  document.addEventListener("keydown", e => { const d = e.target.closest && e.target.closest("#en-cal [data-dia]"); if (d && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); d.click(); } });
  /* Arrastrar: entrenos de la biblioteca a un día, o tus entrenos de un día a otro */
  document.addEventListener("dragstart", e => { const ev = e.target.closest && e.target.closest("#en-cal [data-mover]"); if (ev) { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "mover:" + ev.dataset.mover); } });
  document.addEventListener("dragover", e => { const d = e.target.closest && e.target.closest("#en-cal [data-dia]"); if (!d) return; e.preventDefault(); document.querySelectorAll("#en-cal .sobre").forEach(x => x.classList.remove("sobre")); d.classList.add("sobre"); });
  document.addEventListener("dragleave", e => { const d = e.target.closest && e.target.closest("#en-cal [data-dia]"); if (d && !d.contains(e.relatedTarget)) d.classList.remove("sobre"); });
  document.addEventListener("drop", e => {
    const d = e.target.closest && e.target.closest("#en-cal [data-dia]"); if (!d) return;
    e.preventDefault(); d.classList.remove("sobre");
    const v = e.dataTransfer.getData("text/plain") || "", f = d.dataset.dia;
    P.dia = f;
    if (v.startsWith("mover:")) moverA(v.slice(6), f);
    else if (v.startsWith("bib:")) { if (f < iso(new Date()) && !confirm("That day has already passed. Add it anyway?")) return; ponerDeBib(v.slice(4), f); }
  });
  document.addEventListener("creador:cambio", e => { if (P.sel && e.detail && e.detail.atleta === P.sel.atleta) recargar(e.detail.fecha); });
  document.addEventListener("submit", e => { if (e.target.id === "en-umb") guardarUmbrales(e); });

  window.Entrenador = { beta, atletas: () => P.atletas, sel: () => P.sel && P.sel.atleta, umbrales };
  const ir = () => { montarAtleta(); montarPanel(); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ir) : ir();
})();
