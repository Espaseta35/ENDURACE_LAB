#!/usr/bin/env python3
"""ENDURACE LAB · sitemap.xml a partir de las páginas que hay de verdad.
Entra toda página .html que tenga su <link rel="canonical"> apuntando a sí misma y no lleve «noindex»,
en español y en inglés (/en/), con su pareja en el otro idioma (hreflang) y su fecha real:
  · artículos del blog → su fecha de publicación (posts.json)
  · el resto → la fecha del último cambio en git (o hoy, si hay cambios sin guardar o aún no está en git)
  python3 _build/sitemap.py   (lo llaman generar_paginas.py y la acción que publica el blog)"""
import glob, json, os, re, subprocess
from datetime import date

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://www.endurace-lab.com/"
DUP = re.compile(r" \d+\.[A-Za-z]+$")  # copias de iCloud («x 2.html»)


def url_de(f):
    u = f[:-5]
    u = u[:-5] if u.endswith("index") else u
    return SITE + u


def indexable(f):
    t = open(os.path.join(RAIZ, f), encoding="utf-8", errors="ignore").read(6000)
    if re.search(r'<meta name="robots" content="[^"]*noindex', t): return False
    m = re.search(r'<link rel="canonical" href="([^"]+)"', t)
    return bool(m) and m.group(1).rstrip("/") == url_de(f).rstrip("/")


def sin_guardar():
    """Páginas ya publicadas con cambios que aún no están en git: su fecha será la de hoy"""
    try:
        r = subprocess.run(["git", "status", "--porcelain", "-z", "--untracked-files=no"], cwd=RAIZ, capture_output=True, text=True, timeout=20).stdout
        return {x[3:] for x in r.split("\0") if len(x) > 3}
    except Exception:
        return set()


CAMBIADAS = sin_guardar()


def fecha_git(f):
    if f in CAMBIADAS: return date.today().isoformat()
    try:
        r = subprocess.run(["git", "log", "-1", "--format=%cs", "--", f], cwd=RAIZ, capture_output=True, text=True, timeout=20).stdout.strip()
        return r or date.today().isoformat()
    except Exception:
        return date.today().isoformat()


def escribir():
    os.chdir(RAIZ)
    todos = [f for pat in ("*.html", "blog/*.html", "ritmo/*.html", "planes/*.html", "carreras/*.html", "puertos/*.html", "en/*.html", "en/blog/*.html")
             for f in glob.glob(pat) if not DUP.search(f) and not os.path.basename(f).startswith("t_")]
    pags = sorted(f for f in todos if indexable(f))
    try:
        blog = {f"blog/{p['slug']}.html": p["date"] for p in json.load(open("posts.json", encoding="utf-8"))}
    except Exception:
        blog = {}
    es = [f for f in pags if not f.startswith("en/")]
    en = set(f for f in pags if f.startswith("en/"))
    orden = lambda f: (0 if f == "index.html" else 1 if f.count("/") == 0 else 2, f)
    out = []
    for f in sorted(es, key=orden):
        par = "en/" + f if "en/" + f in en else None
        fe = blog.get(f) or fecha_git(f)
        alt = (f'\n    <xhtml:link rel="alternate" hreflang="es" href="{url_de(f)}"/>'
               f'\n    <xhtml:link rel="alternate" hreflang="en" href="{url_de(par)}"/>'
               f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{url_de(f)}"/>') if par else ""
        out.append(f"  <url><loc>{url_de(f)}</loc><lastmod>{fe}</lastmod>{alt}\n  </url>" if alt else f"  <url><loc>{url_de(f)}</loc><lastmod>{fe}</lastmod></url>")
        if par:
            out.append(f"  <url><loc>{url_de(par)}</loc><lastmod>{blog.get(f) or fecha_git(par)}</lastmod>{alt}\n  </url>")
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
           + "\n".join(out) + "\n</urlset>\n")
    open("sitemap.xml", "w", encoding="utf-8").write(xml)
    return len(out)


if __name__ == "__main__":
    print("ok sitemap.xml:", escribir(), "páginas")
