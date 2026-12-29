/* ENDURACE LAB · Puertos (puertos/<slug>.html y puertos/index.html): cuánto tardas con tu peso y tus vatios, kilómetro a kilómetro.
   Los datos de cada puerto vienen en su página (#pt-datos); los del índice, en puertos-datos.js.
   La física es la misma que usan el rodillo (velocidad() en rodillo.js) y _build/puertos_comun.py: aire (CdA 0,32), rodadura (0,004),
   gravedad y 97 % de rendimiento, con 9 kg de bici, ropa y bidones. */
(() => {
  const $ = (s, b = document) => b.querySelector(s), $$ = (s, b = document) => [...b.querySelectorAll(s)];
  const p2 = n => String(n).padStart(2, "0"), coma = (x, d = 1) => (Math.abs(x) < .05 ? 0 : x).toFixed(d).replace(".", ",").replace("-", "−"), mil = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const ms = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? `${h}:${p2(m)}` : m) + ":" + p2(s % 60); };
  const hm = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${p2(m % 60)}` : `${m} min`; };
  const lim = (x, a, b) => Math.max(a, Math.min(b, x)), Mide = (e, p) => { if (window.Medir) Medir(e, p); };
  const PEND = [[-2, "#4f6274"], [3, "#5e86a3"], [6, "#c79a5b"], [9, "#ff8a3d"], [12, "#f2490f"], [99, "#c2185b"]], color = g => PEND.find(p => g < p[0])[1];

  /* ---------- Las cuentas ---------- */
  const EXTRA = 9, VMAX = 60 / 3.6;
  function velocidad(p, g, m) { const s = Math.sin(Math.atan(g / 100)), c = Math.cos(Math.atan(g / 100)), k = m * 9.81 * (.004 * c + s); let a = 0, b = 30; for (let i = 0; i < 30; i++) { const v = (a + b) / 2; .5 * 1.2 * .32 * v ** 3 + k * v - p * .97 > 0 ? b = v : a = v; } return Math.min((a + b) / 2, VMAX); }
  const pend = (alt, paso) => alt.slice(1).map((z, i) => (z - alt[i]) / paso * 100);
  const tiempos = (G, paso, w, peso) => { const T = [0]; G.forEach((g, i) => T.push(T[i] + paso / velocidad(w, g, peso + EXTRA))); return T; };
  const aguante = s => lim((3600 / s) ** (s > 3600 ? .12 : .07), .85, 1.16);   /* qué parte de tu FTP aguantas s segundos (una hora = 1) */

  /* ---------- Tu peso y tus vatios: del enlace, de la última vez o los de ejemplo ---------- */
  const LS = "endurace-puertos", lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, yo = lee(LS) || {}, QS = new URLSearchParams(location.search);
  const valeP = v => v >= 35 && v <= 160, valeW = v => v >= 50 && v <= 600, num = v => parseFloat(String(v).replace(",", "."));
  const S = { p: 75, w: 225 }, deRodillo = num(lee("endurace-rodillo-peso")), ftp = num(lee("endurace-rodillo-ftp"));   /* si ya usas el rodillo, tus datos */
  if (valeP(deRodillo)) S.p = Math.round(deRodillo); if (valeW(ftp * .9)) S.w = Math.round(ftp * .9);
  if (valeP(yo.p)) S.p = yo.p; if (valeW(yo.w)) S.w = yo.w; if (valeP(num(QS.get("p")))) S.p = Math.round(num(QS.get("p"))); if (valeW(num(QS.get("w")))) S.w = Math.round(num(QS.get("w")));
  const guarda = () => { try { localStorage.setItem(LS, JSON.stringify({ p: S.p, w: S.w })); } catch (e) {} };
  let medido = false; const mide = d => { if (!medido) { medido = true; Mide("puerto_tiempo", { puerto: d }); } };
  const inP = $("#pt-p"), inW = $("#pt-w"), nota = $("#pt-nota");
  function campo(el, vale, k, cambia) {
    if (!el) return; el.addEventListener("input", () => { const v = Math.round(num(el.value)); if (vale(v)) { S[k] = v; cambia(); } });
    el.addEventListener("focus", () => el.select()); el.addEventListener("blur", () => { el.value = S[k]; }); el.addEventListener("keydown", e => { if (e.key === "Enter") el.blur(); });
  }

  /* ---------- El índice: tu tiempo en todos, por zona y en el orden que quieras ---------- */
  const lista = $("#pt-lista");
  if (lista && window.PuertosDatos) {
    const abre = s => { const L = []; let v = 0, d = 0, a = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i) - 63; v |= (c & 31) << d; if (c & 32) d += 5; else { a += v & 1 ? ~(v >> 1) : v >> 1; L.push(a / 10); v = 0; d = 0; } } return L; };
    const D = {}; PuertosDatos.forEach(f => { const alt = abre(f[7]), paso = f[6] * 1000 / (alt.length - 1); D[f[0]] = { G: pend(alt, paso), paso }; });
    const T = $$(".pt-t", lista), orden = $("#pt-o"); let z = "";
    const pinta = () => {
      if (document.activeElement !== inP) inP.value = S.p; if (document.activeElement !== inW) inW.value = S.w; nota.textContent = `${coma(S.w / S.p)} W/kg`;
      T.forEach(a => { const d = D[a.dataset.s], t = tiempos(d.G, d.paso, S.w, S.p).pop(); a.dataset.t = t; $("[data-t]", a).textContent = hm(t); }); ordena();
    };
    const ordena = () => { const k = orden.value; T.map((a, i) => [a, i]).sort((x, y) => !k ? x[1] - y[1] : k === "t" ? x[0].dataset.t - y[0].dataset.t : y[0].dataset[k] - x[0].dataset[k]).forEach(([a]) => { a.hidden = !!z && a.dataset.z !== z; lista.appendChild(a); }); };
    const cambia = () => { guarda(); pinta(); mide("indice"); };
    campo(inP, valeP, "p", cambia); campo(inW, valeW, "w", cambia); orden.addEventListener("change", ordena);
    const g = $("#pt-z"), elige = b => { z = b.dataset.z; $$("button", g).forEach(x => x.setAttribute("aria-checked", String(x === b))); ordena(); };
    g.addEventListener("click", e => { const b = e.target.closest("button"); if (b) elige(b); });
    g.addEventListener("keydown", e => { const s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!s) return; e.preventDefault(); const B = $$("button", g), b = B[(B.indexOf(document.activeElement) + s + B.length) % B.length]; b.focus(); elige(b); });
    pinta(); return;
  }

  /* ---------- La ficha de un puerto ---------- */
  const caja = $("#pt-datos"); if (!caja) return;
  const C = JSON.parse(caja.textContent), KM = C.km, ALT = C.f.map(z => z / 10), N = ALT.length - 1, PASO = KM * 1000 / N, G = pend(ALT, PASO); let T = [];
  const entre = (L, km) => { const x = lim(km * 1000 / PASO, 0, N), i = Math.min(N - 1, Math.floor(x)); return L[i] + (L[i + 1] - L[i]) * (x - i); };
  const K = []; for (let j = 0, n = Math.ceil(KM - .15); j < n; j++) { const b = j === n - 1 ? KM : j + 1; K.push({ a: j, b, g: (entre(ALT, b) - entre(ALT, j)) / (b - j) / 10 }); }
  const total = w => tiempos(G, PASO, w, S.p).pop(), inPR = $("#pt-pr"), inWR = $("#pt-wr"), inT = $("#pt-t"), raya = r => r.style.setProperty("--p", (r.value - r.min) / (r.max - r.min) * 100 + "%");
  function pinta() {
    T = tiempos(G, PASO, S.w, S.p); const t = T[N], act = document.activeElement;
    if (act !== inP) inP.value = S.p; if (act !== inW) inW.value = S.w; if (act !== inT) inT.value = ms(t); inPR.value = S.p; inWR.value = S.w; raya(inPR); raya(inWR);
    nota.textContent = `Son ${coma(S.w / S.p)} W/kg. Para aguantarlos ${hm(t)}, tu FTP tendría que ser de unos ${Math.round(S.w / aguante(t) / 5) * 5} W.`;
    $("#pt-r1").textContent = ms(t); $("#pt-r2").textContent = coma(KM / t * 3600); const d = K[C.d]; $("#pt-r3").textContent = coma((d.b - d.a) / (entre(T, d.b) - entre(T, d.a)) * 3600);
    $("#pt-tabla").innerHTML = `<table><thead><tr><th>Km</th><th>Pendiente</th><th>Vas a</th><th>Llevas</th></tr></thead><tbody>${K.map((k, i) => { const a = entre(T, k.a), b = entre(T, k.b), fin = i === K.length - 1; return `<tr${fin ? ' class="fin"' : ""}><td>${fin ? "Cima" : i + 1}</td><td><i class="pt-c" style="background:${color(k.g)}"></i>${coma(k.g)} %</td><td>${coma((k.b - k.a) / (b - a) * 3600)} km/h</td><td>${ms(b)}</td></tr>`; }).join("")}</tbody></table>`;
  }
  const cambia = () => { guarda(); pinta(); mide(C.s); };
  campo(inP, valeP, "p", cambia); campo(inW, valeW, "w", cambia);
  inPR.addEventListener("input", () => { S.p = +inPR.value; cambia(); }); inWR.addEventListener("input", () => { S.w = +inWR.value; cambia(); });
  /* del tiempo a los vatios */
  const leeT = v => { const p = String(v).trim().replace(/[-.h ’']+/g, ":").replace(/:+$/, "").split(":").map(Number); if (!p.length || p.some(n => !Number.isFinite(n))) return 0; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? (p[0] < 5 ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1]) : p[0] * 60; };
  inT.addEventListener("input", () => { const t = leeT(inT.value); if (!t || t > total(50) || t < total(600)) return; let a = 50, b = 600; for (let i = 0; i < 22; i++) { const w = (a + b) / 2; total(w) > t ? a = w : b = w; } S.w = Math.round((a + b) / 2); cambia(); });
  inT.addEventListener("focus", () => inT.select()); inT.addEventListener("blur", pinta); inT.addEventListener("keydown", e => { if (e.key === "Enter") inT.blur(); });

  /* ---------- Perfil: al pasar el ratón o el dedo ---------- */
  const plot = $(".cr-plot"), cruz = $(".cr-cruz", plot), bola = $(".cr-bola", plot), tip = $(".cr-tip", plot), H = +plot.dataset.h, base = +plot.dataset.base, esc = +plot.dataset.esc, pie = +plot.dataset.pie;
  const mueve = e => {
    const r = plot.getBoundingClientRect(), x = lim((e.clientX - r.left) / r.width * KM, 0, KM), z = entre(ALT, x), k = K[Math.min(K.length - 1, Math.floor(x))], iz = x / KM * 100;
    cruz.style.left = bola.style.left = iz + "%"; bola.style.bottom = (pie + (z - base) * esc) / H * 100 + "%";
    tip.innerHTML = `<b>Km ${coma(x)}</b><span>${mil(z)} m de altura</span><span>este km, al ${coma(k.g)} %</span><span>llevas ${ms(entre(T, x))}</span>`;
    const w = tip.offsetWidth, px = iz / 100 * r.width; tip.style.left = lim(px + (px > r.width / 2 ? -w - 14 : 14), 0, r.width - w) + "px"; plot.classList.add("ve");
  };
  plot.addEventListener("pointermove", mueve); plot.addEventListener("pointerdown", mueve); plot.addEventListener("pointerleave", () => plot.classList.remove("ve"));

  /* ---------- Compartir ---------- */
  $("#pt-comparte").addEventListener("click", async () => {
    const u = `${location.origin}${location.pathname}?p=${S.p}&w=${S.w}`, txt = `${C.n}: ${ms(T[N])} con ${S.w} W (${coma(S.w / S.p)} W/kg). ¿Y tú?`, avisa = t => { const m = $("#pt-msg"); m.textContent = t; setTimeout(() => { if (m.textContent === t) m.textContent = ""; }, 6000); };
    Mide("puerto_comparte", { puerto: C.s });
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: C.n, text: txt, url: u }); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(txt + "\n" + u); avisa("Copiado. Pégalo donde quieras."); } catch (e) { avisa(u); }
  });
  pinta();
})();
