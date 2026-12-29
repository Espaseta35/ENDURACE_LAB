/* ENDURACE LAB · El entreno del grupo.
   Un entreno del editor dentro de un enlace: cada persona pone su 10K (o su ritmo de nado, o su FTP) y ve sus propios tiempos.
   No se guarda en ningún sitio: el entreno viaja en la dirección, detrás de la almohadilla, y ni siquiera llega al servidor.
   Lo cargan grupo.html (quien lo recibe) y entrenos.html (quien lo monta, y quien se lo lleva a su reloj).

   Dirección:  /grupo#s=c900sE_6.t800mI.r120sE_k600sE&d=2027-01-07&h=1930&n=Series+6+x+800+m&l=Pista
     s  pasos separados por «_»; un bloque que se repite es «6.paso.paso». Cada paso: tipo (una letra) + cantidad + s|m + objetivo
        objetivo: E M T I R / S A C F V (el ritmo de cada uno) · x265-250 ritmo exacto, en segundos · p2 zona de ritmo
                  h2 zona de pulso · w3 zona de potencia · f95-100 % de FTP
     t  deporte: n natación, b bici (sin t, carrera) · d día · h hora · n nombre · l sitio */
(() => {
  const $ = s => document.querySelector(s), EN = document.documentElement.lang === "en", LOC = EN ? "en-GB" : "en-GB";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ps = s => { s = String(s ?? "").trim().replace(/[.,' ]/g, ":"); const p = s.split(":").map(Number); return s && p.every(x => !isNaN(x)) ? p.reduce((a, v) => a * 60 + v, 0) : 0; };
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const Mide = (e, p) => { if (window.Medir) Medir(e, p); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const larga = f => { const t = new Date(f + "T12:00").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" }); return t[0].toUpperCase() + t.slice(1); };

  /* ---------- El entreno, en la dirección ---------- */
  const TP = { cal: "c", trab: "t", rec: "r", rodaje: "o", calma: "k", tec: "n", correr: "j", andar: "a" }, PT = Object.fromEntries(Object.entries(TP).map(([a, b]) => [b, a]));
  const DT = { n: "Swim", b: "Ride" }, LETRAS = { Run: "EMTIR", Swim: "SACFV", Ride: "" };
  const obj = p => p.tt === "rit" ? p.ta : p.tt === "ritx" && ps(p.ta) ? "x" + ps(p.ta) + (ps(p.tb) ? "-" + ps(p.tb) : "") : p.tt === "ftp" ? "f" + (+p.ta || 75) + (+p.tb ? "-" + +p.tb : "") : p.tt === "zhr" ? "h" + p.ta : p.tt === "zw" ? "w" + p.ta : "p" + (p.tt === "zr" ? p.ta : 2);
  const escribe = p => (TP[p.tipo] || "t") + Math.round(p.dv) + (p.dt === "dist" ? "m" : "s") + obj(p);
  function codifica(x) {
    const q = new URLSearchParams();
    q.set("s", x.pasos.map(b => b.k === "rep" ? b.n + "." + b.pasos.map(escribe).join(".") : escribe(b)).join("_"));
    if (x.dep !== "Run") q.set("t", x.dep === "Swim" ? "n" : "b");
    if (x.fecha) q.set("d", x.fecha); if (x.hora) q.set("h", x.hora.replace(":", ""));
    if (x.nombre) q.set("n", x.nombre.replace(/×/g, "x")); if (x.sitio) q.set("l", x.sitio);
    return q.toString();
  }
  const PASO = /^([a-z])(\d{1,6})([ms])(?:([A-Z])|x(\d{2,4})(?:-(\d{2,4}))?|([phw])([1-7])|f(\d{2,3})(?:-(\d{2,3}))?)$/;
  function lee(s, dep) {
    const m = PASO.exec(s); if (!m || !PT[m[1]]) return null;
    const dt = m[3] === "m" ? "dist" : "time", dv = +m[2], bici = dep === "Ride";
    if (dt === "dist" ? dv < 10 || dv > 300000 : dv < 5 || dv > 36000) return null;
    const x = m[4] ? { tt: "rit", ta: m[4] } : m[5] ? { tt: "ritx", ta: mmss(+m[5]), tb: m[6] ? mmss(+m[6]) : "" } : m[7] ? { tt: { p: "zr", h: "zhr", w: "zw" }[m[7]], ta: m[8] } : { tt: "ftp", ta: m[9], tb: m[10] || "" };
    if (x.tt === "rit" && !LETRAS[dep].includes(x.ta) || bici !== (x.tt === "zw" || x.tt === "ftp") && x.tt !== "zhr") return null;
    return { k: "paso", tipo: PT[m[1]], dt, dv, tb: "", ...x };
  }
  function descodifica(q) {
    try {
      const p = new URLSearchParams(String(q || "").replace(/^#/, "")), s = p.get("s"); if (!s || s.length > 1500) return null;
      const dep = DT[p.get("t")] || "Run", pasos = [];
      for (const b of s.split("_").slice(0, 40)) {
        const r = /^(\d{1,2})\.(.+)$/.exec(b), L = (r ? r[2].split(".").slice(0, 12) : [b]).map(x => lee(x, dep));
        if (L.some(x => !x) || r && (+r[1] < 1 || +r[1] > 50)) return null;
        pasos.push(r ? { k: "rep", n: +r[1], pasos: L } : L[0]);
      }
      const texto = (k, n) => (p.get(k) || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n), d = p.get("d") || "", h = p.get("h") || "";
      return { dep, pasos, nombre: texto("n", 60).replace(/(\d) x (?=\d)/g, "$1 × "), sitio: texto("l", 80),
        fecha: /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d + "T12:00")) ? d : "", hora: /^([01]\d|2[0-3])[0-5]\d$/.test(h) ? h.slice(0, 2) + ":" + h.slice(2) : "" };
    } catch (e) { return null; }
  }

  /* ---------- Los ritmos de cada uno (las mismas cuentas que el editor: VDOT de Jack Daniels) ---------- */
  const O2 = v => -4.6 + .182258 * v + .000104 * v * v;
  const PCT = t => .8 + .1894393 * Math.exp(-.012778 * t) + .2989558 * Math.exp(-.1932605 * t);
  const PACE = o => 60000 / ((-.182258 + Math.sqrt(.182258 ** 2 + 4 * .000104 * (4.6 + o))) / (2 * .000104));
  function ritmos(dep, t) {
    if (!t || dep === "Ride") return {};
    if (dep === "Swim") return { S: t + 15, A: t + 7, C: t, F: t - 4, V: t - 9 };
    const V = O2(10000 / (t / 60)) / PCT(t / 60); let lo = 42195 * .12, hi = 42195 * .72;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, mm = m / 60; O2(42195 / mm) / PCT(mm) > V ? lo = m : hi = m; }
    return { E: PACE(.66 * V), T: PACE(.88 * V), I: PACE(.975 * V), R: PACE(1.044 * V), M: lo / 42.195 };
  }

  /* ---------- Qué se lee en cada paso ---------- */
  const NOM = { cal: "Warm-up", trab: "Interval", rec: "Recovery", rodaje: "Steady", calma: "Cool-down", tec: "Technique", correr: "Run", andar: "Walking" };
  const ESF = { E: "easy, you can talk", M: "marathon pace", T: "threshold: hard but controlled", I: "5K pace", R: "very fast and relaxed", S: "easy", A: "aerobic, comfortable", C: "threshold pace", F: "fast", V: "all out" };
  const ZP = [[0, .55], [.56, .75], [.76, .9], [.91, 1.05], [1.06, 1.2], [1.21, 1.5], [1.5, 1.5]];   /* zonas de potencia, en parte del FTP */
  const num = (v, d = 1) => (+v).toLocaleString(LOC, { maximumFractionDigits: d });
  const cuanto = (p, dep) => { if (p.dt === "dist") return p.dv >= 1000 && dep !== "Swim" ? num(p.dv / 1000, 2) + " km" : num(p.dv) + " m";
    const s = p.dv, h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return s < 60 ? s + " s" : s % 60 ? mmss(s) + " min" : h ? `${h} h${m ? " " + m + " min" : ""}` : m + " min"; };
  const vatios = (a, b, ftp) => { const x = Math.round(a * ftp), y = Math.round(b * ftp); return x === y ? `${x} W` : x ? `${x}–${y} W` : EN ? `under ${y} W` : `under ${y} W`; };
  /* Lo personal de un paso: [lo grande, lo pequeño] · t: tu 10K, tu ritmo por 100 m o tu FTP */
  function tuyo(p, dep, t) {
    const por = dep === "Swim" ? 100 : 1000, u = dep === "Swim" ? "/100 m" : "/km";
    if (dep === "Swim" && p.tipo === "rec") return ["", "rest"];
    if (p.tipo === "andar") return ["", "walking"];
    if (p.tt === "ritx") return [p.tb ? `${p.ta}–${p.tb}` : p.ta, u];
    if (p.tt === "zhr") return ["Z" + p.ta, "heart rate"];
    if (p.tt === "zr") return ["Z" + p.ta, "pace"];
    if (p.tt === "zw") return t ? [vatios(...ZP[p.ta - 1], t), "zone " + p.ta] : ["Z" + p.ta, "power"];
    if (p.tt === "ftp") { const a = p.ta / 100, b = (+p.tb || +p.ta) / 100, pc = `${p.ta}${p.tb ? "–" + p.tb : ""} %`; return t ? [vatios(a, b, t), pc + " FTP"] : [pc, "of your FTP"]; }
    if (dep === "Run" && p.tipo === "rec") return ["", "easy jog"];
    const r = ritmos(dep, t)[p.ta]; if (!r) return ["", ESF[p.ta]];
    if (p.dt === "dist" && p.tipo === "trab" && p.dv <= 5000) return [mmss(r * p.dv / por), `${mmss(r)} ${u}`];
    return dep === "Run" && p.ta === "E" ? [`${mmss(r - 15)}–${mmss(r + 15)}`, u] : [mmss(r), u];
  }
  /* Segundos de un paso, para el dibujo y el total (sin marca se usan ritmos normales) */
  function segundos(p, dep, t) {
    if (p.dt === "time") return p.dv; if (dep === "Ride") return p.dv / 8;
    const R = ritmos(dep, t || (dep === "Swim" ? 120 : 3000)), r = p.tt === "ritx" ? (ps(p.ta) + (ps(p.tb) || ps(p.ta))) / 2 : R[p.ta] || (dep === "Swim" ? R.A : R.E);
    return p.dv / (dep === "Swim" ? 100 : 1000) * r;
  }
  const FUERZA = { E: .28, S: .28, A: .45, M: .55, T: .75, C: .75, I: .9, F: .88, R: 1, V: 1 };
  const fuerza = p => p.tt === "rit" ? FUERZA[p.ta] : p.tt === "ritx" ? .8 : p.tt === "zw" ? Math.min(1, p.ta / 6) : p.tt === "ftp" ? Math.min(1, (+p.ta + (+p.tb || +p.ta)) / 250) : Math.min(1, p.ta / 5);
  const color = x => { const k = Math.max(0, Math.min(1, (x - .25) / .75)); return `rgb(${[91, 124, 153].map((v, i) => Math.round(v + ([255, 91, 31][i] - v) * k)).join(",")})`; };
  const REF = {
    Run: { k: "Your 10K", ayuda: 'What you could run today, flat out. Got a time at another distance? <a href="calculadora-ritmo-maraton">Convert it to a 10K here</a>.', falta: "Enter your 10K and you’ll see your time for each rep.", ph: "50:00", ls: "endurace-editor-ref-Run", mio: "m10k", lee: s => { const t = ps(s); return t && t < 100 ? t * 60 : t; }, ok: t => t >= 1500 && t <= 6000, pide: "Enter your 10K and get your own paces:", tabla: [35, 40, 45, 50, 55, 60, 65, 70].map(m => m * 60), ver: mmss, col: "10K" },
    Swim: { k: "Your pace per 100 m", ayuda: "The one you could hold for 1,500 m non-stop.", falta: "Enter your pace per 100 m and you’ll see your time for each rep.", ph: "2:00", ls: "endurace-editor-ref-Swim", mio: "nado", lee: ps, ok: t => t >= 60 && t <= 300, pide: "Enter your pace per 100 m and get your own times:", tabla: [80, 90, 100, 110, 120, 130, 140, 150], ver: mmss, col: "Per 100 m" },
    Ride: { k: "Your FTP, in watts", ayuda: "Don’t know it? Do the zones by feel.", falta: "Enter your FTP and you’ll see your watts for each step.", ph: "220", ls: "endurace-grupo-ftp", mio: "ftp", lee: s => parseInt(s, 10) || 0, ok: t => t >= 80 && t <= 500, pide: "Enter your FTP and get your own watts:", tabla: [150, 180, 210, 240, 270, 300, 330], ver: v => v + " W", col: "FTP" },
  };
  const enlace = x => `${location.origin}${EN ? "/en" : ""}/grupo#${codifica(x)}`;
  const cita = x => [x.fecha ? larga(x.fecha) + (x.hora ? `, at ${x.hora.replace(/^0/, "")}` : "") : "", x.sitio].filter(Boolean).join(" · ");
  /* El mensaje para WhatsApp */
  const mensaje = x => [x.nombre, cita(x), "", REF[x.dep].pide].filter((l, i) => l || i === 2).join("\n");
  async function comparte(x, avisa, via) {
    const url = enlace(x), txt = mensaje(x); Mide("grupo_comparte", { deporte: x.dep, desde: via });
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ text: txt, url }); } catch (e) {} return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(txt + "\n" + url), "_blank", "noopener"); if (avisa) avisa("WhatsApp has opened in another tab. If you don’t use it here, copy the link.");
  }
  window.Grupo = { codifica, descodifica, ritmos, tuyo, enlace, mensaje, comparte };

  /* ================================================ En el editor (entrenos.html) */
  const btn = $("#ed-grupo");
  if (btn && window.EditorLab) {
    const ED = EditorLab, caja = $("#ed-grupo-c"), hora = $("#ed-gr-hora"), sitio = $("#ed-gr-sitio"), aviso = $("#ed-gr-aviso"), msg = $("#ed-gr-msg");
    const antes = store.get("endurace-grupo", {}); hora.value = antes.hora || ""; sitio.value = antes.sitio || "";
    const actual = () => { const w = ED.actual(); return { dep: w.dep, pasos: w.pasos, nombre: (w.nombre || "").trim() || "Group workout", fecha: w.fecha, hora: hora.value, sitio: sitio.value.trim() }; };
    const plano = w => w.pasos.flatMap(b => b.k === "rep" ? b.pasos : [b]);
    const pinta = () => { const x = actual(); store.set("endurace-grupo", { hora: x.hora, sitio: x.sitio }); $("#ed-gr-ver").href = enlace(x).replace(location.origin, "");
      aviso.innerHTML = (x.fecha ? `For <b>${esc(larga(x.fecha).replace(/^./, c => EN ? c : c.toLowerCase()))}</b>, the day you set above.` : "") + (plano(x).some(p => p.tt === "ritx") ? " <b>Careful:</b> some steps have an exact pace, so everyone will see the same one. Change them to “Threshold”, “Long reps”… and each person will see their own." : ""); };
    btn.addEventListener("click", () => { const a = caja.hidden; if (a && !ED.actual().pasos.length) { $("#ed-msg").textContent = "Add at least one step."; return; } caja.hidden = !a; btn.setAttribute("aria-expanded", String(a)); if (a) { pinta(); caja.scrollIntoView({ behavior: "smooth", block: "nearest" }); } });
    [hora, sitio].forEach(i => i.addEventListener("input", pinta)); document.addEventListener("endurace-editor", () => { if (!caja.hidden) pinta(); });
    const listo = () => { if (ED.actual().pasos.length) return true; msg.textContent = "Add at least one step."; return false; };
    $("#ed-gr-enviar").addEventListener("click", () => { if (listo()) comparte(actual(), t => { msg.textContent = t; }, "editor"); });
    $("#ed-gr-copiar").addEventListener("click", async () => { if (!listo()) return; const x = actual(), t = mensaje(x) + "\n" + enlace(x); Mide("grupo_comparte", { deporte: x.dep, desde: "copiar" });
      try { await navigator.clipboard.writeText(t); msg.textContent = "Copied with the message. Paste it into your group."; } catch (e) { msg.textContent = enlace(x); } });
    /* «Mandarlo a mi reloj» desde la página del grupo: entrenos?g=… */
    const g = descodifica(new URLSearchParams(location.search).get("g"));
    if (g) {
      const P = plano(g), hay = l => P.some(p => p.tt === "rit" && l.includes(p.ta)), f = P.reduce((m, p) => p.tt === "ftp" ? Math.max(m, +p.tb || +p.ta) : m, 0), hoy = iso(new Date());
      const tipo = { Run: hay("R") ? "cortas" : hay("I") ? "largas" : hay("T") ? "umbral" : hay("M") ? "largo" : P.some(p => p.tipo === "andar") ? "empezar" : "suave", Swim: hay("FV") ? "veloc" : hay("C") ? "css" : P.some(p => p.tipo === "tec") ? "tecnica" : "aerob", Ride: f > 105 ? "vo2" : f > 90 ? "umbral" : f > 75 ? "tempo" : "resist" }[g.dep];
      const ref = store.get(REF[g.dep].ls, ""), min = Math.round(g.pasos.reduce((a, b) => a + (b.k === "rep" ? b.n * b.pasos.reduce((x, p) => x + segundos(p, g.dep, REF[g.dep].lee(ref)), 0) : segundos(b, g.dep, REF[g.dep].lee(ref))), 0) / 300) * 5;
      ED.abrirEnEditor({ dep: g.dep, tipo, min: Math.max(20, Math.min(180, min)), nivel: 1, nombre: g.nombre || "Group workout", fecha: g.fecha >= hoy ? g.fecha : hoy, pasos: g.pasos, propio: true });
      history.replaceState(null, "", location.pathname + "#crear");
      $("#ed-msg").textContent = "This is your group’s workout, with your own paces. Send it to your watch with the button above.";
      setTimeout(() => { const s = $("#ed-sum"); if (s) s.closest(".ed-card").scrollIntoView({ behavior: "smooth", block: "center" }); }, 350);
    }
  }

  /* ================================================ La página que recibe el grupo (grupo.html) */
  const pag = $("#gr"); if (!pag) return;
  const EJ = { dep: "Run", nombre: "6 × 800 m", fecha: "", hora: "", sitio: "", pasos: descodifica("s=c900sE_6.t800mI.r120sE_k600sE").pasos };
  let X = null, propio = false, medido = false;
  const inp = $("#gr-ref"), marca = () => { const t = REF[X.dep].lee(inp.value); return REF[X.dep].ok(t) ? t : 0; };
  const MIS = (() => { try { const k = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k)), v = k && JSON.parse(localStorage.getItem(k)); return v.user.user_metadata.perfil || {}; } catch (e) { return {}; } })();

  function carga() {
    const g = descodifica(location.hash); propio = !!g; X = g || EJ;
    $("#gr-intro").hidden = propio; $("#gr-cab").hidden = !propio; $("#gr-mal").hidden = propio || !/[#&]s=/.test(location.hash);
    if (propio) {
      const n = X.nombre || "Group workout"; $("#gr-nombre").textContent = n.toLocaleUpperCase(LOC);   /* no se pone en el título: la analítica lo leería */
      $("#gr-cuando").textContent = X.fecha ? (larga(X.fecha) + (X.hora ? " · " + X.hora.replace(/^0/, "") : "")).toLocaleUpperCase(LOC) : "GROUP WORKOUT";
      $("#gr-donde").textContent = X.sitio; $("#gr-donde").hidden = !X.sitio;
    }
    const R = REF[X.dep]; $("#gr-ref-k").textContent = R.k; $("#gr-ref-h").innerHTML = R.ayuda; inp.placeholder = R.ph; inp.value = store.get(R.ls, "") || MIS[R.mio] || (propio ? "" : R.ph);
    pinta(); if (propio) Mide("grupo_abre", { deporte: X.dep });
  }
  function pinta() {
    const t = marca(), dep = X.dep, R = REF[dep], planos = X.pasos.flatMap(b => b.k === "rep" ? Array.from({ length: b.n }, () => b.pasos).flat() : [b]);
    const seg = p => segundos(p, dep, t), tot = planos.reduce((a, p) => a + seg(p), 0), m = Math.round(tot / 60);
    $("#gr-tot").textContent = `${t || dep === "Ride" || planos.every(p => p.dt === "time") ? "" : "about "}${m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : m + " min"}`;
    $("#gr-bar").innerHTML = planos.map(p => { const x = fuerza(p); return `<i style="flex:${seg(p) / tot};height:${Math.round(20 + x * 80)}%;background:${color(x)}"></i>`; }).join("");
    const li = p => { const [a, b] = tuyo(p, dep, t), x = fuerza(p); return `<li style="--c:${color(x)}"><b>${cuanto(p, dep)}</b><span>${NOM[p.tipo]}${p.tt === "rit" && p.tipo !== "rec" ? `<small>${ESF[p.ta]}</small>` : ""}</span><em>${a ? `<strong>${a}</strong> ` : ""}${p.tt === "rit" && !t && p.tipo !== "rec" ? "" : `<small>${b}</small>`}</em></li>`; };
    $("#gr-list").innerHTML = X.pasos.map(b => b.k === "rep" ? `<li class="gr-rep"><p>${b.n} times</p><ol>${b.pasos.map(li).join("")}</ol></li>` : li(b)).join("");
    $("#gr-falta").textContent = inp.value.trim() && !t ? `Write it like this: ${R.ph}` : t ? "" : R.falta; pag.classList.toggle("sin", !t);
    $("#gr-reloj").href = "entrenos?g=" + encodeURIComponent(codifica(X)) + "#crear";
    tabla(t);
  }
  /* Los tiempos de todos, para hacer grupos */
  function tabla(t) {
    const dep = X.dep, R = REF[dep], todos = X.pasos.flatMap(b => b.k === "rep" ? b.pasos : [b]), suyo = p => p.tt === "rit" || p.tt === "ftp" || p.tt === "zw", vis = {};
    let L = todos.filter(p => p.tipo === "trab" && suyo(p)); if (!L.length) L = todos.filter(p => ["rodaje", "tec", "correr"].includes(p.tipo) && suyo(p));
    L = L.filter(p => { const k = p.dt + (p.dt === "dist" ? p.dv : "") + p.tt + p.ta + p.tb; return vis[k] ? false : vis[k] = 1; }).slice(0, 3);
    $("#gr-tabla").hidden = !L.length; if (!L.length) return;
    const filas = R.tabla.slice(); if (t && !filas.includes(t)) filas.push(t); filas.sort((a, b) => a - b);
    const corre = p => p.dt === "dist" && p.dv <= 5000 && p.tt === "rit";
    $("#gr-t").innerHTML = `<thead><tr><th>${R.col}</th>${L.map(p => `<th>${corre(p) ? cuanto(p, dep) : { E: "Easy", M: "Marathon", T: "Threshold", I: "5K pace", R: "Fast", S: "Easy", A: "Aerobic", C: "Threshold", F: "Fast", V: "All out" }[p.ta] || tuyo(p, dep, 0)[0]}</th>`).join("")}</tr></thead><tbody>${filas.map(v => `<tr${v === t ? ' class="yo"' : ""}><td>${R.ver(v)}${v === t ? " <small>you</small>" : ""}</td>${L.map(p => { const [a, b] = tuyo(p, dep, v); return `<td><b>${a}</b>${dep === "Ride" ? "" : ` <small>${b}</small>`}</td>`; }).join("")}</tr>`).join("")}</tbody>`;
  }
  inp.addEventListener("input", () => { const t = marca(); if (t) { store.set(REF[X.dep].ls, X.dep === "Ride" ? String(t) : mmss(t));   /* «50» se guarda como 50:00, que es lo que lee el editor */
      if (!medido) { medido = true; Mide("grupo_ritmo", { deporte: X.dep, enlace: propio }); } } pinta(); });
  inp.addEventListener("keydown", e => { if (e.key === "Enter") inp.blur(); });
  $("#gr-reloj").addEventListener("click", () => Mide("grupo_reloj", { deporte: X.dep }));
  $("#gr-pasa").addEventListener("click", () => comparte(X, t => { $("#gr-msg").textContent = t; }, "grupo"));
  addEventListener("hashchange", () => { if (/[#&]s=/.test(location.hash)) { carga(); scrollTo(0, 0); } });
  carga();
})();
