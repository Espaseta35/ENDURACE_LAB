#!/usr/bin/env python3
"""ENDURACE LAB · Web en inglés (/en/).
Genera en/<página>.html y en/<archivo>.js a partir de la web en español, cambiando solo los textos.
  python3 _build/traducir.py           # genera toda la web en inglés
  python3 _build/traducir.py --falta   # lista los textos aún sin traducir en _build/i18n/falta.json
Traducciones: _build/i18n/en_textos.py (T: textos de las páginas, RAW: cambios literales) y
_build/i18n/en_js.py (TJ: textos del JavaScript, NO: textos del código que no se traducen).
Las páginas en inglés usan <base href="/">, así que los enlaces relativos siguen funcionando."""
import json, re, sys, glob, os

SITE = "https://www.endurace-lab.com/"
SIN_VERSION = {"ig.html", "vacio.html", "herramientas.html", "404.html", "c.html"}
LETRAS = re.compile(r"[A-Za-zÁÉÍÓÚáéíóúñ]{2}")
sys.path.insert(0, "_build"); sys.path.insert(0, "_build/i18n")
from jslit import recorrer

def paginas():
    ps = [p for p in sorted(glob.glob("*.html") + glob.glob("blog/*.html")) if os.path.basename(p) not in SIN_VERSION and not p.startswith("t_")]
    return ps
def url_de(p):
    u = p[:-5]
    return "" if u == "index" else u

class Textos:
    pass

def traducir_html(src, T, falta):
    def nodo(m):
        a, s, b = m.group(1), m.group(2), m.group(3)
        k = s.strip()
        if not k or not LETRAS.search(k): return m.group(0)
        if k in T: return a + s.replace(k, T[k]) + b
        falta.add(k); return m.group(0)
    def atr(m):
        k, v = m.group(1), m.group(2)
        if v in T: return f'{k}="{T[v]}"'
        if LETRAS.search(v) and not v.startswith(("http", "/", "#")) and (" " in v or re.search(r"[áéíóúñ]", v)): falta.add(v)
        return m.group(0)
    partes = re.split(r"(<script\b.*?</script>|<style\b.*?</style>)", src, flags=re.S)
    out = []
    for i, p in enumerate(partes):
        if i % 2: out.append(p); continue
        p = re.sub(r"(>)([^<>]+)(<)", nodo, p)
        p = re.sub(r'\b(alt|aria-label|placeholder|title|data-label|label)="([^"]*)"', atr, p)
        p = re.sub(r'(<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content)="([^"]*)"', atr, p)
        out.append(p)
    return "".join(out)

def escapar(t, q):
    if q in "\"'": t = re.sub(r"(?<!\\)" + re.escape(q), "\\" + q, t)
    if q == "`": t = re.sub(r"(?<!\\)`", "\\`", t)
    return t

def traducir_js(code, TJ, NO, falta):
    def fn(k, q, antes, despues):
        if CODIGO.search(antes): return None   # nombres de tablas, columnas, selectores y claves: nunca se traducen
        if k in TJ: return escapar(TJ[k], q)
        if k not in NO and es_texto(k): falta.add(k)
        return None
    out = recorrer(code, fn)
    from en_js import RAW_JS
    for a, b in RAW_JS: out = out.replace(a, b)
    return out

CODIGO = re.compile(r"(\.from\(|\.select\(|\.eq\(|\.neq\(|\.order\(|\.rpc\(|\.invoke\(|\.upsert\(|onConflict:\s*|getItem\(|setItem\(|removeItem\(|querySelector(All)?\(|getElementById\(|closest\(|\.matches\(|getAttribute\(|setAttribute\(|addEventListener\(|dispatchEvent\(new CustomEvent\()\s*$")

def es_texto(k):
    t = re.sub(r"<[^>]*>|\{\d+\}|&\w+;", " ", k)
    if not re.search(r"[A-Za-zÁÉÍÓÚáéíóúñ]{3}", t): return False
    if re.fullmatch(r"[\w\-./:#?=&%]+", k) and not re.search(r"[áéíóúñ]", k) and not re.fullmatch(r"[A-ZÁÉÍÓÚ][a-záéíóúñ]+", k): return False
    if re.search(r"^(https?:|/|\.|#|data:|rgba?\(|M\d|translate|var\(|--)", k): return False
    return True

