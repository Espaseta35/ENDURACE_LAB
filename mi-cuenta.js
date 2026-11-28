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

  async function iniciar() {
    let u = null;
    try { u = await C.usuario(); } catch (e) { console.error(e); }
    if (location.hash.includes("access_token") || location.hash.includes("error")) history.replaceState(null, "", location.pathname + location.search);
    if (u && esRecuperacion) { $("#acc-recover").hidden = false; $("#acc-newpass").focus(); return; }
    if (u && volver === "laboratorio") { location.replace("laboratorio#informe"); return; }
    u ? dentro(u) : fuera();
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
    $("#acc-in").hidden = true; $("#acc-hist").hidden = true; $("#acc-recover").hidden = true; $("#acc-login").hidden = false;
    if (C.google) $("#acc-google").hidden = false;
    if (params.get("modo") === "crear") ponerModo("crear");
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
      if (modo === "entrar") { await C.entrarPassword(email, pass); return iniciar(); }
      const r = await C.registrar(email, pass, volver);
      if (r.sesion) return iniciar();
      msg.innerHTML = `<b>¡Cuenta creada!</b> Te he enviado un correo a ${esc(email)} para confirmarla. Ábrelo y ya podrás entrar con tu contraseña.`;
    } catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
    finally { btn.disabled = false; }
  });

  $("#acc-forgot").addEventListener("click", async () => {
    const email = $("#acc-email").value.trim(), msg = $("#acc-login-msg");
    if (!correoOk(email)) { msg.textContent = "Escribe arriba tu correo y vuelve a pulsar «¿Has olvidado tu contraseña?»."; $("#acc-email").focus(); return; }
    msg.textContent = "Enviando…";
    try { await C.recuperar(email); msg.innerHTML = `Si existe una cuenta con ${esc(email)}, te llegará un correo para poner una contraseña nueva.`; }
    catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
  });

  $("#acc-magic").addEventListener("click", async () => {
    const email = $("#acc-email").value.trim(), msg = $("#acc-login-msg");
    if (!correoOk(email)) { msg.textContent = "Escribe arriba tu correo y vuelve a pulsar el botón."; $("#acc-email").focus(); return; }
    msg.textContent = "Enviando…";
    try { await C.entrarEmail(email, volver); msg.innerHTML = `<b>Revisa tu correo.</b> Te he enviado un enlace a ${esc(email)} para entrar. Si no lo ves en un par de minutos, mira en spam.`; }
    catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
  });

  $("#acc-google").addEventListener("click", () => C.entrarGoogle(volver).catch(e => { console.error(e); $("#acc-login-msg").textContent = "No se ha podido abrir Google."; }));
  $("#acc-logout").addEventListener("click", async () => { await C.salir(); location.reload(); });

  /* Contraseña nueva: tras «he olvidado mi contraseña» o desde la cuenta */
  async function nuevaPassword(input, msg, despues) {
    const v = input.value;
    if (v.length < 8) { msg.textContent = "La contraseña necesita al menos 8 caracteres."; input.focus(); return; }
    msg.textContent = "Guardando…";
    try { await C.cambiarPassword(v); input.value = ""; msg.textContent = "Contraseña guardada ✓"; if (despues) despues(); }
    catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
  }
  $("#acc-recover-form").addEventListener("submit", e => { e.preventDefault(); nuevaPassword($("#acc-newpass"), $("#acc-recover-msg"), () => setTimeout(async () => { $("#acc-recover").hidden = true; dentro(await C.usuario()); }, 900)); });
  $("#acc-setpass-form").addEventListener("submit", e => { e.preventDefault(); nuevaPassword($("#acc-setpass"), $("#acc-setpass-msg")); });

  async function dentro(u) {
    $("#acc-login").hidden = true; $("#acc-in").hidden = false; $("#acc-hist").hidden = false;
    $("#acc-email-me").textContent = u.email || "";
    C.sincronizarCarrera().catch(() => {});
    let lista = [], perfil = null;
    try { [lista, perfil] = await Promise.all([C.informes(), C.perfil()]); }
    catch (e) { console.error(e); $("#acc-list").innerHTML = `<p class="need">No he podido cargar tu historial. Recarga la página en un momento.</p>`; return; }
    pintarCarrera(perfil && perfil.carrera);
    $("#acc-empty").hidden = lista.length > 0;
    pintarTendencia(lista);
    pintarLista(lista);
  }

  function pintarCarrera(c) {
    if (!c || !c.d) { $("#acc-race").innerHTML = ""; return; }
    const dias = Math.ceil((new Date(c.d + "T00:00:00") - new Date().setHours(0, 0, 0, 0)) / 864e5);
    $("#acc-race").innerHTML = dias >= 0 ? `<div class="acc-card acc-racecard"><p class="eyebrow">TU CARRERA</p><p><b>${esc(c.n || "Tu carrera")}</b> · ${fecha(c.d)} · ${dias >= 14 ? Math.floor(dias / 7) + " semanas" : dias + " días"}</p><a class="text-link" href="laboratorio#cuenta">Ver cuenta atrás <span>↗</span></a></div>` : "";
  }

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
      try { await C.borrarInforme(+art.dataset.id); const u = await C.usuario(); dentro(u); }
      catch (e) { console.error(e); b.disabled = false; alert("No se ha podido borrar. Inténtalo de nuevo."); }
    }));
  }

  $("#acc-export").addEventListener("click", async () => {
    try {
      const [u, perfil, informes] = await Promise.all([C.usuario(), C.perfil(), C.informes()]);
      const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), cuenta: { email: u.email, creada: u.created_at }, perfil, informes }, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "endurace-lab-mis-datos.json"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { console.error(e); $("#acc-data-msg").textContent = "No se han podido descargar tus datos."; }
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

  iniciar();
})();
