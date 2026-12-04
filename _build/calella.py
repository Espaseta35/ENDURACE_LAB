"""Proyecto Calella: datos del diario y de la hoja de ruta. Va dentro de «Sobre mí» (sobre.html#calella).
Se regenera con: python3 _build/generar_paginas.py

===== EDITA AQUÍ =====
- Para añadir una semana: copia un bloque de ENTRADAS y ponlo el PRIMERO.
- tipo: "bici" | "carrera" | "natacion" | "brick" | "competicion" | "fuerza"
- datos: pares (etiqueta, valor). leccion puede quedar vacía ("").
"""
import html
from datetime import datetime, timezone, timedelta

SALIDA = datetime(2027, 10, 3, 7, 30, tzinfo=timezone(timedelta(hours=2)))  # IRONMAN Calella, hora de España (CEST)

HITOS = [
    # (cuándo, título, texto, estado: hecho | proximo | decidir | objetivo)
    ("Septiembre 2026", "Primer triatlón · Trijúcar-Ovimancha (olímpico)", "El primero de todos. Aguas abiertas, nervios y ganas de más.", "hecho"),
    ("Octubre 2026", "Primer half · 4:52", "Media distancia terminada. Aquí empezó a tomar forma la idea del Ironman.", "hecho"),
    ("7 de marzo de 2027", "Medio maratón de Illescas", "En casa. Test de carrera a pie en pleno bloque de base.", "proximo"),
    ("2 de mayo de 2027", "Half Triatlón de Sevilla", "Primer ensayo general: nutrición, ritmos y material sobre media distancia.", "proximo"),
    ("5 de junio de 2027", "Half de Burriana · Infinitri", "Segundo ensayo, ya con el bloque largo de verano por delante.", "proximo"),
    ("3 de octubre de 2027", "IRONMAN Calella · distancia completa", "3,8 km nadando, 180 km en bici y 42,2 km corriendo.", "objetivo"),
]

ENTRADAS = [
    {
        "fecha": "2026-12-04",
        "titulo": "Hoy no me apetecía. Entrené igual.",
        "tipo": "brick",
        "animo": "Sin ganas",
        "datos": [("Bici", "1h15 en Z2 · 140 W"), ("Carrera", "7 km a 4:22/km")],
        "texto": "Día de cero motivación. Rodé la bici tranquilo en Z2, controlando vatios y pulso, y al bajar apreté la carrera: 7 km a 4:22/km. Lo más difícil fue empezar.",
        "leccion": "Los días sin ganas no se negocian: empiezas suave y las sensaciones llegan. Pero apretar después de la bici también cuenta como carga, así que los próximos días toca vigilar la recuperación.",
    },
]
# ===== FIN DE LA ZONA EDITABLE =====

TIPOS = {"brick": "Brick", "bici": "Bici", "carrera": "Carrera", "natacion": "Natación", "fuerza": "Fuerza", "competicion": "Competición"}
ESTADO = {"hecho": "Hecho", "proximo": "Próximo", "decidir": "Por decidir", "objetivo": "Objetivo"}
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
e = html.escape


def _fecha(iso):
    d = datetime.strptime(iso, "%Y-%m-%d")
    return f"{d.day} de {MESES[d.month - 1]} de {d.year}"


def _entrada(x):
    datos = "".join(f'<li><b>{e(k)}</b> {e(v)}</li>' for k, v in x["datos"])
    lec = f'<p class="cl-lesson"><b>Lección</b> {e(x["leccion"])}</p>' if x.get("leccion") else ""
    return f'''<article class="cl-entry" data-tipo="{x["tipo"]}">
          <div class="cl-entry-top"><p class="cl-date"><time datetime="{x["fecha"]}">{_fecha(x["fecha"])}</time> · {TIPOS.get(x["tipo"], x["tipo"])}</p><span class="cl-mood">{e(x["animo"])}</span></div>
          <h3>{e(x["titulo"])}</h3>
          <ul class="cl-stats">{datos}</ul>
          <p class="cl-txt">{e(x["texto"])}</p>{lec}
        </article>'''


