/* ENDURACE LAB · Formulario de captación de un entrenador (/c/<slug>).
   Una pregunta por pantalla. Guarda las UTM de la URL, cuenta la visita y envía a la función «captacion»
   (Turnstile + honeypot + validación en el servidor). Página sin sesión: no usa cuenta.js. */
(() => {
  const C = window.ENDURACE_CUENTA || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const slug = ((location.pathname.match(/^\/c\/([a-z0-9-]{3,40})\/?$/) || [])[1] || new URLSearchParams(location.search).get("s") || "").toLowerCase();
  const LETRAS = "ABCDEFGH";

  /* Mismas opciones que la función «captacion» (el servidor solo acepta estas) */
  const P = [
    { k: "nombre", t: "text", q: "¿Cómo te llamas?", ph: "Nombre y apellidos", ac: "name", req: true },
    { k: "email", t: "email", q: "¿Cuál es tu email?", h: "Te mandaremos una copia de tu solicitud.", ph: "tu@email.com", ac: "email", req: true },
    { k: "contacto", t: "text", q: "Teléfono o Instagram", h: "Por donde prefieras que te escriban.", ph: "+34 600 000 000 o @tuusuario", ac: "tel", req: true },
    { k: "edad", t: "number", q: "¿Qué edad tienes?", ph: "Años", req: true },
    { k: "deporte", t: "op", q: "¿Cuál es tu deporte principal?", ops: ["Triatlón", "Running", "Trail", "Ciclismo", "Natación", "Otro"], req: true },
    { k: "objetivo", t: "area", q: "¿Cuál es tu objetivo?", h: "Por ejemplo: bajar de 45 minutos en 10K o acabar mi primer medio Ironman.", ph: "Escribe tu objetivo…", req: true, sub: true },
    { k: "experiencia", t: "op", q: "¿Cuánto tiempo llevas entrenando?", ops: ["Empiezo ahora", "Menos de 2 años", "De 2 a 5 años", "Más de 5 años"], req: true },
    { k: "horas", t: "op", q: "¿Cuántas horas puedes entrenar a la semana?", ops: ["Menos de 5 h", "De 5 a 8 h", "De 8 a 12 h", "Más de 12 h"], req: true },
    { k: "lesiones", t: "area", q: "¿Tienes alguna lesión o limitación?", h: "Opcional. Cualquier cosa que tu entrenador deba saber.", ph: "Escribe aquí o déjalo en blanco…" },
    { k: "presupuesto", t: "op", q: "¿Qué presupuesto tienes al mes para tu entrenamiento?", ops: ["Menos de 50 €", "De 50 a 100 €", "De 100 a 150 €", "Más de 150 €", "Prefiero hablarlo"], req: true },
    { k: "conocio", t: "op", q: "¿Cómo has llegado hasta aquí?", h: "Opcional.", ops: ["Instagram", "TikTok", "Recomendación", "Google", "Otro"] },
  ];
  const N = P.length, D = {};
  let i = -1, F = null, tsToken = "", tsId = null, enviando = false;

  /* UTM: se guardan al llegar (sobreviven a una recarga) */
  const UTM = (() => {
    const q = new URLSearchParams(location.search), u = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(k => { const v = q.get(k); if (v) u[k] = v.slice(0, 100); });
    const k = "cf-utm-" + slug;
    try { if (Object.keys(u).length) sessionStorage.setItem(k, JSON.stringify(u)); else return JSON.parse(sessionStorage.getItem(k) || "{}"); } catch (e) {}
    return u;
  })();

  async function api(accion, extra) {
    if (window.CF_API) return window.CF_API(accion, extra);   /* pruebas locales */
    const r = await fetch(`${C.url}/functions/v1/${C.captacion || "captacion"}`, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: C.key || "", Authorization: `Bearer ${C.key || ""}` },
      body: JSON.stringify({ accion, slug, ...extra }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Algo ha fallado. Inténtalo de nuevo en un momento.");
    return d;
  }

  const form = $("cf");
  const barra = () => { $("cf-prog").style.width = i < 0 ? "0%" : Math.min(100, ((i + 1) / (N + 2)) * 100) + "%"; };
  function pie() {
    $("cf-pie").hidden = i < 0 || i > N;
    $("cf-atras").disabled = i <= 0;
    $("cf-sig").disabled = i >= N;
  }

  function campo(p) {
    const v = D[p.k] ?? "";
    if (p.t === "op") return `<div class="cf-ops" role="group" aria-label="${esc(p.q)}">${p.ops.map((o, n) => `<button type="button" class="cf-op" data-op="${esc(o)}" aria-pressed="${v === o}"><b>${LETRAS[n]}</b>${esc(o)}</button>`).join("")}</div>`;
    const sub = p.sub ? `<div class="cf-sub"><label>Prueba (si la tienes)<input class="cf-in" id="cf-prueba" maxlength="200" placeholder="Ej.: Maratón de Valencia" value="${esc(D.prueba || "")}"></label>
      <label>Fecha<input class="cf-in" id="cf-fecha" type="date" value="${esc(D.fecha_prueba || "")}"></label></div>` : "";
    if (p.t === "area") return `<textarea class="cf-in" id="cf-in" rows="3" maxlength="1000" placeholder="${esc(p.ph || "")}">${esc(v)}</textarea>${sub}`;
    const tipo = p.t === "number" ? `type="number" inputmode="numeric" min="10" max="100"` : p.t === "email" ? `type="email" inputmode="email"` : `type="text"`;
    return `<input class="cf-in" id="cf-in" ${tipo} maxlength="${p.t === "email" ? 254 : 120}" autocomplete="${p.ac || "off"}" placeholder="${esc(p.ph || "")}" value="${esc(v)}">`;
  }

  function pintar() {
    barra(); pie();
    let h;
    if (i < 0) {
      const t = F.titular || "Cuéntame tu objetivo y lo preparamos juntos";
      h = `<section class="cf-paso">${F.foto ? `<img class="cf-foto" src="${esc(F.foto)}" alt="">` : ""}
        <h1 class="cf-hero">${esc(t)}</h1>
        <p class="cf-intro">${esc(F.intro || `Responde unas preguntas rápidas y ${F.nombre} se pondrá en contacto contigo.`)}</p>
        <div class="cf-acc"><button type="button" class="cf-btn" data-sig>Empezar <span aria-hidden="true">→</span></button><span class="cf-tecla">Tardas unos 2 minutos</span></div></section>`;
    } else if (i < N) {
      const p = P[i];
      h = `<section class="cf-paso"><p class="cf-n">${i + 1} <span aria-hidden="true">→</span></p>
        <h2 class="cf-q"><label for="cf-in">${esc(p.q)}${p.req ? "" : ""}</label></h2>${p.h ? `<p class="cf-h">${esc(p.h)}</p>` : ""}
        ${campo(p)}
        <p class="cf-err" id="cf-err" role="alert"></p>
        <div class="cf-acc"><button type="button" class="cf-btn" data-sig>${!p.req && !D[p.k] ? "Saltar" : "OK"} <span aria-hidden="true">✓</span></button><span class="cf-tecla">${p.t === "area" ? "Pulsa Ctrl + Intro" : p.t === "op" ? `Pulsa ${LETRAS[0]}–${LETRAS[p.ops.length - 1]}` : "Pulsa Intro ↵"}</span></div></section>`;
    } else if (i === N) {
      h = `<section class="cf-paso"><p class="cf-n">Último paso</p>
        <h2 class="cf-q">Ya casi está</h2><p class="cf-h">Revisa que tu email es correcto: <b>${esc(D.email || "")}</b></p>
        <label class="cf-ok"><input type="checkbox" id="cf-priv"> <span>He leído la <a href="/privacidad#captacion" target="_blank" rel="noopener">política de privacidad</a> y acepto que ${esc(F.nombre)} y ENDURACE LAB, que los guarda por su encargo, traten mis datos para responder a mi solicitud, incluidos los datos de salud que haya indicado (lesiones o limitaciones).</span></label>
        <div class="cf-ts" id="cf-ts"></div>
        <p class="cf-err" id="cf-err" role="alert"></p>
        <div class="cf-acc"><button type="submit" class="cf-btn" id="cf-enviar">Enviar solicitud <span aria-hidden="true">→</span></button></div></section>`;
    } else {
      h = `<section class="cf-paso cf-fin"><h1 class="cf-hero">¡Gracias, <em>${esc(String(D.nombre || "").split(" ")[0])}</em>!</h1>
        <p class="cf-intro">${esc(F.nombre)} ha recibido tu solicitud y se pondrá en contacto contigo pronto. Te hemos mandado una copia a ${esc(D.email || "tu email")}.</p></section>`;
    }
    const hp = form.querySelector(".cf-hp");
    form.innerHTML = ""; form.appendChild(hp); form.insertAdjacentHTML("beforeend", h);
    const inp = $("cf-in"); if (inp && matchMedia("(hover:hover)").matches) inp.focus();
    if (i === N) turnstile();
  }

  function leer() {
    if (i < 0 || i >= N) return true;
    const p = P[i], err = $("cf-err"), inp = $("cf-in");
    if (inp) D[p.k] = inp.value.trim();
    if (p.sub) { D.prueba = ($("cf-prueba").value || "").trim(); D.fecha_prueba = $("cf-fecha").value || ""; }
    const v = D[p.k] || "", mal = m => { err.textContent = m; if (inp) inp.focus(); return false; };
    if (p.req && !v) return mal(p.t === "op" ? "Elige una opción." : "Este campo es obligatorio.");
    if (p.k === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return mal("Revisa tu email.");
    if (p.k === "nombre" && v.length < 2) return mal("Escribe tu nombre.");
    if (p.k === "contacto" && v.length < 3) return mal("Déjanos un teléfono o tu Instagram.");
    if (p.k === "edad" && !(Number.isInteger(+v) && +v >= 10 && +v <= 100)) return mal("Escribe tu edad en años.");
    return true;
  }
  const ir = n => { i = Math.max(-1, Math.min(N + 1, n)); pintar(); scrollTo(0, 0); };
  const sig = () => { if (leer()) ir(i + 1); };

  /* Turnstile (Cloudflare): solo en el último paso */
  function turnstile() {
    const k = C.turnstile; if (!k) return;
    const render = () => { tsToken = ""; tsId = window.turnstile.render("#cf-ts", { sitekey: k, theme: "dark", language: "es", callback: t => { tsToken = t; }, "expired-callback": () => { tsToken = ""; } }); };
    if (window.turnstile) return render();
    window.cfTs = render;
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=cfTs&render=explicit"; s.async = true; document.head.appendChild(s);
  }

  async function enviar() {
    if (enviando) return;
    const err = $("cf-err"), b = $("cf-enviar");
    if (!$("cf-priv").checked) { err.textContent = "Marca la casilla para poder enviar tu solicitud."; return; }
    if (C.turnstile && !tsToken) { err.textContent = "Espera un segundo a la comprobación antispam y vuelve a intentarlo."; return; }
    enviando = true; b.disabled = true; b.firstChild.textContent = "Enviando… "; err.textContent = "";
    try {
      await api("enviar", { datos: D, utm: UTM, referrer: document.referrer.slice(0, 300), token: tsToken, web: $("cf-web").value, privacidad: true });
      try { sessionStorage.removeItem("cf-utm-" + slug); } catch (e) {}
      ir(N + 1);
    } catch (e) {
      err.textContent = e.message; b.disabled = false; b.firstChild.textContent = "Enviar solicitud ";
      if (window.turnstile && tsId != null) { window.turnstile.reset(tsId); tsToken = ""; }
    } finally { enviando = false; }
  }

  form.addEventListener("click", e => {
    if (e.target.closest("[data-sig]")) { sig(); return; }
    const o = e.target.closest("[data-op]"); if (!o) return;
    D[P[i].k] = D[P[i].k] === o.dataset.op && !P[i].req ? "" : o.dataset.op;
    form.querySelectorAll("[data-op]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.op === D[P[i].k])));
    if (D[P[i].k]) setTimeout(sig, 260);
  });
  form.addEventListener("submit", e => { e.preventDefault(); if (i === N) enviar(); });
  document.addEventListener("keydown", e => {
    if (i < -1 || i > N || !F) return;
    const enTexto = e.target.tagName === "TEXTAREA";
    if (e.key === "Enter" && (!enTexto || e.ctrlKey || e.metaKey) && e.target.type !== "checkbox" && !(e.target.tagName === "A")) {
      if (i === N) { e.preventDefault(); enviar(); return; }
      if (e.target.tagName === "BUTTON" && e.target.dataset.op) return;
      e.preventDefault(); sig(); return;
    }
    if (i >= 0 && i < N && P[i].t === "op" && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== "INPUT" && !enTexto) {
      const n = LETRAS.indexOf(e.key.toUpperCase()); const b = form.querySelectorAll("[data-op]")[n];
      if (n >= 0 && b) { e.preventDefault(); b.click(); }
    }
  });
  $("cf-atras").addEventListener("click", () => { if (i > 0) { leer(); ir(i - 1); } });
  $("cf-sig").addEventListener("click", sig);

  async function arrancar() {
    if (!slug) { form.innerHTML = `<section class="cf-paso"><h1 class="cf-hero">Formulario <em>no encontrado</em></h1><p class="cf-intro">Revisa el enlace que te han pasado.</p></section>`; return; }
    try { F = await api("config", {}); }
    catch (e) { form.innerHTML = `<section class="cf-paso"><h1 class="cf-hero">Formulario <em>no disponible</em></h1><p class="cf-intro">${esc(e.message)}</p></section>`; return; }
    document.title = `${F.nombre} · Solicitud de entrenamiento`;
    $("cf-coach").innerHTML = `${F.foto ? `<img src="${esc(F.foto)}" alt="">` : ""}<span>${esc(F.nombre)}</span>`;
    try { if (!sessionStorage.getItem("cf-visto-" + slug)) { sessionStorage.setItem("cf-visto-" + slug, "1"); api("visita", { origen: UTM.utm_source || (document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "directo") }).catch(() => {}); } } catch (e) {}
    ir(-1);
  }
  arrancar();
})();
