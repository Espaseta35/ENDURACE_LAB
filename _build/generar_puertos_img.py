#!/usr/bin/env python3
"""ENDURACE LAB · Imagen que sale al compartir cada puerto (puertos/img/<slug>.jpg, 1200×630) y la del índice.
Necesita Google Chrome y Pillow, y conexión para las letras:
  python3 _build/generar_puertos_img.py [slug …]  y después  python3 _build/generar_puertos.py   (sin slug, todas; «index» es la del índice)"""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from puertos_comun import Perfil, color  # noqa: E402
from puertos_datos import PUERTOS  # noqa: E402
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
LOGO = open("logo.svg", encoding="utf-8").read()
coma = lambda x: f"{x:.1f}".replace(".", ","); mil = lambda n: f"{round(n):,}".replace(",", ".")

CSS = """*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(900px 520px at 88% -8%,rgba(255,91,31,.36),transparent 70%),#0b0b0b;color:#f4f2ee;font-family:Inter,sans-serif;position:relative}
.m{position:absolute;left:64px;top:46px;display:flex;align-items:center;gap:14px;font:800 26px Archivo;font-stretch:115%;letter-spacing:-.01em}.m svg{width:44px;height:44px}.m i{color:#ff5b1f;font-style:normal}
.f{position:absolute;right:64px;top:56px;font:600 24px Inter;color:#d8d4cd}
h1{position:absolute;left:60px;top:122px;font:800 112px/.94 Archivo;font-stretch:125%;letter-spacing:-.03em;text-transform:uppercase;white-space:nowrap}h1 b{color:#ff5b1f;font-weight:800}
p{position:absolute;left:64px;top:244px;font:600 31px Inter;color:#f4f2ee}p span{color:#a9a59d;font-weight:500}
svg.p{position:absolute;left:0;bottom:0;width:1200px;height:320px}
.k{position:absolute;bottom:16px;font:700 21px Inter;color:#0b0b0d;transform:translateX(-50%)}"""


def grafico(p, numeros=True):
    H, mn, mx = 320, min(p.alt), max(p.alt); alto = min(262, 150 + (mx - mn) * .09); X = lambda d: d / p.km * 1200; Y = lambda z: H - 44 - (z - mn) / (mx - mn) * (alto - 44); pol, lin, txt = "", [], ""
    for a, b, g in p.tramos:
        n = max(2, round((b - a) * 10)); L = [f"{X(a + (b - a) * k / n):.1f},{Y(p.z(a + (b - a) * k / n)):.1f}" for k in range(n + 1)]; lin += L
        pol += f'<polygon points="{X(a) + 1.5:.1f},{H} {" ".join(L)} {X(b) - 1.5:.1f},{H}" fill="{color(g)}"/>'
        if numeros and b - a > .6: txt += f'<span class="k" style="left:{X((a + b) / 2):.0f}px{";font-size:17px" if len(p.tramos) > 16 else ""}">{coma(g).replace("-", "−") if abs(g) < 9.95 else round(g)}</span>'
    return f'<svg class="p" viewBox="0 0 1200 {H}">{pol}<polyline points="{" ".join(lin)}" fill="none" stroke="#f4f2ee" stroke-width="4" stroke-linejoin="round"/></svg>{txt}'


def pagina(titulo, donde, sub, graf):
    return (f'<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet"><style>{CSS}</style>'
            f'<div class="m">{LOGO}<span>ENDURACE<i>_LAB</i></span></div><div class="f">{donde}</div>{graf}<h1>{titulo}</h1><p>{sub}</p>'
            '<script>document.fonts.ready.then(()=>{const h=document.querySelector("h1");let s=112;while(h.offsetWidth>1076&&s>50)h.style.fontSize=--s+"px";document.querySelector("p").style.top=h.offsetTop+h.offsetHeight+16+"px"})</script>')


def foto(nombre, contenido):
    with tempfile.TemporaryDirectory() as d:
        open(d + "/x.html", "w", encoding="utf-8").write(contenido)
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={d}/p", "--window-size=1200,630", "--force-device-scale-factor=1", "--virtual-time-budget=6000", f"--screenshot={d}/x.png", f"file://{d}/x.html"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
        Image.open(d + "/x.png").convert("RGB").crop((0, 0, 1200, 630)).save(f"puertos/img/{nombre}.jpg", quality=86, optimize=True, progressive=True)
    return nombre


if __name__ == "__main__":
    os.makedirs("puertos/img", exist_ok=True); T = []
    for c in PUERTOS:
        p = Perfil(c["slug"]); T.append((c["slug"], pagina(c["n"], c["zona"], f"{coma(p.km)} km al {coma(p.media)} % <span>· {mil(p.sube)} m de subida · tu tiempo, km a km</span>", grafico(p))))
    T.append(("index", pagina("Puertos <b>km a km</b>", f"{len(PUERTOS)} puertos", "La pendiente de cada kilómetro <span>y tu tiempo en todos</span>", grafico(Perfil("lagos-de-covadonga"), False))))
    with ThreadPoolExecutor(4) as ex:
        for n in ex.map(lambda x: foto(*x), [x for x in T if not sys.argv[1:] or x[0] in sys.argv[1:]]): print("ok", n, os.path.getsize(f"puertos/img/{n}.jpg") // 1024, "KB")
