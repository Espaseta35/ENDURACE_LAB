#!/usr/bin/env python3
"""ENDURACE LAB · Puertos de verdad:
  puertos-datos.js      → perfiles y trazados para el rodillo (español e inglés)
  puertos/<slug>.html   → ficha de cada puerto con su perfil, tu tiempo y tus parciales (solo en español)
  puertos/index.html    → todos
Los textos están en puertos_datos.py y los perfiles en puertos_perfiles.json. Ejecutar desde la raíz:
  python3 _build/generar_puertos.py  y después  python3 _build/sitemap.py
Las imágenes para compartir las hace generar_puertos_img.py (antes que este)."""
import html, json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantilla import head, nav, footer, faq_html, faq_ld, crumbs_ld, limpia, SITE, MAIL  # noqa: E402
from puertos_comun import Perfil, codifica, color, incrementos, velocidad, EXTRA  # noqa: E402
from puertos_datos import PUERTOS, COSTA, VISTO  # noqa: E402
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P, V_JS, V_CSS, V_CARR, V_DATOS = "../", 1, 1, 2, 1
PESO, VATIOS = 75, 225      # con los que salen las páginas antes de que nadie toque nada (3 W/kg)
ETAPAS = re.findall(r'"([\w-]+)"', re.search(r"const ETAPAS = \[(.*?)\]", open("rodillo-mundo.js", encoding="utf-8").read())[1])   # las del coche escoba
coma = lambda x, d=1: f"{x:.{d}f}".replace(".", ",")
mil = lambda n: f"{round(n):,}".replace(",", ".")
esc = lambda t: html.escape(t, quote=True)
pc = lambda g: coma(0 if abs(g) < .05 else g).replace("-", "−")


def datos():
    filas = []
    for tipo, L in (("p", PUERTOS), ("c", COSTA)):
        for c in L:
            p = Perfil(c["slug"]); alt, ll, km = [round(z * 10) for z in p.alt], p.ll, p.km
            if c.get("ida"): alt, ll, km = alt + alt[-2::-1], ll + ll[-2::-1], round(km * 2, 2)
            xs = [round(la * 1e5) for la, _ in ll], [round(lo * 1e5) for _, lo in ll]
            traza = codifica([v for par in zip(*(incrementos(x) for x in xs)) for v in par])
            filas.append([c["slug"], c["n"], c["zona"], c.get("pie") or c["desde"], c["tema"], tipo, km, codifica(incrementos(alt)), traza])
    cab = ("/* ENDURACE LAB · Puertos y carreteras de verdad para el rodillo. Lo escribe _build/generar_puertos.py: no se edita a mano.\n"
           "   [id, nombre, zona, salida, paisaje, p = puerto o c = costa, km, alturas (dm, cada 100 m), trazado (cada 100 m)]\n"
           "   Trazado: © colaboradores de OpenStreetMap, licencia ODbL (www.openstreetmap.org/copyright); este archivo se comparte con la misma licencia.\n"
           "   Alturas: modelos digitales del terreno © Instituto Geográfico Nacional de España (CC BY 4.0) y RGE ALTI © IGN de Francia (Licence Ouverte 2.0). */\n")
    open("puertos-datos.js", "w", encoding="utf-8").write(cab + "window.PuertosDatos = [\n" + ",\n".join(json.dumps(f, ensure_ascii=False, separators=(",", ":")) for f in filas) + "\n];\n")
    print(f"ok puertos-datos.js: {len(PUERTOS)} puertos y {len(COSTA)} carreteras · {os.path.getsize('puertos-datos.js') // 1024} KB")


# ---------------------------------------------------------------- Las cuentas (igual que puertos.js)
def ms(t):
    t = round(t); h, m = t // 3600, t % 3600 // 60
    return (f"{h}:{m:02d}" if h else str(m)) + f":{t % 60:02d}"


def hm(t):
    m = round(t / 60); return f"{m // 60} h {m % 60:02d}" if m >= 60 else f"{m} min"


aguante = lambda t: max(.85, min(1.16, (3600 / t) ** (.12 if t > 3600 else .07)))      # qué parte de tu FTP aguantas t segundos (una hora = 1)
PF = {c["slug"]: Perfil(c["slug"]) for c in PUERTOS}
a_ = lambda c: {"el": "al ", "los": "a los "}.get(c["art"], "a ") + c["n"]                 # al Angliru · a los Lagos de Covadonga · a Sa Calobra
def ln(c):   # dentro de una frase: «el Angliru», «el puerto de Navacerrada», «Sa Calobra»
    return c["largo"][0].lower() + c["largo"][1:] if re.match(r"(El|Los|La) ", c["largo"]) else c["largo"]
