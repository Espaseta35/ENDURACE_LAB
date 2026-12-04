"""Genera prueba-app.html (versión oculta tipo app) a partir de laboratorio.html.
Uso: python3 _build/app_prueba.py
No se enlaza desde ninguna página, lleva noindex y no está en el sitemap ni en sw.js."""
import re, pathlib

R = pathlib.Path(__file__).resolve().parent.parent
h = (R / "laboratorio.html").read_text(encoding="utf-8")

def sub(pat, rep, s, flags=re.S):
    s2, n = re.subn(pat, rep, s, count=1, flags=flags)
    assert n == 1, pat
    return s2

# head: noindex + título + css de la app + hash inicial antes de que el script del laboratorio lo cambie
h = sub(r"<title>.*?</title>", "<title>ENDURACE LAB · App (prueba)</title>", h)
h = sub(r'<link rel="canonical"[^>]*>', '<meta name="robots" content="noindex,nofollow">', h)
h = h.replace('<link rel="stylesheet" href="lab.css?v=25">',
              '<link rel="stylesheet" href="lab.css?v=25">\n  <link rel="stylesheet" href="app.css?v=1">\n'
              '  <script>window.__h0=location.hash.slice(1)</script>')
h = h.replace("<body>", '<body class="app">', 1)

# cabecera de app
h = sub(r'<header class="site-header">.*?</header>', '''<header class="app-bar">
    <a class="app-brand" href="/" aria-label="ENDURACE LAB, web">
      <img src="logo.svg" alt="" width="30" height="30"><span>ENDURACE<span class="orange">_LAB</span></span>
    </a>
    <button class="app-back" type="button" aria-label="Volver a las herramientas" hidden><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Herramientas</span></button>
    <p class="app-title" aria-live="polite"></p>
    <a class="app-user" href="mi-cuenta" aria-label="Mi cuenta"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></a>
  </header>''', h)

# saludo corto en lugar del titular grande
h = sub(r'<div class="section-heading">.*?</div>\s*(?=<div class="bento")', '''<div class="app-hello">
        <p class="eyebrow"><span class="dot"></span> LABORATORIO · GRATIS</p>
        <h1>¿QUÉ QUIERES<br><span class="orange">CALCULAR HOY?</span></h1>
        <button class="app-install" type="button" data-install hidden>Instalar en el móvil</button>
      </div>

      ''', h)

# pie: fuera; en su lugar, barra inferior y hoja «Más»
h = sub(r'<footer class="footer">.*?</footer>', '''<nav class="tabbar" aria-label="Navegación de la app">
    <a href="#" data-tab="lab" aria-current="page"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Lab</span></a>
    <a href="blog" data-tab="blog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 14h8M8 18h5"/></svg><span>Blog</span></a>
    <a href="mi-cuenta" data-tab="cuenta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Cuenta</span></a>
    <button type="button" data-tab="mas" aria-haspopup="dialog"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg><span>Más</span></button>
  </nav>
  <div class="sheet-bg" hidden></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="Más" hidden>
    <span class="sheet-grip" aria-hidden="true"></span>
    <a href="/">Web de ENDURACE LAB</a><a href="pro">LAB PRO</a><a href="como-funciona">Cómo funciona</a><a href="sobre">Sobre mí</a>
    <a href="https://www.instagram.com/endurace_lab/" target="_blank" rel="noopener">Instagram</a><a href="mailto:info@endurace-lab.com">Contacto</a>
    <p class="sheet-legal"><a href="privacidad">Privacidad</a> · <a href="aviso-legal">Aviso legal</a> · <a href="condiciones">Condiciones</a><br>La información de esta web no sustituye una valoración médica ni nutricional.</p>
  </div>''', h)
h = h.replace('document.getElementById("year").textContent=new Date().getFullYear();', "")
h = sub(r'const tg=document\.querySelector\("\.menu-toggle"\).*?\n.*?\n', "", h)
h = h.replace('<script src="fx.js" defer></script>', '<script src="fx.js" defer></script>\n  <script src="app.js?v=1"></script>')

(R / "prueba-app.html").write_text(h, encoding="utf-8")
print("ok prueba-app.html")
