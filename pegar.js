/* ENDURACE LAB · «Pega tu entreno» (Entrenos → Crear entreno): el texto de tu entrenador o de donde sea pasa a pasos del editor.
   Quien lee el texto es texto.js, que solo se baja al usarlo. Si hay varios días, salen en una lista para enviarlos de una vez. */
(() => {
  const E = window.EditorLab, caja = document.getElementById("ed-pega"); if (!E || !caja) return;
  const $ = s => document.querySelector(s), esc = E.esc, K = "endurace-pega";
  const DEPS = { Run: "Carrera", Ride: "Bici", Swim: "Natación" };
  let L = [], cargado = null;

  const lector = () => cargado || (cargado = new Promise((ok, mal) => {
    const s = document.createElement("script"); s.src = "texto.js?v=1"; s.onload = ok;
    s.onerror = () => { cargado = null; s.remove(); mal("No he podido abrir el lector. Revisa tu conexión e inténtalo de nuevo."); };
    document.head.append(s);
  }));

  /* ---------- Tus datos, para convertir vatios y «ritmo de 10K» ---------- */
  const ftp = () => +E.store.get("endurace-rodillo-ftp", 0) || +E.store.get("endurace-grupo-ftp", 0) || +((E.MIS || {}).ftp) || 0;
  const refDe = d => E.ps(E.store.get("endurace-editor-ref-" + d, "") || E.DEP[d].def || "");
  function ctx(forzar) {
    const r = {}, t10 = refDe("Run"), w = E.actual();
    return { dep: w && w.dep, forzar, hoy: E.iso(new Date()), ftp: ftp(),
      ritmo: (d, k) => (r[d] = r[d] || E.ritmosDe(d, refDe(d)))[k],
      ritmoDist: m => E.MR.Run.ok(t10) ? Math.round(t10 * Math.pow(m / 10000, 1.06) / (m / 1000)) : 0 };
  }

  /* ---------- Textos ---------- */
  const cuanto = p => p.dt === "dist" ? (p.dv >= 1000 && p.dv % 500 === 0 ? String(p.dv / 1000).replace(".", ",") + " km" : p.dv + " m") : p.dv % 60 ? (p.dv < 60 ? p.dv + " s" : E.mmss(p.dv)) : p.dv / 60 + " min";
  function nombre(x) {
    const reps = x.pasos.filter(b => b.k === "rep"), b = reps.sort((a, b) => b.n * b.pasos.length - a.n * a.pasos.length)[0];
    if (b) { const p = b.pasos.find(p => p.tipo === "trab") || b.pasos[0]; return `${b.n} × ${cuanto(p)}${p.tt === "ritx" ? " · " + p.ta : ""}`; }
    const s = x.pasos.reduce((t, p) => t + (p.dt === "time" ? p.dv : 0), 0), d = x.pasos.reduce((t, p) => t + (p.dt === "dist" ? p.dv : 0), 0);
    return `${DEPS[x.dep]} · ${cuanto(d ? { dt: "dist", dv: d } : { dt: "time", dv: s })}`;
  }
  const AV = {
    sinritmo: "No decía a qué ritmo van las series: he puesto uno normal para lo que duran.",
    sinrec: "No decía cuánto descansar entre series. Añade el descanso si lo hay.",
    min: "Había números sin unidad: los he tomado como minutos.",
    horas: "He leído tiempos como «1:30» en horas y minutos.",
    ppm: "Llevaba pulsaciones y aquí se trabaja con zonas: elige tú la zona en ese paso.",
    ftp: "Llevaba vatios y no sé tu FTP.",
    cada: "Decía «cada cuánto sales»: he calculado el descanso con tu ritmo.",
    reparto: "Las series van dentro del tiempo total: he repartido el resto antes y después.",
    rectas: "Las rectas no llevaban distancia: he puesto 100 m.",
  };
  const avisos = x => x.avisos.map(a => `<li>${AV[a]}${a === "ftp" ? ` <label class="pg-ftp">Escríbelo: <input id="pg-ftp" inputmode="numeric" maxlength="3" placeholder="220" aria-label="Tu FTP en vatios"></label> <button type="button" class="ed-mini" data-pg="ftp">Aplicar</button>` : ""}</li>`).join("")
    + (x.fuera.length ? `<li>Esto no lo he usado, míralo: ${x.fuera.slice(0, 6).map(f => `<q>${esc(f.slice(0, 120))}</q>`).join(" ")}</li>` : "");

  /* ---------- Al editor ---------- */
  function preparar(x) {
    const w = E.actual() || {}, seg = E.sesion(null, x.fecha || w.fecha, { dep: x.dep, tipo: "", min: 60, nivel: 1, nombre: "", pasos: x.pasos, propio: true }).seg;
    return Object.assign(x, { tipo: "", min: Math.max(20, Math.min(240, Math.round(seg / 300) * 5)), nivel: w.nivel == null ? 1 : w.nivel, nombre: (x.titulo && !/^(carrera|correr|bici|ciclismo|rodillo|nataci[oó]n|nadar|run|running|bike|swim|swimming)$/i.test(x.titulo) ? x.titulo : nombre(x)).slice(0, 60), fecha: x.fecha || (w.fecha && w.fecha >= E.iso(new Date()) ? w.fecha : E.iso(new Date())), propio: true });
  }
  function nota(i) {
    const n = $("#pg-nota"), x = L[i]; if (!n) return; n.hidden = !x; if (!x) return;
    const av = avisos(x);
    n.innerHTML = `<b>${av ? "Revisa esto antes de enviarlo" : "Así queda tu entreno"}</b>${av ? `<ul>${av}</ul>` : ""}
      <div class="pg-dep"><span>${x.duda ? "No decía el deporte. ¿Es este?" : "Deporte"}</span>${Object.keys(DEPS).map(d => `<button type="button" class="ed-mini" data-pg="dep" data-d="${d}" aria-pressed="${d === x.dep}">${DEPS[d]}</button>`).join("")}</div>
      ${L.length > 1 ? `<button type="button" class="ed-mini" data-pg="lista">Volver a la lista</button>` : ""}`;
  }
  function abrir(i, baja) {
    guarda(); const x = L[i]; E.abrirEnEditor(x); E.actual().peg = i; nota(i); pintarLista();
    if (baja !== false) setTimeout(() => $("#ed-pasos-card").scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }
  /* Lo que cambies en el editor se queda en la lista */
  function guarda() {
    const w = E.actual(), i = w && w.peg, x = i != null && L[i]; if (!x || !w.propio || !w.pasos.length) return;
    const cambia = JSON.stringify([x.pasos, x.nombre, x.fecha]) !== JSON.stringify([w.pasos, w.nombre, w.fecha]);
    if (cambia) { Object.assign(x, { dep: w.dep, pasos: JSON.parse(JSON.stringify(w.pasos)), nombre: w.nombre, fecha: w.fecha, enviado: false }); pintarLista(); }
  }
  document.addEventListener("endurace-editor", () => {
    const w = E.actual(); if (!w || w.peg == null) { if (!$("#pg-nota").hidden) $("#pg-nota").hidden = true; return; }
    if (!w.propio || !L[w.peg]) { delete w.peg; $("#pg-nota").hidden = true; return; }
    guarda();
  });

  /* ---------- Varios días ---------- */
  function pintarLista() {
    const b = $("#pg-lista"); b.hidden = L.length < 2; if (b.hidden) return;
    const sel = (E.actual() || {}).peg, faltan = L.filter(x => !x.enviado).length;
    b.innerHTML = `<p class="pg-t">${L.length} entrenos</p><p class="ed-help">Mira que los días sean los buenos y envíalos, o abre cualquiera para cambiarlo.</p><ol class="ed-sem">${L.map((x, i) => {
      const n = x.avisos.length + (x.fuera.length ? 1 : 0);
      return `<li${sel === i ? ' class="on"' : ""}><div><b>${esc(x.nombre)}</b><small>${DEPS[x.dep]}${x.enviado ? " · <em>enviado ✓</em>" : n ? " · <em>revísalo</em>" : ""}</small><span class="ed-des">${esc(E.desglose(x))}</span>
        <span class="pg-f"><input type="date" value="${x.fecha}" data-pgf="${i}" aria-label="Día"><button type="button" class="ed-mini" data-pg="ver" data-i="${i}">Ver y cambiar</button></span></div><button type="button" class="ed-x2" data-pg="fuera" data-i="${i}" aria-label="Quitar">×</button></li>`; }).join("")}</ol>
      <button type="button" class="button button-orange" data-pg="enviar" style="width:100%"${faltan ? "" : " disabled"}>${faltan ? (faltan === 1 ? "Enviar 1 entreno a mi reloj ↗" : `Enviar los ${faltan} a mi reloj ↗`) : "Todos enviados ✓"}</button>`;
  }
  async function enviar(bt) {
    guarda(); const msg = $("#pg-msg"), van = L.filter(x => !x.enviado), hoy = E.iso(new Date());
    if (!E.G.ok && !E.clave()) { msg.textContent = "Primero conecta tu reloj en la pestaña «Mi reloj». Tus entrenos se quedan aquí."; return; }
    if (van.some(x => x.fecha < hoy)) { msg.textContent = "Hay algún entreno con un día que ya ha pasado. Cámbialo y envíalos."; return; }
    bt.disabled = true; let ok = 0;
    try {
      for (const x of van) { msg.textContent = `Enviando ${ok + 1} de ${van.length}…`; await E.enviarUna(E.sesion(null, x.fecha, x)); x.enviado = true; ok++; }
      msg.textContent = E.G.ok ? "Enviados a tu calendario de Garmin Connect ✓ Sincroniza el reloj." : "Enviados a tu calendario de Intervals.icu ✓";
      if (window.Medir) Medir("pegado_enviado", { n: ok });
    } catch (e) { msg.textContent = (ok ? `Se enviaron ${ok} de ${van.length}. ` : "") + (typeof e === "string" ? e : "No he podido enviarlo. Revisa tu conexión e inténtalo de nuevo."); }
    pintarLista();
  }

  /* ---------- Leer ---------- */
  async function leer() {
    const t = $("#pg-texto").value, msg = $("#pg-msg"), bt = $("#pg-leer");
    if (!t.trim()) { msg.textContent = "Pega primero el texto de tu entreno."; $("#pg-texto").focus(); return; }
    bt.disabled = true; msg.textContent = "Leyendo…";
    try {
      await lector(); const r = window.EntrenoTexto.leer(t, ctx());
      if (window.Medir) Medir("entreno_pegado", { n: r.length, dep: r[0] ? r[0].dep : "", avisos: r.reduce((a, x) => a + x.avisos.length, 0), fuera: r.reduce((a, x) => a + x.fuera.length, 0) });
      if (!r.length) { msg.textContent = "No he encontrado ningún entreno en ese texto. Prueba con algo así: 15 min suave + 6x1000 a 4:15 con 2 min de descanso + 10 min suave"; return; }
      E.store.set(K, t); const w = E.actual(); if (w) delete w.peg; L = r.map(preparar); msg.textContent = "";
      if (L.length === 1) { pintarLista(); abrir(0); }
      else { $("#pg-nota").hidden = true; pintarLista(); $("#pg-lista").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    } catch (e) { msg.textContent = typeof e === "string" ? e : "No he podido leer ese texto. Prueba a pegarlo más corto."; if (typeof e !== "string") console.warn("pegar", e); }
    finally { bt.disabled = false; }
  }
  function releer(i, forzar) {
    const x = L[i], r = window.EntrenoTexto.leer(x.src, ctx(forzar)); if (!r.length) return;
    const pasos = r.flatMap(z => z.pasos), y = { ...r[0], pasos, avisos: [...new Set(r.flatMap(z => z.avisos))], titulo: x.titulo || r[0].titulo, fecha: x.fecha, duda: false, src: x.src };
    const w = E.actual(); if (w) delete w.peg; L[i] = preparar(y); abrir(i, false);
  }

  $("#pg-leer").addEventListener("click", leer);
  $("#pg-ejemplo").addEventListener("click", () => { $("#pg-texto").value = "Calentamiento: 15 min suave\n6 x 1000 m a 4:15, con 2 min de descanso\nVuelta a la calma: 10 min suave"; $("#pg-msg").textContent = ""; $("#pg-texto").focus(); });
  document.addEventListener("change", e => { const f = e.target.closest("[data-pgf]"); if (!f || !f.value) return; const x = L[+f.dataset.pgf], w = E.actual(); x.fecha = f.value; x.enviado = false; if (w && w.peg === +f.dataset.pgf) { w.fecha = f.value; $("#ed-fecha").value = f.value; E.store.set("endurace-editor-borrador", w); } pintarLista(); });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-pg]"); if (!b) return; const k = b.dataset.pg, w = E.actual();
    if (k === "ver") abrir(+b.dataset.i);
    else if (k === "fuera") { const i = +b.dataset.i; guarda(); L.splice(i, 1); if (w && w.peg != null) { if (w.peg === i) { delete w.peg; $("#pg-nota").hidden = true; } else if (w.peg > i) w.peg--; } if (L.length === 1) { pintarLista(); abrir(0); } else pintarLista(); }
    else if (k === "lista") { guarda(); $("#pg-lista").scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (k === "dep" && w && w.peg != null) lector().then(() => releer(w.peg, b.dataset.d));
    else if (k === "ftp" && w && w.peg != null) { const v = +$("#pg-ftp").value; if (v >= 50 && v <= 600) { E.store.set("endurace-rodillo-ftp", v); lector().then(() => releer(w.peg, w.dep)); } else $("#pg-ftp").focus(); }
    else if (k === "enviar") enviar(b);
  });

  /* Enlace directo: /entrenos#pegar */
  const directo = () => { E.verPestana("crear"); caja.open = true; history.replaceState(null, "", location.pathname + location.search + "#crear"); setTimeout(() => caja.scrollIntoView({ block: "start" }), 60); };
  if (window.__h0 === "pegar" || location.hash === "#pegar") directo();
  addEventListener("hashchange", () => { if (location.hash === "#pegar") directo(); });
  caja.addEventListener("toggle", () => { if (caja.open && !$("#pg-texto").value) $("#pg-texto").value = E.store.get(K, ""); });
  /* Al recargar, el entreno pegado sigue en el editor pero ya sin su nota */
  const w0 = E.actual(); if (w0 && w0.peg != null) { delete w0.peg; }
})();
