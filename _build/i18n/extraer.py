"""Lista los textos del JavaScript (archivos .js y <script> de las páginas) que podrían necesitar traducción."""
import re, glob, sys, json
sys.path.insert(0, "_build")
from jslit import recorrer
LOGICA = re.compile(r"(===|!==|==|!=|case|includes\(|indexOf\(|startsWith\(|endsWith\(|getItem\(|setItem\(|removeItem\(|querySelector\(|querySelectorAll\(|getElementById\(|closest\(|matches\(|\.test\(|split\(|\.has\(|\.get\(|\.set\(|from\(|select\(|eq\(|rpc\(|invoke\(|setAttribute\(|getAttribute\(|toggle\(|add\(|remove\(|contains\(|dataset\.|\[)\s*$")
CODIGO = re.compile(r"^[\w$.#\[\]=\-:>* ,()\"'/@%+|&!?]*$")
def candidatos(code, origen, out):
    def fn(k, q, antes, desp):
        t = re.sub(r"<[^>]*>|\{\d+\}|&\w+;", " ", k)
        if not re.search(r"[A-Za-zÁÉÍÓÚáéíóúñ]{3}", t): return None
        if re.fullmatch(r"[\w\-./:#?=&%]+", k) and not re.search(r"[áéíóúñ]", k) and not re.fullmatch(r"[A-ZÁÉÍÓÚ][a-záéíóúñ]+", k): return None  # identificadores, rutas, clases
        if re.fullmatch(r"[\w\-]+(\s[\w\-]+)*", k) and k == k.lower() and not re.search(r"[áéíóúñ]", k) and " " not in k: return None
        if re.search(r"^(https?:|/|\.|#|data:|rgba?\(|M\d|translate|var\(|--)", k): return None
        out.setdefault(k, {"q": q, "f": set(), "ctx": []})
        out[k]["f"].add(origen)
        if len(out[k]["ctx"]) < 2: out[k]["ctx"].append((antes[-28:] + "◆" + desp[:12]).replace("\n", " "))
        out[k]["logica"] = out[k].get("logica", False) or bool(LOGICA.search(antes)) or desp.lstrip().startswith(":") and q != "`"
        return None
    recorrer(code, fn)
out = {}
for f in sorted(glob.glob("*.js")):
    if f in ("sw.js", "cuenta-config.js"): continue
    candidatos(open(f).read(), f, out)
for p in sorted(glob.glob("*.html") + glob.glob("blog/*.html")):
    for sc in re.findall(r"<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>(.*?)</script>", open(p).read(), re.S):
        candidatos(sc, p, out)
lista = [{"id": i, "es": k, "q": v["q"], "f": sorted(v["f"]), "ctx": v["ctx"], "logica": v["logica"]} for i, (k, v) in enumerate(out.items())]
json.dump(lista, open("_build/i18n/js_candidatos.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(lista), "candidatos ·", sum(x["logica"] for x in lista), "marcados como lógica")
