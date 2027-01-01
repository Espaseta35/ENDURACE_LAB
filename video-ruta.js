/* ENDURACE LAB · Vídeo vertical (1080 × 1920) del recorrido de un entreno, para compartir. Se crea aquí, en el navegador: no se sube nada.
   Usa el recorrido ya recortado (sin los primeros ni los últimos 200 m) y, si la persona tiene las calles puestas, el mismo fondo. */
(() => {
  const D = window.Detalle, V = D && D.V, AN = 1080, AL = 1920, CAJA = { x: 0, y: 330, w: 1080, h: 1010 }, SEG = 12, FIN = 2.5;
  const TIPOS = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const enVivo = () => window.MediaRecorder ? TIPOS.find(t => MediaRecorder.isTypeSupported(t)) : null, formato = () => window.VideoEncoder ? "video/mp4" : enVivo();
  /* Montar el vídeo imagen a imagen (WebCodecs): aunque el móvil vaya lento no se pierde ninguna. Si no se puede, se graba en vivo */
  const FPS = 30; let COD;
  async function codec() {
    if (COD !== undefined) return COD; COD = null; if (!window.VideoEncoder) return COD;
    for (const q of ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42e01f"]) { const o = { codec: q, width: AN, height: AL, bitrate: 9e6, framerate: FPS, avc: { format: "avc" } }; try { if ((await VideoEncoder.isConfigSupported(o)).supported) return COD = o; } catch (e) {} }
    return COD;
  }
  /* Un MP4 con una sola pista de vídeo H.264. T: [{ b: bytes, clave, pts (en imágenes) }] en el orden en que salen del codificador */
  function mp4(T, desc) {
    const u32 = (...L) => L.flatMap(n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]), u16 = (...L) => L.flatMap(n => [n >> 8 & 255, n & 255]), tx = s => [...s].map(c => c.charCodeAt(0));
    const caja = (n, ...P) => { const B = P.flat(); return [...u32(B.length + 8), ...tx(n), ...B]; }, ESC = 30000, PASO = ESC / FPS, n = T.length, dur = n * PASO, mat = u32(65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000), cero = k => Array(k).fill(0);
    const d = new Uint8Array(desc), dif = T.map((x, i) => x.pts - i), claves = T.map((x, i) => x.clave ? i + 1 : 0).filter(Boolean);
    const ftyp = caja("ftyp", tx("isom"), u32(512), tx("isomiso2avc1mp41"));
    const moov = ini => caja("moov", caja("mvhd", u32(0, 0, 0, ESC, dur, 65536), u16(256), cero(10), mat, cero(24), u32(2)),
      caja("trak", caja("tkhd", u32(3, 0, 0, 1, 0, dur), cero(8), u16(0, 0, 0, 0), mat, u32(AN * 65536, AL * 65536)),
        caja("mdia", caja("mdhd", u32(0, 0, 0, ESC, dur), u16(0x55c4, 0)), caja("hdlr", u32(0, 0), tx("vide"), cero(12), tx("Video"), [0]),
          caja("minf", caja("vmhd", u32(1), cero(8)), caja("dinf", caja("dref", u32(0, 1), caja("url ", u32(1)))),
            caja("stbl", caja("stsd", u32(0, 1), caja("avc1", cero(6), u16(1), cero(16), u16(AN, AL), u32(0x480000, 0x480000, 0), u16(1), cero(32), u16(24, 65535), caja("avcC", [...d]))),
              caja("stts", u32(0, 1, n, PASO)), dif.some(x => x) ? caja("ctts", u32(0x1000000, n), dif.flatMap(x => u32(1, x * PASO))) : [], caja("stss", u32(0, claves.length), u32(...claves)),
              caja("stsc", u32(0, 1, 1, n, 1)), caja("stsz", u32(0, 0, n), u32(...T.map(x => x.b.length))), caja("stco", u32(0, 1, ini)))))));
    const ini = ftyp.length + moov(0).length + 8, peso = T.reduce((a, x) => a + x.b.length, 0);
    return new Blob([new Uint8Array(ftyp), new Uint8Array(moov(ini)), new Uint8Array([...u32(peso + 8), ...tx("mdat")]), ...T.map(x => x.b)], { type: "video/mp4" });
  }
  async function montar(c, pinta, avisa, seg, o) {
    const T = [], N = Math.round((seg + FIN) * FPS); let desc = null, mal = null;
    const E = new VideoEncoder({ output: (q, m) => { const b = new Uint8Array(q.byteLength); q.copyTo(b); T.push({ b, clave: q.type === "key", pts: Math.round(q.timestamp * FPS / 1e6) }); const d = m && m.decoderConfig && m.decoderConfig.description; if (d && !desc) desc = ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0); }, error: e => { mal = e; } });
    try {
      E.configure(o); let pausa = performance.now();
      for (let i = 0; i < N; i++) {
        const s = i / FPS, late = s > seg ? .02 + (s - seg) % 1.25 / 1.25 * .96 : 0; await pinta(Math.min(1, s / seg), late, Math.max(0, s - seg)); if (mal) throw mal;
        const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); E.encode(f, { keyFrame: i % 60 === 0 }); f.close(); avisa(Math.min(99, Math.round(i / N * 100)));
        while (E.encodeQueueSize > 4 && !mal) await new Promise(r => setTimeout(r, 4)); if (performance.now() - pausa > 40) { await new Promise(r => setTimeout(r, 0)); pausa = performance.now(); }
      }
      await E.flush(); if (mal || !desc || T.length !== N) throw mal || new Error("vídeo incompleto"); return mp4(T, desc);
    } finally { if (E.state !== "closed") E.close(); }
  }
  /* Espera a que el mapa acabe de cargar. Con relieve, MapLibre avisa antes de tiempo: se cuentan los trozos que faltan por llegar */
  function vigila(m) {
    const P = new Set(); let u = performance.now(); const toca = () => { u = performance.now(); };
    m.on("dataloading", e => { if (e.tile) { P.add(e.tile); toca(); } }); ["data", "dataabort"].forEach(k => m.on(k, e => { if (e.tile) { if (e.tile.state !== "loading") P.delete(e.tile); toca(); } })); m.on("error", e => { if (e.tile) P.delete(e.tile); });
    const quieto = (max = 12000, calma = 500) => new Promise(ok => { const t0 = performance.now(), r = setInterval(() => { const h = performance.now(); m.triggerRepaint(); if (h - t0 > max || h - t0 > calma && h - u > calma && !P.size) { clearInterval(r); ok(P.size); } }, Math.min(100, calma)); }); quieto.faltan = () => P.size; return quieto;
  }
  /* Fondo de calles como imagen fija y cómo pasar de coordenadas a píxeles */
  async function conFondo(M) {
    const [ML, estilo] = await Promise.all([V.traerMapLibre(), V.fondo()]), c = document.createElement("div"); c.style.cssText = `position:fixed;left:-3000px;top:0;width:${CAJA.w}px;height:${CAJA.h}px`; document.body.append(c);
    const P = M.r.map(p => [p[1], p[0]]), L = P.reduce((q, p) => q.extend(p), new ML.LngLatBounds(P[0], P[0])); let m = null, gira = false;
    try {
      m = new ML.Map({ container: c, style: estilo, bounds: L, fitBoundsOptions: { padding: 110, maxZoom: 16 }, interactive: false, attributionControl: false, pixelRatio: 1, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true } });
      const pasa = () => P.map(p => { const q = m.project(p); return [q.x, q.y]; }), alt = M.series && Array.isArray(M.series.alt) ? M.series.alt.filter(x => x != null) : [], sube = alt.length ? Math.max(...alt) - Math.min(...alt) : 0; let en3 = false;
      await new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error("tarda demasiado")), 15000); m.once("idle", () => { clearTimeout(t); ok(); }); });
      if (sube >= 50 && M.tipo !== "swim") try {   /* en 3D: desde la parte baja mirando a la alta, para que la montaña quede al fondo */
        const ix = V.indices(M), Q = M.r.map((p, i) => ({ p, a: M.series.alt[ix[M.i0 + i]] })).filter(x => x.a != null).sort((x, y) => x.a - y.a), k = Math.max(1, Math.floor(Q.length / 3)), med = A => [0, 1].map(z => A.reduce((u, x) => u + x.p[z], 0) / A.length), b = med(Q.slice(0, k)), c2 = med(Q.slice(-k));
        const giro = Math.max(-60, Math.min(60, Math.atan2((c2[1] - b[1]) * Math.cos(b[0] * Math.PI / 180), c2[0] - b[0]) * 180 / Math.PI)), ancho = V.dist([L.getSouth(), L.getWest()], [L.getNorth(), L.getEast()]);
        const encuadra = () => { const X = pasa(), xs = X.map(p => p[0]), ys = X.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); m.panBy([(x0 + x1) / 2 - CAJA.w / 2, (y0 + y1) / 2 - CAJA.h / 2 - 50], { animate: false }); m.jumpTo({ zoom: Math.min(16, m.getZoom() + Math.log2(Math.min((CAJA.w - 180) / (x1 - x0), (CAJA.h - 350) / (y1 - y0)))) }); };
        m.jumpTo({ pitch: 55, bearing: giro }); for (let v = 0; v < 4; v++) encuadra();   /* primero la cámara y luego las alturas: así solo se piden una vez */
        const quieto = vigila(m); V.relieve(m, "#8a93a3", .8, 512); m.setTerrain({ source: "relieve", exaggeration: Math.max(1.3, Math.min(2.5, .12 * ancho / sube)) }); let faltan = await quieto();
        if (pasa().some(p => p[0] < 40 || p[0] > CAJA.w - 40 || p[1] < 130 || p[1] > CAJA.h - 90)) { encuadra(); faltan = await quieto(6000); }
        if (faltan) console.warn("relieve: faltan", faltan);
        if (await codec()) { const v = await rodea(m, M, P, quieto, pasa); gira = true; return v; }
        en3 = true;
      } catch (e) { console.warn("relieve", e); m.setTerrain(null); m.jumpTo({ pitch: 0, bearing: 0 }); m.fitBounds(L, { padding: 110, maxZoom: 16, animate: false }); await vigila(m)(6000); }
      const img = document.createElement("canvas"); img.width = CAJA.w; img.height = CAJA.h; img.getContext("2d").drawImage(m.getCanvas(), 0, 0, CAJA.w, CAJA.h);
      return { img, en3, xy: pasa().map(q => [q[0] + CAJA.x, q[1] + CAJA.y]) };
    } finally { if (!gira) { if (m) m.remove(); c.remove(); } }
  }
  /* La cámara va por fuera del recorrido y mira hacia el centro por encima de quien pedalea: así la montaña nunca lo tapa */
  async function rodea(m, M, P, quieto, pasa) {
    const ac = metros(M), n = ac.length, lo = P.map(p => p[0]), la = P.map(p => p[1]), C = [(Math.min(...lo) + Math.max(...lo)) / 2, (Math.min(...la) + Math.max(...la)) / 2], kx = Math.cos(C[1] * Math.PI / 180), N = 240;
    const sitio = k => { const q = k * ac[n - 1]; let j = 1; while (j < n - 1 && ac[j] < q) j++; return [(C[0] - P[j][0]) * kx, C[1] - P[j][1]]; }, alisa = (A, w) => A.map((_, i) => { let s = 0, z = 0; for (let j = Math.max(0, i - 2 * w); j <= Math.min(A.length - 1, i + 2 * w); j++) { const g = Math.exp(-((j - i) ** 2) / (w * w)); s += A[j] * g; z += g; } return s / z; });
    const X = Array.from({ length: N + 1 }, (_, i) => sitio(i / N)), x = alisa(X.map(p => p[0]), 16), y = alisa(X.map(p => p[1]), 16); let G = x.map((v, i) => Math.atan2(v, y[i]) * 180 / Math.PI); for (let i = 1; i <= N; i++) { while (G[i] - G[i - 1] > 180) G[i] -= 360; while (G[i] - G[i - 1] < -180) G[i] += 360; } G = alisa(G, 18);
    const giro = k => { const q = k * N, i = Math.min(N - 1, Math.floor(q)); return G[i] + (G[i + 1] - G[i]) * (q - i); };
    /* el acercamiento que deja todo el recorrido dentro desde cualquier lado */
    m.jumpTo({ center: C, pitch: 55 }); for (let v = 0; v < 3; v++) { let e = 9; for (let q = 0; q <= 12; q++) { m.jumpTo({ bearing: giro(q / 12) }); pasa().forEach(([a, b]) => { const dx = Math.abs(a - CAJA.w / 2), dy = b - CAJA.h / 2; e = Math.min(e, (CAJA.w / 2 - 60) / (dx || 1), dy < 0 ? (CAJA.h / 2 - 150) / -dy : (CAJA.h / 2 - 90) / (dy || 1)); }); } m.jumpTo({ zoom: Math.min(16, m.getZoom() + Math.log2(e)) }); }
    let resto = 20000;   /* lo que se puede esperar en total a que lleguen trozos del mapa */
    return { en3: true, img: m.getCanvas(), cierra: () => { const c = m.getContainer(); m.remove(); c.remove(); }, cuadro: async (k, extra) => {
      m.jumpTo({ bearing: giro(k) + extra * 5 }); m.redraw(); if (resto > 0 && !m.areTilesLoaded() && quieto.faltan()) { const t0 = performance.now(); await quieto(Math.min(4000, resto), 60); resto -= performance.now() - t0; m.redraw(); }
      return pasa().map(q => [q[0] + CAJA.x, q[1] + CAJA.y]); } };
  }
  const metros = M => { const a = [0]; for (let i = 1; i < M.r.length; i++) a.push(a[i - 1] + V.dist(M.r[i - 1], M.r[i])); return a; };
  function sinFondo(M) {
    const Q = M.r.map(M.pos), xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, e = Math.min((CAJA.w - 220) / w, (CAJA.h - 220) / h);
    return { img: null, xy: Q.map(p => [CAJA.x + (CAJA.w - w * e) / 2 + (p[0] - x0) * e, CAJA.y + (CAJA.h - h * e) / 2 + (p[1] - y0) * e]) };
  }
  async function crear(M, avisa) {
    if (!formato()) throw new Error("sin formato");
    let F = null; if (V.conCalles()) { try { F = await conFondo(M); } catch (e) { console.warn("fondo del vídeo", e); } } if (!F) F = sinFondo(M);
    await Promise.all(["800 90px Archivo", "600 30px Inter", "700 60px Inter"].map(f => document.fonts.load(f).catch(() => {})));
    const a = M.a || {}, s = M.series, ix = V.indices(M); let xy = F.cuadro ? await F.cuadro(0, 0) : F.xy; const n = xy.length, c = document.createElement("canvas"); c.width = AN; c.height = AL; const g = c.getContext("2d");
    const ac = metros(M);
    const col = []; V.trozos(M).forEach(t => { for (let i = 1; i < t.p.length; i++) col.push(t.c || "#ff5b1f"); });
    const bici = M.tipo === "bike" || M.tipo === "otro", alt = s && Array.isArray(s.alt) ? M.r.map((_, i) => s.alt[ix[M.i0 + i]]) : null, conAlt = alt && alt.filter(x => x != null).length > 10 && M.tipo !== "swim";
    const txt = (t, x, y, f, color, al) => { g.font = f; g.fillStyle = color; g.textAlign = al || "left"; g.fillText(t, x, y); };
    const TM = s ? V.enMarcha(s, M.tipo, +a.movimiento || 0) : null, TF = +a.movimiento || (TM && TM[TM.length - 1] < a.segundos - 30 ? Math.round(TM[TM.length - 1]) : +a.segundos || 0);   /* tiempo en movimiento, sin las paradas: así cuadra con los km y la media */
    /* En bici, metros subidos hasta cada punto en vez del pulso (lo pidió Joan); acaba justo en el desnivel que da Garmin */
    let SU = null; if (M.tipo === "bike" && s && Array.isArray(s.alt)) { const A = V.suave(s.alt, 2); let u = 0, ant = null; SU = A.map(x => { if (x != null) { if (ant != null && x > ant) u += x - ant; ant = x; } return u; }); const q = +a.desnivel > 0 && u > 0 ? a.desnivel / u : 1; SU = u > 0 ? SU.map(x => x * q) : null; }
    let titulo = String(a.titulo || a.nombre || ""), pt = 62; g.font = "800 62px Archivo, sans-serif"; while (pt > 42 && g.measureText(titulo).width > 940) g.font = `800 ${pt -= 2}px Archivo, sans-serif`; if (g.measureText(titulo).width > 940) { while (titulo && g.measureText(titulo + "…").width > 940) titulo = titulo.slice(0, -1); titulo += "…"; }
    const cuando = a.fecha ? new Date(a.fecha + "T12:00").toLocaleDateString(V.LOC, { day: "numeric", month: "long", year: "numeric" }) : "";
    async function pinta(k, late = 0, extra = 0) { if (F.cuadro) xy = await F.cuadro(k, extra);   /* k: de 0 a 1; late: latido del punto en la pausa final (además, así cada fotograma es distinto y la pausa se graba entera) */
      g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, AN, AL);
      if (F.img) { g.drawImage(F.img, CAJA.x, CAJA.y, CAJA.w, CAJA.h); [[CAJA.y, CAJA.y + 130], [CAJA.y + CAJA.h, CAJA.y + CAJA.h - 130]].forEach(([p, q]) => { const d = g.createLinearGradient(0, p, 0, q); d.addColorStop(0, "#0b0b0c"); d.addColorStop(1, "rgba(11,11,12,0)"); g.fillStyle = d; g.fillRect(0, Math.min(p, q), AN, 130); }); }
      txt("ENDURACE", 70, 140, "800 40px Archivo, sans-serif", "#f5f2ec"); const w = g.measureText("ENDURACE").width; txt("_LAB", 70 + w, 140, "800 40px Archivo, sans-serif", "#ff5b1f");
      txt(titulo, 70, 238, `800 ${pt}px Archivo, sans-serif`, "#f5f2ec"); txt(cuando, 70, 292, "500 32px Inter, sans-serif", "#a5a29c");
      const m = k * ac[n - 1]; let j = 1; while (j < n - 1 && ac[j] < m) j++; const q = ac[j] > ac[j - 1] ? Math.min(1, (m - ac[j - 1]) / (ac[j] - ac[j - 1])) : 1, px = xy[j - 1][0] + (xy[j][0] - xy[j - 1][0]) * q, py = xy[j - 1][1] + (xy[j][1] - xy[j - 1][1]) * q;
      g.lineJoin = g.lineCap = "round"; g.beginPath(); xy.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 8; g.stroke();
      const hasta = i => i < j ? xy[i] : [px, py]; g.beginPath(); for (let i = 0; i <= j; i++) { const p = hasta(i); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = "#0b0b0c"; g.lineWidth = 20; g.stroke();
      g.lineWidth = 12; for (let i = 1; i <= j;) { const cc = col[i - 1]; g.beginPath(); const p0 = xy[i - 1]; g.moveTo(p0[0], p0[1]); while (i <= j && col[i - 1] === cc) { const p = hasta(i); g.lineTo(p[0], p[1]); i++; } g.strokeStyle = cc; g.stroke(); }
      if (late) { g.beginPath(); g.arc(px, py, 20 + 26 * late, 0, 7); g.fillStyle = `rgba(255,91,31,${(.45 * (1 - late)).toFixed(3)})`; g.fill(); }
      g.beginPath(); g.arc(px, py, 20, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(px, py, 13, 0, 7); g.fillStyle = "#ff5b1f"; g.fill();
      if (F.img) txt("© OpenMapTiles © OpenStreetMap" + (F.en3 ? " · Terrain Tiles" : ""), AN - 30, CAJA.y + CAJA.h - 20, "500 20px Inter, sans-serif", "rgba(255,255,255,.6)", "right");
      if (conAlt) {
        const A = alt.filter(x => x != null), lo = Math.min(...A), hi = Math.max(...A), y = v => 1480 - ((v ?? lo) - lo) / Math.max(20, hi - lo) * 110, X = i => 70 + ac[i] / ac[n - 1] * 940;
        const perfil = (lim, color) => { g.save(); g.beginPath(); g.rect(70, 1350, lim, 140); g.clip(); g.beginPath(); g.moveTo(70, 1490); alt.forEach((v, i) => g.lineTo(X(i), y(v))); g.lineTo(1010, 1490); g.closePath(); g.fillStyle = color; g.fill(); g.restore(); };
        perfil(940, "rgba(255,255,255,.14)"); perfil(940 * k, "#ff5b1f");
      }
      const fin = k >= 1, i = ix[M.i0 + j], d = fin && +a.metros ? +a.metros : s && s.d ? s.d[i] : null, t = fin && TF ? TF : TM ? TM[i] : null, L = [];
      if (d != null) L.push([V.num(d / 1000, 2), "km"]); if (t != null) L.push([D.hms(t), V.T.tiempo]);
      const kq = Math.floor(k * SEG * 4) / (SEG * 4) * ac[n - 1]; let z0 = 1; while (z0 < n - 1 && ac[z0] < kq) z0++;   /* cambia 4 veces por segundo, para que se pueda leer */
      const dv = fin ? d : s && s.d ? s.d[ix[M.i0 + z0]] : 0, tv = fin ? t : TM ? TM[ix[M.i0 + z0]] : 0, v = dv > 0 && tv > 0 ? dv / tv : 0, med = " " + V.T.media, de = fin ? med : "";   /* la media que llevas hasta ese punto (Joan la prefiere a la del momento) */
      if (v > 0.3) { L.push(bici ? [V.num(v * 3.6, 1), "km/h" + med] : M.tipo === "swim" ? [D.ritmo(v, 100), "/100 m" + med] : [D.ritmo(v), "/km" + med]); }
      const fc = fin ? a.fc_media : s && s.fc ? s.fc[ix[M.i0 + z0]] : null; if (!(v > 0.3) && s && s.d) L.push(["–", bici ? "km/h" : M.tipo === "swim" ? "/100 m" : "/km"]); if (SU) L.push([V.num(fin ? SU[SU.length - 1] : SU[ix[M.i0 + z0]]), "m de subida"]); else if (fc) L.push([V.num(fc), V.T.ppm + de]);
      L.forEach(([v, u], z) => { const x = z % 2 ? 560 : 70, y = 1610 + Math.floor(z / 2) * 140; txt(v, x, y, "800 84px Archivo, sans-serif", "#f5f2ec"); const an = g.measureText(v).width; txt(u, x + an + 14, y, "600 32px Inter, sans-serif", "#a5a29c"); });
      txt("endurace-lab.com", AN / 2, 1862, "600 32px Inter, sans-serif", "#a5a29c", "center");
    }
    try { return await grabar(c, pinta, avisa); } finally { if (F.cierra) F.cierra(); }
  }
  /* Graba un lienzo que se dibuja con pinta(k, latido), k de 0 a 1 en SEG segundos y una pausa final */
  async function grabar(c, pinta, avisa, seg = SEG) {
    const o = await codec(); if (o) { try { return await montar(c, pinta, avisa, seg, o); } catch (e) { console.warn("montar", e); COD = null; } }
    const tipo = enVivo(); if (!tipo) throw new Error("sin formato");
    const st = c.captureStream(30), R = new MediaRecorder(st, { mimeType: tipo, videoBitsPerSecond: 9e6 }), B = []; R.ondataavailable = e => e.data.size && B.push(e.data);
    await new Promise((ok, mal) => {
      R.onstop = ok; R.onerror = mal; let t0 = 0, n0 = 0; const ini = performance.now(); R.onstart = () => { t0 = t0 || performance.now(); }; R.start(250);
      (function paso() {
        if (!t0) { if (performance.now() - ini > 3000) t0 = performance.now(); pinta(0, .02 + n0++ % 2 * .03); requestAnimationFrame(paso); return; }   /* hasta que el grabador arranca de verdad, el primer fotograma */
        const t = (performance.now() - t0) / 1000, k = Math.min(1, t / seg); pinta(k, t > seg ? .02 + (t - seg) % 1.25 / 1.25 * .96 : 0); avisa(Math.min(99, Math.round(t / (seg + FIN) * 100))); if (t < seg + FIN) requestAnimationFrame(paso); else R.stop();
      })();
    });
    st.getTracks().forEach(x => x.stop()); return new Blob(B, { type: tipo.split(";")[0] });
  }
  /* El vídeo ya hecho, con sus botones. Devuelve el aviso que haya que enseñar */
  function mostrar(caja, B, nombre) {
    const mp4 = B.type === "video/mp4", F = new File([B], nombre + (mp4 ? ".mp4" : ".webm"), { type: B.type }); if (caja.dataset.url) URL.revokeObjectURL(caja.dataset.url); const u = URL.createObjectURL(B); caja.dataset.url = u;
    const puede = !!(navigator.canShare && navigator.canShare({ files: [F] }));
    caja.innerHTML = `<video src="${u}" controls playsinline muted loop></video><div class="dt-bts">${puede ? `<button type="button" class="dt-calles" data-vid-comp>Compartir</button>` : ""}<a class="dt-calles" href="${u}" download="${F.name}">Descargar</a><button type="button" class="dt-calles" data-vid-fuera>Quitar vídeo</button></div>`; caja.hidden = false;
    caja.querySelector("[data-vid-fuera]").onclick = () => { URL.revokeObjectURL(u); delete caja.dataset.url; caja.innerHTML = ""; caja.hidden = true; };
    const q = caja.querySelector("[data-vid-comp]"); if (q) q.onclick = () => navigator.share({ files: [F] }).catch(() => {}); caja.querySelector("video").play().catch(() => {});
    return mp4 ? "" : "Este navegador guarda el vídeo en formato .webm, que Instagram no acepta. Con Chrome o Safari sale en .mp4.";
  }
  /* ---------- Piezas comunes ---------- */
  const fuentes = () => Promise.all(["800 90px Archivo", "600 30px Inter"].map(f => document.fonts.load(f).catch(() => {})));
  const lienzo = () => { const c = document.createElement("canvas"); c.width = AN; c.height = AL; const g = c.getContext("2d"); return { c, g, txt: (t, x, y, f, color, al) => { g.font = f; g.fillStyle = color; g.textAlign = al || "left"; g.fillText(t, x, y); } }; };
  function marco({ g, txt }, titulo, sub) {
    g.fillStyle = "#0b0b0c"; g.fillRect(0, 0, AN, AL); txt("ENDURACE", 70, 140, "800 40px Archivo, sans-serif", "#f5f2ec"); const w = g.measureText("ENDURACE").width; txt("_LAB", 70 + w, 140, "800 40px Archivo, sans-serif", "#ff5b1f");
    let px = 62; do { g.font = `800 ${px}px Archivo, sans-serif`; px -= 3; } while (g.measureText(titulo).width > 940 && px > 30); txt(titulo, 70, 238, g.font, "#f5f2ec"); txt(sub, 70, 292, "500 32px Inter, sans-serif", "#a5a29c"); txt("endurace-lab.com", AN / 2, 1862, "600 32px Inter, sans-serif", "#a5a29c", "center");
  }
  const cifras = ({ g, txt }, L) => L.forEach(([v, u], z) => { const x = z % 2 ? 560 : 70, y = 1610 + Math.floor(z / 2) * 140; txt(v, x, y, "800 84px Archivo, sans-serif", "#f5f2ec"); const an = g.measureText(v).width; txt(u, x + an + 14, y, "600 32px Inter, sans-serif", "#a5a29c"); });
  const encaja = (Q, B) => { const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1e-9, h = Math.max(...ys) - y0 || 1e-9, e = Math.min(B.w / w, B.h / h); return Q.map(p => [B.x + (B.w - w * e) / 2 + (p[0] - x0) * e, B.y + (B.h - h * e) / 2 + (p[1] - y0) * e]); };
  const nf = (n, d = 0) => (+n).toLocaleString(document.documentElement.lang === "en" ? "en-GB" : "es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }), reloj = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  /* Un puerto subido en el rodillo. o: { P, M (una muestra por segundo: d, p, hr), t, w, color(pendiente) } */
  async function dePuerto(o, avisa) {
    await fuentes(); const Z = lienzo(), { c, g, txt } = Z, P = o.P, M = o.M, N = P.xy.length, xy = encaja(P.xy, { x: 140, y: 400, w: 800, h: 620 }), lo = Math.min(...P.alt), hi = Math.max(...P.alt), na = P.alt.length - 1, X = i => 70 + i / na * 940, Y = v => 1440 - (v - lo) / Math.max(60, hi - lo) * 290, col = P.alt.slice(1).map((z, i) => { const a = Math.max(0, i - 2), b = Math.min(na, i + 3); return o.color((P.alt[b] - P.alt[a]) / ((b - a) * P.paso) * 100); }), conFc = M.some(m => m.hr > 0);
    const sub = `${nf(P.km, 1)} km · ${nf(P.media, 1)} % · +${nf(P.sube)} m`, fcM = (v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)(M.map(m => m.hr || 0).filter(x => x > 0));
    return grabar(c, (k, late = 0) => {
      marco(Z, P.n, sub); const fin = k >= 1, m = M[Math.min(M.length - 1, Math.floor(k * (M.length - 1)))], q = fin ? 1 : Math.min(1, m.d / (P.km * 1000)), j = q * (N - 1), i0 = Math.min(N - 2, Math.floor(j)), px = xy[i0][0] + (xy[i0 + 1][0] - xy[i0][0]) * (j - i0), py = xy[i0][1] + (xy[i0 + 1][1] - xy[i0][1]) * (j - i0);
      g.lineCap = g.lineJoin = "round"; g.beginPath(); xy.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 10; g.stroke(); g.lineWidth = 14;
      for (let i = 0; i <= i0; i++) { const b = i === i0 ? [px, py] : xy[i + 1]; g.beginPath(); g.moveTo(xy[i][0], xy[i][1]); g.lineTo(b[0], b[1]); g.strokeStyle = col[Math.min(col.length - 1, Math.round(i / (N - 1) * na))]; g.stroke(); }
      g.beginPath(); g.moveTo(X(0), 1470); P.alt.forEach((z, i) => g.lineTo(X(i), Y(z))); g.lineTo(X(na), 1470); g.closePath(); g.fillStyle = "#29292b"; g.fill();
      for (let i = 0; i < na && (i + .5) / na <= q; i++) { g.beginPath(); g.moveTo(X(i), 1470); g.lineTo(X(i), Y(P.alt[i])); g.lineTo(X(i + 1) + 1, Y(P.alt[i + 1])); g.lineTo(X(i + 1) + 1, 1470); g.closePath(); g.fillStyle = col[i]; g.fill(); }
      const ap = q * na, ai = Math.min(na - 1, Math.floor(ap)), ay = Y(P.alt[ai] + (P.alt[ai + 1] - P.alt[ai]) * (ap - ai)); [[px, py], [70 + q * 940, ay]].forEach(([a, b]) => { if (late) { g.beginPath(); g.arc(a, b, 18 + 26 * late, 0, 7); g.fillStyle = `rgba(255,91,31,${(.45 * (1 - late)).toFixed(3)})`; g.fill(); } g.beginPath(); g.arc(a, b, 18, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(a, b, 11, 0, 7); g.fillStyle = "#ff5b1f"; g.fill(); });
      const s5 = Math.min(M.length - 1, Math.floor(Math.floor(k * SEG * 4) / (SEG * 4) * (M.length - 1))), tr = M.slice(Math.max(0, s5 - 4), s5 + 1), w = tr.reduce((a, x) => a + x.p, 0) / tr.length, hr = M[s5].hr, L = fin ? [[reloj(o.t), "tiempo"], [nf(P.sube), "m de subida"], [nf(o.w), "W de media"]] : [[reloj(k * o.t), "tiempo"], [nf(q * P.km, 1), "km"], [nf(w), "W"]];
      if (conFc) L.push(fin ? [nf(fcM), "ppm de media"] : [hr ? nf(hr) : "–", "ppm"]); cifras(Z, L);
    }, avisa);
  }
  /* Todos los recorridos de un mes. o: { titulo, sub, E: [{ km, s, up, xy }] } (xy: null si no tiene recorrido) */
  async function deMes(o, avisa) {
    await fuentes(); const Z = lienzo(), { c, g } = Z, R = o.E.filter(e => e.xy), n = R.length, cols = Math.max(2, Math.ceil(Math.sqrt(n))), fil = Math.max(1, Math.ceil(n / cols)), cel = Math.min(940 / cols, 1060 / fil), ox = (AN - cel * cols) / 2, oy = 360 + (1060 - cel * fil) / 2, G = R.map((e, i) => encaja(e.xy, { x: ox + i % cols * cel + cel * .12, y: oy + Math.floor(i / cols) * cel + cel * .12, w: cel * .76, h: cel * .76 })), tot = o.E.reduce((a, e) => ({ km: a.km + e.km, s: a.s + e.s, up: a.up + e.up }), { km: 0, s: 0, up: 0 });
    const gr = Math.max(4, Math.min(12, cel / 30)), seg = Math.max(8, Math.min(14, 4 + n * .5));
    return grabar(c, (k, late = 0) => {
      marco(Z, o.titulo, o.sub); const v = k * n; g.lineCap = g.lineJoin = "round";
      G.forEach((L, i) => { const q = Math.max(0, Math.min(1, (v - i) * (n > 1 ? .8 : 1) + (n > 1 && v - i >= 1 ? 1 : 0))); if (!q && k < 1) return; const h = k >= 1 ? L.length - 1 : Math.max(1, Math.round(q * (L.length - 1))); g.beginPath(); L.slice(0, h + 1).forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = k >= 1 ? "#ff5b1f" : i === Math.floor(v) ? "#ffffff" : "#ff5b1f"; g.lineWidth = gr + (late ? Math.sin(late * 6.28) * gr * .15 : 0); g.stroke(); });
      cifras(Z, [[nf(k * tot.km), "km"], [nf(k * tot.s / 3600, 1), "horas"], [nf(Math.round(k * o.E.length)), "entrenos"], [nf(k * tot.up), "m de subida"]]);
    }, avisa, seg);
  }
  window.VideoRuta = { crear, formato, mostrar, dePuerto, deMes };
})();
