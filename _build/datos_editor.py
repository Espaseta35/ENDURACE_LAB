"""Lee de editor.js los planes de semana, los tipos de sesión y sus textos (PARA),
para que las páginas de planes digan exactamente lo mismo que la app."""
import os, re
_JS = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "editor.js"), encoding="utf-8").read()

def _bloque(ini, fin):
    i = _JS.index(ini); return _JS[i:_JS.index(fin, i)]

TIPOS, PARA = {}, {}
for dep, cuerpo in re.findall(r"(Run|Swim|Ride): \[(.*?)\]\],", _bloque("const TIPOS = {", "\n  };") + "\n"):
    TIPOS[dep] = {k: (n, d) for k, n, d in re.findall(r'\["(\w+)", "([^"]*)", "([^"]*)"\]', cuerpo + "]")}
for dep, cuerpo in re.findall(r"(Run|Swim|Ride): \{(.*?)\n    \}", _bloque("const PARA = {", "\n  };"), re.S):
    PARA[dep] = {k: (a, b, c) for k, a, b, c in re.findall(r'(\w+): \["([^"]*)", "([^"]*)", "([^"]*)"\]', cuerpo)}
PLANES = []
for k, n, dsc, para, s in re.findall(r'\{ k: "([^"]+)", n: "([^"]+)", dsc: "([^"]+)", para: "([^"]+)", s: \[(.*?)\] \}', _bloque("const PLANES = [", "\n  ];")):
    ses = [dict(d=int(d), dep=dep, tipo=t, min=int(m), nivel=int(nv)) for d, dep, t, m, nv in re.findall(r'S\((\d), "(\w+)", "(\w+)", (\d+), (\d)\)', s)]
    PLANES.append(dict(k=k, n=n, dsc=dsc, para=para, s=ses))

if __name__ == "__main__":
    print(len(PLANES), {d: len(v) for d, v in TIPOS.items()}, {d: len(v) for d, v in PARA.items()})
    for p in PLANES: assert all(x["tipo"] in PARA[x["dep"]] and x["tipo"] in TIPOS[x["dep"]] for x in p["s"]), p["k"]
