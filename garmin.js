/* ENDURACE LAB · Conexión con Garmin Connect desde el navegador.
   Habla con la función «garmin» de Supabase (que guarda los permisos y el secreto: nunca llegan aquí).
   Necesita cuenta-config.js y cuenta.js cargados antes. */
(() => {
  const LS = "endurace-garmin-pkce";
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const azar = n => b64url(crypto.getRandomValues(new Uint8Array(n)));
  const guarda = v => { try { v ? localStorage.setItem(LS, JSON.stringify(v)) : localStorage.removeItem(LS); } catch (e) {} };
  const lee = () => { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch (e) { return null; } };

  async function llamar(body) {
    if (!window.Cuenta || !Cuenta.activo) throw "El servicio de cuentas no está disponible.";
    const sb = await Cuenta.sb();
    const { data, error } = await sb.functions.invoke((window.ENDURACE_CUENTA || {}).garmin || "garmin", { body });
    if (error) {
      let m = ""; try { m = (await error.context.json()).error; } catch (e) {}
      throw m || "No he podido hablar con Garmin. Revisa tu conexión e inténtalo de nuevo.";
    }
    return data;
  }
  /* Abierto a todos desde el 9-dic-2026 (conectar sigue exigiendo cuenta de ENDURACE LAB) */
  const beta = true;

  async function conectar(volver) {
    const u = await Cuenta.usuario();
    if (!u) { location.href = "/mi-cuenta?volver=entrenos"; return; }
    const verifier = azar(48), state = azar(24);
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    guarda({ verifier, state, volver: volver || location.pathname + location.search, t: Date.now() });
    const { url } = await llamar({ accion: "url", challenge, state });
    location.href = url;
  }
  /* En /garmin, al volver de Garmin con ?code=…&state=… */
  async function canjear() {
    const q = new URLSearchParams(location.search), p = lee();
    if (q.get("error")) { guarda(null); throw "Has cancelado la conexión en Garmin."; }
    const code = q.get("code"), state = q.get("state");
    if (!code) throw "Falta el código de Garmin. Vuelve a intentarlo desde el editor.";
    if (!p || p.state !== state || Date.now() - p.t > 30 * 60 * 1000) { guarda(null); throw "La conexión ha caducado o no coincide. Vuelve a intentarlo desde el editor."; }
    const r = await llamar({ accion: "canjear", code, verifier: p.verifier });
    if (window.Medir) Medir("garmin_conectado");
    guarda(null);
    return { ...r, volver: p.volver || "/entrenos" };
  }
  const estado = async () => { try { if (!(await Cuenta.usuario())) return { conectado: false, sinCuenta: true }; return await llamar({ accion: "estado" }); } catch (e) { return { conectado: false, error: String(e) }; } };
  const desconectar = () => llamar({ accion: "desconectar" });
  const enviar = (workout, fecha, extra) => llamar({ accion: "enviar", workout, fecha, ...(extra || {}) }).then(r => { if (window.Medir) Medir("entreno_enviado", { deporte: workout && workout.sport, para_atleta: !!(extra && extra.para) }); return r; });

  /* Tu calendario (entrenos enviados) y tus actividades de Garmin entre dos fechas (cada uno solo ve lo suyo) */
  /* «de»: id de otra cuenta (un atleta tuyo, si eres su entrenador); por defecto, la tuya */
  async function calendario(desde, hasta, de) {
    const u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario() : null;
    if (!u) return { entrenos: [], descansos: [], actividades: [] };
    const sb = await Cuenta.sb(), quien = de || u.id;
    const [e, a] = await Promise.all([
      sb.from("calendario").select("*").eq("user_id", quien).gte("fecha", desde).lte("fecha", hasta).order("fecha").order("id"),
      sb.from("garmin_actividades").select("*").eq("user_id", quien).gte("fecha", desde).lte("fecha", hasta).order("inicio"),
    ]);
    if (e.error || a.error) throw "No he podido leer tu calendario.";
    /* El nombre que le haya puesto la persona manda sobre el de Garmin */
    const filas = e.data || [], es = x => x.deporte === "REST";   /* los días libres que pone tu entrenador (agenda.js) van aparte: no son entrenos sin hacer */
    return { entrenos: filas.filter(x => !es(x)), descansos: filas.filter(es), actividades: (a.data || []).map(x => x.titulo ? { ...x, nombre_garmin: x.nombre, nombre: x.titulo } : x) };
  }
  const sincronizar = (desde, hasta) => llamar({ accion: "sincronizar", desde, hasta }).catch(() => ({ ok: false }));
  /* «para»: id de tu atleta (si eres su entrenador y te deja ponerle entrenos); sin él, tu propio calendario */
  const mover = (id, fecha, para) => llamar({ accion: "mover", id, fecha, para });
  const borrar = (id, para) => llamar({ accion: "borrar", id, para });
  const cambiar = (id, workout, extra) => llamar({ accion: "cambiar", id, workout, ...(extra || {}) });

  /* Recorridos GPS (desactivado por defecto) y pedir a Garmin que vuelva a mandar las actividades */
  const gps = si => llamar({ accion: "gps", si: !!si });
  /* Descanso (desactivado por defecto): sueño, pulso en reposo y HRV. noches(): lo guardado, que solo puede leer cada uno */
  const descanso = si => llamar({ accion: "descanso", si: !!si });
  async function noches(desde) {
    try { const u = await Cuenta.usuario(); if (!u) return []; const { data, error } = await (await Cuenta.sb()).from("garmin_descanso").select("fecha,sueno,nota,hrv,reposo").eq("user_id", u.id).gte("fecha", desde).order("fecha"); return error ? [] : data || []; } catch (e) { return []; }
  }
  const recuperar = dias => llamar({ accion: "recuperar", dias });
  /* Una actividad completa y su detalle (series, vueltas y recorrido). null si aún no hay */
  async function actividad(summaryId) {
    try { const { data } = await (await Cuenta.sb()).from("garmin_actividades").select("*").eq("summary_id", summaryId).maybeSingle(); return data || null; } catch (e) { return null; }
  }
  /* Cambiar el nombre, las notas, el RPE o las sensaciones de una actividad tuya */
  async function editarActividad(summaryId, campos) {
    const ok = {}; ["titulo", "notas", "rpe", "sensacion"].forEach(k => { if (k in campos) ok[k] = campos[k] === "" ? null : campos[k]; });
    const { error } = await (await Cuenta.sb()).from("garmin_actividades").update(ok).eq("summary_id", summaryId);
    if (error) throw /column|schema/i.test(error.message || "") ? "Esta función aún no está activada. Inténtalo más tarde." : "No se ha podido guardar. Inténtalo de nuevo.";
  }
  async function detalle(activityId, userId) {
    if (activityId == null) return null;
    try {
      let q = (await Cuenta.sb()).from("garmin_detalles").select("*").eq("activity_id", String(activityId));
      if (userId) q = q.eq("user_id", userId);
      const { data, error } = await q.limit(1);
      return error ? null : (data && data[0]) || null;
    } catch (e) { return null; }
  }

  window.Garmin = { beta, conectar, canjear, estado, desconectar, enviar, calendario, sincronizar, mover, borrar, cambiar, gps, descanso, noches, recuperar, actividad, detalle, editarActividad };

  /* Bloque de Mi cuenta → Ajustes → Conexiones */
  async function montarCuenta() {
    const box = document.getElementById("dg"); if (!box || !beta) return;
    box.hidden = false;
    const $ = id => document.getElementById(id), msg = $("dg-msg");
    const pinta = async () => { const e = await estado(); $("dg-ok").hidden = !e.conectado; $("dg-off").hidden = !e.conectado; $("dg-ed").hidden = !e.conectado; $("dg-on").hidden = !!e.conectado; if (e.error) msg.textContent = e.error; };
    $("dg-on").addEventListener("click", async () => { msg.textContent = "Abriendo Garmin…"; try { await conectar("/mi-cuenta"); } catch (e) { msg.textContent = String(e); } });
    $("dg-off").addEventListener("click", async () => { if (!confirm("¿Desconectar tu cuenta de Garmin? Se borrarán también los entrenos y actividades de Garmin guardados en tu cuenta.")) return; msg.textContent = ""; try { await desconectar(); } catch (e) { msg.textContent = String(e); } pinta(); });
    pinta();
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", montarCuenta) : montarCuenta();
})();
