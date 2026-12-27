/* ENDURACE LAB · Panel de entrenador → «Tu formulario de captación» (fase 1: crear el formulario y copiar el enlace).
   Tabla «captacion» con RLS: cada entrenador solo ve y cambia el suyo. Las solicitudes llegan por la función «captacion». */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const WEB = "endurace-lab.com/c/";
  const aSlug = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  let U = null, F = null, montado = false;

  const sb = () => Cuenta.sb();
  function errorTexto(e) {
    const m = String((e && (e.message || e.details)) || e);
    if (/duplicate|unique|23505/i.test(m)) return "Esa dirección ya la usa otro entrenador. Prueba con otra.";
    if (/slug/i.test(m) && /check/i.test(m)) return "La dirección solo puede llevar letras, números y guiones (de 3 a 40).";
    if (/nombre/i.test(m) && /check/i.test(m)) return "Escribe tu nombre (de 2 a 80 letras).";
    return "No se ha podido guardar. Inténtalo de nuevo.";
  }

  function pintar(cuenta) {
    const box = $("cap"); box.hidden = false;
    if (!F) {
      const n = (U.user_metadata && (U.user_metadata.full_name || (U.user_metadata.perfil || {}).nombre)) || "";
      box.innerHTML = `<h2>TU FORMULARIO DE CAPTACIÓN</h2>
        <p class="ed-para" style="margin:0 0 6px">Cambia el Typeform de tu bio de Instagram por tu propio formulario. Las solicitudes te llegan aquí, listas para convertir en deportistas.</p>
        <form class="cap-f" id="cap-f">
          <label>Tu nombre o el de tu equipo<input id="cap-nombre" maxlength="80" required value="${esc(n)}"></label>
          <label>Tu dirección<span class="cap-url"><span>${WEB}</span><input id="cap-slug" maxlength="40" required pattern="[a-z0-9][a-z0-9\\-]{1,38}[a-z0-9]" value="${esc(aSlug(n))}"></span></label>
          <div class="en-acc"><button class="button button-orange" type="submit">Crear mi formulario</button></div>
          <p class="ed-msg" id="cap-msg" aria-live="polite"></p>
        </form>`;
      $("cap-nombre").addEventListener("input", e => { const s = $("cap-slug"); if (!s.dataset.tocado) s.value = aSlug(e.target.value); });
      $("cap-slug").addEventListener("input", e => { e.target.dataset.tocado = "1"; e.target.value = aSlug(e.target.value); });
      $("cap-f").addEventListener("submit", guardar);
      return;
    }
    const url = WEB + F.slug;
    box.innerHTML = `<div class="cap-cab"><h2>TU FORMULARIO DE CAPTACIÓN</h2>${cuenta ? `<span class="cap-n">${cuenta.total === 1 ? "1 solicitud" : `${cuenta.total} solicitudes`}${cuenta.nuevas ? ` · <b>${cuenta.nuevas === 1 ? "1 nueva" : `${cuenta.nuevas} nuevas`}</b>` : ""}</span>` : ""}</div>
      <div class="cap-link"><a href="https://www.${url}" target="_blank" rel="noopener">${esc(url)}</a>
        <button type="button" class="ed-mini" id="cap-copiar">Copiar enlace</button>
        <button type="button" class="ed-mini" id="cap-copiar-ig">Copiar enlace para Instagram</button></div>
      <p class="ed-para cap-nota">Ponlo en tu bio. El de Instagram lleva <code>?utm_source=instagram</code> para que sepas de dónde llega cada solicitud.${F.activo ? "" : " <b>Ahora está desactivado</b>: nadie puede rellenarlo."}</p>
      ${"directorio" in F && !F.directorio ? `<p class="ed-para cap-nota" id="cap-dir-av">También puedes aparecer gratis en el <a href="entrenadores">directorio de entrenadores</a>. <button type="button" class="ed-mini" id="cap-dir-ir">Aparecer en el directorio</button></p>` : ""}
      <details class="cap-ed"><summary>Editar formulario</summary>
        <form class="cap-f" id="cap-f">
          <label>Tu nombre o el de tu equipo<input id="cap-nombre" maxlength="80" required value="${esc(F.nombre)}"></label>
          <label>Tu dirección<span class="cap-url"><span>${WEB}</span><input id="cap-slug" maxlength="40" required value="${esc(F.slug)}"></span></label>
          <label>Titular <small>(lo primero que se ve)</small><input id="cap-titular" maxlength="140" placeholder="Cuéntame tu objetivo y lo preparamos juntos" value="${esc(F.titular || "")}"></label>
          <label>Texto de bienvenida<textarea id="cap-intro" maxlength="400" rows="3" placeholder="Responde unas preguntas rápidas y me pondré en contacto contigo.">${esc(F.intro || "")}</textarea></label>
          <label>Correo para los avisos <small>(si lo dejas vacío, el de tu cuenta)</small><input id="cap-aviso" type="email" maxlength="254" value="${esc(F.aviso_email || "")}"></label>
          <label class="cap-chk"><input type="checkbox" id="cap-activo"${F.activo ? " checked" : ""}> Formulario activo</label>
          ${"directorio" in F ? directorio() : ""}
          <div class="en-acc"><button class="button button-orange" type="submit">Guardar</button></div>
          <p class="ed-msg" id="cap-msg" aria-live="polite"></p>
        </form></details>`;
    const copiar = async (t, b) => { try { await navigator.clipboard.writeText(t); b.textContent = "Copiado ✓"; } catch (e) { prompt("Copia el enlace:", t); } };
    $("cap-copiar").onclick = e => copiar("https://www." + url, e.target);
    $("cap-copiar-ig").onclick = e => copiar("https://www." + url + "?utm_source=instagram&utm_medium=bio", e.target);
    $("cap-slug").addEventListener("input", e => { e.target.value = aSlug(e.target.value); });
    $("cap-f").addEventListener("submit", guardar);
    if ($("cap-dir")) $("cap-dir").addEventListener("change", e => { $("cap-dir-x").hidden = !e.target.checked; });
    const alDirectorio = marcar => { const d = document.querySelector(".cap-ed"), c = $("cap-dir"); if (!d || !c) return; d.open = true; if (marcar && !c.checked) { c.checked = true; $("cap-dir-x").hidden = false; } setTimeout(() => c.closest("fieldset").scrollIntoView({ behavior: "smooth", block: "center" }), 60); };
    if ($("cap-dir-ir")) $("cap-dir-ir").onclick = () => alDirectorio(true);
    if (window.__h0 === "directorio" || location.hash === "#directorio") { window.__h0 = ""; alDirectorio(false); }
  }

  /* Ficha del directorio público (/entrenadores): la revisa Joan antes de que salga */
  const DEP = { Running: "Running", Trail: "Trail", Triatlón: "Triatlón", Ciclismo: "Ciclismo", Natación: "Natación", Fuerza: "Fuerza" };   /* clave: lo que se guarda; valor: lo que se lee */
  function directorio() {
    const d = F.deportes || [];
    return `<fieldset class="cap-dir"><legend>Directorio de entrenadores</legend>
      <label class="cap-chk"><input type="checkbox" id="cap-dir"${F.directorio ? " checked" : ""}> Aparecer en endurace-lab.com/entrenadores</label>
      <p class="cap-est">${F.directorio ? (F.directorio_ok ? "Publicada ✓" : "Pendiente de revisión: sale en unos días.") : "Gratis y sin comisión. Reviso cada ficha antes de publicarla."}</p>
      <div id="cap-dir-x"${F.directorio ? "" : " hidden"}>
        <div class="cap-chips">${Object.entries(DEP).map(([v, t]) => `<label><input type="checkbox" name="cap-dep" value="${v}"${d.includes(v) ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>
        <label>Cómo trabajas<select id="cap-mod">${[["online", "Online"], ["presencial", "Presencial"], ["las dos", "Online y presencial"]].map(([v, t]) => `<option value="${v}"${F.modalidad === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label>Ciudad <small>(si trabajas en persona)</small><input id="cap-ciudad" maxlength="60" value="${esc(F.ciudad || "")}"></label>
        <label>Precio desde, al mes <small>(en euros, opcional)</small><input id="cap-precio" type="number" inputmode="numeric" min="0" max="2000" step="1" value="${F.precio_desde ?? ""}"></label>
        <label>Tu titulación<input id="cap-titu" maxlength="120" placeholder="Ej.: Grado en CAFYD, entrenador nacional de triatlón" value="${esc(F.titulacion || "")}"></label>
      </div></fieldset>`;
  }

  async function guardar(e) {
    e.preventDefault();
    const m = $("cap-msg"), v = id => ($(id) ? $(id).value.trim() : undefined);
    const fila = { entrenador: U.id, nombre: v("cap-nombre"), slug: aSlug(v("cap-slug")) };
    if (F) Object.assign(fila, { titular: v("cap-titular") || null, intro: v("cap-intro") || null, aviso_email: v("cap-aviso") || null, activo: $("cap-activo").checked });
    if ($("cap-dir")) {
      const deps = [...document.querySelectorAll('[name="cap-dep"]:checked')].map(x => x.value), pr = parseInt(v("cap-precio"), 10);
      Object.assign(fila, { directorio: $("cap-dir").checked, deportes: deps, modalidad: v("cap-mod"), ciudad: v("cap-ciudad") || null, precio_desde: pr > 0 ? pr : null, titulacion: v("cap-titu") || null });
      if (fila.directorio && !deps.length) { m.textContent = "Marca al menos un deporte para salir en el directorio."; return; }
      if (fila.directorio && !fila.titulacion) { m.textContent = "Escribe tu titulación. Si no tienes, pon «Sin titulación oficial»."; return; }
    }
    if (fila.slug.length < 3) { m.textContent = "La dirección tiene que tener al menos 3 letras o números."; return; }
    m.textContent = "Guardando…";
    try {
      const { error } = await (await sb()).from("captacion").upsert(fila, { onConflict: "entrenador" });
      if (error) throw error;
      if (!F && window.Medir) Medir("captacion_creada");
      await cargar();
    } catch (err) { console.error(err); m.textContent = errorTexto(err); }
  }

  async function cargar() {
    const c = await sb();
    const { data, error } = await c.from("captacion").select("*").eq("entrenador", U.id).maybeSingle();
    if (error) { console.error(error); $("cap").hidden = true; return; }   /* tabla aún sin crear: no se enseña nada */
    F = data;
    let cuenta = null;
    if (F) {
      const [t, n] = await Promise.all([
        c.from("solicitudes").select("id", { count: "exact", head: true }).eq("entrenador", U.id),
        c.from("solicitudes").select("id", { count: "exact", head: true }).eq("entrenador", U.id).eq("estado", "nuevo"),
      ]);
      cuenta = { total: t.count || 0, nuevas: n.count || 0 };
    }
    pintar(cuenta);
  }

  async function montar() {
    if (montado || !$("cap") || !window.Cuenta || !Cuenta.activo) return;
    montado = true;
    U = await Cuenta.usuario().catch(() => null); if (!U) return;
    cargar();
  }
  /* Se monta cuando el panel de entrenador se hace visible */
  const panel = $("en-panel");
  if (panel) {
    if (!panel.hidden) montar();
    new MutationObserver(() => { if (!panel.hidden) montar(); }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  }
})();
