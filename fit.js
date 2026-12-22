/* ENDURACE LAB · Archivo .FIT de una sesión del rodillo (formato de Garmin: lo aceptan Strava, Garmin Connect, Intervals.icu y TrainingPeaks).
   Mensajes: file_id, eventos de inicio y fin, un registro por segundo (potencia, pulso, cadencia, distancia, velocidad y altitud),
   una vuelta por paso del entreno, la sesión y la actividad. Lo usa rodillo.js (window.RodilloFIT). */
(() => {
  const EPOCH = 631065600, CRC = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
  const crc16 = (c, b) => { let t = CRC[c & 0xf]; c = (c >> 4) & 0x0fff; c = c ^ t ^ CRC[b & 0xf]; t = CRC[c & 0xf]; c = (c >> 4) & 0x0fff; return c ^ t ^ CRC[(b >> 4) & 0xf]; };
  /* tipos base: [código, bytes] */
  const T = { enum: [0x00, 1], u8: [0x02, 1], u16: [0x84, 2], u32: [0x86, 4], u32z: [0x8c, 4] };
  const NULO = { enum: 0xff, u8: 0xff, u16: 0xffff, u32: 0xffffffff, u32z: 0 };
  function crear(R) {
    const bytes = [], defs = {};
    const pon = (v, tipo) => { const n = T[tipo][1]; v = v == null || !isFinite(v) ? NULO[tipo] : Math.max(0, Math.round(v)); for (let k = 0; k < n; k++) bytes.push((v >>> (8 * k)) & 0xff); };
    /* mensaje de definición (si cambia) y de datos */
    let local = 0;
    function msg(global, campos) {
      const firma = global + ":" + campos.map(c => c[0] + c[1]).join(",");
      if (!(firma in defs)) { defs[firma] = local++ % 16; bytes.push(0x40 | defs[firma], 0, 0, global & 0xff, global >> 8, campos.length); campos.forEach(([num, tipo]) => bytes.push(num, T[tipo][1], T[tipo][0])); }
      bytes.push(defs[firma]); campos.forEach(([, tipo, v]) => pon(v, tipo));
    }
    const M = R.M, st = R.st, t0 = Math.round(R.inicio / 1000) - EPOCH, ts = i => Math.round((M[i] ? M[i].ts : R.inicio + i * 1000) / 1000) - EPOCH, fin = ts(M.length - 1);
    msg(0, [[0, "enum", 4], [1, "u16", 255], [2, "u16", 0], [3, "u32z", Math.floor(Math.random() * 4e9) + 1], [4, "u32", t0]]);
    msg(21, [[253, "u32", t0], [0, "enum", 0], [1, "enum", 0]]);
    let antes = null;
    M.forEach((m, i) => { const v = antes ? Math.max(0, m.d - antes.d) : 0; antes = m;
      msg(20, [[253, "u32", ts(i)], [5, "u32", m.d * 100], [6, "u16", v * 1000], [7, "u16", m.p], [3, "u8", m.hr || null], [4, "u8", m.cad || null], [2, "u16", m.alt != null ? (m.alt + 500) * 5 : null]]); });
    msg(21, [[253, "u32", fin], [0, "enum", 0], [1, "enum", 4]]);
    /* vueltas: una por paso del entreno (o una sola) */
    const cortes = [0]; M.forEach((m, i) => { if (i && m.i !== M[i - 1].i) cortes.push(i); }); cortes.push(M.length);
    let nv = 0;
    for (let k = 0; k < cortes.length - 1; k++) {
      const a = cortes[k], b = cortes[k + 1], L = M.slice(a, b); if (!L.length) continue; nv++;
      const med = c => { const v = L.filter(m => m[c] > 0); return v.length ? v.reduce((s, m) => s + m[c], 0) / v.length : null; }, mx = c => Math.max(0, ...L.map(m => m[c] || 0)) || null;
      msg(19, [[253, "u32", ts(b - 1)], [2, "u32", ts(a)], [7, "u32", L.length * 1000], [8, "u32", L.length * 1000], [9, "u32", (L[L.length - 1].d - (a ? M[a - 1].d : 0)) * 100],
        [0, "enum", 9], [1, "enum", 1], [19, "u16", L.reduce((s, m) => s + m.p, 0) / L.length], [20, "u16", mx("p")], [15, "u8", med("hr")], [16, "u8", mx("hr")], [17, "u8", med("cad")], [24, "enum", 0], [25, "enum", 2]]);
    }
    msg(18, [[253, "u32", fin], [2, "u32", t0], [7, "u32", st.s * 1000], [8, "u32", st.s * 1000], [9, "u32", st.d * 100], [5, "enum", 2], [6, "enum", 6], [0, "enum", 8], [1, "enum", 1],
      [20, "u16", st.pw], [21, "u16", st.pMax], [16, "u8", st.hr || null], [17, "u8", st.hrMax || null], [18, "u8", st.cad || null], [22, "u16", st.sube || 0], [25, "u16", 0], [26, "u16", nv], [34, "u16", st.np], [11, "u16", st.kj]]);
    msg(34, [[253, "u32", fin], [0, "u32", st.s * 1000], [1, "u16", 1], [2, "enum", 0], [3, "enum", 26], [4, "enum", 1], [5, "u32", fin - new Date(R.inicio).getTimezoneOffset() * 60]]);
    /* cabecera y suma de control */
    const cab = [14, 0x20, 2132 & 0xff, 2132 >> 8, bytes.length & 0xff, (bytes.length >> 8) & 0xff, (bytes.length >> 16) & 0xff, (bytes.length >> 24) & 0xff, 0x2e, 0x46, 0x49, 0x54];
    let c = 0; cab.forEach(b => { c = crc16(c, b); }); cab.push(c & 0xff, c >> 8);
    let c2 = 0; [...cab, ...bytes].forEach(b => { c2 = crc16(c2, b); });
    return new Uint8Array([...cab, ...bytes, c2 & 0xff, c2 >> 8]);
  }
  window.RodilloFIT = { crear };
})();
