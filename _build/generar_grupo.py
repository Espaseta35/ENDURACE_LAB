#!/usr/bin/env python3
"""ENDURACE LAB · grupo.html: el entreno del grupo (un enlace por WhatsApp y cada uno ve sus ritmos).
La parte viva la pinta grupo.js; aquí van el armazón, los textos y las preguntas. Ejecutar desde la raíz:
  python3 _build/generar_grupo.py  y después  python3 _build/traducir.py  y  python3 _build/sitemap.py
La imagen que sale en WhatsApp (grupo-og.jpg y grupo-og-en.jpg) solo se rehace con:  python3 _build/generar_grupo.py img  (Chrome y Pillow)"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantilla import head, nav, footer, faq_html, faq_ld, crumbs_ld, limpia, SITE  # noqa: E402
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
V_JS, V_CSS = 1, 1
TITULO = "Entreno en grupo: un enlace y cada uno a su ritmo | ENDURACE LAB"
DESC = "Monta las series, manda el enlace por WhatsApp y cada persona pone su 10K: ve a cuánto le toca cada serie y se lo lleva a su reloj. Gratis y sin cuenta."
# Lo que enseña WhatsApp al mandar un enlace: lo lee quien recibe el entreno, no quien lo monta
OG_T, OG_D = "Tu entreno de grupo, a tu ritmo", "Pon tu 10K, mira a cuánto te toca cada serie y mándalo a tu reloj."
FAQS = [("¿Hace falta tener cuenta?", "No. Ni para montar el entreno, ni para abrir el enlace, ni para ver tus ritmos. Solo la necesitas si quieres mandarlo directamente a tu Garmin; también es gratis."),
        ("¿Quién ve lo que pongo?", "Nadie. El entreno va dentro del propio enlace, así que lo ve quien lo tenga, y no lo guardamos. El 10K que pone cada persona se queda en su móvil, o en su cuenta si tiene: quien manda el entreno no lo ve."),
        ("¿Cómo se calculan los ritmos?", "Con tu 10K sacamos tu nivel (el VDOT del entrenador Jack Daniels) y, de ahí, tu ritmo suave, de maratón, de umbral, de 5K y de series cortas. Es una buena guía, no una ley: si un día vas mal, baja."),
        ("¿Sirve para nadar y para la bici?", "Sí. En natación cada uno pone su ritmo por 100 metros, y en bici, su FTP, y ve sus vatios."),
        ("¿Con qué relojes funciona?", "Con Garmin, Coros, Suunto, Wahoo y Apple Watch. Garmin se conecta directo y el resto, a través de Intervals.icu, que es gratis.")]
PASOS = [("Monta el entreno", "Elige el tipo, el tiempo y el nivel, o hazlo paso a paso. En un minuto lo tienes."), ("Manda el enlace", "Ponle hora y sitio y compártelo en el grupo de WhatsApp. El entreno va dentro del enlace."), ("Cada uno, a su ritmo", "Cada persona pone su 10K y ve a cuánto le toca cada serie. Con un botón más, lo lleva en el reloj.")]
BODY = f"""
  <main class="lab-page calc-page gr-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="index.html">Inicio</a> / <a href="entrenos">Entrenos</a> / <span>Entreno del grupo</span></nav>
      <div id="gr-intro">
        <div class="section-heading">
          <p class="eyebrow">CLUBES · AMIGOS · ENTRENADORES</p>
          <h1>UN ENTRENO,<br><span class="orange">CADA UNO A SU RITMO</span></h1>
          <p class="section-intro">Montas las series, mandas un enlace por WhatsApp y cada persona pone su 10K: ve a cuánto le toca cada serie y se la lleva a su reloj.</p>
        </div>
        <div class="gr-acc"><a class="button button-orange" href="entrenos#crear" data-medir="grupo_crear" data-donde="arriba">Montar un entreno ↗</a><span>Gratis y sin cuenta</span></div>
        <p class="gr-aviso" id="gr-mal" hidden>Este enlace no está completo. Pide a quien te lo mandó que lo copie otra vez entero.</p>
        <p class="eyebrow gr-ej">ASÍ LO VE CADA UNO · CAMBIA EL 10K Y PRUÉBALO</p>
      </div>
      <div class="section-heading" id="gr-cab" hidden>
        <p class="eyebrow" id="gr-cuando"></p>
        <h1 id="gr-nombre"></h1>
        <p class="section-intro" id="gr-donde"></p>
      </div>
      <div class="gr" id="gr">
        <div class="gr-card gr-marca">
          <label for="gr-ref" id="gr-ref-k">Tu 10K</label>
          <input id="gr-ref" type="text" inputmode="numeric" autocomplete="off" placeholder="50:00" aria-describedby="gr-falta gr-ref-h">
          <p id="gr-falta" aria-live="polite"></p>
          <p id="gr-ref-h"></p>
        </div>
        <div>
          <div class="gr-card">
            <p class="gr-tot"><span>El entreno</span><b id="gr-tot"></b></p>
            <div class="gr-bar" id="gr-bar" aria-hidden="true"></div>
            <ol class="gr-list" id="gr-list" aria-live="polite"></ol>
            <div class="gr-bots"><a class="button button-orange" id="gr-reloj" href="entrenos#crear">Mandarlo a mi reloj ↗</a><button type="button" class="button button-outline" id="gr-pasa">Pasárselo a alguien</button></div>
            <p class="gr-msg" id="gr-msg" role="status"></p>
          </div>
          <div class="gr-card gr-todos" id="gr-tabla">
            <h2>Los tiempos de todos</h2>
            <p>Para hacer grupos: quien va a tiempos parecidos, sale junto.</p>
            <div class="scroll" tabindex="0" role="region" aria-label="Tiempos según la marca"><table id="gr-t"></table></div>
          </div>
        </div>
      </div>
    </div></section>

    <section class="section section-dark section-line"><div class="container">
      <div class="section-heading" style="margin-bottom:34px"><p class="eyebrow">CÓMO SE HACE</p><h2>TU GRUPO,<br><span class="orange">SIN HACER CUENTAS</span></h2></div>
      <ol class="gr-pasos">{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in PASOS)}</ol>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(FAQS)}</div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">EL PRÓXIMO ENTRENO</p><h2>MÓNTALO TÚ<br><span>EN UN MINUTO</span></h2><p>Elige las series, ponle hora y sitio y mándalo a tu grupo.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="entrenos#crear" data-medir="grupo_crear" data-donde="abajo">Montar un entreno ↗</a><a class="text-link" href="entrenador">¿Entrenas a gente? <span>↗</span></a></div></div></section>
  </main>
