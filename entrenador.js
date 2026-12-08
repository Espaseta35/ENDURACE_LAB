/* ENDURACE LAB · Entrenadores (fase 1: el entrenador VE el calendario, las actividades y el informe de sus atletas).
   - Mi cuenta → Ajustes → «Tu entrenador»: el atleta crea un enlace de invitación y ve / quita a sus entrenadores.
   - /entrenador: aceptar una invitación y panel con tus atletas.
   Necesita cuenta-config.js, cuenta.js y garmin.js cargados antes. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = "endurace-invitacion", BETA = "endurace-entrenador-beta";
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const lunes = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const masDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const fechaLarga = f => new Date(f + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const beta = (() => { try { if (/[?&]entrenador=1/.test(location.search)) localStorage.setItem(BETA, "1"); if (/[?&]entrenador=0/.test(location.search)) localStorage.removeItem(BETA); return localStorage.getItem(BETA) === "1"; } catch (e) { return false; } })();
  const nombreDe = u => { const m = (u && u.user_metadata) || {}; return (m.perfil && m.perfil.nombre) || m.full_name || m.name || ""; };
  const errorTexto = e => {
    const m = String((e && (e.message || e)) || "");
    return /invitacion_no_valida/.test(m) ? "Esta invitación ya no vale (ha caducado o ya se usó). Pide a tu atleta que te mande otra."
      : /invitacion_propia/.test(m) ? "Esta invitación la has creado tú: mándasela a tu entrenador."
      : /demasiados_entrenadores/.test(m) ? "Puedes tener como máximo 5 entrenadores. Quita alguno antes de invitar a otro."
      : /sin_sesion|JWT/i.test(m) ? "Tu sesión ha caducado. Vuelve a entrar en tu cuenta."
      : "No se ha podido hacer. Revisa tu conexión e inténtalo de nuevo.";
  };
  async function rpc(fn, args) { const { data, error } = await (await Cuenta.sb()).rpc(fn, args); if (error) throw error; return data; }

  /* ===================== Atleta: Mi cuenta → Ajustes ===================== */
  async function montarAtleta() {
    const box = $("de"); if (!box || !window.Cuenta || !Cuenta.activo) return;
    const u = await Cuenta.usuario(); if (!u) return;
    /* Fuera del modo prueba solo sale si ya tienes entrenador: así siempre puedes quitarle el acceso */
    if (!beta) { const { data } = await (await Cuenta.sb()).from("entrenador_atletas").select("id").eq("atleta", u.id).limit(1); if (!data || !data.length) return; }
    box.hidden = false;
    const msg = $("de-msg");
    if (!$("de-nombre").value) $("de-nombre").value = nombreDe(u);
    async function pinta() {
      const { data, error } = await (await Cuenta.sb()).from("entrenador_atletas").select("id,estado,entrenador_nombre,codigo,caduca,aceptado").eq("atleta", u.id).order("creado");
      if (error) { msg.textContent = "No he podido leer tus entrenadores."; return; }
      const act = data.filter(r => r.estado === "activo"), pen = data.find(r => r.estado === "pendiente" && new Date(r.caduca) > new Date());
      $("de-lista").innerHTML = act.map(r => `<li><span><b>${esc(r.entrenador_nombre || "Tu entrenador")}</b><small>Ve tu calendario, tus actividades y tu informe desde el ${new Date(r.aceptado).toLocaleDateString("es-ES")}</small></span><button type="button" class="text-link" data-quitar="${r.id}">Quitar acceso</button></li>`).join("")
        + (pen ? `<li class="pen"><span><b>Invitación pendiente</b><small>Caduca el ${new Date(pen.caduca).toLocaleDateString("es-ES")}. Cuando tu entrenador la acepte, aparecerá aquí.</small></span><button type="button" class="text-link" data-quitar="${pen.id}">Anular</button></li>` : "");
      $("de-lista").hidden = !act.length && !pen;
      if (pen) enlace(pen.codigo); else $("de-link").hidden = true;
    }
    function enlace(c) {
      const url = location.origin + "/entrenador?c=" + c;
      $("de-url").value = url; $("de-link").hidden = false;
    }
    $("de-crear").addEventListener("click", async () => {
      if (!$("de-ok").checked) { msg.textContent = "Marca la casilla para poder compartir tus datos con tu entrenador."; return; }
      msg.textContent = "Creando el enlace…";
      try { const c = await rpc("invitar_entrenador", { nombre: $("de-nombre").value }); msg.textContent = "Enlace creado ✓ Mándaselo a tu entrenador."; await pinta(); enlace(c); }
      catch (e) { console.error(e); msg.textContent = errorTexto(e); }
    });
    $("de-copiar").addEventListener("click", async () => {
      const url = $("de-url").value;
      try { if (navigator.share) await navigator.share({ title: "ENDURACE LAB", text: "Sé mi entrenador en ENDURACE LAB:", url }); else { await navigator.clipboard.writeText(url); msg.textContent = "Enlace copiado ✓"; } }
      catch (e) { $("de-url").select(); }
    });
    $("de-lista").addEventListener("click", async e => {
      const b = e.target.closest("[data-quitar]"); if (!b) return;
      if (!confirm("¿Quitar el acceso? Tu entrenador dejará de ver tus datos al momento.")) return;
      const { error } = await (await Cuenta.sb()).from("entrenador_atletas").delete().eq("id", b.dataset.quitar).eq("atleta", u.id);
      msg.textContent = error ? "No se ha podido quitar. Inténtalo de nuevo." : "Hecho ✓";
      pinta();
    });
    pinta();
  }

  /* ===================== Entrenador: /entrenador ===================== */
  const P = { u: null, atletas: [], sel: null, mes: null, dia: iso(new Date()), datos: null };
  async function montarPanel() {
    if (!$("en-panel")) return;
    const q = new URLSearchParams(location.search); let codigo = q.get("c");
    if (codigo && /^[0-9a-f]{32}$/.test(codigo)) { try { localStorage.setItem(LS, codigo); } catch (e) {} history.replaceState(null, "", location.pathname); }
    else { codigo = null; try { codigo = localStorage.getItem(LS); } catch (e) {} }
    if (!window.Cuenta || !Cuenta.activo) { $("en-estado").textContent = "El servicio de cuentas no está disponible ahora mismo."; return; }
    P.u = await Cuenta.usuario();
    if (codigo) await invitacion(codigo);
    if (!P.u) { $("en-entra").hidden = false; return; }
    await cargarAtletas();
  }
  async function invitacion(codigo) {
    const box = $("en-inv"); box.hidden = false;
    if (!P.u) { $("en-inv-t").textContent = "Te han invitado a ser su entrenador"; $("en-inv-p").innerHTML = "Para aceptar, entra o crea tu cuenta gratis. Después volverás aquí."; $("en-inv-entra").hidden = false; return; }
    let r = null; try { r = ((await rpc("ver_invitacion", { c: codigo })) || [])[0]; } catch (e) { console.error(e); }
    const fuera = t => { $("en-inv-t").textContent = "Invitación no válida"; $("en-inv-p").textContent = t; try { localStorage.removeItem(LS); } catch (e) {} };
    if (!r) return fuera("Este enlace no existe. Pide a tu atleta que te mande uno nuevo.");
    if (r.propia) return fuera("Esta invitación la has creado tú: mándasela a tu entrenador.");
    if (!r.valida) return fuera("Esta invitación ha caducado o ya se usó. Pide a tu atleta que te mande otra.");
    $("en-inv-t").textContent = `${r.atleta_nombre || "Un atleta"} quiere que seas su entrenador`;
    $("en-inv-p").textContent = "Podrás ver su calendario día a día, las actividades que hace con su reloj y su informe de forma y fatiga. No podrás cambiar nada de su cuenta, y tu atleta puede quitarte el acceso cuando quiera.";
    $("en-inv-form").hidden = false; $("en-inv-nombre").value = nombreDe(P.u);
    $("en-inv-ok").onclick = async () => {
      const m = $("en-inv-msg"); m.textContent = "Aceptando…";
      try { const a = await rpc("aceptar_invitacion", { c: codigo, nombre: $("en-inv-nombre").value }); try { localStorage.removeItem(LS); } catch (e) {} box.hidden = true; await cargarAtletas(a); }
      catch (e) { console.error(e); m.textContent = errorTexto(e); }
    };
    $("en-inv-no").onclick = () => { try { localStorage.removeItem(LS); } catch (e) {} box.hidden = true; };
  }
  async function cargarAtletas(abrir) {
    $("en-panel").hidden = false;
    const { data, error } = await (await Cuenta.sb()).from("entrenador_atletas").select("id,atleta,atleta_nombre,aceptado").eq("entrenador", P.u.id).eq("estado", "activo").order("atleta_nombre");
    if (error) { $("en-estado").textContent = "No he podido cargar a tus atletas."; return; }
    P.atletas = data;
    $("en-vacio").hidden = !!data.length;
    $("en-hint").hidden = data.length < 2;
    const ini = iso(lunes()), fin = masDias(ini, 6), hoy = iso(new Date());
    $("en-lista").innerHTML = data.map(a => `<li><button type="button" data-atleta="${a.atleta}"><b>${esc(a.atleta_nombre || "Atleta")}</b><small id="en-res-${a.atleta}">Cargando su semana…</small></button></li>`).join("");
    for (const a of data) {
      GA().calendario(masDias(ini, -21), fin, a.atleta).then(d => {
        const sem = d.entrenos.filter(x => x.fecha >= ini && x.fecha <= fin), hechos = sem.filter(x => x.actividad).length;
        const pasados = sem.filter(x => x.fecha < hoy && !x.actividad).length, ult = d.actividades[d.actividades.length - 1];
        const el = $("en-res-" + a.atleta); if (!el) return;
        el.innerHTML = (sem.length ? `Esta semana: <b>${hechos} de ${sem.length}</b> hechos${pasados ? ` · <span class="no">${pasados} sin hacer</span>` : ""}` : "Sin entrenos esta semana")
          + (ult ? ` · Última actividad: ${new Date(ult.fecha + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric" })}` : "");
      }).catch(() => { const el = $("en-res-" + a.atleta); if (el) el.textContent = "No he podido leer su semana."; });
    }
    if (abrir || data.length === 1) verAtleta(abrir || data[0].atleta);
  }
  const GA = () => window.Garmin;
  function verAtleta(id) {
    const a = P.atletas.find(x => x.atleta === id); if (!a) return;
    P.sel = a; P.mes = new Date(); P.mes.setDate(1); P.dia = iso(new Date()); P.datos = null;
    document.querySelectorAll("#en-lista [data-atleta]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.atleta === id)));
    $("en-ficha").hidden = false;
    $("en-nombre").textContent = a.atleta_nombre || "Atleta";
    $("en-informe").href = "laboratorio?atleta=" + encodeURIComponent(id) + "#informe";
    pintarCal();
  }
  function rejilla() { const ini = lunes(P.mes); return Array.from({ length: 42 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return iso(d); }); }
  const famG = t => /SWIM/.test(t) ? "LAP_SWIMMING" : /RUN/.test(t) ? "RUNNING" : /CYCL|BIK|RIDE/.test(t) ? "CYCLING" : t;
  const DEPG = { RUNNING: "Carrera", CYCLING: "Bici", LAP_SWIMMING: "Natación" };
  const datosAct = a => { const p = [], m = Math.round((a.segundos || 0) / 60);
    if (m) p.push(m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`);
    if (a.metros) p.push(famG(a.deporte) === "LAP_SWIMMING" ? `${Math.round(a.metros)} m` : `${(a.metros / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`);
    if (a.fc_media) p.push(`${a.fc_media} ppm`); if (a.potencia) p.push(`${a.potencia} W`); return p.join(" · "); };
  function delDia(f) {
    if (!P.datos) return [];
    const hoy = iso(new Date()), porId = new Map(P.datos.actividades.map(a => [a.summary_id, a])), usadas = new Set(P.datos.entrenos.map(x => x.actividad).filter(Boolean));
    return [
      ...P.datos.entrenos.filter(x => x.fecha === f).map(x => { const a = x.actividad && porId.get(x.actividad); return { x, a, c: a ? "ok" : f < hoy ? "no" : "pen", e: a ? "✓ Hecho" : f < hoy ? "No hecho" : f === hoy ? "Hoy" : "Pendiente", n: x.nombre }; }),
      ...P.datos.actividades.filter(a => a.fecha === f && !usadas.has(a.summary_id)).map(a => ({ a, c: "lib", e: "Hecho", n: a.nombre || DEPG[famG(a.deporte)] || "Actividad" })),
    ];
  }
  async function pintarCal() {
    const dias = rejilla(), sel = P.sel;
    $("en-mes").textContent = P.mes.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    dibujar(dias);
    try { P.datos = await GA().calendario(dias[0], dias[41], sel.atleta); } catch (e) { P.datos = { entrenos: [], actividades: [] }; $("en-cal-msg").textContent = String(e); }
    if (P.sel !== sel) return;
    dibujar(dias);
  }
  function dibujar(dias) {
    const hoy = iso(new Date()), mes = P.mes.getMonth();
    $("en-cal").innerHTML = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(d => `<span class="dn">${d}</span>`).join("") + dias.map(f => {
      const d = new Date(f + "T12:00:00"), it = delDia(f);
      return `<button type="button" data-dia="${f}" class="${d.getMonth() !== mes ? "fuera" : ""}${f === hoy ? " hoy" : ""}" aria-pressed="${f === P.dia}" aria-label="${fechaLarga(f)}${it.length ? ", " + it.length + " entreno" + (it.length > 1 ? "s" : "") : ""}"><span class="num">${d.getDate()}</span>${it.map(r => `<span class="ev ${r.c}">${esc(r.n)}</span>`).join("")}</button>`;
    }).join("");
    const it = delDia(P.dia);
    $("en-dia").innerHTML = `<h3>${fechaLarga(P.dia)}</h3>` + (it.length ? `<ul class="ed-hl">${it.map(r => `<li class="${r.c}"><div class="t"><span class="n">${esc(r.n)}</span><span class="e ${r.c === "lib" ? "ok" : r.c}">${r.e}</span></div>` +
      (r.a ? `<div class="d">${esc(datosAct(r.a))}</div>` : "") + (r.x && r.x.desglose ? `<div class="d">${r.a ? "Previsto: " : ""}${esc(r.x.desglose)}</div>` : "") + `</li>`).join("")}</ul>` : `<p class="ed-para">Sin entrenos este día.</p>`);
  }
  document.addEventListener("click", async e => {
    const t = e.target;
    const at = t.closest("#en-lista [data-atleta]"); if (at) { verAtleta(at.dataset.atleta); $("en-ficha").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (t.closest("#en-ant, #en-sig")) { P.mes.setMonth(P.mes.getMonth() + (t.closest("#en-ant") ? -1 : 1)); pintarCal(); return; }
    if (t.closest("#en-hoy")) { P.mes = new Date(); P.mes.setDate(1); P.dia = iso(new Date()); pintarCal(); return; }
    const d = t.closest("#en-cal [data-dia]");
    if (d) { P.dia = d.dataset.dia; const x = new Date(P.dia + "T12:00:00"); if (x.getMonth() !== P.mes.getMonth()) { P.mes = new Date(x.getFullYear(), x.getMonth(), 1); pintarCal(); } else dibujar(rejilla()); return; }
    if (t.closest("#en-dejar") && P.sel) {
      if (!confirm(`¿Dejar de ser entrenador de ${P.sel.atleta_nombre || "este atleta"}? Dejarás de ver sus datos.`)) return;
      const { error } = await (await Cuenta.sb()).from("entrenador_atletas").delete().eq("id", P.sel.id).eq("entrenador", P.u.id);
      if (error) { $("en-cal-msg").textContent = "No se ha podido. Inténtalo de nuevo."; return; }
      P.sel = null; $("en-ficha").hidden = true; cargarAtletas();
    }
  });

  window.Entrenador = { beta };
  const ir = () => { montarAtleta(); montarPanel(); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ir) : ir();
})();
