"""Cabecera, menú, pie y ayudas de generar_paginas.py, para otros generadores.
Se leen del propio generar_paginas.py (sin ejecutarlo), así nunca se desincronizan."""
import ast, html, json, os, re
from urls import limpia  # noqa: F401  (lo usan los generadores)

_SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "generar_paginas.py")
_NOMBRES = {"ft", "riegel", "head", "nav", "footer", "faq_html", "faq_ld", "crumbs_ld"}
_arbol = ast.parse(open(_SRC, encoding="utf-8").read())
_nodos = [n for n in _arbol.body if (isinstance(n, ast.FunctionDef) and n.name in _NOMBRES)
          or (isinstance(n, ast.Assign) and any(getattr(t, "id", "") in {"SITE", "MAIL"} for t in n.targets))]
_ns = {"html": html, "json": json, "re": re}
exec(compile(ast.Module(body=_nodos, type_ignores=[]), _SRC, "exec"), _ns)
globals().update({k: _ns[k] for k in _NOMBRES | {"SITE", "MAIL"}})
