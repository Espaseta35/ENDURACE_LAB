#!/usr/bin/env python3
"""ENDURACE LAB · Páginas para búsquedas concretas (solo en español):
  ritmo/<objetivo>.html  → «ritmo para un maratón en 3:30», «10K en 50 minutos»… (+ ritmo/index.html)
  planes/<plan>.html     → una página por cada plan de semana de Entrenos (+ planes/index.html)
Usa la misma cabecera, menú y pie que generar_paginas.py (plantilla.py) y los planes de editor.js
(datos_editor.py). Ejecutar desde la raíz:  python3 _build/generar_seo.py  y después  python3 _build/sitemap.py"""
import html, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantilla import head, nav, footer, faq_html, faq_ld, crumbs_ld, ft, limpia, SITE  # noqa: E402
from datos_editor import PLANES, PARA, TIPOS  # noqa: E402
from carreras_datos import CARRERAS  # noqa: E402
from puertos_datos import PUERTOS  # noqa: E402
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = "../"


def fin(page, carpeta):
    """URLs limpias también para las páginas nuevas (aún no están en git) y migas a la portada de la carpeta."""
    import re
    page = limpia(page).replace('href="index.html"', f'href="{P}{carpeta}/"')
    page = re.sub(r'((?:\.\./)?(?:ritmo|planes)/[a-z0-9-]+)\.html', r"\1", page)
    return re.sub(r'href="([a-z0-9-]+)\.html', r'href="\1', page)

# ---------------------------------------------------------------- VDOT (igual que calc.js)
O2 = lambda v: -4.6 + .182258 * v + .000104 * v * v
PCT = lambda t: .8 + .1894393 * math.exp(-.012778 * t) + .2989558 * math.exp(-.1932605 * t)
VD = lambda m, s: O2(m / (s / 60)) / PCT(s / 60)
VEL = lambda o: (-.182258 + math.sqrt(.182258 ** 2 + 4 * .000104 * (4.6 + o))) / (2 * .000104)
PACE = lambda o: 60000 / VEL(o)


def tiempo(m, V):
    lo, hi = 60, 36000
    for _ in range(60):
        md = (lo + hi) / 2
        lo, hi = (md, hi) if VD(m, md) > V else (lo, md)
    return lo


coma = lambda x, d=1: f"{x:.{d}f}".replace(".", ",")


def legible(s, dist=""):
    """3:30:00 → «3:30», 50:00 → «50 minutos» (en 5K y 10K, siempre en minutos: «60 minutos»)"""
    s = round(s); h, m = s // 3600, s % 3600 // 60
    return f"{s // 60} minutos" if dist in ("10k", "5k") or not h else f"{h}:{m:02d}"


