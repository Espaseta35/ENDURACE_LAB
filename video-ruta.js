/* ENDURACE LAB · Vídeo vertical (1080 × 1920) del recorrido de un entreno, para compartir. Se crea aquí, en el navegador: no se sube nada.
   Usa el recorrido ya recortado (sin los primeros ni los últimos 200 m) y, si la persona tiene las calles puestas, el mismo fondo. */
(() => {
  const D = window.Detalle, V = D.V, AN = 1080, AL = 1920, CAJA = { x: 0, y: 330, w: 1080, h: 1010 }, SEG = 12, FIN = 2.5;
  const TIPOS = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const formato = () => window.MediaRecorder ? TIPOS.find(t => MediaRecorder.isTypeSupported(t)) : null;
  /* Fondo de calles como imagen fija y cómo pasar de coordenadas a píxeles */
  async function conFondo(M) {
    const [ML, estilo] = await Promise.all([V.traerMapLibre(), V.fondo()]), c = document.createElement("div"); c.style.cssText = `position:fixed;left:-3000px;top:0;width:${CAJA.w}px;height:${CAJA.h}px`; document.body.append(c);
    const P = M.r.map(p => [p[1], p[0]]), L = P.reduce((q, p) => q.extend(p), new ML.LngLatBounds(P[0], P[0])); let m = null;
    try {
      m = new ML.Map({ container: c, style: estilo, bounds: L, fitBoundsOptions: { padding: 110, maxZoom: 16 }, interactive: false, attributionControl: false, pixelRatio: 1, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true } });
      await new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error("tarda demasiado")), 15000); m.once("idle", () => { clearTimeout(t); ok(); }); });
      const img = document.createElement("canvas"); img.width = CAJA.w; img.height = CAJA.h; img.getContext("2d").drawImage(m.getCanvas(), 0, 0, CAJA.w, CAJA.h);
      return { img, xy: P.map(p => { const q = m.project(p); return [q.x + CAJA.x, q.y + CAJA.y]; }) };
    } finally { if (m) m.remove(); c.remove(); }
  }
  function sinFondo(M) {
    const Q = M.r.map(M.pos), xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, e = Math.min((CAJA.w - 220) / w, (CAJA.h - 220) / h);
    return { img: null, xy: Q.map(p => [CAJA.x + (CAJA.w - w * e) / 2 + (p[0] - x0) * e, CAJA.y + (CAJA.h - h * e) / 2 + (p[1] - y0) * e]) };
  }
  async function crear(M, avisa) {
    const tipo = formato(); if (!tipo) throw new Error("sin formato");
    let F = null; if (V.conCalles()) { try { F = await conFondo(M); } catch (e) { console.warn("fondo del vídeo", e); } } if (!F) F = sinFondo(M);
    await Promise.all(["800 90px Archivo", "600 30px Inter", "700 60px Inter"].map(f => document.fonts.load(f).catch(() => {})));
    const a = M.a || {}, s = M.series, ix = V.indices(M), xy = F.xy, n = xy.length, c = document.createElement("canvas"); c.width = AN; c.height = AL; const g = c.getContext("2d");
    const ac = [0]; for (let i = 1; i < n; i++) ac.push(ac[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
    const col = []; V.trozos(M).forEach(t => { for (let i = 1; i < t.p.length; i++) col.push(t.c || "#ff5b1f"); });
    const bici = M.tipo === "bike" || M.tipo === "otro", alt = s && Array.isArray(s.alt) ? M.r.map((_, i) => s.alt[ix[M.i0 + i]]) : null, conAlt = alt && alt.filter(x => x != null).length > 10 && M.tipo !== "swim";
    /* Velocidad de cada momento (suavizada con las muestras de al lado, que el GPS da saltos) */
    const vel = s && Array.isArray(s.v) ? V.suave(s.v, 2) : null;
    const txt = (t, x, y, f, color, al) => { g.font = f; g.fillStyle = color; g.textAlign = al || "left"; g.fillText(t, x, y); };
    let titulo = String(a.titulo || a.nombre || ""); g.font = "800 62px Archivo, sans-serif"; if (g.measureText(titulo).width > 940) { while (titulo && g.measureText(titulo + "…").width > 940) titulo = titulo.slice(0, -1); titulo += "…"; }
    const cuando = a.fecha ? new Date(a.fecha + "T12:00").toLocaleDateString(V.LOC, { day: "numeric", month: "long", year: "numeric" }) : "";
    function pinta(k, late = 0) {   /* k: de 0 a 1; late: latido del punto en la pausa final (además, así cada fotograma es distinto y la pausa se graba entera) */
      g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, AN, AL);
      if (F.img) { g.drawImage(F.img, CAJA.x, CAJA.y); [[CAJA.y, CAJA.y + 130], [CAJA.y + CAJA.h, CAJA.y + CAJA.h - 130]].forEach(([p, q]) => { const d = g.createLinearGradient(0, p, 0, q); d.addColorStop(0, "#0b0b0c"); d.addColorStop(1, "rgba(11,11,12,0)"); g.fillStyle = d; g.fillRect(0, Math.min(p, q), AN, 130); }); }
      txt("ENDURACE", 70, 140, "800 40px Archivo, sans-serif", "#f5f2ec"); const w = g.measureText("ENDURACE").width; txt("_LAB", 70 + w, 140, "800 40px Archivo, sans-serif", "#ff5b1f");
      txt(titulo, 70, 238, "800 62px Archivo, sans-serif", "#f5f2ec"); txt(cuando, 70, 292, "500 32px Inter, sans-serif", "#a5a29c");
      const m = k * ac[n - 1]; let j = 1; while (j < n - 1 && ac[j] < m) j++; const q = ac[j] > ac[j - 1] ? Math.min(1, (m - ac[j - 1]) / (ac[j] - ac[j - 1])) : 1, px = xy[j - 1][0] + (xy[j][0] - xy[j - 1][0]) * q, py = xy[j - 1][1] + (xy[j][1] - xy[j - 1][1]) * q;
      g.lineJoin = g.lineCap = "round"; g.beginPath(); xy.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 8; g.stroke();
      const hasta = i => i < j ? xy[i] : [px, py]; g.beginPath(); for (let i = 0; i <= j; i++) { const p = hasta(i); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = "#0b0b0c"; g.lineWidth = 20; g.stroke();
      g.lineWidth = 12; for (let i = 1; i <= j;) { const cc = col[i - 1]; g.beginPath(); const p0 = xy[i - 1]; g.moveTo(p0[0], p0[1]); while (i <= j && col[i - 1] === cc) { const p = hasta(i); g.lineTo(p[0], p[1]); i++; } g.strokeStyle = cc; g.stroke(); }
      if (late) { g.beginPath(); g.arc(px, py, 20 + 26 * late, 0, 7); g.fillStyle = `rgba(255,91,31,${(.45 * (1 - late)).toFixed(3)})`; g.fill(); }
      g.beginPath(); g.arc(px, py, 20, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(px, py, 13, 0, 7); g.fillStyle = "#ff5b1f"; g.fill();
      if (F.img) txt("© OpenMapTiles © OpenStreetMap", AN - 30, CAJA.y + CAJA.h - 20, "500 20px Inter, sans-serif", "rgba(255,255,255,.6)", "right");
      if (conAlt) {
        const A = alt.filter(x => x != null), lo = Math.min(...A), hi = Math.max(...A), y = v => 1480 - ((v ?? lo) - lo) / Math.max(20, hi - lo) * 110, X = i => 70 + ac[i] / ac[n - 1] * 940;
        const perfil = (lim, color) => { g.save(); g.beginPath(); g.rect(70, 1350, lim, 140); g.clip(); g.beginPath(); g.moveTo(70, 1490); alt.forEach((v, i) => g.lineTo(X(i), y(v))); g.lineTo(1010, 1490); g.closePath(); g.fillStyle = color; g.fill(); g.restore(); };
        perfil(940, "rgba(255,255,255,.14)"); perfil(940 * k, "#ff5b1f");
      }
      const fin = k >= 1, i = ix[M.i0 + j], d = fin && +a.metros ? +a.metros : s && s.d ? s.d[i] : null, t = fin && +a.segundos ? +a.segundos : s && s.t ? s.t[i] : null, L = [];
      if (d != null) L.push([V.num(d / 1000, 2), "km"]); if (t != null) L.push([D.hms(t), V.T.tiempo]);
      const kq = Math.floor(k * SEG * 4) / (SEG * 4) * ac[n - 1]; let z0 = 1; while (z0 < n - 1 && ac[z0] < kq) z0++;   /* cambia 4 veces por segundo, para que se pueda leer */
      const v = fin ? (d > 0 && t > 0 ? d / t : 0) : vel ? vel[ix[M.i0 + z0]] : 0, de = fin ? " " + V.T.media : "";
      if (v > 0.3) { L.push(bici ? [V.num(v * 3.6, 1), "km/h" + de] : M.tipo === "swim" ? [D.ritmo(v, 100), "/100 m" + de] : [D.ritmo(v), "/km" + de]); }
      const fc = fin ? a.fc_media : s && s.fc ? s.fc[ix[M.i0 + z0]] : null; if (!(v > 0.3) && (vel || fin)) L.push(["–", bici ? "km/h" : M.tipo === "swim" ? "/100 m" : "/km"]); if (fc) L.push([V.num(fc), V.T.ppm + de]);
      L.forEach(([v, u], z) => { const x = z % 2 ? 560 : 70, y = 1610 + Math.floor(z / 2) * 140; txt(v, x, y, "800 84px Archivo, sans-serif", "#f5f2ec"); const an = g.measureText(v).width; txt(u, x + an + 14, y, "600 32px Inter, sans-serif", "#a5a29c"); });
      txt("endurace-lab.com", AN / 2, 1862, "600 32px Inter, sans-serif", "#a5a29c", "center");
    }
    pinta(0); const st = c.captureStream(30), R = new MediaRecorder(st, { mimeType: tipo, videoBitsPerSecond: 9e6 }), B = []; R.ondataavailable = e => e.data.size && B.push(e.data);
    await new Promise((ok, mal) => {
      R.onstop = ok; R.onerror = mal; let t0 = 0, n0 = 0; const ini = performance.now(); R.onstart = () => { t0 = t0 || performance.now(); }; R.start(250);
      function paso() {
        if (!t0) { if (performance.now() - ini > 3000) t0 = performance.now(); pinta(0, .02 + n0++ % 2 * .03); requestAnimationFrame(paso); return; }   /* hasta que el grabador arranca de verdad, el primer fotograma */
        const t = (performance.now() - t0) / 1000, k = Math.min(1, t / SEG); pinta(k, t > SEG ? .02 + (t - SEG) % 1.25 / 1.25 * .96 : 0); avisa(Math.min(99, Math.round(t / (SEG + FIN) * 100))); if (t < SEG + FIN) requestAnimationFrame(paso); else R.stop(); }
      paso();
    });
    st.getTracks().forEach(x => x.stop()); return new Blob(B, { type: tipo.split(";")[0] });
  }
  window.VideoRuta = { crear, formato };
})();
