/* ENDURACE LAB · Página del entreno: tus subidas, lo planeado contra lo hecho, tú contra ti y mapa en 3D. Necesita detalle.js */
(() => {
  const D = window.Detalle, V = D.V, { num, hms, esc } = D, minS = x => { const p = String(x || "").split(":").map(Number); return p.length === 2 && p.every(z => !isNaN(z)) ? p[0] * 60 + p[1] : 0; };
  const media = (A, a, b) => { const v = Array.isArray(A) ? A.slice(a, b + 1).filter(x => x > 0) : []; return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
  const enT = (T, t) => { let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= t ? a = m : b = m; } return Math.abs(T[a] - t) <= Math.abs(T[b] - t) ? a : b; };

  /* ---------- Tus subidas ---------- */
  function buscaSubidas(s, bici) {
    if (!s || !Array.isArray(s.alt) || !Array.isArray(s.d)) return [];
    const A = V.suave(s.alt, 2), d = s.d, L = [], llano = bici ? 800 : 400; let lo = -1, hi = -1;
    const cierra = () => { let a = lo; const b = hi; if (a < 0 || b <= a) return; for (let k = a; k < b; k++) { let j = k; while (j < b && d[j] - d[k] < 150) j++; if (A[j] - A[k] >= 150 * .015) { a = k; break; } } const sube = A[b] - A[a], m = d[b] - d[a]; if (sube >= (bici ? 30 : 20) && m >= 300 && sube / m >= .025) L.push({ a, b, sube, m }); };
    for (let k = 0; k < A.length; k++) { if (A[k] == null || d[k] == null) continue; if (lo < 0 || A[k] <= A[lo]) { if (lo >= 0) cierra(); lo = hi = k; continue; } if (A[k] > A[hi]) { hi = k; continue; } if (A[hi] - A[k] > Math.max(10, (A[hi] - A[lo]) * .2) || d[k] - d[hi] > llano) { cierra(); lo = hi = k; } }
    cierra(); return L.sort((x, y) => y.sube - x.sube).slice(0, 12).sort((x, y) => x.a - y.a);
  }
  function subidas(a, det) {
    const s = det && det.series, t = D.tipo(a.deporte); if (t === "swim" || !s) return ""; const L = buscaSubidas(s, t === "bike"); if (!L.length) return "";
    const TM = V.enMarcha(s, t), pot = Array.isArray(s.pot) && s.pot.some(x => x > 0), fc = Array.isArray(s.fc);
    return `<section class="ent-sec"><h2>Tus subidas</h2><div class="dt-vt"><table><thead><tr><th>Subida</th><th>Distancia</th><th>Pendiente</th><th>Desnivel</th><th>Tiempo</th>${pot ? "<th>Potencia</th>" : ""}${fc ? "<th>Pulso</th>" : ""}<th>VAM</th></tr></thead><tbody>${L.map((x, i) => { const sg = TM[x.b] - TM[x.a], w = media(s.pot, x.a, x.b), p = media(s.fc, x.a, x.b); return `<tr data-v="${s.t[x.a]},${s.t[x.b]}" data-nom="${esc("Subida " + (i + 1))}"><td><button type="button" class="dt-vb">${i + 1}</button></td><td>${num(x.m / 1000, 1)} km</td><td>${num(x.sube / x.m * 100, 1)} %</td><td>${num(x.sube)} m</td><td>${hms(sg)}</td>${pot ? `<td>${w ? num(w) + " W" : "–"}</td>` : ""}${fc ? `<td>${p ? num(p) : "–"}</td>` : ""}<td>${sg ? num(x.sube / sg * 3600) + " m/h" : "–"}</td></tr>`; }).join("")}</tbody></table></div><p class="ent-nota">Toca una subida para verla en el mapa. El tiempo no cuenta las paradas. La VAM son los metros que subirías en una hora a ese ritmo.</p></section>`;
  }

  /* ---------- Lo planeado contra lo hecho (solo con pasos de verdad guardados en el calendario) ---------- */
  function objetivo(p, ed, P, swim) {
    const deVel = (a, b, por) => a && b ? { u: "v", lo: por / Math.max(a, b), hi: por / Math.min(a, b) } : null;
    if (ed.v === 2) { if (p.t === "desc" || !p.lo) return null; const hi = p.hi || p.lo; if (ed.base === "power" && +P.ftp) return { u: "pot", lo: p.lo * P.ftp / 100, hi: hi * P.ftp / 100 }; const um = minS(P.umbral); return ed.base === "pace" && um && ed.dep === "Run" ? { u: "v", lo: p.lo / 100 * 1000 / um, hi: hi / 100 * 1000 / um } : null; }
    if (p.tt === "ftp" && +P.ftp && +p.ta) return { u: "pot", lo: +p.ta * P.ftp / 100, hi: +(p.tb || p.ta) * P.ftp / 100 };
    return p.tt === "ritx" ? deVel(minS(p.ta), minS(p.tb || p.ta), swim ? 100 : 1000) : null;
  }
  const NOM = { cal: "Calentamiento", tec: "Técnica", trab: "Serie", act: "Serie", rec: "Recuperación", rodaje: "Continuo", calma: "Calma", correr: "Correr", andar: "Caminar", desc: "Descanso" };
  function bloques(a, det, plan, P) {
    const ed = plan && plan.editor, s = det && det.series; if (!ed || !Array.isArray(ed.pasos) || !s || !Array.isArray(s.t)) return [];
    const ps = ed.pasos.flatMap(b => b.k === "rep" ? Array.from({ length: +b.n || 1 }, () => b.pasos).flat() : [b]), fin = s.t[s.t.length - 1], swim = D.tipo(a.deporte) === "swim", VU = det.vueltas || [], out = [];
    const TM = V.enMarcha(s, D.tipo(a.deporte)), porVueltas = VU.length >= ps.length && VU.length <= ps.length + 1 && ps.length > 1; let t = 0; const suma = VU.reduce((x, v) => x + (+v.s || 0), 0), k = suma ? fin / suma : 1, R = porVueltas ? s.t : TM, tope = R[R.length - 1], rel = x => porVueltas ? x : s.t[enT(TM, x)];
    for (let i = 0; i < ps.length && t < tope; i++) {
      const p = ps[i]; let t1; if (porVueltas) t1 = t + VU[i].s * k; else if (p.dt === "open" || !+p.dv) break; else if (p.dt === "dist") { if (!Array.isArray(s.d)) break; const d0 = s.d[enT(R, t)] || 0, j = s.d.findIndex(x => x != null && x >= d0 + +p.dv); t1 = j < 0 ? tope : R[j]; } else t1 = t + +p.dv;
      t1 = Math.min(t1, tope); const ti = p.tipo || p.t; out.push({ t0: rel(t), t1: rel(t1), du: t1 - t, n: NOM[ti] || "Bloque", c: /^(trab|act|correr)$/.test(ti) ? "f" : /^(rodaje|tec)$/.test(ti) ? "m" : "s", o: objetivo(p, ed, P, swim) }); t = t1;
    }
    return out;
  }
  function planeado(a, det, plan, P) {
    const B = bloques(a, det, plan, P); if (B.length < 2) return ""; const s = det.series, t = D.tipo(a.deporte), con = B.filter(b => b.o && Array.isArray(s[b.o.u])), L = con.length ? con : B;
    const f = (u, v) => u === "pot" ? num(v) + " W" : t === "bike" ? num(v * 3.6, 1) + " km/h" : t === "swim" ? D.ritmo(v, 100) : D.ritmo(v); let bien = 0;
    const TM = V.enMarcha(s, t), filas = L.map(b => { const i = enT(s.t, b.t0), j = enT(s.t, b.t1), o = b.o && Array.isArray(s[b.o.u]) ? b.o : null, v = o ? o.u === "v" && Array.isArray(s.d) && b.t1 > b.t0 ? (s.d[j] - s.d[i]) / ((TM[j] - TM[i]) || 1) : media(s[o.u], i, j) : null, e = v == null ? "" : v < o.lo * .97 ? "ba" : v > o.hi * 1.03 ? "al" : "ok"; if (e === "ok") bien++;
      return `<tr data-v="${Math.round(b.t0)},${Math.round(b.t1)}" data-nom="${esc(b.n)}"><td><button type="button" class="dt-vb">${esc(b.n)}</button></td><td>${hms(b.du)}</td><td>${o ? f(o.u, o.u === "pot" ? o.lo : o.hi) + (Math.abs(o.hi - o.lo) > .01 ? "–" + f(o.u, o.u === "pot" ? o.hi : o.lo) : "") : "–"}</td><td>${v != null ? f(o.u, v) : "–"}</td><td class="pl-${e}">${e === "ok" ? "✓ En objetivo" : e === "ba" ? o.u === "v" ? "↓ Más lento" : "↓ Por debajo" : e === "al" ? o.u === "v" ? "↑ Más rápido" : "↑ Por encima" : "–"}</td></tr>`; }).join("");
    return `<section class="ent-sec"><h2>Lo planeado y lo hecho</h2>${con.length ? `<p class="pl-r"><b>${bien} de ${con.length}</b> bloques en su objetivo</p>` : ""}<div class="dt-vt"><table><thead><tr><th>Bloque</th><th>Tiempo</th><th>Objetivo</th><th>Real</th><th></th></tr></thead><tbody>${filas}</tbody></table></div><p class="ent-nota">Los bloques se colocan con tus vueltas si coinciden con el plan. Si no, contando desde el principio del entreno.</p></section>`;
  }
  function pintaBloques(c, B, s) {
    V.figuras(c).forEach(f => {
      const w = f.querySelector(".dt-gw"), { x: X, e: [lo, hi, inv] } = V.leer(f), n = X.length - 1, km = f.dataset.xu === "km", pc = t => { const x = km ? (s.d[enT(s.t, t)] || 0) / 1000 : t; return (6 + Math.max(0, Math.min(1, (x - X[0]) / ((X[n] - X[0]) || 1))) * 588) / 6; }; w.querySelectorAll(".dt-pl,.dt-ob").forEach(z => z.remove());
      B.forEach(b => {
        const l = pc(b.t0), an = pc(b.t1) - l, i = document.createElement("i"); i.className = "dt-pl " + b.c; i.style.cssText = `left:${l}%;width:${an}%`; w.prepend(i);
        const o = b.o, cu = o && (o.u === "pot" ? /\bpot\b/ : /\b(rit|vel)\b/).test(w.querySelector(".dt-l").getAttribute("class")); if (!cu) return;
        const y = v => { const q = Math.max(0, Math.min(1, (v - lo) / ((hi - lo) || 1))); return (inv ? 8 + q * 114 : 122 - q * 114) / 1.3; }, tr = v => o.u === "pot" ? v : inv ? (f.dataset.u === "/100 m" ? 100 : 1000) / v : v * 3.6, a = y(tr(o.lo)), z = y(tr(o.hi)), q = document.createElement("i"); q.className = "dt-ob"; q.style.cssText = `left:${l}%;width:${an}%;top:${Math.min(a, z)}%;height:${Math.max(3, Math.abs(a - z))}%`; w.prepend(q);
      });
    });
  }

  /* ---------- Tú contra ti: la misma ruta, otro día ---------- */
  const acumula = R => { const a = [0]; for (let i = 1; i < R.length; i++) a.push(a[i - 1] + V.dist(R[i - 1], R[i])); return a; };
  const punto = (q, f) => { const m = f * q.acc[q.acc.length - 1]; let a = 0, b = q.acc.length - 1; while (b - a > 1) { const c = (a + b) >> 1; q.acc[c] <= m ? a = c : b = c; } const k = q.acc[b] > q.acc[a] ? (m - q.acc[a]) / (q.acc[b] - q.acc[a]) : 0; return [q.ruta[a][0] + (q.ruta[b][0] - q.ruta[a][0]) * k, q.ruta[a][1] + (q.ruta[b][1] - q.ruta[a][1]) * k]; };
  const inter = (X, Y, x) => { let a = 0, b = X.length - 1; if (x <= X[0]) return Y[0]; if (x >= X[b]) return Y[b]; while (b - a > 1) { const c = (a + b) >> 1; X[c] <= x ? a = c : b = c; } return X[b] > X[a] ? Y[a] + (Y[b] - Y[a]) * (x - X[a]) / (X[b] - X[a]) : Y[a]; };
  function corredor(ruta, s, a) { const t = [], f = [], TM = V.enMarcha(s, D.tipo(a.deporte), +a.movimiento || 0); s.d.forEach((d, i) => { if (d != null && (!f.length || d >= f[f.length - 1])) { t.push(TM[i]); f.push(d); } }); const d0 = f[0], d1 = f[f.length - 1]; return { ruta, acc: acumula(ruta), t, f: f.map(d => (d - d0) / ((d1 - d0) || 1)), fin: t[t.length - 1], m: d1 - d0 }; }
  const misma = (a, b) => { const tope = Math.max(120, a.acc[a.acc.length - 1] * .015); let n = 0; for (let k = 0; k <= 12; k++) if (V.dist(punto(a, k / 12), punto(b, k / 12)) <= tope) n++; return n >= 12; };
  async function buscaOtra(A, yo) {
    const sb = await Cuenta.sb(), m = +A.metros || yo.m, { data } = await sb.from("garmin_actividades").select("activity_id,summary_id,fecha,nombre,titulo,segundos,movimiento,metros,deporte").eq("user_id", A.user_id).gte("metros", Math.round(m * .93)).lte("metros", Math.round(m * 1.07)).lte("fecha", A.fecha).order("fecha", { ascending: false }).limit(40);
    const L = (data || []).filter(x => x.summary_id !== A.summary_id && x.activity_id != null && D.tipo(x.deporte) === D.tipo(A.deporte));
    for (let i = 0; i < L.length; i += 6) { const g = L.slice(i, i + 6), r = await sb.from("garmin_detalles").select("activity_id,ruta,series").eq("user_id", A.user_id).in("activity_id", g.map(x => String(x.activity_id))); for (const x of g) { const d = (r.data || []).find(z => String(z.activity_id) === String(x.activity_id)); if (!d || !d.ruta || d.ruta.length < 20 || !d.series || !Array.isArray(d.series.d)) continue; const q = corredor(d.ruta, d.series, x); if (misma(yo, q)) return { ...q, a: x }; } }
    return null;
  }
  const signo = x => (x < 0 ? "−" : "+") + hms(Math.abs(x));
  async function contra(c, caja, A, DET) {
    const fig = c.querySelector("[data-mapa]"), M = V.MAPAS.get(fig.dataset.mapa), b = caja.querySelector("button"), yo = corredor(DET.ruta, DET.series, A); b.disabled = true; b.textContent = "Buscando…";
    let o = null; try { o = await buscaOtra(A, yo); } catch (e) { console.warn("contra", e); }
    if (!o) { caja.innerHTML = `<p class="ent-nota">No he encontrado otro entreno tuyo por esta misma ruta con el recorrido guardado.</p>`; return; }
    const dia = new Date(o.a.fecha + "T12:00").toLocaleDateString(V.LOC, { day: "numeric", month: "long", year: "numeric" }), fin = Math.max(yo.fin, o.fin), dif = yo.fin - o.fin;
    caja.innerHTML = `<div class="ct"><div class="ct-h"><span><i class="yo"></i>${esc("Este entreno")} <b>${hms(yo.fin)}</b></span><span><i class="otra"></i>${esc(dia)} <b>${hms(o.fin)}</b></span></div><div class="ct-c"><button type="button" class="dt-calles" data-ct>Ver la carrera</button><input type="range" min="0" max="1000" value="0" aria-label="Momento de la carrera"></div><p class="ct-t" aria-live="off">${dif < 0 ? "Has sido más rápido" : dif > 0 ? "Has sido más lento" : "Mismo tiempo"}: <b>${signo(dif)}</b></p><p class="ent-nota">Tiempos en movimiento, sin las paradas.</p></div>`;
    const r = caja.querySelector("input"), bt = caja.querySelector("[data-ct]"), tx = caja.querySelector(".ct-t"), svg = fig.querySelector(".dt-lienzo>svg"), ids = ["otra", "yo"], mar = {}; ids.forEach(k => { const z = document.createElementNS("http://www.w3.org/2000/svg", "circle"); z.setAttribute("r", 10); z.setAttribute("class", "ct-" + k); z.style.display = "none"; svg.append(z); mar[k] = { z }; });
    const pon = (k, q, t) => { const f = inter(q.t, q.f, t), tot = q.acc[q.acc.length - 1], ve = f * tot >= 200 && f * tot <= tot - 200, p = punto(q, f), xy = M.pos(p), m = mar[k], gl = V.ABIERTOS.get(fig); m.z.style.display = ve ? "" : "none"; m.z.setAttribute("cx", xy[0]); m.z.setAttribute("cy", xy[1]);
      if (gl) { if (m.gl !== gl) { const e = document.createElement("i"); e.className = "ct-gl " + k; m.mk = new gl._ML.Marker({ element: e }).setLngLat([p[1], p[0]]).addTo(gl); m.gl = gl; } m.mk.setLngLat([p[1], p[0]]).getElement().style.display = ve ? "" : "none"; } return f; };
    const ver = t => { const f = pon("yo", yo, t); pon("otra", o, t); const tm = Math.min(t, yo.fin), x = tm - inter(o.f, o.t, f); tx.innerHTML = `${num(f * yo.m / 1000, 2)} km · ${hms(tm)} · <b class="${x <= 0 ? "ga" : "pi"}">${signo(Math.round(x))}</b>`; };
    let va = 0, t0 = 0; const para = () => { va = 0; bt.textContent = "Ver la carrera"; }, paso = h => { if (!va || !caja.isConnected) return; const k = Math.min(1, va - 1 + (h - t0) / 18000); r.value = Math.round(k * 1000); ver(k * fin); if (k < 1) requestAnimationFrame(paso); else para(); };
    bt.onclick = () => { if (va) return para(); const k = +r.value >= 1000 ? 0 : r.value / 1000; va = 1 + k; t0 = performance.now(); bt.textContent = "Pausa"; fig.scrollIntoView({ block: "center", behavior: "smooth" }); requestAnimationFrame(h => { t0 = h; paso(h); }); }; r.oninput = () => { para(); ver(r.value / 1000 * fin); };
  }

  /* ---------- Mapa en 3D (relieve de Terrain Tiles, datos abiertos en Amazon) ---------- */
  function en3d(fig, b) {
    const m = V.ABIERTOS.get(fig); if (!m) return; const si = m._3d = !m._3d; b.setAttribute("aria-pressed", String(si)); b.textContent = si ? "Ver en plano" : "Ver en 3D";
    if (si) V.relieve(m);
    if (m.getLayer("sombras")) m.setLayoutProperty("sombras", "visibility", si ? "visible" : "none"); m.setTerrain(si ? { source: "relieve", exaggeration: 1.5 } : null); if (si) { m.dragRotate.enable(); m.touchPitch.enable(); m.touchZoomRotate.enableRotation(); } else { m.dragRotate.disable(); m.touchPitch.disable(); m.touchZoomRotate.disableRotation(); }
    m.easeTo({ pitch: si ? 60 : 0, bearing: si ? -20 : 0, duration: 900 });
    let g = fig.querySelector(".dt-giro"); if (!g) { g = document.createElement("div"); g.className = "dt-giro"; g.innerHTML = `<button type="button" data-giro="-45" aria-label="Girar a la izquierda" title="Girar a la izquierda">↺</button><button type="button" data-giro="45" aria-label="Girar a la derecha" title="Girar a la derecha">↻</button>`; fig.querySelector(".dt-lienzo").append(g); } g.hidden = !si;
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-3d]"); if (b) en3d(b.closest("[data-mapa]"), b); const gi = e.target.closest && e.target.closest("[data-giro]"); if (gi) { const m = V.ABIERTOS.get(gi.closest("[data-mapa]")); if (m) { m._giro = (m.isMoving() && m._giro != null ? m._giro : m.getBearing()) + +gi.dataset.giro; m.easeTo({ bearing: m._giro, duration: 700 }); } } const k = e.target.closest && e.target.closest("[data-calles]"), q = k && k.closest("[data-mapa]") && k.closest("[data-mapa]").querySelector("[data-3d]"); if (q) { const g = q.closest("[data-mapa]").querySelector(".dt-giro"); if (g) g.hidden = true; q.textContent = "Ver en 3D"; q.setAttribute("aria-pressed", "false"); } });

  function montar(x) {
    const c = document.getElementById("ent"), fig = c.querySelector("[data-mapa]"), s = x.DET && x.DET.series; if (!s) return; const B = bloques(x.A, x.DET, x.PLAN, x.P); if (B.length > 1) pintaBloques(c, B, s);
    if (!fig || fig.dataset.extra) return; fig.dataset.extra = "1"; const q = document.createElement("button"); q.type = "button"; q.className = "dt-calles dt-3d"; q.dataset["3d"] = ""; q.setAttribute("aria-pressed", "false"); q.textContent = "Ver en 3D"; fig.querySelector(".dt-bts").prepend(q);
    if (x.PROPIO && x.DET.ruta && Array.isArray(s.d) && x.A.activity_id != null && !x.IV) { const k = document.createElement("div"); k.className = "dt-contra"; k.innerHTML = `<button type="button" class="dt-calles">Comparar con otro día</button>`; fig.after(k); k.firstChild.onclick = () => contra(c, k, x.A, x.DET); }
  }
  window.Extra = { subidas, planeado, montar, buscaSubidas, bloques };
})();
