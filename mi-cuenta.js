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
    $("#acc-dash").hidden = true; $("#acc-top").hidden = false; $("#acc-recover").hidden = true; $("#acc-login").hidden = false;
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

  /* ===== Panel personal ===== */
  const DEP = { tri: "Triatlón", run: "Running", bike: "Ciclismo", otro: "Resistencia" };
  const DIST = { corta: "5K–10K", media: "media maratón", maraton: "maratón", h70: "medio Ironman", im: "Ironman" };
  const seg = t => { const p = String(t || "").trim().split(":").map(Number); return p.length > 1 && p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
  const mmss = x => { x = Math.round(x); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), r = x % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0"); };
  const leerLocal = () => { try { return JSON.parse(localStorage.getItem("endurace-carrera")); } catch (e) { return null; } };

  function tab(k) {
    const T = ["resumen", "datos", "historial", "ajustes"]; if (!T.includes(k)) k = "resumen";
    T.forEach(t => { $("#dt-" + t).setAttribute("aria-selected", String(t === k)); $("#dp-" + t).hidden = t !== k; });
    if (location.hash.slice(1) !== k) history.replaceState(null, "", location.pathname + location.search + "#" + k);
  }
  document.querySelectorAll("[data-dtab]").forEach(b => b.addEventListener("click", () => tab(b.dataset.dtab)));
  document.addEventListener("click", e => { const a = e.target.closest("[data-goto]"); if (a) { e.preventDefault(); tab(a.dataset.goto); scrollTo({ top: 0, behavior: "smooth" }); } });

  let estado = { u: null, d: {}, perfil: null, lista: [] };

  async function dentro(u) {
    $("#acc-top").hidden = true; $("#acc-dash").hidden = false;
    estado.u = u; estado.d = (u.user_metadata && u.user_metadata.perfil) || {};
    $("#acc-email-me").textContent = u.email || "";
    cabecera();
    rellenarFormulario();
    const nuevo = !estado.d.nombre;
    $("#d-welcome").hidden = !nuevo;
    const h0 = location.hash.slice(1); tab(["datos", "historial", "ajustes"].includes(h0) ? h0 : nuevo ? "datos" : "resumen");
    C.sincronizarCarrera().catch(() => {});
    try { [estado.lista, estado.perfil] = await Promise.all([C.informes(), C.perfil()]); }
    catch (e) { console.error(e); $("#acc-list").innerHTML = `<p class="need">No he podido cargar tu historial. Recarga la página en un momento.</p>`; }
    $("#acc-empty").hidden = estado.lista.length > 0;
    pintarAvatar(); rellenarFormulario();
    pintarTendencia(estado.lista); pintarLista(estado.lista); tarjetas();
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
    try { f ? localStorage.setItem("endurace-foto", f) : localStorage.removeItem("endurace-foto"); } catch (e) {}
  }

  $("#d-photo").addEventListener("change", async e => {
    const file = e.target.files[0], msg = $("#d-photo-msg"); e.target.value = "";
    if (!file) return;
    if (file.size > 15e6) { msg.textContent = "La imagen es demasiado grande (máximo 15 MB)."; return; }
    msg.textContent = "Subiendo…";
    try {
      const foto = await C.reducirFoto(file);
      await C.guardarFoto(foto);
      estado.perfil = { ...(estado.perfil || {}), foto }; pintarAvatar(); msg.textContent = "Foto guardada ✓";
    } catch (err) {
      console.error(err);
      msg.textContent = err.message === "no-imagen" ? "Ese archivo no es una imagen válida." : /foto|column/i.test(err.message || "") ? "La foto todavía no está activada en el servidor." : C.mensaje(err);
    }
  });
  $("#d-photo-del").addEventListener("click", async () => {
    const msg = $("#d-photo-msg");
    try { await C.guardarFoto(null); estado.perfil = { ...(estado.perfil || {}), foto: null }; pintarAvatar(); msg.textContent = "Foto quitada."; }
    catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
  });

  function carrera() { const p = estado.perfil && estado.perfil.carrera; return (p && p.d) ? p : leerLocal(); }

  function tarjetas() {
    const d = estado.d, C1 = [], c = carrera(), L = estado.lista, ult = L[L.length - 1];
    /* Carrera */
    if (c && c.d) {
      const dias = Math.round((new Date(c.d + "T00:00:00") - new Date().setHours(0, 0, 0, 0)) / 864e5);
      C1.push(dias >= 0 ? `<article class="dcard dcard-race"><p class="eyebrow">TU CARRERA</p><h3>${esc(c.n || "Tu " + (DIST[c.k] || "carrera"))}</h3>
        <p class="dbig">${dias === 0 ? "¡HOY!" : dias >= 14 ? Math.floor(dias / 7) + "<small> semanas</small>" : dias + "<small> días</small>"}</p><p class="mute">${fecha(c.d)}${dias > 0 ? ` · faltan ${dias} días` : ""}</p>
        <a class="text-link" href="laboratorio#cuenta">Ver en qué fase estás <span>↗</span></a></article>`
        : `<article class="dcard"><p class="eyebrow">TU CARRERA</p><h3>${esc(c.n || "Tu carrera")}</h3><p>Fue el ${fecha(c.d)}. ¿Cuál es la siguiente?</p><a class="text-link" href="#datos" data-goto="datos">Añadir otra carrera <span>↗</span></a></article>`);
    } else C1.push(`<article class="dcard dcard-cta"><p class="eyebrow">TU CARRERA</p><h3>¿Cuál es tu objetivo?</h3><p>Añade tu carrera y verás cuántas semanas faltan y qué toca entrenar.</p><a class="button button-orange" href="#datos" data-goto="datos">Añadir mi carrera</a></article>`);
    /* Último informe */
    if (ult) {
      const x = ult.datos || {}, ef = (x.eficiencia || [])[0];
      C1.push(`<article class="dcard"><p class="eyebrow">TU ÚLTIMO INFORME</p><h3>${fecha(ult.desde)} – ${fecha(ult.hasta)}</h3>
        <div class="dstats"><div><b>${fmt(x.ctl, 0)}</b>forma</div><div><b>${x.tsb == null ? "–" : (x.tsb > 0 ? "+" : "") + fmt(x.tsb, 0)}</b>frescura</div><div><b>${ef ? (ef.cambio >= 0 ? "+" : "") + fmt(ef.cambio, 0) + "%" : "–"}</b>motor</div></div>
        <a class="text-link" href="#historial" data-goto="historial">Ver mi evolución <span>↗</span></a></article>`);
    } else C1.push(`<article class="dcard dcard-cta"><p class="eyebrow">TU PRIMER INFORME</p><h3>Sube tu CSV</h3><p>Exporta tus entrenos de TrainingPeaks y guarda el informe: aquí verás cómo evoluciona tu forma.</p><a class="button button-orange" href="laboratorio#informe">Ir al laboratorio</a></article>`);
    /* Zonas personales */
    const z = [];
    if (d.fcmax && d.fcrep) { const a = +d.fcrep, b = +d.fcmax; z.push(["Pulso Z2", `${Math.round(a + .6 * (b - a))}–${Math.round(a + .7 * (b - a))}`, "ppm"]); }
    const rt = seg(d.umbral); if (rt) z.push(["Ritmo Z2", `${mmss(rt * 1.29)}–${mmss(rt * 1.14)}`, "/km"]);
    if (+d.ftp) z.push(["Bici Z2", `${Math.round(d.ftp * .56)}–${Math.round(d.ftp * .75)}`, "W"]);
    const t10 = seg(d.m10k); if (t10) z.push(["Maratón estimado", mmss(t10 * Math.pow(4.2195, 1.06)), ""]);
    C1.push(z.length ? `<article class="dcard"><p class="eyebrow">TUS ZONAS</p><h3>Tu rodaje suave</h3><ul class="dzones">${z.map(r => `<li><span>${r[0]}</span><b>${r[1]}<small> ${r[2]}</small></b></li>`).join("")}</ul><a class="text-link" href="laboratorio#zonas">Ver todas tus zonas <span>↗</span></a></article>`
      : `<article class="dcard dcard-cta"><p class="eyebrow">TUS ZONAS</p><h3>Tus zonas, siempre a mano</h3><p>Pon tu pulso máximo y en reposo, tu ritmo umbral o tu FTP y te las calculo aquí.</p><a class="button button-orange" href="#datos" data-goto="datos">Poner mis valores</a></article>`);
    /* Perfil completado */
    const campos = ["nombre", "deporte", "objetivo", "peso", "fcmax", "fcrep", "umbral", "ftp", "m10k"], hechos = campos.filter(k => d[k]).length + (c && c.d ? 1 : 0), pct = Math.round(hechos / (campos.length + 1) * 100);
    if (pct < 100) C1.push(`<article class="dcard"><p class="eyebrow">TU PERFIL</p><h3>Completado al ${pct} %</h3><div class="dprog"><i style="width:${pct}%"></i></div><p class="mute">Con tus datos, las calculadoras del laboratorio se rellenan solas.</p><a class="text-link" href="#datos" data-goto="datos">Completar mis datos <span>↗</span></a></article>`);
    $("#d-cards").innerHTML = C1.join("");
  }

  function rellenarFormulario() {
    const f = $("#d-form"), d = estado.d, c = carrera() || {};
    ["nombre", "deporte", "objetivo", "peso", "fcmax", "fcrep", "umbral", "ftp", "m10k"].forEach(k => { if (f[k]) f[k].value = d[k] ?? ""; });
    f.c_n.value = c.n || ""; f.c_d.value = c.d || ""; f.c_k.value = c.k || "maraton";
  }

  $("#d-form").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, msg = $("#d-form-msg"), btn = f.querySelector("button[type=submit]"), v = k => f[k].value.trim();
    const num = (k, lo, hi) => { const x = v(k); if (!x) return ""; const n = +x.replace(",", "."); return n >= lo && n <= hi ? n : null; };
    const d = { nombre: v("nombre"), deporte: v("deporte"), objetivo: v("objetivo"), peso: num("peso", 30, 150), fcmax: num("fcmax", 140, 220), fcrep: num("fcrep", 30, 90), umbral: v("umbral"), ftp: num("ftp", 80, 500), m10k: v("m10k") };
    const mal = [["peso", "el peso (30–150 kg)"], ["fcmax", "el pulso máximo (140–220)"], ["fcrep", "el pulso en reposo (30–90)"], ["ftp", "el FTP (80–500 W)"]].find(([k]) => d[k] === null);
    if (mal) { msg.textContent = `Revisa ${mal[1]}.`; f[mal[0]].focus(); return; }
    if (d.umbral && !(seg(d.umbral) >= 120 && seg(d.umbral) <= 600)) { msg.textContent = "Escribe el ritmo umbral como 4:10 (minutos:segundos por km)."; f.umbral.focus(); return; }
    if (d.m10k && !(seg(d.m10k) >= 1500 && seg(d.m10k) <= 6000)) { msg.textContent = "Escribe tu marca de 10K como 45:00."; f.m10k.focus(); return; }
    if (d.fcmax && d.fcrep && d.fcmax - d.fcrep < 40) { msg.textContent = "El pulso máximo tiene que ser bastante mayor que el de reposo."; f.fcmax.focus(); return; }
    Object.keys(d).forEach(k => { if (d[k] === "") delete d[k]; });
    btn.disabled = true; msg.textContent = "Guardando…";
    try {
      await C.guardarDatos(d);
      const p = await C.perfil().catch(() => null);
      const extra = p && p.consentimiento ? {} : { consentimiento: new Date().toISOString() };
      const car = v("c_d") ? { n: v("c_n"), d: v("c_d"), k: v("c_k") } : null;
      await C.guardarPerfil({ ...extra, carrera: car });
      try { car ? localStorage.setItem("endurace-carrera", JSON.stringify(car)) : localStorage.removeItem("endurace-carrera"); } catch (err) {}
      estado.d = d; estado.perfil = { ...(p || {}), ...extra, carrera: car };
      cabecera(); tarjetas();
      msg.textContent = "Guardado ✓ Ya puedes usar las calculadoras con tus valores.";
      if (!$("#d-welcome").hidden) { $("#d-welcome").hidden = true; setTimeout(() => { tab("resumen"); scrollTo({ top: 0, behavior: "smooth" }); }, 900); }
    } catch (err) { console.error(err); msg.textContent = C.mensaje(err); }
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
      try { await C.borrarInforme(+art.dataset.id); estado.lista = await C.informes(); $("#acc-empty").hidden = estado.lista.length > 0; pintarTendencia(estado.lista); pintarLista(estado.lista); tarjetas(); }
      catch (e) { console.error(e); b.disabled = false; alert("No se ha podido borrar. Inténtalo de nuevo."); }
    }));
  }

  $("#acc-export").addEventListener("click", async () => {
    try {
      const [u, perfil, informes] = await Promise.all([C.usuario(), C.perfil(), C.informes()]);
      const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), cuenta: { email: u.email, creada: u.created_at, datos: (u.user_metadata || {}).perfil || {} }, perfil, informes }, null, 2)], { type: "application/json" });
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
