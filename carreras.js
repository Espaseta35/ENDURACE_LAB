/* ENDURACE LAB · Páginas de carreras (carreras/<slug>.html y carreras/index.html):
   cuenta atrás, tu ritmo repartido según las cuestas, tus pasos con la hora, el perfil, la pulsera para imprimir y compartir.
   Los datos de la carrera vienen en la propia página (#cr-datos). Las cuentas son las mismas que hace _build/generar_carreras.py:
   cada metro que sube cuesta 0,8 s y cada metro que baja devuelve 0,5 s (Jack Daniels: +8 s/km por cada 1 % hacia arriba y −5 hacia abajo). */
(() => {
  const $ = (s, b = document) => b.querySelector(s), $$ = (s, b = document) => [...b.querySelectorAll(s)];
  const p2 = n => String(n).padStart(2, "0"), coma = (x, d = 1) => x.toFixed(d).replace(".", ",");
  const ft = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? `${h}:${p2(m)}` : m) + ":" + p2(s % 60); };
  const fc = s => s >= 3600 ? ft(s).replace(/:00$/, "") : ft(s);   /* 3:45:00 → 3:45, y 45:00 se queda igual */
  const Mide = (e, p) => { if (window.Medir) Medir(e, p); };

  /* ---------- Cuenta atrás (también en el índice) ---------- */
  const ahora = new Date(), hoy = `${ahora.getFullYear()}-${p2(ahora.getMonth() + 1)}-${p2(ahora.getDate())}`;
  const dias = f => Math.round((new Date(f + "T12:00") - new Date(hoy + "T12:00")) / 864e5);
  const faltan = f => { const d = dias(f); return d < 0 ? "ya se ha corrido" : d === 0 ? "es hoy" : d === 1 ? "es mañana" : d < 21 ? `faltan ${d} días` : `faltan ${Math.floor(d / 7)} semanas`; };
  $$("[data-faltan]").forEach(e => { e.textContent = (e.dataset.pre || "") + faltan(e.dataset.faltan); e.hidden = false; });
  const lista = $("#cr-lista");
  if (lista) [...lista.children].filter(a => dias(a.dataset.dia) < 0).forEach(a => { a.classList.add("pasada"); lista.appendChild(a); });   /* las que ya se han corrido, al final */
  $$("[data-lunes]").forEach(r => { const d = dias(r.dataset.lunes); if (d < -6) { r.classList.add("tarde"); $("td:last-child", r).textContent = "ya ha pasado"; } else if (d <= 0) $("td:last-child", r).textContent = "es esta semana"; });

  const caja = $("#cr-datos"); if (!caja) return;
  const C = JSON.parse(caja.textContent), KM = C.km, F = C.f, PASO = .25;
  if (dias(C.d) < 0) { const a = $("#cr-pasada"); if (a) a.hidden = false; $$("[data-antes]").forEach(x => x.remove()); $$("[data-plan]").forEach(a => { a.href = a.href.replace(/&dia=[^&#]*/, "").replace(/&nombre=[^&#]*/, ""); if (a.dataset.plan) a.firstChild.textContent = "Haz tu plan "; }); }

  /* ---------- Las cuentas ---------- */
  const N = F ? F.map((_, i) => i * PASO).concat(KM) : [0, KM], A = F ? F.concat(C.fin) : [0, 0], G = [0];
  for (let i = 1; i < A.length; i++) { const d = A[i] - A[i - 1]; G.push(G[i - 1] + (d > 0 ? .8 : .5) * d); }
  const entre = (T, x) => { if (x >= KM) return T[T.length - 1]; const i = Math.min(Math.floor(x / PASO), N.length - 2), a = N[i], b = N[i + 1]; return T[i] + (T[i + 1] - T[i]) * (b > a ? (x - a) / (b - a) : 0); };
  const cuestas = x => F ? entre(G, x) : 0, altura = x => entre(A, x);
  const paso = x => {   /* segundos desde la salida hasta el km x */
    if (S.m === "neg") { const P = S.t / KM, m = KM / 2; return x <= m ? P * 1.015 * x : P * 1.015 * m + P * .985 * (x - m); }
    const k = S.m === "cuestas" ? 1 : 0; return (S.t - k * cuestas(KM)) / KM * x + k * cuestas(x);
  };
  const ritmo = (a, b) => (paso(b) - paso(a)) / (b - a);

  /* ---------- Lo que elige quien la usa: del enlace, de la última vez o lo de siempre ---------- */
  const LS = "endurace-carreras", guardado = (() => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } })();
  const lee = v => { const p = String(v || "").trim().replace(/[-.h ’']+/g, ":").replace(/:+$/, "").split(":").map(Number); if (!p.length || p.some(n => !Number.isFinite(n))) return 0;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? (p[0] < 10 ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1]) : p[0] < 10 ? p[0] * 3600 : p[0] * 60; };
  const vale = t => t >= C.min && t <= C.max, QS = new URLSearchParams(location.search), yo = guardado[C.s] || {};
  /* Carreras con cajones (C.caj: [número, marca máxima en segundos, hora]): la hora sale sola según tu tiempo.
     S.c = 0 automático · número = cajón elegido a mano · −1 = hora escrita a mano */
  const CAJ = C.caj, cajon = () => S.c > 0 ? CAJ.find(x => x[0] === S.c) : CAJ.find(x => S.t <= x[1]);
  const S = { t: C.t, h: C.h, m: F ? "cuestas" : "fijo", v: KM <= 10 ? "km" : "5", c: 0 };
  if (vale(yo.t)) S.t = yo.t; if (/^\d\d:\d\d$/.test(yo.h)) S.h = yo.h; if (["cuestas", "fijo", "neg"].includes(yo.m) && (F ? yo.m !== "neg" : yo.m !== "cuestas")) S.m = yo.m;
  if (vale(lee(QS.get("t")))) S.t = lee(QS.get("t")); if (/^\d{4}$/.test(QS.get("h"))) S.h = QS.get("h").slice(0, 2) + ":" + QS.get("h").slice(2);
  if (CAJ) { const x = QS.get("h") ? CAJ.find(y => y[2] === S.h) : null; S.c = QS.get("h") ? (x ? x[0] : -1) : vale(lee(QS.get("t"))) ? 0 : +yo.c || 0; }
  const guarda = () => { guardado[C.s] = { t: S.t, h: S.h, m: S.m, c: S.c }; try { localStorage.setItem(LS, JSON.stringify(guardado)); } catch (e) {} };
  const salida = () => { const [h, m] = S.h.split(":").map(Number); return (h * 60 + m) * 60; };
  const reloj = s => { const m = Math.round((salida() + s) / 60) % 1440; return `${Math.floor(m / 60)}:${p2(m % 60)}`; };

  /* ---------- Pintar ---------- */
  const nombre = k => k === KM ? "Meta" : Math.abs(k - 21.0975) < 1e-6 ? "Media" : `Km ${coma(k, Number.isInteger(k) ? 0 : 1)}`;
  const puntos = cada => { const P = []; for (let k = cada; k < KM - .3; k += cada) P.push(k); if (KM > 40) P.push(21.0975); P.push(KM); return P.sort((a, b) => a - b); };
  function tabla() {
    let ant = 0, filas = "", cab = "<th>Punto</th><th>Ritmo</th><th>Tiempo</th><th>Hora</th>";
    if (S.v === "av") { cab = "<th>Punto</th><th>Qué hay</th><th>Tiempo</th><th>Hora</th>"; filas = C.av.map(([k, q]) => `<tr><td>${nombre(k)}</td><td class="cr-q">${q}</td><td>${ft(paso(k))}</td><td>${reloj(paso(k))}</td></tr>`).join(""); }
    else for (const k of puntos(S.v === "km" ? 1 : 5)) {
      const media = nombre(k) === "Media"; filas += `<tr${k === KM ? ' class="fin"' : media ? ' class="med"' : ""}><td>${nombre(k)}</td><td>${media ? "" : ft(ritmo(ant, k))}</td><td>${ft(paso(k))}</td><td>${reloj(paso(k))}</td></tr>`; if (!media) ant = k;
    }
    $("#cr-tabla").innerHTML = `<table><thead><tr>${cab}</tr></thead><tbody>${filas}</tbody></table>`;
  }
  const inT = $("#cr-t"), inR = $("#cr-tr"), inH = $("#cr-h"), inC = $("#cr-caj"), nota = $("#cr-nota");
  function pinta() {
    if (CAJ) { const x = S.c < 0 ? null : cajon(); if (x) S.h = x[2]; if (inC) inC.value = x ? x[0] : -1; $$("[data-c]").forEach(f => f.classList.toggle("reco", !!x && +f.dataset.c === x[0])); }
    if (document.activeElement !== inT) inT.value = ft(S.t);
    inR.value = S.t / 60; inR.style.setProperty("--p", (inR.value - inR.min) / (inR.max - inR.min) * 100 + "%"); inR.setAttribute("aria-valuetext", ft(S.t));
    if (document.activeElement !== inH) inH.value = S.h;
    $$("#cr-m button").forEach(b => b.setAttribute("aria-checked", String(b.dataset.m === S.m))); $$("#cr-v button").forEach(b => b.setAttribute("aria-checked", String(b.dataset.v === S.v)));
    $("#cr-r1").textContent = ft(S.t / KM); $("#cr-r2").textContent = ft(paso(C.mitad)); $("#cr-r3").textContent = reloj(S.t);
    $$("[data-a]").forEach(li => { const a = +li.dataset.a, b = +li.dataset.b; $(".cr-r", li).innerHTML = `<b>${ft(ritmo(a, b))}<small> /km</small></b><span>${b === KM ? "meta" : "acabas el tramo"} en ${ft(paso(b))} · ${reloj(paso(b))}</span>`; });
    $$("[data-obj]").forEach(e => { e.textContent = fc(S.t); });
    tabla();
  }
  let medido = false;
  const cambia = () => { guarda(); pinta(); if (!medido) { medido = true; Mide("carrera_ritmo", { carrera: C.s }); } };
  inT.addEventListener("input", () => { const t = lee(inT.value); if (vale(t)) { S.t = t; nota.textContent = ""; cambia(); } });
  inT.addEventListener("change", () => { const t = lee(inT.value); nota.textContent = vale(t) ? "" : `Escribe un tiempo entre ${fc(C.min)} y ${fc(C.max)}${C.max < 6000 ? " h" : ""}, por ejemplo ${ft(C.t)}.`; });
  inT.addEventListener("blur", pinta); inT.addEventListener("keydown", e => { if (e.key === "Enter") inT.blur(); });
  inR.addEventListener("input", () => { S.t = Math.round(inR.value * 60); nota.textContent = ""; cambia(); });
  inH.addEventListener("input", () => { if (/^\d\d:\d\d$/.test(inH.value)) { S.h = inH.value; S.c = -1; cambia(); } });
  if (inC) inC.addEventListener("change", () => { S.c = +inC.value; cambia(); });
  const grupo = (id, k) => { const g = $(id); if (!g) return;
    g.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; S[k] = b.dataset[k]; cambia(); });
    g.addEventListener("keydown", e => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!s) return; e.preventDefault(); const B = $$("button", g), i = (B.indexOf(document.activeElement) + s + B.length) % B.length; B[i].focus(); S[k] = B[i].dataset[k]; cambia(); }); };
  grupo("#cr-m", "m"); grupo("#cr-v", "v");

  /* ---------- Perfil: al pasar el ratón o el dedo, altura, ritmo y hora de ese punto ---------- */
  const plot = $(".cr-plot");
  if (plot && F) {
    const cruz = $(".cr-cruz", plot), bola = $(".cr-bola", plot), tip = $(".cr-tip", plot), H = +plot.dataset.h, base = +plot.dataset.base, esc = +plot.dataset.esc, pie = +plot.dataset.pie;
    const mueve = e => {
      const r = plot.getBoundingClientRect(), x = Math.max(0, Math.min(KM, (e.clientX - r.left) / r.width * KM)), z = altura(x), a = Math.max(0, x - .5), b = Math.min(KM, x + .5), izq = x / KM * 100;
      cruz.style.left = bola.style.left = izq + "%"; bola.style.bottom = (pie + (z - base) * esc) / H * 100 + "%";
      tip.innerHTML = `<b>Km ${coma(x)}</b><span>${Math.round(z)} m de altura</span><span>${ft(ritmo(a, b))} /km</span><span>${reloj(paso(x))} h</span>`;
      const w = tip.offsetWidth, px = izq / 100 * r.width; tip.style.left = Math.max(0, Math.min(r.width - w, px + (px > r.width / 2 ? -w - 14 : 14))) + "px";
      plot.classList.add("ve");
    };
    plot.addEventListener("pointermove", mueve); plot.addEventListener("pointerdown", mueve); plot.addEventListener("pointerleave", () => plot.classList.remove("ve"));
  }

  /* ---------- Llevárselo: compartir y pulsera ---------- */
  const cita = [10, 21.0975, 30].filter(k => k < KM - 2), avisa = t => { const m = $("#cr-msg"); m.textContent = t; setTimeout(() => { if (m.textContent === t) m.textContent = ""; }, 6000); };
  $("#cr-comparte").addEventListener("click", async () => {
    const u = `${location.origin}${location.pathname}?t=${ft(S.t).replace(/:/g, "-")}${(CAJ ? S.c : S.h !== C.h) ? "&h=" + S.h.replace(":", "") : ""}`;
    const txt = [`${C.n} · ${C.fecha}`, `Objetivo: ${ft(S.t)}`, ...(CAJ ? [`Salida a las ${reloj(0)}${S.c < 0 ? "" : ` (cajón ${cajon()[0]})`}`] : []), ...(KM <= 10 ? [5] : KM < 42 ? [5, 10, 15] : cita).map(k => `${nombre(k)} a las ${reloj(paso(k))}`), `Meta a las ${reloj(S.t)}`].join("\n");
    Mide("carrera_comparte", { carrera: C.s });
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: C.n, text: txt, url: u }); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(txt + "\n" + u); avisa("Copiado. Pégalo en un mensaje para quien te va a animar."); } catch (e) { avisa(u); }
  });
  $("#cr-imprime").addEventListener("click", () => {
    let c = $("#cr-pulsera"); if (!c) { c = document.createElement("div"); c.id = "cr-pulsera"; document.body.appendChild(c); }
    const ks = puntos(1), agua = k => C.av.some(([a]) => Math.abs(a - k) <= .5 && k !== KM);
    const tira = (t, dato, sub) => `<div class="tira"><b>${C.corto} · ${fc(S.t)}</b><small>${sub}</small><table>${ks.map(k => `<tr class="${k === KM || !(k % 5) || nombre(k) === "Media" ? "f" : ""}"><td>${nombre(k).replace("Km ", "")}${agua(k) ? " •" : ""}</td><td>${dato(k)}</td></tr>`).join("")}</table><small>www.endurace-lab.com</small></div>`;
    c.innerHTML = `<p>Recorta la primera y pégatela en la muñeca con cinta transparente. La segunda es para quien te va a animar. El punto (•) marca que hay un avituallamiento cerca.</p>` + tira("t", k => ft(paso(k)), "tiempo de carrera") + tira("h", k => reloj(paso(k)), `hora, si sales a las ${S.h.replace(/^0/, "")}`);
    document.body.classList.add("cr-imprime"); Mide("carrera_pulsera", { carrera: C.s });
    const quita = () => document.body.classList.remove("cr-imprime"); addEventListener("afterprint", quita, { once: true });
    setTimeout(() => { window.print(); }, 60);
  });
  pinta();
})();
