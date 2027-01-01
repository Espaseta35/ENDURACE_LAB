/* ENDURACE LAB · Entrenos → día → «Más datos del entreno»: todos los datos de la actividad de Garmin, recorrido
   (si la persona guarda sus recorridos GPS), gráficas de altitud, pulso, ritmo o velocidad y potencia, y vueltas.
   Lee garmin_actividades y garmin_detalles (cada uno solo lo suyo; un entrenador, lo de sus atletas). Necesita garmin.js. */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const EN = document.documentElement.lang === "en", LOC = EN ? "en-GB" : "es-ES";
  const num = (n, d = 0) => (+n).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
  const hms = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; };
  const ritmo = (v, por = 1000) => v > 0.3 ? hms(por / v) : "–";
  const tipo = d => /SWIM/i.test(d || "") ? "swim" : /CYCL|BIK|RIDE/i.test(d || "") ? "bike" : /RUN|TRAIL|WALK|HIK/i.test(d || "") ? "run" : "otro";
  const RECORTE = 200;   /* metros que se ocultan al principio y al final del recorrido */

  /* Distancia entre dos puntos (m) */
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dist = (a, b) => { const dLa = rad(b[0] - a[0]), dLo = rad(b[1] - a[1]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  /* Quita los primeros y los últimos RECORTE metros (para no enseñar dónde vives) */
  function recortar(ruta) {
    if (!Array.isArray(ruta) || ruta.length < 3) return [];
    const acc = [0]; for (let i = 1; i < ruta.length; i++) acc.push(acc[i - 1] + dist(ruta[i - 1], ruta[i]));
    const tot = acc[acc.length - 1]; if (tot < RECORTE * 3) return [];
    return ruta.filter((_, i) => acc[i] >= RECORTE && acc[i] <= tot - RECORTE);
  }
  /* Recorrido como dibujo SVG (sin mapas externos). Con «Ver las calles» se pinta encima un mapa de verdad */
  function mapa(ruta, series, a = {}) {
    const r = recortar(ruta); if (r.length < 2) return "";
    const acc = [0]; for (let i = 1; i < ruta.length; i++) acc.push(acc[i - 1] + dist(ruta[i - 1], ruta[i]));
    const la0 = r.reduce((t, p) => t + p[0], 0) / r.length, k = Math.cos(rad(la0));
    const P = r.map(p => [p[1] * k, -p[0]]);
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1e-9, h = Math.max(...ys) - y0 || 1e-9;
    const W = 600, H = 340, pad = 18, e = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h), ox = (W - w * e) / 2, oy = (H - h * e) / 2;
    const xy = p => [(p[0] - x0) * e + ox, (p[1] - y0) * e + oy], pts = P.map(xy), d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    const [pa, pb] = [pts[0], pts[pts.length - 1]];
    const id = "m" + (++nM); const M = { r, ruta, acc, series, a, tipo: tipo(a.deporte), i0: acc.findIndex(x => x >= RECORTE), pos: p => xy([p[1] * k, -p[0]]) }, mo = modosDe(M); MAPAS.set(id, M);
    const km = kms(M).map(z => { const q = M.pos(z.p).map(v => v.toFixed(1)); return `<circle cx="${q[0]}" cy="${q[1]}" r="10"/><text x="${q[0]}" y="${q[1]}" dy="4.5">${z.k}</text>`; }).join("");
    const chips = mo.length ? `<div class="dt-modos" role="group" aria-label="Color del recorrido"><button type="button" data-modo="" aria-pressed="true">Recorrido</button>${mo.map(([v, n]) => `<button type="button" data-modo="${v}" aria-pressed="false">${n}</button>`).join("")}<span class="dt-ley" hidden><b></b><i></i><b></b></span></div>` : "";
    if (conCalles()) setTimeout(() => calles(document.querySelector(`[data-mapa="${id}"]`)), 0);
    return `<figure class="dt-mapa" data-mapa="${id}">${chips}<div class="dt-lienzo"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Recorrido del entreno"><path d="${d}" class="dt-ruta-s"/><path d="" class="dt-tramo"/><path d="${d}" class="dt-ruta"/><g class="dt-color"></g><g class="dt-km">${km}</g><circle cx="${pa[0].toFixed(1)}" cy="${pa[1].toFixed(1)}" r="7" class="dt-ini"/><circle cx="${pb[0].toFixed(1)}" cy="${pb[1].toFixed(1)}" r="7" class="dt-fin"/><circle cx="0" cy="0" r="9" class="dt-aqui" style="display:none"/></svg><span class="dt-dato" hidden></span></div>
      <figcaption><span>Se ocultan los primeros y los últimos ${RECORTE} m</span><span class="dt-bts"><button type="button" class="dt-calles" data-video>Crear vídeo</button><button type="button" class="dt-calles" data-calles aria-pressed="false">Ver las calles</button></span><small class="dt-aviso" role="status">${conCalles() ? "" : "El mapa es de OpenFreeMap: recibe la zona, no tu recorrido ni tu nombre."}</small></figcaption><div class="dt-vid" hidden></div></figure>`;
  }
  /* Vídeo del recorrido para compartir (video-ruta.js se carga al pedirlo) */
  let videoJs = null;
  const traerVideo = () => videoJs || (videoJs = new Promise((ok, mal) => { const s = document.createElement("script"); s.src = (EN ? "/en/" : "/") + "video-ruta.js?v=5"; s.onload = ok; s.onerror = () => { videoJs = null; mal(new Error("script")); }; document.head.append(s); }));
  async function hacerVideo(fig, b) {
    const M = MAPAS.get(fig.dataset.mapa), c = fig.querySelector(".dt-vid"), av = fig.querySelector(".dt-aviso"); b.disabled = true; c.hidden = true; av.textContent = "Creando el vídeo. Puede tardar hasta un minuto: no cambies de pestaña.";
    try {
      b.textContent = "Preparando…"; await traerVideo(); const B = await VideoRuta.crear(M, p => { b.textContent = p + " %"; }); av.textContent = VideoRuta.mostrar(c, B, "endurace-lab-" + (M.a.fecha || "recorrido"));
    } catch (e) { console.warn("vídeo", e); av.textContent = "No se ha podido crear el vídeo. Prueba con Chrome o Safari actualizado."; }
    finally { b.disabled = false; b.textContent = "Crear vídeo"; }
  }
  /* Mapa con calles (MapLibre, guardado en /mapa; fondo de OpenFreeMap con datos de OpenStreetMap). Solo si la persona lo activa:
     ese servicio ve su IP y la zona que mira. El recorrido se dibuja aquí, en el navegador, y no se le envía. */
  const LS_CALLES = "endurace-mapa-calles", FONDO = "https://tiles.openfreemap.org/styles/dark", MAPAS = new Map(); let nM = 0, libre = null;
  const conCalles = () => { try { return localStorage.getItem(LS_CALLES) === "1"; } catch (e) { return false; } };
  const ponCalles = si => { try { si ? localStorage.setItem(LS_CALLES, "1") : localStorage.removeItem(LS_CALLES); } catch (e) {} };
  function traerMapLibre() {
    if (!libre) libre = new Promise((ok, mal) => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/mapa/maplibre-gl.css"; l.onload = () => import("/mapa/maplibre-gl.mjs").then(ok, mal); l.onerror = mal; document.head.append(l);
    }).catch(e => { libre = null; throw e; });
    return libre;
  }
  /* El fondo oscuro de OpenFreeMap, con las calles, los parques, el agua y los nombres más claros para que se lean */
  const TONOS = [[/^background$/, "background-color", "#131417"], [/^water$/, "fill-color", "#1b3242"], [/^waterway$/, "line-color", "#1f3a4d"], [/^(landcover_wood|landuse_park)$/, "fill-color", "#17251c"], [/^landuse_residential$/, "fill-color", "#18191d"],
    [/^building$/, "fill-color", "#1f2126"], [/^highway_path$/, "line-color", "#3b3f46"], [/^highway_minor$/, "line-color", "#454a52"], [/^highway_major_(inner|subtle)$/, "line-color", "#626872"], [/^highway_motorway_(inner|subtle)$/, "line-color", "#7a808b"], [/^highway_(major|motorway)_casing$/, "line-color", "#24262b"],
    [/^railway(_transit|_minor)?$/, "line-color", "#33363c"], [/^highway_name/, "text-color", "#a3a8b1"], [/^aeroway-area$/, "fill-color", "#1a1c20"], [/^aeroway-(runway|runway-casing|taxiway)$/, "line-color", "#24272c"], [/^place_/, "text-color", "#d3d6db"], [/^water_name$/, "text-color", "#7fa6bd"]];
  async function fondo() {
    const r = await fetch(FONDO); if (!r.ok) throw new Error("fondo " + r.status); const s = await r.json();
    s.layers.forEach(l => TONOS.forEach(([q, k, v]) => { if (!q.test(l.id)) return; l.paint = { ...l.paint, [k]: v }; if (k === "text-color") l.paint["text-halo-color"] = "#0b0b0c"; if (l.id === "highway_path") l.paint["line-opacity"] = 1; if (l.id === "building") l.paint["fill-outline-color"] = "#2a2d33"; }));
    return s;
  }
  /* Relieve (Terrain Tiles, datos abiertos en Amazon): añade al mapa las alturas y sus sombras */
  function relieve(m, luz = "#5b6270", fuerza = .55, tam = 256) {
    if (m.getSource("relieve")) return;
    m.addSource("relieve", { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], encoding: "terrarium", tileSize: tam, maxzoom: 12, attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Terrain Tiles</a>' });
    m.addLayer({ id: "sombras", type: "hillshade", source: "relieve", paint: { "hillshade-exaggeration": fuerza, "hillshade-shadow-color": "#000000", "hillshade-highlight-color": luz, "hillshade-accent-color": "#15161a" } }, (m.getStyle().layers.find(l => l.type === "line") || {}).id);
  }
  const ABIERTOS = new Map();   /* mapas vivos, para soltarlos cuando su entreno ya no está en pantalla */
  function soltar(f) { const m = ABIERTOS.get(f); if (m) { ABIERTOS.delete(f); try { m.remove(); } catch (e) {} } const c = f.querySelector(".dt-gl"); if (c) c.remove(); f.classList.remove("con"); }
  async function calles(f) {
    if (!f || ABIERTOS.has(f) || f.dataset.carga) return;
    const M = MAPAS.get(f.dataset.mapa), b = f.querySelector("[data-calles]"), av = f.querySelector(".dt-aviso"); if (!M) return; const r = M.r;
    f.dataset.carga = "1"; b.disabled = true; b.textContent = "Cargando…"; av.textContent = "";
    [...ABIERTOS.keys()].forEach(x => { if (!x.isConnected) soltar(x); });
    try {
      const [ML, estilo] = await Promise.all([traerMapLibre(), fondo()]); if (!f.isConnected) return;
      const c = document.createElement("div"); c.className = "dt-gl"; f.querySelector(".dt-lienzo").append(c);
      const P = r.map(p => [p[1], p[0]]), L = P.reduce((q, p) => q.extend(p), new ML.LngLatBounds(P[0], P[0]));
      const m = new ML.Map({ container: c, style: estilo, bounds: L, fitBoundsOptions: { padding: { top: 30, bottom: 34, left: 30, right: 58 }, maxZoom: 16 }, minZoom: 3, maxZoom: 18, dragRotate: false, pitchWithRotate: false, touchPitch: false, cooperativeGestures: true, attributionControl: { compact: false },
        locale: { "Map.Title": "Mapa del entreno", "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar", "FullscreenControl.Enter": "Pantalla completa", "FullscreenControl.Exit": "Salir de pantalla completa", "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa", "CooperativeGesturesHandler.WindowsHelpText": "Ctrl y rueda para acercar el mapa", "CooperativeGesturesHandler.MacHelpText": "⌘ y rueda para acercar el mapa" } });
      ABIERTOS.set(f, m); m._ML = ML; m.touchZoomRotate.disableRotation();
      m.addControl(new ML.NavigationControl({ showCompass: false }), "top-right"); m.addControl(new ML.FullscreenControl(), "top-right");
      await new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error("tarda demasiado")), 15000); m.once("load", () => { clearTimeout(t); ok(); }); });
      const punto = (p, q) => ({ type: "Feature", properties: { q }, geometry: { type: "Point", coordinates: p } });
      m.addSource("ruta", { type: "geojson", data: fuenteRuta(M) }); m.addSource("puntas", { type: "geojson", data: { type: "FeatureCollection", features: [punto(P[0], "ini"), punto(P[P.length - 1], "fin")] } });
      const bajo = (m.getStyle().layers.find(l => /^highway_name/.test(l.id)) || {}).id;   /* los nombres, por encima del recorrido */
      const J = { "line-join": "round", "line-cap": "round" };
      m.addLayer({ id: "ruta-borde", type: "line", source: "ruta", layout: J, paint: { "line-color": "#0b0b0c", "line-width": 7, "line-opacity": .75 } }, bajo);
      m.addLayer({ id: "ruta", type: "line", source: "ruta", layout: J, paint: { "line-color": ["coalesce", ["get", "c"], "#ff5b1f"], "line-width": 4 } }, bajo);
      m.addSource("tramo", { type: "geojson", data: varias(M.tramo && M.tramo.length > 1 ? [linea(M.tramo)] : []) }); m.addLayer({ id: "tramo", type: "line", source: "tramo", layout: J, paint: { "line-color": "#ffffff", "line-width": 12 } }, "ruta-borde");
      m.addSource("km", { type: "geojson", data: varias(kms(M).map(z => ({ type: "Feature", properties: { k: String(z.k) }, geometry: { type: "Point", coordinates: [z.p[1], z.p[0]] } }))) });
      m.addLayer({ id: "km", type: "circle", source: "km", paint: { "circle-radius": 9, "circle-color": "#0b0b0c", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 } });
      m.addLayer({ id: "km-n", type: "symbol", source: "km", layout: { "text-field": ["get", "k"], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#ffffff" } });
      const sigue = ev => desdeMapa(f, masCerca(M.r.map(p => { const q = m.project([p[1], p[0]]); return [q.x, q.y]; }), ev.point.x, ev.point.y, 30)); m.on("mousemove", sigue); m.on("click", sigue); m.on("mouseout", () => desdeMapa(f, null));
      m.addLayer({ id: "puntas", type: "circle", source: "puntas", paint: { "circle-radius": 6, "circle-color": ["match", ["get", "q"], "ini", "#36c275", "#ffffff"], "circle-stroke-color": "#0b0b0c", "circle-stroke-width": 2 } });
      f.classList.add("con"); b.textContent = "Quitar las calles"; b.setAttribute("aria-pressed", "true"); ponCalles(true);
    } catch (e) { console.warn("mapa", e); soltar(f); b.textContent = "Ver las calles"; av.textContent = "No se ha podido cargar el mapa. Inténtalo otra vez."; }
    finally { b.disabled = false; delete f.dataset.carga; }
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-calles]"); if (!b) return; const f = b.closest("[data-mapa]");
    if (ABIERTOS.has(f)) { soltar(f); ponCalles(false); b.textContent = "Ver las calles"; b.setAttribute("aria-pressed", "false"); } else calles(f);
  });

  /* Gráfica de línea con cursor: eje x en km (o en tiempo si no hay distancia) */
  let nG = 0;
  function grafica(titulo, X, Y, o) {
    const pts = X.map((x, i) => [x, Y[i]]).filter(p => p[0] != null && p[1] != null && isFinite(p[1]));
    if (pts.length < 5) return "";
    const ys = pts.map(p => p[1]), lo = o.min != null ? o.min : Math.min(...ys), hi = Math.max(...ys), x0 = pts[0][0], x1 = pts[pts.length - 1][0] || 1;
    const W = 600, H = 130, pl = 6, pr = 6, pt = 8, pb = 8, sx = x => pl + (x - x0) / ((x1 - x0) || 1) * (W - pl - pr), sy = y => o.inv ? pt + (y - lo) / ((hi - lo) || 1) * (H - pt - pb) : H - pb - (y - lo) / ((hi - lo) || 1) * (H - pt - pb);
    const d = pts.map((p, i) => (i ? "L" : "M") + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1)).join("");
    const area = o.area ? `<path d="${d}L${sx(x1).toFixed(1)} ${H - pb}L${sx(x0).toFixed(1)} ${H - pb}Z" class="dt-area ${o.c}"/>` : "";
    const Z = o.zonas ? [-Infinity, ...o.zonas, Infinity].slice(0, 5).map((z, i) => ({ i, a: Math.max(lo, z), b: Math.min(hi, [...o.zonas, Infinity][i]) })).filter(z => z.b > z.a) : [];
    const zr = Z.map(z => `<rect x="${pl}" width="${W - pl - pr}" y="${sy(z.b).toFixed(1)}" height="${(sy(z.a) - sy(z.b)).toFixed(1)}" fill="${ZCOL[z.i]}" opacity=".2"/>`).join(""), zn = Z.filter(z => sy(z.a) - sy(z.b) > 14).map(z => `<small class="dt-z" style="top:${((sy(z.a) + sy(z.b)) / 2 / H * 100).toFixed(1)}%">Z${z.i + 1}</small>`).join("");
    const id = "dtg" + (++nG);
    const media = o.media != null ? o.media : ys.reduce((t, v) => t + v, 0) / ys.length;
    return `<figure class="dt-g" id="${id}" data-x='${JSON.stringify(pts.map(p => +p[0].toFixed(3)))}' data-y='${JSON.stringify(pts.map(p => +(+p[1]).toFixed(2)))}' data-u="${esc(o.u)}" data-f="${o.f || ""}" data-xu="${o.xu}" data-e="${JSON.stringify([lo, hi, o.inv ? 1 : 0])}" data-z="${o.zonas ? o.zonas.join() : ""}">
      <figcaption><b>${esc(titulo)}</b><span>${esc(o.fmt(media))} ${esc(o.u)} de media · ${o.inv ? "mejor" : "máx."} ${esc(o.fmt(o.inv ? Math.min(...ys) : hi))}</span></figcaption>
      <div class="dt-gw"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${zr}${area}<path d="${d}" class="dt-l ${o.c}" vector-effect="non-scaling-stroke"/></svg>${zn}<i class="dt-barra" hidden></i><i class="dt-punto ${o.c}" hidden></i><span class="dt-tip" hidden></span></div><div class="dt-ax"><span>${o.xu === "km" ? num(x0, 0) + " km" : hms(x0)}</span><span>${o.xu === "km" ? num((x0 + x1) / 2, 1) + " km" : hms((x0 + x1) / 2)}</span><span>${o.xu === "km" ? num(x1, 1) + " km" : hms(x1)}</span></div></figure>`;
  }
  /* Cursor de las gráficas: una barra en el mismo punto de todas las del bloque (.dt-sync) y ese punto en el mapa */
  const LEIDAS = new WeakMap(), leer = f => { let q = LEIDAS.get(f); if (!q) { q = { x: JSON.parse(f.dataset.x), y: JSON.parse(f.dataset.y), e: JSON.parse(f.dataset.e) }; LEIDAS.set(f, q); } return q; };
  function cursor(f, x) {
    const { x: X, y: Y, e: [lo, hi, inv] } = leer(f), n = X.length - 1, w = f.querySelector(".dt-gw"), barra = w.querySelector(".dt-barra"), pto = w.querySelector(".dt-punto"), tip = w.querySelector(".dt-tip");
    const margen = (X[n] - X[0]) * .02; if (x < X[0] - margen || x > X[n] + margen) { ocultar(f); return; }
    let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; X[m] < x ? a = m : b = m; } const i = Math.abs(X[a] - x) <= Math.abs(X[b] - x) ? a : b;
    const px = (6 + (X[i] - X[0]) / ((X[n] - X[0]) || 1) * 588) / 6, q = (Y[i] - lo) / ((hi - lo) || 1), py = (inv ? 8 + q * 114 : 122 - q * 114) / 1.3;
    barra.style.left = pto.style.left = px + "%"; pto.style.top = py + "%"; barra.hidden = pto.hidden = false;
    const v = f.dataset.f === "ritmo" ? hms(Y[i]) : num(Y[i], f.dataset.u === "km/h" ? 1 : 0);
    const zo = f.dataset.z ? ` Z${1 + f.dataset.z.split(",").filter(z => Y[i] >= +z).length}` : "";
    tip.textContent = `${v} ${f.dataset.u}${zo} · ${f.dataset.xu === "km" ? num(X[i], 2) + " km" : hms(X[i])}`; tip.hidden = false;
    const an = w.clientWidth; tip.style.left = Math.min(an - tip.offsetWidth, Math.max(0, px / 100 * an - tip.offsetWidth / 2)) + "px";
  }
  const ocultar = f => f.querySelectorAll(".dt-barra,.dt-punto,.dt-tip").forEach(x => { x.hidden = true; });
  const grupoDe = f => { const g = f.closest(".dt-sync"); return g ? [...g.querySelectorAll(".dt-g")] : [f]; };
  const mapaDe = f => { const c = f.closest(".dt-b,#ent"); return c && c.querySelector("[data-mapa]"); };
  /* Del punto de la gráfica (km o segundos) al punto del recorrido. En los primeros y los últimos metros, que van ocultos, no se enseña nada */
  function lugar(M, xu, x) {
    const s = M.series; if (!s || !Array.isArray(s.t)) return null;
    const A = xu === "km" ? s.d : s.t, v = xu === "km" ? x * 1000 : x; if (!Array.isArray(A)) return null;
    let a = -1, b = -1; for (let i = 0; i < A.length; i++) { if (A[i] == null) continue; if (A[i] <= v) a = i; if (A[i] >= v) { b = i; break; } }
    if (a < 0) a = b; if (b < 0) b = a; if (a < 0) return null; if (b < a) b = a;
    const k = A[b] > A[a] ? (v - A[a]) / (A[b] - A[a]) : 0, { ruta, acc } = M, tot = acc[acc.length - 1]; let m;
    if (ruta.length === s.t.length) m = acc[a] + (acc[b] - acc[a]) * k;   /* cada dato tiene su punto de GPS */
    else if (Array.isArray(s.d)) { const D = s.d.filter(z => z != null), d0 = D[0], d1 = D[D.length - 1], da = s.d[a] ?? d0, db = s.d[b] ?? da; m = d1 > d0 ? (da + (db - da) * k - d0) / (d1 - d0) * tot : 0; }   /* si faltan puntos, por la distancia */
    else m = (a + (b - a) * k) / ((A.length - 1) || 1) * tot;
    if (m < RECORTE || m > tot - RECORTE) return null;
    let i = 0, j = acc.length - 1; while (j - i > 1) { const c = (i + j) >> 1; acc[c] <= m ? i = c : j = c; } const q = acc[j] > acc[i] ? (m - acc[i]) / (acc[j] - acc[i]) : 0;
    return [ruta[i][0] + (ruta[j][0] - ruta[i][0]) * q, ruta[i][1] + (ruta[j][1] - ruta[i][1]) * q];
  }
  let MINI = null;
  function enMapa(f, xu, x, y) {
    const fig = mapaDe(f), M = fig && MAPAS.get(fig.dataset.mapa); if (!M) return;
    const p = x == null ? null : lugar(M, xu, x), c = fig.querySelector("svg .dt-aqui"), [sx, sy] = p ? M.pos(p) : [0, 0];
    c.style.display = p ? "" : "none"; if (p) { c.setAttribute("cx", sx.toFixed(1)); c.setAttribute("cy", sy.toFixed(1)); }
    const gl = ABIERTOS.get(fig);
    if (gl && fig.classList.contains("con")) {
      if (!gl._aqui) { const e = document.createElement("i"); e.className = "dt-aqui-gl"; gl._aqui = new gl._ML.Marker({ element: e }).setLngLat([0, 0]).addTo(gl); }
      gl._aqui.getElement().style.display = p ? "" : "none";
      if (p) { const q = [p[1], p[0]]; gl._aqui.setLngLat(q); if (!gl.getBounds().contains(q) && !gl.isMoving()) gl.easeTo({ center: q, duration: 250 }); }
    }
    /* con el mapa grande fuera de la pantalla, uno pequeño en la esquina */
    const r = fig.querySelector(".dt-lienzo").getBoundingClientRect(), ve = Math.min(r.bottom, innerHeight) - Math.max(r.top, 60) > r.height * .5;
    if (!p || ve) { if (MINI) MINI.hidden = true; return; }
    if (!MINI) { MINI = document.createElement("div"); MINI.className = "dt-mini"; MINI.setAttribute("aria-hidden", "true"); document.body.append(MINI); }
    const de = [fig.dataset.mapa, M.modo, M.nt].join("|"); if (MINI.dataset.de !== de) { MINI.dataset.de = de; MINI.classList.toggle("color", !!M.modo); MINI.replaceChildren(fig.querySelector(".dt-lienzo>svg").cloneNode(true)); MINI.querySelectorAll("circle:not(.dt-aqui),.dt-km").forEach(z => z.remove()); MINI.querySelector(".dt-aqui").setAttribute("r", 17); }
    const d = MINI.querySelector(".dt-aqui"); d.style.display = ""; d.setAttribute("cx", sx.toFixed(1)); d.setAttribute("cy", sy.toFixed(1));
    MINI.classList.toggle("abajo", y < innerHeight / 2); MINI.hidden = false;
  }
  const quitarCursor = f => { grupoDe(f).forEach(ocultar); enMapa(f, "", null); };
  function mover(e) {
    const w = e.target.closest && e.target.closest(".dt-gw"); if (!w) return;
    const f = w.closest(".dt-g"), X = leer(f).x, r = w.getBoundingClientRect();
    const x = X[0] + Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * 600 - 6) / 588)) * (X[X.length - 1] - X[0]);
    grupoDe(f).forEach(g => cursor(g, x)); enMapa(f, f.dataset.xu, x, e.clientY);
  }
  document.addEventListener("pointermove", mover); document.addEventListener("pointerdown", mover);
  ["pointerleave", "pointercancel"].forEach(t => document.addEventListener(t, e => { const w = e.target; if (w.matches && w.matches(".dt-gw")) quitarCursor(w.closest(".dt-g")); }, true));

  /* ---------- Colores del recorrido, kilómetros, tramos y del mapa a las gráficas ---------- */
  const ESCALA = ["#3b82f6", "#22b8cf", "#37b24d", "#a9d318", "#fcc419", "#ff922b", "#f03e3e"], ZCOL = ["#8b8f98", "#3b82f6", "#37b24d", "#ff922b", "#f03e3e"];
  /* Para cada punto del recorrido, su posición en las series */
  function indices(M) {
    if (M.ix) return M.ix; const s = M.series; if (!s || !Array.isArray(s.t)) return (M.ix = []);
    const n = s.t.length, tot = M.acc[M.acc.length - 1]; if (M.ruta.length === n) return (M.ix = M.ruta.map((_, i) => i));
    if (!Array.isArray(s.d)) return (M.ix = M.acc.map(m => Math.round(m / tot * (n - 1))));
    const D = s.d.filter(x => x != null), d0 = D[0], d1 = D[D.length - 1]; let j = 0;
    return (M.ix = M.acc.map(m => { const q = d0 + m / tot * (d1 - d0); while (j < n - 1 && (s.d[j] == null || s.d[j] < q)) j++; return j; }));
  }
  /* Segundos en movimiento acumulados en cada muestra: el reloj sigue corriendo en las paradas (semáforos, café) y s.t las lleva dentro.
     total: el tiempo en movimiento que da Garmin, si lo da; se ajusta para acabar justo en él */
  function enMarcha(s, tp, total) {
    const t = s && s.t, d = s && s.d; if (!Array.isArray(t)) return null; if (!Array.isArray(d) || t.length < 3 || tp === "swim") return t;   /* en piscina los metros llegan de largo en largo: de eso se encarga nado.js */
    const min = tp === "run" ? .5 : tp === "bike" ? 1 : .3, P = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b), paso = P[P.length >> 1] || 1, T = [0]; let ref = 0, ult = d[0] || 0;
    for (let i = 1; i < t.length; i++) {
      const dt = t[i] - t[i - 1], dd = d[i] == null ? null : Math.max(0, d[i] - ult), vm = dd == null ? 0 : dd / (dt || 1), va = [s.v && s.v[i - 1], s.v && s.v[i]].filter(x => x > min), r = va.length ? va.reduce((a, b) => a + b, 0) / va.length : ref; if (d[i] != null) ult = d[i];
      if (dt < 8 && dd != null) { let j = i - 1; while (j && t[i] - t[j] < 8) j--; const w = s.v && s.v[i] != null ? s.v[i] : (ult - (d[j] || 0)) / ((t[i] - t[j]) || 1); T.push(T[i - 1] + (w >= min ? dt : 0)); continue; }   /* muestras muy seguidas: los metros van redondeados, manda la velocidad */
      const m = dd == null ? dt : !dd ? 0 : vm >= min && dt <= 2 * paso && vm >= .6 * r ? dt : Math.min(dt, dd / (r || vm || 1)); if (vm >= min && dt <= 2 * paso && vm >= .6 * r) ref = vm; T.push(T[i - 1] + m);
    }
    const f = T[T.length - 1]; if (!(f > 0)) return t; const k = total > 0 && f > 0 && total <= t[t.length - 1] * 1.02 ? total / f : 1; return k === 1 ? T : T.map(x => x * k);
  }
  const suave = (A, k) => A.map((_, i) => { let t = 0, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(A.length - 1, i + k); j++) if (A[j] != null) { t += A[j]; n++; } return n ? t / n : null; });
  function pendiente(s) {
    if (!Array.isArray(s.alt) || !Array.isArray(s.d)) return null; const al = suave(s.alt, 2), D = s.d, n = D.length; let a = 0, b = 0;
    return D.map((d, i) => { if (d == null) return null; while (a < i && (D[a] == null || d - D[a] > 60)) a++; if (b < i) b = i; while (b < n - 1 && (D[b] == null || D[b] - d < 60)) b++; return al[a] != null && al[b] != null && D[b] - D[a] >= 30 ? (al[b] - al[a]) / (D[b] - D[a]) * 100 : null; });
  }
  const velTxt = (M, v) => M.tipo === "bike" || M.tipo === "otro" ? num(v * 3.6, 0) + " km/h" : M.tipo === "swim" ? ritmo(v, 100) + " /100 m" : ritmo(v) + " /km";
  function modosDe(M) {
    const s = M.series; if (!s || !Array.isArray(s.t)) return [];
    const hay = k => Array.isArray(s[k]) && s[k].some(x => x > 0), L = [];
    if (hay("fc")) L.push(["fc", "Pulso"]); if (hay("v")) L.push(["v", M.tipo === "bike" || M.tipo === "otro" ? "Velocidad" : "Ritmo"]); if (hay("pot")) L.push(["pot", "Potencia"]); if (M.tipo !== "swim" && Array.isArray(s.alt) && Array.isArray(s.d)) L.push(["pend", "Pendiente"]);
    return L;
  }
  const dibujo = (M, L) => L.map((p, i) => { const q = M.pos(p); return (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("");
  const lonlat = L => L.map(p => [p[1], p[0]]), linea = (L, c) => ({ type: "Feature", properties: c ? { c } : {}, geometry: { type: "LineString", coordinates: lonlat(L) } }), varias = L => ({ type: "FeatureCollection", features: L });
  function trozos(M) {
    if (!M.modo) return [{ c: null, p: M.r }];
    const s = M.series, V = M.modo === "pend" ? pendiente(s) : suave(s[M.modo].map(x => x > 0 ? x : null), M.modo === "fc" ? 1 : 3), ix = indices(M), O = V.filter(x => x != null).sort((a, b) => a - b);
    const [lo, hi] = M.modo === "pend" ? [-8, 8] : [O[Math.floor(O.length * .05)], O[Math.floor(O.length * .95)]]; M.rango = [lo, hi];
    const T = []; let u = null;
    for (let i = 0; i < M.r.length - 1; i++) {
      const v = V[ix[M.i0 + i]], c = v == null ? "#8b8f98" : ESCALA[Math.max(0, Math.min(6, Math.floor((v - lo) / ((hi - lo) || 1) * 7)))];
      if (u && u.c === c) u.p.push(M.r[i + 1]); else { u = { c, p: [M.r[i], M.r[i + 1]] }; T.push(u); }
    }
    return T;
  }
  const fuenteRuta = M => varias(trozos(M).map(t => linea(t.p, t.c)));
  function colorear(fig, modo) {
    const M = MAPAS.get(fig.dataset.mapa); M.modo = modo || null; const T = trozos(M), gl = ABIERTOS.get(fig), ley = fig.querySelector(".dt-ley");
    fig.querySelector(".dt-color").innerHTML = modo ? T.map(t => `<path d="${dibujo(M, t.p)}" stroke="${t.c}"/>`).join("") : ""; fig.classList.toggle("color", !!modo);
    if (gl && gl.getSource("ruta")) gl.getSource("ruta").setData(varias(T.map(t => linea(t.p, t.c))));
    fig.querySelectorAll("[data-modo]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.modo === (modo || ""))));
    ley.hidden = !modo; if (!modo) return;
    const f = v => modo === "fc" ? num(v) + " ppm" : modo === "pot" ? num(v) + " W" : modo === "pend" ? (v > 0 ? "+" : "") + num(v) + " %" : velTxt(M, v);
    ley.querySelector("b").textContent = f(M.rango[0]); ley.querySelector("b:last-child").textContent = f(M.rango[1]);
  }
  function kms(M) {
    const s = M.series; if (!s || !Array.isArray(s.d)) return []; const tot = Math.max(...s.d.filter(x => x != null)) / 1000, paso = tot <= 12 ? 1 : tot <= 60 ? 5 : tot <= 150 ? 10 : 20, L = [];
    for (let k = paso; k < tot; k += paso) { const p = lugar(M, "km", k); if (p) L.push({ k, p }); } return L;
  }
  const cont = e => e.closest(".dt-b,#ent"), figuras = c => [...c.querySelectorAll(".dt-g")], TRAMOS = new Map();
  const xDe = (f, e) => { const X = leer(f).x, r = f.querySelector(".dt-gw").getBoundingClientRect(); return X[0] + Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * 600 - 6) / 588)) * (X[X.length - 1] - X[0]); };
  function cerca(A, v) { let m = -1, q = Infinity; A.forEach((x, i) => { if (x != null && Math.abs(x - v) < q) { q = Math.abs(x - v); m = i; } }); return m; }
  const ejeDe = (s, xu, i) => xu === "km" ? (s.d[i] ?? 0) / 1000 : s.t[i];
  function bandas(c, x0, x1) {
    figuras(c).forEach(f => {
      const w = f.querySelector(".dt-gw"), X = leer(f).x, n = X.length - 1, pc = x => (6 + Math.max(0, Math.min(1, (x - X[0]) / ((X[n] - X[0]) || 1))) * 588) / 6; let b = w.querySelector(".dt-banda");
      if (x0 == null) { if (b) b.remove(); return; } if (!b) { b = document.createElement("i"); b.className = "dt-banda"; w.prepend(b); }
      b.style.left = pc(x0) + "%"; b.style.width = pc(x1) - pc(x0) + "%";
    });
  }
  function sinTramo(c) {
    bandas(c, null); const k = c.querySelector(".dt-tr-c"); if (k) { k.hidden = true; k.innerHTML = ""; } c.querySelectorAll(".dt-vt tr.sel").forEach(x => x.classList.remove("sel"));
    const fig = c.querySelector("[data-mapa]"); if (fig) enTramo(fig, []);
  }
  function enTramo(fig, L) {
    const M = MAPAS.get(fig.dataset.mapa), gl = ABIERTOS.get(fig); M.tramo = L; M.nt = (M.nt || 0) + 1;
    fig.querySelector(".dt-tramo").setAttribute("d", L.length > 1 ? dibujo(M, L) : ""); if (gl && gl.getSource("tramo")) gl.getSource("tramo").setData(varias(L.length > 1 ? [linea(L)] : []));
  }
  /* Un trozo del entreno, de la muestra ia a la ib: se marca en las gráficas y en el mapa y salen sus datos */
  function tramo(c, ia, ib, titulo) {
    const k = c.querySelector(".dt-tr-c"), q = k && TRAMOS.get(k.dataset.tr); if (!q || ib <= ia) return; const { s, tipo: t } = q; sinTramo(c);
    const f0 = figuras(c)[0]; if (f0) bandas(c, ejeDe(s, f0.dataset.xu, ia), ejeDe(s, f0.dataset.xu, ib));
    const med = A => { const v = Array.isArray(A) ? A.slice(ia, ib + 1).filter(x => x > 0) : []; return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const TM = enMarcha(s, t) || s.t, sg = TM[ib] - TM[ia], par = s.t[ib] - s.t[ia] - sg, m = Array.isArray(s.d) && s.d[ib] != null && s.d[ia] != null ? s.d[ib] - s.d[ia] : null, v = m > 0 && sg > 0 ? m / sg : null, L = [];
    if (m > 0) L.push(["Distancia", t === "swim" || m < 1000 ? num(m) + " m" : num(m / 1000, 2) + " km"]); L.push(["Tiempo", hms(sg)]); if (par >= 20) L.push(["Parado", hms(par)]);
    if (v) L.push([t === "bike" || t === "otro" ? "Velocidad" : "Ritmo", t === "bike" || t === "otro" ? num(v * 3.6, 1) + " km/h" : velTxt({ tipo: t }, v)]);
    const fc = med(s.fc), po = med(s.pot); if (fc) L.push(["Pulso medio", num(fc) + " ppm"]); if (po) L.push(["Potencia media", num(po) + " W"]);
    if (Array.isArray(s.alt) && t !== "swim") { const A = suave(s.alt, 2).slice(ia, ib + 1).filter(x => x != null); let su = 0; for (let i = 1; i < A.length; i++) su += Math.max(0, A[i] - A[i - 1]); L.push(["Desnivel +", num(su) + " m"]); }
    k.innerHTML = `<div class="dt-tr-h"><b>${esc(titulo)}</b><button type="button" data-sin-tramo>Quitar</button></div><dl>${L.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>`; k.hidden = false;
    const fig = c.querySelector("[data-mapa]"); if (fig) { const M = MAPAS.get(fig.dataset.mapa), ix = indices(M); enTramo(fig, M.r.filter((_, i) => ix[M.i0 + i] >= ia && ix[M.i0 + i] <= ib)); }
  }
  /* Arrastrar sobre una gráfica con el ratón (o con el dedo, tras pulsar «Marcar un tramo») */
  let SEL = null;
  document.addEventListener("pointerdown", e => {
    const w = e.target.closest && e.target.closest(".dt-gw"), g = w && w.closest(".dt-sync"); if (!w || !g || e.button) return;
    if (e.pointerType === "mouse" || g.classList.contains("marca")) SEL = { f: w.closest(".dt-g"), x: e.clientX, x0: xDe(w.closest(".dt-g"), e), va: false };
  });
  document.addEventListener("pointermove", e => { if (!SEL) return; if (Math.abs(e.clientX - SEL.x) > 6) SEL.va = true; if (SEL.va) { const x = xDe(SEL.f, e); bandas(cont(SEL.f), Math.min(x, SEL.x0), Math.max(x, SEL.x0)); } });
  document.addEventListener("pointerup", e => {
    const q = SEL; SEL = null; if (!q) return; const c = cont(q.f); if (!c) return; if (!q.va) { sinTramo(c); return; }
    const k = c.querySelector(".dt-tr-c"), T = TRAMOS.get(k.dataset.tr), x = xDe(q.f, e), km = q.f.dataset.xu === "km", A = km ? T.s.d : T.s.t, u = km ? 1000 : 1;
    tramo(c, cerca(A, Math.min(x, q.x0) * u), cerca(A, Math.max(x, q.x0) * u), "Tramo marcado"); ponMarca(c, false);
  });
  document.addEventListener("pointercancel", () => { SEL = null; });
  const ponMarca = (c, si) => { const g = c.querySelector(".dt-sync"), b = c.querySelector("[data-marcar]"); if (g) g.classList.toggle("marca", si); if (b) { b.setAttribute("aria-pressed", String(si)); b.textContent = si ? "Arrastra sobre una gráfica" : "Marcar un tramo"; } };
  document.addEventListener("click", e => {
    const t = e.target.closest ? e.target : null; if (!t) return; let b;
    if ((b = t.closest("[data-modo]"))) return colorear(b.closest("[data-mapa]"), b.dataset.modo);
    if ((b = t.closest("[data-video]"))) return hacerVideo(b.closest("[data-mapa]"), b);
    if ((b = t.closest("[data-marcar]"))) return ponMarca(cont(b), b.getAttribute("aria-pressed") !== "true");
    if ((b = t.closest("[data-sin-tramo]"))) return sinTramo(cont(b));
    if ((b = t.closest("tr[data-v]"))) {
      const c = cont(b), k = c && c.querySelector(".dt-tr-c"), q = k && TRAMOS.get(k.dataset.tr); if (!q) return; if (b.classList.contains("sel")) return sinTramo(c);
      const [t0, t1] = b.dataset.v.split(",").map(Number); tramo(c, cerca(q.s.t, t0), cerca(q.s.t, t1), b.dataset.nom || `Vuelta ${b.dataset.n}`); b.classList.add("sel");
      (c.querySelector("[data-mapa]") || k).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "center" });
    }
  });
  /* Del mapa a las gráficas */
  function desdeMapa(fig, j) {
    const c = cont(fig), M = MAPAS.get(fig.dataset.mapa), F = c ? figuras(c) : [], d = fig.querySelector(".dt-dato"); if (!F.length) return;
    if (j == null) { F.forEach(ocultar); enMapa(F[0], "", null); d.hidden = true; return; }
    const i = indices(M)[M.i0 + j], xu = F[0].dataset.xu, x = ejeDe(M.series, xu, i); F.forEach(f => cursor(f, x)); enMapa(F[0], xu, x, 0);
    const V = F.map(f => f.querySelector(".dt-tip")).filter(z => !z.hidden).map(z => z.textContent.split(" · ")[0]); d.textContent = [xu === "km" ? num(x, 2) + " km" : hms(x), ...V].join(" · "); d.hidden = false;
  }
  function masCerca(P, x, y, tope) { let m = null, q = tope * tope; P.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < q) { q = d; m = i; } }); return m; }
  let enDibujo = null;
  document.addEventListener("pointermove", e => {
    const v = e.target.closest && e.target.closest(".dt-lienzo>svg"), fig = v && v.closest("[data-mapa]");
    if (!fig) { if (enDibujo) { desdeMapa(enDibujo, null); enDibujo = null; } return; }
    const M = MAPAS.get(fig.dataset.mapa), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(v.getScreenCTM().inverse()); M.xy = M.xy || M.r.map(M.pos); desdeMapa(fig, masCerca(M.xy, q.x, q.y, 28)); enDibujo = fig;
  });

  function datos(a, det) {
    const t = tipo(a.deporte), L = [], pon = (k, v) => { if (v != null && v !== "" && !/^(NaN|–)/.test(v)) L.push([k, v]); };
    const cadU = t === "run" ? "pasos/min" : t === "bike" ? "rpm" : t === "swim" ? "brazadas/min" : "";
    if (+a.metros > 0) pon("Distancia", t === "swim" ? num(a.metros) + " m" : num(a.metros / 1000, 2) + " km");
    if (a.segundos) pon("Tiempo", hms(a.segundos));
    if (t !== "swim" && a.movimiento && a.movimiento < a.segundos - 30) pon("En movimiento", hms(a.movimiento));
    const nado = t === "swim" && window.Nado ? Nado.segundos(a, det && det.series) : null, vm = t === "swim" ? (nado ? a.metros / nado : 0) : +a.vel_media || (+a.metros && +a.segundos ? a.metros / a.segundos : 0);
    if (nado && nado < a.segundos - 15) { pon("Nadando", hms(nado)); pon("Descansos", hms(a.segundos - nado)); }
    if (vm) pon(t === "bike" ? "Velocidad media" : "Ritmo medio", t === "bike" ? num(vm * 3.6, 1) + " km/h" : t === "swim" ? ritmo(vm, 100) + " /100 m" : t === "run" ? ritmo(vm) + " /km" : num(vm * 3.6, 1) + " km/h");
    if (+a.vel_max) pon(t === "bike" ? "Velocidad máx." : "Ritmo máx.", t === "bike" || t === "otro" ? num(a.vel_max * 3.6, 1) + " km/h" : t === "swim" ? ritmo(a.vel_max, 100) + " /100 m" : ritmo(a.vel_max) + " /km");
    if (a.fc_media) pon("Pulso medio", a.fc_media + " ppm");
    if (a.fc_max) pon("Pulso máx.", a.fc_max + " ppm");
    if (a.potencia) pon("Potencia media", a.potencia + " W");
    if (+a.cad_media && cadU) pon("Cadencia media", num(a.cad_media) + " " + cadU);
    if (+a.cad_max && cadU) pon("Cadencia máx.", num(a.cad_max) + " " + cadU);
    if (+a.desnivel >= 1) pon("Desnivel +", num(a.desnivel) + " m");
    if (+a.desnivel_neg >= 1) pon("Desnivel −", num(a.desnivel_neg) + " m");
    if (+a.pasos) pon("Pasos", num(a.pasos));
    if (+a.largos) pon("Largos", num(a.largos));
    if (+a.kcal) pon("Calorías", num(a.kcal) + " kcal");
    if (det && det.temp_media != null) pon("Temperatura media", num(det.temp_media, 1) + " °C");
    if (a.inicio) pon("Hora de inicio", new Date(a.inicio).toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }));
    if (a.dispositivo && !/^unknown$/i.test(a.dispositivo)) pon("Dispositivo", a.dispositivo);
    if (a.manual && !(det && det.series)) pon("Origen", "Añadido a mano en Garmin");
    return `<dl class="dt-dl">${L.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
  }

  function graficas(a, det, eje, zonas) {
    const s = det && det.series; if (!s || !Array.isArray(s.t)) return "";
    const t = tipo(a.deporte), km = eje !== "t" && Array.isArray(s.d) && s.d.some(x => x > 0);
    const X = km ? s.d.map(x => x == null ? null : x / 1000) : s.t, xu = km ? "km" : "t";
    const G = [];
    if (s.alt) G.push(grafica("Altitud", X, s.alt, { u: "m", c: "alt", area: true, fmt: v => num(v), xu }));
    if (s.fc) G.push(grafica("Pulso", X, s.fc, { u: "ppm", c: "fc", fmt: v => num(v), xu, zonas, min: Math.min(...s.fc.filter(x => x > 0)) }));
    if (s.v) {
      if (t === "run" || t === "swim") {
        const por = t === "swim" ? 100 : 1000, P = s.v.map(v => v > (t === "swim" ? .3 : 1) ? por / v : null);
        const lim = (() => { const ok = P.filter(x => x).sort((x, y) => x - y); return ok[Math.floor(ok.length * .97)] || null; })();
        G.push(grafica("Ritmo", X, P.map(x => x && lim && x > lim ? null : x), { u: t === "swim" ? "/100 m" : "/km", c: "rit", inv: true, f: "ritmo", fmt: hms, xu, media: t === "swim" ? (n => n ? n / a.metros * 100 : null)(window.Nado && Nado.segundos(a, s)) : +a.metros && +a.segundos ? por / (a.metros / a.segundos) : null }));
      } else G.push(grafica("Velocidad", X, s.v.map(v => v == null ? null : v * 3.6), { u: "km/h", c: "vel", fmt: v => num(v, 1), xu, min: 0 }));
    }
    if (s.pot) G.push(grafica("Potencia", X, s.pot, { u: "W", c: "pot", fmt: v => num(v), xu, min: 0 }));
    if (s.cad && t !== "swim") G.push(grafica("Cadencia", X, s.cad.map(c => c > 0 ? c : null), { u: t === "bike" ? "rpm" : "pasos/min", c: "cad", fmt: v => num(v), xu }));
    if (!G.length) return ""; const id = "t" + (++nM); TRAMOS.set(id, { s, tipo: t });
    return `<div class="dt-tr-b"><button type="button" data-marcar aria-pressed="false">Marcar un tramo</button></div><div class="dt-tr-c" data-tr="${id}" aria-live="polite" hidden></div>` + G.join("");
  }

  function vueltas(a, det) {
    let V = det && det.vueltas; if (!Array.isArray(V) || V.length < 2) return "";
    const fin = det.series && Array.isArray(det.series.t) ? det.series.t[det.series.t.length - 1] : 0, suma = V.reduce((x, v) => x + (+v.s || 0), 0), esc1 = fin && suma && Math.abs(fin / suma - 1) < .1 ? fin / suma : 1; let ac = 0; const TV = V.map(v => { const i = ac; ac += (+v.s || 0) * esc1; return fin ? `${Math.round(i)},${Math.round(ac)}` : ""; });
    const t = tipo(a.deporte); if (t === "swim" && window.Nado) { const n = Nado.vueltas(V, det.series); V = V.map((v, i) => ({ ...v, nado: n[i], v: v.v || .01, s: n[i] || v.s })); }
    else if (fin && Array.isArray(det.series.d) && V.every(v => +v.m >= 0 && v.m != null)) {   /* sin las paradas: cada vuelta se busca por sus metros */
      const s = det.series, TM = enMarcha(s, t), D = s.d, tot = D[D.length - 1], sm = V.reduce((x, v) => x + +v.m, 0), k = sm ? tot / sm : 0; let m = 0;
      const en = x => { const q = D.findIndex(y => y != null && y >= x); if (q < 0) return TM[TM.length - 1]; if (!q || D[q - 1] == null || D[q] <= D[q - 1]) return TM[q]; return TM[q - 1] + (TM[q] - TM[q - 1]) * (x - D[q - 1]) / (D[q] - D[q - 1]); };
      if (Math.abs(k - 1) < .05) V = V.map(v => { const t0 = en(m * k); m += +v.m; const sg = Math.round(en(m * k) - t0); return v.m > 50 && sg > 0 && v.s - sg >= 20 ? { ...v, s: sg, v: v.m / sg } : v; });
    }
    const conPot = V.some(v => v.pot), conFc = V.some(v => v.fc);
    const rit = v => !v.v ? "–" : t === "bike" ? num(v.v * 3.6, 1) + " km/h" : t === "swim" ? (v.nado ? ritmo(v.m / v.nado, 100) + " /100 m" : v.m > 0 ? "–" : "Descanso") : ritmo(v.v) + " /km";
    return `<div class="dt-vt"><table><thead><tr><th>Vuelta</th><th>Tiempo</th><th>Distancia</th><th>${t === "bike" ? "Velocidad" : "Ritmo"}</th>${conFc ? "<th>Pulso</th>" : ""}${conPot ? "<th>Potencia</th>" : ""}</tr></thead><tbody>
      ${V.map((v, i) => `<tr${TV[i] ? ` data-v="${TV[i]}" data-n="${i + 1}"` : ""}><td>${TV[i] ? `<button type="button" class="dt-vb">${i + 1}</button>` : i + 1}</td><td>${hms(v.s)}</td><td>${v.m != null ? (t === "swim" ? num(v.m) + " m" : num(v.m / 1000, 2) + " km") : "–"}</td><td>${rit(v)}</td>${conFc ? `<td>${v.fc || "–"}</td>` : ""}${conPot ? `<td>${v.pot ? v.pot + " W" : "–"}</td>` : ""}</tr>`).join("")}</tbody></table></div>`;
  }

  async function abrir(det) {
    const caja = det.querySelector(".dt-b");
    if (!window.Garmin || !Garmin.actividad) { caja.textContent = "No he podido cargar los datos."; return; }
    const a = await Garmin.actividad(det.dataset.dt);
    if (!a) { caja.textContent = "No he encontrado esta actividad."; return; }
    const d = await Garmin.detalle(a.activity_id, a.user_id);
    const m = d && d.ruta ? mapa(d.ruta, d.series, a) : "";
    const sinDet = !d || !d.series;
    caja.innerHTML = datos(a, d) + m + `<div class="dt-sync">${graficas(a, d)}</div>` + vueltas(a, d)
      + (sinDet ? `<p class="dt-nota">Las gráficas y las vueltas llegan unos minutos después de sincronizar el reloj. Si el entreno es de antes, pulsa «Recuperar mis actividades» en <a href="entrenos#reloj">Mi reloj</a>.</p>`
        : !d.ruta && (tipo(a.deporte) !== "otro") ? `<p class="dt-nota">Para ver el recorrido, activa «Guardar mis recorridos GPS» en <a href="entrenos#reloj">Mi reloj</a>.</p>` : "");
    det.dataset.ok = "1";
  }
  document.addEventListener("toggle", e => {
    const det = e.target; if (!det.matches || !det.matches("details.dt") || !det.open || det.dataset.ok) return;
    abrir(det).catch(err => { console.error(err); det.querySelector(".dt-b").textContent = "No he podido cargar los datos."; });
  }, true);
  window.Detalle = { recortar, mapa, V: { MAPAS, ABIERTOS, figuras, leer, dist, recortar, TONOS, traerMapLibre, fondo, conCalles, indices, trozos, num, LOC, suave, enMarcha, relieve, T: { tiempo: "tiempo", ppm: "ppm", media: "de media" } }, sinTramo, grafica, graficas, datos, vueltas, hms, ritmo, tipo, num, esc };
})();
