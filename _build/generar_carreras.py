#!/usr/bin/env python3
"""ENDURACE LAB · Páginas de carreras (solo en español):
  carreras/<slug>.html  → fecha, perfil, tu ritmo según las cuestas, pasos por hora, tramos, avituallamientos y plan
  carreras/index.html   → todas, por fecha
Los datos están en carreras_datos.py (de la web oficial de cada carrera) y las alturas, en carreras_perfiles.json (IGN).
Las cuentas son las mismas que hace carreras.js. Ejecutar desde la raíz:
  python3 _build/generar_carreras.py  y después  python3 _build/sitemap.py"""
import html, json, os, re, sys
from datetime import date, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantilla import head, nav, footer, faq_html, faq_ld, crumbs_ld, ft, limpia, SITE, MAIL  # noqa: E402
from carreras_datos import CARRERAS, VISTO, AEMET  # noqa: E402
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P, V_JS, V_CSS = "../", 2, 2
PERFIL = json.load(open("_build/carreras_perfiles.json", encoding="utf-8"))
MES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
DIA = "lunes martes miércoles jueves viernes sábado domingo".split()
# Por distancia: tiempo de ejemplo, mínimo y máximo que acepta la calculadora, punto de la segunda tarjeta y del ejemplo de la FAQ
DIST = {"10k": dict(t=3000, min=1800, max=4800, mitad=5, mitad_n="EN EL KM 5", ej=2700, plan="10k", sem=[(12, "con margen"), (8, "lo recomendado"), (6, "si ya corres varios días por semana"), (4, "solo da para lo importante")], un="un 10K", rit=[40, 45, 50, 55, 60], rs="10k-en", nom="10 km"),
        "maraton": dict(t=13500, min=7200, max=25200, mitad=21.0975, mitad_n="EN LA MEDIA", ej=12600, plan="maraton", sem=[(20, "con margen"), (16, "lo recomendado"), (12, "si ya corres varios días por semana"), (8, "solo da para lo importante")], un="un maratón", rit=[(3, 0), (3, 15), (3, 30), (3, 45), (4, 0), (4, 15), (4, 30), (5, 0)], rs="maraton-en", nom="42,195 km"),
        "media": dict(t=6600, min=3480, max=12600, mitad=10, mitad_n="EN EL KM 10", ej=6300, plan="media", sem=[(14, "con margen"), (10, "lo recomendado"), (8, "si ya corres varios días por semana"), (6, "solo da para lo importante")], un="una media maratón", rit=[(1, 30), (1, 40), (1, 45), (1, 50), (2, 0), (2, 15)], rs="media-maraton-en", nom="21,097 km"),
        "behobia": dict(t=6600, min=3300, max=11400, mitad=10, mitad_n="EN EL KM 10", ej=6300, plan="media", sem=[(14, "con margen"), (10, "lo recomendado"), (8, "si ya corres varios días por semana"), (6, "solo da para lo importante")], un="una media maratón", rit=[(1, 30), (1, 40), (1, 45), (1, 50), (2, 0), (2, 15)], rs="media-maraton-en", nom="20 km")}
coma = lambda x, d=1: f"{x:.{d}f}".replace(".", ",")
num = lambda x: coma(x, 0) if float(x).is_integer() else coma(x)
esc = lambda s: html.escape(s, quote=True)
corto = lambda t: re.sub(r":00$", "", ft(t)) if t >= 3600 else ft(t)   # 3:45:00 → 3:45 (y 45:00 se queda igual)
seg = lambda x: sum(int(n) * m for n, m in zip(x.split(":")[::-1], (1, 60, 3600)))
F_ = lambda c: date.fromisoformat(c["d"])
fecha = lambda d: f"{d.day} de {MES[d.month - 1]}"
hora_txt = lambda h: h.lstrip("0") if not h.startswith("00") else h
gen = lambda c, m, f: f if c["art"] == "la" else m               # género de la carrera
del_ = lambda c: "de la" if c["art"] == "la" else "del"
cajon = lambda c, t: next((x for x in c["cajones"] if x[2] is None or t <= seg(x[2])), c["cajones"][-1]) if c.get("cajones") else None   # el que toca por tiempo
def limite(x):   # «2 h 45» → «2 horas y 45 minutos»
    m = re.match(r"(\d+) h(?: (\d+))?$", x); return x if not m else f"{m[1]} hora{'' if m[1] == '1' else 's'}" + (f" y {m[2]} minutos" if m[2] else "")
nn = lambda c: c["n"][0].lower() + c["n"][1:] if c["n"].startswith("Media") else c["n"]   # dentro de una frase: «la media maratón de…»


