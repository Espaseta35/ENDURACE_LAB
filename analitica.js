/* ENDURACE LAB · Analítica de uso con PostHog (servidores en la UE).
   - Sin cookies ni almacenamiento en el navegador (persistence: memory): no hace falta banner.
   - Sin grabaciones de pantalla, sin autocaptura de clics ni de lo que escribes, sin la IP (se descarta en PostHog).
   - Solo páginas vistas y unos pocos eventos (Medir("cuenta_creada"), …). Con sesión iniciada, se asocia al
     identificador interno de la cuenta (nunca el correo ni datos de entrenamiento).
   - No se carga si la persona lo ha desactivado (Privacidad → «No medir mis visitas»), con «Do Not Track»,
     en local ni en páginas de prueba. La clave phc_… es pública. */
(() => {
  const CLAVE = "phc_zEW5zumGrEpG4d4qUGMAeoF6bLYyaE2R6t79j33T7CBr", HOST = "https://eu.i.posthog.com";
  const NO = "endurace-sin-medir";
  window.Medir = () => {};
  const sinMedir = (() => { try { return localStorage.getItem(NO) === "1"; } catch (e) { return false; } })();
  if (sinMedir || navigator.doNotTrack === "1" || window.doNotTrack === "1" || !/(^|\.)endurace-lab\.com$/.test(location.hostname) || /^\/(en\/)?t_/.test(location.pathname)) return;

  /* Fragmento oficial de PostHog (crea la cola y carga la librería desde sus servidores de la UE) */
  !function (t, e) { var o, n, p, r; e.__SV || (window.posthog = e, e._i = [], e.init = function (i, s, a) { function g(t, e) { var o = e.split("."); 2 == o.length && (t = t[o[0]], e = o[1]), t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))) } } (p = t.createElement("script")).type = "text/javascript", p.crossOrigin = "anonymous", p.async = !0, p.src = s.api_host.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js", (r = t.getElementsByTagName("script")[0]).parentNode.insertBefore(p, r); var u = e; for (void 0 !== a ? u = e[a] = [] : a = "posthog", u.people = u.people || [], u.toString = function (t) { var e = "posthog"; return "posthog" !== a && (e += "." + a), t || (e += " (stub)"), e }, u.people.toString = function () { return u.toString(1) + ".people (stub)" }, o = "init capture register register_once unregister identify reset get_distinct_id opt_in_capturing opt_out_capturing has_opted_out_capturing set_config".split(" "), n = 0; n < o.length; n++)g(u, o[n]); e._i.push([i, s, a]) }, e.__SV = 1) }(document, window.posthog || []);

  posthog.init(CLAVE, {
    api_host: HOST,
    persistence: "memory",            /* nada en cookies ni en localStorage */
    autocapture: false,               /* no registra clics ni campos */
    capture_pageview: true,
    capture_pageleave: false,
    disable_session_recording: true,  /* nunca grabar la pantalla: hay datos de salud */
    disable_surveys: true,
    person_profiles: "identified_only",
    mask_all_text: true, mask_all_element_attributes: true,
    sanitize_properties: p => { delete p.$current_url_search; if (p.$current_url) p.$current_url = p.$current_url.split(/[?#]/)[0]; if (p.$referrer) p.$referrer = String(p.$referrer).split(/[?#]/)[0]; return p; },
  });
  posthog.register({ idioma: document.documentElement.lang === "en" ? "en" : "es" });

  /* Con sesión iniciada: el identificador interno de la cuenta (sin correo ni nombre) */
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/^sb-.*-auth-token$/.test(k)) { const s = JSON.parse(localStorage.getItem(k) || "null"); const id = s && (s.user ? s.user.id : s.currentSession && s.currentSession.user && s.currentSession.user.id); if (id) posthog.identify(id); break; }
    }
  } catch (e) {}

  window.Medir = (evento, props) => { try { posthog.capture(evento, props || {}, { send_instantly: true, transport: "sendBeacon" }); } catch (e) {} };  /* al momento: si es un enlace, la página cambia enseguida */
})();

/* Privacidad → «No medir mis visitas» / «Volver a medir» */
window.MedirAjuste = si => { try { si ? localStorage.removeItem("endurace-sin-medir") : localStorage.setItem("endurace-sin-medir", "1"); } catch (e) {} if (!si && window.posthog && posthog.opt_out_capturing) try { posthog.opt_out_capturing(); } catch (e) {} };
