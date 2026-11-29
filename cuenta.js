/* ENDURACE LAB · cuentas e historial con Supabase (gratis).
   Se carga en laboratorio y mi-cuenta. Si cuenta-config.js no tiene URL y clave, no hace nada. */
(() => {
  const C = window.ENDURACE_CUENTA || {};
  const activo = !!(C.url && C.key);
  const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  const PAGINA = "/mi-cuenta";
  let cliente = null;

  function cargar() {
    if (cliente) return cliente;
    cliente = new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = LIB; s.async = true;
      s.onload = () => ok(window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, detectSessionInUrl: true } }));
      s.onerror = () => mal(new Error("No se ha podido cargar el servicio de cuentas."));
      document.head.appendChild(s);
    });
    return cliente;
  }

  const sb = () => cargar();
  async function usuario() {
    if (!activo) return null;
    const { data } = await (await sb()).auth.getSession();
    return data.session ? data.session.user : null;
  }
  async function perfil() {
    const u = await usuario(); if (!u) return null;
    const { data, error } = await (await sb()).from("perfiles").select("*").eq("id", u.id).maybeSingle();
    if (error) throw error;
    return data || { consentimiento: null, carrera: null };
  }
  async function guardarPerfil(campos) {
    const u = await usuario(); if (!u) throw new Error("Sin sesión");
    const { error } = await (await sb()).from("perfiles").upsert({ id: u.id, ...campos, actualizado: new Date().toISOString() });
    if (error) throw error;
  }
  const aceptar = () => guardarPerfil({ consentimiento: new Date().toISOString() });

  async function guardarInforme(r) {
    const { error } = await (await sb()).from("informes")
      .upsert({ huella: r.huella, desde: r.desde, hasta: r.hasta, perfil: r.perfil, datos: r.datos }, { onConflict: "user_id,huella" });
    if (error) throw error;
  }
  async function informes() {
    const { data, error } = await (await sb()).from("informes").select("id,creado,desde,hasta,perfil,datos").order("hasta", { ascending: true });
    if (error) throw error;
    return data;
  }
  async function borrarInforme(id) {
    const { error } = await (await sb()).from("informes").delete().eq("id", id);
    if (error) throw error;
  }
  async function borrarCuenta() {
    const c = await sb();
    const { error } = await c.rpc("borrar_mi_cuenta");
    if (error) throw error;
    await c.auth.signOut();
  }
  async function entrarEmail(email, volver) {
    const { error } = await (await sb()).auth.signInWithOtp({
      email, options: { emailRedirectTo: location.origin + PAGINA + (volver ? "?volver=" + encodeURIComponent(volver) : ""), shouldCreateUser: true }
    });
    if (error) throw error;
  }
  async function entrarGoogle(volver) {
    const { error } = await (await sb()).auth.signInWithOAuth({
      provider: "google", options: { redirectTo: location.origin + PAGINA + (volver ? "?volver=" + encodeURIComponent(volver) : "") }
    });
    if (error) throw error;
  }
  /* Solo en este dispositivo: cerrar sesión en el iPad no debe echarte del móvil */
  async function salir() { await (await sb()).auth.signOut({ scope: "local" }); try { localStorage.removeItem("endurace-foto"); } catch (e) {} }
  /* Plan Pro: lo marca solo el servidor (app_metadata), el usuario no puede cambiárselo */
  const esPro = u => !!(u && u.app_metadata && u.app_metadata.plan === "pro");
  const LIMITE_GRATIS = 3;
  const sesionPerdida = e => /session missing|sin sesi[oó]n|invalid refresh token|refresh token not found|jwt expired|not authenticated/i.test((e && e.message) || "");
  async function alCambiar(cb) { (await sb()).auth.onAuthStateChange((ev, ses) => cb(ev, ses)); }
  const destino = volver => location.origin + PAGINA + (volver ? "?volver=" + encodeURIComponent(volver) : "");
  async function entrarPassword(email, password) {
    const { data, error } = await (await sb()).auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  }
  /* Devuelve {sesion:true} si entra al momento, {confirmar:true} si hay que confirmar el correo */
  async function registrar(email, password, volver) {
    const { data, error } = await (await sb()).auth.signUp({ email, password, options: { emailRedirectTo: destino(volver) } });
    if (error) throw error;
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error("User already registered");
    return data.session ? { sesion: true } : { confirmar: true };
  }
  async function recuperar(email) {
    const { error } = await (await sb()).auth.resetPasswordForEmail(email, { redirectTo: location.origin + PAGINA });
    if (error) throw error;
  }
  /* «Mis datos»: perfil deportivo en los metadatos del usuario (se borran con la cuenta) */
  async function datos() {
    const u = await usuario();
    return (u && u.user_metadata && u.user_metadata.perfil) || {};
  }
  async function guardarDatos(perfil) {
    const { error } = await (await sb()).auth.updateUser({ data: { perfil } });
    if (error) throw error;
  }
  /* Foto: recorte cuadrado de 200 px en JPEG, hecho en el navegador */
  function reducirFoto(file, lado = 200) {
    return new Promise((ok, mal) => {
      if (!file || !/^image\//.test(file.type)) return mal(new Error("no-imagen"));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const m = Math.min(img.width, img.height), cv = document.createElement("canvas");
        cv.width = cv.height = lado;
        cv.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
        URL.revokeObjectURL(url); ok(cv.toDataURL("image/jpeg", .82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("no-imagen")); };
      img.src = url;
    });
  }
  async function guardarFoto(foto) {
    await guardarPerfil({ foto });
    try { foto ? localStorage.setItem("endurace-foto", foto) : localStorage.removeItem("endurace-foto"); } catch (e) {}
  }
  async function cambiarPassword(password) {
    const { error } = await (await sb()).auth.updateUser({ password });
    if (error) throw error;
  }
  /* Mensajes de error de Supabase, en castellano */
  function mensaje(e) {
    const m = (e && e.message) || "";
    if (/limite_gratis/i.test(m)) return `Las cuentas gratis guardan hasta ${LIMITE_GRATIS} informes. Borra uno desde tu historial para guardar este (con Pro, próximamente, serán ilimitados).`;
    if (sesionPerdida(e)) return "Tu sesión se ha cerrado. Vuelve a entrar para continuar.";
    if (/invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos.";
    if (/already registered|already been registered|already exists/i.test(m)) return "Ya existe una cuenta con ese correo. Entra con tu contraseña o recupérala.";
    if (/email not confirmed/i.test(m)) return "Antes de entrar, confirma tu correo con el enlace que te enviamos al registrarte.";
    if (/password.*(at least|characters|short)|weak/i.test(m)) return "La contraseña es demasiado débil: usa al menos 8 caracteres.";
    if (/same.*password|different from the old/i.test(m)) return "La nueva contraseña tiene que ser distinta de la anterior.";
    if (/rate|seconds|too many/i.test(m)) return "Demasiados intentos seguidos. Espera un minuto y vuelve a probar.";
    if (/signups not allowed|signup.*disabled/i.test(m)) return "Ahora mismo no se pueden crear cuentas nuevas.";
    return "Algo ha fallado. Inténtalo de nuevo en un momento.";
  }

  /* La carrera de la cuenta atrás vive en este navegador (localStorage); con sesión, se copia a la cuenta. */
  const LS = "endurace-carrera";
  const leerLocal = () => { try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; } };
  async function sincronizarCarrera() {
    const p = await perfil(); if (!p || !p.consentimiento) return;
    const local = leerLocal();
    if (local && JSON.stringify(local) !== JSON.stringify(p.carrera)) await guardarPerfil({ carrera: local });
    else if (!local && p.carrera) { try { localStorage.setItem(LS, JSON.stringify(p.carrera)); } catch (e) {} }
  }

  window.Cuenta = { activo, google: !!C.google, sb, usuario, perfil, aceptar, guardarPerfil, guardarInforme, informes,
                    borrarInforme, borrarCuenta, entrarEmail, entrarGoogle, salir, sincronizarCarrera, PAGINA,
                    entrarPassword, registrar, recuperar, cambiarPassword, mensaje, datos, guardarDatos, reducirFoto, guardarFoto, sesionPerdida, alCambiar, esPro, LIMITE_GRATIS };

  if (!activo) return;

  /* ===== Barra «Guardar en mi historial» dentro del informe del laboratorio ===== */
  const barra = document.getElementById("save-bar");
  if (!barra) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const PEND = "endurace-pendiente";

  /* Si alguien entra desde el informe, al volver se recupera el archivo para no tener que subirlo otra vez. */
  function recordarArchivo() {
    try {
      const sport = (document.querySelector('input[name="sport"]:checked') || {}).value || "auto";
      sessionStorage.setItem(PEND, JSON.stringify({ t: lastText, n: lastName, s: sport }));
    } catch (e) {}
  }
  try {
    const p = JSON.parse(sessionStorage.getItem(PEND) || "null");
    if (p && p.t && typeof run === "function") {
      sessionStorage.removeItem(PEND);
      const r = document.querySelector(`input[name="sport"][value="${p.s}"]`); if (r) r.checked = true;
      const f = document.getElementById("fname"); if (f) f.textContent = p.n || "Tu archivo";
      const dz = document.getElementById("dz"); if (dz) dz.classList.add("has-file");
      run(p.t, p.n);
    }
  } catch (e) {}

  async function pintar() {
    const r = typeof resumenInforme === "function" ? resumenInforme() : null;
    if (!r) { barra.hidden = true; return; }
    barra.hidden = false;
    if (r.demo) {
      barra.innerHTML = `<p><b>Estos son datos de ejemplo.</b> Sube tu propio archivo para poder guardarlo en tu historial.</p>`;
      return;
    }
    let u = null; try { u = await usuario(); } catch (e) {}
    if (!u) {
      barra.innerHTML = `<p><b>Guarda este informe y mira tu evolución.</b> Crea tu cuenta gratis: cada vez que subas tu CSV verás si tu forma y tu motor mejoran mes a mes.</p>
        <a class="button button-orange" id="save-login" href="${PAGINA}?volver=laboratorio">Entrar gratis <span>↗</span></a>`;
      barra.querySelector("#save-login").addEventListener("click", recordarArchivo);
      return;
    }
    let p = null; try { p = await perfil(); } catch (e) {}
    const yaAcepto = p && p.consentimiento;
    barra.innerHTML = `<p><b>Tu historial.</b> Guarda el resumen de este informe en tu cuenta (${esc(u.email || "")}). No se guarda tu archivo, solo los resultados.</p>
      ${yaAcepto ? "" : `<label class="consent"><input type="checkbox" id="save-ok"> Acepto que ENDURACE LAB guarde los resúmenes de mis informes, que incluyen datos de pulso (dato de salud), para mostrarme mi evolución. Puedo borrarlos cuando quiera. <a href="privacidad">Privacidad</a></label>`}
      <div class="save-actions"><button class="button button-orange" type="button" id="save-go">Guardar en mi historial</button><a class="text-link" href="${PAGINA}">Ver mi historial <span>↗</span></a></div>
      <p class="save-msg" id="save-msg" aria-live="polite"></p>`;
    const go = barra.querySelector("#save-go"), msg = barra.querySelector("#save-msg"), ok = barra.querySelector("#save-ok");
    go.addEventListener("click", async () => {
      if (ok && !ok.checked) { msg.textContent = "Marca la casilla para poder guardar tus datos."; ok.focus(); return; }
      go.disabled = true; msg.textContent = "Guardando…";
      try {
        if (!yaAcepto) await aceptar();
        await guardarInforme(r);
        sincronizarCarrera().catch(() => {});
        msg.innerHTML = `Guardado ✓ <a href="${PAGINA}">Ver mi historial</a>`;
        if (ok) ok.closest("label").remove();
      } catch (e) {
        console.error(e);
        msg.innerHTML = /limite_gratis/i.test((e && e.message) || "") ? `${esc(mensaje(e))} <a href="${PAGINA}#historial">Ir a mi historial</a>` : esc(sesionPerdida(e) ? mensaje(e) : "No se ha podido guardar. Inténtalo de nuevo en un momento.");
      }
      go.disabled = false;
    });
  }
  document.addEventListener("informe-listo", pintar);
  if (typeof lastS !== "undefined" && lastS) pintar();
  usuario().then(u => { if (u) sincronizarCarrera().catch(() => {}); }).catch(() => {});
})();
