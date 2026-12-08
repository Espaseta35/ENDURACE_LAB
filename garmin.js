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
  /* Beta: solo se muestra a quien entra con ?garmin=1 (mientras Garmin revisa la app) */
  const beta = (() => { try { if (/[?&]garmin=1/.test(location.search)) localStorage.setItem("endurace-garmin-beta", "1"); if (/[?&]garmin=0/.test(location.search)) localStorage.removeItem("endurace-garmin-beta"); return localStorage.getItem("endurace-garmin-beta") === "1"; } catch (e) { return false; } })();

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
    guarda(null);
    return { ...r, volver: p.volver || "/entrenos" };
  }
  const estado = async () => { try { if (!(await Cuenta.usuario())) return { conectado: false, sinCuenta: true }; return await llamar({ accion: "estado" }); } catch (e) { return { conectado: false, error: String(e) }; } };
  const desconectar = () => llamar({ accion: "desconectar" });
  const enviar = (workout, fecha, extra) => llamar({ accion: "enviar", workout, fecha, ...(extra || {}) });

  /* Tu calendario (entrenos enviados) y tus actividades de Garmin entre dos fechas (cada uno solo ve lo suyo) */
  /* «de»: id de otra cuenta (un atleta tuyo, si eres su entrenador); por defecto, la tuya */
  async function calendario(desde, hasta, de) {
    const u = window.Cuenta && Cuenta.activo ? await Cuenta.usuario() : null;
    if (!u) return { entrenos: [], actividades: [] };
    const sb = await Cuenta.sb(), quien = de || u.id;
    const [e, a] = await Promise.all([
      sb.from("calendario").select("id,fecha,deporte,nombre,minutos,desglose,editor,actividad").eq("user_id", quien).gte("fecha", desde).lte("fecha", hasta).order("fecha").order("id"),
      sb.from("garmin_actividades").select("summary_id,fecha,inicio,deporte,nombre,segundos,metros,fc_media,potencia").eq("user_id", quien).gte("fecha", desde).lte("fecha", hasta).order("inicio"),
    ]);
    if (e.error || a.error) throw "No he podido leer tu calendario.";
    return { entrenos: e.data || [], actividades: a.data || [] };
  }
  const sincronizar = (desde, hasta) => llamar({ accion: "sincronizar", desde, hasta }).catch(() => ({ ok: false }));
  const mover = (id, fecha) => llamar({ accion: "mover", id, fecha });
  const borrar = id => llamar({ accion: "borrar", id });
  const cambiar = (id, workout, extra) => llamar({ accion: "cambiar", id, workout, ...(extra || {}) });

  window.Garmin = { beta, conectar, canjear, estado, desconectar, enviar, calendario, sincronizar, mover, borrar, cambiar };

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
