/* ENDURACE LAB · «¿Te mienten tus datos?»: compara lo que tienes puesto (pulso máximo, 10K, ritmo umbral y FTP) con lo que
   dicen tus entrenos, y te lo corrige con un botón. Fórmulas fijas y en tu navegador. Necesita cuenta.js y analisis.js.
   Revision.revisa(D) → avisos, de más a menos importante (D es lo que devuelve Analisis.cargar)
   Revision.pinta(caja, D, { max, min, bien, alCambiar }) los dibuja · Revision.cuadra(perfil) mira solo el 10K y el umbral */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dia = f => new Date(f + "T12:00:00"), HOY = iso(new Date()), hace = f => Math.round((dia(HOY) - dia(f)) / 864e5);
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const ps = t => { const p = String(t || "").trim().split(":").map(Number); return p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
  const n1 = v => (+v).toLocaleString("es-ES", { maximumFractionDigits: 1 });
  const hm = h => { const m = Math.round(h * 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
  const med = v => { v = v.slice().sort((a, b) => a - b); const i = v.length >> 1; return v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2; };
  const cuando = f => { const n = hace(f); return n <= 0 ? "hoy" : n === 1 ? "ayer" : `el ${dia(f).toLocaleDateString("es-ES", n < 7 ? { weekday: "long" } : { day: "numeric", month: "long" })}`; };
  const Cuando = f => { const s = cuando(f); return s[0].toUpperCase() + s.slice(1); };
  const mide = (que, que2) => { if (window.Medir) Medir("revision", { que, hace: que2 }); };

  /* Lo que se guarda en este aparato: el 10K del editor y del plan, y el FTP del rodillo y del entreno en grupo */
  const L10 = "endurace-editor-ref-Run", LFTP = ["endurace-rodillo-ftp", "endurace-grupo-ftp"];
  const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const pon = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const diez = s => { let t = ps(s); if (t && t < 100) t *= 60; return t >= 1500 && t <= 6000 ? t : 0; };

  /* Ritmo umbral que sale de un 10K (VDOT, igual que en el editor), y al revés */
  const O2 = v => -4.6 + .182258 * v + .000104 * v * v;
  const PCT = t => .8 + .1894393 * Math.exp(-.012778 * t) + .2989558 * Math.exp(-.1932605 * t);
  const umbralDe = t => { const m = t / 60, o = .88 * O2(1e4 / m) / PCT(m); return 60000 / ((-.182258 + Math.sqrt(.182258 ** 2 + 4 * .000104 * (4.6 + o))) / (2 * .000104)); };
  const diezDe = u => { let a = 1500, b = 6000; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; umbralDe(m) < u ? a = m : b = m; } return a; };

  /* ---------- Lo que hay dentro de un entreno del reloj ---------- */
  function resume(x, s) {
    const t = x.t || [], n = t.length, fc = x.fc || [], cad = x.cad || [], pot = x.pot || [], alt = (x.alt || []).filter(v => v != null);
    const r = { n, fc: 0, pasos: 0, pausa: 0, baja: 0, w20: 0 };
    if (n < 10) return { n: 0 };
    /* Pulso más alto aguantado 15 s. No cuentan los 5 primeros minutos, lo que salta de golpe (el sensor) ni lo que va pegado a la cadencia */
    const malo = []; let salto = null, junto = 0, juntos = 0;
    for (let i = 0; i < n; i++) {
      const v = fc[i] || 0, a = i ? fc[i - 1] || 0 : 0;
      if (salto != null && v && v <= salto + 15) salto = null;
      if (salto == null && a && v - a > 25 && t[i] - t[i - 1] <= 12) salto = a;
      const pegado = s.t === "run" && v && cad[i] > 100 && Math.abs(v - cad[i]) <= 5;
      if (v && cad[i] > 100 && t[i] >= 180) { junto++; if (pegado) juntos++; }
      malo[i] = !v || v > 220 || t[i] < 300 || salto != null || (pegado && Math.abs(v - cad[i]) <= 3);
    }
    for (let i = 0; i < n; i++) { if (malo[i]) continue;
      for (let m = fc[i], j = i + 1; j < n && !malo[j]; j++) { m = Math.min(m, fc[j]); if (t[j] - t[i] >= 15) { r.fc = Math.max(r.fc, m); break; } } }
    r.pasos = junto >= 30 ? +(juntos / junto).toFixed(2) : 0;
    /* Con el reloj parado entre series, el ritmo medio no es de una carrera seguida; y cuesta abajo se corre más */
    r.pausa = Math.max(0, Math.round(t[n - 1] - s.h * 3600));
    r.baja = alt.length > 5 && s.km > 1 ? +((alt[0] - alt[alt.length - 1]) / s.km).toFixed(1) : 0;
    /* Mejores 20 minutos de potencia sin paradas, restando lo que se escapa al tener solo unos cientos de puntos */
    const toca = Math.max(40, .93 * 1200 / (med(t.slice(1).map((v, i) => v - t[i])) || 1));
    if (pot.length === n) for (let i = 0, j = 0, S = 0, C = 0; i < n; i++) {
      while (j < n && t[j] - t[i] < 1200) { const w = pot[j] || 0; S += w; C += w * w; j++; }
      if (j >= n && t[n - 1] - t[i] < 1190) break;
      const k = j - i, m = S / k;
      if (k >= toca) r.w20 = Math.max(r.w20, Math.round(m - 1.5 * Math.sqrt(Math.max(0, C / k - m * m) / k)));
      const w = pot[i] || 0; S -= w; C -= w * w;
    }
    return r;
  }
  /* Se piden solo los entrenos dudosos, y una vez por visita */
  const MEMO = "endurace-revision";
  async function detalles(L, u) {
    let C = {}; try { C = JSON.parse(sessionStorage.getItem(MEMO)) || {}; } catch (e) {}
    const faltan = [...new Map(L.filter(s => s.aid && !C[s.aid]).map(s => [String(s.aid), s])).values()].slice(0, 24);
    if (faltan.length) try {
      const sb = await Cuenta.sb(), pide = q => sb.from("garmin_detalles").select(q).eq("user_id", u).in("activity_id", faltan.map(s => String(s.aid)));
      let { data, error } = await pide("activity_id,t:series->t,fc:series->fc,cad:series->cad,pot:series->pot,alt:series->alt");
      if (error) { ({ data, error } = await pide("activity_id,series")); data = (data || []).map(x => ({ activity_id: x.activity_id, ...(x.series || {}) })); }
      if (error) throw error;
      const D = Object.fromEntries((data || []).map(x => [String(x.activity_id), x]));
      faltan.forEach(s => { C[s.aid] = D[s.aid] ? resume(D[s.aid], s) : { n: 0 }; });
      try { sessionStorage.setItem(MEMO, JSON.stringify(C)); } catch (e) {}
    } catch (e) { console.warn("revision", e); }
    return C;
  }

  /* ---------- Las comprobaciones ---------- */
  /* Tu 10K y tu ritmo umbral dicen cosas distintas (más de un 8 %) */
  function cuadra(p, t10) {
    const t = t10 || diez(p.m10k), u = ps(p.umbral); if (!t || !(u >= 120 && u <= 600)) return null;
    const v = umbralDe(t); if (Math.abs(u / v - 1) <= .08) return null;
    const otro = Math.ceil(diezDe(u) / 10) * 10, um = mmss(v), dz = mmss(otro), id = mmss(t) + "|" + mmss(u);
    return { k: "cuadra", nivel: 2, t: "Tu 10K y tu ritmo umbral no cuadran", id, um, diez: mmss(t),
      x: `Con un 10K en <b>${mmss(t)}</b>, tu umbral estaría en ${um} /km, y tienes puesto <b>${mmss(u)}</b>. Las dos cosas no pueden ser verdad a la vez.`,
      b: [{ t: `Cambiar umbral a ${um}`, c: { umbral: um } }, ...(otro > 1510 && otro < 5990 ? [{ t: `Cambiar 10K a ${dz}`, c: { m10k: dz } }] : [])], no: "Déjalo así" };
  }

  async function revisa(D) {
    const p = D.p || {}, S = D.S || [], no = p.rev || {}, A = [], max = +p.fcmax || 0, rep = +p.fcrep || 0, ftp = +p.ftp || 0, um = ps(p.umbral);
    const TC = diez(p.m10k), TA = diez(lee(L10)), t10 = TC && TA ? Math.min(TC, TA) : TC || TA;
    const run = S.filter(s => s.t === "run" && s.h > 0), bici = S.filter(s => s.t === "bike" && s.h > 0), ef = s => s.hr > 60 && s.km > 0 && s.h >= .3 ? s.km * 1000 / (s.h * 60) / s.hr : 0;

    /* 1 · Qué entrenos hay que mirar por dentro */
    const altos = [...run, ...bici].filter(s => s.hrMax > Math.max(max + 1, 139) && s.hrMax <= 220).sort((a, b) => b.hrMax - a.hrMax).slice(0, 8);
    const rapidos = run.filter(s => s.km >= 4.8 && s.km <= 43 && !s.cinta && hace(s.f) <= 120 && s.h * 3600 / s.km >= 170)
      .map(s => ({ s, eq: s.h * 3600 * Math.pow(10 / s.km, 1.06) })).filter(x => x.eq >= 1500 && x.eq <= 6000 && (!t10 || x.eq < t10 * .98)).sort((a, b) => a.eq - b.eq).slice(0, 6);
    const pasos = run.filter(s => hace(s.f) <= 14 && s.cad > 100 && ef(s) && Math.abs(s.hr - s.cad) <= 6).filter(s => {
      const otros = run.filter(x => x !== s && ef(x) && Math.abs(x.h - s.h) / s.h < .5 && !(x.cad > 100 && Math.abs(x.hr - x.cad) <= 6)).map(ef); return otros.length >= 3 && ef(s) < med(otros) * .88; }).sort((a, b) => b.f.localeCompare(a.f)).slice(0, 2);
    const vatios = bici.filter(s => s.pw > 0 && hace(s.f) <= 90 && !String(s.id || "").startsWith("rodillo-")), fuertes = vatios.filter(s => s.h >= .35).sort((a, b) => b.pw - a.pw).slice(0, 3);
    const R = await detalles([...altos, ...rapidos.map(x => x.s), ...pasos, ...fuertes], D.u && D.u.id), r = s => { const x = R[s.aid]; return x && x.n ? x : null; };

    /* 2 · El reloj midió pasos en vez de pulso */
    const pegado = s => { const x = r(s); return !!x && x.pasos > .5; }, mal = pasos.find(pegado);
    if (mal && no.pasos !== mal.id) A.push({ k: "pasos", nivel: 2, id: mal.id, t: "Tu reloj contó pasos en vez de pulso", no: "Entendido",
      x: `${Cuando(mal.f)}, tu pulso (${Math.round(mal.hr)}) y tus pasos por minuto (${Math.round(mal.cad)}) fueron pegados casi toda la carrera. Ese pulso no vale. Ponte el reloj más apretado y un dedo por encima del hueso de la muñeca, o usa una banda.` });

    /* 3 · Pulso máximo: el aguantado 15 s; si no hay detalle, tiene que repetirse otro día */
    const v = altos.filter(s => !pegado(s)).map(s => { const x = r(s); return { s, ok: !!x, v: !x ? s.hrMax : s.hrMax - x.fc <= 4 ? s.hrMax : x.fc }; }).filter(x => x.v > Math.max(max + 1, 139)).sort((a, b) => b.v - a.v);
    let alto = v.find(x => x.ok); const suelto = v.filter(x => !x.ok), dos = suelto.map(x => [x, suelto.find(y => y.s.f !== x.s.f && x.v >= y.v && x.v - y.v <= 4)]).find(x => x[1]);
    if (!alto && dos) alto = dos[1];
    if (alto && (!rep || alto.v - rep >= 40) && !(no.fcmax && alto.v <= no.fcmax + 1)) A.push({ k: "fcmax", nivel: max ? 3 : 1, id: alto.v, t: max ? "Tu pulso máximo es más alto" : "Falta tu pulso máximo",
      x: max ? `Tienes puesto <b>${max}</b> y ${cuando(alto.s.f)} llegaste a <b>${alto.v}</b>. Todas tus zonas de pulso salen de ese número.` : `Tu pulso más alto de estos meses es <b>${alto.v}</b>, ${cuando(alto.s.f)}. Tu máximo será ese o algo más, y de él salen tus zonas.`,
      b: [{ t: `Poner ${alto.v}`, c: { fcmax: alto.v } }], no: max ? "No, fue el sensor" : "Ahora no" });

    /* 4 · Dos 10K distintos: el de tu cuenta y el de este aparato, que es el que usan el editor y el plan */
    const doble = TC && TA && Math.abs(TC / TA - 1) > .02 ? { k: "doble", nivel: 3, id: mmss(TC) + "|" + mmss(TA), t: "Tienes dos 10K distintos", no: null,
      x: `En tu cuenta pone <b>${mmss(TC)}</b>, pero en este aparato tus entrenos y tu plan se calculan con <b>${mmss(TA)}</b>. ¿Cuál es el bueno?`,
      b: [{ t: `El de ${mmss(TC)}`, c: { m10k: mmss(TC) } }, { t: `El de ${mmss(TA)}`, c: { m10k: mmss(TA) } }] } : null;
    if (doble) A.push(doble);

    /* 5 · Corres más de lo que dice tu 10K. Un rodaje se queda corto: si aun así lo mejora, el 10K está viejo */
    const seguida = x => { const y = r(x.s); return y ? y.pausa <= Math.max(60, x.s.h * 108) && y.baja <= 5 : null; };
    const si = rapidos.filter(x => seguida(x) === true), sin = rapidos.filter(x => seguida(x) === null);
    let mejor = si.find((x, i) => !t10 || x.eq >= t10 * .85 || si.some((y, j) => j !== i && y.s.f !== x.s.f && Math.abs(y.eq / x.eq - 1) < .04));
    if (!mejor) mejor = sin.find((x, i) => sin.some((y, j) => j < i && y.s.f !== x.s.f));
    const carrera = x => `${n1(x.s.km)} km a ${mmss(x.s.h * 3600 / x.s.km)} /km`;
    if (mejor && !doble) { const n = Math.ceil(mejor.eq / 10) * 10, z = mmss(n);
      if (!(no.m10k && n >= no.m10k * .98) && (!t10 || n < t10)) A.push({ k: "m10k", nivel: t10 ? 3 : 1, id: n, t: t10 ? "Ya corres más que tu 10K" : "Falta tu 10K",
        x: t10 ? `Tienes puesto <b>${mmss(t10)}</b> y ${cuando(mejor.s.f)} hiciste ${carrera(mejor)}: eso es un 10K en <b>${z}</b>. Los ritmos de tus entrenos salen de ahí.` : `Lo mejor que has corrido son ${carrera(mejor)}, ${cuando(mejor.s.f)}: eso es un 10K en <b>${z}</b>. Si no ibas a tope, será algo menos.`,
        b: [{ t: `Poner ${z}`, c: { m10k: z } }], no: t10 ? "No, déjalo" : "Ahora no" }); }

    /* 6 · El 10K contra el ritmo umbral, y el umbral contra lo que corres */
    const cu = !doble && !A.some(a => a.k === "m10k" && a.nivel === 3) ? cuadra(p, t10) : null;
    if (cu && no.cuadra !== cu.id) A.push(cu);
    else if (um && !t10) {
      const L = rapidos.filter(x => seguida(x) && x.s.h >= .33 && x.s.h <= 1.6).map(x => ({ s: x.s, u: x.s.h * 3600 / x.s.km * Math.pow(1 / x.s.h, .06) })).sort((a, b) => a.u - b.u)[0];
      if (L && L.u < um * .98 && !(no.umbral && L.u >= no.umbral * .98)) { const z = mmss(L.u);
        A.push({ k: "umbral", nivel: 2, id: Math.round(L.u), t: "Tu ritmo umbral es más rápido", x: `Tienes puesto <b>${mmss(um)} /km</b> y ${cuando(L.s.f)} aguantaste ${hm(L.s.h)} a ${mmss(L.s.h * 3600 / L.s.km)}: tu umbral está cerca de <b>${z}</b>.`, b: [{ t: `Poner ${z}`, c: { umbral: z } }], no: "No, déjalo" }); }
    }

    /* 7 · FTP: una hora de media por encima, o tus mejores 20 minutos menos un 5 % */
    const hora = vatios.filter(s => s.h >= .98 && s.pw > (ftp || 1e9) * 1.02).sort((a, b) => b.pw - a.pw)[0], v20 = fuertes.map(s => ({ s, w: r(s) ? r(s).w20 : 0 })).filter(x => x.w * .95 > (ftp || 79) * 1.02).sort((a, b) => b.w - a.w)[0];
    const w = Math.floor(Math.max(hora ? hora.pw : 0, v20 ? v20.w * .95 : 0)), por20 = v20 && v20.w * .95 >= (hora ? hora.pw : 0);
    if (w >= 80 && w <= 500 && !(no.ftp && w <= no.ftp * 1.02)) A.push({ k: "ftp", nivel: ftp ? 3 : 1, id: w, t: ftp ? "Tu FTP es más alto" : "Falta tu FTP",
      x: por20 ? (ftp ? `Tienes puestos <b>${ftp} W</b> y ${cuando(v20.s.f)} aguantaste 20 minutos a ${v20.w} W: tu FTP está cerca de <b>${w}</b>.` : `Tus mejores 20 minutos son a ${v20.w} W, ${cuando(v20.s.f)}: tu FTP está cerca de <b>${w} W</b>.`)
        : `Tienes puestos <b>${ftp} W</b> y ${cuando(hora.f)} aguantaste ${hm(hora.h)} a ${Math.round(hora.pw)} W de media: tu FTP es, como poco, <b>${w}</b>.`,
      b: [{ t: `Poner ${w} W`, c: { ftp: w } }], no: ftp ? "No, déjalo" : "Ahora no" });

    /* 8 · El archivo que subes trae la carga inflada: su umbral está bajo donde lo tengas */
    for (const [t, n] of [["run", "Tus carreras"], ["bike", "Tus salidas en bici"]]) {
      const L = S.filter(s => s.t === t && !s.est && s.IF > 0 && s.h >= .5).map(s => s.IF); if (L.length < 5) continue;
      const m = med(L); if (m <= 1.05 || (no["if" + t] && Math.abs(m - no["if" + t]) <= .05)) continue;
      A.push({ k: "if" + t, nivel: 1, id: +m.toFixed(2), t: "La carga de tu archivo sale inflada", no: "Entendido",
        x: `${n} salen con una intensidad (IF) de <b>${m.toFixed(2).replace(".", ",")}</b> de media, y lo normal es entre 0,65 y 0,85. El umbral que tienes en TrainingPeaks o en Intervals.icu está bajo: cámbialo allí y vuelve a subir tus entrenos.` });
    }
    return A.sort((a, b) => b.nivel - a.nivel);
  }

  /* ---------- Cambiar, deshacer y no volver a preguntar ---------- */
  async function guarda(c) {
    const d = { ...(await Cuenta.datos()), ...c }; Object.keys(c).forEach(k => { if (c[k] == null) delete d[k]; });
    await Cuenta.guardarDatos(d); return d;
  }
  async function cambia(c) {
    const antes = await Cuenta.datos(), vuelta = { c: {}, l: {} };
    Object.keys(c).forEach(k => vuelta.c[k] = antes[k] ?? null);
    const d = await guarda(c);
    if (c.m10k) { vuelta.l[L10] = lee(L10); pon(L10, c.m10k); }
    if (c.ftp) LFTP.forEach(k => { const v = lee(k); if (v != null) { vuelta.l[k] = v; pon(k, c.ftp); } });
    return { d, vuelta };
  }
  const HECHO = c => c.fcmax ? `Hecho. Tus zonas de pulso ya salen de <b>${c.fcmax}</b>. Cámbialo también en tu reloj: él usa el suyo.`
    : c.m10k ? `Hecho. Tus ritmos ya salen de <b>${c.m10k}</b>. Lo que ya está en tu reloj no cambia: para llevar los ritmos nuevos, vuelve a mandarlo.`
    : c.umbral ? `Hecho. Tus zonas de ritmo ya salen de <b>${c.umbral} /km</b>.` : `Hecho. Tus zonas de bici ya salen de <b>${c.ftp} W</b>. Cámbialo también en tu reloj: él usa el suyo.`;

  async function pinta(box, D, o = {}) {
    const L = (await revisa(D)).filter(a => a.nivel >= (o.min || 1)).slice(0, o.max || 3), p = D.p || {}, n = (D.S || []).length;
    const cab = `<p class="rv-k">TUS AJUSTES</p><h2 class="rv-t">¿Te mienten tus datos?</h2>`;
    if (!L.length) {
      box.hidden = !(o.bien && n >= 5 && (p.fcmax || p.m10k || p.umbral || p.ftp));
      box.classList.add("rv-corta"); if (!box.hidden) { box.innerHTML = `<p class="rv-bien"><i aria-hidden="true">✓</i>Tus ajustes cuadran con tus entrenos. He mirado los ${n} de los últimos meses.</p>`; }
      return L;
    }
    box.classList.remove("rv-corta");
    box.innerHTML = cab + `<ul class="rv-l">${L.map((a, i) => `<li data-i="${i}" aria-live="polite"><h3>${a.t}</h3><p>${a.x}</p><div class="rv-b${(a.b || []).length > 1 ? " rv-dos" : ""}">${(a.b || []).map((b, j) => `<button type="button" class="rv-si" data-b="${j}">${b.t}</button>`).join("")}${a.no ? `<button type="button" class="rv-no" data-no>${a.no}</button>` : ""}</div><p class="rv-m"></p></li>`).join("")}</ul>`;
    box.hidden = false;
    L.forEach(a => mide(a.k, "ve"));
    box.onclick = async e => {
      const t = e.target.closest("button"), li = t && t.closest("li"); if (!li) return;
      const a = L[+li.dataset.i], todos = [...li.querySelectorAll("button")], m = li.querySelector(".rv-m");
      todos.forEach(x => x.disabled = true); if (m) m.textContent = "Guardando…";
      try {
        if (t.dataset.b != null) {
          const c = a.b[+t.dataset.b].c, x = await cambia(c); a.vuelta = x.vuelta; mide(a.k, "cambia");
          li.innerHTML = `<p class="rv-ok"><i aria-hidden="true">✓</i><span>${HECHO(c)}</span></p><button type="button" class="rv-no" data-atras>Deshacer</button><p class="rv-m"></p>`;
          if (o.alCambiar) o.alCambiar(x.d);
        } else if (t.dataset.atras != null) {
          const d = await guarda(a.vuelta.c); Object.keys(a.vuelta.l).forEach(k => pon(k, a.vuelta.l[k])); mide(a.k, "deshace");
          li.innerHTML = `<p class="rv-ok"><span>Vuelve a estar como antes.</span></p>`;
          if (o.alCambiar) o.alCambiar(d);
        } else {
          const antes = await Cuenta.datos(), d = await guarda({ rev: { ...(antes.rev || {}), [a.k]: a.id } }); mide(a.k, "no");
          li.innerHTML = `<p class="rv-ok"><span>Vale, no te lo vuelvo a decir.</span></p>`;
          if (o.alCambiar) o.alCambiar(d);
        }
      } catch (err) { console.warn("revision", err); todos.forEach(x => x.disabled = false); if (m) m.textContent = window.Cuenta && Cuenta.mensaje ? Cuenta.mensaje(err) : "No se ha podido guardar. Inténtalo de nuevo."; }
    };
    return L;
  }

  window.Revision = { revisa, pinta, cuadra, resume, umbralDe, diezDe };
})();