de_ = lambda c: re.sub(r"^de el ", "del ", "de " + ln(c))
corto = lambda c: (lambda t: t[0].upper() + t[1:])(re.sub(r"^(El|Los) ", "", c["largo"]))   # Puerto de Navacerrada · Angliru


# ---------------------------------------------------------------- Perfil
def mini(p, w=220, h=62):
    mn, alto = min(p.alt), max(max(p.alt) - min(p.alt), 90); X = lambda d: round(d / p.km * w, 1); Y = lambda z: round(h - 3 - (z - mn) / alto * (h - 8), 1); pol, lin = "", []
    for a, b, g in p.tramos:
        L = [f"{X(a + (b - a) * k / 4):g},{Y(p.z(a + (b - a) * k / 4)):g}" for k in range(5)]; lin += L if not lin else L[1:]
        pol += f'<polygon points="{X(a):g},{h} {" ".join(L)} {X(b):g},{h}" fill="{color(g)}"/>'
    return f'<svg viewBox="0 0 {w} {h}" preserveAspectRatio="none" aria-hidden="true">{pol}<polyline points="{" ".join(lin)}" fill="none" stroke="#f3f1ec" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>'


PIE, TECHO = 26, 30        # aire abajo (los porcentajes) y arriba (la altura de la cima)


