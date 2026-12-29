/* ENDURACE LAB · cuentas e historial con Supabase (gratis).
   Se carga en laboratorio y mi-cuenta. Si cuenta-config.js no tiene URL y clave, no hace nada. */
(() => {
  const C = window.ENDURACE_CUENTA || {};
  const activo = !!(C.url && C.key);
  const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  const PAGINA = "/mi-cuenta";
  let cliente = null;

  /* Nada puede quedarse colgado: si algo tarda más de la cuenta, se avisa */
  const conTiempo = (pr, ms = 15000) => Promise.race([pr, new Promise((_, mal) => setTimeout(() => mal(new Error("tiempo_agotado")), ms))]);
  /* Si el navegador no deja guardar datos (navegación privada, cookies bloqueadas), la sesión vive en memoria */
  const almacen = (() => {
    try { const k = "__endurace_prueba"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return localStorage; }
    catch (e) { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
  })();
  function cargar() {
    if (cliente) return cliente;
    cliente = conTiempo(new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = LIB; s.async = true;
      s.onload = () => {
        try {
          ok(window.supabase.createClient(C.url, C.key, { auth: {
            persistSession: true, detectSessionInUrl: true, storage: almacen,
            /* Sin el bloqueo entre pestañas de la librería: en algunos navegadores (iPhone/iPad, varias pestañas) se quedaba esperando para siempre */
            lock: async (_nombre, _espera, fn) => fn()
          } }));
        } catch (e) { mal(e); }
      };
      s.onerror = () => mal(new Error("No se ha podido cargar el servicio de cuentas."));
      document.head.appendChild(s);
    }), 20000).catch(e => { cliente = null; throw e; });
    return cliente;
  }

  const sb = () => cargar();
  async function usuario() {
    if (!activo) return null;
    const { data } = await conTiempo((await sb()).auth.getSession());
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
  /* Tus entrenos guardados (formato compacto) para ver tu informe al entrar */
  async function entrenosLeer() {
    const u = await usuario(); if (!u) return null;
    const { data, error } = await (await sb()).from("entrenos").select("csv,n,desde,hasta,actualizado").eq("user_id", u.id).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function entrenosGuardar(fila) {
    const u = await usuario(); if (!u) throw new Error("Sin sesión");
    const { error } = await (await sb()).from("entrenos").upsert({ user_id: u.id, ...fila, actualizado: new Date().toISOString() });
    if (error) throw error;
  }
  async function entrenosBorrar() {
    const u = await usuario(); if (!u) throw new Error("Sin sesión");
    const { error } = await (await sb()).from("entrenos").delete().eq("user_id", u.id);
    if (error) throw error;
  }
  async function informes() {
    const u = await usuario(); if (!u) return [];
    const { data, error } = await (await sb()).from("informes").select("id,creado,desde,hasta,perfil,datos").eq("user_id", u.id).order("hasta", { ascending: true });
    if (error) throw error;
    return data;
  }
  async function borrarInforme(id) {
    const { error } = await (await sb()).from("informes").delete().eq("id", id);
    if (error) throw error;
  }
  async function borrarCuenta() {
    const c = await sb();
    try { await c.functions.invoke(C.garmin || "garmin", { body: { accion: "desconectar" } }); } catch (e) { /* sin Garmin conectado */ }
    const { error } = await c.rpc("borrar_mi_cuenta");
    if (error) throw error;
    await c.auth.signOut();
  }
  /* Consentimiento para recibir novedades: se guarda al crear la cuenta, con la fecha */
  const novedadesDatos = si => ({ novedades: !!si, novedades_at: si ? new Date().toISOString() : null });
  async function entrarEmail(email, volver, novedades) {
    const options = { emailRedirectTo: location.origin + PAGINA + (volver ? "?volver=" + encodeURIComponent(volver) : ""), shouldCreateUser: true };
    if (novedades !== undefined) options.data = novedadesDatos(novedades);   // solo se aplica si la cuenta es nueva
    const { error } = await (await sb()).auth.signInWithOtp({
      email, options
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
  const esPro = u => { const a = (u && u.app_metadata) || {}; return a.plan === "pro" && (!a.pro_hasta || a.pro_hasta >= new Date().toISOString().slice(0, 10)); };
  const LIMITE_GRATIS = 3;
  const sesionPerdida = e => /session missing|sin sesi[oó]n|invalid refresh token|refresh token not found|jwt expired|not authenticated/i.test((e && e.message) || "");
  async function alCambiar(cb) { (await sb()).auth.onAuthStateChange((ev, ses) => cb(ev, ses)); }
  const destino = volver => location.origin + PAGINA + (volver ? "?volver=" + encodeURIComponent(volver) : "");
  async function entrarPassword(email, password) {
    const { data, error } = await conTiempo((await sb()).auth.signInWithPassword({ email, password }));
    if (error) throw error;
    return data.user;
  }
  /* Devuelve {sesion:true} si entra al momento, {confirmar:true} si hay que confirmar el correo */
  async function registrar(email, password, volver, novedades) {
    const { data, error } = await conTiempo((await sb()).auth.signUp({ email, password, options: { emailRedirectTo: destino(volver), data: novedadesDatos(novedades) } }));
    if (error) throw error;
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error("User already registered");
    if (window.Medir) Medir("cuenta_creada");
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
  /* Lo que hay ahora mismo en el servidor (la copia de este aparato puede tener hasta una hora). De paso, pone al día esa copia */
  async function datosAhora() {
    const antes = await datos();
    try {
      const { data, error } = await conTiempo((await sb()).auth.getUser(), 8000); if (error || !data || !data.user) return antes;
      const d = (data.user.user_metadata || {}).perfil || {}; if (!mismo(d, antes)) ponCopia(data.user); return d;
    } catch (e) { return antes; }
  }
  /* Solo cambia tus datos dentro de la sesión guardada: las llaves de la sesión no se tocan */
  function ponCopia(user) { try { const k = `sb-${new URL(C.url).hostname.split(".")[0]}-auth-token`, v = JSON.parse(almacen.getItem(k)); if (v && v.access_token && v.user && v.user.id === user.id) { v.user = user; almacen.setItem(k, JSON.stringify(v)); } } catch (e) {} }
  /* Guarda solo lo que cambia, encima de lo que haya ahora en el servidor: así el móvil no borra lo que acabas de hacer en el ordenador.
     «base»: los datos de los que partía quien guarda (si no, los de este aparato). Un dato se quita mandándolo vacío (undefined) o,
     si es del formulario de «Mis datos», no mandándolo. Devuelve cómo ha quedado todo */
  const DEL_FORMULARIO = ["nombre", "deporte", "objetivo", "peso", "fcmax", "fcrep", "umbral", "ftp", "m10k", "nado", "vbici"];
  /* ¿Son lo mismo? (sin mirar el orden de los campos: la base de datos los reordena) */
  const enOrden = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p < q ? -1 : 1)) : x), mismo = (a, b) => enOrden(a) === enOrden(b);
  let filaDatos = Promise.resolve();
  const deUnoEnUno = fn => { const va = filaDatos.then(fn); filaDatos = va.catch(() => {}); return va; };
  async function escribirDatos(perfil) { const { error } = await conTiempo((await sb()).auth.updateUser({ data: { perfil } })); if (error) throw error; return perfil; }
  const guardarDatos = (perfil, base) => deUnoEnUno(async () => {
    const antes = base || await datos(), nuevo = { ...(await datosAhora()) };
    for (const k of Object.keys(perfil)) if (!mismo(antes[k], perfil[k])) { if (perfil[k] === undefined) delete nuevo[k]; else nuevo[k] = perfil[k]; }
    for (const k of DEL_FORMULARIO) if (k in antes && !(k in perfil)) delete nuevo[k];
    return escribirDatos(nuevo);
  });
  /* Cambios que se calculan con lo que hay ahora en el servidor: fn(datos) → campos que cambian */
  const cambiarDatos = fn => deUnoEnUno(async () => {
    const d = await datosAhora(), c = fn(d) || {}, nuevo = { ...d, ...c }; for (const k in c) if (c[k] === undefined) delete nuevo[k];
    return mismo(nuevo, d) ? d : escribirDatos(nuevo);
  });
  /* Tus rutinas de fuerza hechas (fuerza.js las apunta en el aparato): aquí van a tu cuenta y vuelven a cada aparato. Devuelve true si hay algo nuevo aquí.
     En la cuenta es una lista corta: 261229a1 = 29-12-26, rutina A, etapa 1 */
  async function juntarFuerza() {
    const K = "endurace-fuerza", KD = "endurace-fuerza-de", lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    try {
      const u = await usuario(); if (!u) return false;
      const de = lee(KD), suya = !de || de === u.id, aqui = suya && Array.isArray(lee(K)) ? lee(K) : []; localStorage.setItem(KD, JSON.stringify(u.id));   /* si entra otra persona, no se mezclan */
      const nube = d => String(d.fuerza || "").split(",").map(x => /^(\d\d)(\d\d)(\d\d)([ab])([1-3])$/.exec(x)).filter(Boolean).map(m => ({ f: `20${m[1]}-${m[2]}-${m[3]}`, r: m[4], e: +m[5] }));
      const une = d => { const M = new Map(); [...nube(d), ...aqui].forEach(x => M.set(x.f + x.r + x.e, x)); return [...M.values()].sort((a, b) => a.f.localeCompare(b.f)).slice(-80); }, corta = L => L.map(x => x.f.slice(2).replace(/-/g, "") + x.r + x.e).join(",");
      const d = await cambiarDatos(d => { const L = une(d); return L.length ? { fuerza: corta(L) } : {}; }), L = une(d);
      if (mismo(L, lee(K) || [])) return false; localStorage.setItem(K, JSON.stringify(L)); return true;
    } catch (e) { return false; }
  }
  /* Lo que ocupa más (tus rutas del rodillo): una fila por cosa en la tabla «guardado», solo tuya.
     Si la tabla aún no está creada o no hay red, devuelve null y cada cosa sigue guardada en este aparato */
  async function leerGuardado(prefijo) {
    try { const u = await usuario(); if (!u) return null; const { data, error } = await (await sb()).from("guardado").select("clave,datos").eq("user_id", u.id).like("clave", prefijo + "%"); return error ? null : data || []; } catch (e) { return null; }
  }
  async function ponerGuardado(clave, datos) {
    try { const u = await usuario(); if (!u) return false; const { error } = await (await sb()).from("guardado").upsert({ user_id: u.id, clave, datos, actualizado: new Date().toISOString() }); return !error; } catch (e) { return false; }
  }
  async function quitarGuardado(clave) {
    try { const u = await usuario(); if (!u) return false; const { error } = await (await sb()).from("guardado").delete().eq("user_id", u.id).eq("clave", clave); return !error; } catch (e) { return false; }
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
    if (/limite_gratis/i.test(m)) return `Las cuentas gratis guardan hasta ${LIMITE_GRATIS} informes. Borra uno desde tu historial para guardar este${(window.ENDURACE_PAGOS || {}).visibles ? ", o hazte LAB PRO y serán ilimitados" : " (con LAB PRO, próximamente, serán ilimitados)"}.`;
    if (sesionPerdida(e)) return "Tu sesión se ha cerrado. Vuelve a entrar para continuar.";
    if (/tiempo_agotado|failed to fetch|network|load failed|cargar el servicio/i.test(m)) return "La conexión está tardando demasiado. Revisa tu internet y vuelve a intentarlo; si sigue igual, recarga la página o prueba con otro navegador.";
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
                    entrarPassword, registrar, recuperar, cambiarPassword, mensaje, datos, datosAhora, guardarDatos, cambiarDatos, mismo, juntarFuerza, leerGuardado, ponerGuardado, quitarGuardado, reducirFoto, guardarFoto, sesionPerdida, alCambiar, esPro, LIMITE_GRATIS, entrenosLeer, entrenosGuardar, entrenosBorrar };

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

  /* ===== Tus entrenos en la cuenta: informe directo al entrar ===== */
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const clave = s => iso(s.d) + "|" + s.t + "|" + Math.round(s.h * 60);
  /* Los entrenos ya leídos (lastS) a un CSV compacto con las columnas de TrainingPeaks */
  function compacto(S) {
    const nz = Math.max(0, ...S.map(s => s.z ? s.z.reduce((u, v, i) => v > 0 ? i + 1 : u, 0) : 0));
    const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"', r = (v, d) => v ? +v.toFixed(d) : "";
    const cab = "Title,WorkoutType,WorkoutDay,TimeTotalInHours,DistanceInMeters,HeartRateAverage,PowerAverage,IF,TSS" + Array.from({ length: nz }, (_, i) => `,HRZone${i + 1}Minutes`).join("") + ",Fuente";
    return cab + "\n" + S.map(s => [q(s.n), q(s.t), iso(s.d), r(s.h, 4), Math.round((s.km || 0) * 1000), r(s.hr, 0), r(s.pw, 0), r(s.IF, 2), r(s.tss, 1),
      ...Array.from({ length: nz }, (_, i) => s.z ? r(s.z[i] || 0, 1) || 0 : ""), q(s.src || "")].join(",")).join("\n") + "\n";
  }
  /* Cuánto se guarda: cuenta gratis, últimos 6 meses; LAB PRO, 2 años */
  const DIAS_GRATIS = 183, DIAS_PRO = 730;
  let diasGuardar = DIAS_GRATIS, recortados = 0;
  /* Suma lo nuevo a lo guardado sin duplicar (mismo día, deporte y duración) y aplica el límite del plan */
  function fusionar(nuevo, viejo) {
    const m = new Map(); for (const s of viejo) m.set(clave(s), s); for (const s of nuevo) m.set(clave(s), s);
    const L = [...m.values()].sort((a, b) => a.d - b.d), fin = L[L.length - 1].d, lim = new Date(fin); lim.setDate(lim.getDate() - diasGuardar);
    const R = L.filter(s => s.d >= lim); recortados = L.length - R.length;
    return R;
  }
  const avisoLimite = () => recortados && diasGuardar === DIAS_GRATIS ? ` Con la cuenta gratis se guardan tus <b>últimos 6 meses</b> (${recortados} entrenos más antiguos no se han guardado). <a href="pro">Con LAB PRO, 2 años</a>.` : "";
  let origen = null, nube = null, consentido = false;
  const nota = html => { const f = document.getElementById("fuente"); if (f) { f.innerHTML = html; f.hidden = false; } };
  function mostrar(csv, nombre, html, o) {
    origen = o;
    const f = document.getElementById("fname"); if (f) f.textContent = nombre;
    const dz = document.getElementById("dz"); if (dz) dz.classList.add("has-file");
    nota(html); run(csv, nombre);
  }
  async function guardarEntrenos(S) {
    S = S.filter(s => s.src !== "garmin");
    if (!S.length) return;
    const fila = { csv: compacto(S), n: S.length, desde: iso(S[0].d), hasta: iso(S[S.length - 1].d) };
    await entrenosGuardar(fila); nube = fila;
  }

  /* Actividades de Garmin guardadas en tu cuenta (si no hay tabla o no tienes Garmin, nada) */
  async function actividadesGarmin(dias, de) {
    try {
      const u = await usuario(); if (!u) return [];
      const quien = de || u.id;
      const d = new Date(); d.setDate(d.getDate() - dias);
      const { data, error } = await (await sb()).from("garmin_actividades").select("fecha,deporte,nombre,segundos,metros,fc_media,potencia").eq("user_id", quien).gte("fecha", iso(d)).order("fecha");
      return error ? [] : (data || []);
    } catch (e) { return []; }
  }
  /* Suma a «viejo» las actividades de Garmin que aún no estaban (mismo día, deporte y ±3 min) */
  function sumarGarmin(ga, viejo) {
    if (!ga.length || typeof disc !== "function") return { todos: viejo, nuevos: [] };
    const nuevos = ga.map(a => { const [y, m, d] = a.fecha.split("-").map(Number);
        return { src: "garmin", d: new Date(y, m - 1, d), h: (a.segundos || 0) / 3600, km: (a.metros || 0) / 1000, n: a.nombre || "", t: disc(a.deporte || "", a.nombre || ""), tss: 0, IF: 0, hr: a.fc_media || 0, v: a.metros && a.segundos ? a.metros / a.segundos : 0, pw: a.potencia || 0, z: null }; })
      .filter(s => s.h > 0 && !viejo.some(v => iso(v.d) === iso(s.d) && v.t === s.t && Math.abs(v.h - s.h) * 60 <= 3));
    return { todos: nuevos.length ? fusionar(nuevos, viejo) : viejo, nuevos };
  }
  /* Entrenador: ?atleta=<id> abre el informe de tu atleta (solo lectura; no se guarda nada en tu cuenta) */
  let atletaVisto = "";
  async function informeAtleta(u, id) {
    const c = await sb();
    const { data: rel } = await c.from("entrenador_atletas").select("atleta_nombre").eq("atleta", id).eq("entrenador", u.id).eq("estado", "activo").maybeSingle();
    if (!rel) { nota(`No eres entrenador de esta persona, o te ha quitado el acceso. <a href="entrenador">Volver a tus atletas</a>`); return; }
    const nombre = rel.atleta_nombre || "tu atleta";
    let viejo = [];
    try { const { data: e } = await c.from("entrenos").select("csv").eq("user_id", id).maybeSingle(); if (e && e.csv && typeof analyze === "function") viejo = analyze(e.csv); } catch (e) { viejo = []; }
    diasGuardar = DIAS_PRO;
    const { todos } = sumarGarmin(await actividadesGarmin(DIAS_PRO, id), viejo);
    if (todos.length < 5) { nota(`<b>${esc(nombre)}</b> aún no tiene entrenos suficientes para su informe (hacen falta al menos 5). Cuando conecte su Garmin o suba un archivo, lo verás aquí. <a href="entrenador">Volver a tus atletas</a>`); return; }
    atletaVisto = "Informe de " + nombre;
    mostrar(compacto(todos), atletaVisto, `Estás viendo el informe de <b>${esc(nombre)}</b>, tu atleta (${todos.length} entrenos). Solo lectura: no se guarda nada en tu cuenta. <a href="entrenador">Volver a tus atletas</a>`, "atleta");
  }
  /* Tarjeta «Tus datos» del laboratorio: de dónde vienen tus entrenos y cuánto falta para tu informe */
  function tusDatos(garmin, guardados) {
    const box = document.getElementById("lab-yo"); if (!box) return;
    const total = garmin + guardados, falta = Math.max(0, 5 - total);
    const fila = (ok, t, d) => `<li class="${ok ? "ok" : ""}"><b>${t}</b><span>${d}</span></li>`;
    box.innerHTML = `<div class="lab-yo-t"><p class="eyebrow">TUS DATOS</p><a class="text-link" href="mi-cuenta#graficos">Ver mis gráficos <span>→</span></a></div>
      <ul>${fila(garmin > 0, "Garmin", garmin > 0 ? `${garmin} ${garmin === 1 ? "actividad" : "actividades"} · llegan solas` : `<a href="entrenos#reloj">Conectar mi Garmin →</a>`)}
        ${fila(guardados > 0, "Guardados en tu cuenta", guardados > 0 ? `${guardados} entrenos de tus archivos o Intervals` : "Sube un archivo para añadir tu historial")}</ul>
      ${falta ? `<div class="lab-yo-p"><i style="width:${Math.round(total / 5 * 100)}%"></i></div><p class="lab-yo-n">Tu informe se activa con 5 entrenos: tienes <b>${total}</b>. ${garmin > 0 ? "Los siguientes llegarán solos desde tu Garmin." : "Conecta tu Garmin o sube un archivo con tus entrenos."}</p>` : ""}`;
    box.hidden = false;
  }
  /* Al abrir el laboratorio con sesión: Intervals.icu si está conectado; si no, tus entrenos guardados */
  let autoHecho = false;
  const enInforme = () => { const h = location.hash.slice(1); return !h || h === "informe"; };
  async function autoCargar() {
    if (autoHecho || !enInforme()) return;
    autoHecho = true;
    let u = null; try { u = await usuario(); } catch (e) {}
    if (!u || typeof run !== "function" || (typeof lastText !== "undefined" && lastText)) return;
    const atl = new URLSearchParams(location.search).get("atleta");
    if (atl && /^[0-9a-f-]{36}$/i.test(atl)) { await informeAtleta(u, atl); return; }
    diasGuardar = esPro(u) ? DIAS_PRO : DIAS_GRATIS;
    try { const p = await perfil(); consentido = !!(p && p.consentimiento); } catch (e) {}
    try { nube = await entrenosLeer(); } catch (e) { console.warn("entrenos", e); }
    if (typeof lastText !== "undefined" && lastText) return;   /* el usuario ya ha subido algo mientras tanto */
    const IVc = window.Importar && Importar.intervals;
    if (IVc && IVc.clave()) {
      try { const r = await IVc.cargar(6); mostrar(r.csv, r.nombre, (r.nota || "") + " <b>Cargado automáticamente</b> desde tu Intervals.icu.", "intervals"); return; }
      catch (e) { console.warn("intervals", e); }
    }
    /* Actividades que han llegado de tu Garmin: se suman a tus entrenos guardados (sin repetir las que ya estaban) */
    const ga = await actividadesGarmin(diasGuardar);
    let guardados = 0; if (nube && nube.csv && typeof analyze === "function") { try { guardados = analyze(nube.csv).length; } catch (e) { guardados = 0; } }
    tusDatos(ga.length, guardados);
    if (ga.length && typeof analyze === "function") {
      let viejo = []; if (nube && nube.csv) { try { viejo = analyze(nube.csv); } catch (e) { viejo = []; } }
      const { todos, nuevos } = sumarGarmin(ga, viejo);
      if (nuevos.length && todos.length >= 5) {
        if (consentido) guardarEntrenos(todos).catch(e => console.warn("entrenos", e));
        mostrar(compacto(todos), "Tus entrenos + Garmin", `Tu informe con <b>${todos.length} entrenos</b>: ${nuevos.length === 1 ? "1 ha llegado" : nuevos.length + " han llegado"} solos desde tu Garmin.` + (consentido ? " Guardado en tu cuenta ✓" : ""), "fusion");
        return;
      }
    }
    if (nube && nube.csv) {
      const fd = s => s ? s.split("-").reverse().join("/") : "";
      mostrar(nube.csv, "Tus entrenos guardados", `Tu informe con los <b>${nube.n} entrenos guardados en tu cuenta</b> (del ${fd(nube.desde)} al ${fd(nube.hasta)}). Sube un archivo nuevo y se sumarán. <button class="text-link ent-del" type="button" id="ent-del-lab">Borrar estos entrenos</button>`, "nube");
      const b = document.getElementById("ent-del-lab");
      if (b) b.addEventListener("click", async () => {
        if (!confirm(`¿Borrar tus ${nube.n} entrenos guardados? Dejarás de ver este informe al entrar hasta que subas un archivo nuevo.`)) return;
        try {
          await entrenosBorrar(); nube = null;
          lastText = null; lastS = null;
          document.getElementById("out").hidden = true;
          const f = document.getElementById("fname"); if (f) f.textContent = "Arrastra aquí tu archivo o haz clic para elegirlo";
          const dz = document.getElementById("dz"); if (dz) dz.classList.remove("has-file");
          nota("Tus entrenos guardados se han borrado.");
        } catch (e) { nota(esc(mensaje(e))); }
      });
    }
  }

  /* Cada informe nuevo (archivo o Intervals.icu) se suma a tus entrenos guardados */
  async function alInforme() {
    const o = origen; origen = null;
    const S = typeof lastS !== "undefined" ? lastS : null;
    if (!S || !S.length || o === "nube" || o === "fusion" || o === "atleta" || (atletaVisto && typeof lastName !== "undefined" && lastName === atletaVisto) || (typeof lastName !== "undefined" && lastName === "demo")) return;
    let u = null; try { u = await usuario(); } catch (e) {}
    if (!u) return;
    diasGuardar = esPro(u) ? DIAS_PRO : DIAS_GRATIS;
    try {
      if (nube === null) { try { nube = await entrenosLeer(); } catch (e) {} }
      let viejo = [];
      if (consentido && nube && nube.csv && typeof analyze === "function") { try { viejo = analyze(nube.csv); } catch (e) { viejo = []; } }
      /* Tu archivo + tus entrenos guardados + tus actividades de Garmin, en un solo informe (sin repetir) */
      const { todos, nuevos } = sumarGarmin(await actividadesGarmin(diasGuardar), fusionar(S, viejo));
      const extra = todos.length - S.length;
      if (consentido) await guardarEntrenos(todos);
      if (extra > 0) {
        const piezas = [viejo.length ? "tus entrenos guardados" : "", nuevos.length ? `${nuevos.length} ${nuevos.length === 1 ? "actividad" : "actividades"} de Garmin` : ""].filter(Boolean).join(" y ");
        mostrar(compacto(todos), "Tu archivo + tus datos", `Tu archivo (${S.length} entrenos) junto con ${piezas}: <b>${todos.length} entrenos</b> en total` + (consentido ? ", guardados en tu cuenta ✓" + avisoLimite() : ". Marca la casilla de abajo para guardarlos en tu cuenta."), "fusion");
      } else if (consentido) {
        const f = document.getElementById("fuente"); nota((f && !f.hidden ? f.innerHTML + " " : "") + "Guardado en tu cuenta ✓ La próxima vez verás este informe al entrar." + avisoLimite());
      }
    } catch (e) { console.warn("guardar entrenos", e); }
  }

  /* Un archivo con pocos entrenos (por ejemplo, un .FIT suelto) se suma a tus entrenos guardados y a los de Garmin */
  async function sumarPocos(text) {
    let u = null; try { u = await usuario(); } catch (e) {}
    if (!u || typeof analyze !== "function") return "sin-cuenta";
    let S; try { S = analyze(text, 1); } catch (e) { return "pocos"; }
    diasGuardar = esPro(u) ? DIAS_PRO : DIAS_GRATIS;
    try { const p = await perfil(); consentido = !!(p && p.consentimiento); } catch (e) {}
    if (nube === null) { try { nube = await entrenosLeer(); } catch (e) {} }
    let viejo = []; if (nube && nube.csv) { try { viejo = analyze(nube.csv); } catch (e) { viejo = []; } }
    const { todos } = sumarGarmin(await actividadesGarmin(diasGuardar), fusionar(S, viejo));
    if (todos.length < 5) return "pocos";
    if (consentido) { try { await guardarEntrenos(todos); } catch (e) { console.warn("guardar entrenos", e); } }
    mostrar(compacto(todos), "Tu archivo + tus datos", `Tu archivo (${S.length === 1 ? "1 entreno" : S.length + " entrenos"}) junto con tus datos: <b>${todos.length} entrenos</b> en total` + (consentido ? ", guardados en tu cuenta ✓" + avisoLimite() : ". Marca la casilla de abajo para guardarlos en tu cuenta."), "fusion");
    return true;
  }
  window.Cuenta.sumarPocos = sumarPocos;

  async function pintar() {
    const r = typeof resumenInforme === "function" ? resumenInforme() : null;
    if (!r) { barra.hidden = true; return; }
    barra.hidden = false;
    if (atletaVisto && typeof lastName !== "undefined" && lastName === atletaVisto) {
      barra.innerHTML = `<p><b>${esc(atletaVisto)}.</b> Es el informe de tu atleta: no se guarda en tu historial. <a href="entrenador">Volver a tus atletas</a></p>`;
      return;
    }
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
    consentido = !!yaAcepto;
    barra.innerHTML = `<p><b>Tu historial.</b> ${yaAcepto ? `Tus entrenos ya se guardan en tu cuenta (${esc(u.email || "")}) y verás este informe al entrar. Guarda además este resumen para compararlo con los siguientes.` : `Guarda tus entrenos en tu cuenta (${esc(u.email || "")}) y la próxima vez verás tu informe directamente, desde cualquier dispositivo. No se guarda tu archivo, solo los datos de cada entreno.`}</p>
      ${yaAcepto ? "" : `<label class="consent"><input type="checkbox" id="save-ok"> Acepto que ENDURACE LAB guarde mis entrenos (fecha, deporte, duración, distancia, pulso, potencia y carga) y los resúmenes de mis informes, que incluyen datos de pulso (dato de salud), para mostrarme mi informe y mi evolución. Puedo borrarlos cuando quiera. <a href="privacidad">Privacidad</a></label>`}
      <div class="save-actions"><button class="button button-orange" type="button" id="save-go">Guardar en mi historial</button><a class="text-link" href="${PAGINA}">Ver mi historial <span>↗</span></a></div>
      <p class="save-msg" id="save-msg" aria-live="polite"></p>`;
    const go = barra.querySelector("#save-go"), msg = barra.querySelector("#save-msg"), ok = barra.querySelector("#save-ok");
    go.addEventListener("click", async () => {
      if (ok && !ok.checked) { msg.textContent = "Marca la casilla para poder guardar tus datos."; ok.focus(); return; }
      go.disabled = true; msg.textContent = "Guardando…";
      try {
        if (!yaAcepto) { await aceptar(); consentido = true; }
        if (typeof lastS !== "undefined" && lastS && lastS.length) {
          diasGuardar = esPro(u) ? DIAS_PRO : DIAS_GRATIS;
          let viejo = [];
          try { if (nube === null) nube = await entrenosLeer(); if (nube && nube.csv) viejo = analyze(nube.csv); } catch (e) {}
          const todos = fusionar(lastS, viejo);
          try { await guardarEntrenos(todos); if (recortados) nota("Guardado ✓" + avisoLimite()); } catch (e) { console.warn("entrenos", e); }
        }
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
  document.addEventListener("informe-listo", () => { pintar(); alInforme(); });
  if (typeof lastS !== "undefined" && lastS) pintar(); else autoCargar();
  window.addEventListener("hashchange", () => { if (typeof lastText === "undefined" || !lastText) autoCargar(); });
  usuario().then(u => { if (u) sincronizarCarrera().catch(() => {}); }).catch(() => {});
})();
