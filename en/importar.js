/* ENDURACE LAB · lector universal de entrenamientos (todo en el navegador, nada se sube).
   Acepta: CSV de TrainingPeaks, Garmin Connect, Strava (activities.csv) e Intervals.icu;
   ZIP de exportación de Strava o de Garmin; archivos sueltos .FIT, .FIT.GZ, .GPX y .TCX.
   Lo convierte todo al formato del resumen de TrainingPeaks para que el laboratorio lo analice igual.
   Si una plataforma no trae TSS, se estima a partir del pulso (hrTSS). */
(() => {
  const hn = s => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const EPOCH_FIT = 631065600; /* 31/12/1989 en segundos Unix */

  /* ---------- utilidades ---------- */
  function parseCSV(t) {
    t = t.replace(/^﻿/, "");
    const l0 = t.split("\n")[0], d = (l0.match(/;/g) || []).length > (l0.match(/,/g) || []).length ? ";" : (l0.match(/\t/g) || []).length > (l0.match(/,/g) || []).length ? "\t" : ",";
    const rows = []; let r = [], c = "", q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch == '"') { if (t[i + 1] == '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch == '"') q = true; else if (ch == d) { r.push(c); c = ""; }
      else if (ch == "\n") { r.push(c); rows.push(r); r = []; c = ""; } else if (ch != "\r") c += ch;
    }
    if (c || r.length) { r.push(c); rows.push(r); }
    return rows.filter(x => x.length > 1 || (x[0] || "").trim());
  }
  /* Números con coma o punto decimal y separadores de miles */
  function num(v) {
    let s = String(v ?? "").trim().replace(/\s/g, "");
    if (!s || /^-+$/.test(s)) return 0;
    if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (s.includes(",")) s = s.replace(",", ".");
    const n = parseFloat(s.replace(/[^\d.\-]/g, ""));
    return isFinite(n) ? n : 0;
  }
  const entero = v => parseInt(String(v ?? "").replace(/[^\d]/g, ""), 10) || 0;
  /* Duraciones: 1:02:03, 45:12, 45:12.3, o segundos */
  function dur(v) {
    const s = String(v ?? "").trim();
    if (!s || /^-+$/.test(s)) return 0;
    if (s.includes(":")) return s.split(":").map(x => parseFloat(x.replace(",", ".")) || 0).reduce((a, x) => a * 60 + x, 0);
    return num(s);
  }
  const MES = { jan: 0, ene: 0, feb: 1, mar: 2, apr: 3, abr: 3, may: 4, jun: 5, jul: 6, aug: 7, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dec: 11, dic: 11 };
  function fecha(v) {
    const s = String(v ?? "").trim(); let m;
    if (!s) return null;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return new Date(+m[3], +m[2] - 1, +m[1]);
    if ((m = s.match(/([a-zA-Zé]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/)) && MES[hn(m[1]).slice(0, 3)] != null) return new Date(+m[3], MES[hn(m[1]).slice(0, 3)], +m[2]);
    if ((m = s.match(/(\d{1,2})\s+(?:de\s+)?([a-zA-Zé]{3,})\.?\s+(?:de\s+)?(\d{4})/)) && MES[hn(m[2]).slice(0, 3)] != null) return new Date(+m[3], MES[hn(m[2]).slice(0, 3)], +m[1]);
    const d = new Date(s); return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

  /* ---------- CSV de plataformas ---------- */
  function desdeCSV(texto) {
    const rows = parseCSV(texto); if (rows.length < 2) throw "The file is empty or isn't a valid CSV.";
    const H = rows[0].map(hn), has = (...k) => k.some(x => H.includes(x));
    const col = (...k) => { for (const x of k) { const i = H.indexOf(x); if (i >= 0) return i; } return -1; };
    const ultima = x => H.lastIndexOf(x);
    const body = rows.slice(1);
    if (has("workoutday") && has("timetotalinhours")) return { tp: true, texto };

    let fuente, A = [];
    if (has("activitydate") && has("activitytype")) {                         /* Strava */
      fuente = "Strava";
      const iD = col("activitydate"), iT = col("activitytype"), iN = col("activityname"), iMov = col("movingtime"), iEl = ultima("elapsedtime"),
        iDi = ultima("distance"), dosDist = H.indexOf("distance") !== iDi, iHR = col("averageheartrate"), iMx = col("maxheartrate"), iW = col("averagewatts", "weightedaveragepower");
      for (const r of body) A.push({ d: fecha(r[iD]), t: r[iT], n: r[iN], s: dur(r[iMov] || r[iEl]), m: iDi < 0 ? 0 : (dosDist ? num(r[iDi]) : num(r[iDi]) * (num(r[iDi]) < 1000 ? 1000 : 1)), hr: num(r[iHR]), hm: num(r[iMx]), w: num(r[iW]) });
    } else if (has("startdatelocal") && has("movingtime", "elapsedtime")) {     /* Intervals.icu */
      fuente = "Intervals.icu";
      const iD = col("startdatelocal"), iT = col("type"), iN = col("name"), iS = col("movingtime", "elapsedtime"), iDi = col("distance", "icudistance"),
        iHR = col("averageheartrate", "avghr"), iMx = col("maxheartrate"), iW = col("icuaveragewatts", "averagewatts"), iL = col("icutrainingload", "trainingload", "tss"), iIF = col("icuintensity", "intensity");
      for (const r of body) { const f = num(r[iIF]); A.push({ d: fecha(r[iD]), t: r[iT], n: r[iN], s: dur(r[iS]), m: num(r[iDi]), hr: num(r[iHR]), hm: num(r[iMx]), w: num(r[iW]), tss: num(r[iL]), if: f > 3 ? f / 100 : f }); }
    } else if (has("activitytype", "tipodeactividad", "tipo") && has("date", "fecha") && has("time", "tiempo", "movingtime", "tiempoenmovimiento", "elapsedtime")) {  /* Garmin Connect */
      fuente = "Garmin Connect";
      const iD = col("date", "fecha"), iT = col("activitytype", "tipodeactividad", "tipo"), iN = col("title", "titulo"), iS = col("movingtime", "tiempoenmovimiento", "time", "tiempo", "elapsedtime"),
        iDi = col("distance", "distancia"), iHR = col("avghr", "frecuenciacardiacamedia", "fcmedia", "averageheartrate"), iMx = col("maxhr", "fcmaxima", "frecuenciacardiacamaxima"),
        iW = col("avgpower", "potenciamedia", "normalizedpowernp", "potencianormalizadanp"), iL = col("trainingstressscore", "tss");
      for (const r of body) {
        const t = r[iT] || "", nadar = /swim|nata|pisc|aguas/i.test(t), dd = String(r[iDi] ?? "");
        A.push({ d: fecha(r[iD]), t, n: r[iN], s: dur(r[iS]), m: nadar ? entero(dd) : num(dd) * 1000, hr: num(r[iHR]), hm: num(r[iMx]), w: num(r[iW]), tss: num(r[iL]) });
      }
    } else {                                                                  /* Genérico: cualquier CSV con fecha y duración */
      fuente = "your file";
      const iD = col("date", "fecha", "startdate", "starttime", "day", "dia"), iS = col("duration", "duracion", "movingtime", "time", "tiempo", "elapsedtime", "durationseconds");
      if (iD < 0 || iS < 0) throw "I don't recognise this CSV. Upload the export from TrainingPeaks, Garmin Connect, Strava or Intervals.icu, or FIT, GPX or TCX files.";
      const iT = col("type", "sport", "tipo", "deporte", "activitytype"), iN = col("name", "title", "titulo", "nombre"), iDi = col("distance", "distancia", "distancem", "distancemeters"),
        iHR = col("averageheartrate", "avghr", "hr", "heartrate", "fcmedia"), iW = col("averagepower", "avgpower", "power", "potencia"), iL = col("tss", "trainingload", "load");
      const km = iDi >= 0 && /km/.test(H[iDi]);
      for (const r of body) A.push({ d: fecha(r[iD]), t: r[iT] || "", n: r[iN] || "", s: dur(r[iS]) * (/hour|hora/.test(H[iS]) ? 3600 : 1), m: num(r[iDi]) * (km ? 1000 : 1), hr: num(r[iHR]), w: num(r[iW]), tss: num(r[iL]) });
    }
    return { fuente, A };
  }

  /* ---------- Garmin: JSON de la exportación completa ---------- */
  function desdeGarminJSON(txt) {
    const j = JSON.parse(txt), lista = (Array.isArray(j) ? j : [j]).flatMap(x => x.summarizedActivitiesExport || (x.activityType ? [x] : []));
    return lista.map(a => ({ d: a.startTimeLocal ? new Date(a.startTimeLocal) : null, t: (a.activityType && (a.activityType.typeKey || a.activityType)) || a.sportType || "", n: a.name || "",
      s: (a.movingDuration || a.duration || 0) / 1000, m: (a.distance || 0) / 100, hr: a.avgHr || 0, hm: a.maxHr || 0, w: a.avgPower || 0, tss: a.trainingStressScore || 0, if: a.intensityFactor || 0 }))
      .map(a => (a.d && (a.d = new Date(a.d.getFullYear(), a.d.getMonth(), a.d.getDate())), a));
  }

  /* ---------- FIT (Garmin, Coros, Polar, Suunto, Wahoo…) ---------- */
  const FIT_SPORT = { 1: "Run", 2: "Bike", 5: "Swim", 10: "Training", 11: "Walk", 12: "Ski", 15: "Rowing", 17: "Hike", 4: "Fitness", 3: "Transition" };
  function desdeFIT(buf) {
    const dv = new DataView(buf), hs = dv.getUint8(0);
    if (buf.byteLength < 14 || String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11)) !== ".FIT") throw "fit";
    const fin = Math.min(buf.byteLength, hs + dv.getUint32(4, true)), defs = {}, ses = [], hrs = [];
    let tipoArchivo = null;
    let p = hs, lastTs = 0;
    const leer = (pos, size, le) => size === 1 ? dv.getUint8(pos) : size === 2 ? dv.getUint16(pos, le) : size === 4 ? dv.getUint32(pos, le) : null;
    while (p < fin) {
      const h = dv.getUint8(p++);
      if (h & 0x80) {                                     /* cabecera de tiempo comprimido */
        const d = defs[(h >> 5) & 3]; if (!d) break;
        const off = h & 0x1f; let ts = (lastTs & ~0x1f) + off; if (off < (lastTs & 0x1f)) ts += 0x20; lastTs = ts;
        const v = {}; let q = p; for (const f of d.f) { v[f.n] = leer(q, f.s, d.le); q += f.s; } p = q + d.dev;
        if (d.g === 20 && v[3] != null && v[3] !== 0xff) hrs.push([ts, v[3]]);
        continue;
      }
      const local = h & 0x0f;
      if (h & 0x40) {                                     /* mensaje de definición */
        const le = dv.getUint8(p + 1) === 0, g = le ? dv.getUint16(p + 2, true) : dv.getUint16(p + 2, false), nf = dv.getUint8(p + 4); p += 5;
        const f = []; for (let i = 0; i < nf; i++) { f.push({ n: dv.getUint8(p), s: dv.getUint8(p + 1) }); p += 3; }
        let dev = 0; if (h & 0x20) { const nd = dv.getUint8(p++); for (let i = 0; i < nd; i++) { dev += dv.getUint8(p + 1); p += 3; } }
        defs[local] = { g, f, le, dev };
      } else {
        const d = defs[local]; if (!d) break;
        const v = {}; for (const f of d.f) { v[f.n] = leer(p, f.s, d.le); p += f.s; } p += d.dev;
        if (v[253] != null && v[253] !== 0xffffffff) lastTs = v[253];
        if (d.g === 20 && v[3] != null && v[3] !== 0xff) hrs.push([lastTs, v[3]]);
        if (d.g === 18) ses.push(v);
        if (d.g === 0 && tipoArchivo == null) tipoArchivo = v[0];
      }
    }
    /* Un .FIT de entreno planificado (tipo 5) o de curso (6) no trae lo que hiciste */
    if (!ses.length && (tipoArchivo === 5 || tipoArchivo === 6)) throw "This file is a planned workout (what you were meant to do), not the activity you did: it has no time, distance or heart rate. Download the activity: in Garmin Connect, ⚙ → “Export original”; in TrainingPeaks, the device file of the completed workout.";
    const ok = (x, inv) => x == null || x === inv ? 0 : x;
    return ses.map(v => {
      const t0 = ok(v[2], 0xffffffff), dur = ok(v[8], 0xffffffff) / 1000 || ok(v[7], 0xffffffff) / 1000;
      const d = t0 ? new Date((t0 + EPOCH_FIT) * 1000) : null;
      const muestras = hrs.filter(([ts]) => ts >= t0 && ts <= t0 + (ok(v[7], 0xffffffff) / 1000 || dur) + 1);
      return { d: d && new Date(d.getFullYear(), d.getMonth(), d.getDate()), t: FIT_SPORT[ok(v[5], 0xff)] || "Other", n: "", s: dur, m: ok(v[9], 0xffffffff) / 100,
        hr: ok(v[16], 0xff), hm: ok(v[17], 0xff), w: ok(v[20], 0xffff), tss: ok(v[35], 0xffff) / 10, if: ok(v[36], 0xffff) / 1000, muestras };
    }).filter(a => a.s > 0);
  }

  /* ---------- TCX y GPX ---------- */
  const xml = t => { const x = new DOMParser().parseFromString(t, "application/xml"); if (x.querySelector("parsererror")) throw "xml"; return x; };
  const tags = (el, n) => [...el.getElementsByTagName("*")].filter(e => e.localName === n);
  function desdeTCX(t) {
    return tags(xml(t), "Activity").map(act => {
      let s = 0, m = 0, hrS = 0; const muestras = [];
      for (const lap of tags(act, "Lap")) {
        const ls = num((tags(lap, "TotalTimeSeconds")[0] || {}).textContent); s += ls; m += num((tags(lap, "DistanceMeters").find(e => e.parentNode === lap) || {}).textContent);
        const a = tags(lap, "AverageHeartRateBpm")[0]; if (a) hrS += num(tags(a, "Value")[0].textContent) * ls;
      }
      for (const tp of tags(act, "Trackpoint")) { const hr = tags(tp, "HeartRateBpm")[0], tm = tags(tp, "Time")[0]; if (hr && tm) muestras.push([Date.parse(tm.textContent) / 1000, num(tags(hr, "Value")[0].textContent)]); }
      const id = (tags(act, "Id")[0] || {}).textContent, d = id ? new Date(id) : null;
      return { d: d && new Date(d.getFullYear(), d.getMonth(), d.getDate()), t: act.getAttribute("Sport") || "Other", n: "", s, m, hr: s ? hrS / s : (muestras.length ? muestras.reduce((a, x) => a + x[1], 0) / muestras.length : 0), w: 0, muestras };
    }).filter(a => a.s > 0);
  }
  function desdeGPX(t) {
    const x = xml(t), R = Math.PI / 180;
    return tags(x, "trk").map(trk => {
      const pts = tags(trk, "trkpt").map(p => ({ la: +p.getAttribute("lat"), lo: +p.getAttribute("lon"), t: Date.parse((tags(p, "time")[0] || {}).textContent), hr: num((tags(p, "hr")[0] || {}).textContent), w: num((tags(p, "power")[0] || {}).textContent) })).filter(p => !isNaN(p.t));
      if (pts.length < 2) return null;
      let m = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], h = Math.sin((b.la - a.la) * R / 2) ** 2 + Math.cos(a.la * R) * Math.cos(b.la * R) * Math.sin((b.lo - a.lo) * R / 2) ** 2; m += 12742000 * Math.asin(Math.sqrt(h)); }
      const conHR = pts.filter(p => p.hr > 0), conW = pts.filter(p => p.w > 0), d = new Date(pts[0].t);
      return { d: new Date(d.getFullYear(), d.getMonth(), d.getDate()), t: (tags(trk, "type")[0] || {}).textContent || (tags(trk, "name")[0] || {}).textContent || "Other", n: (tags(trk, "name")[0] || {}).textContent || "",
        s: (pts[pts.length - 1].t - pts[0].t) / 1000, m, hr: conHR.length ? conHR.reduce((a, p) => a + p.hr, 0) / conHR.length : 0, w: conW.length ? conW.reduce((a, p) => a + p.w, 0) / conW.length : 0,
        muestras: conHR.map(p => [p.t / 1000, p.hr]) };
    }).filter(Boolean);
  }

  /* ---------- ZIP y GZIP (nativo del navegador) ---------- */
  async function inflar(u8, formato) {
    if (!("DecompressionStream" in window)) throw "Your browser can't open compressed files. Unzip it and upload the file inside.";
    return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream(formato))).arrayBuffer());
  }
  async function leerZIP(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw "The ZIP is damaged or too big. Unzip it and upload the file inside.";
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const met = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const nombre = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      out.push({ nombre, abrir: async () => { const ini = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), datos = u8.subarray(ini, ini + cs); return met === 0 ? datos.slice() : await inflar(datos, "deflate-raw"); } });
      p += 46 + nl + xl + cl;
    }
    return out;
  }

  /* ---------- un archivo cualquiera → actividades ---------- */
  const td = u8 => new TextDecoder().decode(u8);
  async function archivo(nombre, u8, prof = 0) {
    const n = nombre.toLowerCase();
    if (n.endsWith(".gz")) return archivo(nombre.slice(0, -3), await inflar(u8, "gzip"), prof);
    if (n.endsWith(".zip")) {
      if (prof > 1) return { fuente: null, A: [] };
      const ent = await leerZIP(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
      const strava = ent.find(x => /(^|\/)activities\.csv$/i.test(x.nombre));
      if (strava) return desdeCSV(td(await strava.abrir()));
      const garmin = ent.filter(x => /summarizedActivities\.json$/i.test(x.nombre));
      if (garmin.length) { let A = []; for (const g of garmin) A = A.concat(desdeGarminJSON(td(await g.abrir()))); return { fuente: "Garmin (full export)", A }; }
      const sueltos = ent.filter(x => /\.(fit|tcx|gpx)(\.gz)?$/i.test(x.nombre)).slice(0, 3000);
      if (!sueltos.length) throw "I can't find workouts inside the ZIP. Upload the Strava or Garmin export, or a ZIP with FIT, GPX or TCX files.";
      let A = []; for (const x of sueltos) { try { A = A.concat((await archivo(x.nombre, await x.abrir(), prof + 1)).A); } catch (e) {} }
      return { fuente: "FIT/GPX/TCX files", A };
    }
    if (n.endsWith(".fit")) return { fuente: "FIT files", A: desdeFIT(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)) };
    if (n.endsWith(".tcx")) return { fuente: "TCX files", A: desdeTCX(td(u8)) };
    if (n.endsWith(".gpx")) return { fuente: "GPX files", A: desdeGPX(td(u8)) };
    if (n.endsWith(".json")) return { fuente: "Garmin (full export)", A: desdeGarminJSON(td(u8)) };
    return desdeCSV(td(u8));
  }

  /* ---------- pulso del deportista y TSS estimado ---------- */
  function perfil() {
    try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)), v = k && JSON.parse(localStorage.getItem(k)); return (v && v.user && v.user.user_metadata && v.user.user_metadata.perfil) || {}; } catch (e) { return {}; }
  }
  function pulsos(A) {
    const P = perfil(), maxs = A.map(a => a.hm || 0).filter(x => x > 120).sort((a, b) => a - b);
    const avgs = A.map(a => a.hr).filter(x => x > 80).sort((a, b) => a - b), pct = (L, q) => L[Math.min(L.length - 1, Math.floor(L.length * q))];
    const max = +P.fcmax || (maxs.length ? Math.min(215, pct(maxs, .98)) : avgs.length ? Math.min(205, pct(avgs, .98) + 14) : 190);
    const rep = +P.fcrep || 55;
    return { max, rep, umbral: rep + .86 * (max - rep), deCuenta: !!(+P.fcmax && +P.fcrep) };
  }

  async function leer(files) {
    files = [...files]; if (!files.length) throw "Choose a file.";
    if (files.length === 1 && /\.csv$/i.test(files[0].name)) {
      const r = desdeCSV(await files[0].text());
      if (r.tp) return { csv: r.texto, nombre: files[0].name, nota: "" };
      return montar(r.A, r.fuente, files[0].name);
    }
    let A = [], fuentes = new Set();
    for (const f of files) {
      const r = await archivo(f.name, new Uint8Array(await f.arrayBuffer()));
      if (r.tp) { if (files.length === 1) return { csv: r.texto, nombre: f.name, nota: "" }; throw "Upload the TrainingPeaks CSV on its own, without mixing it with other files."; }
      A = A.concat(r.A); if (r.fuente) fuentes.add(r.fuente);
    }
    return montar(A, [...fuentes].join(" and ") || "your files", files.length > 1 ? files.length + " files" : files[0].name);
  }

  function montar(A, fuente, nombre, extra) {
    A = A.filter(a => a.d && !isNaN(a.d) && a.s > 0);
    /* Quitar duplicados (mismo día, deporte y duración casi igual): pasa al subir FIT y CSV del mismo periodo */
    const vistos = new Set(); A = A.filter(a => { const k = iso(a.d) + "|" + hn(a.t).slice(0, 4) + "|" + Math.round(a.s / 60); if (vistos.has(k)) return false; vistos.add(k); return true; });
    if (!A.length) throw "I can't find workouts with valid data in this file.";
    const fc = pulsos(A), Z = [.5, .6, .7, .8, .9].map(z => fc.rep + z * (fc.max - fc.rep));
    const NZ = Math.min(10, Math.max(5, ...A.map(a => (a.zt && a.zt.length) || 0)));
    let est = 0, zonas = 0;
    const filas = A.sort((a, b) => a.d - b.d).map(a => {
      const h = a.s / 3600; let IF = a.if || 0, tss = a.tss || 0;
      if (!tss && a.hr > 60) { IF = Math.max(.4, Math.min(1.15, (a.hr - fc.rep) / (fc.umbral - fc.rep))); tss = h * IF * IF * 100; est++; }
      else if (!IF && a.hr > 60) IF = Math.max(.4, Math.min(1.15, (a.hr - fc.rep) / (fc.umbral - fc.rep)));
      let zm = Array(NZ).fill("");
      if (a.zt && a.zt.some(x => x > 0)) { zm = a.zt.slice(0, NZ).map(x => (x / 60).toFixed(1)); while (zm.length < NZ) zm.push("0"); zonas++; }
      else if (a.muestras && a.muestras.length > 30) {
        const m = [0, 0, 0, 0, 0];
        for (let i = 1; i < a.muestras.length; i++) { const dt = a.muestras[i][0] - a.muestras[i - 1][0]; if (dt <= 0 || dt > 30) continue; const hr = a.muestras[i][1]; let z = Z.findIndex((x, j) => hr < (Z[j + 1] || 999)); if (hr < Z[0]) z = 0; m[Math.max(0, z)] += dt / 60; }
        zm = m.map(x => x.toFixed(1)); while (zm.length < NZ) zm.push("0"); zonas++;
      }
      const q = s => '"' + String(s ?? "").replace(/"/g, '""') + '"';
      return [q(a.n), q(a.t), iso(a.d), h.toFixed(4), Math.round(a.m || 0), a.hr ? Math.round(a.hr) : "", a.w ? Math.round(a.w) : "", IF ? IF.toFixed(2) : "", tss ? tss.toFixed(1) : "", ...zm].join(",");
    });
    const csv = "Title,WorkoutType,WorkoutDay,TimeTotalInHours,DistanceInMeters,HeartRateAverage,PowerAverage,IF,TSS," + Array.from({ length: NZ }, (_, i) => `HRZone${i + 1}Minutes`).join(",") + "\n" + filas.join("\n") + "\n";
    const notas = [`Read from <b>${fuente}</b>: ${A.length} activities.`];
    if (est) notas.push(`The load (TSS) of ${est === A.length ? "all of them" : est} was estimated from your heart rate (${fc.deCuenta ? "values from your account" : `max ${Math.round(fc.max)} and resting ${fc.rep} estimated`}: <a href="mi-cuenta#datos">add yours</a> to fine-tune it).`);
    if (!zonas) notas.push("This format doesn't include second-by-second heart rate, so the intensity split may not show: upload FIT files to see it.");
    if (extra) notas.push(extra);
    return { csv, nombre, nota: notas.join(" ") };
  }

  /* ---------- Intervals.icu: conexión directa desde el navegador con la clave del usuario ---------- */
  const IV = "https://intervals.icu/api/v1", LSK = "endurace-intervals";
  const ivClave = () => { try { return localStorage.getItem(LSK) || ""; } catch (e) { return ""; } };
  const ivAuth = k => ({ Authorization: "Basic " + btoa("API_KEY:" + k) });
  async function ivPedir(ruta, k) {
    let r;
    try { r = await fetch(IV + ruta, { headers: ivAuth(k) }); } catch (e) { throw "I couldn't connect to Intervals.icu. Check your connection and try again."; }
    if (r.status === 401 || r.status === 403) throw "Intervals.icu doesn't accept that key. Copy it again from Settings → Developer Settings.";
    if (!r.ok) throw `Intervals.icu responded with an error (${r.status}). Try again in a moment.`;
    return r.json();
  }
  async function ivProbar(k) {
    k = String(k || "").trim(); if (k.length < 10) throw "That key is too short. Copy the whole key from Intervals.icu.";
    const hoy = new Date(), ini = new Date(hoy); ini.setDate(ini.getDate() - 7);
    await ivPedir(`/athlete/0/activities?oldest=${iso(ini)}&newest=${iso(hoy)}`, k);
    let nombre = ""; try { const a = await ivPedir("/athlete/0", k); nombre = a.name || a.firstname || ""; } catch (e) {}
    try { localStorage.setItem(LSK, k); } catch (e) {}
    return { nombre };
  }
  function ivBorrar() { try { localStorage.removeItem(LSK); } catch (e) {} }
  async function ivCargar(meses = 6) {
    const k = ivClave(); if (!k) throw "First connect your Intervals.icu account.";
    const hoy = new Date(), ini = new Date(hoy); ini.setMonth(ini.getMonth() - meses);
    const L = await ivPedir(`/athlete/0/activities?oldest=${iso(ini)}&newest=${iso(hoy)}`, k);
    let deStrava = 0;
    const A = (Array.isArray(L) ? L : []).filter(a => { const vacia = !(a.moving_time || a.elapsed_time); if (vacia && /strava/i.test(a.source || "")) deStrava++; return !vacia; }).map(a => {
      const f = a.icu_intensity || 0;
      return { d: fecha(a.start_date_local), t: a.type || "", n: a.name || "", s: a.moving_time || a.elapsed_time, m: a.distance || a.icu_distance || 0,
        hr: a.average_heartrate || 0, hm: a.max_heartrate || 0, w: a.icu_average_watts || a.average_watts || 0, tss: a.icu_training_load || 0, if: f > 3 ? f / 100 : f,
        zt: Array.isArray(a.icu_hr_zone_times) ? a.icu_hr_zone_times : null };
    });
    const extra = deStrava ? `${deStrava} activities come from Strava and Strava doesn't allow sharing them through its API: connect your watch (Garmin, Coros, Polar, Suunto…) directly to Intervals.icu to see them all.` : "";
    return montar(A, "Intervals.icu", `Intervals.icu · ${meses} months`, extra);
  }

  window.Importar = { leer, intervals: { clave: ivClave, probar: ivProbar, borrar: ivBorrar, cargar: ivCargar } };
})();
