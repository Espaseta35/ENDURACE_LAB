/* ENDURACE LAB · Progreso: el vídeo de tu mes y el mapa de todos tus entrenos. Necesita detalle.js (y video-ruta.js, que se carga al crear el vídeo) */
(() => {
  const D = window.Detalle, V = D.V, { num, esc } = D, EN = document.documentElement.lang === "en", $ = id => document.getElementById(id), dos = n => String(n).padStart(2, "0");
  let ACT = null, U = null; const RUTAS = new Map();
  const COL = ["#8a3413", "#ff5b1f", "#ffb020", "#fff3c4"], nivel = n => n >= 8 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0;
  async function rutas(L) {   /* solo las que faltan, de 30 en 30 */
    const sb = await Cuenta.sb(), F = L.filter(a => a.activity_id != null && !RUTAS.has(String(a.activity_id))).map(a => String(a.activity_id));
    for (let i = 0; i < F.length; i += 30) { const g = F.slice(i, i + 30), { data, error } = await sb.from("garmin_detalles").select("activity_id,ruta").eq("user_id", U.id).in("activity_id", g); if (error) throw error; g.forEach(k => RUTAS.set(k, null)); (data || []).forEach(d => { const r = Array.isArray(d.ruta) && d.ruta.length > 5 ? V.recortar(d.ruta) : []; RUTAS.set(String(d.activity_id), r.length > 1 ? r : null); }); }
    return L.map(a => ({ a, r: RUTAS.get(String(a.activity_id)) || null }));
  }
  const nombreMes = m => { const t = new Date(m + "-15T12:00").toLocaleDateString(V.LOC, { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
  const cargaVideo = () => window.VideoRuta ? Promise.resolve() : new Promise((ok, mal) => { const s = document.createElement("script"); s.src = (EN ? "/en/" : "/") + "video-ruta.js?v=3"; s.onload = ok; s.onerror = mal; document.head.append(s); });

  /* ---------- Vídeo del mes ---------- */
  function mes() {
    const box = $("prg-mes"), M = [...new Set(ACT.map(a => a.fecha.slice(0, 7)))].sort().reverse().slice(0, 12); if (!M.length || !window.MediaRecorder) return; box.hidden = false;
    const hoy = new Date(), este = `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}`, sel = M[0] === este && hoy.getDate() < 8 && M[1] ? M[1] : M[0];   /* a principios de mes interesa el que acaba de terminar */
    box.innerHTML = `<p class="k">VÍDEO DE TU MES</p><h2>Todos tus recorridos en un vídeo</h2><p class="mute">Se dibujan uno a uno, con tus kilómetros, horas y metros de subida. Listo para compartir.</p>
      <div class="mm-f"><select aria-label="Mes">${M.map(m => `<option value="${m}"${m === sel ? " selected" : ""}>${esc(nombreMes(m))}</option>`).join("")}</select><button type="button" class="button button-orange">Crear vídeo</button></div><p class="ent-nota" aria-live="polite"></p><div class="dt-vid" hidden></div>`;
    const b = box.querySelector("button"), av = box.querySelector(".ent-nota"), c = box.querySelector(".dt-vid");
    b.onclick = async () => {
      const m = box.querySelector("select").value, L = ACT.filter(a => a.fecha.startsWith(m)).reverse(), t = b.textContent; b.disabled = true; b.textContent = "Preparando…"; av.textContent = ""; c.hidden = true;
      try {
        const [R] = await Promise.all([rutas(L), cargaVideo()]), E = R.map(({ a, r }) => ({ km: (+a.metros || 0) / 1000, s: +a.segundos || 0, up: +a.desnivel || 0, xy: r && r.map(p => [p[1] * Math.cos(r[0][0] * Math.PI / 180), -p[0]]) }));
        if (!E.some(e => e.xy)) { av.textContent = "Ese mes no tiene entrenos con el recorrido guardado."; return; }
        if (!VideoRuta.formato()) { av.textContent = "Este navegador no puede crear vídeos. Prueba con Chrome o Safari."; return; }
        av.textContent = VideoRuta.mostrar(c, await VideoRuta.deMes({ titulo: nombreMes(m), sub: L.length === 1 ? "1 entreno" : `${L.length} entrenos`, E }, p => { b.textContent = p + " %"; }), "endurace-lab-" + m);
      } catch (e) { console.warn("mes", e); av.textContent = "No se ha podido crear el vídeo. Inténtalo otra vez."; } finally { b.disabled = false; b.textContent = t; }
    };
  }

  /* ---------- Mapa de todos tus entrenos: cuántos entrenos distintos pasan por cada cuadro de unos 25 m ---------- */
  function cuenta(R) {
    const la0 = R[0][0][0], kx = Math.cos(la0 * Math.PI / 180) * 111320, ky = 111320, lado = 25, C = new Map(), key = p => Math.round(p[1] * kx / lado) + "," + Math.round(p[0] * ky / lado);
    const F = R.map((r, n) => { const P = [r[0]]; for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], k = Math.min(60, Math.max(1, Math.ceil(V.dist(a, b) / 25))); for (let j = 1; j <= k; j++) P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); } P.forEach(p => { const q = key(p); let c = C.get(q); if (!c) C.set(q, c = { n: 0, u: -1 }); if (c.u !== n) { c.u = n; c.n++; } }); return P; });
    const veces = p => { const [x, y] = key(p).split(",").map(Number); let m = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = C.get((x + i) + "," + (y + j)); if (c && c.n > m) m = c.n; } return m; }, T = [];
    F.forEach(P => { let v = nivel(veces(P[0])), L = [P[0]]; for (let i = 1; i < P.length; i++) { const w = nivel(veces(P[i])); L.push(P[i]); if (w !== v || i === P.length - 1) { T.push({ v, L }); L = [P[i]]; v = w; } } });
    return T.sort((a, b) => a.v - b.v);
  }
  /* La zona donde más entrenas: las salidas que empiezan a menos de 15 km unas de otras */
  function zona(R) { let m = []; R.forEach(r => { const g = R.filter(q => V.dist(r[0], q[0]) < 15000); if (g.length > m.length) m = g; }); return m; }
  function caja(R) { const la = R.flat().map(p => p[0]), lo = R.flat().map(p => p[1]), mm = (A, f) => A.reduce((a, b) => f(a, b)); return [mm(la, Math.min), mm(lo, Math.min), mm(la, Math.max), mm(lo, Math.max)]; }
  function dibuja(f, T, B) {
    const c = f.querySelector("canvas"), w = c.clientWidth, h = c.clientHeight, dp = Math.min(2, devicePixelRatio || 1); if (!w) return; c.width = w * dp; c.height = h * dp; const g = c.getContext("2d"), k = Math.cos((B[0] + B[2]) / 2 * Math.PI / 180), e = Math.min((w - 40) / ((B[3] - B[1]) * k || 1e-6), (h - 40) / (B[2] - B[0] || 1e-6)), x0 = (w - (B[3] - B[1]) * k * e) / 2, y0 = (h - (B[2] - B[0]) * e) / 2;
    g.scale(dp, dp); g.lineJoin = g.lineCap = "round"; T.forEach(t => { g.beginPath(); t.L.forEach((p, i) => { const x = x0 + (p[1] - B[1]) * k * e, y = y0 + (B[2] - p[0]) * e; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.strokeStyle = COL[t.v]; g.lineWidth = 1.6 + t.v * .8; g.stroke(); });
  }
  async function calles(f, T, B) {
    const b = f.querySelector("button"), av = f.querySelector(".dt-aviso"); let m = null, c = null; b.disabled = true; b.textContent = "Cargando…"; av.textContent = "";
    try {
      const [ML, estilo] = await Promise.all([V.traerMapLibre(), V.fondo()]); c = document.createElement("div"); c.className = "dt-gl"; f.querySelector(".mm-l").append(c);
      m = new ML.Map({ container: c, style: estilo, bounds: [[B[1], B[0]], [B[3], B[2]]], fitBoundsOptions: { padding: 30, maxZoom: 16 }, minZoom: 3, maxZoom: 18, dragRotate: false, pitchWithRotate: false, touchPitch: false, cooperativeGestures: true, attributionControl: { compact: false },
        locale: { "Map.Title": "Mapa de tus entrenos", "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar", "FullscreenControl.Enter": "Pantalla completa", "FullscreenControl.Exit": "Salir de pantalla completa", "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa", "CooperativeGesturesHandler.WindowsHelpText": "Ctrl y rueda para acercar el mapa", "CooperativeGesturesHandler.MacHelpText": "⌘ y rueda para acercar el mapa" } });
      m.touchZoomRotate.disableRotation(); m.addControl(new ML.NavigationControl({ showCompass: false }), "top-right"); m.addControl(new ML.FullscreenControl(), "top-right");
      await new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error("tarda demasiado")), 15000); m.once("load", () => { clearTimeout(t); ok(); }); });
      m.addSource("todas", { type: "geojson", data: { type: "FeatureCollection", features: T.map(t => ({ type: "Feature", properties: { v: t.v, c: COL[t.v] }, geometry: { type: "LineString", coordinates: t.L.map(p => [p[1], p[0]]) } })) } });
      m.addLayer({ id: "todas", type: "line", source: "todas", layout: { "line-join": "round", "line-cap": "round", "line-sort-key": ["get", "v"] }, paint: { "line-color": ["get", "c"], "line-width": ["+", 2, ["get", "v"]], "line-opacity": .9 } }, (m.getStyle().layers.find(l => /^highway_name/.test(l.id)) || {}).id);
      f.classList.add("con"); b.textContent = "Quitar las calles"; try { localStorage.setItem("endurace-mapa-calles", "1"); } catch (e) {} f._m = m;
    } catch (e) { console.warn("mapa", e); if (m) m.remove(); if (c) c.remove(); b.textContent = "Ver las calles"; av.textContent = "No se ha podido cargar el mapa. Inténtalo otra vez."; } finally { b.disabled = false; }
  }
  async function todos() {
    const box = $("prg-mapa"); box.innerHTML = `<p class="k">TU MAPA</p><h2>Por dónde entrenas</h2><p class="mute">Cargando tus recorridos…</p>`;
    let R = []; try { R = (await rutas(ACT.slice(0, 250))).filter(x => x.r).map(x => x.r); } catch (e) { console.warn("todos", e); box.querySelector(".mute").textContent = "No he podido leer tus recorridos. Recarga la página."; return; }
    if (!R.length) { box.querySelector(".mute").innerHTML = `Aún no hay recorridos guardados. Se activan en <a href="entrenos#reloj">Entrenos → Mi reloj</a>.`; return; }
    const T = cuenta(R), B = caja(zona(R));
    box.innerHTML = `<p class="k">TU MAPA</p><h2>Por dónde entrenas</h2><p class="mute">${R.length === 1 ? "1 recorrido" : `${num(R.length)} recorridos`} del último año. Cuanto más claro, más veces has pasado. Solo lo ves tú.</p>
      <div class="mm"><div class="mm-l"><canvas role="img" aria-label="Mapa de todos tus entrenos"></canvas></div><div class="mm-p"><p class="mm-ley">${["1 vez", "2–3", "4–7", "8 o más"].map((t, i) => `<span><i style="background:${COL[i]}"></i>${t}</span>`).join("")}</p><button type="button" class="dt-calles">Ver las calles</button></div><p class="dt-aviso" aria-live="polite"></p></div>`;
    const f = box.querySelector(".mm"), b = f.querySelector("button"); dibuja(f, T, B); addEventListener("resize", () => dibuja(f, T, B));
    b.onclick = () => { if (!f._m) return calles(f, T, B); f._m.remove(); f._m = null; f.classList.remove("con"); f.querySelector(".dt-gl").remove(); b.textContent = "Ver las calles"; try { localStorage.removeItem("endurace-mapa-calles"); } catch (e) {} };
    if (V.conCalles()) calles(f, T, B);
  }
  async function montar(u) {
    U = u; const d = new Date(); d.setFullYear(d.getFullYear() - 1);
    const { data, error } = await (await Cuenta.sb()).from("garmin_actividades").select("activity_id,summary_id,fecha,deporte,segundos,metros,desnivel").eq("user_id", u.id).gte("fecha", d.toISOString().slice(0, 10)).order("fecha", { ascending: false }).limit(1000); if (error || !data || !data.length) return;
    ACT = data; mes(); const box = $("prg-mapa"); box.hidden = false; box.innerHTML = `<p class="k">TU MAPA</p><h2>Por dónde entrenas</h2>`;
    if (!window.IntersectionObserver) return todos(); const o = new IntersectionObserver(E => { if (E.some(e => e.isIntersecting)) { o.disconnect(); todos(); } }, { rootMargin: "300px" }); o.observe(box);
  }
  window.MisMapas = { montar, cuenta };
})();
