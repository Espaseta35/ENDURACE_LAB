"""Lee y reescribe los textos (cadenas y plantillas) de un archivo JavaScript sin tocar el código.
recorrer(codigo, fn) devuelve el código con cada texto pasado por fn(clave, comilla, antes, despues) -> nuevo texto o None.
La clave de una plantilla `Hola ${x}, tienes ${n}` es «Hola {0}, tienes {1}»; las expresiones se conservan
(y sus propios textos se traducen también)."""
import re

REGEX_ANTES = set("(,=:[!&|?{};+-*%<>~^") 
PALABRAS_REGEX = ("return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do")

def _regex_permitido(code, i):
    j = i - 1
    while j >= 0 and code[j] in " \t\r\n": j -= 1
    if j < 0: return True
    if code[j] in REGEX_ANTES: return True
    m = re.search(r"([A-Za-z_$][\w$]*)$", code[:j + 1])
    return bool(m and m.group(1) in PALABRAS_REGEX)

def _fin_regex(code, i):
    j, clase = i + 1, False
    while j < len(code):
        c = code[j]
        if c == "\\": j += 2; continue
        if c == "[": clase = True
        elif c == "]": clase = False
        elif c == "/" and not clase:
            j += 1
            while j < len(code) and code[j].isalpha(): j += 1
            return j
        elif c == "\n": return None
        j += 1
    return None

def _fin_cadena(code, i):
    q, j = code[i], i + 1
    while j < len(code):
        if code[j] == "\\": j += 2; continue
        if code[j] == q: return j + 1
        if code[j] == "\n": return None
        j += 1
    return None

def _fin_expr(code, i):
    """i apunta justo después de '${'; devuelve la posición de la '}' que cierra."""
    prof, j = 0, i
    while j < len(code):
        c = code[j]
        if c in "\"'": j = _fin_cadena(code, j) or j + 1; continue
        if c == "`": j = _fin_plantilla(code, j); continue
        if c == "/" and code[j + 1:j + 2] == "/": j = code.find("\n", j); continue
        if c == "/" and code[j + 1:j + 2] == "*": j = code.find("*/", j) + 2; continue
        if c == "/" and _regex_permitido(code, j): k = _fin_regex(code, j); j = k if k else j + 1; continue
        if c == "{": prof += 1
        elif c == "}":
            if prof == 0: return j
            prof -= 1
        j += 1
    raise ValueError("plantilla sin cerrar")

def _fin_plantilla(code, i):
    j = i + 1
    while j < len(code):
        c = code[j]
        if c == "\\": j += 2; continue
        if c == "`": return j + 1
        if c == "$" and code[j + 1:j + 2] == "{": j = _fin_expr(code, j + 2) + 1; continue
        j += 1
    raise ValueError("plantilla sin cerrar")

def _partes_plantilla(lit):
    """`a${x}b` -> (['a','b'], ['x'])"""
    body, est, exp, j, ini = lit[1:-1], [], [], 0, 0
    while j < len(body):
        c = body[j]
        if c == "\\": j += 2; continue
        if c == "$" and body[j + 1:j + 2] == "{":
            k = _fin_expr(body, j + 2)
            est.append(body[ini:j]); exp.append(body[j + 2:k]); j = ini = k + 1; continue
        j += 1
    est.append(body[ini:])
    return est, exp

def recorrer(code, fn):
    out, i, n = [], 0, len(code)
    while i < n:
        c = code[i]
        if c == "/" and code[i + 1:i + 2] == "/":
            k = code.find("\n", i); k = n if k < 0 else k; out.append(code[i:k]); i = k; continue
        if c == "/" and code[i + 1:i + 2] == "*":
            k = code.find("*/", i) + 2; out.append(code[i:k]); i = k; continue
        if c == "/" and _regex_permitido(code, i):
            k = _fin_regex(code, i)
            if k: out.append(code[i:k]); i = k; continue
        if c in "\"'":
            k = _fin_cadena(code, i)
            if k is None: out.append(c); i += 1; continue
            lit = code[i:k]; r = fn(lit[1:-1], c, code[max(0, i - 40):i], code[k:k + 20])
            out.append(lit if r is None else c + r + c); i = k; continue
        if c == "`":
            k = _fin_plantilla(code, i); lit = code[i:k]
            est, exp = _partes_plantilla(lit)
            exp2 = [recorrer(e, fn) for e in exp]
            clave = "".join(s + (f"{{{m}}}" if m < len(exp) else "") for m, s in enumerate(est))
            r = fn(clave, "`", code[max(0, i - 40):i], code[k:k + 20])
            if r is None:
                out.append("`" + "".join(s + ("${" + exp2[m] + "}" if m < len(exp2) else "") for m, s in enumerate(est)) + "`")
            else:
                out.append("`" + re.sub(r"\{(\d+)\}", lambda m: "${" + exp2[int(m.group(1))] + "}", r) + "`")
            i = k; continue
        out.append(c); i += 1
    return "".join(out)