def main():
    from en_textos import T, RAW
    from en_js import TJ, NO
    solo_falta = "--falta" in sys.argv
    PAGS = paginas(); URLS = {url_de(p) for p in PAGS}
    falta_total = {}
    # 1) JavaScript
    js_trad = set()
    for f in sorted(glob.glob("*.js")):
        if f in ("sw.js", "cuenta-config.js", "c.js", "analitica.js"): continue
        falta = set(); code = open(f, encoding="utf-8").read()
        t = traducir_js(code, TJ, NO, falta)
        if falta: falta_total[f] = sorted(falta)
        if t != code:
            js_trad.add(f)
            if not solo_falta: os.makedirs("en", exist_ok=True); open("en/" + f, "w", encoding="utf-8").write(t)
    # 2) Páginas
    def enlace(m):
        attr, h = m.group(1), m.group(2)
        if re.match(r"(https?:|mailto:|tel:|#|data:|javascript:|en/)", h): return m.group(0)
        base = re.split(r"[?#]", h, 1)[0]; resto = h[len(base):]
        ruta = base.lstrip("/")
        if ruta.endswith(".html"): ruta = ruta[:-5]
        if ruta in ("", "index"): ruta = ""
        if ruta.endswith("/"): ruta = ruta[:-1]
        if ruta in URLS and not re.search(r"\.(css|js|png|jpg|svg|webmanifest|json|xml|txt|pdf|csv)$", base):
            return f'{attr}="en/{ruta}{resto}"'
        return m.group(0)
    for es in PAGS:
        src = open(es, encoding="utf-8").read()
        falta = set()
        t = traducir_html(src, T, falta)
        # <script> de la propia página
        t = re.sub(r"(<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>)(.*?)(</script>)", lambda m: m.group(1) + traducir_js(m.group(2), TJ, NO, falta) + m.group(3), t, flags=re.S)
        if falta: falta_total[es] = sorted(falta)
        if solo_falta: continue
        destino = "en/" + es
        if len(falta) > 5:   # sin traducir (p. ej. un artículo nuevo del blog): no se publica en inglés; /en/… lleva al español (404.html)
            if os.path.exists(destino): os.remove(destino)
            print("  sin versión en inglés todavía:", es, f"({len(falta)} textos sin traducir)"); continue
        u = url_de(es); u_es, u_en = SITE + u, SITE + "en/" + u
        alt = f'<link rel="alternate" hreflang="es" href="{u_es}">\n  <link rel="alternate" hreflang="en" href="{u_en}">\n  <link rel="alternate" hreflang="x-default" href="{u_es}">'
        for a, b in RAW: t = t.replace(a, b)
        t = re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', "", t)
        t = re.sub(r'\b(href)="([^"]*)"', enlace, t)
        # scripts traducidos: la página en inglés carga su copia en en/
        t = re.sub(r'(<script[^>]*\bsrc=")/?([\w\-]+\.js)', lambda m: m.group(1) + ("en/" + m.group(2) if m.group(2) in js_trad else m.group(2)), t)
        t = t.replace('<html lang="es">', '<html lang="en">', 1)
        if '<link rel="canonical"' in t:
            t = re.sub(r'<link rel="canonical" href="[^"]*">', f'<base href="/">\n  <link rel="canonical" href="{u_en}">\n  {alt}', t, 1)
        else:
            t = t.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="/">', 1)
        t = t.replace('content="es_ES"', 'content="en_GB"').replace(f'<meta property="og:url" content="{u_es}">', f'<meta property="og:url" content="{u_en}">')
        t = re.sub(r'"inLanguage":\s*"es"', '"inLanguage": "en"', t)
        t = re.sub(r'href="#(?=[\w-])', f'href="en/{u}#', t)
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        open(destino, "w", encoding="utf-8").write(t)
        if '<link rel="canonical"' in src and alt not in src:
            src2 = re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', "", src)
            src2 = re.sub(r'(<link rel="canonical" href="[^"]*">)', r'\1\n  ' + alt.replace("\\", "\\\\"), src2, 1)
            open(es, "w", encoding="utf-8").write(src2)
    if not solo_falta:
        sm = open("sitemap.xml", encoding="utf-8").read()
        locs = re.findall(r"<loc>" + re.escape(SITE) + r"([^<]*)</loc>", sm)
        nuevas = "".join(f"  <url><loc>{SITE}en/{l}</loc></url>\n" for l in locs if not l.startswith("en/") and f"<loc>{SITE}en/{l}</loc>" not in sm and os.path.exists("en/" + (l or "index") + ("" if l.endswith(".html") else ".html")))
        if nuevas: open("sitemap.xml", "w", encoding="utf-8").write(sm.replace("</urlset>", nuevas + "</urlset>"))
        print(f"ok · {len(PAGS)} páginas y {len(js_trad)} archivos .js en inglés")
    json.dump(falta_total, open("_build/i18n/falta.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    n = sum(len(v) for v in falta_total.values())
    print(f"{n} textos sin traducir (_build/i18n/falta.json)" if n else "todo traducido")

if __name__ == "__main__": main()
