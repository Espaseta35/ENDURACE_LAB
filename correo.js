/* ENDURACE LAB · Correo semanal, el domingo por la tarde: tus entrenos de la semana que viene. Se activa en tu plan o en Mi cuenta → Ajustes.
   En la tabla «correo_semanal» solo se guarda si lo quieres y lo que queda de tu plan; al quitarlo se borra.
   Lo manda la función «correo-lunes» de Supabase. Mientras no esté encendida (correo_disponible), aquí no se ve nada. */
(() => {
  const EN = document.documentElement.lang === "en";
  let listo = null, F = null, U = null;
  const sb = () => Cuenta.sb();
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* Lo que queda de plan, tal como lo deja plan.js para la página «Hoy» */
  function miPlan() {
    try { const p = JSON.parse(localStorage.getItem("endurace-plan-hoy")); if (!p || !p.f || !Array.isArray(p.L)) return null;
      return { n: p.n, f: p.f, N: p.N, L: [...(p.P || []), ...p.L].map(x => [x.f, x.dep, x.n, x.min, x.d || "", x.i, x.r]) }; } catch (e) { return null; }
  }
  const huella = p => { const t = JSON.stringify(p); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return t.length + "." + h; };

  function preparar() {
    if (!listo) listo = (async () => {
      try {
        if (!window.Cuenta || !Cuenta.activo) return false;
        U = await Cuenta.usuario(); if (!U) return false;
        const c = await sb(), d = await c.rpc("correo_disponible"); if (d.error || d.data !== true) return false;
        const r = await c.from("correo_semanal").select("activo").eq("user_id", U.id).maybeSingle(); if (r.error) return false;
        F = r.data; return true;
      } catch (e) { return false; }
    })();
    return listo;
  }
  async function cambiar(si) {
    const c = await sb(), d = { activo: si, idioma: EN ? "en" : "es", plan: si ? miPlan() : null };
    const { error } = F ? await c.from("correo_semanal").update(d).eq("user_id", U.id) : await c.from("correo_semanal").insert(d);
    if (error) throw error;
    F = { activo: si }; try { localStorage.setItem("endurace-correo", si ? huella(d.plan) : ""); } catch (e) {}
    if (window.Medir) Medir(si ? "correo_activado" : "correo_quitado");
  }
  /* Si lo tienes activado y tu plan ha cambiado, se sube el nuevo */
  let espera = 0;
  function sube() {
    clearTimeout(espera); espera = setTimeout(async () => {
      if (!(await preparar()) || !F || !F.activo) return;
      const p = miPlan(), h = huella(p); try { if (localStorage.getItem("endurace-correo") === h) return; } catch (e) {}
      const { error } = await (await sb()).from("correo_semanal").update({ plan: p, idioma: EN ? "en" : "es" }).eq("user_id", U.id);
      if (!error) try { localStorage.setItem("endurace-correo", h); } catch (e) {}
    }, 2500);
  }
  /* Tarjeta para activarlo o quitarlo. Devuelve sin pintar nada si el correo aún no está en marcha */
  async function tarjeta(caja) {
    if (!caja || !(await preparar())) return;
    const pinta = msg => {
      const si = !!(F && F.activo);
      caja.innerHTML = `<h3>Tu semana, cada domingo</h3><p>${si ? `Te llega a <b>${esc(U.email)}</b> el domingo por la tarde, con los entrenos de la semana que viene y cómo ha ido esta.` : `Un correo el domingo por la tarde con los entrenos de la semana que viene y cómo ha ido esta. Con LAB PRO, también tu estado.`}</p>
        <div class="save-actions"><button type="button" class="button ${si ? "button-outline" : "button-orange"}" data-correo="${si ? "no" : "si"}">${si ? "Dejar de recibirlo" : "Recibirlo"}</button><span class="acc-msg" aria-live="polite">${msg || ""}</span></div>`;
      caja.hidden = false;
    };
    pinta();
    if (caja.dataset.ok) return; caja.dataset.ok = "1";
    caja.addEventListener("click", async e => {
      const b = e.target.closest("[data-correo]"); if (!b) return; b.disabled = true;
      try { await cambiar(b.dataset.correo === "si"); pinta(F.activo ? "Hecho ✓ El próximo domingo por la tarde te llega el primero." : "Hecho. Ya no te llegará."); }
      catch (err) { console.error(err); pinta("No se ha podido guardar. Inténtalo de nuevo."); }
    });
  }
  window.CorreoLunes = { tarjeta, sube };

  /* Mi cuenta → Ajustes */
  const aj = document.getElementById("d-correo"), dash = document.getElementById("acc-dash");
  if (aj && dash) { const v = () => { if (!dash.hidden) tarjeta(aj); }; v(); new MutationObserver(v).observe(dash, { attributes: true, attributeFilter: ["hidden"] }); }
})();
