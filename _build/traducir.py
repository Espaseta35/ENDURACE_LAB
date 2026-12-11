#!/usr/bin/env python3
"""ENDURACE LAB · Páginas en inglés (/en/).
Saca los textos de cada página en español, los cambia por su traducción (_build/i18n/en_textos.py)
y escribe la versión en inglés en en/<página>.html. Uso, desde la raíz de la web:
  python3 _build/traducir.py           # genera las páginas en inglés
  python3 _build/traducir.py --falta   # lista los textos aún sin traducir (para añadirlos a en.json)
Las rutas de la versión en inglés usan <base href="/">, así que los enlaces relativos siguen funcionando."""
import json, re, sys, html
from html.parser import HTMLParser

PAGINAS = {"index.html": "en/index.html", "como-funciona.html": "en/como-funciona.html", "pro.html": "en/pro.html", "sobre.html": "en/sobre.html"}
URL = {"index.html": "", "como-funciona.html": "como-funciona", "pro.html": "pro", "sobre.html": "sobre"}
SITE = "https://www.endurace-lab.com/"
ATRS = ("alt", "aria-label", "placeholder", "title", "content", "data-label")
META_TXT = re.compile(r'<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"')
SALTAR = {"script", "style"}

class Textos(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False); self.t = []; self.pila = []
    def handle_starttag(self, tag, attrs):
        if tag not in ("meta", "br", "img", "input", "link", "source", "hr", "wbr"): self.pila.append(tag)
        for k, v in attrs:
            if v and k in ATRS and (k != "content" or tag == "meta") and re.search(r"[A-Za-zÁÉÍÓÚáéíóúñ]{2}", v): self.t.append(v)
    def handle_endtag(self, tag):
        if tag in self.pila:
            while self.pila and self.pila.pop() != tag: pass
    def handle_data(self, d):
        if self.pila and self.pila[-1] in SALTAR: return
        s = d.strip()
        if s and re.search(r"[A-Za-zÁÉÍÓÚáéíóúñ]{2}", s): self.t.append(s)

def textos(src):
    p = Textos(); p.feed(src)
    head = src.split("</head>")[0]
    metas = [m for m in p.t if m in head]
    return [x for x in dict.fromkeys(p.t)]

def traducir(src, T, falta):
    # textos entre etiquetas
    def nodo(m):
        a, s, b = m.group(1), m.group(2), m.group(3)
        k = s.strip()
        if not k or not re.search(r"[A-Za-zÁÉÍÓÚáéíóúñ]{2}", k): return m.group(0)
        if k in T: return a + s.replace(k, T[k]) + b
        falta.add(k); return m.group(0)
    partes = re.split(r"(<script\b.*?</script>|<style\b.*?</style>)", src, flags=re.S)
    out = []
    for i, p in enumerate(partes):
        if i % 2: out.append(p); continue
        p = re.sub(r"(>)([^<>]+)(<)", nodo, p)
        def atr(m):
            k, v = m.group(1), m.group(2)
            if v in T: return f'{k}="{T[v]}"'
            if re.search(r"[A-Za-zÁÉÍÓÚáéíóúñ]{2}", v) and not v.startswith(("http", "/", "#")) and " " in v: falta.add(v)
            return m.group(0)
        p = re.sub(r'\b(alt|aria-label|placeholder|title|data-label)="([^"]*)"', atr, p)
        p = re.sub(r'(<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content)="([^"]*)"', atr, p)
        out.append(p)
    return "".join(out)

def main():
    sys.path.insert(0, "_build/i18n")
    from en_textos import T, RAW
    solo_falta = "--falta" in sys.argv
    falta_total = {}
    for es, en in PAGINAS.items():
        src = open(es, encoding="utf-8").read()
        falta = set()
        t = traducir(src, T, falta)
        if falta: falta_total[es] = sorted(falta)
        if solo_falta: continue
        u_es, u_en = SITE + URL[es], SITE + "en/" + URL[es]
        alt = f'<link rel="alternate" hreflang="es" href="{u_es}">\n  <link rel="alternate" hreflang="en" href="{u_en}">\n  <link rel="alternate" hreflang="x-default" href="{u_es}">'
        for a, b in RAW: t = t.replace(a, b)
        t = re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', "", t)
        # enlaces entre páginas traducidas: a su versión en inglés
        for p, u in URL.items():
            for h in ([p, p[:-5]] if u else ["index.html", "/"]):
                t = re.sub(rf'href="/?{re.escape(h)}([#?"])', lambda m: f'href="en/{u}{m.group(1)}' if m.group(1) != '"' else f'href="en/{u}"', t)

        t = t.replace('<html lang="es">', '<html lang="en">', 1)
        t = re.sub(r'<link rel="canonical" href="[^"]*">', f'<base href="/">\n  <link rel="canonical" href="{u_en}">\n  {alt}', t, 1)
        t = t.replace('content="es_ES"', 'content="en_GB"').replace(f'<meta property="og:url" content="{u_es}">', f'<meta property="og:url" content="{u_en}">')
        t = t.replace('"inLanguage":"es"', '"inLanguage":"en"').replace('"inLanguage": "es"', '"inLanguage": "en"')
        # con <base href="/">, un enlace «#ancla» iría a la portada en español: se fija a esta página
        t = re.sub(r'href="#(?=[\w-])', f'href="en/{URL[es]}#', t)
        open(en, "w", encoding="utf-8").write(t)
        # la página en español anuncia su versión en inglés
        if alt not in src:
            src2 = re.sub(r'(<link rel="canonical" href="[^"]*">)', r'\1\n  ' + alt.replace("\\", "\\\\"), src, 1)
            open(es, "w", encoding="utf-8").write(src2)
        print("ok", en, f"({len(falta)} sin traducir)" if falta else "")
    if not solo_falta:
        sm = open("sitemap.xml", encoding="utf-8").read()
        nuevas = "".join(f"  <url><loc>{SITE}en/{u}</loc></url>\n" for u in URL.values() if f"<loc>{SITE}en/{u}</loc>" not in sm)
        if nuevas: open("sitemap.xml", "w", encoding="utf-8").write(sm.replace("</urlset>", nuevas + "</urlset>")); print("sitemap: añadidas las páginas en inglés")
    if falta_total:
        json.dump(falta_total, open("_build/i18n/falta.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("Textos sin traducir en _build/i18n/falta.json:", sum(len(v) for v in falta_total.values()))

if __name__ == "__main__": main()