# ---------------------------------------------------------------- objetivos
D = {
    "maraton": dict(km=42.195, nom="maratón", un="un maratón", N="MARATÓN", slug="maraton-en", plan="plan-media-maraton",
                    parc=[5, 10, 15, 20, 21.0975, 25, 30, 35, 40, 42.195],
                    arts=[("tiempo-maraton-segun-10k", "¿Cuánto harás en maratón según tu 10K?"), ("cuantos-geles-maraton", "¿Cuántos geles necesitas en un maratón?"), ("semana-antes-del-maraton", "La semana antes del maratón")],
                    calcs=[("calculadora-ritmo-tiempo", "Ritmo y tiempo, con parciales"), ("calculadora-nutricion-carrera", "Nutrición en carrera"), ("calculadora-ritmo-maraton", "Tiempos y ritmos")],
                    consejos=["<strong>Sal 5 segundos por kilómetro más lento</strong> los primeros 5 km. Lo que ganas saliendo rápido lo pierdes con intereses a partir del 30.",
                              "<strong>Come desde el principio</strong>: de 60 a 90 g de hidratos por hora, empezando hacia el kilómetro 5 y probado antes en tus tiradas largas.",
                              "<strong>Si hace calor, manda el pulso.</strong> Con más de 20 °C, cuenta con ir algo más lento de lo que dice esta tabla."]),
    "media": dict(km=21.0975, nom="media maratón", un="una media maratón", N="MEDIA MARATÓN", slug="media-maraton-en", plan="plan-media-maraton",
                  parc=[5, 10, 15, 20, 21.0975],
                  arts=[("tiempo-maraton-segun-10k", "¿Cuánto harás en maratón según tu 10K?"), ("regla-80-20-entrenamiento", "La regla 80/20"), ("cuantos-geles-maraton", "Geles y nutrición en carrera")],
                  calcs=[("calculadora-ritmo-tiempo", "Ritmo y tiempo, con parciales"), ("calculadora-ritmo-maraton", "Tiempos y ritmos"), ("calculadora-vo2max", "Tu VO2máx")],
                  consejos=["<strong>Los primeros 3 km tienen que parecerte fáciles.</strong> Si vas sobrado al 10, ya habrá tiempo de apretar.",
                            "<strong>A partir de 1 h 30 min de carrera, lleva un gel o dos</strong> y tómalos hacia el kilómetro 8 y el 15.",
                            "<strong>Del 15 al 18 es donde se decide la media.</strong> Concéntrate en mantener el ritmo, no en lo que falta."]),
    "10k": dict(km=10, nom="10K", un="un 10K", N="10K", slug="10k-en", plan="plan-10k", parc=list(range(1, 11)),
                arts=[("regla-80-20-entrenamiento", "La regla 80/20"), ("como-calcular-zonas-entrenamiento", "Cómo calcular tus zonas"), ("tiempo-maraton-segun-10k", "Qué maratón harías con tu 10K")],
                calcs=[("calculadora-ritmo-tiempo", "Ritmo y tiempo, con parciales"), ("calculadora-vo2max", "Tu VO2máx"), ("calculadora-zonas-entrenamiento", "Zonas de entrenamiento")],
                consejos=["<strong>El primer kilómetro, como mucho 5 segundos más rápido que tu ritmo.</strong> Con la salida y los nervios, es fácil irse 15 segundos por encima.",
                          "<strong>Del 4 al 7 es donde más se pierde.</strong> Si el ritmo cae, céntrate en la cadencia y en los brazos.",
                          "<strong>Calienta 10 a 15 minutos</strong> con dos o tres aceleraciones cortas. En un 10K no hay tiempo de entrar en calor durante la carrera."]),
    "5k": dict(km=5, nom="5K", un="un 5K", N="5K", slug="5k-en", plan="plan-10k", parc=[1, 2, 3, 4, 5],
               arts=[("regla-80-20-entrenamiento", "La regla 80/20"), ("como-calcular-zonas-entrenamiento", "Cómo calcular tus zonas"), ("pulso-maximo-220-menos-edad", "Tu pulso máximo real")],
               calcs=[("calculadora-ritmo-tiempo", "Ritmo y tiempo, con parciales"), ("calculadora-vo2max", "Tu VO2máx"), ("calculadora-ritmo-maraton", "Tiempos y ritmos")],
               consejos=["<strong>Un 5K se corre casi entero por encima del umbral.</strong> El tercer kilómetro es el más duro: cuenta con ello.",
                         "<strong>Calienta de verdad</strong>: 15 minutos suaves y tres aceleraciones de 20 segundos. Sales a ritmo desde el primer metro.",
                         "<strong>Guarda algo para el último kilómetro.</strong> Si vas bien en el 4, ahí es cuando se aprieta."]),
}
OBJETIVOS = [("maraton", h * 3600 + m * 60) for h, m in [(3, 0), (3, 15), (3, 30), (3, 45), (4, 0), (4, 15), (4, 30), (5, 0)]] + \
            [("media", h * 3600 + m * 60) for h, m in [(1, 30), (1, 40), (1, 45), (1, 50), (2, 0), (2, 15)]] + \
            [("10k", m * 60) for m in (40, 45, 50, 55, 60)] + [("5k", m * 60) for m in (20, 25, 30)]
# Kilómetros a la semana que suele llevar quien hace esa marca (orientativo)
def km_semana(dist, t):
    tabla = {"maraton": [(3.1 * 3600, "70 y 100"), (3.6 * 3600, "55 y 75"), (4.1 * 3600, "45 y 60"), (99999, "35 y 50")],
             "media": [(1.6 * 3600, "50 y 65"), (1.9 * 3600, "35 y 50"), (99999, "25 y 40")],
             "10k": [(43 * 60, "45 y 60"), (52 * 60, "30 y 45"), (99999, "20 y 30")],
             "5k": [(22 * 60, "35 y 50"), (27 * 60, "20 y 35"), (99999, "15 y 25")]}[dist]
    return next(r for lim, r in tabla if t < lim)


def slug_obj(dist, t):
    s = round(t); h, m = s // 3600, s % 3600 // 60
    return f"{D[dist]['slug']}-{s // 60}-minutos" if dist in ("10k", "5k") else f"{D[dist]['slug']}-{h}-{m:02d}"


