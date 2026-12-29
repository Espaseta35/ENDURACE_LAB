#!/usr/bin/env python3
"""Genera las páginas SEO de ENDURACE LAB: una página por calculadora y el blog
(índice + una página por artículo). Ejecutar desde la raíz del proyecto:

    python3 _build/generar_paginas.py

La carpeta _build no se publica en GitHub Pages. Para añadir un artículo, añade un
diccionario a ARTICULOS (o a PROGRAMADOS en articulos_programados.py, con fecha
futura) y vuelve a ejecutar el script.
"""
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from urls import limpia  # noqa: E402
from articulos_programados import PROGRAMADOS  # noqa: E402
from paginas_info import COMO_FUNCIONA, SOBRE  # noqa: E402
import calella
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://www.endurace-lab.com/"
MAIL = "info@endurace-lab.com"
os.chdir(ROOT)


def ft(s):
    s = round(s)
    h, m, x = s // 3600, s % 3600 // 60, s % 60
    return (f"{h}:{m:02d}" if h else f"{m}") + f":{x:02d}"


def riegel(t, d1, d2):
    return t * (d2 / d1) ** 1.06


# ---------------------------------------------------------------- plantilla
def head(title, desc, path, pre="", jsonld=None, og_type="website"):
    ld = "".join(f'\n  <script type="application/ld+json">{json.dumps(j, ensure_ascii=False)}</script>' for j in (jsonld or []))
    return f"""<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(desc)}">
  <link rel="canonical" href="{SITE}{path}">
  <meta property="og:type" content="{og_type}">
  <meta property="og:site_name" content="ENDURACE LAB">
  <meta property="og:locale" content="es_ES">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:url" content="{SITE}{path}">
  <meta property="og:image" content="{SITE}og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#090b0e">
  <link rel="icon" type="image/svg+xml" href="{pre}logo.svg">
  <link rel="manifest" href="{pre}manifest.webmanifest">
  <link rel="apple-touch-icon" href="{pre}icon-192.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="{pre}style.css?v=8">
  <link rel="stylesheet" href="{pre}lab.css?v=25">
  <link rel="stylesheet" href="{pre}app.css?v=7">
  <script>window.__h0=location.hash.slice(1);if(matchMedia("(max-width:820px)").matches)document.documentElement.classList.add("app")</script>{ld}
  <link rel="stylesheet" href="{pre}diseno.css?v=16">
</head>
<body>
"""


def nav(pre="", current=""):
    items = [(f"{pre}laboratorio.html", "Laboratorio"), (f"{pre}entrenos", "Entrenos"), (f"{pre}como-funciona.html", "Cómo funciona"), (f"{pre}pro", "LAB PRO"), (f"{pre}blog.html", "Blog"), (f"{pre}sobre.html", "Sobre mí")]
    links = "".join(f'<a href="{u}"' + (' aria-current="page"' if t == current else "") + f">{t}</a>" for u, t in items)
    return f"""  <header class="site-header">
    <div class="container nav">
      <a class="brand" href="{pre}index.html" aria-label="ENDURACE LAB, inicio">
        <img src="{pre}logo.svg" alt="" width="46" height="46">
        <span>ENDURACE<span class="orange">_LAB</span></span>
      </a>
      <button class="menu-toggle" aria-label="Abrir menú" aria-expanded="false">☰</button>
      <nav class="main-nav" aria-label="Navegación principal">
        {links}
        <a class="nav-login" href="{pre}mi-cuenta" data-nav-cuenta><svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Entrar</span></a>
        <a class="nav-cta" href="{pre}laboratorio.html#informe">Analiza tus datos <span>↗</span></a>
      </nav>
    </div>
  </header>
"""


def footer(pre="", scripts=()):
    sc = "".join(f'\n  <script src="{pre}{s}"></script>' for s in scripts)
    return f"""  <footer class="footer">
    <div class="container footer-top">
      <a class="brand" href="{pre}index.html"><img src="{pre}logo.svg" alt="" width="40" height="40"><span>ENDURACE<span class="orange">_LAB</span></span></a>
      <div class="footer-links"><a href="{pre}laboratorio.html">Laboratorio</a><a href="{pre}entrenos">Entrenos</a><a href="{pre}planes/">Planes</a><a href="{pre}ritmo/">Ritmos</a><a href="{pre}carreras/">Carreras</a><a href="{pre}puertos/">Puertos</a><a href="{pre}como-funciona.html">Cómo funciona</a><a href="{pre}blog.html">Blog</a><a href="{pre}pro">LAB PRO</a><a href="{pre}mi-cuenta">Mi cuenta</a><a href="{pre}sobre.html">Sobre mí</a><a href="mailto:{MAIL}">Contacto</a><span class="footer-social"><a href="https://www.instagram.com/endurace_lab/" target="_blank" rel="noopener" aria-label="Instagram de ENDURACE LAB"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></a><a href="https://www.tiktok.com/@endurace_lab" target="_blank" rel="noopener" aria-label="TikTok de ENDURACE LAB"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3.1c-1.4.1-2.6-.3-3.9-1.1v5.9c0 3.4-2.3 5.8-5.7 5.8S5 17.9 5.2 14.6c.2-3 2.8-5.2 6-4.8v3.2c-1.4-.3-2.8.5-2.9 1.9-.1 1.5 1 2.6 2.4 2.6 1.5 0 2.5-1.1 2.5-2.8V3h3.4z"/></svg></a></span></div>
    </div>
    <div class="container footer-bottom">
      <p>© <span id="year"></span> ENDURACE LAB. Todos los derechos reservados.</p>
      <p>El entrenamiento físico conlleva riesgos. La información de esta web no sustituye una valoración médica, fisioterapéutica ni nutricional. Consulta con profesionales sanitarios cuando corresponda.</p>
      <p><a href="{pre}privacidad.html">Privacidad</a> · <a href="{pre}aviso-legal.html">Aviso legal</a> · <a href="{pre}condiciones.html">Condiciones de contratación</a></p>
    </div>
  </footer>
  <script>
    document.getElementById("year").textContent = new Date().getFullYear();
    const tg = document.querySelector(".menu-toggle"), nv = document.querySelector(".main-nav");
    tg.addEventListener("click", () => {{ const o = tg.getAttribute("aria-expanded") === "true"; tg.setAttribute("aria-expanded", String(!o)); nv.classList.toggle("open", !o); }});
  </script>{sc}
  <script src="{pre}fx.js" defer></script>
  <script src="{pre}app.js?v=19"></script>
</body>
</html>
"""


def faq_html(faqs):
    return "".join(f"<details><summary>{q}</summary><p>{a}</p></details>" for q, a in faqs)


def faq_ld(faqs):
    strip = lambda s: re.sub(r"<[^>]+>", "", s)
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": strip(q), "acceptedAnswer": {"@type": "Answer", "text": strip(a)}} for q, a in faqs]}


def crumbs_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(items)]}


# ---------------------------------------------------------------- calculadoras
LAB = open("laboratorio.html", encoding="utf-8").read()


def panel(start, end):
    a = LAB.index(start)
    b = LAB.index(end, a)
    p = LAB[a:b].strip()
    p = re.sub(r'<div class="tool-head">.*?</div>\s*', "", p, count=1, flags=re.S)
    p = p.replace(' role="tabpanel"', "").replace(" hidden>", ">", 1)
    p = re.sub(r' aria-labelledby="t-[a-z]+"', "", p)
    return p


