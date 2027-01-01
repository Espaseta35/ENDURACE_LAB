/* Página «Mi cuenta»: acceso sin contraseña e historial de informes. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v, d = 1) => v == null ? "–" : Number(v).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fecha = s => { const [y, m, d] = s.split("-"); return `${+d}/${+m}/${y}`; };
  const PERFIL = { tri: "Triatlón", run: "Running", bike: "Ciclismo", otro: "Resistencia" };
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
    hoy: ["Tu día, en una pantalla", "Con tu cuenta, Hoy te dice qué toca entrenar, cuánto falta para tu carrera y cómo va tu forma."],
    progreso: ["Mira cómo mejoras", "Con tu cuenta guardas cada informe y ves, mes a mes, si tu forma sube y tu motor mejora."],
    entrenos: ["Guarda tu plan y tus ritmos", "Crea tu cuenta y lo tendrás todo en cualquier móvil: tus ritmos, tu carrera y lo que toca hoy."],
    agenda: ["Los entrenos de tu entrenador", "Con tu cuenta gratis verás en tu calendario lo que te manda por TrainingPeaks, con sus notas."],
    rodillo: ["Sube puertos sin salir de casa", "Con tu cuenta usas el rodillo y cada entreno queda guardado en tus gráficos."],
    laboratorio: ["Guarda tus informes", "Crea tu cuenta y cada informe queda guardado para compararlo con el siguiente."],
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
    $("#acc-title").innerHTML = m === "entrar" ? 'ENTRA <span class="orange">EN TU CUENTA</span>' : 'CREA TU <span class="orange">CUENTA GRATIS</span>';
    $("#acc-submit").innerHTML = (m === "entrar" ? "Entrar" : "Crear mi cuenta") + " <span>↗</span>";
    $("#acc-pass").autocomplete = m === "entrar" ? "current-password" : "new-password";
    $("#acc-pass").placeholder = m === "entrar" ? "Tu contraseña" : "Elige una contraseña";
    $("#acc-hint").hidden = m === "entrar";
    $("#acc-news").hidden = m === "entrar";
    let pr = $("#acc-prueba"); if (!pr) { pr = document.createElement("p"); pr.id = "acc-prueba"; pr.className = "acc-prueba"; pr.innerHTML = "Incluye <b>tu primer mes de LAB PRO gratis</b>, sin tarjeta."; $("#acc-title").after(pr); }
    pr.hidden = m === "entrar" || !(window.ENDURACE_PAGOS || {}).mesGratis;
    $("#acc-forgot").hidden = m !== "entrar";
    $("#acc-login-msg").textContent = "";
  }
  $("#tab-entrar").addEventListener("click", () => ponerModo("entrar"));
  $("#tab-crear").addEventListener("click", () => ponerModo("crear"));
  $("#acc-eye").addEventListener("click", e => {
    const i = $("#acc-pass"), ver = i.type === "password";
    i.type = ver ? "text" : "password"; e.currentTarget.textContent = ver ? "Ocultar" : "Ver"; e.currentTarget.setAttribute("aria-pressed", String(ver));
  });

  function fuera() {
    $("#acc-dash").hidden = true; $("#acc-top").hidden = false; $("#acc-recover").hidden = true; $("#acc-login").hidden = false;
    if (C.google) $("#acc-google").hidden = false;
    intro(); const v = $("#acc-ventajas"); if (v) v.hidden = false;
    let ya = false; try { ya = !!localStorage.getItem("endurace-ya-entro"); } catch (e) {}
    if (params.get("modo") === "crear" || (!ya && params.get("modo") !== "entrar")) ponerModo("crear");   /* quien no ha entrado nunca, casi siempre viene a crearla */
    if (errUrl) $("#acc-login-msg").textContent = /expired|invalid/i.test(errUrl) ? "El enlace ha caducado o ya se usó. Pide uno nuevo." : "No se ha podido entrar: " + errUrl;
  }

  const correoOk = v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  $("#acc-form").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("#acc-email").value.trim(), pass = $("#acc-pass").value, msg = $("#acc-login-msg"), btn = $("#acc-submit");
    if (!correoOk(email)) { msg.textContent = "Escribe un correo válido."; $("#acc-email").focus(); return; }
    if (pass.length < (modo === "crear" ? 8 : 1)) { msg.textContent = modo === "crear" ? "La contraseña necesita al menos 8 caracteres." : "Escribe tu contraseña."; $("#acc-pass").focus(); return; }
    btn.disabled = true; msg.textContent = modo === "entrar" ? "Entrando…" : "Creando tu cuenta…";
    try {
      if (modo === "entrar") { await C.entrarPassword(email, pass); msg.textContent = ""; return await iniciar(true); }
      const r = await C.registrar(email, pass, volver, $("#acc-novedades").checked);
      if (r.sesion) { msg.textContent = ""; return await iniciar(true); }
      msg.innerHTML = `<b>¡Cuenta creada!</b> Te he enviado un correo a ${esc(email)} para confirmarla. Ábrelo y ya podrás entrar con tu contraseña.`;
    } catch (err) { fallo(err, msg); }
    finally { btn.disabled = false; }
  });

  $("#acc-forgot").addEventListener("click", async () => {
    const email = $("#acc-email").value.trim(), msg = $("#acc-login-msg");
    if (!correoOk(email)) { msg.textContent = "Escribe arriba tu correo y vuelve a pulsar «¿Has olvidado tu contraseña?»."; $("#acc-email").focus(); return; }
    msg.textContent = "Enviando…";
    try { await C.recuperar(email); msg.innerHTML = `Si existe una cuenta con ${esc(email)}, te llegará un correo para poner una contraseña nueva.`; }
    catch (err) { fallo(err, msg); }
  });

  $("#acc-magic").addEventListener("click", async () => {
    const email = $("#acc-email").value.trim(), msg = $("#acc-login-msg");
    if (!correoOk(email)) { msg.textContent = "Escribe arriba tu correo y vuelve a pulsar el botón."; $("#acc-email").focus(); return; }
    msg.textContent = "Enviando…";
    try { await C.entrarEmail(email, volver, modo === "crear" ? $("#acc-novedades").checked : undefined); msg.innerHTML = `<b>Revisa tu correo.</b> Te he enviado un enlace a ${esc(email)} para entrar. Si no lo ves en un par de minutos, mira en spam.`; }
    catch (err) { fallo(err, msg); }
  });

  $("#acc-google").addEventListener("click", () => C.entrarGoogle(volver).catch(e => { console.error(e); $("#acc-login-msg").textContent = "No se ha podido abrir Google."; }));
  document.querySelectorAll("[data-logout]").forEach(b => b.addEventListener("click", async () => {
    b.disabled = true;
    try { await C.salir(); } catch (e) { console.error(e); }
    try { Object.keys(localStorage).filter(k => /^sb-.+-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    location.replace(location.pathname);
  }));

  /* Contraseña nueva: tras «he olvidado mi contraseña» o desde la cuenta */
  async function nuevaPassword(input, msg, despues) {
    const v = input.value;
    if (v.length < 8) { msg.textContent = "La contraseña necesita al menos 8 caracteres."; input.focus(); return; }
    msg.textContent = "Guardando…";
    try { await C.cambiarPassword(v); input.value = ""; msg.textContent = "Contraseña guardada ✓"; if (despues) despues(); }
    catch (err) { fallo(err, msg); }
  }
  $("#acc-recover-form").addEventListener("submit", e => { e.preventDefault(); nuevaPassword($("#acc-newpass"), $("#acc-recover-msg"), () => setTimeout(async () => { $("#acc-recover").hidden = true; dentro(await C.usuario()); }, 900)); });
  $("#acc-setpass-form").addEventListener("submit", e => { e.preventDefault(); nuevaPassword($("#acc-setpass"), $("#acc-setpass-msg")); });

  /* Si la sesión se pierde (caducada o cerrada desde otro dispositivo), no dejar el panel «zombi» */
  function sesionCerrada() {
    if ($("#acc-dash").hidden) return;
    C.salir().catch(() => {});
    fuera();
    $("#acc-login-msg").textContent = "Tu sesión se ha cerrado. Vuelve a entrar para continuar donde lo dejaste.";
    scrollTo({ top: 0, behavior: "smooth" });
  }
  function fallo(err, el) {
    console.error(err);
    if (C.sesionPerdida(err) && !$("#acc-dash").hidden) { sesionCerrada(); return; }
    const m = C.mensaje(err);
    el.textContent = m + (err && err.message && m.startsWith("Algo") ? " (" + err.message + ")" : "");
  }
  C.alCambiar(ev => { if (ev === "SIGNED_OUT") sesionCerrada(); }).catch(() => {});
  /* Al volver a la pestaña (p. ej. tras horas en segundo plano), comprobar que la sesión sigue viva */
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || $("#acc-dash").hidden) return;
    try { const c = await C.sb(); const { data, error } = await c.auth.getUser(); if (error || !data.user) sesionCerrada(); } catch (e) {}
  });

  /* ===== Panel personal ===== */
  const DEP = { tri: "Triatlón", run: "Running", bike: "Ciclismo", otro: "Resistencia" };
  const DIST = { corta: "5K–10K", media: "media maratón", maraton: "maratón", h70: "medio Ironman", im: "Ironman" };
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
    catch (e) { console.error(e); $("#acc-list").innerHTML = `<p class="need">No he podido cargar tu historial. Recarga la página en un momento.</p>`; }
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
    $("#d-hola").innerHTML = `HOLA${nombre ? ", " + esc(nombre.toUpperCase()) : ""}<span class="orange">.</span>`;
    const bits = [DEP[d.deporte], d.objetivo].filter(Boolean).map(esc);
    $("#d-sub").innerHTML = bits.length ? bits.join(" · ") : `Completa <a href="#datos" data-goto="datos">tus datos</a> para personalizar tu panel.`;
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
      a.querySelector("span").textContent = "Mi cuenta";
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
        dlg.className = "rc"; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", "Encuadra tu foto");
        dlg.innerHTML = `<div class="rc-box"><h3>Encuadra tu foto</h3><p>Arrastra la imagen y usa el zoom para elegir qué se ve en el círculo.</p>
          <div class="rc-vista" style="width:${V}px;height:${V}px"><img src="${url}" alt="" draggable="false"><i class="rc-circ"></i></div>
          <label class="rc-zoom"><span>−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span>+</span></label>
          <div class="rc-acc"><button type="button" class="button dash-ghost" data-rc="no">Cancelar</button><button type="button" class="button button-orange" data-rc="si">Guardar foto</button></div></div>`;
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
    if (file.size > 15e6) { msg.textContent = "La imagen es demasiado grande (máximo 15 MB)."; return; }
    try {
      const foto = await recortar(file);
      if (!foto) { msg.textContent = ""; return; }
      msg.textContent = "Guardando…";
      await C.guardarFoto(foto);
      estado.perfil = { ...(estado.perfil || {}), foto }; pintarAvatar(); msg.textContent = "Foto guardada ✓";
    } catch (err) {
      if (C.sesionPerdida(err)) { fallo(err, msg); return; }
      console.error(err);
      msg.textContent = err.message === "no-imagen" ? "Ese archivo no es una imagen válida." : /foto|column/i.test(err.message || "") ? "La foto todavía no está activada en el servidor." : C.mensaje(err);
    }
  });
  $("#d-photo-del").addEventListener("click", async () => {
    const msg = $("#d-photo-msg");
    try { await C.guardarFoto(null); estado.perfil = { ...(estado.perfil || {}), foto: null }; pintarAvatar(); msg.textContent = "Foto quitada."; }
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
      C1.push(dias >= 0 ? `<article class="dcard dcard-race"><p class="eyebrow">TU CARRERA</p><h3>${esc(c.n || "Tu " + (DIST[c.k] || "carrera"))}</h3>
        <p class="dbig">${dias === 0 ? "¡HOY!" : dias >= 14 ? Math.floor(dias / 7) + "<small> semanas</small>" : dias + "<small> días</small>"}</p><p class="mute">${fecha(c.d)}${dias > 0 ? ` · faltan ${dias} días` : ""}</p>
        <a class="text-link" href="${dias > 0 ? enlacePlan(c) : "#calendario"}"${dias > 0 ? "" : ' data-goto="calendario"'}>${dias > 0 ? (conPlan(c) ? "Ver mi plan" : "Hacer mi plan hasta ese día") : "Ver mis objetivos"} <span>↗</span></a></article>`
        : `<article class="dcard"><p class="eyebrow">TU CARRERA</p><h3>${esc(c.n || "Tu carrera")}</h3><p>Fue el ${fecha(c.d)}. ¿Cuál es la siguiente?</p><a class="text-link" href="#datos" data-goto="calendario">Añadir otra carrera <span>↗</span></a></article>`);
    } else C1.push(`<article class="dcard dcard-cta"><p class="eyebrow">TU CARRERA</p><h3>¿Cuál es tu objetivo?</h3><p>Añade tu carrera y verás cuántas semanas faltan y qué toca entrenar.</p><a class="button button-orange" href="#calendario" data-goto="calendario">Añadir mi carrera</a></article>`);
    /* Último informe */
    if (ult) {
      const x = ult.datos || {}, ef = (x.eficiencia || [])[0];
      C1.push(`<article class="dcard"><p class="eyebrow">TU ÚLTIMO INFORME</p><h3>${fecha(ult.desde)} – ${fecha(ult.hasta)}</h3>
        <div class="dstats"><div><b>${fmt(x.ctl, 0)}</b>forma</div><div><b>${x.tsb == null ? "–" : (x.tsb > 0 ? "+" : "") + fmt(x.tsb, 0)}</b>frescura</div><div><b>${ef ? (ef.cambio >= 0 ? "+" : "") + fmt(ef.cambio, 0) + "%" : "–"}</b>motor</div></div>
        <a class="text-link" href="#historial" data-goto="historial">Ver mi evolución <span>↗</span></a></article>`);
    } else C1.push(`<article class="dcard dcard-cta"><p class="eyebrow">TU PRIMER INFORME</p><h3>Aún no tienes informe</h3><p>Hazlo con tus entrenos de Garmin o con un archivo, y verás cómo cambia tu forma.</p><a class="text-link" href="laboratorio#informe">Ver mi informe <span>↗</span></a></article>`);
    /* Estado de hoy y semana ideal (Pro) */
    if (estado.pro) C1.push(cardEstado(ult), cardSemana(ult));
    /* Zonas personales */
    const z = [];
    if (d.fcmax && d.fcrep) { const a = +d.fcrep, b = +d.fcmax; z.push(["Pulso Z2", `${Math.round(a + .6 * (b - a))}–${Math.round(a + .7 * (b - a))}`, "ppm"]); }
    const rt = seg(d.umbral); if (rt) z.push(["Ritmo Z2", `${mmss(rt * 1.29)}–${mmss(rt * 1.14)}`, "/km"]);
    if (+d.ftp) z.push(["Bici Z2", `${Math.round(d.ftp * .56)}–${Math.round(d.ftp * .75)}`, "W"]);
    const t10 = seg(d.m10k); if (t10) z.push(["Maratón estimado", mmss(t10 * Math.pow(4.2195, 1.06)), ""]);
    if (t10) { const t = t10 / 60, v = 10000 / t, vd = (-4.6 + .182258 * v + .000104 * v * v) / (.8 + .1894393 * Math.exp(-.012778 * t) + .2989558 * Math.exp(-.1932605 * t)); z.push(["VO2máx estimado", vd.toFixed(1).replace(".", ","), "ml/kg/min"]); }
    const tn = seg(d.nado); if (t10 && tn && +d.vbici) z.push(["Half estimado", mmss(tn * 19 + 90 / (d.vbici * .95) * 3600 + t10 * Math.pow(2.10975, 1.06) * 1.10 + 360), ""]);
    C1.push(z.length ? `<article class="dcard"><p class="eyebrow">TUS NÚMEROS</p><h3>Tu rodaje y tus marcas</h3><ul class="dzones">${z.map(r => `<li><span>${r[0]}</span><b>${r[1]}<small> ${r[2]}</small></b></li>`).join("")}</ul><a class="text-link" href="laboratorio#zonas">Ver todas tus zonas <span>↗</span></a></article>`
      : "");   /* sin datos lo pide ya la tarjeta de tu perfil */
    /* Perfil completado */
    const NOMBRES = { nombre: "tu nombre", deporte: "tu deporte", objetivo: "tu objetivo", peso: "tu peso", fcmax: "tu pulso máximo", fcrep: "tu pulso en reposo", umbral: "tu ritmo umbral", ftp: "tu FTP", m10k: "tu mejor 10K" };
    const campos = Object.keys(NOMBRES), faltan = campos.filter(k => !d[k]).map(k => NOMBRES[k]), sinCarrera = !carreras().length;
    const hechos = campos.length - faltan.length + (sinCarrera ? 0 : 1), pct = Math.round(hechos / (campos.length + 1) * 100);
    if (pct < 100) {
      const lista = [...faltan, ...(sinCarrera ? ["una carrera en Objetivos"] : [])];
      const txt = lista.length === 1 ? lista[0] : lista.slice(0, -1).join(", ") + " y " + lista[lista.length - 1];
      const ir = faltan.length ? "datos" : "calendario";
      C1.push(`<article class="dcard"><p class="eyebrow">TU PERFIL</p><h3>Completado al ${pct} %</h3><div class="dprog"><i style="width:${pct}%"></i></div><p class="mute">Te falta ${txt}. Con tus datos, las calculadoras y el análisis de tus entrenos se ajustan a ti.</p><a class="text-link" href="#${ir}" data-goto="${ir}">${faltan.length ? "Completar mis datos" : "Añadir una carrera"} <span>↗</span></a></article>`);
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
  const NFASE = ["Base", "Desarrollo", "Específico", "Puesta a punto"];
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
    const nm = mesVisto.toLocaleDateString("es-ES", { month: "long" });
    $("#cal-mes").textContent = nm[0].toUpperCase() + nm.slice(1) + " " + y;
    const porDia = {}; carreras().forEach(c => { (porDia[c.d] = porDia[c.d] || []).push(c); });
    const ini = new Date(y, m, 1), off = (ini.getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate();
    let h = ["L", "M", "X", "J", "V", "S", "D"].map(x => `<span class="cal-dow" role="columnheader">${x}</span>`).join("");
    for (let i = 0; i < off; i++) h += `<span class="cal-day out"></span>`;
    for (let n = 1; n <= dias; n++) {
      const dt = new Date(y, m, n), key = `${y}-${String(m + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`, ev = porDia[key] || [], f = fase(dt, sigA);
      const cls = ["cal-day", f >= 0 ? "ph" + f : "", +dt === +hoy ? "today" : "", ev.length ? "race prio-" + ev[0].p : ""].filter(Boolean).join(" ");
      const tit = ev.map(c => `${c.p} · ${c.n || DIST[c.k] || "Carrera"}`).join(" / ") || (f >= 0 ? NFASE[f] : "");
      h += `<span class="${cls}" role="gridcell"${tit ? ` title="${esc(tit)}"` : ""}><em>${n}</em>${ev.map(c => `<i class="cal-ev prio-${c.p}">${esc(c.n || DIST[c.k] || "Carrera")}</i>`).join("")}</span>`;
    }
    $("#cal-grid").innerHTML = h;
    $("#cal-legend").innerHTML = (sigA ? NFASE.map((x, i) => `<span><i class="ph${i}"></i>${x}</span>`).join("") + `<span class="mute">hasta ${esc(sigA.n || "tu carrera A")}</span>` : `<span class="mute">Añade una carrera A y verás aquí tus fases de entrenamiento.</span>`) ;
    listaObjetivos();
  }
  $("#cal-prev").addEventListener("click", () => { mesVisto.setMonth(mesVisto.getMonth() - 1); calendario(); });
  $("#cal-next").addEventListener("click", () => { mesVisto.setMonth(mesVisto.getMonth() + 1); calendario(); });
  $("#cal-hoy").addEventListener("click", () => { mesVisto = null; calendario(); });

  let editando = -1;
  function listaObjetivos() {
    const L = ordenadas(), hoy = HOY();
    $("#obj-ics").hidden = !L.length;
    if (!L.length) { $("#obj-list").innerHTML = `<p class="mute">Aún no tienes objetivos. Añade tu primera carrera aquí debajo.</p>`; return; }
    $("#obj-list").innerHTML = L.map(c => {
      const dd = Math.round((diaDe(c.d) - hoy) / 864e5), idx = carreras().indexOf(c);
      const falta = dd < 0 ? "Hecha" : dd === 0 ? "¡Hoy!" : dd >= 14 ? `Faltan ${Math.floor(dd / 7)} semanas` : `Faltan ${dd} días`;
      return `<article class="obj${dd < 0 ? " past" : ""}"><span class="obj-p prio-${c.p}">${c.p}</span>
        <div class="obj-t"><b>${esc(c.n || "Carrera")}</b><span>${fecha(c.d)} · ${esc(DIST[c.k] || "otra distancia")} · ${falta}</span></div>
        <div class="obj-a">${dd > 0 ? `<a class="obj-pl" href="${enlacePlan(c)}">${conPlan(c) ? "Ver mi plan" : "Hacer mi plan"}</a>` : ""}<button type="button" class="obj-ver" data-i="${idx}" aria-label="Ver en el calendario">Ver</button><button type="button" class="obj-ed" data-i="${idx}">Editar</button><button type="button" class="obj-x" data-i="${idx}" aria-label="Borrar ${esc(c.n || "carrera")}">×</button></div></article>`;
    }).join("");
    $("#obj-list").querySelectorAll(".obj-ver").forEach(b => b.addEventListener("click", () => { const c = carreras()[+b.dataset.i]; const t = diaDe(c.d); mesVisto = new Date(t.getFullYear(), t.getMonth(), 1); calendario(); }));
    $("#obj-list").querySelectorAll(".obj-ed").forEach(b => b.addEventListener("click", () => {
      const c = carreras()[+b.dataset.i], f = $("#obj-form"); editando = +b.dataset.i;
      f.n.value = c.n || ""; f.d.value = c.d; f.k.value = c.k || "maraton"; f.querySelector(`input[name=p][value="${c.p || "A"}"]`).checked = true;
      $("#obj-form-t").textContent = "Editar objetivo"; $("#obj-submit").textContent = "Guardar cambios"; $("#obj-cancel").hidden = false; f.n.focus();
    }));
    $("#obj-list").querySelectorAll(".obj-x").forEach(b => b.addEventListener("click", async () => {
      const c = carreras()[+b.dataset.i]; if (!c) return;
      if (!confirm(`¿Borrar «${c.n || "esta carrera"}» de tus objetivos?`)) return;
      const lista = carreras().filter((_, i) => i !== +b.dataset.i);
      try { await guardarCarreras(lista); $("#obj-msg").textContent = "Objetivo borrado."; } catch (e) { fallo(e, $("#obj-msg")); }
    }));
  }
  function limpiarObjetivo() {
    const f = $("#obj-form"); f.reset(); editando = -1;
    $("#obj-form-t").textContent = "Añadir objetivo"; $("#obj-submit").textContent = "Añadir"; $("#obj-cancel").hidden = true;
  }
  $("#obj-cancel").addEventListener("click", () => { limpiarObjetivo(); $("#obj-msg").textContent = ""; });
  $("#obj-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = $("#obj-msg"), btn = $("#obj-submit");
    const c = { n: f.n.value.trim(), d: f.d.value, k: f.k.value, p: (f.querySelector("input[name=p]:checked") || {}).value || "A" };
    if (!c.n) { msg.textContent = "Ponle un nombre a la carrera."; f.n.focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.d)) { msg.textContent = "Elige la fecha de la carrera."; f.d.focus(); return; }
    const lista = carreras().slice();
    if (editando >= 0) lista[editando] = c; else lista.push(c);
    btn.disabled = true; msg.textContent = "Guardando…";
    try {
      await guardarCarreras(lista);
      const t = diaDe(c.d); mesVisto = new Date(t.getFullYear(), t.getMonth(), 1); calendario();
      msg.textContent = editando >= 0 ? "Cambios guardados ✓" : "Objetivo añadido ✓"; limpiarObjetivo();
    } catch (err) { fallo(err, msg); }
    btn.disabled = false;
  });

  /* Exportar a Google Calendar / Apple Calendar (.ics) */
  $("#obj-ics").addEventListener("click", () => {
    const f = s => s.replace(/-/g, ""), sig = s => { const t = diaDe(s); t.setDate(t.getDate() + 1); return `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, "0")}${String(t.getDate()).padStart(2, "0")}`; };
    const txt = s => String(s).replace(/[\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
    const ev = ordenadas().map((c, i) => ["BEGIN:VEVENT", `UID:endurace-${f(c.d)}-${i}@endurace-lab.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${f(c.d)}`, `DTEND;VALUE=DATE:${sig(c.d)}`, `SUMMARY:${txt("🏁 " + (c.n || "Carrera") + " (" + c.p + ")")}`,
      `DESCRIPTION:${txt("Objetivo " + c.p + " · " + (DIST[c.k] || "carrera") + ". Tu panel: https://www.endurace-lab.com/mi-cuenta")}`, "END:VEVENT"].join("\r\n"));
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
    const mal = [["peso", "el peso (30–150 kg)"], ["fcmax", "el pulso máximo (140–220)"], ["fcrep", "el pulso en reposo (30–90)"], ["ftp", "el FTP (80–500 W)"], ["vbici", "la velocidad en bici (15–50 km/h)"]].find(([k]) => d[k] === null);
    if (mal) { msg.textContent = `Revisa ${mal[1]}.`; f[mal[0]].focus(); return; }
    if (d.umbral && !(seg(d.umbral) >= 120 && seg(d.umbral) <= 600)) { msg.textContent = "El ritmo umbral no parece correcto: escríbelo en minutos y segundos por km, por ejemplo 4:10."; f.umbral.focus(); return; }
    if (d.m10k && !(seg(d.m10k) >= 1500 && seg(d.m10k) <= 6000)) { msg.textContent = "La marca de 10K no parece correcta: escríbela como 45:00 (entre 25 y 100 minutos)."; f.m10k.focus(); return; }
    if (d.nado && !(seg(d.nado) >= 60 && seg(d.nado) <= 240)) { msg.textContent = "El ritmo de natación no parece correcto: escríbelo en minutos y segundos por 100 m, por ejemplo 1:55."; f.nado.focus(); return; }
    if (d.fcmax && d.fcrep && d.fcmax - d.fcrep < 40) { msg.textContent = "El pulso máximo tiene que ser bastante mayor que el de reposo."; f.fcmax.focus(); return; }
    Object.keys(d).forEach(k => { if (d[k] === "" || d[k] === undefined) delete d[k]; });
    btn.disabled = true; msg.textContent = "Guardando…";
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
      msg.textContent = raro ? `Guardado ✓ Pero tu 10K y tu ritmo umbral no cuadran: con un 10K en ${raro.diez}, tu umbral estaría en ${raro.um} /km.` : "Guardado ✓ Ya puedes usar las calculadoras con tus valores.";
      revisar();
      if (!$("#d-welcome").hidden) { $("#d-welcome").hidden = true; setTimeout(() => { tab("resumen"); scrollTo({ top: 0, behavior: "smooth" }); }, 900); }
    } catch (err) { fallo(err, msg); }
    btn.disabled = false;
  });

  /* Evolución de la forma (CTL) y de la eficiencia entre informes */
  function pintarTendencia(L) {
    const P = L.filter(r => r.datos && r.datos.ctl != null);
    if (P.length < 2) { $("#acc-trend").innerHTML = L.length === 1 ? `<p class="mute">Cuando guardes tu segundo informe verás aquí cómo evoluciona tu forma.</p>` : ""; return; }
    const W = 900, H = 180, L0 = 40, vals = P.map(r => r.datos.ctl), lo = Math.min(...vals) * .9, hi = Math.max(...vals) * 1.08 || 1;
    const x = i => L0 + i * (W - L0 - 20) / (P.length - 1), y = v => H - (v - lo) / (hi - lo || 1) * H;
    let svg = `<svg class="fit" viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="Evolución de tu forma entre informes"><line class="axis" x1="${L0}" x2="${W}" y1="${H}" y2="${H}"/>`;
    svg += `<polyline class="ln-ctl" points="${P.map((r, i) => `${x(i).toFixed(1)},${y(r.datos.ctl).toFixed(1)}`).join(" ")}"/>`;
    P.forEach((r, i) => { svg += `<circle class="efdot" cx="${x(i).toFixed(1)}" cy="${y(r.datos.ctl).toFixed(1)}" r="5"><title>${fecha(r.hasta)}: forma ${fmt(r.datos.ctl, 0)}</title></circle><text x="${x(i) - 18}" y="${H + 22}">${fecha(r.hasta).slice(0, -5)}</text>`; });
    svg += `<text x="0" y="12">${fmt(hi, 0)}</text><text x="0" y="${H}">${fmt(lo, 0)}</text></svg>`;
    const a = P[0].datos.ctl, b = P[P.length - 1].datos.ctl, d = b - a;
    $("#acc-trend").innerHTML = `<article class="block"><p class="eyebrow">EVOLUCIÓN</p><h3>Tu forma (CTL) informe a informe</h3>
      <div class="stats"><div><b>${fmt(a, 0)}</b>primer informe</div><div><b>${fmt(b, 0)}</b>último informe</div><div><b>${d >= 0 ? "+" : ""}${fmt(d, 0)}</b>${d >= 0 ? "puntos ganados" : "puntos perdidos"}</div></div>
      <div class="scroll">${svg}</div></article>`;
  }

  function pintarLista(L) {
    $("#acc-list").innerHTML = [...L].reverse().map(r => {
      const d = r.datos || {}, it = d.intensidad, ef = (d.eficiencia || []).map(e => `${e.t}: ${e.cambio >= 0 ? "+" : ""}${fmt(e.cambio)} %`).join(" · ");
      return `<article class="acc-item" data-id="${r.id}">
        <div class="acc-item-head"><div><p class="eyebrow">${esc(PERFIL[r.perfil] || r.perfil)}</p><h3>${fecha(r.desde)} – ${fecha(r.hasta)}</h3></div>
        <button class="acc-x" type="button" aria-label="Borrar este informe">Borrar</button></div>
        <div class="stats"><div><b>${d.entrenos ?? "–"}</b>entrenos</div><div><b>${fmt(d.horas_semana)}</b>h por semana</div><div><b>${fmt(d.ctl, 0)}</b>forma (CTL)</div><div><b>${d.tsb == null ? "–" : (d.tsb > 0 ? "+" : "") + fmt(d.tsb, 0)}</b>frescura</div></div>
        <p class="small mute">${it ? `Intensidad: ${fmt(it.baja, 0)} % baja · ${fmt(it.media, 0)} % media · ${fmt(it.alta, 0)} % alta. ` : ""}${ef ? `Eficiencia: ${esc(ef)}.` : ""}</p>
      </article>`;
    }).join("");
    $("#acc-list").querySelectorAll(".acc-x").forEach(b => b.addEventListener("click", async () => {
      const art = b.closest(".acc-item");
      if (!confirm("¿Borrar este informe de tu historial?")) return;
      b.disabled = true;
      try { await C.borrarInforme(+art.dataset.id); estado.lista = await C.informes(); $("#acc-empty").hidden = estado.lista.length > 0; pintarTendencia(estado.lista); pintarLista(estado.lista); tarjetas(); pro(); }
      catch (e) { console.error(e); b.disabled = false; alert("No se ha podido borrar. Inténtalo de nuevo."); }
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
    } catch (e) { console.error(e); $("#acc-data-msg").textContent = "No se han podido descargar tus datos."; }
  });

  $("#acc-entrenos-del").addEventListener("click", async () => {
    if (!confirm("¿Borrar los entrenos que has subido con archivos? Las actividades de Garmin y tu historial de informes no se tocan.")) return;
    try { await C.entrenosBorrar(); $("#acc-data-msg").textContent = "Los entrenos subidos se han borrado. Lo de Garmin sigue igual."; pintarEntrenos(); }
    catch (e) { fallo(e, $("#acc-data-msg")); }
  });
  $("#acc-garmin-del").addEventListener("click", async () => {
    if (!confirm("¿Borrar las actividades que han llegado de Garmin? Tus archivos y tus entrenos del rodillo no se tocan, y Garmin sigue conectado: las próximas actividades seguirán llegando.")) return;
    try {
      const { error } = await (await C.sb()).from("garmin_actividades").delete().eq("user_id", estado.u.id).not("summary_id", "like", "rodillo-%");
      if (error) throw error;
      $("#acc-data-msg").textContent = "Las actividades de Garmin se han borrado. Tus archivos siguen igual."; pintarEntrenos();
    } catch (e) { fallo(e, $("#acc-data-msg")); }
  });
  $("#acc-delete").addEventListener("click", async () => {
    const t = prompt("Esto borra tu cuenta y todo tu historial para siempre. Escribe BORRAR para confirmarlo.");
    if (!t || t.trim().toUpperCase() !== "BORRAR") return;
    try {
      await C.borrarCuenta();
      try { localStorage.removeItem("endurace-carrera"); } catch (e) {}
      $("#acc-data-msg").textContent = "Tu cuenta y tus datos se han borrado.";
      setTimeout(() => location.replace("/"), 1500);
    } catch (e) { console.error(e); $("#acc-data-msg").textContent = "No se ha podido borrar la cuenta. Escríbeme a info@endurace-lab.com y lo hago yo."; }
  });

  /* ===== Funciones Pro ===== */
  const candado = (titulo, texto, falso) => `<article class="dcard pro-lock"><p class="eyebrow">${titulo} <span class="pro-badge">PRO</span></p>
    <div class="pro-fake" aria-hidden="true">${falso}</div>
    <div class="pro-veil"><b>Solo para Pro</b><span>${texto}</span><a class="text-link" href="pro">Ver qué incluye LAB PRO <span>↗</span></a></div></article>`;

  /* «Tu estado de hoy»: semáforo a partir del último informe guardado */
  function cardEstado(ult) {
    if (!estado.pro) return candado("TU ESTADO DE HOY", "Un semáforo que te dice si toca apretar, mantener o descansar.",
      `<p class="sem sem-verde"><i></i>Equilibrado</p><p>Buen momento para tu sesión clave de la semana.</p>`);
    if (!ult) return `<article class="dcard dcard-cta"><p class="eyebrow">TU ESTADO DE HOY <span class="pro-badge">PRO</span></p><h3>Sin datos aún</h3><p>Guarda tu primer informe y te diré cada día si toca apretar o descansar.</p><a class="button button-orange" href="laboratorio#informe">Subir mi CSV</a></article>`;
    const x = ult.datos || {}, t = x.tsb, r = x.ramp || 0, dias = Math.round((HOY() - diaDe(ult.hasta)) / 864e5);
    if (t == null) return `<article class="dcard"><p class="eyebrow">TU ESTADO DE HOY <span class="pro-badge">PRO</span></p><h3>Faltan datos de carga</h3><p>Tu último informe no tiene TSS ni pulso suficiente para calcularlo.</p></article>`;
    const [c, tit, txt] = t < -30 ? ["rojo", "Fatiga muy alta", "Haz 1–2 días suaves o de descanso antes de la próxima sesión dura."]
      : t < -10 ? ["ambar", "Cargando", "Estás construyendo forma: mantén el plan y cuida sueño y comida."]
      : t <= 5 ? ["verde", "Equilibrado", "Buen momento para tu sesión clave de la semana."]
      : t <= 25 ? ["azul", "Fresco", "Ideal para competir o hacer un test."]
      : ["gris", "Muy descansado", "Si no tienes carrera cerca, toca volver a cargar poco a poco."];
    return `<article class="dcard"><p class="eyebrow">TU ESTADO DE HOY <span class="pro-badge">PRO</span></p>
      <p class="sem sem-${c}"><i></i>${tit}</p><p>${txt}</p>
      ${r > 8 ? `<p class="sem-warn">⚠ Tu forma subió ${fmt(r)} puntos en una semana: vigila la sobrecarga.</p>` : ""}
      <p class="mute small">Frescura ${t > 0 ? "+" : ""}${fmt(t, 0)} · según tu informe hasta el ${fecha(ult.hasta)}${dias > 10 ? ` (hace ${dias} días: sube uno nuevo para tenerlo al día)` : ""}.</p></article>`;
  }

  /* «Tu semana ideal»: carga y horas recomendadas según tu forma, tu frescura y la fase de tu carrera A */
  function cardSemana(ult) {
    if (!estado.pro) return candado("TU SEMANA IDEAL", "Cuánta carga y cuántas horas te tocan esta semana según tu forma y tu carrera.",
      `<p class="dbig">380–420<small> TSS</small></p><p>6,5–7 h · 2 sesiones clave</p>`);
    const x = ult && ult.datos || {};
    if (!ult || x.ctl == null) return `<article class="dcard dcard-cta"><p class="eyebrow">TU SEMANA IDEAL <span class="pro-badge">PRO</span></p><h3>Necesito un informe</h3><p>Guarda un informe con carga (TSS o pulso) y te diré cuánto entrenar cada semana.</p><a class="button button-orange" href="laboratorio#informe">Subir mi CSV</a></article>`;
    const a = futuras().find(c => c.p === "A"), f = a ? fase(HOY(), a) : -1, dias = a ? Math.round((diaDe(a.d) - HOY()) / 864e5) : null;
    /* factor sobre la carga habitual (forma × 7 días) */
    let [lo, hi, nombre, claves, idea] = f === 0 ? [1.03, 1.10, "Base", 1, "Mucho volumen suave y una sesión de calidad. Sube la carga poco a poco."]
      : f === 1 ? [1.06, 1.13, "Desarrollo", 2, "Dos sesiones clave (umbral y una larga) y el resto suave."]
      : f === 2 ? [1.00, 1.08, "Específico", 2, "Trabajo a ritmo de carrera y prueba tu nutrición en la tirada larga."]
      : f === 3 ? [0.55, 0.75, "Puesta a punto", 1, "Baja el volumen pero mantén algo de intensidad corta. Descansa y duerme."]
      : [1.00, 1.08, "Mantenimiento", 1, "Sin carrera A cerca: mantén la constancia y una sesión de calidad."];
    if (dias != null && dias >= 0 && dias <= 7) { [lo, hi, nombre, claves, idea] = [0.40, 0.55, "Semana de carrera", 1, "Rodajes cortos con algún cambio de ritmo. Nada nuevo. ¡A disfrutar!"]; }
    let aviso = "";
    if (x.tsb != null && x.tsb < -25 && f !== 3) { lo = 0.70; hi = 0.80; claves = 0; aviso = "Vienes con mucha fatiga: esta semana, descarga."; }
    else if ((x.ramp || 0) > 8) { hi = Math.min(hi, 1.0); aviso = "Tu forma subió muy rápido: no aumentes la carga esta semana."; }
    const base = x.ctl * 7, tssh = x.horas_semana > 0 ? (x.ctl * 7) / x.horas_semana : 60;
    const T = [Math.round(base * lo / 5) * 5, Math.round(base * hi / 5) * 5], H = T.map(t => t / Math.max(25, tssh));
    return `<article class="dcard"><p class="eyebrow">TU SEMANA IDEAL <span class="pro-badge">PRO</span></p><h3>${nombre}${a && f >= 0 ? ` · ${esc(a.n || "tu carrera")}` : ""}</h3>
      <p class="dbig">${T[0]}–${T[1]}<small> TSS</small></p>
      <p><b>${fmt(H[0])}–${fmt(H[1])} h</b> · ${claves ? claves + (claves > 1 ? " sesiones clave" : " sesión clave") : "sin sesiones duras"} · ~80 % suave</p>
      <p class="mute small">${idea}</p>${aviso ? `<p class="sem-warn">⚠ ${aviso}</p>` : ""}
      <p class="mute small">Calculado con tu forma (${fmt(x.ctl, 0)}) de tu último informe. Es una guía orientativa, no un plan.</p></article>`;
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
      el.innerHTML = `<div class="ent-card"><div><b>Aún no tienes entrenos</b><span>Conecta tu Garmin y llegarán solos después de cada entreno. También puedes subir un archivo con tu historial.</span></div>
        <div class="save-actions"><a class="button button-orange" href="entrenos#reloj">Conectar mi Garmin</a><a class="text-link" href="laboratorio#informe">Subir un archivo</a></div></div>`;
      return;
    }
    const partes = [g ? `${g} de Garmin, llegan solos` : "", subidos ? `${subidos} subidos por ti${e.desde ? ` (del ${fecha(e.desde)} al ${fecha(e.hasta)})` : ""}` : ""].filter(Boolean).join(" · ");
    el.innerHTML = `<div class="ent-card"><div><b>Tus entrenos: ${g + subidos}</b><span>${partes}.</span></div>
      <div class="save-actions"><a class="button dash-ghost" href="progreso">Ver gráficos</a><a class="button dash-ghost" href="laboratorio#informe">Ver informe</a>${subidos ? `<button class="text-link ent-del" type="button" id="ent-del">Borrar los subidos</button>` : ""}</div></div><p class="acc-msg" id="ent-msg" aria-live="polite"></p>`;
    if (!subidos) return;
    $("#ent-del").addEventListener("click", async () => {
      if (!confirm(`¿Borrar los ${e.n} entrenos que subiste? Los de Garmin y tu historial de informes no se tocan.`)) return;
      try { await C.entrenosBorrar(); pintarEntrenos(); } catch (err) { fallo(err, $("#ent-msg")); }
    });
  }

  /* Historial: límite gratis, comparador y PDF */
  function pintarHistPro() {
    const L = estado.lista, el = $("#d-histpro");
    if (!estado.pro) {
      const n = L.length, lim = C.LIMITE_GRATIS;
      el.innerHTML = `<div class="hist-limit"><div><b>${Math.min(n, lim)} de ${lim} informes guardados</b><span>Las cuentas gratis guardan tus ${lim} últimos informes. Con Pro, sin límite.</span></div><div class="dprog"><i style="width:${Math.min(100, n / lim * 100)}%"></i></div></div>
        <div class="dash-grid">${candado("COMPARADOR", "Pon dos periodos lado a lado y mira qué ha cambiado.", `<table><tr><td>Forma</td><td>39</td><td>54</td></tr><tr><td>Horas/sem</td><td>4,9</td><td>6,5</td></tr><tr><td>Motor</td><td>+2 %</td><td>+8 %</td></tr></table>`)}
        ${candado("INFORME EN PDF", "Descarga tu historial para guardarlo o enseñárselo a tu entrenador.", `<p>📄 endurace-informe.pdf</p>`)}</div>`;
      return;
    }
    if (L.length < 2) { el.innerHTML = `<div class="pro-tools"><button class="button dash-ghost" type="button" id="d-pdf">Descargar en PDF</button></div>`; pdf(); return; }
    const opt = sel => L.map((r, i) => `<option value="${i}"${i === sel ? " selected" : ""}>${fecha(r.desde)} – ${fecha(r.hasta)}</option>`).join("");
    el.innerHTML = `<article class="pro-tools pro-cmp"><p class="eyebrow">COMPARADOR <span class="pro-badge">PRO</span></p><h3>Compara dos periodos</h3>
      <div class="cmp-sel"><select id="cmp-a" aria-label="Periodo A">${opt(L.length - 2)}</select><span>vs</span><select id="cmp-b" aria-label="Periodo B">${opt(L.length - 1)}</select>
      <button class="button dash-ghost" type="button" id="d-pdf">Descargar en PDF</button></div><div id="cmp-out"></div></article>`;
    const pinta = () => {
      const A = L[+$("#cmp-a").value].datos || {}, B = L[+$("#cmp-b").value].datos || {};
      const ef = (d, t) => ((d.eficiencia || []).find(e => e.t === t) || {}).cambio;
      const filas = [["Entrenos", A.entrenos, B.entrenos, 0, 1], ["Horas por semana", A.horas_semana, B.horas_semana, 1, 1], ["Kilómetros", A.km, B.km, 0, 1],
        ["Forma (CTL)", A.ctl, B.ctl, 0, 1], ["Fatiga (ATL)", A.atl, B.atl, 0, null], ["Frescura (TSB)", A.tsb, B.tsb, 0, null],
        ["Intensidad baja %", A.intensidad && A.intensidad.baja, B.intensidad && B.intensidad.baja, 0, 1],
        ["Eficiencia carrera %", ef(A, "Carrera"), ef(B, "Carrera"), 1, 1], ["Eficiencia ciclismo %", ef(A, "Ciclismo"), ef(B, "Ciclismo"), 1, 1]].filter(f => f[1] != null || f[2] != null);
      $("#cmp-out").innerHTML = `<div class="scroll"><table class="cmp"><tr><th></th><th>A</th><th>B</th><th>Cambio</th></tr>${filas.map(([n, a, b, dec, bueno]) => {
        const dlt = a != null && b != null ? b - a : null, cls = dlt == null || Math.abs(dlt) < 1e-9 || bueno == null ? "" : (dlt > 0) === !!bueno ? "up" : "down";
        return `<tr><td>${n}</td><td>${fmt(a, dec)}</td><td>${fmt(b, dec)}</td><td class="${cls}">${dlt == null ? "–" : (dlt > 0 ? "▲ +" : dlt < 0 ? "▼ " : "= ") + fmt(dlt, dec)}</td></tr>`;
      }).join("")}</table></div>`;
    };
    $("#cmp-a").addEventListener("change", pinta); $("#cmp-b").addEventListener("change", pinta); pinta(); pdf();
  }
  function pdf() { const b = $("#d-pdf"); if (b) b.addEventListener("click", () => { tab("historial"); document.body.classList.add("print-hist"); setTimeout(() => { print(); document.body.classList.remove("print-hist"); }, 60); }); }

  /* Ajustes: tu plan */
  const VENTAJAS = ["Tu plan entero en el reloj, y se adapta si algo cambia", "Análisis completo de cada entreno", "Todos tus gráficos, con todo tu historial", "Tu estado de hoy: semáforo de carga", "Tu semana ideal: carga y horas según tu carrera", "Rodillo virtual por Bluetooth", "2 años de entrenos guardados e historial ilimitado", "Comparador de periodos", "Informe en PDF", "Todas las funciones nuevas que vayan llegando"];
  function pintarPlan() {
    const el = $("#d-planbox"), am = (estado.u && estado.u.app_metadata) || {}, PG = window.ENDURACE_PAGOS || {};
    const fecha = f => new Date(f).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
    if (estado.pro) {
      el.innerHTML = `<h3>Tu plan: <span class="pro-badge">PRO</span></h3><div class="plan-estado" id="plan-estado"><small>Cargando tu suscripción…</small></div>
        <ul class="pro-list">${VENTAJAS.map(v => `<li>${v}</li>`).join("")}</ul><p class="acc-msg" id="plan-msg" aria-live="polite"></p>`;
      const box = $("#plan-estado");
      if (am.pro_origen === "prueba") {
        const dias = Math.max(0, Math.ceil((new Date(am.pro_hasta + "T23:59:59") - new Date()) / 864e5));
        box.innerHTML = `<b>LAB PRO de prueba, gratis</b><small>Te ${dias === 1 ? "queda 1 día" : `quedan ${dias} días`}: hasta el ${fecha(am.pro_hasta + "T12:00:00")}. Después tu cuenta pasa al plan gratis; no se borra nada.</small>
          <div class="save-actions" style="margin-top:8px"><a class="button button-orange" href="pro#precios">${PG.visibles ? "Mantén LAB PRO" : "Ver LAB PRO"} <span>↗</span></a></div>`;
        return;
      }
      if (am.pro_origen === "manual") { box.innerHTML = am.pro_hasta ? `<b>LAB PRO de regalo</b><small>Hasta el ${fecha(am.pro_hasta + "T12:00:00")}.</small>` : `<b>LAB PRO de regalo</b><small>Sin fecha de fin.</small>`; return; }
      if (!window.Pagos) { box.innerHTML = "<b>LAB PRO activo</b>"; return; }
      Pagos.estado().then(r => {
        const s = r && r.suscripcion;
        if (!s) { box.innerHTML = "<b>LAB PRO activo</b>"; return; }
        const nombre = { mensual: "Plan mensual · 6,99 €/mes", anual: "Plan anual · 49 €/año", fundador: "Plan fundador · 29 €/año" }[s.plan] || "LAB PRO";
        box.innerHTML = `<b>${nombre}</b>` + (s.estado === "past_due" ? `<small class="aviso">No se ha podido cobrar la última cuota. Actualiza tu tarjeta para no perder PRO.</small>`
          : s.cancela_al_final ? `<small class="aviso">Te has dado de baja: sigues siendo PRO hasta el ${fecha(s.renueva)}.</small>` : `<small>Se renueva el ${fecha(s.renueva)}.</small>`)
          + `<div class="save-actions" style="margin-top:8px"><button class="button button-outline" type="button" id="plan-portal">${s.cancela_al_final ? "Volver a activar o gestionar" : "Gestionar suscripción o darme de baja"}</button></div>`;
        $("#plan-portal").addEventListener("click", async () => { $("#plan-msg").textContent = "Abriendo el portal de Stripe…"; try { await Pagos.portal(); } catch (e) { $("#plan-msg").textContent = String(e); } });
      }).catch(() => { box.innerHTML = "<b>LAB PRO activo</b>"; });
      return;
    }
    el.innerHTML = `<h3>Tu plan: Gratis</h3><p>Con <b>LAB PRO</b>${PG.visibles ? "" : " (próximamente)"} tendrás:</p><ul class="pro-list">${VENTAJAS.map(v => `<li>${v}</li>`).join("")}</ul>
       <div class="save-actions"><a class="button button-orange" href="pro#precios">${PG.visibles ? "Hazte PRO" : "Ver LAB PRO"} <span>↗</span></a>${PG.visibles ? "" : `<button class="text-link" type="button" data-interes>${estado.d.interesPro ? "¡Apuntado! Te avisaré ✓" : "Avísame cuando esté"}</button>`}</div><p class="acc-msg" data-interes-msg aria-live="polite"></p>`;
    enganchaInteres(el);
  }
  /* Vuelta de Stripe (?pago=ok): esperar el aviso de Stripe y refrescar la sesión para ver PRO sin salir */
  async function trasPagar() {
    if (new URLSearchParams(location.search).get("pago") !== "ok") return;
    history.replaceState(null, "", location.pathname + location.hash);
    tab("ajustes");
    const el = $("#d-planbox"); el.insertAdjacentHTML("afterbegin", `<p class="plan-estado" id="pago-ok"><b>¡Gracias! Estamos activando tu LAB PRO…</b><small>Tarda unos segundos.</small></p>`);
    const sb = await C.sb();
    for (let i = 0; i < 12; i++) {
      await new Promise(r => setTimeout(r, 2500));
      try { const { data } = await sb.auth.refreshSession(); const u = data && data.user; if (u && C.esPro(u)) { estado.u = u; estado.pro = true; pro(); $("#d-planbox").insertAdjacentHTML("afterbegin", `<p class="plan-estado"><b>Ya eres LAB PRO ✓</b><small>Gracias por apoyar ENDURACE LAB.</small></p>`); return; } } catch (e) {}
    }
    const p = $("#pago-ok"); if (p) p.innerHTML = "<b>Tu pago se ha completado.</b><small>Si en un minuto no ves PRO, cierra sesión y vuelve a entrar. Si sigue igual, escríbenos a info@endurace-lab.com.</small>";
  }
  function pintarUpsell() {
    const el = $("#d-upsell"), am = (estado.u && estado.u.app_metadata) || {};
    if (estado.pro && am.pro_origen === "prueba") {
      const dias = Math.max(0, Math.ceil((new Date(am.pro_hasta + "T23:59:59") - new Date()) / 864e5));
      el.innerHTML = dias <= 7 ? `<div class="upsell"><div><p class="eyebrow">LAB <span class="pro-badge">PRO</span> · PRUEBA GRATIS</p><h3>${dias === 1 ? "Te queda 1 día" : `Te quedan ${dias} días`} de LAB PRO</h3>
        <p>Después seguirás con el plan gratis. Tus gráficos completos y el análisis de cada entreno pasarán a ser de LAB PRO.</p></div><div class="upsell-a"><a class="button button-orange" href="pro#precios">Mantén LAB PRO <span>↗</span></a></div></div>` : "";
      return;
    }
    if (estado.pro) { el.innerHTML = ""; return; }
    const vende = !!(window.ENDURACE_PAGOS || {}).visibles;
    el.innerHTML = vende
      ? `<div class="upsell"><div><p class="eyebrow">LAB <span class="pro-badge">PRO</span> · DESDE 4,08 € AL MES</p><h3>Saca más de tus datos</h3>
      <p>${VENTAJAS.slice(0, 4).join(" · ")}.</p></div><div class="upsell-a"><a class="button button-orange" href="pro#precios">Hazte PRO <span>↗</span></a></div></div>`
      : `<div class="upsell"><div><p class="eyebrow">LAB <span class="pro-badge">PRO</span> · PRÓXIMAMENTE</p><h3>Saca más de tus datos</h3>
      <p>${VENTAJAS.slice(0, 4).join(" · ")}.</p></div><div class="upsell-a"><a class="button button-orange" href="pro">Ver LAB PRO <span>↗</span></a><button class="text-link" type="button" data-interes>${estado.d.interesPro ? "¡Apuntado! Te avisaré ✓" : "Avísame cuando esté"}</button><p class="acc-msg" data-interes-msg aria-live="polite"></p></div></div>`;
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
    $("#cx-i").innerHTML = iv ? '<em class="si">Conectado ✓</em>' : "Sin conectar";
    let g = null; try { g = window.Garmin ? await Garmin.estado() : null; } catch (e) {}
    $("#cx-g").innerHTML = g && g.conectado ? '<em class="si">Conectado ✓</em>' : "Sin conectar";
    const a = window.Agenda ? await Agenda.estado() : null; if (!a || !a.lista) return;   /* el calendario de tu entrenador (agenda.js) */
    $("#cx-a").parentNode.hidden = false; $("#cx-a").innerHTML = !a.hay ? "Sin conectar" : a.error ? "Revisa el enlace" : '<em class="si">Conectado ✓</em>';
  }
  conex();

  iniciar();
})();
