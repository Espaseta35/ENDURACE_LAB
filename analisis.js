/* ENDURACE LAB · Análisis de tus entrenos: datos de todas las fuentes, gráficos (estilo panel de rendimiento)
   y un análisis escrito de cada entreno. Todo con fórmulas fijas, en tu navegador; ninguna IA.
   Necesita cuenta-config.js y cuenta.js cargados antes. */
(() => {
  const DEP = { run: "Carrera", bike: "Ciclismo", swim: "Natación", otro: "Otros" };
  /* Paleta validada (fondo #121214): naranja, azul, verde azulado; «Otros» en gris neutro */
  const COL = { run: "#ff5b1f", bike: "#4d8dff", swim: "#1aa98f", otro: "#6b6964" };
  const ORDEN = ["run", "bike", "swim", "otro"];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dia = f => new Date(f + "T12:00:00");
  const masDias = (f, n) => { const d = dia(f); d.setDate(d.getDate() + n); return iso(d); };
  const lunes = f => { const d = dia(f); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const n1 = (v, d = 1) => (+v).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
  const n0 = v => Math.round(v).toLocaleString("es-ES");
  const hm = h => { const m = Math.round(h * 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const seg = t => { const p = String(t || "").trim().split(":").map(Number); return p.length === 2 && p.every(x => !isNaN(x)) ? p[0] * 60 + p[1] : 0; };
  /* Nombre legible de la actividad cuando no es carrera, bici ni natación (en vez de «Otros») */
  const TIPOS = [[/strength|fuerza|weight|gym|pesas|crossfit|hiit/, "Fuerza"], [/walk|camin|andar/, "Caminar"], [/hik|sender|monta[nñ]/, "Senderismo"], [/yoga/, "Yoga"], [/pilates/, "Pilates"],
    [/row|remo/, "Remo"], [/ski|esqu/, "Esquí"], [/ellip|el[ií]ptic/, "Elíptica"], [/stretch|mobil|estira|movilidad/, "Movilidad"], [/padel|pádel/, "Pádel"], [/tenn|tenis/, "Tenis"], [/soccer|f[uú]tbol/, "Fútbol"], [/climb|escal/, "Escalada"], [/kayak|pirag|canoe/, "Piragüismo"], [/stair|escaler/, "Escaleras"]];
  const tipoNombre = s => { if (s.n) return s.n; if (s.t !== "otro") return DEP[s.t]; const t = String(s.tipo || "").toLowerCase().replace(/_/g, " ");
    const m = TIPOS.find(([r]) => r.test(t)); if (m) return m[1]; return t && !/^(other|otro|otros|unknown)$/.test(t) ? t.charAt(0).toUpperCase() + t.slice(1) : "Otros"; };
  const deporte = t => { t = String(t || "").toLowerCase(); return /swim|nata|pisc/.test(t) ? "swim" : /bik|cycl|cicl|ride|bici|rodillo/.test(t) ? "bike" : /run|carr|corr|trail|rodaje/.test(t) ? "run" : "otro"; };

  /* ---------- CSV compacto guardado en la cuenta (cabecera de TrainingPeaks) ---------- */
  function leerCSV(txt) {
    const filas = []; let r = [], c = "", q = false;
    for (let i = 0; i < txt.length; i++) { const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { r.push(c); c = ""; } else if (ch === "\n") { r.push(c); filas.push(r); r = []; c = ""; } else if (ch !== "\r") c += ch; }
    if (c || r.length) { r.push(c); filas.push(r); }
    if (filas.length < 2) return [];
    const h = filas[0].map(x => x.trim().toLowerCase()), k = n => h.indexOf(n), num = v => parseFloat(String(v || "").replace(",", ".")) || 0;
    const zi = h.map((x, i) => /^hrzone\d+minutes$/.test(x) ? i : -1).filter(i => i >= 0);
    return filas.slice(1).filter(r => r.length > 2).map(r => {
      const z = zi.map(i => num(r[i]));
      return { f: String(r[k("workoutday")] || "").slice(0, 10), t: deporte(r[k("workouttype")] + " " + r[k("title")]), tipo: r[k("workouttype")] || "", n: r[k("title")] || "", h: num(r[k("timetotalinhours")]),
        km: num(r[k("distanceinmeters")]) / 1000, hr: num(r[k("heartrateaverage")]), pw: num(r[k("poweraverage")]), IF: num(r[k("if")]), tss: num(r[k("tss")]), z: z.some(x => x > 0) ? z : null, src: "archivo" };
    }).filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s.f) && s.h > 0);
  }

  /* ---------- Carga estimada cuando el entreno no trae TSS ---------- */
  function estimar(s, p) {
    if (s.tss > 0) return s;
    const max = +p.fcmax, rep = +p.fcrep, um = seg(p.umbral), ftp = +p.ftp;
    let IF = 0;
    if (s.t === "bike" && s.pw > 0 && ftp) IF = s.pw / ftp;
    else if (s.hr > 0 && max && rep && max - rep > 40) IF = (s.hr - rep) / (rep + .88 * (max - rep) - rep);
    else if (s.t === "run" && s.km > 0 && um) IF = um / (s.h * 3600 / s.km);
    if (IF > 0) { IF = Math.min(1.15, Math.max(.4, IF)); s.tss = s.h * IF * IF * 100; s.IF = s.IF || IF; }
    else s.tss = s.h * ({ run: 60, bike: 50, swim: 55, otro: 35 }[s.t]);
    s.est = true; return s;
  }

  /* ---------- Todos tus entrenos: archivo/Intervals guardados + Garmin + calendario ---------- */
  const rod = s => String(s.id || "").startsWith("rodillo-");   /* dos subidas del mismo puerto en un día son dos, aunque duren parecido */
  async function cargar(dias = 400) {
    if (!window.Cuenta || !Cuenta.activo) return null;
    const u = await Cuenta.usuario(); if (!u) return null;
    const sb = await Cuenta.sb(), desde = masDias(iso(new Date()), -dias);
    const [e, a, c] = await Promise.all([
      sb.from("entrenos").select("csv").eq("user_id", u.id).maybeSingle(),
      sb.from("garmin_actividades").select("*").eq("user_id", u.id).gte("fecha", desde).order("fecha"),
      sb.from("calendario").select("id,fecha,deporte,nombre,minutos,desglose,actividad").eq("user_id", u.id).gte("fecha", desde).order("fecha"),
    ]);
    const p = (u.user_metadata && u.user_metadata.perfil) || {};
    let S = e.data && e.data.csv ? leerCSV(e.data.csv).filter(s => s.f >= desde) : [];
    for (const g of a.data || []) {
      const s = { f: g.fecha, t: deporte(g.deporte), tipo: g.deporte || "", n: g.titulo || g.nombre || "", h: (g.segundos || 0) / 3600, km: (g.metros || 0) / 1000, hr: g.fc_media || 0, hrMax: g.fc_max || 0, pw: g.potencia || 0, sube: g.desnivel || 0, tss: 0, z: null, id: g.summary_id, aid: g.activity_id || null, nado: window.Nado && /SWIM/i.test(g.deporte || "") ? Nado.segundos(g) : null, cad: g.cad_media || 0, cinta: /TREADMILL|INDOOR|VIRTUAL/i.test(g.deporte || ""), src: "garmin" };
      if (!(s.h > 0)) continue;
      const igual = S.find(x => x.f === s.f && x.t === s.t && Math.abs(x.h - s.h) * 60 <= 3 && !(rod(x) && rod(s)));
      if (igual) { igual.id = s.id; igual.aid = s.aid; igual.nado = s.nado; igual.cad = s.cad; igual.cinta = s.cinta; igual.hrMax = igual.hrMax || s.hrMax; igual.sube = s.sube; } else S.push(s);
    }
    S.forEach(s => estimar(s, p));
    S.sort((x, y) => x.f.localeCompare(y.f));
    return { S, plan: (c.data || []).filter(x => x.deporte !== "REST"), p, u };   /* sin los días libres de tu entrenador */
  }

  /* ---------- Cálculos ---------- */
  function pmc(S, hasta) {
    if (!S.length) return [];
    const ini = S[0].f, fin = hasta || iso(new Date()), carga = {};
    S.forEach(s => carga[s.f] = (carga[s.f] || 0) + s.tss);
    const out = []; let ctl = 0, atl = 0, k = 0;
    const primeros = S.filter(s => s.f < masDias(ini, 28)).reduce((t, s) => t + s.tss, 0) / 28;
    ctl = atl = primeros;
    for (let f = ini; f <= fin; f = masDias(f, 1)) {
      const x = carga[f] || 0;
      ctl += (x - ctl) / 42; atl += (x - atl) / 7;
      out.push({ f, ctl, atl, tsb: Math.round(ctl) - Math.round(atl), x });   /* la resta de los dos números que se ven, los de ese mismo día */
      if (++k > 2000) break;
    }
    return out;
  }
  function semanas(S, n, hasta) {
    const fin = lunes(hasta || iso(new Date())), W = [];
    for (let i = n - 1; i >= 0; i--) { const l = masDias(fin, -7 * i); W.push({ l, h: { run: 0, bike: 0, swim: 0, otro: 0 }, tss: 0, km: 0, ses: 0 }); }
    const por = Object.fromEntries(W.map(w => [w.l, w]));
    S.forEach(s => { const w = por[lunes(s.f)]; if (w) { w.h[s.t] += s.h; w.tss += s.tss; w.km += s.km; w.ses++; } });
    return W;
  }
  const ef = s => s.t === "run" && s.hr > 60 && s.km > 0 && s.h >= .3 ? (s.km * 1000 / (s.h * 60)) / s.hr : 0;
  function zona(s, p) {
    const max = +p.fcmax, rep = +p.fcrep, um = seg(p.umbral), ftp = +p.ftp;
    if (s.t === "bike" && s.pw > 0 && ftp) { const r = s.pw / ftp; return { z: r < .56 ? 1 : r < .76 ? 2 : r < .91 ? 3 : r < 1.06 ? 4 : 5, por: "potencia" }; }
    if (s.hr > 0 && max && rep && max - rep > 40) { const r = (s.hr - rep) / (max - rep); return { z: r < .6 ? 1 : r < .7 ? 2 : r < .8 ? 3 : r < .9 ? 4 : 5, por: "pulso" }; }
    if (s.t === "run" && s.km > 0 && um) { const r = (s.h * 3600 / s.km) / um; return { z: r > 1.29 ? 1 : r > 1.14 ? 2 : r > 1.06 ? 3 : r > .97 ? 4 : 5, por: "ritmo" }; }
    return null;
  }
  const ZN = ["", "zona 1 (recuperación)", "zona 2 (aeróbica suave)", "zona 3 (tempo)", "zona 4 (umbral)", "zona 5 (por encima del umbral)"];

  /* ---------- Análisis escrito de un entreno ---------- */
  function texto(s, D, planeado) {
    const p = D.p, out = [], ritmo = s.km > 0 ? s.h * 3600 / s.km : 0;
    const tn = tipoNombre(s), nom = { run: "Carrera", bike: "Salida en bici", swim: "Sesión de natación" }[s.t] || (s.n ? "Entreno" : ({ Fuerza: "Sesión de fuerza", Caminar: "Caminata", Senderismo: "Ruta de senderismo", Yoga: "Sesión de yoga", Pilates: "Sesión de pilates", Remo: "Sesión de remo", Elíptica: "Sesión de elíptica", Movilidad: "Sesión de movilidad", Otros: "Entreno" }[tn] || tn));
    let res = `${nom} de <b>${hm(s.h)}</b>`;
    if (s.km > 0) res += s.t === "swim" ? ` y <b>${n0(s.km * 1000)} m</b>` : ` y <b>${n1(s.km)} km</b>`;
    if (s.t === "run" && ritmo) res += ` a <b>${mmss(ritmo)} /km</b>`;
    if (s.t === "swim" && s.km > 0 && s.nado) res += s.nado < s.h * 3600 - 15 ? `, <b>${mmss(s.nado / s.km / 10)} /100 m</b> sin contar los descansos` : ` a <b>${mmss(s.nado / s.km / 10)} /100 m</b>`;
    if (s.t === "bike" && s.km > 0) res += ` a <b>${n1(s.km / s.h)} km/h</b>`;
    if (s.hr) res += `, pulso medio <b>${n0(s.hr)} ppm</b>`;
    if (s.pw) res += `, <b>${n0(s.pw)} W</b> de media`;
    out.push(res + ".");
    const z = zona(s, p);
    if (z) {
      let t = `Por tu ${z.por}, has ido en <b>${ZN[z.z]}</b>.`;
      const pt = planeado ? (planeado.nombre + " " + (planeado.desglose || "")).toLowerCase() : "";
      if (planeado && /suave|rodaje|aer[oó]bic|continuo|larga|recuper/.test(pt) && !/serie|umbral|×/.test(pt) && z.z >= 3) t += " Para ser un entreno suave has ido algo fuerte: los rodajes suaves construyen tu base cuando de verdad son suaves.";
      else if (z.z <= 2) t += " Es la intensidad que construye tu base aeróbica.";
      else if (z.z >= 4 && s.h > 1.2) t += " Mucho tiempo a esa intensidad: date un día suave después.";
      out.push(t);
    } else out.push(`Para decirte en qué zona has ido, añade tu pulso máximo y en reposo${s.t === "run" ? " o tu ritmo umbral" : s.t === "bike" ? " o tu FTP" : ""} en <a href="mi-cuenta#datos">Mis datos</a>.`);
    if (planeado && planeado.minutos) {
      const r = s.h * 60 / planeado.minutos;
      out.push(r >= .9 && r <= 1.15 ? `Plan cumplido: tenías previstos ${planeado.minutos} min y has hecho ${Math.round(s.h * 60)}.` : r < .9 ? `Has hecho el ${Math.round(r * 100)} % del tiempo previsto (${planeado.minutos} min). Si fue por cansancio, está bien escucharte.` : `Te has alargado: ${Math.round(s.h * 60)} min de ${planeado.minutos} previstos.`);
    }
    /* Comparación con entrenos parecidos de los últimos 60 días */
    const e = ef(s);
    if (e) {
      const prev = D.S.filter(x => x !== s && x.t === "run" && x.f < s.f && x.f >= masDias(s.f, -60) && Math.abs(x.h - s.h) / s.h < .35).map(ef).filter(Boolean);
      if (prev.length >= 3) { const m = prev.reduce((a, b) => a + b, 0) / prev.length, d = (e / m - 1) * 100;
        if (Math.abs(d) >= 3) out.push(d > 0 ? `Vas <b>un ${n0(d)} % más rápido por pulsación</b> que en tus carreras parecidas de los últimos dos meses: tu motor aeróbico mejora.` : `Hoy has ido un ${n0(-d)} % más lento por pulsación que en tus carreras parecidas. Calor, cansancio o poco sueño suelen explicarlo; si se repite, toca descansar.`);
        else out.push("Tu eficiencia (ritmo por pulsación) está en tu nivel habitual."); }
    }
    /* Carga y contexto de la semana */
    const P = pmc(D.S, s.f), hoy = P[P.length - 1], W = semanas(D.S, 5, s.f), sem = W[4], med = (W[0].tss + W[1].tss + W[2].tss + W[3].tss) / 4;
    let c = `Carga del entreno: <b>${n0(s.tss)}</b>${s.est ? " (estimada)" : ""}.`;
    if (med > 0) c += ` Llevas ${n0(sem.tss)} de carga esta semana; tu media de las últimas 4 es ${n0(med)}.`;
    out.push(c);
    if (hoy) {
      if (hoy.tsb < -25) out.push("Tu frescura está muy baja (" + n0(hoy.tsb) + "): mañana mejor descanso o algo muy suave.");
      else if (med > 0 && sem.tss > med * 1.3 && sem.tss > 150) out.push("Esta semana vas bastante por encima de tu carga habitual: vigila las sensaciones y el sueño.");
    }
    return out.map(t => `<p>${t}</p>`).join("") + `<p class="an-nota">Análisis automático y orientativo, calculado con tus datos. No sustituye a un entrenador ni a un profesional sanitario.</p>`;
  }

  /* ---------- Gráficos (SVG, con información al pasar el dedo o el ratón) ---------- */
  function caja(el) { el.classList.add("gr"); el.innerHTML = ""; const tip = document.createElement("div"); tip.className = "gr-tip"; tip.hidden = true; el.appendChild(tip); return tip; }
  function mostrar(el, tip, html, x, y) { tip.innerHTML = html; tip.hidden = false; const W = el.clientWidth, w = tip.offsetWidth; tip.style.left = Math.min(W - w - 4, Math.max(4, x - w / 2)) + "px"; tip.style.top = Math.max(0, y - tip.offsetHeight - 12) + "px"; }
  const fechaCorta = f => dia(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  function ejes(maxY, H, PAD, W, fmt) {
    const paso = [.25, .5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => maxY / s <= 4) || Math.ceil(maxY / 4);
    let g = ""; for (let k = 0, v = 0; v <= maxY + 1e-9; k++, v = k * paso) { const y = H - PAD.b - v / maxY * (H - PAD.t - PAD.b); g += `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${y}" y2="${y}" class="gr-g"/><text x="${PAD.l - 8}" y="${y + 4}" class="gr-y">${fmt ? fmt(v) : v}</text>`; }
    return g;
  }
  /* Líneas (misma escala para todas las series) */
  function lineas(el, series, opt = {}) {
    const tip = caja(el), W = el.clientWidth || 600, H = opt.h || 240, PAD = { l: 40, r: 12, t: 14, b: 26 };
    const xs = series[0].datos.map(d => d.f), n = xs.length; if (n < 2) { el.innerHTML = `<p class="gr-vacio">Aún no hay datos suficientes.</p>`; return; }
    const vals = series.flatMap(s => s.datos.map(d => d.y)).filter(v => v != null);
    let mn = opt.cero === false ? Math.min(...vals) : Math.min(0, ...vals), mx = Math.max(...vals);
    if (opt.cero === false) { const r = (mx - mn) || 1; mn -= r * .15; mx += r * .15; } else mx = mx * 1.1 || 1;
    const X = i => PAD.l + i * (W - PAD.l - PAD.r) / (n - 1), Y = v => H - PAD.b - (v - mn) / (mx - mn) * (H - PAD.t - PAD.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opt.titulo || "")}">`;
    if (opt.cero === false) { [mn, (mn + mx) / 2, mx].forEach(v => { const y = Y(v); svg += `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${y}" y2="${y}" class="gr-g"/><text x="${PAD.l - 8}" y="${y + 4}" class="gr-y">${opt.fmt ? opt.fmt(v) : n0(v)}</text>`; }); }
    else svg += ejes(mx, H, PAD, W, opt.fmt ? v => opt.fmt(v) : null);
    if (mn < 0) svg += `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${Y(0)}" y2="${Y(0)}" class="gr-cero"/>`;
    const paso = Math.ceil(n / 6); xs.forEach((f, i) => { if (i % paso === 0) svg += `<text x="${X(i)}" y="${H - 6}" class="gr-x">${fechaCorta(f)}</text>`; });
    series.forEach(s => { const pts = s.datos.map((d, i) => d.y == null ? null : `${X(i).toFixed(1)},${Y(d.y).toFixed(1)}`).filter(Boolean).join(" ");
      if (s.area) svg += `<polygon points="${X(0)},${Y(Math.max(mn, 0))} ${pts} ${X(n - 1)},${Y(Math.max(mn, 0))}" fill="${s.color}" opacity=".12"/>`;
      svg += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; });
    svg += `<line class="gr-cruz" x1="0" x2="0" y1="${PAD.t}" y2="${H - PAD.b}" visibility="hidden"/>` + series.map((s, k) => `<circle class="gr-pt" data-k="${k}" r="4.5" fill="${s.color}" stroke="#121214" stroke-width="2" visibility="hidden"/>`).join("") + `<rect class="gr-hit" x="${PAD.l}" y="0" width="${W - PAD.l - PAD.r}" height="${H}" fill="transparent"/></svg>`;
    el.insertAdjacentHTML("beforeend", svg);
    const sv = el.querySelector("svg"), cruz = sv.querySelector(".gr-cruz"), pts = [...sv.querySelectorAll(".gr-pt")];
    const mover = ev => { const r = sv.getBoundingClientRect(), cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left, i = Math.max(0, Math.min(n - 1, Math.round((cx - PAD.l) / (W - PAD.l - PAD.r) * (n - 1))));
      cruz.setAttribute("x1", X(i)); cruz.setAttribute("x2", X(i)); cruz.setAttribute("visibility", "visible");
      let html = `<b>${dia(xs[i]).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" })}</b>`, ys = [];
      series.forEach((s, k) => { const v = s.datos[i].y; if (v == null) { pts[k].setAttribute("visibility", "hidden"); return; } pts[k].setAttribute("cx", X(i)); pts[k].setAttribute("cy", Y(v)); pts[k].setAttribute("visibility", "visible"); ys.push(Y(v)); html += `<span><i style="background:${s.color}"></i>${esc(s.nombre)} <b>${opt.fmt ? opt.fmt(v) : n0(v)}</b></span>`; });
      mostrar(el, tip, html, X(i), Math.min(...ys, H)); };
    const fuera = () => { cruz.setAttribute("visibility", "hidden"); pts.forEach(p => p.setAttribute("visibility", "hidden")); tip.hidden = true; };
    sv.addEventListener("pointermove", mover); sv.addEventListener("pointerleave", fuera); sv.addEventListener("touchmove", mover, { passive: true });
  }
  /* Barras por semana (apiladas por deporte o de una sola serie) */
  function barras(el, W_, claves, opt = {}) {
    const tip = caja(el), W = el.clientWidth || 600, H = opt.h || 220, PAD = { l: 40, r: 8, t: 14, b: 26 }, n = W_.length;
    const tot = w => claves.reduce((t, k) => t + (opt.val ? opt.val(w, k) : w[k]), 0);
    const mx = Math.max(...W_.map(tot), opt.min || 0) * 1.12 || 1;
    const bw = Math.max(6, (W - PAD.l - PAD.r) / n - 6), X = i => PAD.l + i * (W - PAD.l - PAD.r) / n + 3, Y = v => H - PAD.b - v / mx * (H - PAD.t - PAD.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opt.titulo || "")}">` + ejes(mx, H, PAD, W, opt.fmtEje);
    const paso = Math.ceil(n / 7);
    W_.forEach((w, i) => { let base = 0; const segs = claves.map(k => ({ k, v: opt.val ? opt.val(w, k) : w[k] })).filter(s => s.v > 0);
      segs.forEach((s, j) => { const y0 = Y(base), y1 = Y(base + s.v), alto = Math.max(0, y0 - y1 - (j < segs.length - 1 ? 2 : 0)), r = j === segs.length - 1 ? Math.min(4, alto / 2, bw / 2) : 0;
        const x = X(i), y = y1;
        svg += r ? `<path d="M${x},${y + alto} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${y + alto} Z" fill="${opt.color ? opt.color(s.k) : COL[s.k]}"/>` : `<rect x="${x}" y="${y}" width="${bw}" height="${alto}" fill="${opt.color ? opt.color(s.k) : COL[s.k]}"/>`;
        base += s.v; });
      if ((i % paso === 0 && n - 1 - i >= paso * .8) || i === n - 1) svg += `<text x="${X(i) + bw / 2}" y="${H - 6}" class="gr-x">${opt.eje ? opt.eje(w) : fechaCorta(w.l)}</text>`;
      svg += `<rect class="gr-bhit" data-i="${i}" x="${X(i) - 3}" y="${PAD.t}" width="${bw + 6}" height="${H - PAD.t - PAD.b}" fill="transparent"/>`; });
    el.insertAdjacentHTML("beforeend", svg + "</svg>");
    const sv = el.querySelector("svg");
    sv.addEventListener("pointermove", ev => { const h = ev.target.closest(".gr-bhit"); if (!h) { tip.hidden = true; return; } const i = +h.dataset.i, w = W_[i];
      let html = `<b>${opt.titulo_tip ? opt.titulo_tip(w) : "Semana del " + fechaCorta(w.l)}</b>`; claves.forEach(k => { const v = opt.val ? opt.val(w, k) : w[k]; if (v > 0 || claves.length === 1) html += `<span>${claves.length > 1 ? `<i style="background:${COL[k]}"></i>${DEP[k]} ` : ""}<b>${opt.fmt ? opt.fmt(v) : n0(v)}</b></span>`; });
      if (claves.length > 1) html += `<span>Total <b>${opt.fmt ? opt.fmt(tot(w)) : n0(tot(w))}</b></span>`;
      mostrar(el, tip, html, X(i) + bw / 2, Y(tot(w))); });
    sv.addEventListener("pointerleave", () => { tip.hidden = true; });
  }

  window.Analisis = { tipoNombre, cargar, pmc, semanas, ef, zona, texto, lineas, barras, DEP, COL, ORDEN, hm, n0, n1, mmss, iso, masDias, lunes, deporte, esc };
})();
