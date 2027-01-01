/* Página «Mi cuenta»: acceso sin contraseña e historial de informes. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v, d = 1) => v == null ? "–" : Number(v).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fecha = s => { const [y, m, d] = s.split("-"); return `${+d}/${+m}/${y}`; };
  const PERFIL = { tri: "Triathlon", run: "Running", bike: "Cycling", otro: "Endurance" };
  const C = window.Cuenta;
  const params = new URLSearchParams(location.search);
  const volver = params.get("volver");

  if (!C || !C.activo) { $("#acc-off").hidden = false; return; }

  /* Errores que Supabase devuelve en la URL (p. ej. enlace caducado) */
  const h = new URLSearchParams(location.hash.slice(1));
  const errUrl = h.get("error_description") || params.get("error_description");

  const esRecuperacion = h.get("type") === "recovery";

  async function iniciar(recien) {
    let u = null;
    if (location.hash.includes("access_token")) recien = true;   /* vuelta del enlace del correo o de Google */
    try { u = await C.usuario(); } catch (e) { console.error(e); if (!$("#acc-login-msg").textContent || /Entrando|Creando/.test($("#acc-login-msg").textContent)) $("#acc-login-msg").textContent = C.mensaje(e); }
    if (location.hash.includes("access_token") || location.hash.includes("error")) history.replaceState(null, "", location.pathname + location.search);
    if (u) { try { localStorage.setItem("endurace-ya-entro", "1"); } catch (e) {} await traerMarcas(u); }
    if (u && esRecuperacion) { $("#acc-recover").hidden = false; $("#acc-newpass").focus(); return; }
    if (u && volver === "laboratorio") { location.replace("laboratorio#informe"); return; }
    if (u && volver === "pro") { location.replace("pro"); return; }
    if (u && volver === "entrenos") { location.replace("entrenos"); return; }
    if (u && volver === "agenda") { location.replace("entrenos#agenda"); return; }
    if (u && volver === "rodillo") { location.replace("rodillo"); return; }
    if (u && volver === "entrenador") { location.replace("entrenador"); return; }
    if (u && volver === "progreso") { location.replace("progreso"); return; }
    if (u && (volver === "hoy" || (recien && !volver && !esRecuperacion))) { location.replace("hoy"); return; }   /* al entrar, a tu día */
    u ? dentro(u) : fuera();
  }

  /* Las marcas que pusiste sin cuenta (en un plan o en una calculadora) pasan a «Mis datos» si allí no tienes ninguna */
  async function traerMarcas(u) {
    try {
      const d = (u.user_metadata && u.user_metadata.perfil) || {}, lee = k => { try { return JSON.parse(localStorage.getItem(k)) || ""; } catch (e) { return ""; } };
      const sg = s => { const p = String(s || "").trim().split(":").map(Number); return p.length > 1 && p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
      const nuevo = { ...d }, r = lee("endurace-editor-ref-Run"), n = lee("endurace-editor-ref-Swim");
      if (!d.m10k && sg(r) >= 1500 && sg(r) <= 6000) nuevo.m10k = r;
      if (!d.nado && sg(n) >= 60 && sg(n) <= 300) nuevo.nado = n;
      if (nuevo.m10k !== d.m10k || nuevo.nado !== d.nado) await Promise.race([C.guardarDatos(nuevo), new Promise(r => setTimeout(r, 4000))]);
    } catch (e) { console.warn("marcas", e); }
  }

  /* Sin sesión: por qué merece la pena la cuenta, según de dónde vienes */
  const DESDE = {
    hoy: ["Your day on one screen", "With an account, Today shows what to train, how long until your race and how your fitness is going."],
    progreso: ["See how you improve", "With an account you save every report and see, month by month, whether your fitness and engine are improving."],
    entrenos: ["Save your plan and paces", "Create your account and have it all on any phone: your paces, your race and today's workout."],
    agenda: ["Your coach’s workouts", "With your free account you’ll see in your calendar what they send you on TrainingPeaks, with their notes."],
    rodillo: ["Ride climbs without leaving home", "With your account you can use the trainer, and every workout is saved to your charts."],
    laboratorio: ["Save your reports", "Create your account and every report is saved so you can compare it with the next one."],
  };
  function intro() {
    const x = DESDE[volver]; if (!x) return;
    $("#acc-top h1").innerHTML = x[0].replace(/^(\S+ \S+)\s(.*)$/, '$1<br><span class="orange">$2</span>');
    $("#acc-intro").textContent = x[1];
  }

  /* ===== Entrar / crear cuenta ===== */
  let modo = "entrar";
  function ponerModo(m) {
    modo = m;
    $("#tab-entrar").setAttribute("aria-selected", String(m === "entrar"));
    $("#tab-crear").setAttribute("aria-selected", String(m === "crear"));
    $("#acc-title").innerHTML = m === "entrar" ? 'LOG IN <span class="orange">TO YOUR ACCOUNT</span>' : 'CREATE YOUR <span class="orange">FREE ACCOUNT</span>';
    $("#acc-submit").innerHTML = (m === "entrar" ? "Log in" : "Create my account") + " <span>↗</span>";
    $("#acc-pass").autocomplete = m === "entrar" ? "current-password" : "new-password";
    $("#acc-pass").placeholder = m === "entrar" ? "Your password" : "Choose a password";
    $("#acc-hint").hidden = m === "entrar";
    $("#acc-news").hidden = m === "entrar";
    let pr = $("#acc-prueba"); if (!pr) { pr = document.createElement("p"); pr.id = "acc-prueba"; pr.className = "acc-prueba"; pr.innerHTML = "Includes <b>your first month of LAB PRO free</b>, no card needed."; $("#acc-title").after(pr); }
    pr.hidden = m === "entrar" || !(window.ENDURACE_PAGOS || {}).mesGratis;
    $("#acc-forgot").hidden = m !== "entrar";
    $("#acc-login-msg").textContent = "";
  }
  $("#tab-entrar").addEventListener("click", () => ponerModo("entrar"));
  $("#tab-crear").addEventListener("click", () => ponerModo("crear"));
  $("#acc-eye").addEventListener("click", e => {
    const i = $("#acc-pass"), ver = i.type === "password";
    i.type = ver ? "text" : "password"; e.currentTarget.textContent = ver ? "Hide" : "View"; e.currentTarget.setAttribute("aria-pressed", String(ver));
  });

  function fuera() {
    $("#acc-dash").hidden = true; $("#acc-top").hidden = false; $("#acc-recover").hidden = true; $("#acc-login").hidden = false;
    if (C.google) $("#acc-google").hidden = false;
    intro(); const v = $("#acc-ventajas"); if (v) v.hidden = false;
    let ya = false; try { ya = !!localStorage.getItem("endurace-ya-entro"); } catch (e) {}
    if (params.get("modo") === "crear" || (!ya && params.get("modo") !== "entrar")) ponerModo("crear");   /* quien no ha entrado nunca, casi siempre viene a crearla */
    if (errUrl) $("#acc-login-msg").textContent = /expired|invalid/i.test(errUrl) ? "The link has expired or was already used. Request a new one." : "Couldn't log in: " + errUrl;
  }

  const correoOk = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  $("#acc-form").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("#acc-email").value.trim(), pass = $("#acc-pass").value, msg = $("#acc-login-msg"), btn = $("#acc-submit");
    if (!correoOk(email)) { msg.textContent = "Enter a valid email."; $("#acc-email").focus(); return; }
    if (pass.length < (modo === "crear" ? 8 : 1)) { msg.textContent = modo === "crear" ? "The password needs at least 8 characters." : "Enter your password."; $("#acc-pass").focus(); return; }
    btn.disabled = true; msg.textContent = modo === "entrar" ? "Logging in…" : "Creating your account…";
    try {
      if (modo === "entrar") { await C.entrarPassword(email, pass); msg.textContent = ""; return await iniciar(true); }
      const r = await C.registrar(email, pass, volver, $("#acc-novedades").checked);
      if (r.sesion) { msg.textContent = ""; return await iniciar(true); }
      msg.innerHTML = `<b>Account created!</b> I've sent an email to ${esc(email)} to confirm it. Open it and you'll be able to log in with your password.`;
    } catch (err) { fallo(err, msg); }
    finally { btn.disabled = false; }
  });

  $("#acc-forgot").addEventListener("click", async () => {
    const email = $("#acc-email").value.trim(), msg = $("#acc-login-msg");
    if (!correoOk(email)) { msg.textContent = "Enter your email above and tap “Forgot your password?” again."; $("#acc-email").focus(); return; }
    msg.textContent = "Sending…";
    try { await C.recuperar(email); msg.innerHTML = `If there's an account with ${esc(email)}, you'll get an email to set a new password.`; }
    catch (err) { fallo(err, msg); }
  });

  $("#acc-magic").addEventListener("click", async () => {
    const email = $("#acc-email").value.trim(), msg = $("#acc-login-msg");
    if (!correoOk(email)) { msg.textContent = "Enter your email above and tap the button again."; $("#acc-email").focus(); return; }
    msg.textContent = "Sending…";
    try { await C.entrarEmail(email, volver, modo === "crear" ? $("#acc-novedades").checked : undefined); msg.innerHTML = `<b>Check your email.</b> I've sent a link to ${esc(email)} to log in. If you don't see it in a couple of minutes, check spam.`; }
    catch (err) { fallo(err, msg); }
  });

  $("#acc-google").addEventListener("click", () => C.entrarGoogle(volver).catch(e => { console.error(e); $("#acc-login-msg").textContent = "Couldn't open Google."; }));
  document.querySelectorAll("[data-logout]").forEach(b => b.addEventListener("click", async () => {
    b.disabled = true;
    try { await C.salir(); } catch (e) { console.error(e); }
    try { Object.keys(localStorage).filter(k => /^sb-.+-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    location.replace(location.pathname);
  }));

  /* Contraseña nueva: tras «he olvidado mi contraseña» o desde la cuenta */
  async function nuevaPassword(input, msg, despues) {
    const v = input.value;
    if (v.length < 8) { msg.textContent = "The password needs at least 8 characters."; input.focus(); return; }
    msg.textContent = "Saving…";
    try { await C.cambiarPassword(v); input.value = ""; msg.textContent = "Password saved ✓"; if (despues) despues(); }
    catch (err) { fallo(err, msg); }
  }
  $("#acc-recover-form").addEventListener("submit", e => { e.preventDefault(); nuevaPassword($("#acc-newpass"), $("#acc-recover-msg"), () => setTimeout(async () => { $("#acc-recover").hidden = true; dentro(await C.usuario()); }, 900)); });
  $("#acc-setpass-form").addEventListener("submit", e => { e.preventDefault(); nuevaPassword($("#acc-setpass"), $("#acc-setpass-msg")); });

  /* Si la sesión se pierde (caducada o cerrada desde otro dispositivo), no dejar el panel «zombi» */
  function sesionCerrada() {
    if ($("#acc-dash").hidden) return;
    C.salir().catch(() => {});
    fuera();
    $("#acc-login-msg").textContent = "Your session has ended. Log in again to continue where you left off.";
    scrollTo({ top: 0, behavior: "smooth" });
  }
  function fallo(err, el) {
    console.error(err);
    if (C.sesionPerdida(err) && !$("#acc-dash").hidden) { sesionCerrada(); return; }
    const m = C.mensaje(err);
    el.textContent = m + (err && err.message && m.startsWith("Something") ? " (" + err.message + ")" : "");
  }
  C.alCambiar(ev => { if (ev === "SIGNED_OUT") sesionCerrada(); }).catch(() => {});
  /* Al volver a la pestaña (p. ej. tras horas en segundo plano), comprobar que la sesión sigue viva */
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || $("#acc-dash").hidden) return;
    try { const c = await C.sb(); const { data, error } = await c.auth.getUser(); if (error || !data.user) sesionCerrada(); } catch (e) {}
  });

  /* ===== Panel personal ===== */
  const DEP = { tri: "Triathlon", run: "Running", bike: "Cycling", otro: "Endurance" };
  const DIST = { corta: "5K–10K", media: "half marathon", maraton: "marathon", h70: "half Ironman", im: "Ironman" };
  const seg = t => { const p = String(t || "").trim().split(":").map(Number); return p.length > 1 && p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
  const mmss = x => { x = Math.round(x); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), r = x % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0"); };
  const leerLocal = () => { try { return JSON.parse(localStorage.getItem("endurace-carrera")); } catch (e) { return null; } };

  function tab(k) {
    if (k === "graficos") { location.replace("progreso"); return; }   /* los gráficos viven en Progreso */
    const T = ["resumen", "calendario", "datos", "historial", "ajustes"]; if (!T.includes(k)) k = "resumen";
    T.forEach(t => { $("#dt-" + t).setAttribute("aria-selected", String(t === k)); $("#dp-" + t).hidden = t !== k; });
    if (location.hash.slice(1) !== k) history.replaceState(null, "", location.pathname + location.search + "#" + k);
  }
  document.querySelectorAll("[data-dtab]").forEach(b => b.addEventListener("click", () => tab(b.dataset.dtab)));
  /* Enlaces del menú (mi-cuenta#graficos…) estando ya en Mi cuenta: cambiar de pestaña sin recargar */
  addEventListener("hashchange", () => { if (location.hash === "#graficos") { tab("graficos"); return; } const b = document.getElementById("dt-" + location.hash.slice(1)); if (b && b.getAttribute("aria-selected") !== "true" && !$("#acc-dash").hidden) b.click(); });
  document.addEventListener("click", e => { const a = e.target.closest("[data-goto]"); if (a) { e.preventDefault(); tab(a.dataset.goto); scrollTo({ top: 0, behavior: "smooth" }); } });

  let estado = { u: null, d: {}, perfil: null, lista: [] };

  async function dentro(u) {
    $("#acc-top").hidden = true; $("#acc-dash").hidden = false;
    estado.u = u; estado.d = (u.user_metadata && u.user_metadata.perfil) || {}; estado.pro = C.esPro(u);
    $("#d-plan").hidden = !estado.pro;
    $("#acc-email-me").textContent = u.email || "";
    cabecera();
    rellenarFormulario();
    const nuevo = !estado.d.nombre;
    $("#d-welcome").hidden = !nuevo;
    const h0 = location.hash.slice(1); tab(["graficos", "calendario", "datos", "historial", "ajustes"].includes(h0) ? h0 : nuevo ? "datos" : "resumen");
    C.sincronizarCarrera().catch(() => {});
    const ahora = C.datosAhora().then(d => { if (!C.mismo(d, estado.d)) { estado.d = d; cabecera(); } }).catch(() => {});   /* por si lo has cambiado en otro aparato */
    try { [estado.lista, estado.perfil] = await Promise.all([C.informes(), C.perfil(), ahora]); }
    catch (e) { console.error(e); $("#acc-list").innerHTML = `<p class="need">I couldn't load your history. Reload the page in a moment.</p>`; }
    $("#acc-empty").hidden = estado.lista.length > 0;
    pintarAvatar(); rellenarFormulario(); calendario();
    pintarTendencia(estado.lista); pintarLista(estado.lista); tarjetas(); pro();
    trasPagar(); revisar();
  }
  /* «¿Te mienten tus datos?»: tus ajustes contra tus entrenos. Se mira aparte, sin frenar el panel */
  async function revisar() {
    const box = $("#d-rev"); if (!box || !window.Revision || !window.Analisis) return;
    try { const D = await Analisis.cargar(180); if (D) await Revision.pinta(box, D, { bien: true, alCambiar: d => { estado.d = d; cabecera(); rellenarFormulario(); tarjetas(); } }); }
    catch (e) { console.warn("revision", e); box.hidden = true; }
  }

  function cabecera() {
    const d = estado.d, nombre = (d.nombre || "").trim(), base = nombre || (estado.u.email || "").split("@")[0];
    pintarAvatar((base[0] || "?").toUpperCase());
    $("#d-hola").innerHTML = `HELLO${nombre ? ", " + esc(nombre.toUpperCase()) : ""}<span class="orange">.</span>`;
    const bits = [DEP[d.deporte], d.objetivo].filter(Boolean).map(esc);
    $("#d-sub").innerHTML = bits.length ? bits.join(" · ") : `Complete <a href="#datos" data-goto="datos">your data</a> to personalise your dashboard.`;
  }

  function pintarAvatar(letra) {
    if (letra) estado.letra = letra;
    const f = estado.perfil && estado.perfil.foto;
    ["#d-avatar", "#d-photo-prev"].forEach(id => {
      const el = $(id);
      el.innerHTML = f ? `<img src="${f}" alt="">` : esc(estado.letra || "?");
      el.classList.toggle("has-img", !!f);
    });
    $("#d-photo-del").hidden = !f;
    /* Menú de arriba: «Mi cuenta» y la foto, sin tener que recargar */
    document.querySelectorAll("[data-nav-cuenta]").forEach(a => {
      a.querySelector("span").textContent = "My account";
      const old = a.querySelector("svg,img"), nuevo = f ? Object.assign(new Image(), { src: f, alt: "", className: "nav-avatar" }) : null;
      if (nuevo && old) old.replaceWith(nuevo);
    });
    try { f ? localStorage.setItem("endurace-foto", f) : localStorage.removeItem("endurace-foto"); } catch (e) {}
  }

  /* Recortar la foto: se ve en un círculo, se arrastra para encuadrarla y se hace zoom (barra, rueda o pellizco) */
  function recortar(file) {
    return new Promise((ok, mal) => {
      if (!file || !/^image\//.test(file.type)) return mal(new Error("no-imagen"));
      const url = URL.createObjectURL(file), img = new Image();
      img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("no-imagen")); };
      img.onload = () => {
        const V = Math.min(300, innerWidth - 64), base = Math.max(V / img.width, V / img.height);
        let z = 1, x = 0, y = 0;
        const dlg = document.createElement("div");
        dlg.className = "rc"; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", "Frame your photo");
        dlg.innerHTML = `<div class="rc-box"><h3>Frame your photo</h3><p>Drag the image and use the zoom to choose what shows in the circle.</p>
          <div class="rc-vista" style="width:${V}px;height:${V}px"><img src="${url}" alt="" draggable="false"><i class="rc-circ"></i></div>
          <label class="rc-zoom"><span>−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span>+</span></label>
          <div class="rc-acc"><button type="button" class="button dash-ghost" data-rc="no">Cancel</button><button type="button" class="button button-orange" data-rc="si">Save photo</button></div></div>`;
        document.body.appendChild(dlg);
        const im = dlg.querySelector("img"), vista = dlg.querySelector(".rc-vista"), rango = dlg.querySelector("input");
        const pinta = () => {
          const w = img.width * base * z, h = img.height * base * z, mx = (w - V) / 2, my = (h - V) / 2;
          x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
          im.style.width = w + "px"; im.style.height = h + "px"; im.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)`;
        };
        const zoom = nz => { z = Math.max(1, Math.min(4, nz)); rango.value = z; pinta(); };
        const P = new Map(); let dist0 = 0, z0 = 1;
        vista.addEventListener("pointerdown", e => { vista.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()]; dist0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = z; } });
        vista.addEventListener("pointermove", e => {
          if (!P.has(e.pointerId)) return;
          const [px, py] = P.get(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]);
          if (P.size === 1) { x += e.clientX - px; y += e.clientY - py; pinta(); }
          else if (P.size === 2 && dist0) { const [a, b] = [...P.values()]; zoom(z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / dist0); }
        });
        const suelta = e => { P.delete(e.pointerId); if (P.size < 2) dist0 = 0; };
        vista.addEventListener("pointerup", suelta); vista.addEventListener("pointercancel", suelta);
        vista.addEventListener("wheel", e => { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
        rango.addEventListener("input", () => zoom(+rango.value));
        const cerrar = res => { dlg.remove(); URL.revokeObjectURL(url); document.removeEventListener("keydown", tecla); ok(res); };
        const tecla = e => { if (e.key === "Escape") cerrar(null); };
        document.addEventListener("keydown", tecla);
        dlg.addEventListener("click", e => {
          const b = e.target.closest("[data-rc]"); if (!b && e.target !== dlg) return;
          if (!b || b.dataset.rc === "no") return cerrar(null);
          const k = base * z, w = img.width * k, h = img.height * k, L = 200, cv = document.createElement("canvas");
          const sx = (w / 2 - V / 2 - x) / k, sy = (h / 2 - V / 2 - y) / k, sl = V / k;
          cv.width = cv.height = L; cv.getContext("2d").drawImage(img, sx, sy, sl, sl, 0, 0, L, L);
          cerrar(cv.toDataURL("image/jpeg", .85));
        });
        pinta(); dlg.querySelector('[data-rc="si"]').focus();
      };
      img.src = url;
    });
  }
  $("#d-photo").addEventListener("change", async e => {
    const file = e.target.files[0], msg = $("#d-photo-msg"); e.target.value = "";
    if (!file) return;
    if (file.size > 15e6) { msg.textContent = "The image is too big (maximum 15 MB)."; return; }
    try {
      const foto = await recortar(file);
      if (!foto) { msg.textContent = ""; return; }
      msg.textContent = "Saving…";
      await C.guardarFoto(foto);
      estado.perfil = { ...(estado.perfil || {}), foto }; pintarAvatar(); msg.textContent = "Photo saved ✓";
    } catch (err) {
      if (C.sesionPerdida(err)) { fallo(err, msg); return; }
      console.error(err);
      msg.textContent = err.message === "no-imagen" ? "That file isn't a valid image." : /foto|column/i.test(err.message || "") ? "Photos aren't enabled on the server yet." : C.mensaje(err);
    }
  });
  $("#d-photo-del").addEventListener("click", async () => {
    const msg = $("#d-photo-msg");
    try { await C.guardarFoto(null); estado.perfil = { ...(estado.perfil || {}), foto: null }; pintarAvatar(); msg.textContent = "Photo removed."; }
    catch (err) { fallo(err, msg); }
  });

  /* ===== Objetivos (varias carreras) ===== */
  const HOY = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
  const diaDe = s => new Date(s + "T00:00:00");
  function carreras() {
    if (Array.isArray(estado.d.carreras)) return estado.d.carreras;
    /* Cuentas antiguas: una sola carrera. Se pasa una vez a la lista (siempre la misma) para que Ver, Editar y borrar funcionen */
    const p = (estado.perfil && estado.perfil.carrera) || leerLocal();
    const L = p && p.d ? [{ n: p.n || "", d: p.d, k: p.k || "maraton", p: "A" }] : [];
    if (estado.perfil) estado.d.carreras = L;
    return L;
  }
  const ordenadas = () => [...carreras()].sort((a, b) => a.d.localeCompare(b.d));
  const futuras = () => ordenadas().filter(c => diaDe(c.d) >= HOY());
  /* La próxima carrera A manda en la cuenta atrás y en las fases; si no hay A, la próxima que haya */
  function carrera() { const f = futuras(); return f.find(c => c.p === "A") || f[0] || ordenadas().slice(-1)[0] || null; }

  /* El plan hasta la carrera se hace en Entrenos */
  const conPlan = c => !!(estado.d.plan && estado.d.plan.conf && estado.d.plan.conf.f === c.d);
  const enlacePlan = c => conPlan(c) ? "entrenos#planes" : `entrenos?carrera=mia&dia=${c.d}#planes`;

  function tarjetas() {
    const d = estado.d, C1 = [], c = carrera(), L = estado.lista, ult = L[L.length - 1];
    /* Carrera */
    if (c && c.d) {
      const dias = Math.round((new Date(c.d + "T00:00:00") - new Date().setHours(0, 0, 0, 0)) / 864e5);
      C1.push(dias >= 0 ? `<article class="dcard dcard-race"><p class="eyebrow">YOUR RACE</p><h3>${esc(c.n || "Your " + (DIST[c.k] || "race"))}</h3>
        <p class="dbig">${dias === 0 ? "TODAY!" : dias >= 14 ? Math.floor(dias / 7) + "<small> weeks</small>" : dias + "<small> days</small>"}</p><p class="mute">${fecha(c.d)}${dias > 0 ? ` · ${dias} days to go` : ""}</p>
        <a class="text-link" href="${dias > 0 ? enlacePlan(c) : "#calendario"}"${dias > 0 ? "" : ' data-goto="calendario"'}>${dias > 0 ? (conPlan(c) ? "See my plan" : "Make my plan up to that day") : "See my goals"} <span>↗</span></a></article>`
        : `<article class="dcard"><p class="eyebrow">YOUR RACE</p><h3>${esc(c.n || "Your race")}</h3><p>It was on ${fecha(c.d)}. What's next?</p><a class="text-link" href="#datos" data-goto="calendario">Add another race <span>↗</span></a></article>`);
    } else C1.push(`<article class="dcard dcard-cta"><p class="eyebrow">YOUR RACE</p><h3>What's your goal?</h3><p>Add your race and you'll see how many weeks are left and what to train.</p><a class="button button-orange" href="#calendario" data-goto="calendario">Add my race</a></article>`);
    /* Último informe */
    if (ult) {
      const x = ult.datos || {}, ef = (x.eficiencia || [])[0];
      C1.push(`<article class="dcard"><p class="eyebrow">YOUR LATEST REPORT</p><h3>${fecha(ult.desde)} – ${fecha(ult.hasta)}</h3>
        <div class="dstats"><div><b>${fmt(x.ctl, 0)}</b>fitness</div><div><b>${x.tsb == null ? "–" : (x.tsb > 0 ? "+" : "") + fmt(x.tsb, 0)}</b>form</div><div><b>${ef ? (ef.cambio >= 0 ? "+" : "") + fmt(ef.cambio, 0) + "%" : "–"}</b>engine</div></div>
        <a class="text-link" href="#historial" data-goto="historial">See my progress <span>↗</span></a></article>`);
    } else C1.push(`<article class="dcard dcard-cta"><p class="eyebrow">YOUR FIRST REPORT</p><h3>No report yet</h3><p>Make it with your Garmin workouts or a file and see how your fitness changes.</p><a class="text-link" href="laboratorio#informe">See my report <span>↗</span></a></article>`);
    /* Estado de hoy y semana ideal (Pro) */
    if (estado.pro) C1.push(cardEstado(ult), cardSemana(ult));
    /* Zonas personales */
    const z = [];
    if (d.fcmax && d.fcrep) { const a = +d.fcrep, b = +d.fcmax; z.push(["HR Z2", `${Math.round(a + .6 * (b - a))}–${Math.round(a + .7 * (b - a))}`, "ppm"]); }
    const rt = seg(d.umbral); if (rt) z.push(["Pace Z2", `${mmss(rt * 1.29)}–${mmss(rt * 1.14)}`, "/km"]);
    if (+d.ftp) z.push(["Bike Z2", `${Math.round(d.ftp * .56)}–${Math.round(d.ftp * .75)}`, "W"]);
    const t10 = seg(d.m10k); if (t10) z.push(["Estimated marathon", mmss(t10 * Math.pow(4.2195, 1.06)), ""]);
    if (t10) { const t = t10 / 60, v = 10000 / t, vd = (-4.6 + .182258 * v + .000104 * v * v) / (.8 + .1894393 * Math.exp(-.012778 * t) + .2989558 * Math.exp(-.1932605 * t)); z.push(["Estimated VO2max", vd.toFixed(1).replace(".", "."), "ml/kg/min"]); }
    const tn = seg(d.nado); if (t10 && tn && +d.vbici) z.push(["Estimated half", mmss(tn * 19 + 90 / (d.vbici * .95) * 3600 + t10 * Math.pow(2.10975, 1.06) * 1.10 + 360), ""]);
    C1.push(z.length ? `<article class="dcard"><p class="eyebrow">YOUR NUMBERS</p><h3>Your easy pace and your records</h3><ul class="dzones">${z.map(r => `<li><span>${r[0]}</span><b>${r[1]}<small> ${r[2]}</small></b></li>`).join("")}</ul><a class="text-link" href="laboratorio#zonas">See all your zones <span>↗</span></a></article>`
      : "");   /* sin datos lo pide ya la tarjeta de tu perfil */
    /* Perfil completado */
    const NOMBRES = { nombre: "your name", deporte: "your sport", objetivo: "your goal", peso: "your weight", fcmax: "your max heart rate", fcrep: "your resting heart rate", umbral: "your threshold pace", ftp: "your FTP", m10k: "your best 10K" };
    const campos = Object.keys(NOMBRES), faltan = campos.filter(k => !d[k]).map(k => NOMBRES[k]), sinCarrera = !carreras().length;
    const hechos = campos.length - faltan.length + (sinCarrera ? 0 : 1), pct = Math.round(hechos / (campos.length + 1) * 100);
    if (pct < 100) {
      const lista = [...faltan, ...(sinCarrera ? ["a race in Goals"] : [])];
      const txt = lista.length === 1 ? lista[0] : lista.slice(0, -1).join(", ") + " and " + lista[lista.length - 1];
      const ir = faltan.length ? "datos" : "calendario";
      C1.push(`<article class="dcard"><p class="eyebrow">YOUR PROFILE</p><h3>${pct}% complete</h3><div class="dprog"><i style="width:${pct}%"></i></div><p class="mute">Missing: ${txt}. With your data, the calculators and the analysis of your workouts adapt to you.</p><a class="text-link" href="#${ir}" data-goto="${ir}">${faltan.length ? "Complete my data" : "Add a race"} <span>↗</span></a></article>`);
    }
    $("#d-cards").innerHTML = C1.join("");
  }

  async function asegurarConsentimiento() {
    if (estado.perfil && estado.perfil.consentimiento) return;
    const consentimiento = new Date().toISOString();
    await C.guardarPerfil({ consentimiento });
    estado.perfil = { ...(estado.perfil || {}), consentimiento };
  }

  async function guardarCarreras(lista) {
    lista = lista.slice().sort((a, b) => a.d.localeCompare(b.d)).slice(-24);
    const d = { ...estado.d, carreras: lista };
    estado.d = await C.guardarDatos(d, estado.d);
    await asegurarConsentimiento();
    const sig = carrera(), car = sig ? { n: sig.n, d: sig.d, k: sig.k } : null;
    await C.guardarPerfil({ carrera: car });
    estado.perfil = { ...(estado.perfil || {}), carrera: car };
    try { car ? localStorage.setItem("endurace-carrera", JSON.stringify(car)) : localStorage.removeItem("endurace-carrera"); } catch (e) {}
    tarjetas(); calendario();
  }

  /* Semanas de cada fase antes de la carrera (igual que la cuenta atrás del laboratorio) */
  const FASES = { corta: [1, 4, 6], media: [2, 5, 7], maraton: [3, 6, 8], h70: [2, 6, 8], im: [3, 8, 10], otra: [2, 5, 7] };
  const NFASE = ["Base", "Build", "Specific", "Taper"];
  function fase(dia, c) {
    if (!c) return -1;
    const sem = (diaDe(c.d) - dia) / 6048e5; if (sem < 0) return -1;
    const [t, e, b] = FASES[c.k] || FASES.otra;
    return sem <= t ? 3 : sem <= t + e ? 2 : sem <= t + e + b ? 1 : sem <= t + e + b + 8 ? 0 : -1;
  }

  let mesVisto = null;
  function calendario() {
    if (!mesVisto) { const c = carrera(), h = HOY(); mesVisto = new Date(h.getFullYear(), h.getMonth(), 1); }
    const y = mesVisto.getFullYear(), m = mesVisto.getMonth(), hoy = HOY(), sigA = futuras().find(c => c.p === "A");
    const nm = mesVisto.toLocaleDateString("en-GB", { month: "long" });
    $("#cal-mes").textContent = nm[0].toUpperCase() + nm.slice(1) + " " + y;
    const porDia = {}; carreras().forEach(c => { (porDia[c.d] = porDia[c.d] || []).push(c); });
    const ini = new Date(y, m, 1), off = (ini.getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate();
    let h = ["M", "T", "W", "T", "F", "S", "S"].map(x => `<span class="cal-dow" role="columnheader">${x}</span>`).join("");
    for (let i = 0; i < off; i++) h += `<span class="cal-day out"></span>`;
    for (let n = 1; n <= dias; n++) {
      const dt = new Date(y, m, n), key = `${y}-${String(m + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`, ev = porDia[key] || [], f = fase(dt, sigA);
      const cls = ["cal-day", f >= 0 ? "ph" + f : "", +dt === +hoy ? "today" : "", ev.length ? "race prio-" + ev[0].p : ""].filter(Boolean).join(" ");
      const tit = ev.map(c => `${c.p} · ${c.n || DIST[c.k] || "Running"}`).join(" / ") || (f >= 0 ? NFASE[f] : "");
      h += `<span class="${cls}" role="gridcell"${tit ? ` title="${esc(tit)}"` : ""}><em>${n}</em>${ev.map(c => `<i class="cal-ev prio-${c.p}">${esc(c.n || DIST[c.k] || "Running")}</i>`).join("")}</span>`;
    }
    $("#cal-grid").innerHTML = h;
    $("#cal-legend").innerHTML = (sigA ? NFASE.map((x, i) => `<span><i class="ph${i}"></i>${x}</span>`).join("") + `<span class="mute">until ${esc(sigA.n || "your A race")}</span>` : `<span class="mute">Add an A race and you'll see your training phases here.</span>`) ;
    listaObjetivos();
  }
  $("#cal-prev").addEventListener("click", () => { mesVisto.setMonth(mesVisto.getMonth() - 1); calendario(); });
  $("#cal-next").addEventListener("click", () => { mesVisto.setMonth(mesVisto.getMonth() + 1); calendario(); });
  $("#cal-hoy").addEventListener("click", () => { mesVisto = null; calendario(); });

  let editando = -1;
  function listaObjetivos() {
    const L = ordenadas(), hoy = HOY();
    $("#obj-ics").hidden = !L.length;
    if (!L.length) { $("#obj-list").innerHTML = `<p class="mute">You have no goals yet. Add your first race below.</p>`; return; }
    $("#obj-list").innerHTML = L.map(c => {
      const dd = Math.round((diaDe(c.d) - hoy) / 864e5), idx = carreras().indexOf(c);
      const falta = dd < 0 ? "Done" : dd === 0 ? "Today!" : dd >= 14 ? `${Math.floor(dd / 7)} weeks to go` : `${dd} days to go`;
      return `<article class="obj${dd < 0 ? " past" : ""}"><span class="obj-p prio-${c.p}">${c.p}</span>
        <div class="obj-t"><b>${esc(c.n || "Running")}</b><span>${fecha(c.d)} · ${esc(DIST[c.k] || "another distance")} · ${falta}</span></div>
        <div class="obj-a">${dd > 0 ? `<a class="obj-pl" href="${enlacePlan(c)}">${conPlan(c) ? "See my plan" : "Make my plan"}</a>` : ""}<button type="button" class="obj-ver" data-i="${idx}" aria-label="See in the calendar">View</button><button type="button" class="obj-ed" data-i="${idx}">Edit</button><button type="button" class="obj-x" data-i="${idx}" aria-label="Delete ${esc(c.n || "race")}">×</button></div></article>`;
    }).join("");
    $("#obj-list").querySelectorAll(".obj-ver").forEach(b => b.addEventListener("click", () => { const c = carreras()[+b.dataset.i]; const t = diaDe(c.d); mesVisto = new Date(t.getFullYear(), t.getMonth(), 1); calendario(); }));
    $("#obj-list").querySelectorAll(".obj-ed").forEach(b => b.addEventListener("click", () => {
      const c = carreras()[+b.dataset.i], f = $("#obj-form"); editando = +b.dataset.i;
      f.n.value = c.n || ""; f.d.value = c.d; f.k.value = c.k || "maraton"; f.querySelector(`input[name=p][value="${c.p || "A"}"]`).checked = true;
      $("#obj-form-t").textContent = "Edit goal"; $("#obj-submit").textContent = "Save changes"; $("#obj-cancel").hidden = false; f.n.focus();
    }));
    $("#obj-list").querySelectorAll(".obj-x").forEach(b => b.addEventListener("click", async () => {
      const c = carreras()[+b.dataset.i]; if (!c) return;
      if (!confirm(`Delete “${c.n || "this race"}” from your goals?`)) return;
      const lista = carreras().filter((_, i) => i !== +b.dataset.i);
      try { await guardarCarreras(lista); $("#obj-msg").textContent = "Goal deleted."; } catch (e) { fallo(e, $("#obj-msg")); }
    }));
  }
  function limpiarObjetivo() {
    const f = $("#obj-form"); f.reset(); editando = -1;
    $("#obj-form-t").textContent = "Add goal"; $("#obj-submit").textContent = "Add"; $("#obj-cancel").hidden = true;
  }
  $("#obj-cancel").addEventListener("click", () => { limpiarObjetivo(); $("#obj-msg").textContent = ""; });
  $("#obj-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = $("#obj-msg"), btn = $("#obj-submit");
    const c = { n: f.n.value.trim(), d: f.d.value, k: f.k.value, p: (f.querySelector("input[name=p]:checked") || {}).value || "A" };
    if (!c.n) { msg.textContent = "Give the race a name."; f.n.focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.d)) { msg.textContent = "Choose the race date."; f.d.focus(); return; }
    const lista = carreras().slice();
    if (editando >= 0) lista[editando] = c; else lista.push(c);
    btn.disabled = true; msg.textContent = "Saving…";
    try {
      await guardarCarreras(lista);
      const t = diaDe(c.d); mesVisto = new Date(t.getFullYear(), t.getMonth(), 1); calendario();
      msg.textContent = editando >= 0 ? "Changes saved ✓" : "Goal added ✓"; limpiarObjetivo();
    } catch (err) { fallo(err, msg); }
    btn.disabled = false;
  });

  /* Exportar a Google Calendar / Apple Calendar (.ics) */
  $("#obj-ics").addEventListener("click", () => {
    const f = s => s.replace(/-/g, ""), sig = s => { const t = diaDe(s); t.setDate(t.getDate() + 1); return `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, "0")}${String(t.getDate()).padStart(2, "0")}`; };
    const txt = s => String(s).replace(/[\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
    const ev = ordenadas().map((c, i) => ["BEGIN:VEVENT", `UID:endurace-${f(c.d)}-${i}@endurace-lab.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${f(c.d)}`, `DTEND;VALUE=DATE:${sig(c.d)}`, `SUMMARY:${txt("🏁 " + (c.n || "Running") + " (" + c.p + ")")}`,
      `DESCRIPTION:${txt("Goal " + c.p + " · " + (DIST[c.k] || "race") + ". Your dashboard: https://www.endurace-lab.com/mi-cuenta")}`, "END:VEVENT"].join("\r\n"));
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ENDURACE LAB//Objetivos//ES", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Mis objetivos · ENDURACE LAB", ...ev, "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "mis-objetivos-endurace.ics"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  function rellenarFormulario() {
    const f = $("#d-form"), d = estado.d;
    ["nombre", "deporte", "objetivo", "peso", "fcmax", "fcrep", "umbral", "ftp", "m10k", "nado", "vbici"].forEach(k => { if (f[k]) f[k].value = d[k] ?? ""; });
  }

  $("#d-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = $("#d-form-msg"), btn = f.querySelector("button[type=submit]"), v = k => f[k].value.trim();
    const num = (k, lo, hi) => { const x = v(k); if (!x) return ""; const n = +x.replace(",", ".").replace(/[^\d.]/g, ""); return n >= lo && n <= hi ? n : null; };
    /* Tiempos flexibles: 4:35, 4.35, 4'35, 4,35 o 4 35 → 4:35; en el 10K, «45» → 45:00 */
    const tiempo = (k, soloMin) => {
      let x = v(k).replace(/[’'´".,\s]+/g, ":").replace(/[^\d:]/g, "").replace(/^:|:$/g, "");
      if (!x) return "";
      if (!x.includes(":")) x = soloMin ? x + ":00" : x;
      const p = x.split(":"); if (p.length > 1) p[p.length - 1] = p[p.length - 1].padEnd(2, "0").slice(0, 2);
      return p.join(":");
    };
    f.umbral.value = tiempo("umbral"); f.m10k.value = tiempo("m10k", true); f.nado.value = tiempo("nado");
    const d = { ...estado.d, nombre: v("nombre"), deporte: v("deporte"), objetivo: v("objetivo"), peso: num("peso", 30, 150), fcmax: num("fcmax", 140, 220), fcrep: num("fcrep", 30, 90), umbral: v("umbral"), ftp: num("ftp", 80, 500), m10k: v("m10k"), nado: v("nado"), vbici: num("vbici", 15, 50) };
    const mal = [["peso", "weight (30–150 kg)"], ["fcmax", "max heart rate (140–220)"], ["fcrep", "resting heart rate (30–90)"], ["ftp", "FTP (80–500 W)"], ["vbici", "bike speed (15–50 km/h)"]].find(([k]) => d[k] === null);
    if (mal) { msg.textContent = `Check ${mal[1]}.`; f[mal[0]].focus(); return; }
    if (d.umbral && !(seg(d.umbral) >= 120 && seg(d.umbral) <= 600)) { msg.textContent = "The threshold pace doesn't look right: write it in minutes and seconds per km, for example 4:10."; f.umbral.focus(); return; }
    if (d.m10k && !(seg(d.m10k) >= 1500 && seg(d.m10k) <= 6000)) { msg.textContent = "The 10K time doesn't look right: write it as 45:00 (between 25 and 100 minutes)."; f.m10k.focus(); return; }
    if (d.nado && !(seg(d.nado) >= 60 && seg(d.nado) <= 240)) { msg.textContent = "The swim pace doesn't look right: write it in minutes and seconds per 100 m, for example 1:55."; f.nado.focus(); return; }
    if (d.fcmax && d.fcrep && d.fcmax - d.fcrep < 40) { msg.textContent = "Max heart rate must be well above resting heart rate."; f.fcmax.focus(); return; }
    Object.keys(d).forEach(k => { if (d[k] === "" || d[k] === undefined) delete d[k]; });
    btn.disabled = true; msg.textContent = "Saving…";
    try {
      const queda = await C.guardarDatos(d, estado.d);
      /* Lo que cambias aquí manda también en el editor, el plan y el rodillo de este aparato */
      [["m10k", "endurace-editor-ref-Run", 1], ["nado", "endurace-editor-ref-Swim", 1], ["ftp", "endurace-rodillo-ftp"], ["ftp", "endurace-grupo-ftp"]].forEach(([k, l, siempre]) => {
        try { if (d[k] && d[k] !== estado.d[k] && (siempre || localStorage.getItem(l))) localStorage.setItem(l, JSON.stringify(d[k])); } catch (e) {} });
      estado.d = queda;
      /* Lo importante ya está guardado: lo demás no debe convertir el guardado en «error» */
      try { await asegurarConsentimiento(); } catch (err) { console.warn("consentimiento", err); }
      try { cabecera(); tarjetas(); calendario(); } catch (err) { console.warn("repintar", err); }
      const raro = window.Revision && Revision.cuadra(d);
      msg.textContent = raro ? `Saved ✓ But your 10K and your threshold pace don’t match: with a ${raro.diez} 10K, your threshold would be ${raro.um} /km.` : "Saved ✓ You can now use the calculators with your values.";
      revisar();
      if (!$("#d-welcome").hidden) { $("#d-welcome").hidden = true; setTimeout(() => { tab("resumen"); scrollTo({ top: 0, behavior: "smooth" }); }, 900); }
    } catch (err) { fallo(err, msg); }
    btn.disabled = false;
  });

  /* Evolución de la forma (CTL) y de la eficiencia entre informes */
  function pintarTendencia(L) {
    const P = L.filter(r => r.datos && r.datos.ctl != null);
    if (P.length < 2) { $("#acc-trend").innerHTML = L.length === 1 ? `<p class="mute">When you save your second report you'll see here how your fitness evolves.</p>` : ""; return; }
    const W = 900, H = 180, L0 = 40, vals = P.map(r => r.datos.ctl), lo = Math.min(...vals) * .9, hi = Math.max(...vals) * 1.08 || 1;
    const x = i => L0 + i * (W - L0 - 20) / (P.length - 1), y = v => H - (v - lo) / (hi - lo || 1) * H;
    let svg = `<svg class="fit" viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="How your form changes between reports"><line class="axis" x1="${L0}" x2="${W}" y1="${H}" y2="${H}"/>`;
    svg += `<polyline class="ln-ctl" points="${P.map((r, i) => `${x(i).toFixed(1)},${y(r.datos.ctl).toFixed(1)}`).join(" ")}"/>`;
    P.forEach((r, i) => { svg += `<circle class="efdot" cx="${x(i).toFixed(1)}" cy="${y(r.datos.ctl).toFixed(1)}" r="5"><title>${fecha(r.hasta)}: fitness ${fmt(r.datos.ctl, 0)}</title></circle><text x="${x(i) - 18}" y="${H + 22}">${fecha(r.hasta).slice(0, -5)}</text>`; });
    svg += `<text x="0" y="12">${fmt(hi, 0)}</text><text x="0" y="${H}">${fmt(lo, 0)}</text></svg>`;
    const a = P[0].datos.ctl, b = P[P.length - 1].datos.ctl, d = b - a;
    $("#acc-trend").innerHTML = `<article class="block"><p class="eyebrow">PROGRESS</p><h3>Your fitness (CTL) report by report</h3>
      <div class="stats"><div><b>${fmt(a, 0)}</b>first report</div><div><b>${fmt(b, 0)}</b>latest report</div><div><b>${d >= 0 ? "+" : ""}${fmt(d, 0)}</b>${d >= 0 ? "points gained" : "points lost"}</div></div>
      <div class="scroll">${svg}</div></article>`;
  }

  function pintarLista(L) {
    $("#acc-list").innerHTML = [...L].reverse().map(r => {
      const d = r.datos || {}, it = d.intensidad, ef = (d.eficiencia || []).map(e => `${e.t}: ${e.cambio >= 0 ? "+" : ""}${fmt(e.cambio)} %`).join(" · ");
      return `<article class="acc-item" data-id="${r.id}">
        <div class="acc-item-head"><div><p class="eyebrow">${esc(PERFIL[r.perfil] || r.perfil)}</p><h3>${fecha(r.desde)} – ${fecha(r.hasta)}</h3></div>
        <button class="acc-x" type="button" aria-label="Delete this report">Delete</button></div>
        <div class="stats"><div><b>${d.entrenos ?? "–"}</b>workouts</div><div><b>${fmt(d.horas_semana)}</b>h per week</div><div><b>${fmt(d.ctl, 0)}</b>fitness (CTL)</div><div><b>${d.tsb == null ? "–" : (d.tsb > 0 ? "+" : "") + fmt(d.tsb, 0)}</b>form</div></div>
        <p class="small mute">${it ? `Intensity: ${fmt(it.baja, 0)}% low · ${fmt(it.media, 0)}% moderate · ${fmt(it.alta, 0)}% high. ` : ""}${ef ? `Efficiency: ${esc(ef)}.` : ""}</p>
      </article>`;
    }).join("");
    $("#acc-list").querySelectorAll(".acc-x").forEach(b => b.addEventListener("click", async () => {
      const art = b.closest(".acc-item");
      if (!confirm("Delete this report from your history?")) return;
      b.disabled = true;
      try { await C.borrarInforme(+art.dataset.id); estado.lista = await C.informes(); $("#acc-empty").hidden = estado.lista.length > 0; pintarTendencia(estado.lista); pintarLista(estado.lista); tarjetas(); pro(); }
      catch (e) { console.error(e); b.disabled = false; alert("Couldn't delete it. Try again."); }
    }));
  }

  $("#acc-export").addEventListener("click", async () => {
    try {
      const yo = await C.usuario();
      const tabla = async (t, c = "*") => { try { const { data } = await (await C.sb()).from(t).select(c).eq("user_id", yo.id); return data || []; } catch (e) { return []; } };
      const relaciones = async () => { try { const { data } = await (await C.sb()).from("entrenador_atletas").select("estado,atleta_nombre,entrenador_nombre,consentimiento,creado,aceptado,atleta,entrenador").or(`atleta.eq.${yo.id},entrenador.eq.${yo.id}`); return (data || []).map(r => ({ papel: r.atleta === yo.id ? "atleta" : "entrenador", estado: r.estado, atleta: r.atleta_nombre, entrenador: r.entrenador_nombre, consentimiento: r.consentimiento, creado: r.creado, aceptado: r.aceptado })); } catch (e) { return []; } };
      const [u, perfil, informes, entrenos, calendario, actividades_garmin, entrenadores, opinion, correo_lunes, agenda, rutas_rodillo, descanso_garmin] = await Promise.all([C.usuario(), C.perfil(), C.informes(), C.entrenosLeer().catch(() => null), tabla("calendario"), tabla("garmin_actividades"), relaciones(), tabla("opiniones"), tabla("correo_semanal", "activo,idioma,plan,alta,baja,enviado"), window.Agenda ? Agenda.estado() : null, tabla("guardado", "clave,datos,actualizado"), tabla("garmin_descanso", "fecha,sueno,nota,hrv,reposo")]);
      const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), cuenta: { email: u.email, creada: u.created_at, datos: (u.user_metadata || {}).perfil || {} }, perfil, informes, entrenos, calendario, actividades_garmin, entrenadores, opinion, correo_lunes, rutas_rodillo, descanso_garmin, enlace_calendario: agenda && agenda.hay ? { de: agenda.origen, leido: agenda.leido } : null }, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "endurace-lab-mis-datos.json"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { console.error(e); $("#acc-data-msg").textContent = "Couldn't download your data."; }
  });

  $("#acc-entrenos-del").addEventListener("click", async () => {
    if (!confirm("Delete the workouts you uploaded with files? Garmin activities and your report history aren't touched.")) return;
    try { await C.entrenosBorrar(); $("#acc-data-msg").textContent = "Uploaded workouts have been deleted. Garmin data is unchanged."; pintarEntrenos(); }
    catch (e) { fallo(e, $("#acc-data-msg")); }
  });
  $("#acc-garmin-del").addEventListener("click", async () => {
    if (!confirm("Delete the activities that came from Garmin? Your files and your trainer workouts are not touched, and Garmin stays connected: new activities will keep arriving.")) return;
    try {
      const { error } = await (await C.sb()).from("garmin_actividades").delete().eq("user_id", estado.u.id).not("summary_id", "like", "rodillo-%");
      if (error) throw error;
      $("#acc-data-msg").textContent = "Garmin activities have been deleted. Your files are unchanged."; pintarEntrenos();
    } catch (e) { fallo(e, $("#acc-data-msg")); }
  });
  $("#acc-delete").addEventListener("click", async () => {
    const t = prompt("This deletes your account and all your history forever. Type BORRAR to confirm.");
    if (!t || t.trim().toUpperCase() !== "BORRAR") return;
    try {
      await C.borrarCuenta();
      try { localStorage.removeItem("endurace-carrera"); } catch (e) {}
      $("#acc-data-msg").textContent = "Your account and your data have been deleted.";
      setTimeout(() => location.replace("/"), 1500);
    } catch (e) { console.error(e); $("#acc-data-msg").textContent = "Couldn't delete the account. Email me at info@endurace-lab.com and I'll do it."; }
  });

  /* ===== Funciones Pro ===== */
  const candado = (titulo, texto, falso) => `<article class="dcard pro-lock"><p class="eyebrow">${titulo} <span class="pro-badge">PRO</span></p>
    <div class="pro-fake" aria-hidden="true">${falso}</div>
    <div class="pro-veil"><b>Pro only</b><span>${texto}</span><a class="text-link" href="pro">See what LAB PRO includes <span>↗</span></a></div></article>`;

  /* «Tu estado de hoy»: semáforo a partir del último informe guardado */
  function cardEstado(ult) {
    if (!estado.pro) return candado("YOUR STATUS TODAY", "A traffic light that tells you whether to push, hold or rest.",
      `<p class="sem sem-verde"><i></i>Balanced</p><p>Good time for your key session of the week.</p>`);
    if (!ult) return `<article class="dcard dcard-cta"><p class="eyebrow">YOUR STATUS TODAY <span class="pro-badge">PRO</span></p><h3>No data yet</h3><p>Save your first report and I'll tell you every day whether to push or rest.</p><a class="button button-orange" href="laboratorio#informe">Upload my CSV</a></article>`;
    const x = ult.datos || {}, t = x.tsb, r = x.ramp || 0, dias = Math.round((HOY() - diaDe(ult.hasta)) / 864e5);
    if (t == null) return `<article class="dcard"><p class="eyebrow">YOUR STATUS TODAY <span class="pro-badge">PRO</span></p><h3>Load data missing</h3><p>Your latest report doesn't have enough TSS or heart rate to calculate it.</p></article>`;
    const [c, tit, txt] = t < -30 ? ["rojo", "Very high fatigue", "Do 1–2 easy or rest days before your next hard session."]
      : t < -10 ? ["ambar", "Building", "You're building fitness: stick to the plan and look after sleep and food."]
      : t <= 5 ? ["verde", "Balanced", "Good time for your key session of the week."]
      : t <= 25 ? ["azul", "Fresh", "Ideal for racing or doing a test."]
      : ["gris", "Very rested", "If you don't have a race coming up, it's time to build load gradually again."];
    return `<article class="dcard"><p class="eyebrow">YOUR STATUS TODAY <span class="pro-badge">PRO</span></p>
      <p class="sem sem-${c}"><i></i>${tit}</p><p>${txt}</p>
      ${r > 8 ? `<p class="sem-warn">⚠ Your fitness rose ${fmt(r)} points in a week: watch out for overload.</p>` : ""}
      <p class="mute small">Form ${t > 0 ? "+" : ""}${fmt(t, 0)} · based on your report up to ${fecha(ult.hasta)}${dias > 10 ? ` (${dias} days ago: upload a new one to keep it up to date)` : ""}.</p></article>`;
  }

  /* «Tu semana ideal»: carga y horas recomendadas según tu forma, tu frescura y la fase de tu carrera A */
  function cardSemana(ult) {
    if (!estado.pro) return candado("YOUR IDEAL WEEK", "How much load and how many hours you should do this week based on your fitness and your race.",
      `<p class="dbig">380–420<small> TSS</small></p><p>6.5–7 h · 2 key sessions</p>`);
    const x = ult && ult.datos || {};
    if (!ult || x.ctl == null) return `<article class="dcard dcard-cta"><p class="eyebrow">YOUR IDEAL WEEK <span class="pro-badge">PRO</span></p><h3>I need a report</h3><p>Save a report with load (TSS or heart rate) and I'll tell you how much to train each week.</p><a class="button button-orange" href="laboratorio#informe">Upload my CSV</a></article>`;
    const a = futuras().find(c => c.p === "A"), f = a ? fase(HOY(), a) : -1, dias = a ? Math.round((diaDe(a.d) - HOY()) / 864e5) : null;
    /* factor sobre la carga habitual (forma × 7 días) */
    let [lo, hi, nombre, claves, idea] = f === 0 ? [1.03, 1.10, "Base", 1, "Lots of easy volume and one quality session. Build load gradually."]
      : f === 1 ? [1.06, 1.13, "Build", 2, "Two key sessions (threshold and a long one) and the rest easy."]
      : f === 2 ? [1.00, 1.08, "Specific", 2, "Race-pace work and test your nutrition in the long run."]
      : f === 3 ? [0.55, 0.75, "Taper", 1, "Reduce volume but keep some short intensity. Rest and sleep."]
      : [1.00, 1.08, "Maintenance", 1, "No A race coming up: keep consistent with one quality session."];
    if (dias != null && dias >= 0 && dias <= 7) { [lo, hi, nombre, claves, idea] = [0.40, 0.55, "Race week", 1, "Short runs with a few pace changes. Nothing new. Enjoy it!"]; }
    let aviso = "";
    if (x.tsb != null && x.tsb < -25 && f !== 3) { lo = 0.70; hi = 0.80; claves = 0; aviso = "You're carrying a lot of fatigue: this week, recover."; }
    else if ((x.ramp || 0) > 8) { hi = Math.min(hi, 1.0); aviso = "Your fitness rose very fast: don't increase the load this week."; }
    const base = x.ctl * 7, tssh = x.horas_semana > 0 ? (x.ctl * 7) / x.horas_semana : 60;
    const T = [Math.round(base * lo / 5) * 5, Math.round(base * hi / 5) * 5], H = T.map(t => t / Math.max(25, tssh));
    return `<article class="dcard"><p class="eyebrow">YOUR IDEAL WEEK <span class="pro-badge">PRO</span></p><h3>${nombre}${a && f >= 0 ? ` · ${esc(a.n || "your race")}` : ""}</h3>
      <p class="dbig">${T[0]}–${T[1]}<small> TSS</small></p>
      <p><b>${fmt(H[0])}–${fmt(H[1])} h</b> · ${claves ? claves + (claves > 1 ? " key sessions" : " key session") : "no hard sessions"} · ~80% easy</p>
      <p class="mute small">${idea}</p>${aviso ? `<p class="sem-warn">⚠ ${aviso}</p>` : ""}
      <p class="mute small">Calculated from your fitness (${fmt(x.ctl, 0)}) in your latest report. It's a rough guide, not a plan.</p></article>`;
  }

  function pro() { pintarHistPro(); pintarPlan(); pintarUpsell(); pintarEntrenos(); }

  /* Tus entrenos: los que llegan solos de Garmin y los que has subido (lo que usan el informe y los gráficos) */
  async function pintarEntrenos() {
    const el = $("#d-entrenos");
    let e = null, g = 0;
    try { e = await C.entrenosLeer(); } catch (err) { e = null; }
    try { const { count } = await (await C.sb()).from("garmin_actividades").select("summary_id", { count: "exact", head: true }).eq("user_id", estado.u.id); g = count || 0; } catch (err) { g = 0; }
    const subidos = (e && e.n) || 0;
    if (!g && !subidos) {
      el.innerHTML = `<div class="ent-card"><div><b>You have no workouts yet</b><span>Connect your Garmin and they'll arrive on their own after each workout. You can also upload a file with your history.</span></div>
        <div class="save-actions"><a class="button button-orange" href="entrenos#reloj">Connect my Garmin</a><a class="text-link" href="laboratorio#informe">Upload a file</a></div></div>`;
      return;
    }
    const partes = [g ? `${g} from Garmin, arriving on their own` : "", subidos ? `${subidos} uploaded by you${e.desde ? ` (from ${fecha(e.desde)} to ${fecha(e.hasta)})` : ""}` : ""].filter(Boolean).join(" · ");
    el.innerHTML = `<div class="ent-card"><div><b>Your workouts: ${g + subidos}</b><span>${partes}.</span></div>
      <div class="save-actions"><a class="button dash-ghost" href="progreso">See charts</a><a class="button dash-ghost" href="laboratorio#informe">See report</a>${subidos ? `<button class="text-link ent-del" type="button" id="ent-del">Delete uploaded ones</button>` : ""}</div></div><p class="acc-msg" id="ent-msg" aria-live="polite"></p>`;
    if (!subidos) return;
    $("#ent-del").addEventListener("click", async () => {
      if (!confirm(`Delete the ${e.n} workouts you uploaded? Garmin ones and your report history aren't touched.`)) return;
      try { await C.entrenosBorrar(); pintarEntrenos(); } catch (err) { fallo(err, $("#ent-msg")); }
    });
  }

  /* Historial: límite gratis, comparador y PDF */
  function pintarHistPro() {
    const L = estado.lista, el = $("#d-histpro");
    if (!estado.pro) {
      const n = L.length, lim = C.LIMITE_GRATIS;
      el.innerHTML = `<div class="hist-limit"><div><b>${Math.min(n, lim)} of ${lim} reports saved</b><span>Free accounts keep your last ${lim} reports. With Pro, no limit.</span></div><div class="dprog"><i style="width:${Math.min(100, n / lim * 100)}%"></i></div></div>
        <div class="dash-grid">${candado("COMPARADOR", "Put two periods side by side and see what has changed.", `<table><tr><td>Fitness</td><td>39</td><td>54</td></tr><tr><td>Hours/wk</td><td>4.9</td><td>6.5</td></tr><tr><td>Engine</td><td>+2%</td><td>+8%</td></tr></table>`)}
        ${candado("PDF REPORT", "Download your history to keep it or show it to your coach.", `<p>📄 endurace-report.pdf</p>`)}</div>`;
      return;
    }
    if (L.length < 2) { el.innerHTML = `<div class="pro-tools"><button class="button dash-ghost" type="button" id="d-pdf">Download as PDF</button></div>`; pdf(); return; }
    const opt = sel => L.map((r, i) => `<option value="${i}"${i === sel ? " selected" : ""}>${fecha(r.desde)} – ${fecha(r.hasta)}</option>`).join("");
    el.innerHTML = `<article class="pro-tools pro-cmp"><p class="eyebrow">COMPARISON <span class="pro-badge">PRO</span></p><h3>Compare two periods</h3>
      <div class="cmp-sel"><select id="cmp-a" aria-label="Period A">${opt(L.length - 2)}</select><span>vs</span><select id="cmp-b" aria-label="Period B">${opt(L.length - 1)}</select>
      <button class="button dash-ghost" type="button" id="d-pdf">Download as PDF</button></div><div id="cmp-out"></div></article>`;
    const pinta = () => {
      const A = L[+$("#cmp-a").value].datos || {}, B = L[+$("#cmp-b").value].datos || {};
      const ef = (d, t) => ((d.eficiencia || []).find(e => e.t === t) || {}).cambio;
      const filas = [["Workouts", A.entrenos, B.entrenos, 0, 1], ["Hours per week", A.horas_semana, B.horas_semana, 1, 1], ["Kilometres", A.km, B.km, 0, 1],
        ["Fitness (CTL)", A.ctl, B.ctl, 0, 1], ["Fatigue (ATL)", A.atl, B.atl, 0, null], ["Form (TSB)", A.tsb, B.tsb, 0, null],
        ["Low intensity %", A.intensidad && A.intensidad.baja, B.intensidad && B.intensidad.baja, 0, 1],
        ["Running efficiency %", ef(A, "Running"), ef(B, "Running"), 1, 1], ["Cycling efficiency %", ef(A, "Cycling"), ef(B, "Cycling"), 1, 1]].filter(f => f[1] != null || f[2] != null);
      $("#cmp-out").innerHTML = `<div class="scroll"><table class="cmp"><tr><th></th><th>A</th><th>B</th><th>Change</th></tr>${filas.map(([n, a, b, dec, bueno]) => {
        const dlt = a != null && b != null ? b - a : null, cls = dlt == null || Math.abs(dlt) < 1e-9 || bueno == null ? "" : (dlt > 0) === !!bueno ? "up" : "down";
        return `<tr><td>${n}</td><td>${fmt(a, dec)}</td><td>${fmt(b, dec)}</td><td class="${cls}">${dlt == null ? "–" : (dlt > 0 ? "▲ +" : dlt < 0 ? "▼ " : "= ") + fmt(dlt, dec)}</td></tr>`;
      }).join("")}</table></div>`;
    };
    $("#cmp-a").addEventListener("change", pinta); $("#cmp-b").addEventListener("change", pinta); pinta(); pdf();
  }
  function pdf() { const b = $("#d-pdf"); if (b) b.addEventListener("click", () => { tab("historial"); document.body.classList.add("print-hist"); setTimeout(() => { print(); document.body.classList.remove("print-hist"); }, 60); }); }

  /* Ajustes: tu plan */
  const VENTAJAS = ["Your whole plan on your watch, and it adapts if something changes", "Full analysis of every workout", "All your charts, with your whole history", "Your status today: load traffic light", "Your ideal week: load and hours for your race", "Virtual trainer over Bluetooth", "2 years of saved workouts and unlimited history", "Period comparison", "PDF report", "Every new feature as it arrives"];
  function pintarPlan() {
    const el = $("#d-planbox"), am = (estado.u && estado.u.app_metadata) || {}, PG = window.ENDURACE_PAGOS || {};
    const fecha = f => new Date(f).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    if (estado.pro) {
      el.innerHTML = `<h3>Your plan: <span class="pro-badge">PRO</span></h3><div class="plan-estado" id="plan-estado"><small>Loading your subscription…</small></div>
        <ul class="pro-list">${VENTAJAS.map(v => `<li>${v}</li>`).join("")}</ul><p class="acc-msg" id="plan-msg" aria-live="polite"></p>`;
      const box = $("#plan-estado");
      if (am.pro_origen === "prueba") {
        const dias = Math.max(0, Math.ceil((new Date(am.pro_hasta + "T23:59:59") - new Date()) / 864e5));
        box.innerHTML = `<b>LAB PRO trial, free</b><small>You ${dias === 1 ? "1 day left" : `${dias} days left`}: until ${fecha(am.pro_hasta + "T12:00:00")}. After that your account moves to the free plan; nothing is deleted.</small>
          <div class="save-actions" style="margin-top:8px"><a class="button button-orange" href="pro#precios">${PG.visibles ? "Keep LAB PRO" : "See LAB PRO"} <span>↗</span></a></div>`;
        return;
      }
      if (am.pro_origen === "manual") { box.innerHTML = am.pro_hasta ? `<b>LAB PRO gift</b><small>Until ${fecha(am.pro_hasta + "T12:00:00")}.</small>` : `<b>LAB PRO gift</b><small>No end date.</small>`; return; }
      if (!window.Pagos) { box.innerHTML = "<b>LAB PRO active</b>"; return; }
      Pagos.estado().then(r => {
        const s = r && r.suscripcion;
        if (!s) { box.innerHTML = "<b>LAB PRO active</b>"; return; }
        const nombre = { mensual: "Monthly plan · €6.99/month", anual: "Yearly plan · €49/year", fundador: "Founder plan · €29/year" }[s.plan] || "LAB PRO";
        box.innerHTML = `<b>${nombre}</b>` + (s.estado === "past_due" ? `<small class="aviso">The last payment couldn't be charged. Update your card so you don't lose PRO.</small>`
          : s.cancela_al_final ? `<small class="aviso">You've cancelled: you stay PRO until ${fecha(s.renueva)}.</small>` : `<small>Renews on ${fecha(s.renueva)}.</small>`)
          + `<div class="save-actions" style="margin-top:8px"><button class="button button-outline" type="button" id="plan-portal">${s.cancela_al_final ? "Reactivate or manage" : "Manage subscription or cancel"}</button></div>`;
        $("#plan-portal").addEventListener("click", async () => { $("#plan-msg").textContent = "Opening the Stripe portal…"; try { await Pagos.portal(); } catch (e) { $("#plan-msg").textContent = String(e); } });
      }).catch(() => { box.innerHTML = "<b>LAB PRO active</b>"; });
      return;
    }
    el.innerHTML = `<h3>Your plan: Free</h3><p>With <b>LAB PRO</b>${PG.visibles ? "" : " (coming soon)"} you get:</p><ul class="pro-list">${VENTAJAS.map(v => `<li>${v}</li>`).join("")}</ul>
       <div class="save-actions"><a class="button button-orange" href="pro#precios">${PG.visibles ? "Go PRO" : "See LAB PRO"} <span>↗</span></a>${PG.visibles ? "" : `<button class="text-link" type="button" data-interes>${estado.d.interesPro ? "You're on the list ✓" : "Let me know when it's ready"}</button>`}</div><p class="acc-msg" data-interes-msg aria-live="polite"></p>`;
    enganchaInteres(el);
  }
  /* Vuelta de Stripe (?pago=ok): esperar el aviso de Stripe y refrescar la sesión para ver PRO sin salir */
  async function trasPagar() {
    if (new URLSearchParams(location.search).get("pago") !== "ok") return;
    history.replaceState(null, "", location.pathname + location.hash);
    tab("ajustes");
    const el = $("#d-planbox"); el.insertAdjacentHTML("afterbegin", `<p class="plan-estado" id="pago-ok"><b>Thank you! We're activating your LAB PRO…</b><small>It takes a few seconds.</small></p>`);
    const sb = await C.sb();
    for (let i = 0; i < 12; i++) {
      await new Promise(r => setTimeout(r, 2500));
      try { const { data } = await sb.auth.refreshSession(); const u = data && data.user; if (u && C.esPro(u)) { estado.u = u; estado.pro = true; pro(); $("#d-planbox").insertAdjacentHTML("afterbegin", `<p class="plan-estado"><b>You're LAB PRO ✓</b><small>Thanks for supporting ENDURACE LAB.</small></p>`); return; } } catch (e) {}
    }
    const p = $("#pago-ok"); if (p) p.innerHTML = "<b>Your payment is complete.</b><small>If you don't see PRO in a minute, log out and log in again. If it's still the same, write to us at info@endurace-lab.com.</small>";
  }
  function pintarUpsell() {
    const el = $("#d-upsell"), am = (estado.u && estado.u.app_metadata) || {};
    if (estado.pro && am.pro_origen === "prueba") {
      const dias = Math.max(0, Math.ceil((new Date(am.pro_hasta + "T23:59:59") - new Date()) / 864e5));
      el.innerHTML = dias <= 7 ? `<div class="upsell"><div><p class="eyebrow">LAB <span class="pro-badge">PRO</span> · FREE TRIAL</p><h3>${dias === 1 ? "1 day left" : `${dias} days left`} of LAB PRO</h3>
        <p>After that you'll continue on the free plan. Your full charts and the analysis of every workout will become LAB PRO features.</p></div><div class="upsell-a"><a class="button button-orange" href="pro#precios">Keep LAB PRO <span>↗</span></a></div></div>` : "";
      return;
    }
    if (estado.pro) { el.innerHTML = ""; return; }
    const vende = !!(window.ENDURACE_PAGOS || {}).visibles;
    el.innerHTML = vende
      ? `<div class="upsell"><div><p class="eyebrow">LAB <span class="pro-badge">PRO</span> · FROM €4.08 A MONTH</p><h3>Get more out of your data</h3>
      <p>${VENTAJAS.slice(0, 4).join(" · ")}.</p></div><div class="upsell-a"><a class="button button-orange" href="pro#precios">Go PRO <span>↗</span></a></div></div>`
      : `<div class="upsell"><div><p class="eyebrow">LAB <span class="pro-badge">PRO</span> · COMING SOON</p><h3>Get more from your data</h3>
      <p>${VENTAJAS.slice(0, 4).join(" · ")}.</p></div><div class="upsell-a"><a class="button button-orange" href="pro">See LAB PRO <span>↗</span></a><button class="text-link" type="button" data-interes>${estado.d.interesPro ? "You're on the list ✓" : "Let me know when it's ready"}</button><p class="acc-msg" data-interes-msg aria-live="polite"></p></div></div>`;
    enganchaInteres(el);
  }
  /* «Me interesa Pro»: queda apuntado en tu perfil para saber cuánta gente lo quiere */
  function enganchaInteres(el) {
    const b = el.querySelector("[data-interes]"); if (!b) return;
    b.addEventListener("click", async () => {
      if (estado.d.interesPro) return;
      b.disabled = true;
      try { const d = { ...estado.d, interesPro: new Date().toISOString() }; estado.d = await C.guardarDatos(d, estado.d); pintarPlan(); pintarUpsell(); }
      catch (err) { fallo(err, el.querySelector("[data-interes-msg]")); b.disabled = false; }
    });
  }

  /* Conexiones: solo el resumen; se gestionan en Entrenos → Mi reloj */
  async function conex() {
    let iv = false; try { iv = !!localStorage.getItem("endurace-intervals"); } catch (e) {}
    $("#cx-i").innerHTML = iv ? '<em class="si">Connected ✓</em>' : "Not connected";
    let g = null; try { g = window.Garmin ? await Garmin.estado() : null; } catch (e) {}
    $("#cx-g").innerHTML = g && g.conectado ? '<em class="si">Connected ✓</em>' : "Not connected";
    const a = window.Agenda ? await Agenda.estado() : null; if (!a || !a.lista) return;   /* el calendario de tu entrenador (agenda.js) */
    $("#cx-a").parentNode.hidden = false; $("#cx-a").innerHTML = !a.hay ? "Not connected" : a.error ? "Check the link" : '<em class="si">Connected ✓</em>';
  }
  conex();

  iniciar();
})();
