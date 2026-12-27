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
    if (/duplicate|unique|23505/i.test(m)) return "Another coach already uses that address. Try a different one.";
    if (/slug/i.test(m) && /check/i.test(m)) return "The address can only contain letters, numbers and hyphens (3 to 40).";
    if (/nombre/i.test(m) && /check/i.test(m)) return "Write your name (2 to 80 characters).";
    return "Could not save. Please try again.";
  }

  function pintar(cuenta) {
    const box = $("cap"); box.hidden = false;
    if (!F) {
      const n = (U.user_metadata && (U.user_metadata.full_name || (U.user_metadata.perfil || {}).nombre)) || "";
      box.innerHTML = `<h2>YOUR CLIENT FORM</h2>
        <p class="ed-para" style="margin:0 0 6px">Swap the Typeform in your Instagram bio for your own form. Requests reach you here, ready to turn into athletes.</p>
        <form class="cap-f" id="cap-f">
          <label>Your name or your team's<input id="cap-nombre" maxlength="80" required value="${esc(n)}"></label>
          <label>Your address<span class="cap-url"><span>${WEB}</span><input id="cap-slug" maxlength="40" required pattern="[a-z0-9][a-z0-9\\-]{1,38}[a-z0-9]" value="${esc(aSlug(n))}"></span></label>
          <div class="en-acc"><button class="button button-orange" type="submit">Create my form</button></div>
          <p class="ed-msg" id="cap-msg" aria-live="polite"></p>
        </form>`;
      $("cap-nombre").addEventListener("input", e => { const s = $("cap-slug"); if (!s.dataset.tocado) s.value = aSlug(e.target.value); });
      $("cap-slug").addEventListener("input", e => { e.target.dataset.tocado = "1"; e.target.value = aSlug(e.target.value); });
      $("cap-f").addEventListener("submit", guardar);
      return;
    }
    const url = WEB + F.slug;
    box.innerHTML = `<div class="cap-cab"><h2>YOUR CLIENT FORM</h2>${cuenta ? `<span class="cap-n">${cuenta.total === 1 ? "1 request" : `${cuenta.total} requests`}${cuenta.nuevas ? ` · <b>${cuenta.nuevas === 1 ? "1 new" : `${cuenta.nuevas} new`}</b>` : ""}</span>` : ""}</div>
      <div class="cap-link"><a href="https://www.${url}" target="_blank" rel="noopener">${esc(url)}</a>
        <button type="button" class="ed-mini" id="cap-copiar">Copy link</button>
        <button type="button" class="ed-mini" id="cap-copiar-ig">Copy Instagram link</button></div>
      <p class="ed-para cap-nota">Put it in your bio. The Instagram one carries <code>?utm_source=instagram</code> so you know where each request comes from.${F.activo ? "" : " <b>It is switched off right now</b>: nobody can fill it in."}</p>
      ${"directorio" in F && !F.directorio ? `<p class="ed-para cap-nota" id="cap-dir-av">You can also appear for free in the <a href="entrenadores">coach directory</a>. <button type="button" class="ed-mini" id="cap-dir-ir">Appear in the directory</button></p>` : ""}
      <details class="cap-ed"><summary>Edit form</summary>
        <form class="cap-f" id="cap-f">
          <label>Your name or your team's<input id="cap-nombre" maxlength="80" required value="${esc(F.nombre)}"></label>
          <label>Your address<span class="cap-url"><span>${WEB}</span><input id="cap-slug" maxlength="40" required value="${esc(F.slug)}"></span></label>
          <label>Headline <small>(the first thing people see)</small><input id="cap-titular" maxlength="140" placeholder="Tell me your goal and we'll prepare it together" value="${esc(F.titular || "")}"></label>
          <label>Welcome text<textarea id="cap-intro" maxlength="400" rows="3" placeholder="Answer a few quick questions and I'll get in touch.">${esc(F.intro || "")}</textarea></label>
          <label>Email for notifications <small>(leave empty to use your account email)</small><input id="cap-aviso" type="email" maxlength="254" value="${esc(F.aviso_email || "")}"></label>
          <label class="cap-chk"><input type="checkbox" id="cap-activo"${F.activo ? " checked" : ""}> Form active</label>
          ${"directorio" in F ? directorio() : ""}
          <div class="en-acc"><button class="button button-orange" type="submit">Save</button></div>
          <p class="ed-msg" id="cap-msg" aria-live="polite"></p>
        </form></details>`;
    const copiar = async (t, b) => { try { await navigator.clipboard.writeText(t); b.textContent = "Copied ✓"; } catch (e) { prompt("Copy the link:", t); } };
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
  const DEP = { Running: "Running", Trail: "Trail", Triatlón: "Triathlon", Ciclismo: "Cycling", Natación: "Swimming", Fuerza: "Strength" };   /* clave: lo que se guarda; valor: lo que se lee */
  function directorio() {
    const d = F.deportes || [];
    return `<fieldset class="cap-dir"><legend>Coach directory</legend>
      <label class="cap-chk"><input type="checkbox" id="cap-dir"${F.directorio ? " checked" : ""}> Appear at endurace-lab.com/entrenadores</label>
      <p class="cap-est">${F.directorio ? (F.directorio_ok ? "Published ✓" : "Waiting for review: it'll be live in a few days.") : "Free and with no commission. I review every profile before publishing it."}</p>
      <div id="cap-dir-x"${F.directorio ? "" : " hidden"}>
        <div class="cap-chips">${Object.entries(DEP).map(([v, t]) => `<label><input type="checkbox" name="cap-dep" value="${v}"${d.includes(v) ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>
        <label>How you work<select id="cap-mod">${[["online", "Online"], ["presencial", "In person"], ["las dos", "Online and in person"]].map(([v, t]) => `<option value="${v}"${F.modalidad === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label>City <small>(if you work in person)</small><input id="cap-ciudad" maxlength="60" value="${esc(F.ciudad || "")}"></label>
        <label>Price from, per month <small>(in euros, optional)</small><input id="cap-precio" type="number" inputmode="numeric" min="0" max="2000" step="1" value="${F.precio_desde ?? ""}"></label>
        <label>Your qualification<input id="cap-titu" maxlength="120" placeholder="E.g.: Sports Science degree, national triathlon coach" value="${esc(F.titulacion || "")}"></label>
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
      if (fila.directorio && !deps.length) { m.textContent = "Choose at least one sport to appear in the directory."; return; }
      if (fila.directorio && !fila.titulacion) { m.textContent = "Write your qualification. If you don't have one, put “No official qualification”."; return; }
    }
    if (fila.slug.length < 3) { m.textContent = "The address needs at least 3 letters or numbers."; return; }
    m.textContent = "Saving…";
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