"""

def imagen(nombre, h1, sub, marcas):
    """1200×630 con el dibujo de 6 × 800 m y lo que le sale a tres personas (los mismos tiempos que da grupo.js)"""
    from generar_carreras_img import CSS, LOGO, CHROME; from PIL import Image; import subprocess, tempfile
    L = [(15, 0)] + [(3.75, 1), (2, 0)] * 6 + [(10, 0)]; x, tot, barras = 64, sum(a for a, _ in L), ""
    for a, f in L:
        w = a / tot * (1072 - 5 * (len(L) - 1)); barras += f'<i style="left:{x:.1f}px;width:{w:.1f}px;height:{118 if f else 56}px;background:{"#ff5b1f" if f else "#5b7c99"}"></i>'; x += w + 5
    caja = "".join(f'<div><small>10K</small> {a}<b>{b}</b><small>800 m</small></div>' for a, b in marcas)
    est = CSS + "i{position:absolute;bottom:0;border-radius:9px 9px 0 0}.c{position:absolute;left:64px;right:64px;top:392px;display:flex;gap:18px}.c div{flex:1;display:flex;align-items:baseline;gap:9px;padding:15px 22px;border:1px solid rgba(255,255,255,.2);border-radius:18px;background:rgba(11,11,11,.72);font:600 27px Inter}.c b{margin-left:auto;font:800 40px Archivo;font-stretch:112%;color:#ff5b1f}.c small{font:600 17px Inter;color:#a8a39b}p{top:326px!important}"
    doc = (f'<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet"><style>{est}</style>'
           f'<div class="m">{LOGO}<span>ENDURACE<i style="position:static">_LAB</i></span></div><h1>{h1}</h1><p>{sub}</p>{barras}<div class="c">{caja}</div>'
           '<script>document.fonts.ready.then(()=>{const h=document.querySelector("h1");let s=92;while(h.offsetWidth>1076&&s>50)h.style.fontSize=--s+"px"})</script>')
    with tempfile.TemporaryDirectory() as d:
        open(d + "/x.html", "w", encoding="utf-8").write(doc)
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={d}/p", "--window-size=1200,630", "--force-device-scale-factor=1", "--virtual-time-budget=6000", f"--screenshot={d}/x.png", f"file://{d}/x.html"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        Image.open(d + "/x.png").convert("RGB").crop((0, 0, 1200, 630)).save(nombre, quality=86, optimize=True, progressive=True)
    print("ok", nombre, os.path.getsize(nombre) // 1024, "KB")


if __name__ == "__main__":
    if sys.argv[1:] == ["img"]:
        M = [("40:00", "3:02"), ("50:00", "3:45"), ("60:00", "4:27")]
        imagen("grupo-og.jpg", "Un entreno,<b>cada uno a su ritmo</b>", "Pon tu 10K, mira a cuánto te toca cada serie y mándalo a tu reloj", M)
        imagen("grupo-og-en.jpg", "One workout,<b>everyone at their pace</b>", "Enter your 10K, see your time for each rep and send it to your watch", M); sys.exit()
    ld = [faq_ld(FAQS), crumbs_ld([("Inicio", ""), ("Entrenos", "entrenos"), ("Entreno del grupo", "grupo")])]
    page = head(TITULO, DESC, "grupo", pre="", jsonld=ld) + nav("") + BODY + footer("", (f"grupo.js?v={V_JS}",))
    page = page.replace("</head>", f'  <link rel="stylesheet" href="grupo.css?v={V_CSS}">\n</head>', 1)
    page = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m[1] + OG_T, page); page = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m[1] + OG_D, page)
    page = page.replace(f"{SITE}og-image.jpg", f"{SITE}grupo-og.jpg")
    open("grupo.html", "w", encoding="utf-8").write(limpia(page)); print("ok grupo.html")
