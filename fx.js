/* ENDURACE LAB · efectos compartidos: aparición al hacer scroll, cinta en movimiento,
   instalación como app (PWA). Sin librerías. Respeta "reducir movimiento". */
(() => {
  /* Analítica sin cookies (Cloudflare Web Analytics). Pega aquí tu token para activarla.
     Instrucciones en _build/LEEME.txt. Mientras esté vacío, no se carga nada. */
  const ANALYTICS_TOKEN = "a4f668e10cdf4ac7b4e111178e42dc4a";
  if (ANALYTICS_TOKEN && location.protocol === "https:") {
    const s = document.createElement("script");
    s.defer = true; s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.setAttribute("data-cf-beacon", JSON.stringify({token: ANALYTICS_TOKEN}));
    document.head.appendChild(s);
  }

  /* Menú: «Entrar» pasa a «Mi cuenta» si este navegador ya tiene sesión iniciada (Supabase la guarda en localStorage) */
  try {
    if (Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k))) {
      const foto = localStorage.getItem("endurace-foto");
      document.querySelectorAll("[data-nav-cuenta]").forEach(a => {
        a.querySelector("span").textContent = document.documentElement.lang === "en" ? "My account" : "Mi cuenta";
        if (foto && /^data:image\//.test(foto)) { const svg = a.querySelector("svg"), img = new Image(); img.src = foto; img.alt = ""; img.className = "nav-avatar"; if (svg) svg.replaceWith(img); }
      });
    }
  } catch (e) {}

  /* Idioma: toda la web tiene versión en inglés en /en/ (salvo unas pocas páginas sueltas).
     Si has elegido inglés (o has entrado en una página en inglés), las páginas en español te llevan a su versión en inglés;
     así, al volver de Garmin, de un pago o de un enlace del correo, sigues en tu idioma. El botón ES/EN cambia la preferencia. */
  try {
    const EN = document.documentElement.lang === "en", ruta = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") || "/";
    const SIN_EN = /^\/(vacio|herramientas|404|(ritmo|planes|carreras|puertos)(\/.*)?)$/;  /* ritmo/, planes/, carreras/ y puertos/ solo están en español */
    const LSI = "endurace-idioma", pon = v => { try { localStorage.setItem(LSI, v); } catch (e) {} }, pref = (() => { try { return localStorage.getItem(LSI); } catch (e) { return null; } })();
    if (EN) pon("en");
    else if (pref === "en" && !SIN_EN.test(ruta) && !/[?&]lang=es/.test(location.search)) { location.replace("/en" + (ruta === "/" ? "/" : ruta) + location.search + location.hash); return; }
    const destino = EN ? (ruta.replace(/^\/en(\/|$)/, "/") || "/") : SIN_EN.test(ruta) ? "/en/" : "/en" + ruta;
    const nav = document.querySelector(".main-nav");
    if (nav && !nav.querySelector(".nav-lang")) {
      const a = document.createElement("a");
      a.className = "nav-lang"; a.href = destino + location.search + location.hash; a.hreflang = EN ? "es" : "en"; a.lang = EN ? "es" : "en";
      a.innerHTML = EN ? '<span aria-hidden="true">ES</span><span class="sr-only">Español</span>' : '<span aria-hidden="true">EN</span><span class="sr-only">English</span>';
      a.title = EN ? "Ver en español" : "View in English";
      a.addEventListener("click", () => pon(EN ? "es" : "en"));
      const login = nav.querySelector(".nav-login"); login ? nav.insertBefore(a, login) : nav.appendChild(a);
    }
  } catch (e) {}

  /* Con sesión iniciada, el menú de arriba es el de tu app: Hoy · Calendario · Entrenar · Progreso · Herramientas.
     Sin sesión no se toca nada. */
  try {
    const sesion = Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k)), nav = document.querySelector(".main-nav");
    if (sesion && nav && !nav.dataset.app) {
      nav.dataset.app = "1"; document.documentElement.classList.add("con-sesion");
      const EN = document.documentElement.lang === "en", P = EN ? "/en/" : "/", L = (es, en) => EN ? en : es;
      const ruta = location.pathname.replace(/^\/en(\/|$)/, "/").replace(/\.html$/, "") || "/";
      const actual = () => { const h = location.hash.slice(1);
        return ruta === "/hoy" ? "hoy" : ruta === "/entreno" ? "cal" : ruta === "/entrenos" ? (h === "cal" ? "cal" : "ent") : ruta === "/progreso" || (ruta === "/mi-cuenta" && h === "graficos") ? "pro" : /^\/(laboratorio|calculadora-|cuenta-atras)/.test(ruta) ? "her" : ""; };
      const I = { hoy: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        ent: '<path d="M4 18h3l3-12 4 16 3-8h3"/>', pro: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', her: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>' };
      const T = [["hoy", "hoy", L("Hoy", "Today")], ["cal", "entrenos#cal", L("Calendario", "Calendar")], ["ent", "entrenos#planes", L("Entrenar", "Train")], ["pro", "progreso", L("Progreso", "Progress")], ["her", "laboratorio", L("Herramientas", "Tools")]];
      const lang = nav.querySelector(".nav-lang"), foto = (() => { try { const f = localStorage.getItem("endurace-foto"); return f && /^data:image\//.test(f) ? f : ""; } catch (e) { return ""; } })();
      nav.innerHTML = T.map(([k, h, n]) => `<a class="ap-t" href="${P}${h}" data-ap="${k}" title="${n}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${I[k]}</svg><span>${n}</span></a>`).join("")
        + `<a class="nav-cta ap-add" href="${P}laboratorio#informe">${L("+ Añadir datos", "+ Add data")}</a>`
        + `<div class="ap-yo"><button type="button" aria-haspopup="true" aria-expanded="false" aria-label="${L("Tu cuenta", "Your account")}">${foto ? `<img class="nav-avatar" src="${foto}" alt="">` : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>`}<span>${L("Tú", "You")}</span></button>
          <div class="ap-menu">
            <a href="${P}mi-cuenta#datos">${L("Mis datos", "My data")}<small>${L("pulso, FTP, ritmos", "HR, FTP, paces")}</small></a>
            <a href="${P}entrenos#cal">${L("Objetivos", "Goals")}<small>${L("tus carreras, en el calendario", "your races, in the calendar")}</small></a>
            <a href="${P}mi-cuenta#historial">${L("Historial", "History")}<small>${L("tus informes", "your reports")}</small></a>
            <a href="${P}entrenos#reloj">${L("Conexiones", "Connections")}<small>Garmin · Intervals</small></a>
            <a href="${P}mi-cuenta#ajustes">${L("Ajustes", "Settings")}<small>${L("plan, entrenador, cuenta", "plan, coach, account")}</small></a>
            <a href="${P}mi-cuenta#resumen">${L("Mi cuenta", "My account")}</a>
            <hr><a href="${P}">${L("Web de ENDURACE LAB", "ENDURACE LAB website")}<small>blog, LAB PRO…</small></a>
            <a href="${P}blog">Blog</a><a href="${P}pro">LAB PRO</a>
            <hr><button type="button" class="ap-salir">${L("Cerrar sesión", "Log out")}</button>
          </div></div>`;
      if (lang) nav.insertBefore(lang, nav.querySelector(".ap-add"));
      const marca = () => { const k = actual(); nav.querySelectorAll("[data-ap]").forEach(a => a.dataset.ap === k ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); };
      marca(); addEventListener("hashchange", marca);
      const brand = document.querySelector(".site-header .brand"); if (brand) brand.href = P + "hoy";
      const yo = nav.querySelector(".ap-yo"), bt = yo.querySelector("button");
      bt.addEventListener("click", e => { e.stopPropagation(); const o = !yo.classList.contains("open"); yo.classList.toggle("open", o); bt.setAttribute("aria-expanded", String(o)); });
      document.addEventListener("click", e => { if (!yo.contains(e.target)) { yo.classList.remove("open"); bt.setAttribute("aria-expanded", "false"); } });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && yo.classList.contains("open")) { yo.classList.remove("open"); bt.setAttribute("aria-expanded", "false"); bt.focus(); } });
      yo.querySelector(".ap-salir").addEventListener("click", async () => {
        try { if (window.Cuenta && Cuenta.salir) await Cuenta.salir(); else Object.keys(localStorage).filter(k => /^sb-.+-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
        try { localStorage.removeItem("endurace-foto"); } catch (e) {}
        location.href = P;
      });
    }
  } catch (e) {}

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Aparición suave de bloques al entrar en pantalla */
  if (!reduce && "IntersectionObserver" in window) {
    const sel = ".section-heading,.method-card,.sport-link,.price-card,.service-card,.about-photo,.about-copy,.faq-list details,.mini-pred,.extras>div,.run-tools article,.final-cta-inner,.lab-report .block,.process article";
    const els = [...document.querySelectorAll(sel)].filter(el => el.getBoundingClientRect().top > innerHeight * .9);
    if (els.length) {
      document.documentElement.classList.add("fx");
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }), {rootMargin: "0px 0px -8% 0px", threshold: .08});
      els.forEach(el => {
        const sib = [...el.parentElement.children].filter(x => x.tagName === el.tagName);
        el.style.setProperty("--d", Math.min(sib.indexOf(el), 5) * 80 + "ms");
        el.classList.add("rv");
        io.observe(el);
      });
    }
  }

  /* Cinta de disciplinas en movimiento infinito */
  if (!reduce) document.querySelectorAll(".ticker").forEach(t => {
    const inner = t.querySelector(".ticker-inner");
    if (!inner || inner.dataset.mq) return;
    const copy = inner.innerHTML;
    inner.insertAdjacentHTML("beforeend", copy.replace(/<(span|i)>/g, '<$1 aria-hidden="true">'));
    inner.dataset.mq = "1";
    t.classList.add("mq");
  });

  /* Instalar como app.
     Chrome (ordenador y Android) avisa con beforeinstallprompt y se instala con un clic.
     Safari en iPhone/iPad no avisa nunca: se instala a mano desde Compartir.
     Dentro de Instagram, TikTok o WhatsApp no se puede instalar: hay que abrirlo en el navegador. */
  const ua = navigator.userAgent || "";
  const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const interno = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|WhatsApp|Line\/|Snapchat|Twitter/i.test(ua);
  const botones = () => document.querySelectorAll("[data-install]");
  let promptEvt = null;
  function ayuda(b) {
    let h = b.nextElementSibling;
    if (h && h.classList.contains("install-help")) { h.hidden = !h.hidden; return; }
    h = document.createElement("p");
    h.className = "install-help";
    h.setAttribute("role", "note");
    if (interno) h.innerHTML = "Estás dentro de una app (Instagram, TikTok…) y desde aquí no se puede instalar. Pulsa <b>⋯</b> arriba y elige <b>«Abrir en el navegador»</b>" + (ios ? " (Safari)" : " (Chrome)") + "; allí vuelve a pulsar este botón.";
    else if (ios) h.innerHTML = "En iPhone y iPad se instala desde Safari: pulsa <b>Compartir</b> <span class=\"ih-i\" aria-hidden=\"true\">⬆︎</span> (abajo o arriba) y elige <b>«Añadir a pantalla de inicio»</b>. Si no lo ves, desliza la lista hacia abajo.";
    else if (android) h.innerHTML = "Abre el menú <b>⋮</b> de Chrome, arriba a la derecha, y elige <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.";
    else h.innerHTML = "En el ordenador, ábrelo con Chrome o Edge y pulsa el icono de instalar de la barra de direcciones. En el móvil, entra en esta página y pulsa este mismo botón.";
    b.after(h);
  }
  if (!instalada) {
    if (!document.getElementById("install-css")) document.head.insertAdjacentHTML("beforeend", '<style id="install-css">.install-help{max-width:520px;margin:12px 0 0;padding:12px 14px;border:1px solid rgba(255,255,255,.14);border-left:3px solid var(--orange,#f06a2a);border-radius:10px;background:rgba(255,255,255,.04);font-size:.88rem;line-height:1.5;color:var(--white,#fff)}.install-help[hidden]{display:none}.install-help b{color:var(--orange,#f06a2a);font-weight:600}.ih-i{display:inline-block;padding:0 2px}</style>');
    if (ios || android || interno) botones().forEach(b => b.hidden = false);
    addEventListener("beforeinstallprompt", e => {
      e.preventDefault(); promptEvt = e;
      botones().forEach(b => b.hidden = false);
    });
    botones().forEach(b => b.addEventListener("click", async () => {
      if (!promptEvt) { ayuda(b); return; }
      promptEvt.prompt(); const r = await promptEvt.userChoice; promptEvt = null;
      if (r && r.outcome === "accepted") botones().forEach(x => x.hidden = true);
    }));
    addEventListener("appinstalled", () => botones().forEach(x => x.hidden = true));
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();

/* Analítica de uso con PostHog en la UE, sin cookies ni grabaciones (analitica.js) */
(() => { if (document.querySelector('script[src*="analitica.js"]')) return; const s = document.createElement("script"); s.src = "/analitica.js?v=2"; s.async = true; document.head.appendChild(s); })();

/* Clics en los botones que importan (data-medir="nombre", data-donde="sitio"): solo el nombre del botón, sin datos personales */
document.addEventListener("click", e => {
  const a = e.target.closest("[data-medir]"); if (!a || !window.Medir) return;
  Medir(a.dataset.medir, { donde: a.dataset.donde || location.pathname });
});