CALCS = [
    dict(
        file="calculadora-ritmo-maraton.html", key="predictor",
        title="Calculadora de tiempos y ritmos: 5K, 10K, media maratón y maratón | ENDURACE LAB",
        desc="Calcula gratis tu tiempo y tu ritmo por kilómetro en 5K, 10K, media maratón y maratón a partir de una marca reciente. Fórmula de Riegel, sin registro.",
        crumb="Calculadora de tiempos y ritmos",
        h1='CALCULADORA DE<br><span class="orange">TIEMPOS Y RITMOS</span>',
        intro="Mete una marca reciente y descubre cuánto harías en 5K, 10K, media maratón y maratón, con tu ritmo por kilómetro. Gratis, al instante y sin registrarte.",
        panel=("<!-- 02 · PREDICTOR -->", "<!-- 03 · ZONAS -->"),
    ),
    dict(
        file="calculadora-zonas-entrenamiento.html", key="zonas",
        title="Calculadora de zonas de entrenamiento: pulso, ritmo y potencia (FTP) | ENDURACE LAB",
        desc="Calcula gratis tus zonas de frecuencia cardiaca (Karvonen), tus zonas de ritmo de carrera y tus zonas de potencia en bici a partir de tu FTP.",
        crumb="Calculadora de zonas de entrenamiento",
        h1='CALCULADORA DE<br><span class="orange">ZONAS DE ENTRENAMIENTO</span>',
        intro="Tus zonas de pulso, de ritmo de carrera y de potencia en bici en segundos. Mueve las barras con tus valores y entrena cada sesión a la intensidad que toca.",
        panel=("<!-- 03 · ZONAS -->", "<!-- 04 · NUTRICIÓN -->"),
    ),
    dict(
        file="calculadora-nutricion-carrera.html", key="nutricion",
        title="¿Cuánto comer en un maratón o un triatlón? Calculadora de hidratos, agua y sodio | ENDURACE LAB",
        desc="Calcula cuántos gramos de hidratos, cuánto líquido y cuánto sodio tomar por hora en tu maratón, medio Ironman o Ironman según la duración y el calor.",
        crumb="Calculadora de nutrición en carrera",
        h1='¿CUÁNTO COMER<br><span class="orange">EN TU CARRERA?</span>',
        intro="Hidratos, líquido y sodio por hora y en total según la duración de tu prueba y el calor, con una pauta práctica cada 20 minutos.",
        panel=("<!-- 04 · NUTRICIÓN -->", "<!-- 05 · CUENTA ATRÁS -->"),
    ),
    dict(
        file="cuenta-atras-carrera.html", key="cuenta",
        title="Cuenta atrás para tu carrera: semanas que faltan y fase de entrenamiento | ENDURACE LAB",
        desc="¿Cuántas semanas faltan para tu maratón o tu triatlón? Cuenta atrás gratuita que te dice en qué fase de preparación deberías estar y qué toca entrenar ahora.",
        crumb="Cuenta atrás para tu carrera",
        h1='CUENTA ATRÁS<br><span class="orange">PARA TU CARRERA</span>',
        intro="Pon la fecha de tu carrera y descubre cuántas semanas faltan, en qué fase deberías estar y qué toca entrenar ahora. Se guarda en tu navegador para cuando vuelvas.",
        panel=("<!-- 05 · CUENTA ATRÁS -->", "<!-- 06 · RITMO -->"),
    ),
    dict(
        file="calculadora-ritmo-tiempo.html", key="ritmo",
        title="Calculadora de ritmo de carrera: tiempo final y ritmo por km, con parciales | ENDURACE LAB",
        desc="Pon tu ritmo por kilómetro y mira tu tiempo final, o pon el tiempo que quieres y mira a qué ritmo ir. 5K, 10K, media, maratón o cualquier distancia.",
        crumb="Calculadora de ritmo y tiempo",
        h1='CALCULADORA DE<br><span class="orange">RITMO Y TIEMPO</span>',
        intro="Mueve tu ritmo por kilómetro y verás tu tiempo final al momento. O escribe el tiempo que quieres hacer y te dice a qué ritmo tienes que ir, con tus pasos por cada punto de la carrera.",
        panel=("<!-- 06 · RITMO -->", "<!-- 07 · VO2 -->"),
    ),
    dict(
        file="calculadora-vo2max.html", key="vo2",
        title="Calculadora de VO2máx con tu 5K, 10K, media o maratón (VDOT) | ENDURACE LAB",
        desc="Calcula gratis tu VO2máx con una marca de 5K, 10K, media o maratón (VDOT de Jack Daniels) y tus ritmos de rodaje, umbral y series.",
        crumb="Calculadora de VO2máx",
        h1='CALCULADORA DE<br><span class="orange">VO2MÁX</span>',
        intro="Mete una marca reciente y descubre tu VO2máx estimado, tu nivel y a qué ritmo deberías hacer cada tipo de entreno: rodajes, umbral y series. Gratis y sin registrarte.",
        panel=("<!-- 07 · VO2 -->", "<!-- 08 · TRIATLON -->"),
    ),
    dict(
        file="calculadora-tiempo-triatlon.html", key="tri",
        title="Calculadora de tiempo en triatlón: sprint, olímpico, half e Ironman | ENDURACE LAB",
        desc="Calcula tu tiempo en un triatlón sprint, olímpico, medio Ironman o Ironman con tu ritmo nadando, tu velocidad en bici y tu marca de 10K. Gratis.",
        crumb="Calculadora de tiempo en triatlón",
        h1='CALCULADORA DE<br><span class="orange">TIEMPO EN TRIATLÓN</span>',
        intro="Pon tu ritmo por 100 m nadando, tu velocidad media en bici y tu marca de 10K, y te dice cuánto harías en un sprint, un olímpico, un half o un Ironman, con el tiempo de cada segmento.",
        panel=("<!-- 08 · TRIATLON -->", "    </div></section>"),
    ),
]

# --- textos de cada calculadora
t10 = 50 * 60
EJ = {k: ft(riegel(t10, 10, d)) for k, d in [("5", 5), ("21", 21.0975), ("42", 42.195)]}
OBJ = [("Maratón en 4:00", 4 * 3600, 42.195), ("Maratón en 3:30", 3.5 * 3600, 42.195), ("Maratón en 3:00", 3 * 3600, 42.195),
       ("Media en 2:00", 2 * 3600, 21.0975), ("Media en 1:45", 6300, 21.0975), ("10K en 50:00", 3000, 10), ("10K en 45:00", 2700, 10)]
TABLA_OBJ = "".join(f"<tr><td>{n}</td><td>{ft(t / d)} /km</td></tr>" for n, t, d in OBJ)