# ---------------------------------------------------------------- Las cuentas (igual que carreras.js)
class Ritmo:
    """Reparte el tiempo t: cada metro que sube cuesta 0,8 s y cada metro que baja devuelve 0,5 s."""
    def __init__(s, c, t):
        p = PERFIL.get(c["slug"]); s.km, s.t, s.p = c["km"], t, p
        s.N = [i * .25 for i in range(len(p["alturas"]))] + [c["km"]] if p else [0, c["km"]]
        s.A = p["alturas"] + [p["meta"]] if p else [0, 0]
        s.G = [0]
        for a, b in zip(s.A, s.A[1:]): s.G.append(s.G[-1] + (.8 if b > a else .5) * (b - a))
        h, m = (cajon(c, t)[3] if c.get("cajones") else c["h"]).split(":"); s.h0 = (int(h) * 60 + int(m)) * 60

    def entre(s, T, x):
        if x >= s.km: return T[-1]
        i = min(int(x // .25), len(s.N) - 2); a, b = s.N[i], s.N[i + 1]
        return T[i] + (T[i + 1] - T[i]) * ((x - a) / (b - a) if b > a else 0)

    def cuestas(s, x): return s.entre(s.G, x) if s.p else 0
    def altura(s, x): return s.entre(s.A, x)
    def paso(s, x): return (s.t - s.cuestas(s.km)) / s.km * x + s.cuestas(x)
    def ritmo(s, a, b): return (s.paso(b) - s.paso(a)) / (b - a)

    def reloj(s, x):
        m = int((s.h0 + s.paso(x)) / 60 + .5) % 1440
        return f"{m // 60}:{m % 60:02d}"


def punto(k, km): return "Meta" if k == km else "Media" if abs(k - 21.0975) < 1e-6 else f"Km {num(k)}"


def tabla(c, r):
    km = c["km"]; cada = 1 if km <= 10 else 5; P_ = [k for k in range(cada, 100, cada) if k < km - .3] + ([21.0975] if km > 40 else []) + [km]
    ant, filas = 0, ""
    for k in sorted(P_):
        n = punto(k, km); media = n == "Media"
        filas += f'<tr{" class=" + chr(34) + ("fin" if k == km else "med") + chr(34) if media or k == km else ""}><td>{n}</td><td>{"" if media else ft(r.ritmo(ant, k))}</td><td>{ft(r.paso(k))}</td><td>{r.reloj(k)}</td></tr>'
        if not media: ant = k
    return f"<table><thead><tr><th>Punto</th><th>Ritmo</th><th>Tiempo</th><th>Hora</th></tr></thead><tbody>{filas}</tbody></table>"


# ---------------------------------------------------------------- Perfil
ESC, PIE, TECHO = 1.7, 14, 28        # px por metro (la misma escala en todas las carreras), aire abajo y arriba (la altura máxima)


def perfil(c, r):
    p = PERFIL.get(c["slug"])
    if not p: return ""
    km, A, N = c["km"], r.A, r.N; mn, mx = min(A), max(A)
    paso = 50 if mx - mn > 100 else 25 if mx - mn > 15 else 10
    base = mn if mn - (mn // paso) * paso < 8 else mn             # el suelo del dibujo es el punto más bajo
    H = round(max(110, (mx - mn) * ESC + PIE + TECHO)); y = lambda z: H - PIE - (z - base) * ESC
    pts = [(round(n / km * 1000, 1), round(y(a), 1)) for n, a in zip(N, A)]
    d = "M" + " L".join(f"{a:g},{b:g}" for a, b in pts)
    lin = "".join(f'<span class="cr-y" style="top:{y(z) / H * 100:.2f}%"><i>{z} m</i></span>' for z in range(int(-(-mn // paso) * paso), int(mx) + 1, paso))
    cortes = "".join(f'<span class="cr-corte" style="left:{a / km * 100:.2f}%"></span>' for a, *_ in c["tramos"][1:])
    nums = "".join(f'<span class="cr-num" style="left:{(a + b) / 2 / km * 100:.2f}%">{i}</span>' for i, (a, b, *_) in enumerate(c["tramos"], 1))
    def pico(i, abajo):
        x, z = N[i] / km * 100, A[i]
        cls = " abajo" if abajo else " izq" if x < 6 else " der" if x > 94 else ""
        return f'<span class="cr-pico{cls}" style="left:{x:.2f}%;bottom:{(H - y(z)) / H * 100:.2f}%">{round(z)} m</span>'
    alto = pico(A.index(mx), False)
    ticks = "".join(f'<span{" class=" + chr(34) + "par" + chr(34) if km > 40 and k % 10 else ""} style="left:{k / km * 100:.2f}%">{k}{" km" if k == 0 else ""}</span>' for k in range(0, int(km) + 1, 1 if km <= 10 else 5))
    apr = " Es aproximado: hemos seguido el mapa oficial de 2026, que no se puede descargar con sus alturas." if c.get("perfil_aprox") else ""
    alts = "".join(f"<li><span>{punto(k, km)}</span><span>{round(r.altura(k))} m</span></li>" for k in list(range(0, int(km) + (0 if km == int(km) else 1))) + [km])
    desc = "; ".join(f"del km {num(a)} al {num(b)}, de {round(r.altura(a))} a {round(r.altura(b))} metros" for a, b, *_ in c["tramos"])
    return f"""
      <figure class="cr-perfil">
        <div class="cr-nums" aria-hidden="true">{nums}</div>
        <div class="cr-plot" style="--h:{H}" data-h="{H}" data-base="{base}" data-esc="{ESC}" data-pie="{PIE}" role="img" aria-label="Perfil {del_(c)} {esc(nn(c))}: {desc}.">
          <svg viewBox="0 0 1000 {H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cr-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5b1f" stop-opacity=".34"/><stop offset="1" stop-color="#ff5b1f" stop-opacity=".03"/></linearGradient></defs><path d="{d} L1000,{H} L0,{H}Z" fill="url(#cr-g)"/><path class="cr-linea" d="{d}"/></svg>
          {lin}{cortes}{alto}<span class="cr-cruz"></span><span class="cr-bola"></span><span class="cr-tip"></span>
        </div>
        <div class="cr-x" aria-hidden="true">{ticks}</div>
        <figcaption>Pasa el dedo o el ratón y verás la altura, tu ritmo y la hora en cada punto. Todas las carreras están dibujadas a la misma escala, para que puedas compararlas.{apr}</figcaption>
        <details class="cr-alturas"><summary>Ver la altura de cada kilómetro</summary><ol>{alts}</ol></details>
      </figure>"""


def tramos(c, r):
    li = ""
    for i, (a, b, t, txt) in enumerate(c["tramos"], 1):
        dif = round(r.altura(b) - r.altura(a)) if r.p else None
        cuanto = "" if dif is None else f" · sube {dif} m" if dif > 3 else f" · baja {-dif} m" if dif < -3 else " · llano"
        fin = "meta" if b == c["km"] else num(b)
        li += (f'<li data-a="{a}" data-b="{b}"><p class="k"><b>{i}</b>{"De la salida al km " + fin if a == 0 else f"Del km {num(a)} a " + ("la meta" if fin == "meta" else fin)}{cuanto}</p><h3>{t}</h3><p>{txt}</p>'
               f'<p class="cr-r"><b>{ft(r.ritmo(a, b))}<small> /km</small></b><span>{"meta" if fin == "meta" else "acabas el tramo"} en {ft(r.paso(b))} · {r.reloj(b)}</span></p></li>')
    return f'<ol class="cr-tramos n{len(c["tramos"])}">{li}</ol>'


def desnivel(c):
    s = c["slug"]; p = PERFIL.get(s)
    return {"10k-valencia": f"Casi nada: unos {p and p['sube']} metros de subida en total y 10 entre el punto más bajo, antes del km 3, y el más alto, cerca del km 7. Está calculado con el recorrido oficial y el modelo del terreno del IGN.",
            "media-maraton-barcelona": "71 metros de subida en total, según la organización: 37 en los 10 primeros kilómetros y 34 en el resto.",
            "maraton-sevilla": "Muy poco. La organización lo presenta como el más llano de Europa y se corre a nivel del mar.",
            "maraton-barcelona": "Unos 90 metros de subida en total. El punto más alto (35 metros) está hacia el km 15 y desde el 24 es casi todo llano. Es un cálculo aproximado, con el mapa oficial de 2026 y el modelo del terreno del IGN.",
            "media-maraton-madrid": f"Unos {p and p['sube']} metros de subida en total. El punto más alto es la plaza de Castilla (731 metros), en el km 5: hasta ahí es todo cuesta arriba.",
            "maraton-madrid": f"Unos {p and p['sube']} metros de subida en total. El punto más alto es la plaza de Castilla (731 metros), antes del km 4, y el más bajo está junto al río, en el km 36 (577 metros). De ahí a la meta subes casi 70 metros.",
            "media-maraton-valencia": "Casi nada. La organización da una altura mínima de 1,6 metros y una máxima de 18,3.",
            "behobia-san-sebastian": "192 metros de subida, según la organización. Los dos altos son Gaintxurizketa, a unos 80 metros de altura en el km 7, y Miracruz, a unos 50 en el 17.",
            "maraton-san-sebastian": "Muy poco. La organización lo describe como totalmente urbano, llano y a nivel del mar.",
            "maraton-valencia": "Muy poco. Con el modelo del terreno del IGN salen unos 24 metros entre el punto más bajo y el más alto; la organización da una altura máxima de 18. Casi todo lo que sube está entre el km 22 y el 35."}[s]


def pagina(c):
    d, D, km = F_(c), DIST[c["dist"]], c["km"]; r = Ritmo(c, D["t"]); slug = c["slug"]; path = f"carreras/{slug}"
    anyo, n = d.year, c["n"]; Art = c["art"].capitalize(); con = bool(r.p); h = hora_txt(c["h"])
    plan_url = f"{P}entrenos?carrera={D['plan']}&dia={c['d']}&nombre={n.replace(' ', '+')}#planes"
    lunes = d - timedelta(days=d.weekday()); empieza = lambda s: lunes - timedelta(days=7 * (s - 1))
    # Textos
    cuando = f"{Art} {nn(c)} {anyo} es el domingo {fecha(d)}"
    sal = c.get("sal") or (f"a las {h}" if c["hok"] else ""); visto = c.get("visto", VISTO); ult = c.get("ultimas")
    desc = c.get("desc") or f"{cuando.replace('domingo ', '')}{' ' + sal if sal else ''}. Tu ritmo en cada km{' según las cuestas' if con else ''}, a qué hora pasas, avituallamientos y plan hasta ese día."
    titulo = c.get("tit") or f"{n} {anyo}: recorrido, ritmos y plan"; meta_t = f"{D['ej'] // 60} minutos" if D["ej"] < 3600 else corto(D["ej"])
    ej = Ritmo(c, D["ej"]); trs = [(ej.ritmo(a, b), a, b) for a, b, *_ in c["tramos"]]; lento, rapido = max(trs), min(trs)
    dn = lambda x: f"de la salida al km {num(x[2])}" if x[1] == 0 else f"del km {num(x[1])} a {'la meta' if x[2] == km else num(x[2])}"
    faqs = [(f"¿Cuándo es {c['art']} {nn(c)} {anyo}?", f"El domingo {fecha(d)} de {anyo}. " + (c["cuando"] if c.get("cuando") else f"La primera salida es {sal}, desde {c['salida']}, y la meta está en {c['meta']}.{' ' + c['hq'] if c.get('hq') else ''}" if c["hok"] else f"Sale de {c['salida']} y acaba en {c['meta']}. {c['hq']}")),
            (f"¿Qué desnivel tiene {c['art']} {nn(c)}?", desnivel(c)),
            ("¿Cuánto tiempo hay para acabar?", {"maraton-madrid": "La organización aún no ha publicado el tiempo límite de 2027. Cuando salga lo pondremos aquí."}.get(slug) or f"{limite(c['limite'][0])}, " + {"desde que sale el último": "contando desde que sale el último corredor", "desde la salida": "desde la salida", "desde tu salida": "desde que cruzas la salida", "desde tu salida (2026)": "desde que cruzas la salida, según el reglamento de 2026", "dato de 2026": "según el reglamento de 2026", "km 10 antes de las 11:00": "y además hay que pasar por el km 10 antes de las 11:00"}[c["limite"][1]] + "."),
            ("¿Quedan dorsales?", f"{c['dorsal_txt']} Dato del {visto}."),
            (f"¿A qué ritmo hay que ir para hacer {meta_t}?", f"A {ft(D['ej'] / km)} por kilómetro de media." + (f" Pero no todos los kilómetros van igual: {dn(lento)} irías a {ft(lento[0])} y {dn(rapido)}, a {ft(rapido[0])}, haciendo el mismo esfuerzo. En la calculadora de esta página puedes poner tu tiempo." if con else f" Como apenas hay cuestas, lo mejor es ir siempre al mismo ritmo: pasarías por {'la media' if km > 40 else 'el km 10'} en {ft(ej.paso(D['mitad']))}.")),
            ("¿Cuántas semanas hacen falta para prepararla?" if c["art"] == "la" else "¿Cuántas semanas hacen falta para prepararlo?", f"Si ya corres, {D['sem'][1][0]} semanas o más; si empiezas de cero, antes conviene poder correr 30 minutos seguidos. Con la fecha puesta, tu plan se ajusta a las semanas que te queden." if ult else f"Para {D['un'] if c['dist'] != 'behobia' else 'una carrera así'} lo habitual son {D['sem'][1][0]} semanas o más. Contando hacia atrás desde el {fecha(d)}, hay que empezar el lunes {fecha(empieza(D['sem'][1][0]))}{' de ' + str(empieza(D['sem'][1][0]).year) if empieza(D['sem'][1][0]).year != anyo else ''}. Con menos también se puede si ya corres: tu plan se ajusta a las semanas que te queden.")]
    faqs[1:1] = c.get("faqs", [])
    lugar = {"@type": "Place", "name": f"{c['salida'][0].upper() + c['salida'][1:]}, {c['ciudad']}", "address": {"@type": "PostalAddress", "addressLocality": c["ciudad"], "addressRegion": c["region"], "addressCountry": "ES"}}
    ev = {"@context": "https://schema.org", "@type": "SportsEvent", "name": f"{n} {anyo}", "alternateName": c["of"], "sport": "Running", "startDate": f"{c['d']}T{c.get('h_ev', c['h'])}:00{c['tz']}" if c["hok"] else c["d"], "endDate": c["d"], "eventStatus": "https://schema.org/EventScheduled", "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode", "location": lugar, "organizer": {"@type": "Organization", "name": c["organiza"], "url": c["web"]}, "url": c["web"], "description": f"{cuando}. {km:g} km.".replace(".195 km", ",195 km").replace(".0975 km", ",097 km"), "image": f"{SITE}carreras/img/{slug}.jpg"}
    ld = [faq_ld(faqs), crumbs_ld([("Inicio", ""), ("Carreras", "carreras/"), (n, path)]), ev]
    # Piezas
    partes = n.split(" de ") if " de " in n else None
    h1 = (f"MEDIA MARATÓN<br><span class=\"orange\">DE {partes[1].upper()} {anyo}</span>" if c["dist"] == "media" else f"{partes[0].upper()} DE<br><span class=\"orange\">{partes[1].upper()} {anyo}</span>") if partes else f"BEHOBIA-<br><span class=\"orange\">SAN SEBASTIÁN {anyo}</span>"
    tarjetas = f"""<div class="rcard me"><span class="rk">FECHA</span><b>{d.day} {MES[d.month - 1][:3]}</b><span class="rs">domingo{' · ' + c.get('h_txt', h) if c['hok'] else ''}<span data-faltan="{c['d']}" data-pre=" · " hidden></span></span></div>
        <div class="rcard"><span class="rk">PERFIL</span><b>{c['perfil'][0]}</b><span class="rs">{c['perfil'][1]}</span></div>
        <div class="rcard"><span class="rk">TIEMPO LÍMITE</span><b>{c['limite'][0]}</b><span class="rs">{c['limite'][1]}</span></div>
        <div class="rcard"><span class="rk">DORSALES</span><b>{c['dorsales'][0]}</b><span class="rs">{c['dorsales'][1]}</span></div>"""
    modos = '<button type="button" role="radio" data-m="cuestas" aria-checked="true">Según las cuestas</button><button type="button" role="radio" data-m="fijo" aria-checked="false">Siempre igual</button>' if con else '<button type="button" role="radio" data-m="fijo" aria-checked="true">Siempre igual</button><button type="button" role="radio" data-m="neg" aria-checked="false">2.ª mitad más rápida</button>'
    nota = ("«Según las cuestas» mantiene el mismo esfuerzo: por cada 1 % de subida cuenta unos 8 segundos más por kilómetro, y por cada 1 % de bajada, unos 5 menos. Es una regla orientativa del entrenador Jack Daniels; el viento y el calor no están contados."
            if con else "«2.ª mitad más rápida» deja el mismo tiempo final, con la primera mitad un 1,5 % más lenta y la segunda un 1,5 % más rápida. El viento y el calor no están contados.")
    pista_h = c.get("oleadas") or c.get("hq") or ("Es la hora de la primera salida. Si sales en otro cajón, cámbiala." )
    caj = cajon(c, D["t"]); hora0 = caj[3] if caj else c["h"]
    if caj: pista_h = "Sale sola según tu tiempo. Si en tu dorsal pone otro cajón, elígelo arriba."
    tope = lambda x: f"más de {x[1]}" if x[2] is None else f"de {x[1]} a {x[2]}"
    elige = f"""
            <label class="ctl-label" for="cr-caj">Tu cajón de salida</label>
            <select class="line-input cr-caj" id="cr-caj">{''.join(f'<option value="{x[0]}"{" selected" if x is caj else ""}>Cajón {x[0]} · {tope(x)}</option>' for x in c['cajones'])}<option value="-1" hidden>Otra hora</option></select>""" if caj else ""
    cajones = f"""
        <h2>A qué hora sale cada cajón</h2>
        <p>Tu cajón depende de la marca que pusiste al inscribirte y va escrito en el dorsal. Se abren a las 9:15.</p>
        <div class="scroll"><table class="cr-cajones"><tr><th>Cajón</th><th>Marca</th><th>Sale a las</th></tr>{''.join(f'<tr data-c="{x[0]}"{" class=" + chr(34) + "reco" + chr(34) if x is caj else ""}><td>{x[0]}</td><td>{tope(x)}</td><td>{hora_txt(x[3])}</td></tr>' for x in c['cajones'])}</table></div>""" if caj else ""
    semanas = "".join(f'<tr data-lunes="{empieza(s)}"{" class=" + chr(34) + "reco" + chr(34) if i == 1 else ""}><td>{s} semanas</td><td>{q}</td><td>lunes {fecha(empieza(s))}{"" if empieza(s).year == anyo else " de " + str(empieza(s).year)}</td></tr>' for i, (s, q) in enumerate(D["sem"]))
    mes, mi, ma, ll, est = c["clima"]
    clima = f"En {mes}, lo normal en {'la zona' if 'Hondarribia' in est else c['ciudad'].split(' / ')[-1]} es una mínima de {coma(mi, 0)} °C y una máxima de {coma(ma, 0)} °C{f', y llueve unos {coma(ll, 0)} días en todo el mes' if ll else ''}. "
    clima += (("A la hora de la salida aún hará fresco" if c["h"] >= "09:30" else "A la hora de la salida estarás cerca de la mínima") + ": lleva ropa vieja de abrigo para la espera y quítatela justo antes de salir." if mi < 10 else "En la salida no vas a pasar frío, pero a media mañana puede apretar el calor.")
    if ma >= 17 and km > 40: clima += " Si vas a tardar más de 4 horas, acabarás cerca de la máxima: bebe en todos los avituallamientos."
    av_tit = {None: "Avituallamientos", "prov": "Avituallamientos (provisionales, según la organización)"}.get(c["av_de"], f"Avituallamientos de {c['av_de']}")
    av = "".join(f"<li><b>Km {num(k)}</b> {q}</li>" for k, q in c["av"]) + f"<li><b>Meta</b> {c.get('av_meta', 'avituallamiento final')}</li>"
    saber = [f"<strong>Salida:</strong> {c['salida']}{', ' + sal if sal else ''}. {c.get('oleadas') or ''}{(' ' if c.get('oleadas') else '') + c['hq'] if c.get('hq') else ''}".strip(), f"<strong>Meta:</strong> {c['meta']}."]
    if c.get("liebres"): saber.append(f"<strong>Liebres:</strong> {c['liebres']}{' (2026)' if c['av_de'] == 2026 and slug == 'maraton-san-sebastian' else ''}.")
    saber += c["dia"] + [f"<strong>Dorsales:</strong> {c['dorsal_txt'][0].lower() + c['dorsal_txt'][1:]}"]
    ritmos = "".join(f'<li><a href="{P}ritmo/{D["rs"]}-{x}-minutos">10K en {x} minutos</a></li>' for x in D["rit"]) if c["dist"] == "10k" else "".join(f'<li><a href="{P}ritmo/{D["rs"]}-{a}-{b:02d}">{"Maratón" if km > 40 else "Media"} en {a}:{b:02d}</a></li>' for a, b in D["rit"])
    otras = "".join(f'<a class="more-tool" href="{x["slug"]}"><span class="tile-k">{F_(x).day} {MES[F_(x).month - 1][:3].upper()} {F_(x).year}</span><b>{x["n"]}</b><span class="tile-go" aria-hidden="true">↗</span></a>' for x in CARRERAS if x is not c)
    fuentes = f'Datos de la carrera: <a href="{c["web"]}" target="_blank" rel="noopener">{c["web_n"]}</a>, comprobados el {visto}. '
    if c.get("recorrido_de"): fuentes += f"El recorrido es el de {c['recorrido_de']}; si cambia el de {anyo}, lo actualizaremos. "
    if con: fuentes += "Alturas: modelo digital del terreno del IGN (CC-BY 4.0 scne.es). "
    fuentes += f'Temperaturas: medias de <a href="{AEMET}" target="_blank" rel="noopener">AEMET</a> en {est}, 1981-2010. ENDURACE LAB no organiza esta carrera ni tiene relación con ella: antes de ir, confirma los horarios en la web oficial.'
    datos = {"s": slug, "n": n, "corto": c["corto"], "fecha": f"{fecha(d)} de {anyo}", "d": c["d"], "h": hora0, "km": km, "t": D["t"], "min": D["min"], "max": D["max"], "mitad": D["mitad"], "av": c["av"], "f": r.p["alturas"] if con else None, "fin": r.p["meta"] if con else 0}
    if caj: datos["caj"] = [[x[0], seg(x[2]) if x[2] else 99999, x[3]] for x in c["cajones"]]
    boton = f'<a class="button button-orange" href="{plan_url}" data-plan="1" data-medir="carrera_plan" data-donde="{slug}">Haz tu plan hasta el {fecha(d)} ↗</a>'
    el = gen(c, "o", "a")
    cuando_emp = f"""<div data-antes><h2>{ult[0]}</h2>
        {ult[1]}
        <p>{boton}</p></div>""" if ult else f"""<h2>Cuándo empezar a prepararl{el}</h2>
        <p>Contando hacia atrás desde el {fecha(d)}, estas son las fechas para empezar:</p>
        <div class="scroll"><table><tr><th>Tiempo</th><th>Para quién</th><th>Empiezas el</th></tr>{semanas}</table></div>
        <p>Pon tus días y tu marca y el plan sale con todas las semanas hasta {c['art']} {nn(c)}, con tus ritmos. Si te queda menos tiempo, se ajusta. Verlo entero es gratis, y las 2 primeras semanas te las llevas también al reloj.</p>
        <p>{boton}</p>"""
    acciones = (f'<a class="button button-orange" href="#ritmo">Mira tu hora y tu ritmo ↓</a><a class="text-link" href="{plan_url}" data-plan="1" data-medir="carrera_plan" data-donde="{slug}">Haz tu plan hasta el {fecha(d)} <span>↗</span></a>' if ult
                else f'{boton}<a class="text-link" href="#ritmo">Calcula tu ritmo <span>↓</span></a>')
    vistas = "" if km <= 10 else '<div class="chips" id="cr-v" role="radiogroup" aria-label="Qué puntos ver"><button type="button" role="radio" data-v="5" aria-checked="true">Cada 5 km</button><button type="button" role="radio" data-v="km" aria-checked="false">Cada km</button><button type="button" role="radio" data-v="av" aria-checked="false">Avituallamientos</button></div>'
    geles = "" if km <= 10 else f'<p>Para saber cuántos geles llevar y cuánto beber, usa la <a href="{P}calculadora-nutricion-carrera">calculadora de nutrición en carrera</a>.</p>'
    cta = c.get("cta") or ("TU PLAN HASTA<br><span>" + ("LA BEHOBIA" if c["dist"] == "behobia" else c["ciudad"].split(" / ")[-1].upper()) + "</span>", "Todas las semanas hasta el día de la carrera, con tus ritmos y en tu Garmin, Coros, Suunto o Wahoo.")
    body = f"""
  <main class="lab-page calc-page cr-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}">Inicio</a> / <a href="./">Carreras</a> / <span>{n}</span></nav>
      <div class="section-heading">
        <p class="eyebrow">DOMINGO {fecha(d).upper()} · {D['nom'].upper()}</p>
        <h1>{h1}</h1>
        <p class="section-intro">{c['intro']}</p>
      </div>
      <p class="cr-aviso" id="cr-pasada" hidden>La edición de {anyo} ya se ha corrido. En cuanto salga la fecha de la siguiente la pondremos aquí; mientras tanto, la calculadora te sirve igual.</p>
      <div class="cr-acc">{acciones}</div>
      <div class="result-cards cr-cards">
        {tarjetas}
      </div>
    </div></section>

    <section class="section-dark cr-sec" id="ritmo"><div class="container">
      <div class="section-heading"><p class="eyebrow">CALCULADORA GRATIS</p><h2>TU RITMO EN<br><span class="orange">CADA KILÓMETRO</span></h2></div>
      <div class="panel tool-panel">
        <div class="tool-grid">
          <div class="tool-controls">
            <label class="ctl-label" for="cr-t">Tu tiempo objetivo</label>
            <div class="big-value"><input id="cr-t" type="text" inputmode="numeric" autocomplete="off" value="{ft(D['t'])}" aria-describedby="cr-nota"></div>
            <input type="range" class="slider" id="cr-tr" min="{D['min'] // 60}" max="{D['max'] // 60}" step="{'0.5' if km <= 10 else '1'}" value="{D['t'] // 60}" style="--p:{(D['t'] - D['min']) / (D['max'] - D['min']) * 100:.1f}%" aria-label="Ajusta tu tiempo objetivo">
            <p class="ctl-nota" id="cr-nota" aria-live="polite"></p>{elige}
            <label class="ctl-label" for="cr-h">A qué hora cruzas la salida</label>
            <input class="line-input cr-hora" id="cr-h" type="time" value="{hora0}">
            <p class="ctl-help">{pista_h}</p>
            <p class="ctl-label">Cómo repartes el ritmo</p>
            <div class="chips" id="cr-m" role="radiogroup" aria-label="Cómo repartes el ritmo">{modos}</div>
          </div>
          <div>
            <div class="result-cards three" aria-live="polite">
              <div class="rcard me"><span class="rk">RITMO MEDIO</span><b><span id="cr-r1">{ft(D['t'] / km)}</span></b><span class="rs">por kilómetro</span></div>
              <div class="rcard"><span class="rk">{D['mitad_n']}</span><b id="cr-r2">{ft(r.paso(D['mitad']))}</b><span class="rs">de carrera</span></div>
              <div class="rcard"><span class="rk">LLEGAS A LAS</span><b id="cr-r3">{r.reloj(km)}</b><span class="rs">hora de meta</span></div>
            </div>
            <div class="cr-vistas"><p class="ctl-label">Tus pasos</p>{vistas}</div>
            <div class="cr-tabla" id="cr-tabla" tabindex="0" role="region" aria-label="Tus pasos por cada punto">{tabla(c, r)}</div>
            <div class="cr-bots"><button type="button" class="button button-outline" id="cr-imprime">Imprimir mi pulsera</button><button type="button" class="button button-outline" id="cr-comparte">Compartir mis pasos</button></div>
            <p class="cr-msg" id="cr-msg" role="status"></p>
          </div>
        </div>
        <p class="tool-note">{nota}</p>
      </div>
    </div></section>

    <section class="section-dark cr-sec" id="recorrido"><div class="container">
      <div class="section-heading"><p class="eyebrow">{f"RECORRIDO DE {c['recorrido_de']}" if c.get('recorrido_de') else 'RECORRIDO'}</p><h2>LA CARRERA,<br><span class="orange">TRAMO A TRAMO</span></h2><p class="section-intro">Los ritmos y las horas de cada tramo son para tu objetivo de <strong data-obj>{corto(D['t'])}</strong>. Cámbialo en la calculadora y se actualizan.</p></div>{perfil(c, r)}
      {tramos(c, r)}
    </div></section>

    <section class="section section-dark seo-sec"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>{c['clave'][0]}</h2>
        <p>{c['clave'][1]}</p>{cajones}
        {cuando_emp}
        <h2>Qué tiempo suele hacer</h2>
        <p>{clima}</p>
        <h2>Lo que tienes que saber ese día</h2>
        <ul>{''.join(f'<li>{x}</li>' for x in saber)}</ul>
        <h2>{av_tit}</h2>
        <ul class="cr-av">{av}</ul>{f"<p>{c['av_nota']}</p>" if c.get('av_nota') else ''}
        {geles}
        <h2>A qué ritmo entrenar</h2>
        <p>Elige tu objetivo y verás a qué ritmo hacer los rodajes, las series y la tirada larga:</p>
        <ul class="cr-chips">{ritmos}</ul>
        <p style="margin-top:34px"><small>{fuentes}</small></p>
      </article>
      <aside class="seo-aside">
        <p class="eyebrow">OTRAS CARRERAS</p>
        {otras}
        <a class="quiz-mini" href="{P}laboratorio#informe" data-medir="carrera_informe" data-donde="{slug}"><b>¿Llegas en forma?</b><span>Sube tus entrenos y míralo · gratis ↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(faqs)}</div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">{fecha(d).upper()}</p><h2>{cta[0]}</h2><p>{cta[1]}</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="{plan_url}" data-plan="1" data-medir="carrera_plan" data-donde="{slug}">Haz tu plan ↗</a><a class="text-link" href="./">Ver otras carreras <span>↗</span></a></div></div></section>
  </main>
  <script type="application/json" id="cr-datos">{json.dumps(datos, ensure_ascii=False, separators=(',', ':'))}</script>
"""
    return armar(titulo, desc, path, ld, body, f"carreras/img/{slug}.jpg")


def armar(titulo, desc, path, ld, body, img=None):
    page = head(f"{titulo} | ENDURACE LAB", desc, path, pre=P, jsonld=ld) + nav(P) + body + footer(P, (f"carreras.js?v={V_JS}",))
    page = page.replace("</head>", f'  <link rel="stylesheet" href="{P}carreras.css?v={V_CSS}">\n</head>', 1)
    if img and os.path.exists(img): page = page.replace(f"{SITE}og-image.jpg", f"{SITE}{img}")
    else: page = page.replace(f', "image": "{SITE}{img}"', "")
    return limpia(page)


def indice():
    L = sorted(CARRERAS, key=lambda c: c["d"]); anyo = F_(L[0]).year
    fila = lambda c: (f'<a href="{c["slug"]}" data-dia="{c["d"]}"><span class="cr-dia"><b>{F_(c).day}</b><small>{MES[F_(c).month - 1][:3]}</small></span>'
                      f'<span><h2>{c["n"]}</h2><p>{DIST[c["dist"]]["nom"]} · {c["perfil"][0].lower()}{" de subida" if c["perfil"][0][0] == "+" else ""}</p><p>Domingo {fecha(F_(c))}<span data-faltan="{c["d"]}" data-pre=" · " hidden></span></p></span><span class="tile-go" aria-hidden="true">↗</span></a>')
    faqs = [("¿De dónde salen las fechas?", f"De la web oficial de cada carrera, comprobadas una a una el {VISTO}. Si algo aún no está publicado, lo decimos en su página en vez de suponerlo."),
            ("¿Cuánto más lento hay que ir en una cuesta?", "Como orientación, unos 8 segundos más por kilómetro por cada 1 % de subida, y unos 5 menos por cada 1 % de bajada. Es la regla que usamos para repartir tu ritmo en las carreras con desnivel."),
            ("¿Puedo hacer un plan para una carrera que no está aquí?", "Sí. En Entrenos eliges la distancia, pones la fecha y salen todas las semanas hasta ese día: de 5K a maratón, triatlón y marchas en bici.")]
    ld = [crumbs_ld([("Inicio", ""), ("Carreras", "carreras/")]), faq_ld(faqs),
          {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [{"@type": "ListItem", "position": i, "url": f"{SITE}carreras/{c['slug']}", "name": f"{c['n']} {F_(c).year}"} for i, c in enumerate(L, 1)]}]
    body = f"""
  <main class="lab-page calc-page cr-page">
    <section class="section section-dark lab-top"><div class="container">
      <nav class="crumbs" aria-label="Migas de pan"><a href="{P}">Inicio</a> / <span>Carreras</span></nav>
      <div class="section-heading" style="margin-bottom:46px">
        <p class="eyebrow">MARATONES, MEDIAS Y 10K EN ESPAÑA</p>
        <h1>TU CARRERA<br><span class="orange">DE {anyo}</span></h1>
        <p class="section-intro">Con su fecha, su recorrido y una calculadora que reparte tu ritmo según las cuestas y te dice a qué hora pasas por cada punto.</p>
      </div>
      <div class="cr-lista" id="cr-lista">{''.join(fila(c) for c in L)}<a class="cr-otra" href="{P}entrenos#planes" data-dia="9999-12-31" data-medir="carrera_plan" data-donde="indice"><span class="cr-dia"><b>+</b><small>otra</small></span><span><h2>¿La tuya no está?</h2><p>Haz tu plan con su fecha, de 5K a Ironman</p><p>Salen todas las semanas hasta ese día</p></span><span class="tile-go" aria-hidden="true">↗</span></a></div>
      <p class="cr-pide">¿Quieres ver otra carrera en esta lista? Dinos cuál en <a href="mailto:{MAIL}?subject=Añadir%20una%20carrera">{MAIL}</a>.</p>
    </div></section>

    <section class="section section-dark seo-sec"><div class="container seo-grid">
      <article class="seo-text" style="min-width:0">
        <h2>Cómo repartir el ritmo cuando hay cuestas</h2>
        <p>En una carrera llana lo mejor es ir siempre igual. Cuando hay cuestas, no: si te empeñas en llevar el mismo ritmo cuesta arriba, haces un esfuerzo que luego pagas. Lo que funciona es <strong>mantener el esfuerzo y dejar que el ritmo cambie</strong>.</p>
        <p>Como orientación, esto es lo que cambia tu ritmo según la pendiente:</p>
        <div class="scroll"><table><tr><th>Pendiente</th><th>Ritmo</th><th>Si vas a 5:00 en llano</th></tr><tr><td>Sube un 1 %</td><td>+8 s por km</td><td>5:08 /km</td></tr><tr><td>Sube un 2 %</td><td>+16 s por km</td><td>5:16 /km</td></tr><tr><td>Sube un 4 %</td><td>+32 s por km</td><td>5:32 /km</td></tr><tr><td>Baja un 1 %</td><td>−5 s por km</td><td>4:55 /km</td></tr><tr><td>Baja un 2 %</td><td>−10 s por km</td><td>4:50 /km</td></tr></table></div>
        <p>Fíjate en que bajando no recuperas todo lo que pierdes subiendo. Por eso el mismo corredor hace un tiempo algo peor en una carrera con cuestas que en una llana, sin estar en peor forma.</p>
        <h2>Cómo usar estas páginas</h2>
        <ul><li><strong>Pon tu tiempo y la hora a la que sales.</strong> Verás tu ritmo y a qué hora pasas por cada kilómetro y cada avituallamiento.</li><li><strong>Imprime la pulsera</strong> o manda tus pasos a quien vaya a animarte.</li><li><strong>Haz tu plan</strong> con la fecha ya puesta: salen todas las semanas hasta la carrera.</li></ul>
        <p>¿No sabes qué tiempo ponerte? Mira qué te toca con el <a href="{P}calculadora-ritmo-maraton">predictor de tiempos</a>, a partir de una marca reciente.</p>
      </article>
      <aside class="seo-aside">
        <p class="eyebrow">SIGUE CON</p>
        <a class="more-tool" href="{P}ritmo/"><span class="tile-k">MARATÓN · MEDIA · 10K · 5K</span><b>Ritmos por objetivo</b><span class="tile-go" aria-hidden="true">↗</span></a><a class="more-tool" href="{P}planes/"><span class="tile-k">RUNNING · TRIATLÓN · BICI</span><b>Planes gratis</b><span class="tile-go" aria-hidden="true">↗</span></a><a class="more-tool" href="{P}calculadora-nutricion-carrera"><span class="tile-k">HIDRATOS · LÍQUIDO · SODIO</span><b>Nutrición en carrera</b><span class="tile-go" aria-hidden="true">↗</span></a><a class="more-tool" href="{P}blog/semana-antes-del-maraton"><span class="tile-k">BLOG</span><b>La semana antes</b><span class="tile-go" aria-hidden="true">↗</span></a>
        <a class="quiz-mini" href="{P}laboratorio#informe" data-medir="carrera_informe" data-donde="indice"><b>¿Llegas en forma?</b><span>Sube tus entrenos y míralo · gratis ↗</span></a>
      </aside>
    </div></section>

    <section class="section section-dark section-line faq-dark"><div class="container faq-wrap">
      <div class="section-heading"><p class="eyebrow">PREGUNTAS FRECUENTES</p><h2>LO QUE MÁS<br><span class="orange">SE PREGUNTA</span></h2></div>
      <div class="faq-list">{faq_html(faqs)}</div>
    </div></section>
  </main>
"""
    return armar(f"Maratones, medias y 10K {anyo} en España: fechas y ritmos", f"Sevilla, Barcelona, Madrid, Valencia, San Sebastián y Behobia: fecha oficial de {anyo}, perfil, tu ritmo según las cuestas y tu plan hasta el día.", "carreras/", ld, body, "carreras/img/index.jpg")


def tira():
    """Las próximas carreras en la portada (index.html), entre sus dos marcas. En la versión inglesa no sale: estas páginas solo están en español."""
    L = sorted(CARRERAS, key=lambda c: c["d"])
    x = "".join(f'\n          <a class="h-tool h-rv" href="carreras/{c["slug"]}" data-dia="{c["d"]}" data-medir="carrera_portada" data-donde="{c["slug"]}"><span class="v">{F_(c).day}<small>{MES[F_(c).month - 1][:3]}</small></span><h3>{c["n"]}</h3><p>{c["perfil"][0]} {"" if c["perfil"][1][0] == "d" else "· "}{c["perfil"][1]}</p></a>' for c in L)
    html_ = f"""<!--solo-es carreras: lo escribe _build/generar_carreras.py-->
    <section class="h-sec" style="padding-top:30px" id="carreras">
      <div class="h-w">
        <div class="h-hd h-rv"><div><p class="h-e">Carreras</p><h2 class="h-d">Tu próxima <span class="o">carrera</span></h2></div><p>Cómo repartir tu ritmo en cada una y a qué hora pasas por cada punto.<br><a class="text-link" href="carreras/" style="margin-top:14px">Ver todas <span>→</span></a></p></div>
        <div class="h-tools">{x}
        </div>
        <script>(function(){{var h=new Date(),p=function(n){{return("0"+n).slice(-2)}},d=h.getFullYear()+"-"+p(h.getMonth()+1)+"-"+p(h.getDate()),s=document.getElementById("carreras");s.querySelectorAll("[data-dia]").forEach(function(a){{if(a.dataset.dia<d)a.remove()}});s.querySelectorAll("[data-dia]").forEach(function(a,i){{a.hidden=i>3}});if(!s.querySelector("[data-dia]"))s.remove()}})();</script>
      </div>
    </section>
    <!--/solo-es-->"""
    t = open("index.html", encoding="utf-8").read()
    n = re.sub(r"<!--solo-es carreras.*?<!--/solo-es-->", lambda m: html_, t, flags=re.S)
    if n != t: open("index.html", "w", encoding="utf-8").write(n)


if __name__ == "__main__":
    os.makedirs("carreras", exist_ok=True)
    for c in CARRERAS: open(f"carreras/{c['slug']}.html", "w", encoding="utf-8").write(pagina(c))
    open("carreras/index.html", "w", encoding="utf-8").write(indice())
    tira()
    print("ok carreras/:", len(CARRERAS), "carreras + índice + portada")
