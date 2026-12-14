/* ENDURACE LAB · Compartir un entreno hecho como imagen (historia 1080×1920 o publicación 1080×1350).
   Compartir.abrir({ fecha, deporte, nombre, segundos, metros, fc_media, fc_max, potencia, desnivel, kcal,
                     plan: { nombre, minutos, desglose, barras: [{ f, x }] } | null, semana: { n, h } | null })
   La imagen se dibuja en el navegador; no se sube a ningún sitio. */
(() => {
  const EN = document.documentElement.lang === "en", L = (es, en) => EN ? en : es, LOC = EN ? "en-GB" : "es-ES";
  const O = "#ff5b1f", WH = "#f3f1ec", MU = "#8d8b86", BG = "#09090a", PANEL = "#17171a", OK = "#3fd17a";
  const HEAD = '"Archivo", Impact, sans-serif', BODY = '"Inter", Arial, sans-serif';
  const num = (v, d = 1) => Number(v).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const hms = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; };
  const fam = t => /SWIM/i.test(t) ? "swim" : /RUN/i.test(t) ? "run" : /CYCL|BIK|RIDE/i.test(t) ? "bike" : "otro";
  const DEPN = { run: L("CARRERA", "RUN"), bike: L("BICI", "RIDE"), swim: L("NATACIÓN", "SWIM"), otro: L("ENTRENO", "WORKOUT") };

  /* Lo que se enseña de un entreno */
  function datos(a) {
    const f = fam(a.deporte), s = +a.segundos || 0, m = +a.metros || 0;
    const hero = m > 0 ? (f === "swim" ? { v: Math.round(m).toLocaleString(LOC), u: "M" } : { v: num(m / 1000, m >= 100000 ? 0 : m >= 10000 ? 1 : 2), u: "KM" }) : { v: hms(s), u: "" };
    const st = [];
    if (m > 0) st.push([L("TIEMPO", "TIME"), hms(s)]);
    if (m > 0 && s > 0) {
      if (f === "run") st.push([L("RITMO MEDIO", "AVG PACE"), mmss(s / (m / 1000)) + " /km"]);
      else if (f === "swim") st.push([L("RITMO MEDIO", "AVG PACE"), mmss(s / (m / 100)) + " /100m"]);
      else st.push([L("VELOCIDAD", "SPEED"), num(m / s * 3.6, 1) + " km/h"]);
    }
    if (a.fc_media) st.push([L("PULSO MEDIO", "AVG HR"), a.fc_media + " " + L("ppm", "bpm")]);
    if (a.potencia) st.push([L("POTENCIA", "POWER"), a.potencia + " W"]);
    if (+a.desnivel >= 20) st.push([L("DESNIVEL", "ELEVATION"), "+" + Math.round(a.desnivel) + " m"]);
    if (a.fc_max) st.push([L("PULSO MÁX.", "MAX HR"), a.fc_max + " " + L("ppm", "bpm")]);
    if (a.kcal) st.push([L("CALORÍAS", "CALORIES"), Math.round(a.kcal) + " kcal"]);
    if (!m && s) st.unshift([L("TIEMPO", "TIME"), hms(s)]);
    return { f, hero, st: st.slice(0, 4) };
  }

  /* ---------- Dibujo ---------- */
  const carga = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function encaja(g, t, max, ancho, peso = 800, fam = HEAD) { let s = max; do { g.font = `${peso} ${s}px ${fam}`; s -= 4; } while (g.measureText(t).width > ancho && s > 20); return s + 4; }
  function lineas(g, t, ancho, max) {
    const w = String(t).split(/\s+/), out = []; let l = "";
    for (const p of w) { const n = l ? l + " " + p : p; if (g.measureText(n).width > ancho && l) { out.push(l); l = p; } else l = n; }
    if (l) out.push(l);
    if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s+\S*$/, "") + "…"; }
    return out;
  }
  async function dibujar(a, formato) {
    try { await Promise.all([document.fonts.load(`800 100px "Archivo"`), document.fonts.load(`600 30px "Inter"`), document.fonts.load(`700 30px "Inter"`)]); } catch (e) {}
    const W = 1080, H = formato === "post" ? 1350 : 1920, P = 84, post = H < 1500;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const d = datos(a);
    /* fondo */
    g.fillStyle = BG; g.fillRect(0, 0, W, H);
    const gr = g.createRadialGradient(W - 80, 120, 40, W - 80, 120, 900); gr.addColorStop(0, "rgba(255,91,31,.38)"); gr.addColorStop(1, "rgba(255,91,31,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.textBaseline = "alphabetic";
    /* cabecera: logo y tu foto */
    let y = post ? 112 : 136;
    const logo = await carga("/logo.svg");
    if (logo) g.drawImage(logo, P, y - 50, 62, 62);
    g.font = `800 40px ${HEAD}`; g.fillStyle = WH; const lx = P + (logo ? 80 : 0); g.fillText("ENDURACE", lx, y); const w1 = g.measureText("ENDURACE").width; g.fillStyle = O; g.fillText("_LAB", lx + w1, y);
    let foto = null; try { const s = localStorage.getItem("endurace-foto"); if (s && /^data:image\//.test(s)) foto = await carga(s); } catch (e) {}
    if (foto) { const r = 44, cx = W - P - r, cy = y - 14; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip(); g.drawImage(foto, cx - r, cy - r, r * 2, r * 2); g.restore(); g.strokeStyle = O; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r + 3, 0, Math.PI * 2); g.stroke(); }
    /* fecha, deporte y nombre */
    y += post ? 110 : 150;
    const fecha = new Date(a.fecha + "T12:00:00").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
    g.font = `700 30px ${BODY}`; g.fillStyle = O; g.fillText(fecha + "  ·  " + DEPN[d.f], P, y);
    y += post ? 24 : 34;
    const tam = encaja(g, "X", post ? 76 : 92, 9e9);
    g.font = `800 ${tam}px ${HEAD}`; g.fillStyle = WH;
    const nl = lineas(g, (a.nombre || DEPN[d.f]).toUpperCase(), W - 2 * P, post ? 1 : 2);
    nl.forEach(l => { y += tam * .98; g.fillText(l, P, y); });
    /* número grande */
    y += post ? 40 : 70;
    const hs = encaja(g, d.hero.v, post ? 190 : 300, W - 2 * P - (d.hero.u ? 190 : 0));
    y += hs * .82; g.fillStyle = WH; g.fillText(d.hero.v, P - 6, y);
    if (d.hero.u) { const hw = g.measureText(d.hero.v).width; g.font = `800 ${Math.round(hs * .32)}px ${HEAD}`; g.fillStyle = O; g.fillText(d.hero.u, P + hw + 18, y); }
    /* tarjetas */
    y += post ? 50 : 84;
    const cw = (W - 2 * P - 24) / 2, ch = post ? 128 : 176;
    d.st.forEach(([k, v], i) => {
      const x = P + (i % 2) * (cw + 24), yy = y + Math.floor(i / 2) * (ch + (post ? 18 : 24));
      g.fillStyle = PANEL; rr(g, x, yy, cw, ch, 30); g.fill(); g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 2; g.stroke();
      g.font = `700 24px ${BODY}`; g.fillStyle = MU; g.fillText(k, x + 32, yy + (post ? 48 : 54));
      encaja(g, v, post ? 56 : 70, cw - 64); g.fillStyle = WH; g.fillText(v, x + 32, yy + (post ? 104 : 138));
    });
    y += Math.ceil(d.st.length / 2) * (ch + (post ? 18 : 24)) - (post ? 0 : 0);
    /* plan cumplido o tu semana */
    const pl = a.plan;
    if (pl && (!post || true)) {
      y += post ? 4 : 16;
      const bh = pl.barras && pl.barras.length ? (post ? 60 : 110) : 0, alto = 104 + (pl.desglose && !post ? 40 : 0) + (bh ? 24 + bh : 0) + 30;
      g.fillStyle = PANEL; rr(g, P, y, W - 2 * P, alto, 30); g.fill(); g.strokeStyle = "rgba(63,209,122,.35)"; g.lineWidth = 2; g.stroke();
      const pct = pl.minutos && a.segundos ? Math.round(a.segundos / 60 / pl.minutos * 100) : null;
      g.font = `800 34px ${HEAD}`; g.fillStyle = OK; g.fillText("✓ " + L("PLAN CUMPLIDO", "PLAN DONE") + (pct ? `  ·  ${pct} %` : ""), P + 32, y + 62);
      g.font = `600 28px ${BODY}`; g.fillStyle = WH; g.fillText(lineas(g, L("Previsto: ", "Planned: ") + (pl.nombre || ""), W - 2 * P - 64, 1)[0] || "", P + 32, y + 104);
      let by = y + 104;
      if (pl.desglose && !post) { g.font = `500 24px ${BODY}`; g.fillStyle = MU; g.fillText(lineas(g, pl.desglose, W - 2 * P - 64, 1)[0] || "", P + 32, by + 40); by += 40; }
      if (bh) {
        const x0 = P + 32, ancho = W - 2 * P - 64, base = by + 24 + bh; let x = x0;
        pl.barras.forEach(b => { const w = Math.max(3, b.f * ancho - 4), h = Math.max(10, b.x * bh); const t = Math.max(0, Math.min(1, (b.x - .25) / .75));
          g.fillStyle = `rgb(${Math.round(91 + (255 - 91) * t)},${Math.round(124 + (91 - 124) * t)},${Math.round(153 + (31 - 153) * t)})`; rr(g, x, base - h, w, h, Math.min(6, w / 2)); g.fill(); x += b.f * ancho; });
      }
      y += alto;
    } else if (a.semana && a.semana.n) {
      y += post ? 4 : 16;
      g.fillStyle = PANEL; rr(g, P, y, W - 2 * P, 120, 30); g.fill();
      g.font = `700 24px ${BODY}`; g.fillStyle = MU; g.fillText(L("ESTA SEMANA", "THIS WEEK"), P + 32, y + 50);
      g.font = `800 40px ${HEAD}`; g.fillStyle = WH; g.fillText(`${a.semana.n} ${a.semana.n === 1 ? L("entreno", "workout") : L("entrenos", "workouts")} · ${a.semana.h}`, P + 32, y + 98);
      y += 120;
    }
    /* pie con la marca */
    const fy = H - (post ? 70 : 130);
    g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 2; g.beginPath(); g.moveTo(P, fy - (post ? 92 : 120)); g.lineTo(W - P, fy - (post ? 92 : 120)); g.stroke();
    g.font = `600 ${post ? 26 : 30}px ${BODY}`; g.fillStyle = MU; g.fillText(L("Planes gratis directo a tu reloj y el análisis de tus datos", "Free plans straight to your watch and analysis of your data"), P, fy - (post ? 50 : 64));
    g.font = `800 54px ${HEAD}`; g.fillStyle = O; g.fillText("ENDURACE-LAB.COM", P, fy + 6);
    return c;
  }

  /* ---------- Ventana ---------- */
  let dlg = null, actual = null, formato = "story", lienzo = null;
  function montar() {
    if (dlg) return;
    const st = document.createElement("style");
    st.textContent = `.sh-dlg{position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:rgba(0,0,0,.78);padding:16px}.sh-dlg[hidden]{display:none}
.sh-box{width:min(460px,100%);max-height:calc(100dvh - 32px);overflow:auto;background:#121214;border:1px solid rgba(255,255,255,.14);border-radius:22px;padding:18px;display:grid;gap:14px;color:#f3f1ec;font-family:Inter,system-ui,sans-serif}
.sh-top{display:flex;align-items:center;gap:10px}.sh-top b{flex:1;font:800 1.1rem Archivo,Impact,sans-serif;text-transform:uppercase}
.sh-x{width:38px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:none;color:inherit;font-size:1.1rem;cursor:pointer}
.sh-seg{display:flex;border:1px solid rgba(255,255,255,.14);border-radius:999px;overflow:hidden}.sh-seg button{flex:1;padding:9px;border:0;background:none;color:#8d8b86;font:600 .85rem Inter,sans-serif;cursor:pointer}.sh-seg button[aria-pressed="true"]{background:#ff5b1f;color:#140803}
.sh-img{display:grid;place-items:center;min-height:200px;background:#09090a;border-radius:14px;overflow:hidden}.sh-img img{display:block;width:100%;height:auto;max-height:58dvh;object-fit:contain}
.sh-acc{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sh-acc button{padding:13px;border-radius:999px;font:600 .92rem Inter,sans-serif;cursor:pointer;border:1px solid rgba(255,255,255,.16);background:none;color:#f3f1ec}.sh-acc .o{background:#ff5b1f;border-color:#ff5b1f;color:#0b0b0b}
.sh-msg{margin:0;font-size:.85rem;color:#8d8b86;min-height:1.2em}`;
    document.head.appendChild(st);
    dlg = document.createElement("div"); dlg.className = "sh-dlg"; dlg.hidden = true; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", L("Compartir entreno", "Share workout"));
    dlg.innerHTML = `<div class="sh-box"><div class="sh-top"><b>${L("Comparte tu entreno", "Share your workout")}</b><button type="button" class="sh-x" data-sh="x" aria-label="${L("Cerrar", "Close")}">✕</button></div>
      <div class="sh-seg" role="group" aria-label="${L("Formato", "Format")}"><button type="button" data-fmt="story" aria-pressed="true">${L("Historia", "Story")}</button><button type="button" data-fmt="post" aria-pressed="false">${L("Publicación", "Post")}</button></div>
      <div class="sh-img"><img alt="${L("Imagen de tu entreno para compartir", "Image of your workout to share")}"></div>
      <div class="sh-acc"><button type="button" class="o" data-sh="share">${L("Compartir ↗", "Share ↗")}</button><button type="button" data-sh="dl">${L("Descargar", "Download")}</button></div>
      <p class="sh-msg" aria-live="polite"></p></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", async e => {
      if (e.target === dlg || e.target.closest('[data-sh="x"]')) { cerrar(); return; }
      const f = e.target.closest("[data-fmt]"); if (f) { formato = f.dataset.fmt; pintar(); return; }
      if (e.target.closest('[data-sh="dl"]')) { descargar(); return; }
      if (e.target.closest('[data-sh="share"]')) compartir();
    });
    document.addEventListener("keydown", e => { if (!dlg.hidden && e.key === "Escape") cerrar(); });
  }
  const nombreArchivo = () => `entreno-${actual.fecha}-endurace-lab.png`;
  const blob = () => new Promise(r => lienzo.toBlob(r, "image/png"));
  async function pintar() {
    dlg.querySelectorAll("[data-fmt]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.fmt === formato)));
    const img = dlg.querySelector(".sh-img img"); img.style.opacity = ".4";
    lienzo = await dibujar(actual, formato);
    img.src = lienzo.toDataURL("image/png"); img.style.opacity = "1";
  }
  async function descargar() {
    const b = await blob(), u = URL.createObjectURL(b), a = document.createElement("a");
    a.href = u; a.download = nombreArchivo(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    dlg.querySelector(".sh-msg").textContent = L("Imagen descargada ✓ Súbela a tu historia o a tu publicación.", "Image downloaded ✓ Post it to your story or feed.");
  }
  async function compartir() {
    const msg = dlg.querySelector(".sh-msg"), f = new File([await blob()], nombreArchivo(), { type: "image/png" });
    const texto = L("Mi entreno con ENDURACE LAB · Planes gratis directo a tu reloj: https://www.endurace-lab.com", "My workout with ENDURACE LAB · Free plans straight to your watch: https://www.endurace-lab.com/en/");
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: L("Mi entreno", "My workout"), text: texto }); } catch (e) {} return; }
    await descargar(); msg.textContent = L("Tu navegador no deja compartir imágenes directamente: la he descargado para que la subas tú.", "Your browser can't share images directly: I've downloaded it so you can post it.");
  }
  function cerrar() { dlg.hidden = true; document.body.style.overflow = ""; }
  async function abrir(a) {
    montar(); actual = a; dlg.hidden = false; document.body.style.overflow = "hidden"; dlg.querySelector(".sh-msg").textContent = "";
    await pintar(); dlg.querySelector('[data-sh="share"]').focus();
  }
  window.Compartir = { abrir, dibujar, datos };
})();