TEXTOS = {
    "predictor": dict(
        body=f"""<h2>Cómo funciona la calculadora</h2>
<p>Usa la <strong>fórmula de Riegel</strong>, la referencia más utilizada para comparar marcas entre distancias: <em>T2 = T1 × (D2 / D1)<sup>1,06</sup></em>. El exponente 1,06 recoge que, cuanto más larga es la prueba, más se frena el ritmo.</p>
<p>Por ejemplo, con un 10K en 50:00 la estimación es de <strong>{EJ['5']}</strong> en 5K, <strong>{EJ['21']}</strong> en media maratón y <strong>{EJ['42']}</strong> en maratón.</p>
<h2>Cómo usarla bien</h2>
<ul><li><strong>Usa una marca reciente</strong>, de las últimas 6 a 8 semanas, hecha a tope y en condiciones normales (sin calor extremo ni mucho desnivel).</li>
<li><strong>Cuanto más cerca esté la distancia, mejor</strong>: para predecir un maratón, una media maratón reciente es mucho más fiable que un 5K.</li>
<li><strong>En maratón suele ser optimista</strong> si haces poco volumen semanal o no has entrenado tiradas largas: ahí manda la resistencia, no solo la velocidad.</li></ul>
<h2>Ritmos para objetivos habituales</h2>
<div class="scroll"><table><tr><th>Objetivo</th><th>Ritmo medio</th></tr>{TABLA_OBJ}</table></div>
<p>Si quieres comprobar si tu objetivo es realista, mete tu marca actual y compara la predicción con el tiempo que buscas.</p>""",
        faqs=[
            ("¿Es fiable la predicción para el maratón?", "Es una buena referencia si tienes una base de entrenamiento de maratón: tiradas largas de 28 a 32 km y un volumen semanal suficiente. Sin esa base, lo normal es tardar más de lo que indica la fórmula."),
            ("¿A qué ritmo tengo que ir para hacer un maratón en 4 horas?", f"Necesitas un ritmo medio de {ft(4 * 3600 / 42.195)} por kilómetro. Para 3:30 son {ft(3.5 * 3600 / 42.195)} por kilómetro y para 3:00, {ft(3 * 3600 / 42.195)}."),
            ("¿Sirve para trail o carreras con mucho desnivel?", "No. La fórmula está pensada para carreras en asfalto y terreno llano. En montaña el desnivel y el terreno cambian por completo el ritmo."),
            ("¿Qué marca uso si tengo varias?", "La más reciente y la de distancia más parecida a la que quieres predecir. Si dudas entre dos, quédate con la más conservadora."),
        ]),
    "zonas": dict(
        body="""<h2>Qué son las zonas de entrenamiento</h2>
<p>Las zonas dividen tu esfuerzo en franjas para que cada sesión tenga un propósito: rodajes suaves que construyen base, trabajo de umbral que sube tu ritmo sostenible y series intensas que mejoran tu techo. Entrenar «a sensaciones» suele acabar en hacer los días suaves demasiado rápidos y los duros demasiado lentos.</p>
<h2>Zonas de pulso: método de la reserva (Karvonen)</h2>
<p>Este método tiene en cuenta tu <strong>pulso en reposo</strong> además del máximo, así que se ajusta mejor a tu forma física que un simple porcentaje del máximo: <em>pulso objetivo = reposo + % × (máximo − reposo)</em>.</p>
<ul><li><strong>Pulso máximo:</strong> la fórmula «220 − edad» puede fallar en más de 10 pulsaciones. Es mejor el valor más alto que hayas visto en una carrera o en series cuesta arriba muy duras.</li>
<li><strong>Pulso en reposo:</strong> mídelo al despertar, aún tumbado, varios días seguidos, y quédate con la media.</li></ul>
<h2>Zonas de ritmo de carrera</h2>
<p>Parten de tu <strong>ritmo umbral</strong>: el que podrías mantener alrededor de una hora. Una forma sencilla de estimarlo es correr 30 minutos a tope en llano y tomar el ritmo medio de los últimos 20.</p>
<h2>Zonas de potencia en bici</h2>
<p>Se calculan sobre tu <strong>FTP</strong>, la potencia que podrías sostener una hora. El test más común es rodar 20 minutos al máximo después de un buen calentamiento y multiplicar la potencia media por 0,95.</p>
<h2>¿Cuánto tiempo en cada zona?</h2>
<p>En deportes de resistencia funciona muy bien la regla del <strong>80/20</strong>: alrededor del 80 % del tiempo suave (zonas 1 y 2) y el 20 % restante a intensidad media o alta. Si quieres saber cómo lo estás haciendo tú, sube tus entrenamientos al <a href="laboratorio.html">informe del laboratorio</a> y verás tu distribución real.</p>""",
        faqs=[
            ("¿Sirve la fórmula 220 menos la edad?", "Como punto de partida, pero tiene mucho margen de error entre personas. Si puedes, usa el pulso más alto que hayas registrado en un esfuerzo máximo reciente."),
            ("¿Por qué mis zonas no coinciden con las de mi reloj?", "Cada marca usa sus propios métodos y porcentajes, y muchos relojes parten de un pulso máximo estimado. Lo importante es usar siempre el mismo sistema y basarlo en tus valores reales."),
            ("¿Cada cuánto tengo que actualizar mis zonas?", "Cada 6 a 8 semanas o cuando notes un cambio claro de forma. Repite el test de umbral o de FTP en condiciones parecidas para poder comparar."),
            ("¿Qué zonas uso: pulso, ritmo o potencia?", "En carrera, el ritmo es muy útil en llano y el pulso en días de calor o con desnivel. En bici, la potencia es la medida más precisa. Lo ideal es combinarlos."),
        ]),
    "nutricion": dict(
        body="""<h2>Hidratos de carbono: cuánto por hora</h2>
<p>Tus reservas de glucógeno dan para un esfuerzo intenso de entre 60 y 90 minutos. A partir de ahí, comer durante la carrera marca la diferencia entre mantener el ritmo y «pegarte con el muro».</p>
<ul><li><strong>Menos de 1 hora:</strong> no suele hacer falta comer; basta con llegar bien desayunado.</li>
<li><strong>De 1 a 2,5 horas:</strong> entre 30 y 60 g de hidratos por hora.</li>
<li><strong>Más de 2,5 horas:</strong> entre 60 y 90 g por hora. Para pasar de 60 g conviene combinar glucosa y fructosa (lo indican muchos geles y bebidas) y haberlo entrenado antes.</li></ul>
<p>Como referencia práctica, un gel normal aporta entre 20 y 25 g de hidratos.</p>
<h2>Líquido y sodio</h2>
<p>Lo habitual es beber entre 400 y 800 ml por hora según el calor y cuánto sudes, y tomar entre 300 y 600 mg de sodio por hora en pruebas largas o con calor. Beber de más también es un riesgo: guíate por la sed y por tu experiencia en entrenamientos.</p>
<h2>Entrena tu estómago</h2>
<p>El intestino también se entrena. Prueba exactamente lo que vas a tomar —marca, cantidad y frecuencia— en tus tiradas largas. Y la regla de oro: <strong>nada nuevo el día de la carrera</strong>.</p>""",
        faqs=[
            ("¿Cuántos geles necesito para un maratón?", "Depende de tu tiempo y de cuántos hidratos tomes por hora. Por ejemplo, en 3 h 30 min a 60 g por hora necesitarías unos 210 g: entre 8 y 10 geles de 20 a 25 g, o menos si combinas con bebida isotónica."),
            ("¿Cuándo tomo el primer gel?", "Lo habitual es empezar entre los minutos 30 y 45 y seguir cada 20 o 30 minutos. Esperar a tener hambre o sensación de cansancio suele ser tarde."),
            ("¿Agua o bebida isotónica?", "La isotónica aporta hidratos y sodio a la vez, lo que es útil en pruebas largas y con calor. Puedes combinarla con agua para tomar los geles."),
            ("¿Esto sustituye a un nutricionista?", "No. Son pautas generales para deportistas sanos. Si tienes alguna condición médica o problemas digestivos, consulta con un dietista-nutricionista."),
        ]),
    "ritmo": dict(
        body=f"""<h2>Ritmo, tiempo y distancia</h2>
<p>Las tres cosas van unidas: <em>tiempo = ritmo × distancia</em>. Si sabes a qué ritmo puedes ir, sabes en cuánto acabarás; y si tienes un tiempo objetivo, sabes el ritmo que te exige. Esta calculadora lo hace en los dos sentidos y además te da tus pasos intermedios para controlar la carrera.</p>
<h2>Ritmos para objetivos habituales</h2>
<div class="scroll"><table><tr><th>Objetivo</th><th>Ritmo medio</th></tr>{TABLA_OBJ}</table></div>
<h2>Constante o segunda mitad más rápida</h2>
<p>Salir demasiado rápido es el error más común: se paga con creces al final. La mayoría de las mejores marcas se consiguen con un ritmo constante o con la <strong>segunda mitad algo más rápida</strong> (lo que en inglés llaman <em>negative split</em>). Elige esa opción y verás cómo repartir el mismo tiempo final con una salida un poco más conservadora.</p>
<h2>Cómo usar tus pasos intermedios</h2>
<ul><li><strong>Apúntalos</strong> en el brazo o en una pulsera, o configúralos en tu reloj.</li>
<li><strong>No te obsesiones con cada kilómetro:</strong> la subida de un puente o un avituallamiento te harán perder unos segundos. Fíjate en los pasos cada 5 km.</li>
<li><strong>Si no sabes qué ritmo puedes llevar</strong>, usa antes el <a href="calculadora-ritmo-maraton.html">predictor de tiempos</a> con una marca reciente.</li></ul>""".replace("{{TABLA_OBJ}}", TABLA_OBJ),
        faqs=[
            ("¿A qué ritmo tengo que ir para bajar de 4 horas en maratón?", f"A {ft(4 * 3600 / 42.195)} por kilómetro de media, sin contar que en carrera siempre corres algo más de 42,195 km por las curvas. Por eso conviene apuntar a 2 o 3 segundos por kilómetro más rápido."),
            ("¿Por qué mi reloj marca más distancia que la carrera?", "Las carreras se miden por la trazada más corta y casi nadie la sigue al milímetro, además del margen de error del GPS. Lo normal es que tu reloj marque entre un 0,5 % y un 1 % más."),
            ("¿Cómo convierto un ritmo en velocidad?", "Divide 60 entre el ritmo en minutos: a 5:00 /km vas a 12 km/h y a 4:00 /km, a 15 km/h. La calculadora te lo da directamente."),
            ("¿Sirve para trail o con desnivel?", "Solo como referencia. Con desnivel el ritmo cambia mucho según el tramo; en montaña es mejor planificar por tiempos entre puntos de control."),
        ]),
    "vo2": dict(
        body="""<h2>Qué es el VO2máx</h2>
<p>El VO2máx es la cantidad máxima de oxígeno que tu cuerpo puede usar por minuto y por kilo de peso. Cuanto más alto, más «motor» tienes. Se mide en un laboratorio con una prueba de esfuerzo y una máscara, pero se puede <strong>estimar muy bien a partir de una marca de carrera</strong>.</p>
<h2>Cómo se calcula aquí</h2>
<p>Usamos la fórmula <strong>VDOT</strong> de Jack Daniels y Jimmy Gilbert, la misma de su libro <em>Fórmula de running</em>. Calcula cuánto oxígeno cuesta correr a tu velocidad y qué porcentaje de tu máximo puedes mantener durante el tiempo de tu carrera. El resultado es tu VDOT: tu VO2máx «efectivo» para correr.</p>
<h2>Tus ritmos de entrenamiento</h2>
<ul><li><strong>Rodaje suave (E):</strong> la base de todo. Si vas más rápido, no mejoras más: solo te cansas más.</li>
<li><strong>Ritmo maratón (M):</strong> para bloques dentro de las tiradas largas.</li>
<li><strong>Umbral (T):</strong> un ritmo «cómodamente duro» que podrías aguantar alrededor de una hora en carrera.</li>
<li><strong>Intervalos (I) y repeticiones (R):</strong> series para subir tu VO2máx y tu velocidad.</li></ul>
<h2>Por qué tu reloj da otro número</h2>
<p>Garmin, Coros o Polar estiman el VO2máx con tu pulso y tu ritmo en cada salida, no con una carrera a tope. Suelen dar números parecidos, pero pueden variar unos puntos. Para comparar tu evolución, usa siempre el mismo método.</p>""",
        faqs=[
            ("¿Qué VO2máx es bueno para un corredor popular?", "Entre 40 y 50 es un buen nivel de corredor aficionado; por encima de 55 ya es muy alto. Depende mucho de la edad y el sexo: a partir de los 30 años baja poco a poco, aunque entrenar frena mucho esa caída."),
            ("¿Es fiable calcular el VO2máx con un 10K?", "Es una estimación muy usada y bastante precisa si la marca es reciente y corriste a tope en un recorrido llano. Con calor, cuestas o una carrera hecha a medio gas, saldrá más bajo que el real."),
            ("¿Qué distancia es mejor para calcularlo?", "Un 5K o un 10K reciente suelen ser lo más fiable. En maratón influyen mucho la nutrición y la resistencia, así que puede salir un poco más bajo."),
            ("¿Se puede subir el VO2máx?", "Sí, sobre todo los primeros años: con constancia, mucho rodaje suave y una o dos sesiones de series a la semana. Con los años la mejora se frena, pero puedes seguir mejorando tus marcas por eficiencia y umbral."),
        ]),
    "tri": dict(
        body="""<h2>Cómo se calcula tu tiempo</h2>
<ul><li><strong>Natación:</strong> tu ritmo por 100 m en piscina por la distancia. En aguas abiertas el neopreno ayuda, pero orientarte y la salida en grupo suelen compensarlo.</li>
<li><strong>Bici:</strong> tu velocidad media en una salida en llano, ajustada por el perfil del recorrido y por la distancia: en un Ironman no puedes ir al mismo ritmo que en una salida de dos horas.</li>
<li><strong>Carrera:</strong> tu marca de 10K llevada a la distancia con la fórmula de Riegel, y un margen por correr con las piernas cansadas de la bici.</li>
<li><strong>Transiciones:</strong> de 3 minutos en un sprint a unos 10 en un Ironman, sumando T1 y T2.</li></ul>
<h2>Las distancias del triatlón</h2>
<div class="scroll"><table><tr><th>Distancia</th><th>Natación</th><th>Bici</th><th>Carrera</th></tr><tr><td>Sprint</td><td>750 m</td><td>20 km</td><td>5 km</td></tr><tr><td>Olímpico</td><td>1,5 km</td><td>40 km</td><td>10 km</td></tr><tr><td>Half (medio Ironman, 70.3)</td><td>1,9 km</td><td>90 km</td><td>21,1 km</td></tr><tr><td>Ironman</td><td>3,8 km</td><td>180 km</td><td>42,2 km</td></tr></table></div>
<h2>Lo que más cambia el resultado</h2>
<p>En las distancias largas manda la <strong>nutrición</strong>: si te quedas sin energía en la bici, la carrera a pie se hace eterna. Calcula cuánto comer con la <a href="calculadora-nutricion-carrera.html">calculadora de nutrición en carrera</a>. El calor y el viento también pueden sumar muchos minutos.</p>""",
        faqs=[
            ("¿Cuánto se tarda en hacer un medio Ironman?", "La mayoría de participantes acaba entre 5 y 7 horas. Los primeros bajan de 4 horas y el tiempo límite suele estar en torno a 8 horas y media."),
            ("¿Cuánto se tarda en hacer un Ironman?", "La mayoría acaba entre 10 y 14 horas. El tiempo límite habitual es de 16 a 17 horas, y los profesionales bajan de 8."),
            ("¿Cuánto más lento se corre después de la bici?", "Depende de la distancia y de cómo hayas ido en la bici. Como referencia, en un half se corre la media maratón alrededor de un 10 % más lenta que suelta, y en un Ironman el maratón puede ir un 20 o 25 % más lento."),
            ("¿Qué velocidad de bici pongo?", "La media de una salida tuya en llano de una a dos horas, a un ritmo exigente pero sostenible. Si entrenas con potencia, puedes usar la velocidad de tus salidas a ritmo de carrera."),
        ]),
    "cuenta": dict(
        body="""<h2>Las fases de una buena preparación</h2>
<ul><li><strong>Base:</strong> mucho trabajo suave y fuerza para construir el motor aeróbico.</li>
<li><strong>Desarrollo:</strong> la carga sube de forma progresiva y aparece el trabajo de umbral.</li>
<li><strong>Específico:</strong> entrenas a ritmo de carrera y pruebas nutrición y material.</li>
<li><strong>Puesta a punto (tapering):</strong> bajas el volumen para llegar fresco, manteniendo algo de intensidad.</li></ul>
<h2>¿Cuántas semanas necesito?</h2>
<p>Con una base previa de entrenamiento, como referencia: entre 8 y 12 semanas para un 10K, entre 10 y 14 para una media maratón, entre 12 y 20 para un maratón, y entre 16 y 24 para un medio Ironman o un Ironman. Si partes de cero, suma unas semanas de base.</p>
<h2>La puesta a punto</h2>
<p>Suele durar 1 semana en 5K y 10K, unas 2 en media maratón y medio Ironman, y alrededor de 3 en maratón e Ironman. Se reduce el volumen entre un 30 y un 50 %, pero no la frecuencia ni del todo la intensidad: así llegas descansado sin perder chispa.</p>""",
        faqs=[
            ("¿Cuántas semanas hacen falta para preparar un maratón?", "Con una base de rodajes regulares, entre 12 y 20 semanas de preparación específica. Si es tu primer maratón o partes de poco volumen, mejor apurar hacia la parte alta."),
            ("¿Qué es el tapering?", "Es la reducción de carga de las últimas semanas antes de la carrera para eliminar fatiga y llegar en tu mejor forma. Se baja sobre todo el volumen, manteniendo algo de intensidad."),
            ("¿Qué hago la semana de la carrera?", "Sesiones cortas con algún cambio de ritmo, dormir bien, cuidar la hidratación y no probar nada nuevo. Ten tu plan de ritmos y de nutrición claro."),
            ("¿Dónde se guarda mi carrera?", "Solo en tu navegador, en este dispositivo. No se envía a ningún servidor."),
        ]),
}