def seccion():
    falta = SALIDA - datetime.now(timezone.utc)
    dias = max(0, falta.days)
    hitos = "".join(f'<li class="cl-ms {s}"><p class="cl-when">{e(w)}</p><h3>{e(t)} <span class="cl-pill">{ESTADO[s]}</span></h3><p>{e(x)}</p></li>' for w, t, x, s in HITOS)
    tipos = sorted({x["tipo"] for x in ENTRADAS}, key=list(TIPOS).index)
    filtros = ("<div class=\"chips cl-filters\" role=\"group\" aria-label=\"Filtrar por tipo de entreno\">"
               + '<button type="button" aria-pressed="true" data-t="">Todo</button>'
               + "".join(f'<button type="button" aria-pressed="false" data-t="{t}">{TIPOS[t]}</button>' for t in tipos)
               + "</div>") if len(tipos) > 1 else ""
    entradas = "\n        ".join(_entrada(x) for x in ENTRADAS)
    return f'''
    <style>
      .cl-count{{display:flex;gap:12px;flex-wrap:wrap;margin:34px 0 10px}}
      .cl-count div{{min-width:120px;padding:16px 20px;border:1px solid var(--line);background:#101419}}
      .cl-count b{{display:block;font:800 3.2rem/1 var(--font-head);color:var(--orange);font-variant-numeric:tabular-nums}}
      .cl-count span{{font-size:.72rem;font-weight:700;letter-spacing:.16em;color:var(--muted);text-transform:uppercase}}
      .cl-count-note{{font-size:.88rem;color:var(--muted);margin:0}}
      .cl-road{{list-style:none;margin:0;padding:0 0 0 30px;position:relative;max-width:720px}}
      .cl-road:before{{content:"";position:absolute;left:8px;top:8px;bottom:8px;width:2px;background:var(--line)}}
      .cl-ms{{position:relative;margin-bottom:28px}}
      .cl-ms:before{{content:"";position:absolute;left:-29px;top:4px;width:16px;height:16px;border-radius:50%;background:var(--black);border:3px solid #4a525a}}
      .cl-ms.hecho:before{{background:var(--orange);border-color:var(--orange)}}
      .cl-ms.objetivo:before{{border-color:var(--orange);box-shadow:0 0 0 6px rgba(255,107,44,.18)}}
      .cl-when{{font-size:.72rem;font-weight:700;letter-spacing:.16em;color:var(--muted);text-transform:uppercase;margin:0 0 6px}}
      .cl-ms h3{{font-size:1.6rem}}
      .cl-ms p:last-child{{color:var(--muted);margin:6px 0 0;font-size:.95rem}}
      .cl-pill{{display:inline-block;vertical-align:middle;margin-left:6px;padding:3px 8px;font:700 .62rem var(--font-body);letter-spacing:.12em;text-transform:uppercase;border:1px solid #4a525a;color:var(--muted)}}
      .cl-ms.hecho .cl-pill{{border-color:var(--orange);color:var(--orange)}}
      .cl-ms.objetivo .cl-pill{{background:var(--orange);border-color:var(--orange);color:#111}}
      .cl-filters{{margin-bottom:18px}}
      .cl-entry{{max-width:760px;padding:26px;border:1px solid var(--line);background:#101419;margin-bottom:14px}}
      .cl-entry[hidden]{{display:none}}
      .cl-entry-top{{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}}
      .cl-date{{font-size:.72rem;font-weight:700;letter-spacing:.16em;color:var(--orange);text-transform:uppercase;margin:0}}
      .cl-mood{{font-size:.8rem;color:var(--muted);border:1px solid var(--line);padding:3px 10px}}
      .cl-entry h3{{font-size:2rem;margin:12px 0 14px}}
      .cl-stats{{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0 0 14px;padding:0}}
      .cl-stats li{{padding:7px 12px;border:1px solid var(--line);font-size:.88rem}}
      .cl-stats b{{color:var(--orange);margin-right:4px}}
      .cl-txt{{color:#d4d6d8;margin:0}}
      .cl-lesson{{margin:16px 0 0;padding:12px 14px;border-left:3px solid var(--orange);background:rgba(255,107,44,.08)}}
      .cl-lesson b{{display:block;font-size:.72rem;letter-spacing:.16em;color:var(--orange);text-transform:uppercase;margin-bottom:4px}}
      @media (max-width:820px){{.cl-count div{{min-width:0;flex:1}}.cl-count b{{font-size:2.6rem}}.cl-entry{{padding:20px}}.cl-entry h3{{font-size:1.7rem}}}}
      .cl-tight{{padding-top:20px}}
      .app .cl-entry,.app .cl-count div{{border-radius:16px}}
    </style>
    <section class="section section-dark section-line" id="calella" style="padding-bottom:24px"><div class="container">
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> PROYECTO CALELLA 2027</p>
        <h2>EL LABORATORIO<br><span class="orange">SOY YO.</span></h2>
        <p class="section-intro">Antes de recomendarte nada, lo pruebo en mí. Comparto en abierto mi camino al IRONMAN de Calella: los datos reales, los días buenos y los que no me apetecía. Cualquier app te da un número; aquí ves el proceso. Lo que aprendo acaba en las herramientas del laboratorio.</p>
        <div class="cl-count" aria-live="polite"><div><b id="cl-d">{dias}</b><span>días</span></div><div><b id="cl-w">{dias // 7}</b><span>semanas</span></div></div>
        <p class="cl-count-note">para la salida en Calella · 3 de octubre de 2027</p>
      </div>
    </div></section>

    <section class="section section-dark cl-tight"><div class="container">
      <div class="section-heading"><p class="eyebrow">HOJA DE RUTA</p><h2>DEL PRIMER TRIATLÓN<br><span class="orange">AL IRONMAN.</span></h2>
      <p class="section-intro">En poco más de un año.</p></div>
      <ol class="cl-road">{hitos}</ol>
    </div></section>

    <section class="section section-dark cl-tight" id="diario"><div class="container">
      <div class="section-heading"><p class="eyebrow">DIARIO DEL LABORATORIO</p><h2>UNA SEMANA.<br><span class="orange">SIN FILTROS.</span></h2>
      <p class="section-intro">Una entrada por semana, la más reciente arriba.</p></div>
      {filtros}
      <div class="cl-entries">
        {entradas}
      </div>
    </div></section>

  <script>
    (() => {{
      const salida = new Date("{SALIDA.isoformat()}");
      const pinta = () => {{ const d = Math.max(0, Math.floor((salida - new Date()) / 864e5)); document.getElementById("cl-d").textContent = d; document.getElementById("cl-w").textContent = Math.floor(d / 7); }};
      pinta(); setInterval(pinta, 60000);
      document.querySelectorAll(".cl-filters button").forEach(b => b.addEventListener("click", () => {{
        document.querySelectorAll(".cl-filters button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        document.querySelectorAll(".cl-entry").forEach(a => a.hidden = !!b.dataset.t && a.dataset.tipo !== b.dataset.t);
      }}));
    }})();
  </script>
'''