def perfil(c, p):
    mn, mx = min(p.alt), max(p.alt); H = round(max(200, min(330, 130 + (mx - mn) * .13))); E = (H - PIE - TECHO) / (mx - mn)
    y = lambda z: H - PIE - (z - mn) * E; X = lambda d: d / p.km * 1000; pol, lin = "", []
    for a, b, g in p.tramos:
        n = max(2, round((b - a) * 10)); L = [f"{X(a + (b - a) * k / n):.1f},{y(p.z(a + (b - a) * k / n)):.1f}" for k in range(n + 1)]; lin += L if not lin else L[1:]
        pol += f'<polygon points="{X(a):.1f},{H} {" ".join(L)} {X(b):.1f},{H}" fill="{color(g)}"/>'
    paso = 250 if mx - mn > 900 else 200 if mx - mn > 500 else 100
    rayas = "".join(f'<span class="cr-y" style="top:{y(z) / H * 100:.2f}%"><i>{mil(z)} m</i></span>' for z in range(int(-(-(mn + 25) // paso) * paso), int(mx - 25) + 1, paso) if (z - p.alt[0]) * E > 34)
    cortes = "".join(f'<span class="pt-corte" style="left:{a / p.km * 100:.2f}%"></span>' for a, *_ in p.tramos[1:])
    nums = "".join(f'<span class="pt-g{" corto" if b - a < .6 else ""}" style="left:{(a + b) / 2 / p.km * 100:.2f}%">{pc(g) if abs(g) < 9.95 else round(g)}</span>' for a, b, g in p.tramos)
    cada = 1 if p.km <= 10.5 else 2; ticks = "".join(f'<span style="left:{k / p.km * 100:.2f}%">{k}{" km" if k == 0 else ""}</span>' for k in range(0, int(p.km) + 1, cada))
    desc = "; ".join(f"km {i}, {pc(g)} %" for i, (*_, g) in enumerate(p.tramos, 1))
    ley = "".join(f'<li><i style="background:{q}"></i>{t}</li>' for q, t in ((color(0), "hasta el 3 %"), (color(4), "3 a 6 %"), (color(7), "6 a 9 %"), (color(10), "9 a 12 %"), (color(15), "más del 12 %")) if any(color(g) == q for *_, g in p.tramos))
    i = p.alt.index(mx); xp = i * p.paso / 1000 / p.km * 100
    return f"""
      <figure class="cr-perfil pt-perfil{' muchos' if len(p.tramos) > 15 else ''}">
        <div class="cr-plot" style="--h:{H}" data-h="{H}" data-base="{mn:g}" data-esc="{E:.5f}" data-pie="{PIE}" role="img" aria-label="Perfil {esc(de_(c))}: de {p.ini} a {p.fin} metros. Pendiente de cada kilómetro: {desc}.">
          {rayas}<svg viewBox="0 0 1000 {H}" preserveAspectRatio="none" aria-hidden="true">{pol}<polyline class="pt-linea" points="{" ".join(lin)}"/></svg>
          {cortes}{nums}<span class="cr-pico izq" style="left:0;bottom:{(H - y(p.alt[0])) / H * 100:.2f}%">{mil(p.ini)} m</span><span class="cr-pico{' der' if xp > 90 else ''}" style="left:{xp:.2f}%;bottom:{(H - y(mx)) / H * 100:.2f}%">{mil(mx)} m</span>
          <span class="cr-cruz"></span><span class="cr-bola"></span><span class="cr-tip"></span>
        </div>
        <div class="cr-x" aria-hidden="true">{ticks}</div>
        <ul class="pt-ley">{ley}</ul>
        <figcaption>El número de cada columna es la pendiente media de ese kilómetro. Pasa el dedo o el ratón y verás la altura y el tiempo que llevarías.</figcaption>
      </figure>"""


def tabla(p, w=VATIOS, peso=PESO):
    filas = ""
    for i, (a, b, g) in enumerate(p.tramos, 1):
        ta, tb = p.tiempo(w, peso, a), p.tiempo(w, peso, b); fin = i == len(p.tramos)
        filas += f'<tr{" class=" + chr(34) + "fin" + chr(34) if fin else ""}><td>{"Cima" if fin else i}</td><td><i class="pt-c" style="background:{color(g)}"></i>{pc(g)} %</td><td>{coma((b - a) / (tb - ta) * 3600)} km/h</td><td>{ms(tb)}</td></tr>'
    return f"<table><thead><tr><th>Km</th><th>Pendiente</th><th>Vas a</th><th>Llevas</th></tr></thead><tbody>{filas}</tbody></table>"


def nota(p, w, peso, t): return f"Son {coma(w / peso)} W/kg. Para aguantarlos {hm(t)}, tu FTP tendría que ser de unos {round(w / aguante(t) / 5) * 5} W."


ZONA = {"Asturias": "n", "Cantabria": "n", "Gipuzkoa": "n", "Bizkaia": "n", "Pirineos": "p", "Alpes": "a", "Provenza": "a", "Madrid": "m", "Girona": "c", "Barcelona": "c", "Mallorca": "l", "Alicante": "l", "Almería": "l"}
GRUPO = {"n": "Asturias, Cantabria y Euskadi", "m": "Madrid", "c": "Cataluña", "l": "Mallorca, Alicante y Almería", "p": "Pirineos", "a": "Alpes y Provenza"}


def pagina(c):
    p = PF[c["slug"]]; slug = c["slug"]; path = f"puertos/{slug}"; d = p.tramos[p.duro]; kd = p.duro + 1; T = {k: p.tiempo(k * PESO, PESO) for k in (2, 2.5, 3, 3.5, 4, 5, 6)}; t0 = T[3]
    rod, plan = f"{P}rodillo?e=pto:{slug}", f"{P}rodillo?meta={slug}"; et = ETAPAS.index(slug) + 1 if slug in ETAPAS else 0
    titulo = f"{corto(c)} en bici: perfil, km a km y tu tiempo"
    desc = f"{coma(p.km)} km al {pc(p.media)} % {c['desde'] if c['desde'].startswith('desde') else 'desde ' + c['desde']}, con {mil(p.sube)} m de subida. La pendiente de cada kilómetro, cuánto tardarías con tus vatios y cómo subirlo en el rodillo."
    # Qué desarrollo: pedaladas por minuto en el kilómetro más duro (rueda de 2,11 m)
    vel = lambda k: velocidad(k * PESO, d[2], PESO + EXTRA); rpm = lambda k, pi: round(vel(k) / (2.11 * 34 / pi) * 60)
    marchas = "".join(f"<tr><td>{k} W/kg</td><td>{coma(vel(k) * 3.6)} km/h</td>" + "".join(f"<td>{rpm(k, x)}</td>" for x in (28, 32, 36)) + "</tr>" for k in (2, 3, 4))
    r28, r32, r36 = rpm(3, 28), rpm(3, 32), rpm(3, 36)
    con = (f"Con 3 W/kg y un 34×32 lo subirías a {r32} pedaladas por minuto." + (f" Vas de sobra: con un 28 atrás irías a {r28}." if r32 > 82 else " Es una cadencia cómoda." if r32 >= 70 else " Se puede, aunque un piñón de 34 o 36 te lo pondrá más fácil." if r32 >= 55 else f" Es muy poco: con un 36 atrás serían {r36}. Lleva el desarrollo más corto que tengas."))
    faqs = [(f"¿Cuántos kilómetros tiene la subida {a_(c)}?", f"{coma(p.km)} kilómetros {c['desde'] if c['desde'].startswith('desde') else 'desde ' + c['desde']}, con {mil(p.sube)} metros de subida y una pendiente media del {pc(p.media)} %. Empieza a {mil(p.ini)} metros de altura y acaba a {mil(p.fin)}."),
            (f"¿Cuál es el kilómetro más duro {de_(c)}?", f"El {kd}, con una pendiente media del {pc(d[2])} %: sube de {mil(p.z(d[0]))} a {mil(p.z(d[1]))} metros de altura."),
            (f"¿Cuánto se tarda en subir {ln(c)}?", f"Depende de tus vatios y de tu peso. Con 75 kg y 3 W/kg (225 W) son unos {hm(T[3])}. Con 2 W/kg, {hm(T[2])}, y con 4 W/kg, {hm(T[4])}. En la calculadora de esta página pones los tuyos."),
            (f"¿Qué desarrollo hace falta para subir {ln(c)}?", f"Manda el kilómetro {kd}, el más duro. {con}"),
            (f"¿Puedo subir {ln(c)} en el rodillo?", f"Sí. El rodillo de ENDURACE LAB pone la pendiente de cada tramo y te da el tiempo de cada kilómetro. Hace falta un rodillo inteligente y Chrome o Edge, en el ordenador o en un móvil Android; en iPhone y iPad no funciona. Va con LAB PRO, y antes puedes ver la demo gratis y sin cuenta.")]
    la, lo = p.ll[p.alt.index(max(p.alt))]
    ld = [faq_ld(faqs), crumbs_ld([("Inicio", ""), ("Puertos", "puertos/"), (c["n"], path)]),
          {"@context": "https://schema.org", "@type": "Place", "name": corto(c), "description": desc, "geo": {"@type": "GeoCoordinates", "latitude": la, "longitude": lo, "elevation": f"{round(max(p.alt))} m"}, "address": {"@type": "PostalAddress", "addressRegion": c["zona"], "addressCountry": c["pais"]}, "image": f"{SITE}puertos/img/{slug}.jpg"}]
    niveles = "".join(f"<tr{' class=' + chr(34) + 'reco' + chr(34) if k == 3 else ''}><td>{coma(k, 0 if k == int(k) else 1)} W/kg</td><td>{hm(t)}</td><td>{coma(p.km / t * 3600)} km/h</td></tr>" for k, t in T.items())
    cerca = sorted((x for x in PUERTOS if x is not c), key=lambda x: (ZONA[x["zona"]] != ZONA[c["zona"]], abs(PF[x["slug"]].sube - p.sube) / 100 + abs(PF[x["slug"]].media - p.media)))[:7]
    otros = "".join(f'<a class="more-tool" href="{x["slug"]}"><span class="tile-k">{x["zona"].upper()} · {coma(PF[x["slug"]].km)} KM AL {pc(PF[x["slug"]].media)} %</span><b>{x["n"]}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for x in cerca)
    etapa = f' Es también la <a href="{P}rodillo?ver=escoba">etapa {et} del coche escoba</a>: un coche sale 40 segundos detrás de ti y tienes que llegar arriba antes de que te coja.' if et else ""
    fuentes = f'Alturas calculadas cada 100 metros con {"el modelo digital del terreno del Instituto Geográfico Nacional (CC BY 4.0)" if c["pais"] == "ES" else "RGE ALTI, del IGN de Francia (Licence Ouverte 2.0)"}; pueden variar un poco respecto a los carteles. Trazado: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL). Datos del {VISTO}.'
    datos_ = {"s": slug, "n": c["n"], "km": p.km, "f": [round(z * 10) for z in p.alt], "p": PESO, "w": VATIOS, "d": p.duro}
    body = f"""
  <main class="lab-page calc-page cr-page pt-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}">Inicio</a> / <a href="./">Puertos</a> / <span>{c['n']}</span></nav>
      <div class="section-heading">
        <p class="eyebrow">{c['zona'].upper()} · DESDE {c['pie'].upper()}</p>
        <h1>SUBIDA {a_(c)[:-len(c['n'])].strip().upper()}<br><span class="orange">{c['n'].upper()}</span></h1>
        <p class="section-intro">{c['intro']}</p>
      </div>
      <div class="cr-acc"><a class="button button-orange" href="{rod}" data-medir="puerto_rodillo" data-donde="{slug}">Súbelo en tu rodillo ↗</a><a class="text-link" href="#tiempo">Calcula tu tiempo <span>↓</span></a></div>
      <div class="result-cards cr-cards">
        <div class="rcard me"><span class="rk">DISTANCIA</span><b>{coma(p.km)} km</b><span class="rs">{c['desde'] if c['desde'].startswith('desde') else 'desde ' + c['desde']}</span></div>
        <div class="rcard"><span class="rk">DESNIVEL</span><b>{mil(p.sube)} m</b><span class="rs">de {mil(p.ini)} a {mil(p.fin)} m</span></div>
        <div class="rcard"><span class="rk">PENDIENTE MEDIA</span><b>{pc(p.media)} %</b><span class="rs">de abajo a arriba</span></div>
        <div class="rcard"><span class="rk">KILÓMETRO MÁS DURO</span><b>{pc(d[2])} %</b><span class="rs">el número {kd}</span></div>
      </div>
    </div></section>

    <section class="section-dark cr-sec" id="perfil"><div class="container">
      <div class="section-heading"><p class="eyebrow">PERFIL</p><h2>LA PENDIENTE,<br><span class="orange">KILÓMETRO A KILÓMETRO</span></h2></div>{perfil(c, p)}
    </div></section>

    <section class="section-dark cr-sec" id="tiempo"><div class="container">
      <div class="section-heading"><p class="eyebrow">CALCULADORA GRATIS</p><h2>CUÁNTO TARDARÍAS<br><span class="orange">CON TUS VATIOS</span></h2></div>
      <div class="panel tool-panel">
        <div class="tool-grid">
          <div class="tool-controls">
            <label class="ctl-label" for="pt-p">Tu peso</label>
            <div class="pt-val"><input id="pt-p" type="text" inputmode="numeric" autocomplete="off" value="{PESO}"><span>kg</span></div>
            <input type="range" class="slider" id="pt-pr" min="40" max="120" step="1" value="{PESO}" style="--p:{(PESO - 40) / 80 * 100:.1f}%" aria-label="Ajusta tu peso">
            <label class="ctl-label" for="pt-w">Tus vatios subiendo</label>
            <div class="pt-val"><input id="pt-w" type="text" inputmode="numeric" autocomplete="off" value="{VATIOS}" aria-describedby="pt-nota"><span>W</span></div>
            <input type="range" class="slider" id="pt-wr" min="80" max="450" step="5" value="{VATIOS}" style="--p:{(VATIOS - 80) / 370 * 100:.1f}%" aria-label="Ajusta tus vatios">
            <p class="pt-nota" id="pt-nota" aria-live="polite">{nota(p, VATIOS, PESO, t0)}</p>
            <label class="ctl-label" for="pt-t">O el tiempo que quieres hacer</label>
            <input class="line-input pt-t" id="pt-t" type="text" inputmode="numeric" autocomplete="off" value="{ms(t0)}">
            <p class="ctl-help">Cámbialo y te decimos los vatios que hacen falta.</p>
          </div>
          <div>
            <div class="result-cards three" aria-live="polite">
              <div class="rcard me"><span class="rk">TARDAS</span><b id="pt-r1">{ms(t0)}</b><span class="rs">hasta la cima</span></div>
              <div class="rcard"><span class="rk">VELOCIDAD MEDIA</span><b><span id="pt-r2">{coma(p.km / t0 * 3600)}</span></b><span class="rs">km/h</span></div>
              <div class="rcard"><span class="rk">EN EL KM {kd}</span><b><span id="pt-r3">{coma(vel(3) * 3.6)}</span></b><span class="rs">km/h, al {pc(d[2])} %</span></div>
            </div>
            <p class="ctl-label pt-tit">Tu paso por cada kilómetro</p>
            <div class="cr-tabla" id="pt-tabla" tabindex="0" role="region" aria-label="Tu paso por cada kilómetro">{tabla(p)}</div>
            <div class="cr-bots"><button type="button" class="button button-outline" id="pt-comparte">Compartir</button></div>
            <p class="cr-msg" id="pt-msg" role="status"></p>
          </div>
        </div>
        <p class="tool-note">Con una potencia constante, {EXTRA} kg entre bici, ropa y bidones, y sin viento.{" Por encima de unos 1.500 metros de altura lo normal es perder algo de potencia, y eso no está contado." if max(p.alt) > 1700 else ""} En la calle, cuenta con unos minutos más.</p>
      </div>
    </div></section>

    <section class="section section-dark seo-sec"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>{c['clave'][0]}</h2>
        <p>{c['clave'][1]}</p>
        <h2>Cuánto se tarda según tu nivel</h2>
        <p>Para una persona de {PESO} kg, a ritmo constante de abajo a arriba:</p>
        <div class="scroll"><table><tr><th>Potencia</th><th>Tiempo</th><th>Velocidad media</th></tr>{niveles}</table></div>
        <h2>Qué desarrollo llevar</h2>
        <p>Pedaladas por minuto en el kilómetro {kd}, el más duro, con un plato de 34 y distintos piñones:</p>
        <div class="scroll"><table class="pt-marchas"><tr><th>Potencia</th><th>Vas a</th><th>34×28</th><th>34×32</th><th>34×36</th></tr>{marchas}</table></div>
        <p>{con} Subiendo, lo habitual es moverse entre 60 y 80.</p>
        <h2>Súbelo en casa</h2>
        <p>El rodillo de ENDURACE LAB pone la pendiente de esta carretera cada 100 metros: cuando se empina, el pedal se endurece. Ves tu tiempo en cada kilómetro y, si repites, cuánto le sacas a tu última vez.{etapa}</p>
        <p>Funciona en Chrome y Edge, en el ordenador o en un móvil Android, con un rodillo inteligente. Va con <a href="{P}pro">LAB PRO</a>; la demo se puede ver gratis y sin cuenta.</p>
        <p><a class="button button-orange" href="{rod}" data-medir="puerto_rodillo" data-donde="{slug}">Súbelo en tu rodillo ↗</a></p>
        <h2>Cómo prepararlo</h2>
        <p>El plan <a href="{plan}" data-medir="puerto_plan" data-donde="{slug}">Prepara un puerto</a> son cinco semanas de rodillo, con tres o cuatro días cada una: trabajo de umbral, rodajes y un puerto cada sábado, de menos a más, hasta subir {ln(c)} en la última. Si entrenas en la calle y ya tienes la fecha, haz tu <a href="{P}entrenos?carrera=fondo#planes" data-medir="puerto_marcha" data-donde="{slug}">plan de marcha en bici</a>, gratis.</p>
        <p style="margin-top:34px"><small>{fuentes}</small></p>
      </article>
      <aside class="seo-aside">
        <p class="eyebrow">OTROS PUERTOS</p>
        {otros}
        <a class="quiz-mini" href="./" data-medir="puerto_todos" data-donde="{slug}"><b>Los {len(PUERTOS)} puertos</b><span>Tu tiempo en todos a la vez ↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(faqs)}</div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">{coma(p.km)} KM AL {pc(p.media)} %</p><h2>HOY LO SUBES<br><span>DESDE CASA</span></h2><p>La misma carretera, metro a metro, en tu rodillo.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="{rod}" data-medir="puerto_rodillo" data-donde="{slug}">Súbelo en tu rodillo ↗</a><a class="text-link" href="./">Ver otros puertos <span>↗</span></a></div></div></section>
  </main>
  <script type="application/json" id="pt-datos">{json.dumps(datos_, ensure_ascii=False, separators=(',', ':'))}</script>
"""
    return armar(titulo, desc, path, ld, body, f"puertos/img/{slug}.jpg")


def armar(titulo, desc, path, ld, body, img=None, antes=()):
    page = head(f"{titulo} | ENDURACE LAB", desc, path, pre=P, jsonld=ld) + nav(P) + body + footer(P, (*antes, f"puertos.js?v={V_JS}"))
    page = page.replace("</head>", f'  <link rel="stylesheet" href="{P}carreras.css?v={V_CARR}">\n  <link rel="stylesheet" href="{P}puertos.css?v={V_CSS}">\n</head>', 1)
    if img and os.path.exists(img): page = page.replace(f"{SITE}og-image.jpg", f"{SITE}{img}")
    else: page = page.replace(f', "image": "{SITE}{img}"', "")
    return limpia(page)


def indice():
    tj = lambda c, p: (f'<a class="pt-t" href="{c["slug"]}" data-s="{c["slug"]}" data-z="{ZONA[c["zona"]]}" data-km="{p.km}" data-sube="{p.sube}" data-media="{p.media:.2f}"><span class="pt-t-g">{mini(p)}</span><span class="pt-t-t"><h2>{c["n"]}</h2><small>{c["zona"]} · {coma(p.km)} km · {mil(p.sube)} m</small></span>'
                       f'<span class="pt-t-d"><b>{pc(p.media)} %</b><span data-t>{hm(p.tiempo(VATIOS, PESO))}</span></span></a>')
    alto = max(PUERTOS, key=lambda c: max(PF[c["slug"]].alt)); largo = max(PUERTOS, key=lambda c: PF[c["slug"]].km); subidon = max(PUERTOS, key=lambda c: PF[c["slug"]].sube); duro = max(PUERTOS, key=lambda c: PF[c["slug"]].media); facil = min(PUERTOS, key=lambda c: PF[c["slug"]].tiempo(VATIOS, PESO)); q = lambda c: PF[c["slug"]]
    faqs = [("¿Cuál es el más duro de todos?", f"Por pendiente media, {ln(duro)}: {coma(q(duro).km)} km al {pc(q(duro).media)} %. Por desnivel, {ln(subidon)}, con {mil(q(subidon).sube)} metros de subida."),
            ("¿Cuál va bien para empezar?", f"{ln(facil)[0].upper() + ln(facil)[1:]}: {coma(q(facil).km)} km al {pc(q(facil).media)} %, unos {hm(q(facil).tiempo(VATIOS, PESO))} con 3 W/kg. Si buscas uno largo sin rampas duras, el puerto de Cotos no pasa del 7 % en ningún kilómetro."),
            ("¿Cómo se calcula el tiempo?", f"Con la física de la bici: tu peso más {EXTRA} kg, la pendiente cada 100 metros, el aire y el rozamiento de las ruedas. Es a potencia constante y sin viento, así que en la calle cuenta con unos minutos más."),
            ("¿De dónde salen las alturas?", "De los modelos digitales del terreno de los institutos geográficos de España y de Francia, medidas cada 100 metros sobre el trazado de la carretera. Pueden variar un poco respecto a los carteles."),
            ("¿Puedo subirlos en casa?", "Sí, todos están en el rodillo de ENDURACE LAB: pone la pendiente de cada tramo y te da el tiempo de cada kilómetro. Va con LAB PRO, y la demo se puede ver gratis y sin cuenta.")]
    ld = [crumbs_ld([("Inicio", ""), ("Puertos", "puertos/")]), faq_ld(faqs), {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [{"@type": "ListItem", "position": i, "url": f"{SITE}puertos/{c['slug']}", "name": corto(c)} for i, c in enumerate(PUERTOS, 1)]}]
    filas = "".join(f'<tr><td><a href="{c["slug"]}">{c["n"]}</a></td><td>{coma(q(c).km)} km</td><td>{mil(q(c).sube)} m</td><td>{pc(q(c).media)} %</td><td>{pc(q(c).tramos[q(c).duro][2])} %</td></tr>' for c in sorted(PUERTOS, key=lambda c: -q(c).sube))
    body = f"""
  <main class="lab-page calc-page cr-page pt-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}">Inicio</a> / <span>Puertos</span></nav>
      <div class="section-heading">
        <p class="eyebrow">ANGLIRU, TOURMALET, LAGOS Y {len(PUERTOS) - 3} MÁS</p>
        <h1>PUERTOS DE BICI<br><span class="orange">KM A KM</span></h1>
        <p class="section-intro">La pendiente de cada kilómetro y lo que tardarías tú. Pon tu peso y tus vatios y sale tu tiempo en todos.</p>
      </div>
      <div class="panel pt-tu">
        <label for="pt-p">Tu peso <span class="pt-val"><input id="pt-p" type="text" inputmode="numeric" autocomplete="off" value="{PESO}"><span>kg</span></span></label>
        <label for="pt-w">Tus vatios subiendo <span class="pt-val"><input id="pt-w" type="text" inputmode="numeric" autocomplete="off" value="{VATIOS}"><span>W</span></span></label>
        <p id="pt-nota" aria-live="polite">{coma(VATIOS / PESO)} W/kg</p>
      </div>
      <div class="pt-filtros">
        <div class="chips" id="pt-z" role="radiogroup" aria-label="Zona"><button type="button" role="radio" data-z="" aria-checked="true">Todos</button>{''.join(f'<button type="button" role="radio" data-z="{k}" aria-checked="false">{n}</button>' for k, n in GRUPO.items())}</div>
        <label class="pt-orden">Ordenar por <select id="pt-o"><option value="">Los más conocidos</option><option value="t">Los más rápidos de subir</option><option value="media">Más pendiente</option><option value="sube">Más desnivel</option><option value="km">Más largos</option></select></label>
      </div>
      <div class="pt-lista" id="pt-lista">{''.join(tj(c, q(c)) for c in PUERTOS)}</div>
      <p class="cr-pide">¿Falta el tuyo? Dinos cuál en <a href="mailto:{MAIL}?subject=Añadir%20un%20puerto">{MAIL}</a>.</p>
    </div></section>

    <section class="section section-dark seo-sec"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>Cómo subir un puerto sin reventar</h2>
        <p>Subiendo casi no cuenta el aire: mandan tus vatios y tu peso. Por eso el error típico es siempre el mismo, empezar demasiado fuerte porque las piernas van frescas. Elige una potencia que puedas aguantar todo el puerto y <strong>deja que cambie la velocidad, no el esfuerzo</strong>.</p>
        <ul><li><strong>Hasta media hora</strong> puedes ir algo por encima de tu FTP.</li><li><strong>Alrededor de una hora</strong>, tu FTP es el techo.</li><li><strong>A partir de hora y media</strong>, cuenta con un 90 o un 95 % de tu FTP y come cada 20 o 30 minutos.</li></ul>
        <p>¿No sabes tu FTP? Sale con un test de 20 minutos: está explicado en la <a href="{P}calculadora-zonas-entrenamiento">calculadora de zonas</a>.</p>
        <h2>Los {len(PUERTOS)}, en una tabla</h2>
        <div class="scroll"><table class="pt-todos"><tr><th>Puerto</th><th>Distancia</th><th>Desnivel</th><th>Media</th><th>Km más duro</th></tr>{filas}</table></div>
        <p style="margin-top:34px"><small>Alturas calculadas cada 100 metros con los modelos digitales del terreno del Instituto Geográfico Nacional (CC BY 4.0) y del IGN de Francia (RGE ALTI, Licence Ouverte 2.0). Trazado: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL). Datos del {VISTO}.</small></p>
      </article>
      <aside class="seo-aside">
        <p class="eyebrow">SIGUE CON</p>
        <a class="more-tool" href="{P}rodillo?ver=puertos" data-medir="puerto_rodillo" data-donde="indice"><span class="tile-k">EN CASA</span><b>Súbelos en tu rodillo</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="more-tool" href="{P}rodillo?ver=escoba" data-medir="puerto_escoba" data-donde="indice"><span class="tile-k">12 ETAPAS · LA PRIMERA, GRATIS</span><b>El coche escoba</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="more-tool" href="{P}entrenos?carrera=fondo#planes" data-medir="puerto_marcha" data-donde="indice"><span class="tile-k">CON TU FECHA · GRATIS</span><b>Plan de marcha en bici</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="more-tool" href="{P}calculadora-zonas-entrenamiento"><span class="tile-k">CON TU FTP</span><b>Tus zonas en bici</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="more-tool" href="{P}carreras/"><span class="tile-k">MARATONES, MEDIAS Y 10K</span><b>Carreras</b><span class="tile-go" aria-hidden="true">↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(faqs)}</div>
    </div></section>
  </main>
"""
    return armar("Puertos de bici km a km: perfil y tu tiempo en cada uno", f"Angliru, Tourmalet, Lagos de Covadonga, Navacerrada y {len(PUERTOS) - 4} puertos más: la pendiente de cada kilómetro y cuánto tardarías con tu peso y tus vatios.", "puertos/", ld, body, "puertos/img/index.jpg", (f"puertos-datos.js?v={V_DATOS}",))


def portada():
    """La sección «Rodillo» de la portada, con el perfil del Angliru: index.html, entre <!--rodillo…--> y <!--/rodillo-->"""
    p = Perfil("angliru"); H, mn, mx = 300, min(p.alt), max(p.alt); X = lambda d: d / p.km * 1200; Y = lambda z: H - 46 - (z - mn) / (mx - mn) * (H - 52); pol, lin, num = "", [], ""
    for a, b, g in p.tramos:
        n = max(2, round((b - a) * 5)); L = [f"{X(a + (b - a) * k / n):.0f},{Y(p.z(a + (b - a) * k / n)):.0f}" for k in range(n + 1)]; lin += L
        pol += f'<polygon points="{X(a):.0f},{H} {" ".join(L)} {X(b):.0f},{H}" fill="{color(g)}"/>'
        if b - a > .6: num += f'<i style="left:{(a + b) / 2 / p.km * 100:.1f}%">{round(g)}</i>'
    et = "<!--rodillo: lo escribe _build/generar_puertos.py-->"; s = open("index.html", encoding="utf-8").read()
    bloque = f"""{et}
    <section class="h-sec" style="padding-top:30px" id="rodillo">
      <div class="h-w">
        <div class="h-card h-rv h-rod">
          <p class="h-e">Rodillo</p>
          <h2 class="h-d">Sube el Angliru <span class="o" style="display:block">desde casa</span></h2>
          <p class="h-rod-p">El pedal se endurece donde la carretera se empina. Elige entre {len(PUERTOS)} puertos de verdad, sube tus propias salidas o escapa del coche escoba.</p>
          <div class="h-rod-b"><a class="button button-orange" href="rodillo?ver=puertos" data-medir="rodillo_portada" data-donde="puertos">Elegir un puerto <span>→</span></a><a class="button button-outline" href="rodillo?ver=escoba" data-medir="rodillo_portada" data-donde="escoba">Primera etapa gratis <span>→</span></a></div>
          <!--solo-es--><p class="h-rod-n">¿Prefieres la calle? <a href="puertos/" data-medir="rodillo_portada" data-donde="fichas">Mira cuánto tardarías en cada uno</a></p><!--/solo-es-->
          <div class="h-rod-g" aria-hidden="true"><svg viewBox="0 0 1200 {H}" preserveAspectRatio="none">{pol}<polyline points="{" ".join(lin)}" fill="none" stroke="#f3f1ec" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>{num}</div>
        </div>
      </div>
    </section>
    <!--/rodillo-->"""
    if et in s: s = re.sub(re.escape(et) + r".*?<!--/rodillo-->", lambda m: bloque, s, flags=re.S)
    else:
        tras = "    <!--/solo-es-->\n\n    <div data-opiniones></div>"; assert s.count(tras) == 1; s = s.replace(tras, "    <!--/solo-es-->\n\n    " + bloque + "\n\n    <div data-opiniones></div>")
    open("index.html", "w", encoding="utf-8").write(s)


if __name__ == "__main__":
    datos()
    os.makedirs("puertos", exist_ok=True)
    for c in PUERTOS: open(f"puertos/{c['slug']}.html", "w", encoding="utf-8").write(pagina(c))
    open("puertos/index.html", "w", encoding="utf-8").write(indice())
    portada()
    print("ok puertos/:", len(PUERTOS), "puertos + índice + portada")