LINKS = [("calculadora-ritmo-maraton.html", "Tiempos y ritmos", "5K · 10K · MEDIA · MARATÓN"),
         ("calculadora-ritmo-tiempo.html", "Ritmo y tiempo", "RITMO ⇄ TIEMPO · PARCIALES"),
         ("calculadora-zonas-entrenamiento.html", "Zonas de entrenamiento", "PULSO · RITMO · POTENCIA"),
         ("calculadora-nutricion-carrera.html", "Nutrición en carrera", "HIDRATOS · LÍQUIDO · SODIO"),
         ("cuenta-atras-carrera.html", "Cuenta atrás", "FECHA · FASE · QUÉ TOCA"),
         ("calculadora-vo2max.html", "Tu VO2máx", "VDOT · RITMOS DE ENTRENO"),
         ("calculadora-tiempo-triatlon.html", "Tiempo en triatlón", "SPRINT · OLÍMPICO · HALF · IRONMAN"),
         ("laboratorio.html", "Informe de tus datos", "TRAININGPEAKS · GARMIN · STRAVA")]


def more_tools(current):
    return "".join(f'<a class="more-tool" href="{u}"><span class="tile-k">{k}</span><b>{t}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for u, t, k in LINKS if u != current)


for c in CALCS:
    T = TEXTOS[c["key"]]
    ld = [faq_ld(T["faqs"]), crumbs_ld([("Inicio", ""), ("Laboratorio", "laboratorio.html"), (c["crumb"], c["file"])]),
          {"@context": "https://schema.org", "@type": "WebApplication", "name": c["crumb"], "url": SITE + c["file"], "applicationCategory": "HealthApplication",
           "operatingSystem": "Web", "inLanguage": "es", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}]
    page = head(c["title"], c["desc"], c["file"], jsonld=ld) + nav(current="Laboratorio") + f"""
  <main class="lab-page calc-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="index.html">Inicio</a> / <a href="laboratorio.html">Laboratorio</a> / <span>{c['crumb']}</span></nav>
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> CALCULADORA GRATIS</p>
        <h1>{c['h1']}</h1>
        <p class="section-intro">{c['intro']}</p>
      </div>
      {panel(*c['panel'])}
    </div></section>

    <section class="section section-dark seo-sec"><div class="container seo-grid">
      <article class="seo-text">{T['body']}</article>
      <aside class="seo-aside">
        <p class="eyebrow">MÁS HERRAMIENTAS</p>
        {more_tools(c['file'])}
        <a class="more-tool" href="ritmo/"><span class="tile-k">MARATÓN · MEDIA · 10K · 5K</span><b>Ritmo para tu objetivo</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="more-tool" href="planes/"><span class="tile-k">RUNNING · TRIATLÓN · BICI · NATACIÓN</span><b>Planes gratis</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="quiz-mini" href="laboratorio.html#informe"><b>Analiza tus entrenos</b><span>Garmin, Strava o TrainingPeaks · gratis ↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(T['faqs'])}</div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">DEL DATO A LA DECISIÓN</p><h2>¿Y SI MIRAS<br>TUS <span>DATOS REALES?</span></h2><p>Sube tus entrenos de Garmin, Strava, Intervals.icu o TrainingPeaks y descubre tu forma, tu fatiga y si tu motor mejora. Gratis y en tu navegador.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="laboratorio.html#informe">Analiza tus entrenos ↗</a><a class="text-link" href="pro">Conoce LAB PRO <span>↗</span></a></div></div></section>
  </main>
""" + footer(scripts=["calc.js?v=6"])
    open(c["file"], "w", encoding="utf-8").write(limpia(page))
    print("ok", c["file"])

# ---------------------------------------------------------------- entrenos (planes, editor, calendario y reloj) · visible en Google
from editor_page import EDITOR  # noqa: E402
_ed = head("Planes de entrenamiento gratis y entrenos para tu reloj | ENDURACE LAB", "Planes de semana gratis para empezar a correr, 10K, media maratón, triatlón, bici y natación. Crea tu entreno con tus ritmos y mándalo a tu Garmin, Coros, Suunto o Wahoo con un toque.", "entrenos.html") + nav(current="Entrenos") + EDITOR + footer(scripts=["cuenta-config.js?v=3", "cuenta.js?v=22", "garmin.js?v=7", "analisis.js?v=10", "compartir.js?v=2", "editor.js?v=30"])
open("entrenos.html", "w", encoding="utf-8").write(limpia(_ed))
print("ok entrenos.html")

# Vuelta de Garmin tras dar permiso (OAuth). Oculta a buscadores.
_GV = """
  <main class="lab-page">
    <section class="section section-dark lab-top"><div class="container" style="max-width:640px">
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> GARMIN CONNECT</p>
        <h1 id="gv-t">CONECTANDO<br><span class="orange">CON GARMIN…</span></h1>
        <p class="section-intro" id="gv-m" aria-live="polite">Un momento: estamos guardando la conexión con tu cuenta de Garmin.</p>
        <p><a class="button button-orange" id="gv-b" href="/entrenos" hidden>Ir al editor</a></p>
      </div>
    </div></section>
  </main>
  <script>
  window.addEventListener("load", async () => {
    const t = document.getElementById("gv-t"), m = document.getElementById("gv-m"), b = document.getElementById("gv-b");
    try {
      const r = await Garmin.canjear();
      t.innerHTML = 'GARMIN<br><span class="orange">CONECTADO ✓</span>';
      const per = r.permisos || [], imp = !per.length || per.includes("WORKOUT_IMPORT");
      m.textContent = imp ? "Listo: ya puedes enviar entrenos directos a tu Garmin. Te llevamos al editor…" : "Conectado, pero no has dado permiso para importar entrenos. Actívalo en Garmin Connect → Ajustes → Aplicaciones conectadas → ENDURACE LAB.";
      b.href = r.volver; b.hidden = false;
      if (imp) setTimeout(() => location.replace(r.volver), 2500);
    } catch (e) {
      t.innerHTML = 'NO SE HA<br><span class="orange">PODIDO CONECTAR</span>';
      m.textContent = String(e); b.hidden = false;
    }
  });
  </script>
"""
_g = head("Conectar Garmin | ENDURACE LAB", "Conexión con Garmin Connect.", "garmin.html") + nav(current="Entrenos") + _GV + footer(scripts=["cuenta-config.js?v=3", "cuenta.js?v=22", "garmin.js?v=7"])
_g = re.sub(r'<link rel="canonical"[^>]*>', '<meta name="robots" content="noindex,nofollow">', _g, count=1)
open("garmin.html", "w", encoding="utf-8").write(limpia(_g))
print("ok garmin.html")

# ---------------------------------------------------------------- entrenador (panel con tus atletas). Privada: fuera de Google.
_css_cal = "\n".join(l for l in EDITOR.split("\n") if re.match(r"\s*(\.ed-cal|\.ed-hl|\.ed-dia|\.ed-para|\.ed-card|\.ed-msg|@media \(max-width:600px\)\{\.ed-cal)", l))
_EN = """
  <style>
""" + _css_cal + """
      .en-page .container{max-width:980px}
      .en-lista{list-style:none;margin:0 0 20px;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
      .en-lista button{width:100%;text-align:left;padding:16px 18px;border:1px solid #2a3138;background:#0d1115;color:var(--white);font:inherit;cursor:pointer;display:grid;gap:4px}
      .en-lista button[aria-pressed="true"]{border-color:var(--orange);box-shadow:inset 0 0 0 1px var(--orange);background:#1c140e}
      .en-lista button>b{font:700 1.3rem var(--font-head);text-transform:uppercase}
      .en-lista small b{color:var(--white)}
      .en-hint{color:var(--muted);font-size:.88rem;margin:-8px 0 18px}
      .en-lista small{color:var(--muted);font-size:.86rem;line-height:1.4}.en-lista .no{color:#f0a58a}
      .en-acc{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 16px}
      .en-inv{border-color:var(--orange)}
      .en-inv input{max-width:100%;font:inherit;color:var(--white);background:#0b0e12;border:1px solid #3a4148;padding:10px 12px;min-width:0;width:100%}
      .en-inv label{display:grid;gap:6px;font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:14px 0}
  </style>
  <main class="lab-page en-page">
    <section class="section section-dark lab-top"><div class="container">
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> ENTRENADORES</p>
        <h1>TUS ATLETAS,<br><span class="orange">DÍA A DÍA</span></h1>
        <p class="section-intro">Mira el calendario de tus atletas, lo que han hecho con su reloj y cómo va su forma, en un solo sitio.</p>
      </div>
      <p class="ed-msg" id="en-estado" aria-live="polite"></p>
      <div class="ed-card en-inv" id="en-inv" hidden>
        <h2 id="en-inv-t">Invitación</h2>
        <p class="ed-para" id="en-inv-p" style="margin:0"></p>
        <p id="en-inv-entra" hidden style="margin-top:14px"><a class="button button-orange" href="mi-cuenta?volver=entrenador">Entrar o crear cuenta gratis</a></p>
        <div id="en-inv-form" hidden>
          <label>Tu nombre (lo verá tu atleta)<input id="en-inv-nombre" type="text" maxlength="80" autocomplete="name"></label>
          <div class="en-acc"><button type="button" class="button button-orange" id="en-inv-ok">Aceptar y ser su entrenador</button><button type="button" class="text-link" id="en-inv-no" style="background:none;border:0;cursor:pointer">Ahora no</button></div>
          <p class="ed-msg" id="en-inv-msg" aria-live="polite"></p>
        </div>
      </div>
      <div class="ed-card" id="en-entra" hidden><h2>ENTRA EN TU CUENTA</h2><p class="ed-para" style="margin:0 0 14px">El panel de entrenador está dentro de tu cuenta de ENDURACE LAB.</p><a class="button button-orange" href="mi-cuenta?volver=entrenador">Entrar</a></div>
      <div id="en-panel" hidden>
        <ul class="en-lista" id="en-lista"></ul>
        <p class="en-hint" id="en-hint" hidden>Toca un atleta para ver su calendario y su informe.</p>
        <div class="ed-card" id="en-vacio" hidden><h2>AÚN NO TIENES ATLETAS</h2><p class="ed-para" style="margin:0">Pide a tus atletas que entren en <b>Mi cuenta → Ajustes → Tu entrenador</b>, creen un enlace de invitación y te lo manden. Al abrirlo, aceptas y aparecen aquí.</p></div>
        <div id="en-ficha" hidden>
          <div class="en-acc"><h2 id="en-nombre" style="margin:0;flex:1;font-size:2rem;text-transform:uppercase">Atleta</h2><a class="button button-orange" id="en-informe" href="laboratorio">Ver su informe ↗</a></div>
          <div class="ed-card">
            <div class="ed-cal-top"><button type="button" id="en-ant" aria-label="Mes anterior">‹</button><h2 id="en-mes">Mes</h2><button type="button" class="hoy" id="en-hoy">Hoy</button><button type="button" id="en-sig" aria-label="Mes siguiente">›</button></div>
            <div class="ed-cal" id="en-cal" role="grid"></div>
            <p class="ed-msg" id="en-cal-msg" aria-live="polite"></p>
          </div>
          <div class="ed-card ed-dia" id="en-dia"></div>
          <p><button type="button" class="text-link" id="en-dejar" style="background:none;border:0;cursor:pointer;color:var(--muted)">Dejar de ser su entrenador</button></p>
        </div>
      </div>
    </div></section>
  </main>
"""
_en = head("Entrenadores | ENDURACE LAB", "Panel de entrenador: el calendario, las actividades y el informe de tus atletas.", "entrenador.html") + nav(current="Entrenos") + _EN + footer(scripts=["cuenta-config.js?v=3", "cuenta.js?v=22", "garmin.js?v=7", "entrenador.js?v=1"])
_en = re.sub(r'<link rel="canonical"[^>]*>', '<meta name="robots" content="noindex,nofollow">', _en, count=1)
open("entrenador.html", "w", encoding="utf-8").write(limpia(_en))
print("ok entrenador.html")

# ---------------------------------------------------------------- cómo funciona y sobre
for file, title, desc, crumb, body, cur in [
    ("como-funciona.html", "Cómo funciona el laboratorio | ENDURACE LAB",
     "Cómo analiza ENDURACE LAB tus entrenos de Garmin, Strava, Intervals.icu o TrainingPeaks: forma y fatiga, intensidad, eficiencia, volumen y nutrición, explicados fácil.",
     "Cómo funciona", COMO_FUNCIONA, "Cómo funciona"),
    ("sobre.html", "Sobre mí: Joan y el Proyecto Calella | ENDURACE LAB",
     "Quién está detrás de ENDURACE LAB y su camino en abierto al IRONMAN de Calella 2027: entrenos reales, días buenos y malos, y lo que aprende por el camino.",
     "Sobre mí", SOBRE.replace("<!--CALELLA-->", calella.seccion()), "Sobre mí"),
]:
    ld = [crumbs_ld([("Inicio", ""), (crumb, file)]),
          {"@context": "https://schema.org", "@type": "AboutPage" if file == "sobre.html" else "WebPage", "name": title, "url": SITE + file, "inLanguage": "es",
           "publisher": {"@type": "Organization", "name": "ENDURACE LAB", "url": SITE}}]
    open(file, "w", encoding="utf-8").write(limpia(head(title, desc, file, jsonld=ld) + nav(current=cur) + body + footer()))
    print("ok", file)

# ---------------------------------------------------------------- blog
ARTICULOS = [
    dict(slug="forma-fatiga-frescura-ctl-atl-tsb", date="2026-11-27",
         title="Forma, fatiga y frescura: qué son el CTL, el ATL y el TSB de TrainingPeaks",
         summary="Las tres líneas del gráfico más famoso de TrainingPeaks, explicadas fácil: qué miden, cómo leerlas y qué valores vigilar.",
         body="""<p>Si usas TrainingPeaks habrás visto el gráfico de rendimiento, con una línea azul, una rosa y unas barras amarillas. Son la forma (CTL), la fatiga (ATL) y la frescura (TSB). Bien entendidas, te dicen si estás cargando, si te estás pasando o si llegas fresco a tu carrera.</p>
<h2>Todo parte del TSS</h2>
<p>El <strong>TSS</strong> (Training Stress Score) resume en un número cuánto te ha cargado una sesión, combinando duración e intensidad. Una hora a tu ritmo umbral equivale a 100 TSS. Para que sea fiable, tus umbrales (FTP, ritmo umbral o pulso umbral) tienen que estar bien configurados.</p>
<h2>Forma (CTL): lo que has construido</h2>
<p>Es la media de tu TSS diario de las últimas 6 semanas, aproximadamente. Sube despacio y representa tu capacidad para aguantar carga: tu forma de fondo.</p>
<h2>Fatiga (ATL): lo que llevas encima</h2>
<p>Es lo mismo, pero con la última semana. Sube y baja rápido: un par de días duros la disparan y un par de días suaves la bajan.</p>
<h2>Frescura (TSB): la diferencia</h2>
<p>Es la forma menos la fatiga. Como referencia orientativa:</p>
<ul><li><strong>Por debajo de −30:</strong> fatiga muy alta; riesgo de pasarte.</li>
<li><strong>Entre −30 y −10:</strong> fase productiva de carga.</li>
<li><strong>Entre −10 y +5:</strong> equilibrio.</li>
<li><strong>Entre +5 y +25:</strong> fresco; buen momento para competir.</li></ul>
<h2>Dos avisos importantes</h2>
<p><strong>Vigila lo rápido que sube la forma:</strong> subirla más de 5 a 8 puntos por semana durante varias semanas suele ser demasiado. Y <strong>revisa tus umbrales</strong>: si están desactualizados, el TSS sale inflado y todos estos números pierden sentido. Me pasó a mí: mis rodajes suaves marcaban un IF imposible porque mi ritmo umbral estaba mal.</p>
<p>Puedes ver tus tres líneas gratis subiendo tu exportación de TrainingPeaks al <a href="../laboratorio.html">informe del laboratorio</a>: te avisa si detecta umbrales mal configurados.</p>"""),
    dict(slug="como-calcular-zonas-entrenamiento", date="2026-11-27",
         title="Cómo calcular tus zonas de entrenamiento (y por qué las de tu reloj pueden fallar)",
         summary="Pulso máximo, pulso en reposo, ritmo umbral y FTP: cómo medirlos bien para que tus zonas sirvan de verdad.",
         body="""<p>Entrenar por zonas solo funciona si las zonas son tuyas. Muchos relojes parten de un pulso máximo estimado con la edad y el resultado puede estar desviado más de 10 pulsaciones. Así se calculan bien.</p>
<h2>1. Tu pulso máximo real</h2>
<p>La fórmula «220 − edad» es una media de población con mucho error individual. Mejor usa el pulso más alto que hayas registrado en un esfuerzo máximo reciente: el final de una carrera de 5K o unas series cuesta arriba muy duras, bien calentado.</p>
<h2>2. Tu pulso en reposo</h2>
<p>Mídelo al despertar, aún tumbado, durante varios días, y haz la media. Con el máximo y el reposo puedes usar el método de la reserva (Karvonen), que se adapta mejor a tu forma física.</p>
<h2>3. Tu ritmo umbral (carrera)</h2>
<p>Corre 30 minutos a tope en llano después de calentar y toma el ritmo medio de los últimos 20 minutos. Es una buena aproximación al ritmo que podrías sostener una hora.</p>
<h2>4. Tu FTP (bici)</h2>
<p>Tras un buen calentamiento, rueda 20 minutos lo más fuerte que puedas de forma constante y multiplica la potencia media por 0,95.</p>
<h2>5. Repite cada 6 a 8 semanas</h2>
<p>Tus zonas cambian con tu forma. Repite los tests en condiciones parecidas (mismo recorrido, hora y descanso previo) para poder comparar.</p>
<p>Con esos valores, calcula tus zonas de pulso, ritmo y potencia en la <a href="../calculadora-zonas-entrenamiento.html">calculadora de zonas</a>.</p>"""),
    dict(slug="calculadoras-del-laboratorio", date="2026-11-26",
         title="Calculadoras gratis en el laboratorio",
         summary="Predictor de tiempos, zonas de entrenamiento, nutrición en carrera y cuenta atrás, gratis y sin registrarte.",
         body="""<p>El laboratorio tiene herramientas que puedes usar ahora mismo desde tu navegador, sin crear cuenta y sin que se guarde ningún dato:</p>
<ul><li><a href="../calculadora-ritmo-maraton.html"><strong>Calculadora de tiempos y ritmos</strong></a>: parte de una marca reciente y estima tus tiempos en 5K, 10K, media maratón y maratón.</li>
<li><a href="../calculadora-zonas-entrenamiento.html"><strong>Zonas de entrenamiento</strong></a>: pulso, ritmo de carrera y potencia en bici a partir de tus valores.</li>
<li><a href="../calculadora-nutricion-carrera.html"><strong>Nutrición en carrera</strong></a>: hidratos, líquido y sodio orientativos según la duración de la prueba y el calor.</li>
<li><a href="../calculadora-ritmo-tiempo.html"><strong>Ritmo y tiempo</strong></a>: pon tu ritmo y mira tu tiempo final, o al revés, con tus pasos intermedios.</li>
<li><a href="../calculadora-vo2max.html"><strong>Tu VO2máx</strong></a>: tu VO2máx estimado con una marca reciente y tus ritmos de entrenamiento.</li>
<li><a href="../calculadora-tiempo-triatlon.html"><strong>Tiempo en triatlón</strong></a>: cuánto harías en un sprint, un olímpico, un half o un Ironman.</li>
<li><a href="../cuenta-atras-carrera.html"><strong>Cuenta atrás</strong></a>: cuántas semanas faltan para tu carrera y en qué fase deberías estar.</li></ul>
<p>Recuerda que son estimaciones. Úsalas como punto de partida, contrástalas con tus sensaciones y pruébalas en entrenamientos antes de aplicarlas el día de la carrera.</p>"""),
    dict(slug="bienvenida-al-laboratorio", date="2026-11-26",
         title="Bienvenida al laboratorio",
         summary="Qué es ENDURACE LAB y qué vas a encontrar aquí cada semana.",
         body="""<p>ENDURACE LAB nace con una idea sencilla: entrenar mejor empieza por mirar tus datos con calma y tomar decisiones a partir de ellos, no de modas.</p>
<p>Cada semana publicaré aquí una entrada corta con una de estas cosas:</p>
<ul><li>un experimento propio, con sus números;</li><li>una pregunta frecuente sobre entrenamiento o nutrición, respondida con claridad;</li><li>un resultado o un aprendizaje de mi propia preparación.</li></ul>
<p>Si quieres ver cómo está repartida tu carga ahora mismo, prueba el <a href="../laboratorio.html">informe del laboratorio</a>: lo analiza todo en tu navegador y no guardamos nada.</p>"""),
]

# Artículos con fecha: solo se publican a partir de su día (hora de Madrid).
# HOY=2026-12-31 python3 _build/generar_paginas.py  → para previsualizar los que aún no tocan.
HOY = os.environ.get("HOY") or datetime.now(ZoneInfo("Europe/Madrid")).date().isoformat()
ARTICULOS += PROGRAMADOS
ARTICULOS = [a for a in ARTICULOS if a["date"] <= HOY]

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
fecha = lambda d: f"{int(d[8:])} de {MESES[int(d[5:7]) - 1]} de {d[:4]}"
os.makedirs("blog", exist_ok=True)
ARTICULOS.sort(key=lambda a: a["date"], reverse=True)

# Enlaces de cada artículo a las páginas donde se pone en práctica (planes, ritmos, calculadoras), según de qué hable
PRACTICA = [
    (r"empezar a correr|desde cero|correr y caminar", "planes/plan-empezar-a-correr", "PLAN GRATIS · 3 DÍAS", "Empezar a correr"),
    (r"media marat", "planes/plan-media-maraton", "PLAN GRATIS · 4 DÍAS", "Plan de media maratón"),
    (r"\b10 ?K\b|10 km", "planes/plan-10k", "PLAN GRATIS · 3 DÍAS", "Mejora tu 10K"),
    (r"triatl", "planes/plan-triatlon-principiantes", "PLAN GRATIS · 5 DÍAS", "Empezar en triatlón"),
    (r"marat[oó]n", "ritmo/", "PARCIALES · RITMOS DE ENTRENO", "Ritmo para tu maratón"),
    (r"zonas?\b|pulso|frecuencia cardiaca", "calculadora-zonas-entrenamiento.html", "PULSO · RITMO · POTENCIA", "Tus zonas"),
    (r"geles|hidratos|nutrici", "calculadora-nutricion-carrera.html", "HIDRATOS · LÍQUIDO · SODIO", "Nutrición en carrera"),
    (r"VO2", "calculadora-vo2max.html", "VDOT · RITMOS DE ENTRENO", "Tu VO2máx"),
    (r"Garmin|reloj", "entrenos", "GARMIN · COROS · SUUNTO · WAHOO", "Tu entreno en tu reloj"),
    (r".", "planes/", "RUNNING · TRIATLÓN · BICI · NATACIÓN", "Planes gratis"),
]


def practica(a):
    texto, vistos, out = a["title"] + " " + re.sub(r"<[^>]+>", " ", a["body"]), set(), []
    for pat, u, k, t in PRACTICA:
        if len(out) == 3: break
        if u not in vistos and re.search(pat, texto, re.I):
            vistos.add(u); out.append(f'<a class="more-tool" href="../{u}"><span class="tile-k">{k}</span><b>{t}</b><span class="tile-go" aria-hidden="true">↗</span></a>')
    return f'<div class="more-posts practica"><p class="eyebrow">PARA PONERLO EN PRÁCTICA</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">{"".join(out)}</div></div>'


for i, a in enumerate(ARTICULOS):
    path = f"blog/{a['slug']}.html"
    ld = [{"@context": "https://schema.org", "@type": "BlogPosting", "headline": a["title"], "description": a["summary"], "datePublished": a["date"],
           "inLanguage": "es", "mainEntityOfPage": SITE + path, "image": SITE + "og-image.jpg",
           "author": {"@type": "Person", "name": "Joan Espasa"}, "publisher": {"@type": "Organization", "name": "ENDURACE LAB", "logo": {"@type": "ImageObject", "url": SITE + "logo.svg"}}},
          crumbs_ld([("Inicio", ""), ("Blog", "blog.html"), (a["title"], path)])]
    otros = [x for x in ARTICULOS if x is not a][:3]
    more = "".join(f'<a class="post" href="{x["slug"]}.html"><div class="date">{fecha(x["date"])}</div><h3>{html.escape(x["title"])}</h3></a>' for x in otros)
    # títulos largos sin la marca detrás: Google corta a unos 60 caracteres y la marca ya sale en el resultado
    titulo = a["title"] if len(a["title"]) > 48 else f"{a['title']} | ENDURACE LAB"
    page = head(titulo, a["summary"], path, pre="../", jsonld=ld, og_type="article") + nav("../", "Blog") + f"""
  <main>
    <section class="section section-dark"><div class="container blog-post">
      <nav class="crumbs" aria-label="Migas de pan"><a href="../index.html">Inicio</a> / <a href="../blog.html">Blog</a></nav>
      <p class="eyebrow">CUADERNO DE LABORATORIO · {fecha(a['date']).upper()}</p>
      <h1>{html.escape(a['title'])}</h1>
      <p class="post-lead">{html.escape(a['summary'])}</p>
      <article class="seo-text">{a['body']}</article>
      {practica(a)}
      <div class="lab-cta"><div><p class="eyebrow">PRUÉBALO GRATIS</p><h2>TUS DATOS, TRADUCIDOS</h2><p>Sube tus entrenamientos de Garmin, Strava, Intervals.icu o TrainingPeaks y descubre tu forma, tu intensidad y si tu motor mejora.</p></div><div class="lab-cta-actions"><a class="button button-orange" href="../laboratorio.html">Abrir el laboratorio <span>↗</span></a><a class="text-link" href="../pro">Conoce LAB PRO <span>↗</span></a></div></div>
      <div class="more-posts"><p class="eyebrow">SIGUE LEYENDO</p>{more}</div>
    </div></section>
  </main>
""" + footer("../")
    open(path, "w", encoding="utf-8").write(limpia(page))
    print("ok", path)

lista = "".join(f'<a class="post" href="blog/{a["slug"]}.html"><div class="date">{fecha(a["date"])}</div><h2>{html.escape(a["title"])}</h2><p>{html.escape(a["summary"])}</p></a>' for a in ARTICULOS)
idx = head("Blog: entrenamiento con datos para triatlón y running | ENDURACE LAB",
           "Artículos sobre entrenamiento, zonas, carga y nutrición en triatlón, running y ciclismo, explicados con datos reales.", "blog.html") + nav(current="Blog") + f"""
  <main>
    <section class="section section-dark"><div class="container blog-index">
      <div class="section-heading"><p class="eyebrow"><span class="dot"></span> CUADERNO DE LABORATORIO</p><h1>ENTRENA<br><span class="orange">CON DATOS</span></h1>
      <p class="section-intro">Un experimento, una idea o un resultado cada semana sobre entrenamiento y nutrición en triatlón, running y ciclismo.</p></div>
      <div class="post-list">{lista}</div>
    </div></section>
  </main>
""" + footer()
open("blog.html", "w", encoding="utf-8").write(limpia(idx))
json.dump([{k: a[k] for k in ("slug", "date", "title", "summary")} | {"url": f"blog/{a['slug']}"} for a in ARTICULOS],
          open("posts.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("ok blog.html + posts.json")

# ---------------------------------------------------------------- sitemap
# Todas las páginas indexables que existen (también /en/, ritmo/ y planes/), con su fecha real: ver sitemap.py
import sitemap  # noqa: E402
print("ok sitemap.xml:", sitemap.escribir(), "páginas")