def ritmo_pagina(dist, t):
    d = D[dist]; km = d["km"]; V = VD(km * 1000, t)
    pace, kmh, nombre = t / km, km / (t / 3600), legible(t, dist)
    slug = slug_obj(dist, t); path = f"ritmo/{slug}"
    titulo = f"Ritmo para {d['un']} en {nombre}: {ft(pace)}/km, parciales y entrenos"
    desc = f"Para {d['un']} en {nombre} tienes que ir a {ft(pace)} por kilómetro ({coma(kmh)} km/h). Tus parciales, la marca que necesitas en otras distancias y a qué ritmo entrenar."
    otras = [(k, n) for k, n in [(5, "5K"), (10, "10K"), (21.0975, "media maratón"), (42.195, "maratón")] if k != km]
    equiv = "".join(f"<tr><td>{n[0].upper() + n[1:]}</td><td>{ft(tiempo(k * 1000, V) / k)} /km</td><td>{ft(tiempo(k * 1000, V))}</td></tr>" for k, n in otras)
    parc = "".join(f"<tr><td>{'Media' if p == 21.0975 and dist == 'maraton' else 'Meta' if p == km else (coma(p, 0) + ' km')}</td><td>{ft(pace * p)}</td></tr>" for p in d["parc"])
    E1, E2 = PACE(V * .70), PACE(V * .62)
    M = tiempo(42195, V) / 42.195
    ent = [("Rodaje suave", f"{ft(E1)} a {ft(E2)} /km", "La mayor parte de tu semana. Si dudas, más lento."),
           ("Ritmo de maratón", f"{ft(M)} /km", "Bloques largos dentro de la tirada del fin de semana."),
           ("Umbral", f"{ft(PACE(V * .88))} /km", "Por ejemplo, 3 × 10 min con 2 min suaves."),
           ("Series largas", f"{ft(PACE(V * .975))} /km", "Por ejemplo, 5 × 1.000 m con 2 min trotando."),
           ("Series cortas", f"{ft(PACE(V * 1.05))} /km", "Por ejemplo, 10 × 200 m con recuperación completa.")]
    ent_html = "".join(f"<tr><td><strong>{a}</strong></td><td>{c}</td><td>{b}</td></tr>" for a, b, c in ent)
    hermanos = [x for x in OBJETIVOS if x[0] == dist and x[1] != t]
    rel_obj = "".join(f'<a class="more-tool" href="{slug_obj(dd, tt)}.html"><span class="tile-k">{D[dd]["N"]}</span><b>En {legible(tt, dd)}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for dd, tt in hermanos)
    rel_calc = "".join(f'<li><a href="{P}{u}.html">{n}</a></li>' for u, n in d["calcs"])
    rel_art = "".join(f'<li><a href="{P}blog/{u}.html">{n}</a></li>' for u, n in d["arts"])
    plan = next(p for p in PLANES_SEO if p["slug"] == d["plan"])
    suyas = [f'<a href="{P}carreras/{c["slug"]}?t={t // 3600}-{t // 60 % 60:02d}-{t % 60:02d}">{c["corto"].replace("Media de ", "")}</a>' for c in sorted(CARRERAS, key=lambda c: c["d"]) if c["dist"] == dist]
    if len(suyas) == 1: suyas = ["", suyas[0]]
    donde = f"{', '.join(suyas[:-1])} o {suyas[-1]}" if len(suyas) > 1 and suyas[0] else f"el {suyas[-1]}" if suyas else ""
    en_carrera = f"""
        <h2>Este ritmo, en tu carrera</h2>
        <p>En llano se trata de ir siempre igual. Con cuestas hay que repartir. Mira a qué hora pasarías por cada kilómetro, ya con tu tiempo puesto, en {donde}.</p>""" if suyas else ""
    otras_txt = " y ".join(f"<strong>{ft(tiempo(k * 1000, V))}</strong> en {n}" for k, n in otras[-2:] if True)
    faqs = [(f"¿A qué ritmo hay que ir para hacer {d['un']} en {nombre}?",
             f"A {ft(pace)} por kilómetro de media, que son {coma(kmh)} km/h. " + (f"Pasarías la media maratón en {ft(pace * 21.0975)}." if dist == "maraton" else f"Pasarías por la mitad en {ft(t / 2)}.")),
            (f"¿Qué marca necesito en otras distancias para {d['un']} en {nombre}?",
             f"Un {d['nom']} en {nombre} equivale a un VO2máx estimado (VDOT) de {coma(V)}, que corresponde a unos " + ", ".join(f"{ft(tiempo(k * 1000, V))} en {n}" for k, n in otras) + ". Si tus marcas recientes están claramente por encima, el objetivo es ambicioso."),
            ("¿Cuántos kilómetros a la semana hace falta correr?",
             f"Es muy orientativo y depende de tu experiencia, pero quien hace {d['un']} en {nombre} suele correr entre {km_semana(dist, t)} km a la semana en las semanas fuertes de la preparación. Más importante que el número es subir poco a poco y que la mayor parte sea suave."),
            ("¿Es mejor ir a ritmo constante?",
             "Sí. Ir a ritmo constante, o un poco más rápido en la segunda mitad, es lo que mejor funciona para casi todo el mundo. Salir rápido para «guardar tiempo» suele acabar costando más de lo que se gana.")]
    ld = [faq_ld(faqs), crumbs_ld([("Inicio", ""), ("Ritmos por objetivo", "ritmo/"), (f"{d['N'].capitalize()} en {nombre}", path)])]
    body = f"""
  <main class="lab-page calc-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}index.html">Inicio</a> / <a href="{P}ritmo/">Ritmos por objetivo</a> / <span>{d['N'].capitalize() if dist in ('maraton', 'media') else d['N']} en {nombre}</span></nav>
      <div class="section-heading">
        <p class="eyebrow">RITMO OBJETIVO</p>
        <h1>{d['N']} EN {nombre.upper()}<br><span class="orange">A {ft(pace)} /KM</span></h1>
        <p class="section-intro">Para hacer {d['un']} en {nombre} tienes que ir a <strong>{ft(pace)} por kilómetro</strong> de media. Aquí tienes tus parciales, la marca que necesitas en otras distancias y a qué ritmo hacer cada entreno.</p>
      </div>
      <div class="result-cards" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));max-width:960px">
        <div class="rcard me"><span class="rk">RITMO MEDIO</span><b>{ft(pace)}<small> /km</small></b><span class="rs">{coma(kmh)} km/h</span></div>
        <div class="rcard"><span class="rk">VO2MÁX ESTIMADO</span><b>{coma(V)}</b><span class="rs">VDOT de Jack Daniels</span></div>
        <div class="rcard"><span class="rk">{'PASO POR LA MEDIA' if dist == 'maraton' else 'PASO POR LA MITAD'}</span><b>{ft(pace * 21.0975) if dist == 'maraton' else ft(t / 2)}</b><span class="rs">a ritmo constante</span></div>
      </div>
    </div></section>

    <section class="section section-dark seo-sec"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>Tus parciales a ritmo constante</h2>
        <div class="scroll"><table><tr><th>Punto</th><th>Tiempo de paso</th></tr>{parc}</table></div>{en_carrera}
        <h2>¿Qué marca necesitas en otras distancias?</h2>
        <p>Con la fórmula VDOT de Jack Daniels, {d['un']} en {nombre} equivale a {otras_txt}. Si ya tienes esas marcas recientes, el objetivo es realista.</p>
        <div class="scroll"><table><tr><th>Distancia</th><th>Ritmo</th><th>Marca equivalente</th></tr>{equiv}</table></div>
        <h2>A qué ritmo entrenar</h2>
        <p>Estos son los ritmos de entrenamiento que corresponden a ese nivel. Úsalos como punto de partida y ajústalos con tus sensaciones y tu pulso.</p>
        <div class="scroll"><table><tr><th>Entreno</th><th>Cómo usarlo</th><th>Ritmo</th></tr>{ent_html}</table></div>
        <p>Puedes montar cualquiera de estos entrenos con tus ritmos y mandarlo a tu Garmin, Coros, Suunto o Wahoo en <a href="{P}entrenos#crear">Entrenos</a>.</p>
        <h2>Tres consejos para el día de la carrera</h2>
        <ul>{''.join(f'<li>{c}</li>' for c in d['consejos'])}</ul>
        <h2>Tu semana de entrenamiento</h2>
        <p>Si no sabes por dónde empezar, el <a href="{P}planes/{plan['slug']}.html">{plan['titulo'].split(':')[0][0].lower() + plan['titulo'].split(':')[0][1:]}</a> te da una semana tipo ({plan['dsc'].lower()}) que se monta con tus ritmos y se envía a tu reloj.</p>
        <h2>Sigue con</h2>
        <ul>{rel_calc}{rel_art}</ul>
        <p><small>Son estimaciones para corredores con un entrenamiento adecuado para la distancia. El calor, el desnivel y el viento cambian mucho el ritmo real.</small></p>
      </article>
      <aside class="seo-aside">
        <p class="eyebrow">OTROS OBJETIVOS</p>
        {rel_obj}
        <a class="quiz-mini" href="{P}calculadora-ritmo-tiempo.html"><b>Otro tiempo</b><span>Calcula tu ritmo para cualquier objetivo ↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(faqs)}</div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">ENTRENA A TU RITMO</p><h2>TUS ENTRENOS<br><span>EN TU RELOJ</span></h2><p>Elige un plan de semana o crea tu entreno con tus ritmos y envíalo a tu Garmin, Coros, Suunto o Wahoo con un toque. Gratis.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="{P}entrenos">Ir a Entrenos ↗</a><a class="text-link" href="{P}laboratorio.html#informe">Analiza tus entrenos <span>↗</span></a></div></div></section>
  </main>
"""
    page = head(f"{titulo} | ENDURACE LAB", desc, path, pre=P, jsonld=ld) + nav(P) + body + footer(P)
    return path, page, (dist, t, nombre, pace)


# ---------------------------------------------------------------- planes
DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
DEPN = {"Run": "Carrera", "Swim": "Natación", "Ride": "Bici"}
dur = lambda m: f"{m // 60} h {m % 60:02d} min".replace(" 00 min", "") if m >= 60 else f"{m} min"
EXTRA = {
    "empezar": dict(slug="plan-empezar-a-correr", titulo="Plan para empezar a correr desde cero: 3 días a la semana, gratis",
                    desc="Plan gratis para empezar a correr desde cero: 3 días a la semana alternando correr y caminar, con cada sesión explicada. Se monta con tu nivel y se envía a tu reloj.",
                    h1=("EMPIEZA A CORRER", "DESDE CERO"), kw="empezar a correr",
                    progreso="<p>Repite la semana hasta que acabes las tres sesiones con ganas de más. Entonces sube de nivel en el editor: más minutos corriendo y menos caminando. Mucha gente llega a correr 30 minutos seguidos en unas 8 a 10 semanas, pero cada cuerpo lleva su ritmo.</p><p>Si un día te duele algo que no es cansancio normal (una rodilla, la tibia, el tendón de Aquiles), para y descansa un par de días. Al empezar, los tendones y las articulaciones tardan más en adaptarse que el corazón.</p>",
                    faqs=[("¿Cuánto tiempo se tarda en correr 30 minutos seguidos?", "Depende de cada persona, pero con tres días a la semana mucha gente lo consigue en 8 a 10 semanas. La clave es no saltarse el caminar al principio."),
                          ("¿A qué ritmo tengo que correr?", "Tan despacio como para poder hablar sin ahogarte. Al empezar no hay ritmo demasiado lento."),
                          ("¿Puedo correr días seguidos?", "Al principio es mejor dejar un día de descanso entre medias. Así el cuerpo asimila el entreno y se reduce el riesgo de lesión.")]),
    "10k": dict(slug="plan-10k", titulo="Plan para mejorar tu 10K: 3 días a la semana, gratis",
                desc="Plan gratis para bajar tu marca de 10K con 3 días a la semana: series, rodaje suave y tirada larga, con tus ritmos y enviado a tu Garmin, Coros, Suunto o Wahoo.",
                h1=("MEJORA TU 10K", "EN 3 DÍAS"), kw="10K",
                progreso="<p>Semanas 1 a 3: sube la tirada larga unos 5 a 10 minutos cada semana y añade una serie más en el día de series. Semana 4: más suave, con un 20 o 30 % menos de tiempo. Después, repite el ciclo con algo más de carga.</p><p>A las 6 u 8 semanas, haz un test o una carrera de 10K y actualiza tus ritmos para que el plan siga siendo tuyo.</p>",
                faqs=[("¿Cuántas semanas hacen falta para mejorar mi 10K?", "Con constancia, en 6 a 8 semanas ya se nota. A partir de ahí, la mejora sigue si vas subiendo la carga poco a poco."),
                      ("¿Por qué solo un día de series?", "Porque el resto del trabajo es lo que te deja asimilarlas. Más días duros suelen traer más cansancio, no más mejora."),
                      ("¿A qué ritmo hago las series?", "Las series largas van a tu ritmo de 5K. Si conoces tu marca, mira tus ritmos en las páginas de <a href=\"../ritmo/\">ritmo por objetivo</a> o en la <a href=\"../calculadora-vo2max.html\">calculadora de VO2máx</a>.")]),
    "half": dict(slug="plan-media-maraton", titulo="Plan de media maratón: 4 días a la semana, gratis",
                 desc="Plan gratis de media maratón con 4 días a la semana: umbral, series cortas, rodaje suave y tirada larga, con tus ritmos y enviado a tu reloj con un toque.",
                 h1=("TU MEDIA MARATÓN", "EN 4 DÍAS"), kw="media maratón",
                 progreso="<p>Ve alargando la tirada del fin de semana hasta 1 h 45 min o 2 h en las semanas fuertes, y alarga los bloques de umbral. Cada 3 o 4 semanas, mete una semana más suave.</p><p>Las dos últimas semanas antes de la carrera, baja el volumen y mantén algo de ritmo. Llegar fresco vale más que una tirada extra.</p>",
                 faqs=[("¿Cuántas semanas necesito para preparar una media maratón?", "Si ya corres con regularidad, de 10 a 12 semanas es un buen plazo. Si vienes de cero, empieza antes por el <a href=\"plan-empezar-a-correr.html\">plan para empezar a correr</a>."),
                       ("¿Qué distancia tiene que tener la tirada más larga?", "Para la mayoría, entre 16 y 20 km, o de 1 h 45 min a 2 h. Más no suele compensar el cansancio que deja."),
                       ("¿A qué ritmo tengo que ir el día de la carrera?", "Mira tu objetivo en las páginas de <a href=\"../ritmo/\">ritmo por objetivo</a>, con tus parciales y los ritmos de entrenamiento.")]),
    "tri": dict(slug="plan-triatlon-principiantes", titulo="Plan de triatlón para principiantes: 5 días a la semana, gratis",
                desc="Plan gratis para empezar en triatlón: 2 días de natación, 1 de bici y 2 de carrera a intensidad baja, con cada sesión explicada y enviada a tu reloj.",
                h1=("EMPIEZA EN TRIATLÓN", "NADAR, BICI Y CORRER"), kw="triatlón",
                progreso="<p>Las primeras semanas, todo suave: estás construyendo la base y la técnica. Cuando la semana te salga cómoda, alarga la salida en bici y la carrera del domingo unos 10 minutos.</p><p>Más adelante, prueba algún día a correr 10 o 15 minutos nada más bajarte de la bici. Es lo que más se nota el día de la carrera.</p>",
                faqs=[("¿Cuál es el triatlón más corto para empezar?", "El sprint: 750 m nadando, 20 km en bici y 5 km corriendo. Mira cuánto harías en la <a href=\"../calculadora-tiempo-triatlon.html\">calculadora de tiempo en triatlón</a>."),
                      ("¿Qué hago si no tengo tiempo para los 5 días?", "Recorta la carrera antes que la natación. En el agua, la técnica se pierde rápido si dejas de ir."),
                      ("¿Necesito una bici de triatlón?", "No. Para empezar sirve cualquier bici de carretera, e incluso una de montaña en un sprint.")]),
    "bici": dict(slug="plan-ciclismo", titulo="Plan de ciclismo para mejorar en bici: 3 días a la semana, gratis",
                 desc="Plan gratis para mejorar en bici con 3 días a la semana: umbral, tempo y una salida larga en Z2, con tus vatios a partir de tu FTP y enviado a tu reloj o al rodillo.",
                 h1=("MEJORA EN BICI", "EN 3 DÍAS"), kw="bici",
                 progreso="<p>Alarga los bloques de umbral y de tempo un par de minutos cada semana y la salida larga unos 15 minutos. Cada 3 o 4 semanas, una semana más suave.</p><p>Repite el test de FTP cada 6 semanas y actualízalo en Mi cuenta: así los vatios de cada sesión siguen siendo los tuyos.</p>",
                 faqs=[("¿Qué es el FTP?", "La potencia que podrías sostener durante una hora, aproximadamente. Calcula tus zonas en la <a href=\"../calculadora-zonas-entrenamiento.html\">calculadora de zonas</a>."),
                       ("¿Puedo hacerlo en rodillo?", "Sí. Las sesiones de umbral y tempo salen incluso mejor en rodillo, porque no hay cruces ni bajadas. Y la salida larga la puedes cambiar por <a href=\"../puertos/\">un puerto de verdad</a>."),
                       ("¿Y si no tengo potenciómetro?", "Puedes hacerlas por pulso o por sensaciones. Cada sesión explica cómo debe sentirse.")]),
    "nado": dict(slug="plan-natacion", titulo="Plan de natación para nadar mejor: 3 días a la semana, gratis",
                 desc="Plan gratis de natación con 3 días a la semana: técnica, base aeróbica y series a tu ritmo umbral (CSS), con tus ritmos por 100 m y enviado a tu reloj.",
                 h1=("NADA MEJOR", "EN 3 DÍAS"), kw="natación",
                 progreso="<p>Cada semana, añade una serie más en el día aeróbico y en el de umbral. Cada mes, repite el test (un 400 y un 200 a tope, con descanso entre medias) para actualizar tu ritmo por 100 m.</p><p>En la sesión de técnica, elige un solo detalle cada día. Mejorar la técnica ahorra más energía que nadar más fuerte.</p>",
                 faqs=[("¿Qué es el CSS en natación?", "Tu ritmo umbral por 100 m: el que podrías sostener unos 30 minutos. Se calcula con un 400 y un 200 a tope."),
                       ("¿Cuántos metros tiene cada sesión?", "Depende de tu ritmo. El plan va por tiempo, unos 45 minutos, y el editor calcula los metros con tu ritmo por 100 m."),
                       ("¿Sirve para triatlón?", "Sí. Si preparas un triatlón, mira también el <a href=\"plan-triatlon-principiantes.html\">plan de triatlón para principiantes</a>.")]),
}
PLANES_SEO = [dict(p, **EXTRA[p["k"]]) for p in PLANES if p["k"] in EXTRA]


# Qué carrera abre cada plan de semana en «Tu plan hasta la carrera» (claves de CARR en plan-motor.js)
CARRERA = {"empezar": ("5k", "un 5K"), "10k": ("10k", "un 10K"), "half": ("media", "una media maratón"), "tri": ("sprint", "un triatlón sprint"), "bici": ("fondo", "una marcha en bici")}


def plan_pagina(p):
    path = f"planes/{p['slug']}"
    filas = "".join(f"<tr><td>{DIAS[x['d']]}</td><td>{DEPN[x['dep']]} · {TIPOS[x['dep']][x['tipo']][0]}</td><td>{dur(x['min'])}</td><td>{TIPOS[x['dep']][x['tipo']][1]}</td></tr>" for x in p["s"])
    total = sum(x["min"] for x in p["s"])
    vistos, ses = set(), ""
    for x in p["s"]:
        k = (x["dep"], x["tipo"])
        if k in vistos: continue
        vistos.add(k); a, b, c = PARA[x["dep"]][x["tipo"]]
        ses += f"<h3>{DEPN[x['dep']]} · {TIPOS[x['dep']][x['tipo']][0]}</h3><p>{a}</p><p><strong>Cómo debe sentirse:</strong> {b}</p><p><strong>La clave:</strong> {c}</p>"
    otros = "".join(f'<a class="more-tool" href="{q["slug"]}.html"><span class="tile-k">{q["dsc"].upper()}</span><b>{q["n"]}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for q in PLANES_SEO if q is not p)
    ld = [faq_ld(p["faqs"]), crumbs_ld([("Inicio", ""), ("Planes de entrenamiento", "planes/"), (p["n"], path)])]
    car = CARRERA.get(p["k"])
    completo = f'''
        <h2>¿Tienes {car[1]} con fecha?</h2>
        <p>Entonces te conviene el plan completo: todas las semanas hasta ese día, desde lo que entrenas ahora, con semanas de descarga y puesta a punto. Verlo entero es gratis, y te llevas las 2 primeras semanas a tu calendario o en PDF.</p>
        <p><a class="button button-orange" style="color:#0b0b0b" href="{P}entrenos?carrera={car[0]}#planes">Hacer mi plan hasta la carrera ↗</a></p>''' if car else ""
    body = f"""
  <main class="lab-page calc-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}index.html">Inicio</a> / <a href="{P}planes/">Planes</a> / <span>{p['n']}</span></nav>
      <div class="section-heading">
        <p class="eyebrow">PLAN GRATIS · {p['dsc'].upper()}</p>
        <h1>{p['h1'][0]}<br><span class="orange">{p['h1'][1]}</span></h1>
        <p class="section-intro">{p['para']}</p>
        <div class="hero-actions"><a class="button button-orange" href="{P}entrenos?plan={p['k']}#planes">Envía este plan a tu reloj <span>↗</span></a><a class="text-link" href="#semana">Ver la semana <span>↓</span></a></div>
      </div>
    </div></section>

    <section class="section section-dark seo-sec" id="semana"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>Tu semana</h2>
        <div class="scroll"><table><tr><th>Día</th><th>Sesión</th><th>Duración</th><th>Para qué</th></tr>{filas}</table></div>
        <p>En total, unas {dur(total)} a la semana. Si te viene mejor otro día, cámbialo, pero deja al menos un día suave detrás de cada sesión dura.</p>
        <p>En <a href="{P}entrenos?plan={p['k']}#planes">Entrenos</a> cada sesión se monta con tus ritmos, tu pulso o tus vatios, eliges el lunes en que empiezas y la envías a tu Garmin, Coros, Suunto o Wahoo con un toque. Es gratis.</p>
        <h2>Cada sesión, explicada</h2>
        {ses}
        <h2>Cómo hacerlo avanzar</h2>
        {p['progreso']}{completo}
        <p><small>Es un plan general, no un plan personalizado. Si tienes una lesión, una enfermedad o hace tiempo que no haces deporte, consulta antes con un profesional sanitario.</small></p>
      </article>
      <aside class="seo-aside">
        <p class="eyebrow">OTROS PLANES</p>
        {otros}
        <a class="quiz-mini" href="{P}ritmo/"><b>Ritmo para tu objetivo</b><span>Maratón, media, 10K y 5K ↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(p['faqs'])}</div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">EMPIEZA EL LUNES</p><h2>TU PLAN<br><span>EN TU RELOJ</span></h2><p>Se monta con tus ritmos y llega a tu Garmin, Coros, Suunto o Wahoo. Cuando lo haces, tu calendario se marca solo.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="{P}entrenos?plan={p['k']}#planes">Envía este plan a tu reloj ↗</a></div></div></section>
  </main>
"""
    return path, head(f"{p['titulo']} | ENDURACE LAB", p["desc"], path, pre=P, jsonld=ld) + nav(P, "Entrenos") + body + footer(P)


def indice(path, titulo, desc, eyebrow, h1, intro, bloques, crumb, extra=""):
    secs = "".join(f'<h2 style="margin:0 0 16px">{t}</h2><div class="more-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:0 0 40px">{x}</div>' for t, x in bloques)
    ld = [crumbs_ld([("Inicio", ""), (crumb, path.replace("index.html", ""))])]
    body = f"""
  <main class="lab-page calc-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}index.html">Inicio</a> / <span>{crumb}</span></nav>
      <div class="section-heading"><p class="eyebrow">{eyebrow}</p><h1>{h1}</h1><p class="section-intro">{intro}</p></div>
      {secs}
    </div></section>{extra}
  </main>
"""
    return head(f"{titulo} | ENDURACE LAB", desc, path.replace("index.html", ""), pre=P, jsonld=ld) + nav(P, "Entrenos") + body + footer(P)


MES3 = "ene feb mar abr may jun jul ago sep oct nov dic".split()


def bloque_carreras(*dist):
    """Las carreras con página propia (carreras/), para los índices de ritmos y de planes"""
    L = sorted((c for c in CARRERAS if not dist or c["dist"] in dist), key=lambda c: c["d"])
    return (f"Carreras de {L[0]['d'][:4]}", "".join(f'<a class="more-tool" href="{P}carreras/{c["slug"]}"><span class="tile-k">{int(c["d"][8:])} {MES3[int(c["d"][5:7]) - 1].upper()}</span><b>{c["n"].replace("Media maratón", "Media")}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for c in L))


def bloque_puertos():
    """Los puertos más conocidos (puertos/), para el índice de planes"""
    tarjeta = lambda h, k, b: f'<a class="more-tool" href="{P}{h}"><span class="tile-k">{k}</span><b>{b}</b><span class="tile-go" aria-hidden="true">↗</span></a>'
    return ("Si vas a por un puerto", "".join(tarjeta("puertos/" + c["slug"], c["zona"].upper(), c["n"]) for c in PUERTOS[:7]) + tarjeta("puertos/", f"LOS {len(PUERTOS)}", "Todos los puertos"))


# Para clubes, carreras y entrenadores: la calculadora en su web (w/ritmo.html) con un enlace de vuelta
_CODIGO = ('<iframe src="https://www.endurace-lab.com/w/ritmo" title="Calculadora de ritmo" width="100%" height="440" '
           'style="border:0;max-width:560px" loading="lazy"></iframe>\n'
           '<p><a href="https://www.endurace-lab.com/ritmo/">Calculadora de ritmo de ENDURACE LAB</a></p>')
EMBED = f"""
    <section class="section section-dark section-line" id="tu-web"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>¿Entrenáis en grupo?</h2>
        <p>Monta las series y manda un enlace por WhatsApp: cada persona pone su 10K, ve a cuánto le toca cada una y se la lleva a su reloj. <a href="{P}grupo">Mira el entreno del grupo</a>.</p>
        <h2>Pon esta calculadora en tu web</h2>
        <p>¿Tienes un club, organizas una carrera o entrenas a gente? Copia este código y pégalo en tu web: tus corredores verán su ritmo por kilómetro y sus marcas equivalentes sin salir de tu página. Es gratis, no usa cookies y no mide a nadie.</p>
        <textarea id="embed-code" readonly rows="5" style="width:100%;font:13px/1.5 ui-monospace,Menlo,monospace;background:#101419;color:#f4f2ee;border:1px solid #3a4148;padding:12px;resize:vertical">{html.escape(_CODIGO)}</textarea>
        <p><button type="button" class="button button-orange" id="embed-copiar">Copiar el código</button> <span id="embed-ok" aria-live="polite"></span></p>
        <script>document.getElementById("embed-copiar").addEventListener("click",function(){{var t=document.getElementById("embed-code"),ok=document.getElementById("embed-ok");t.select();(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(function(){{ok.textContent="Copiado"}}).catch(function(){{try{{document.execCommand("copy");ok.textContent="Copiado"}}catch(e){{ok.textContent="Selecciona el texto y cópialo"}}}})}});</script>
      </article>
      <aside class="seo-aside"><p class="eyebrow">ASÍ SE VE</p><iframe src="{P}w/ritmo.html" title="Calculadora de ritmo" width="100%" height="440" style="border:0" loading="lazy"></iframe></aside>
    </div></section>"""


if __name__ == "__main__":
    os.makedirs("ritmo", exist_ok=True); os.makedirs("planes", exist_ok=True)
    hechos = []
    for dist, t in OBJETIVOS:
        path, page, info = ritmo_pagina(dist, t)
        open(path + ".html", "w", encoding="utf-8").write(fin(page, "ritmo")); hechos.append((path, info)); print("ok", path)
    bloques = []
    for dist in D:
        x = "".join(f'<a class="more-tool" href="{os.path.basename(pa)}"><span class="tile-k">{ft(pace)} /KM</span><b>En {nombre}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for pa, (dd, t, nombre, pace) in hechos if dd == dist)
        bloques.append((D[dist]["nom"].capitalize() if dist != "10k" and dist != "5k" else D[dist]["nom"], x))
    bloques.append(bloque_carreras())
    open("ritmo/index.html", "w", encoding="utf-8").write(fin(indice(
        "ritmo/index.html", "Ritmo por kilómetro para tu objetivo: maratón, media, 10K y 5K",
        "A qué ritmo por kilómetro tienes que ir para tu objetivo en maratón, media maratón, 10K o 5K, con parciales, marcas equivalentes y ritmos de entrenamiento.",
        "RITMOS POR OBJETIVO", 'EL RITMO DE<br><span class="orange">TU OBJETIVO</span>',
        "Elige tu distancia y tu tiempo objetivo: te digo a qué ritmo ir, tus parciales, qué marca necesitas en otras distancias y a qué ritmo hacer cada entreno.", bloques, "Ritmos por objetivo", EMBED), "ritmo"))
    print("ok ritmo/index.html")
    for p in PLANES_SEO:
        path, page = plan_pagina(p)
        open(path + ".html", "w", encoding="utf-8").write(fin(page, "planes")); print("ok", path)
    x = "".join(f'<a class="more-tool" href="{p["slug"]}.html"><span class="tile-k">{p["dsc"].upper()}</span><b>{p["n"]}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for p in PLANES_SEO)
    open("planes/index.html", "w", encoding="utf-8").write(fin(indice(
        "planes/index.html", "Planes de entrenamiento gratis: running, triatlón, bici y natación",
        "El plan completo hasta tu 5K, 10K, media, maratón, triatlón o marcha en bici, y semanas tipo para entrenar sin fecha. Gratis, con tus ritmos y en tu reloj.",
        "PLANES GRATIS", 'PLANES DE<br><span class="orange" style="font-size:min(1em,8.2vw)">ENTRENAMIENTO</span>',
        "Todas las semanas hasta tu carrera, o una semana tipo si aún no tienes fecha. Con tus ritmos, y en tu Garmin, Coros, Suunto o Wahoo.", [("Con carrera: el plan completo", "".join(f'<a class="more-tool" href="{P}entrenos?carrera={k}#planes"><span class="tile-k">HASTA EL DÍA</span><b>{n}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for k, n in
         [("5k", "5K"), ("10k", "10K"), ("media", "Media maratón"), ("maraton", "Maratón"), ("sprint", "Triatlón sprint"), ("olimpico", "Triatlón olímpico"), ("h70", "Medio Ironman"), ("im", "Ironman"), ("fondo", "Marcha en bici")])),
         bloque_carreras(), bloque_puertos(), ("Sin carrera: una semana tipo", x + f'<a class="more-tool" href="{P}fuerza"><span class="tile-k">EN CASA · 20 MINUTOS</span><b>Fuerza</b><span class="tile-go" aria-hidden="true">↗</span></a>')], "Planes de entrenamiento"), "planes"))
    print("ok planes/index.html")
