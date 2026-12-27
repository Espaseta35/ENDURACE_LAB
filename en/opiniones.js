/* ENDURACE LAB · Opiniones de usuarios.
   · [data-opiniones] (portada y LAB PRO): enseña las publicadas. Si no hay ninguna, no se ve nada.
   · Mi cuenta → Resumen: formulario «Tu opinión», solo con sesión. Se abre directo con mi-cuenta#opinion.
   Tabla «opiniones» (cada persona, solo la suya). Joan las revisa a mano antes de que salgan. */
(() => {
  const C = window.ENDURACE_CUENTA || {}, EN = document.documentElement.lang === "en", LOC = EN ? "en-GB" : "en-GB";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const estilo = () => { if (document.getElementById("op-css")) return; const l = document.createElement("link"); l.id = "op-css"; l.rel = "stylesheet"; l.href = "/opiniones.css?v=1"; document.head.append(l); };
  const mes = m => /^\d{4}-\d{2}$/.test(m || "") ? new Date(m + "-15T12:00:00").toLocaleDateString(LOC, { month: "long", year: "numeric" }) : "";

  /* ---------- Las publicadas ---------- */
  async function publicas() {
    const k = "endurace-opiniones";
    try { const g = JSON.parse(sessionStorage.getItem(k)); if (Array.isArray(g)) return g; } catch (e) {}
    let L = [];
    try { const r = await fetch(`${C.url}/rest/v1/rpc/opiniones_publicas`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json" }, body: "{}" }); if (r.ok) L = await r.json(); } catch (e) {}
    if (!Array.isArray(L)) L = [];
    try { sessionStorage.setItem(k, JSON.stringify(L)); } catch (e) {}
    return L;
  }
  async function pintar(caja) {
    const L = await publicas(); if (!L.length) return;
    estilo();
    caja.innerHTML = `<section class="section section-dark op"><div class="container">
      <div class="section-heading"><p class="eyebrow">REVIEWS</p><h2>WHAT <span class="orange">PEOPLE SAY</span></h2></div>
      <div class="op-l n${Math.min(3, L.length)}">${L.slice(0, 6).map(o => `<figure><blockquote>${esc(o.texto)}</blockquote><figcaption><b>${esc(o.nombre)}</b><span>${[o.deporte ? esc(o.deporte) : "", mes(o.desde) ? (o.deporte ? `member since ${mes(o.desde)}` : `Member since ${mes(o.desde)}`) : ""].filter(Boolean).join(" · ")}</span></figcaption></figure>`).join("")}</div>
      <p class="op-n">Only people with an account can leave a review. I read them all before publishing and I publish the critical ones too: I only leave out insults, advertising and personal data.</p>
    </div></section>`;
  }
  const cajas = document.querySelectorAll("[data-opiniones]");
  if (cajas.length && C.url) {
    if (!("IntersectionObserver" in window)) cajas.forEach(pintar);
    else { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); pintar(e.target); } }), { rootMargin: "900px" }); cajas.forEach(c => io.observe(c)); }
  }

  /* ---------- La tuya, en Mi cuenta ---------- */
  const panel = document.getElementById("dp-resumen"), dash = document.getElementById("acc-dash");
  const pedida = /(^|[#&?])opinion\b/.test(location.hash + location.search) || window.__h0 === "opinion";
  if (!panel || !dash) return;
  let U = null, F = null, caja = null, montado = false;
  const sb = () => Cuenta.sb();
  const ESTADO = { pendiente: ["Waiting for review", "I'll read it and, if all is well, publish it in a few days."], publicada: ["Published", "Thank you. It helps other people decide."], descartada: ["Not published", "It has insults, advertising or personal data. You can change it or write to me at info@endurace-lab.com."] };

  function ficha(editar) {
    if (F && !editar) {
      const [t, d] = ESTADO[F.estado] || ESTADO.pendiente;
      caja.innerHTML = `<p class="eyebrow">YOUR REVIEW · ${t}</p><blockquote>${esc(F.texto)}</blockquote><p class="mute">${esc(F.nombre)}${F.deporte ? ` · ${esc(F.deporte)}` : ""}</p><p class="mute small">${d}</p>
        <div class="save-actions"><button type="button" class="button dash-ghost" data-op="cambiar">Change it</button><button type="button" class="button dash-ghost" data-op="borrar">Delete it</button></div><p class="acc-msg" id="op-msg" aria-live="polite"></p>`;
      return;
    }
    const p = (U.user_metadata && U.user_metadata.perfil) || {}, nom = F ? F.nombre : String(p.nombre || "").trim().split(/\s+/)[0] || "";
    caja.innerHTML = `<details${pedida || editar ? " open" : ""}><summary><b>Is ENDURACE LAB helping you?</b><span>Tell us in two sentences</span></summary>
      <form id="op-f" class="op-f"><label>Your review<textarea id="op-t" rows="4" minlength="20" maxlength="500" required placeholder="What you use, what has changed for you or what's missing">${esc(F ? F.texto : "")}</textarea></label>
        <div class="op-dos"><label>Name to show<input id="op-n" maxlength="40" minlength="2" required autocomplete="given-name" value="${esc(nom)}"></label><label><span>Your sport <small>(optional)</small></span><input id="op-d" maxlength="60" placeholder="E.g.: runner, training for my first half" value="${esc(F && F.deporte ? F.deporte : "")}"></label></div>
        <label class="consent"><input type="checkbox" id="op-ok" required> I agree to it being published on endurace-lab.com with that name. I can change or delete it whenever I want.</label>
        <div class="save-actions"><button class="button button-orange" type="submit">Send my review</button>${F ? `<button type="button" class="button dash-ghost" data-op="no">Cancel</button>` : ""}</div>
        <p class="mute small">Say what you really think, good or bad. It changes nothing in your account.</p><p class="acc-msg" id="op-msg" aria-live="polite"></p></form></details>`;
  }
  const di = t => { const m = document.getElementById("op-msg"); if (m) m.textContent = t; };
  async function enviar(e) {
    e.preventDefault(); const v = i => document.getElementById(i).value.trim(), d = { texto: v("op-t"), nombre: v("op-n"), deporte: v("op-d") || null };
    if (d.texto.length < 20) return di("Tell me a bit more: at least 20 characters.");
    if (d.nombre.length < 2) return di("Add the name you want to show.");
    if (!document.getElementById("op-ok").checked) return di("Tick the box so I can publish it.");
    di("Sending…");
    try {
      const c = await sb(), q = F ? c.from("opiniones").update(d).eq("user_id", U.id) : c.from("opiniones").insert(d), { data, error } = await q.select("nombre,deporte,texto,estado").single();
      if (error) throw error;
      F = data; ficha(); if (window.Medir) Medir("opinion_enviada");
    } catch (err) { console.error(err); di("Couldn't send it. Try again."); }
  }
  async function montar() {
    if (montado || dash.hidden || !window.Cuenta || !Cuenta.activo) return; montado = true;
    U = await Cuenta.usuario().catch(() => null); if (!U) { montado = false; return; }
    const { data, error } = await (await sb()).from("opiniones").select("nombre,deporte,texto,estado").eq("user_id", U.id).maybeSingle();
    if (error) return;                                             /* tabla aún sin crear: no se enseña nada */
    if (!data && !pedida && Date.now() - new Date(U.created_at) < 5 * 864e5) return;      /* recién llegado: todavía no toca preguntar */
    estilo(); F = data; caja = document.createElement("article"); caja.className = "dcard op-mia"; caja.id = "opinion"; panel.append(caja); ficha();
    caja.addEventListener("submit", enviar);
    caja.addEventListener("click", async e => {
      const b = e.target.closest("[data-op]"); if (!b) return;
      if (b.dataset.op === "cambiar") ficha(true); else if (b.dataset.op === "no") ficha();
      else if (confirm("Delete your review? It will also disappear from the website.")) { const { error } = await (await sb()).from("opiniones").delete().eq("user_id", U.id); if (error) return di("Couldn't delete it. Try again."); F = null; ficha(true); di("Deleted."); }
    });
    if (pedida) setTimeout(() => caja.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
  }
  montar(); new MutationObserver(montar).observe(dash, { attributes: true, attributeFilter: ["hidden"] });
})();
