"""ENDURACE LAB · Puertos: lo que comparten generar_puertos.py y generar_puertos_img.py (perfil, pendientes, física y colores).
La física es la misma que usa el rodillo (velocidad() en rodillo.js) y puertos.js: si cambia una, cambian las tres."""
import json, math, os
_AQUI = os.path.dirname(os.path.abspath(__file__))
PERFIL = json.load(open(os.path.join(_AQUI, "puertos_perfiles.json"), encoding="utf-8"))
EXTRA = 9   # bici, ropa y bidones
PEND = [(-2, "#4f6274"), (3, "#5e86a3"), (6, "#c79a5b"), (9, "#ff8a3d"), (12, "#f2490f"), (99, "#c2185b")]   # igual que en motor.js
color = lambda g: next(c for t, c in PEND if g < t)


class Perfil:
    def __init__(s, slug):
        p = PERFIL[slug]; s.km, s.alt, s.ll = p["km"], p["alt"], p["ll"]; s.n = len(s.alt) - 1; s.paso = s.km * 1000 / s.n
        s.ini, s.fin = round(s.alt[0]), round(s.alt[-1]); s.sube = round(sum(max(0, b - a) for a, b in zip(s.alt, s.alt[1:])))
        s.media = (s.alt[-1] - s.alt[0]) / s.km / 10
        s.tramos = []; k = 0; ult = math.ceil(s.km - .15)   # un tramo por kilómetro; el resto final, si es muy corto, se suma al último
        for j in range(ult):
            a, b = j, s.km if j == ult - 1 else j + 1; s.tramos.append((a, b, (s.z(b) - s.z(a)) / (b - a) / 10))
        s.duro = max(range(len(s.tramos)), key=lambda j: s.tramos[j][2] if s.tramos[j][1] - s.tramos[j][0] > .5 else -9)

    def z(s, km):
        x = min(s.n, km * 1000 / s.paso); i = min(s.n - 1, int(x)); return s.alt[i] + (s.alt[i + 1] - s.alt[i]) * (x - i)

    def tiempo(s, w, peso, hasta=None):
        """Segundos hasta el km «hasta» (o la cima) a potencia constante, cada 100 m"""
        t, tope = 0, (hasta if hasta is not None else s.km) * 1000
        for i in range(s.n):
            a = i * s.paso; d = min(s.paso, tope - a)
            if d <= 0: break
            t += d / velocidad(w, (s.alt[i + 1] - s.alt[i]) / s.paso * 100, peso + EXTRA)
        return t


def velocidad(p, g, m):
    """m/s a p vatios en una pendiente del g %: aire (CdA 0,32), rodadura (0,004), gravedad y 97 % de rendimiento. Bajando, tope de 60 km/h"""
    s, c, a, b = math.sin(math.atan(g / 100)), math.cos(math.atan(g / 100)), 0, 30
    for _ in range(40):
        v = (a + b) / 2
        if .5 * 1.2 * .32 * v ** 3 + m * 9.81 * (.004 * c + s) * v - p * .97 > 0: b = v
        else: a = v
    return min((a + b) / 2, 60 / 3.6)


def codifica(valores):
    """Números enteros como letras (el método de las polilíneas): cada uno ocupa una o dos letras"""
    out = ""
    for v in valores:
        v = ~(v << 1) if v < 0 else v << 1
        while v >= 32: out += chr((32 | (v & 31)) + 63); v >>= 5
        out += chr(v + 63)
    return out


def incrementos(xs): return [xs[0]] + [b - a for a, b in zip(xs, xs[1:])]
