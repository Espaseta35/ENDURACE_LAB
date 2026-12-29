#!/usr/bin/env python3
"""ENDURACE LAB · Imagen que sale al compartir cada carrera (carreras/img/<slug>.jpg, 1200×630) y la del índice.
Necesita Google Chrome y Pillow, y conexión para las letras. Se repite cada año, cuando cambian las fechas:
  python3 _build/generar_carreras_img.py [slug …]  y después  python3 _build/generar_carreras.py   (sin slug, todas; «index» es la del índice)"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carreras_datos import CARRERAS  # noqa: E402
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PERFIL = json.load(open("_build/carreras_perfiles.json", encoding="utf-8"))
MES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
KM = {"maraton": 42.195, "media": 21.0975}
LOGO = open("logo.svg", encoding="utf-8").read()
num = lambda x: f"{x:g}".replace(".", ",")

CSS = """*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(900px 520px at 88% -8%,rgba(255,91,31,.36),transparent 70%),#0b0b0b;color:#f4f2ee;font-family:Inter,sans-serif;position:relative}
.m{position:absolute;left:64px;top:46px;display:flex;align-items:center;gap:14px;font:800 26px Archivo;font-stretch:115%;letter-spacing:-.01em}.m svg{width:44px;height:44px}.m i{color:#ff5b1f;font-style:normal}
.f{position:absolute;right:64px;top:56px;font:600 24px Inter;color:#d8d4cd}
h1{position:absolute;left:60px;top:128px;font:800 92px/.94 Archivo;font-stretch:125%;letter-spacing:-.03em;text-transform:uppercase;white-space:nowrap}h1 b{color:#ff5b1f;font-weight:800;display:block}
p{position:absolute;left:64px;top:334px;font:500 27px Inter;color:#cfccc6}
svg.p{position:absolute;left:0;bottom:0;width:1200px;height:230px}
.k{position:absolute;bottom:22px;font:600 17px Inter;color:#8f8b84;transform:translateX(-50%)}"""


def grafico(c, km, etiquetas=True):
    X = lambda x: 64 + x / km * 1072
    marcas = [k for k in range(0, int(km) + 1, 10 if km > 30 else 5)]
    txt = "".join(f'<span class="k" style="left:{X(k):.0f}px">{"km " if k == 0 else ""}{k}</span>' for k in marcas) + (f'<span class="k" style="left:{X(km):.0f}px">{num(int(km))}</span>' if km - marcas[-1] > 1 else "")
    if not etiquetas: txt = ""   # en la del índice el perfil es solo un dibujo
    if c["slug"] in PERFIL:   # alturas cada 250 m, a la misma escala que en su página (salvo que no quepa)
        A = PERFIL[c["slug"]]["alturas"]; lo, hi = min(A), max(A); alto = 58 + 92 * min(1, (hi - lo) / 90); n = len(A) - 1
        pts = [(X(km * i / n), 172 - (a - lo) / (hi - lo) * (alto - 20)) for i, a in enumerate(A)]
        d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
        g = f'<path d="{d} L{pts[-1][0]:.1f} 180 L{pts[0][0]:.1f} 180Z" fill="url(#g)"/><path d="{d}" fill="none" stroke="#ff5b1f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'
    else:   # sin perfil publicado: solo la línea de kilómetros, sin inventar alturas
        g = f'<path d="M64 150H1136" stroke="#ff5b1f" stroke-width="5" stroke-linecap="round"/>' + "".join(f'<circle cx="{X(k):.0f}" cy="150" r="{10 if k in marcas or k == km else 5}" fill="#0b0b0b" stroke="#ff5b1f" stroke-width="{5 if k in marcas or k == km else 3}"/>' for k in [*range(0, int(km), 5 if km > 30 else 1), km])
    return f'<svg class="p" viewBox="0 0 1200 230"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff5b1f" stop-opacity=".42"/><stop offset="1" stop-color="#ff5b1f" stop-opacity="0"/></linearGradient></defs>{g}</svg>{txt}'


def pagina(titulo, fecha, sub, graf):
    return (f'<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet"><style>{CSS}</style>'
            f'<div class="m">{LOGO}<span>ENDURACE<i>_LAB</i></span></div><div class="f">{fecha}</div><h1>{titulo}</h1><p>{sub}</p>{graf}'
            '<script>document.fonts.ready.then(()=>{const h=document.querySelector("h1");let s=92;while(h.offsetWidth>1076&&s>50)h.style.fontSize=--s+"px"})</script>')


def foto(nombre, contenido):
    with tempfile.TemporaryDirectory() as d:
        open(d + "/x.html", "w", encoding="utf-8").write(contenido)
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={d}/p", "--window-size=1200,630", "--force-device-scale-factor=1", "--virtual-time-budget=6000", f"--screenshot={d}/x.png", f"file://{d}/x.html"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        Image.open(d + "/x.png").convert("RGB").crop((0, 0, 1200, 630)).save(f"carreras/img/{nombre}.jpg", quality=86, optimize=True, progressive=True)
    return nombre


if __name__ == "__main__":
    os.makedirs("carreras/img", exist_ok=True); T = []
    for c in CARRERAS:
        f, km = date.fromisoformat(c["d"]), KM.get(c["dist"], c.get("km", 20)); a = c["n"].rsplit(" de ", 1)
        t = f"{a[0]}<b>de {a[1]} {f.year}</b>" if len(a) == 2 else c["n"].replace("-", "-<b>", 1) + f" {f.year}</b>"
        T.append((c["slug"], pagina(t, f"{f.day} de {MES[f.month - 1]}", "Tu ritmo en cada tramo y a qué hora pasas por cada punto", grafico(c, km))))
    L = sorted(CARRERAS, key=lambda c: c["d"]); mad = next(c for c in CARRERAS if c["slug"] == "maraton-madrid")
    T.append(("index", pagina(f"Tu carrera<b>de {L[0]['d'][:4]}</b>", "Maratones, medias y 10K en España", "Fechas, perfiles, tu ritmo según las cuestas y tu plan", grafico(mad, KM["maraton"], False))))
    with ThreadPoolExecutor(4) as ex:
        for n in ex.map(lambda x: foto(*x), [x for x in T if not sys.argv[1:] or x[0] in sys.argv[1:]]): print("ok", n, os.path.getsize(f"carreras/img/{n}.jpg") // 1024, "KB")
