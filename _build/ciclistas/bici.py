"""Bici de carretera moderna, por piezas. python3 bici.py → sal/bici.npz (LOD 0) y sal/bici1.npz (de lejos)"""
import sys, numpy as np; from malla import *; from concurrent.futures import ProcessPoolExecutor
PINT, CARB, GOMA, METAL, CINTA, SILL, PILOTO, PANT, NEGRO, DISCO, BIDON, LLANTA, RADIO = range(1, 14)      # materiales
CUADRO, RDEL, RTRA, BIELAS, PEDI, PEDD, RADD, RADT = range(8)                                              # huesos
RA, FA, BB = np.array([0, .339, -.495]), np.array([0, .339, .495]), np.array([0, .270, -.091]); BIELA = .1725
ST = np.array([0, .749, -.233]); HTb, HTt = np.array([0, .684, .3430]), np.array([0, .833, .2975]); MANI = np.array([0, .884, .398])
def esp(f): return lambda P: f(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1))   # simetría izquierda-derecha
def cil(P, c, r, w): q = P - c; return np.maximum(np.hypot(q[:, 1], q[:, 2]) - r, np.abs(q[:, 0]) - w)
def cuadro(P):
    dt = tubo(P, (0, .698, .318), (0, .293, -.066), (.0185, .0290), (.0245, .0300), 2.4, cola=.35)
    ht = tubo(P, HTb + [0, -.004, .001], HTt + [0, .002, 0], (.0225, .0320), (.0200, .0290), 2.2, cola=.5, punta='recta')
    tt = tubo(P, (0, .803, .286), (0, .742, -.215), (.0190, .0165), (.0125, .0140), 2.6)
    s1 = tubo(P, BB + [0, .01, -.004], (0, .56, -.177), (.0170, .0230), (.0130, .0220), 2.3, cola=.6); s2 = tubo(P, (0, .56, -.177), ST + [0, .012, -.003], (.0130, .0220), (.0135, .0205), 2.3, cola=.6, punta='recta')
    bb = np.maximum(np.hypot(P[:, 1] - BB[1], P[:, 2] - BB[2]) - .0290, np.abs(P[:, 0]) - .0430) ; bb = smax(np.hypot(P[:, 1] - BB[1], P[:, 2] - BB[2]) - .0290, np.abs(P[:, 0]) - .0430, .006)
    cs = curva(P, [(.031, .272, -.118), (.040, .287, -.205), (.056, .315, -.360), (.0655, .336, -.478)], [(.0095, .0190), (.0085, .0175), (.0070, .0130), (.0060, .0105)], fino=5, e=2.4)
    ss = curva(P, [(.012, .598, -.196), (.024, .567, -.232), (.044, .474, -.342), (.0650, .352, -.482)], [(.0095, .0100), (.0075, .0110), (.0055, .0115), (.0050, .0090)], fino=5, e=2.2)
    pu = elipsoide(P, (.0660, .340, -.492), (.0055, .0165, .0180))
    f = une([dt, ht], .034); f = smin(f, tt, .030); f = smin(f, smin(s1, s2, .01), .022); f = smin(f, bb, .026); f = smin(f, cs, .022); f = smin(f, ss, .020); f = smin(f, pu, .010)
    return smax(f, -cil(P, RA, .3530, .0205), .008)
def horquilla(P):
    co = tubo(P, HTb + [0, -.0085, .002], HTb + [0, -.034, .012], (.0215, .0295), (.0260, .0270), 2.2, cola=.4)
    pa = curva(P, [(.026, .660, .352), (.0415, .610, .371), (.0500, .500, .412), (.0560, .390, .460), (.0590, .345, .488)], [(.0100, .0235), (.0085, .0225), (.0075, .0200), (.0065, .0155), (.0060, .0115)], fino=5, e=2.2, cola=.4)
    return smax(smin(smin(co, pa, .030), elipsoide(P, (.0595, .341, .493), (.0055, .0150, .0165)), .010), -cil(P, FA, .3530, .0190), .008)
CURVA = spline([(0, .884, .398), (.10, .885, .400), (.160, .884, .404), (.193, .881, .428), (.2005, .875, .458), (.2020, .852, .482), (.2040, .815, .483), (.2070, .782, .456), (.2095, .764, .412), (.2110, .758, .352)], 5)
def manillar(P):   # potencia y barra planas, de una pieza
    st = curva(P, [(0, .845, .293), (0, .868, .345), (0, .882, .392)], [(.0190, .0200), (.0180, .0165), (.0260, .0120)], fino=5, e=2.6)
    n = 17; alas = curva(P, CURVA[:n], [(.0085 if i < 9 else .0085 + .0045 * min(1, (i - 9) / 5), .0215 if i < 9 else .0215 - .0085 * min(1, (i - 9) / 5)) for i in range(n)], lat=(0, 1, 0), e=2.2)
    tapa = tubo(P, (0, .834, .2970), (0, .858, .2895), (.0200, .0205), (.0190, .0195), 2.)
    return smin(smin(st, alas, .022), tapa, .010)
def bajos(P): n = 16; return curva(P, CURVA[n:], [(.0154, .0154)] * (len(CURVA) - n))
def tapon(P): return elipsoide(P, CURVA[-1] + [0, 0, -.004], (.0142, .0142, .006))
def goma(P):       # goma de la maneta: el sitio de la mano
    a = curva(P, [(.2005, .884, .438), (.1995, .893, .478), (.1975, .904, .520), (.1965, .915, .546)], [(.0150, .0165), (.0158, .0200), (.0150, .0205), (.0125, .0190)], fino=4, e=2.3)
    cu = tubo(P, (.1965, .918, .543), (.1955, .943, .553), (.0118, .0135), (.0085, .0085), 2.2); return smin(a, cu, .018)
def maneta(P): return curva(P, spline([(.1975, .897, .548), (.1995, .865, .567), (.2030, .825, .566), (.2070, .790, .548), (.2110, .768, .527)], 4), [(.0052 + .0022 * min(1, i / 9), .0068 + .0018 * np.sin(i / 16 * np.pi)) for i in range(17)], e=2.6)
def tija(P): return np.minimum(tubo(P, ST + [0, .005, -.001], (0, .926, -.2855), (.0118, .0190), (.0118, .0190), 2.2, cola=.5, punta='recta'), smin(caja(P, (0, .934, -.289), (.019, .011, .022), .006), tubo(P, ST + [0, .004, -.001], ST + [0, .016, -.0045], (.0165, .0240), None, 2.2, cola=.5, punta='recta'), .002))
def railes(P): return curva(P, spline([(.0215, .957, -.395), (.0215, .944, -.345), (.0215, .941, -.285), (.0200, .945, -.225), (.0100, .960, -.170)], 4), [(.0036, .0036)] * 17)
def sillin(P):     # 250 × 143 mm, corto, con canal en el centro
    z = P[:, 2]; s = np.clip((z + .412) / .252, 0, 1); an = np.interp(s, [0, .06, .18, .34, .5, .66, .84, 1], [.030, .055, .0705, .066, .046, .030, .0215, .0165]); al = .9790 + .0065 * np.cos((s - .05) * 4.2) - .006 * s ** 3
    cai = .020 + .012 * np.clip((s - .3) / .5, 0, 1); x = P[:, 0]; y = P[:, 1] - (al - .020 * (x / .072) ** 2 * (1.1 - .5 * s)); ex = np.maximum(np.maximum(-.412 - z, z + .160), 0)
    arr = y + .010 * 0; f = smax(smax(np.abs(x) - an, arr, .016), -(y + cai), .008); f = np.where(ex > 0, np.maximum(f, 0) + ex, f); f = smax(f, np.maximum(-.408 - z, z + .164), .012)
    ca = np.hypot(x / 1., (y + .0005) * 1.6) - .0072 * np.clip((s - .04) * 9, 0, 1) * np.clip((.80 - s) * 6, 0, 1); return smax(f, -ca, .006)
def biela(P, lado):  # x hacia fuera
    s = lado; q = P * np.array([s, 1, 1]); a = tubo(q, (.0640, BB[1], BB[2]), (.0705, BB[1] - BIELA, BB[2]), (.0085, .0190), (.0065, .0125), 2.8); a = smin(a, elipsoide(q, (.0655, BB[1], BB[2]), (.0105, .0250, .0250)), .008)
    if s < 0:   # lado del plato: araña de 4 brazos
        for k in range(4): g = np.radians(45 + 90 * k + 20); a = smin(a, tubo(q, (.0560, BB[1], BB[2]), (.0510, BB[1] + .062 * np.cos(g), BB[2] + .062 * np.sin(g)), (.0050, .0140), (.0040, .0085), 2.6), .010)
    return a
def pedalSDF(P): return smin(caja(P, (0, 0, .004), (.046 * .72, .0085, .034), .006), tubo(P, (-.050, 0, 0), (.020, 0, 0), (.0068, .0068), lat=(0, 1, 0)), .006)
def cambio(P):     # cambio trasero electrónico (lado derecho)
    a = smin(caja(P, (-.0560, .300, -.503), (.0120, .0170, .0170), .007), caja(P, (-.0530, .268, -.492), (.0130, .0150, .0190), .008), .010); b = tubo(P, (-.0400, .262, -.482), (-.0400, .182, -.448), (.0026, .0135), (.0026, .0105), 2.4)
    return smin(smin(a, b, .006), tubo(P, (-.0620, .322, -.500), (-.0590, .300, -.503), (.0050, .0080)), .006)
def desviador(P): return smin(caja(P, (-.0400, .392, -.118), (.0120, .0150, .0130), .005), smin(tubo(P, (-.0480, .385, -.098), (-.0480, .366, -.160), (.0018, .0100), (.0018, .0120), 2.6), tubo(P, (-.0380, .383, -.098), (-.0380, .364, -.160), (.0018, .0100), None, 2.6), .001), .004)
def pinza(P, c, R): return smin(caja(P, c, (.0135, .0120, .0260), .006, R), caja(P, np.array(c) + [-.006, 0, 0], (.0080, .0150, .0170), .005, R), .004)
def portabidon(P, a, d, n):  # aros finos alrededor del bidón
    q = P - a; t = q @ d; r = q - t[:, None] * d; R = np.linalg.norm(r, axis=1); return np.minimum(np.maximum(np.abs(R - .0385) - .0014, np.abs(t - .060) - .0065), np.minimum(np.maximum(np.maximum(np.abs(R - .0385) - .0014, np.abs(t - .012) - .0060), r @ n - 9), np.maximum(np.maximum(np.abs(R - .0385) - .0016, np.abs(np.abs(r[:, 0]) - .014) - .0055), np.maximum(r @ n + .018, np.abs(t - .035) - .034))))
def rot(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def sdf(k, lod):
    q = 1 if lod == 0 else .16; ca = lambda n: max(60, int(n * q)); M = lambda f, mn, mx, h, n, z, b=CUADRO: (*modelo(f, mn, mx, h, ca(n)), z, b); L = []
    dos = lambda m: [m, (m[0] * [-1, 1, 1], m[1][:, ::-1], m[2] * [-1, 1, 1], m[3], m[4])]   # y su simétrica
    dAB = norm(np.array([0, .293 - .698, -.066 - .318])); up = norm(np.cross(dAB, [1, 0, 0])); up *= np.sign(up[1])
    if k == 0: L = [M(esp(cuadro), (-.082, .225, -.525), (.082, .865, .395), .0032, 5400, PINT)]
    if k == 1: L = [M(esp(horquilla), (-.074, .315, .300), (.074, .700, .525), .0026, 1700, PINT)]
    if k == 2: L = [M(esp(manillar), (-.216, .815, .262), (.216, .910, .480), .0026, 2300, CARB)]
    if k == 3: L = dos(M(bajos, (.170, .730, .325), (.236, .905, .515), .0024, 900, CINTA)) + dos(M(tapon, (.19, .735, .335), (.23, .78, .362), .0016, 60, NEGRO)) + dos(M(goma, (.170, .855, .415), (.225, .962, .575), .0022, 800, GOMA)) + dos(M(maneta, (.185, .750, .505), (.225, .912, .588), .0018, 420, CARB))
    if k == 4: L = [M(esp(tija), (-.034, .735, -.335), (.034, .955, -.215), .0024, 700, CARB), M(esp(railes), (-.03, .930, -.405), (.03, .970, -.160), .0018, 420, METAL), M(esp(sillin), (-.085, .925, -.425), (.085, 1.000, -.145), .0026, 1700, SILL)]
    if k == 5: L = [M(lambda P: biela(P, 1), (.040, .080, -.135), (.082, .305, -.045), .0022, 700, CARB, BIELAS)]; v, f, n, z, b = M(lambda P: biela(P, -1), (-.082, .080, -.170), (-.040, .345, -.010), .0022, 1300, CARB, BIELAS); g = lambda X: np.stack([X[:, 0], 2 * BB[1] - X[:, 1], 2 * BB[2] - X[:, 2]], 1); L.append((g(v), f, n * [1, -1, -1], z, b))   # el brazo derecho va al revés que el izquierdo
    if k == 6:
        for s, b in ((1, PEDI), (-1, PEDD)): v, f, n, z, _ = M(pedalSDF, (-.06, -.014, -.036), (.045, .014, .044), .0020, 420, NEGRO); v = v * [s, 1, 1] + [s * .118, 0, 0]; n = n * [s, 1, 1]; f = f if s > 0 else f[:, ::-1]; L.append((v, f, n, z, b))
    if k == 7: L = [M(cambio, (-.078, .160, -.530), (-.030, .335, -.420), .0021, 900, NEGRO), M(desviador, (-.056, .345, -.178), (-.024, .412, -.080), .0018, 420, NEGRO)] + [M(lambda P: pinza(P, (.0440, .4120, .4530), rot(np.radians(20))), (.022, .375, .41), (.064, .45, .50), .002, 260, NEGRO), M(lambda P: pinza(P, (.0440, .3720, -.4180), rot(np.radians(-12))), (.022, .335, -.46), (.064, .41, -.37), .002, 260, NEGRO)]
    if k == 8:
        base = np.array([0, .698, .318]) + dAB * .195 + up * .0725; dS = norm(ST - BB); us = norm(np.cross(dS, [1, 0, 0])); us *= np.sign(us[2])
        for a, d, n in ((base + dAB * .165, -dAB, up), (BB + dS * .130 + us * .0640, dS, us)):
            pf = [(0, .001), (0, .030), (.004, .0355), (.020, .0365), (.060, .0365), (.072, .0345), (.084, .0345), (.094, .0365), (.140, .0365), (.158, .0330), (.166, .0262), (.170, .0262), (.180, .0262), (.183, .0190), (.187, .0100), (.200, .0088), (.203, .001)]; V, F = giro(pf, 28 if lod == 0 else 10); X = np.array([1., 0, 0]); B = np.stack([d, X, np.cross(d, X)], 1); V = V @ B.T + a; v, f, nn = duras(V, F, 32); t = (v - a) @ d; L.append((v, f, nn, np.where(t > .1575, NEGRO, BIDON), CUADRO))
            if lod == 0: L.append(M(lambda P: portabidon(P, a, d, n), np.minimum(a - .045, a + d * .075 - .045), np.maximum(a + .045, a + d * .075 + .045), .0019, 520, CARB))
    if k == 9:     # ciclocomputador, su soporte y las luces
        L = [M(lambda P: caja(P, (0, .902, .452), (.0250, .0065, .0400), .005, rot(np.radians(9))), (-.03, .88, .40), (.03, .925, .505), .0022, 160, NEGRO), M(lambda P: tubo(P, (0, .884, .405), (0, .892, .445), (.012, .004)), (-.02, .872, .385), (.02, .905, .465), .002, 80, NEGRO), M(lambda P: caja(P, (0, .872, -.3030), (.0130, .0250, .0085), .006, rot(np.radians(-17))), (-.02, .835, -.325), (.02, .91, -.283), .0018, 160, PILOTO)]
        R = rot(np.radians(9)); q = np.array([[-.0205, .0068, -.033], [.0205, .0068, -.033], [.0205, .0068, .033], [-.0205, .0068, .033]]) @ R.T + [0, .902, .452]; L.append((q, np.array([[0, 2, 1], [0, 3, 2]]), np.tile(R @ [0, 1, 0], (4, 1)), PANT, CUADRO))
    return L
def lathes(lod):
    L = []; n = 72 if lod == 0 else 26
    def rueda(c, b, br, tras):
        R = .339; cub = [(.0135, .3110), (.0142, .3200), (.0125, .3290), (.0085, .3355), (.0040, .3385), (0, .3390), (-.0040, .3385), (-.0085, .3355), (-.0125, .3290), (-.0142, .3200), (-.0135, .3110)]
        lla = [(.0135, .3120), (.0147, .3060), (.0148, .2940), (.0128, .2780), (.0085, .2660), (.0030, .2615), (-.0030, .2615), (-.0085, .2660), (-.0128, .2780), (-.0148, .2940), (-.0147, .3060), (-.0135, .3120)]
        if lod: cub, lla = cub[::2] + ([] if len(cub) % 2 else [cub[-1]]), [lla[i] for i in (0, 2, 4, 5, 6, 7, 9, 11)]
        for pf, z in ((cub, GOMA), (lla, LLANTA)): V, F = giro(pf, n); F = F[:, ::-1]; N = normales(V, F); e = np.sign((N * (V - [0, 0, 0]))[:, 1:].sum(1).mean() if z == GOMA else 1); L.append((V + c, F, N, z, b))
        bu = [(.050, .001), (.050, .010), (.040, .0105), (.036, .024 if not tras else .020), (.030, .024), (.026, .015), (-.026, .015), (-.030, .023), (-.036, .023), (-.040, .0105), (-.050, .010), (-.050, .001)]; V, F = giro(bu, 24 if lod == 0 else 8); v, f, nn = duras(V, F[:, ::-1], 35); L.append((v + c, f, nn, NEGRO, b))
        # disco de freno: anillo y brazos (lado izquierdo)
        r0, r1 = (.0665, .0790) if not tras else (.0580, .0700); m = 60 if lod == 0 else 20; V, F = giro([(.0425, r1), (.0425, r0), (.0408, r0), (.0408, r1)], m, cerrado=True); v, f, nn = duras(V, F, 30); L.append((v + c, f, nn, DISCO, b))
        if lod == 0:
            for k in range(6):
                a = k * np.pi / 3; g = a + .38; p0, p1 = np.array([.0415, .021 * np.cos(a), .021 * np.sin(a)]), np.array([.0415, (r0 + .002) * np.cos(g), (r0 + .002) * np.sin(g)]); d = norm(p1 - p0); s = np.cross([1, 0, 0], d) * .0042; V = np.array([p0 - s * 1.4, p0 + s * 1.4, p1 + s, p1 - s]); X = np.array([.0009, 0, 0]); L.append((np.concatenate([V + X, V - X]) + c, np.array([[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6]]), np.repeat([[1., 0, 0], [-1., 0, 0]], 4, 0), DISCO, b))
        # radios planos: 24, cruzados
        nr = 24 if lod == 0 else 16
        for k in range(nr):
            la = 1 if k % 2 else -1; a = 2 * np.pi * k / nr; de = (.62 if (k // 2) % 2 else -.62) * (1 if (tras or la > 0) else .15); p0 = np.array([la * (.033 if not (tras and la < 0) else .020), .0215 * np.cos(a + de * 1.7), .0215 * np.sin(a + de * 1.7)]); p1 = np.array([la * .002, .2650 * np.cos(a), .2650 * np.sin(a)]); d = norm(p1 - p0); s = norm(np.cross([1, 0, 0], d)); e = np.cross(d, s); w, t = (.00125, .0007) if lod == 0 else (.0016, .0009)
            V = np.array([p + s * w * i + e * t * j for p in (p0, p1) for i, j in ((-1, 0), (0, 1), (1, 0), (0, -1))]); F = np.array([[i, (i + 1) % 4, 4 + (i + 1) % 4] for i in range(4)] + [[i, 4 + (i + 1) % 4, 4 + i] for i in range(4)]); N = np.tile([-s, e, s, -e], (2, 1)); cr = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); mal = (cr * N[F[:, 0]]).sum(1) + (cr * N[F[:, 1]]).sum(1) < 0; F[mal] = F[mal][:, ::-1]; L.append((V + c, F, N, RADIO, br))
    rueda(FA, RDEL, RADD, False); rueda(RA, RTRA, RADT, True)
    # casete: 12 coronas
    pf = []; rs = np.linspace(.0225, .0605, 12) ** 1.0
    for i, r in enumerate(rs if lod == 0 else rs[::3]): x = -.0455 + (.0036 if lod == 0 else .0108) * i; pf += [(x - .0009, r), (x + .0009, r), (x + .0009, r - .0075), (x + .0027, r - .0060)]
    V, F = giro(pf, 40 if lod == 0 else 12); v, f, nn = duras(V, F, 40); L.append((v + RA, f, nn, METAL, RTRA))
    # platos: 52 y 36 dientes
    for r, x, nd in ((.1040, -.0470, 52), (.0725, -.0400, 36)):
        nn_ = nd * 4 if lod == 0 else 30; a = np.linspace(0, 2 * np.pi, nn_, endpoint=False); ro = r + (np.array([0, .0022, .0030, .0010])[np.arange(nn_) % 4] if lod == 0 else 0); ri = r - (.016 if r > .1 else .012); V = np.concatenate([np.stack([np.full(nn_, x + d), q * np.cos(a), q * np.sin(a)], 1) for d in (-.0013, .0013) for q in (ro, np.full(nn_, ri))]); i = np.arange(nn_); j = (i + 1) % nn_; m = nn_
        F = np.concatenate([np.stack(t, 1) for t in ((i, j, m + j), (i, m + j, m + i), (2 * m + i, 3 * m + j, 2 * m + j), (2 * m + i, 3 * m + i, 3 * m + j), (i, 2 * m + j, j), (i, 2 * m + i, 2 * m + j), (m + i, m + j, 3 * m + j), (m + i, 3 * m + j, 3 * m + i))]); n0 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F[:2 * m] = F[:2 * m] if n0[:2 * m, 0].mean() < 0 else F[:2 * m][:, ::-1]; F[2 * m:4 * m] = F[2 * m:4 * m] if n0[2 * m:4 * m, 0].mean() > 0 else F[2 * m:4 * m][:, ::-1]; c = V[F].mean(1); n0 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); rad = (n0[:, 1:] * c[:, 1:]).sum(1); k = np.arange(len(F)); mal = ((k >= 4 * m) & (k < 6 * m) & (rad < 0)) | ((k >= 6 * m) & (rad > 0)); F[mal] = F[mal][:, ::-1]; v, f, nn = duras(V, F, 35); L.append((v + BB, f, nn, NEGRO, BIELAS))
    # roldanas y cadena
    G, T = np.array([.243, -.4705]), np.array([.186, -.4490]); rp = .0185
    for c in (G, T): V, F = giro([(-.0422, .001), (-.0422, rp), (-.0378, rp), (-.0378, .001)], 18 if lod == 0 else 8); v, f, nn = duras(V, F, 35); L.append((v + [0, *c], f, nn, NEGRO, CUADRO))
    rc = rs[5] if lod == 0 else .040; rch = .1050; cB, cR = BB[1:], RA[1:]; ar = lambda c, r, g0, g1, n: [(c[0] + r * np.sin(np.radians(g)), c[1] + r * np.cos(np.radians(g))) for g in np.linspace(g0, g1, n)]   # ángulo desde +z hacia arriba
    m1, m2 = (26, 14) if lod == 0 else (9, 5); C = np.array(ar(cB, rch, -98, 80, m1) [::1] + ar(cR, rc, 85, 235, m2) + ar(G, rp + .004, 30, -60, 5) + ar(T, rp + .004, 130, 262, 6)); C = np.vstack([C, C[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; q = np.linspace(0, s[-1], (230 if lod == 0 else 40) + 1); C = np.stack([np.interp(q, s, C[:, i]) for i in (0, 1)], 1); xc = -.0455 + np.interp(C[:, 1], [-.40, -.20], [.0036 * 5, 0]) * 0 + np.interp(C[:, 1], [-.46, -.15], [.0055, 0]); t = norm(np.gradient(C, axis=0)); nn2 = np.stack([-t[:, 1], t[:, 0]], 1)
    k = len(C); al = np.where(np.arange(k) % 2 == 0, .0042, .0034) if lod == 0 else np.full(k, .0040); w = np.where(np.arange(k) % 2 == 0, .0030, .0022) if lod == 0 else np.full(k, .003); V = np.concatenate([np.column_stack([xc + sx * w, C[:, 0] + nn2[:, 0] * sy * al, C[:, 1] + nn2[:, 1] * sy * al]) for sx, sy in ((-1, 1), (1, 1), (1, -1), (-1, -1))]); i = np.arange(k - 1); F = np.concatenate([np.concatenate([np.stack([a * k + i, a * k + i + 1, b * k + i + 1], 1), np.stack([a * k + i, b * k + i + 1, b * k + i], 1)]) for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]); v, f, nn = duras(V, F, 40); ce = np.column_stack([xc, C]); 
    from scipy.spatial import cKDTree; o = v - ce[cKDTree(ce).query(v)[1]]; mal = (nn * o).sum(1).mean() < 0; f, nn = (f[:, ::-1], -nn) if mal else (f, nn); L.append((v, f, nn, METAL, CUADRO))
    return L
def todo(lod):
    with ProcessPoolExecutor(8) as ex: L = sum(ex.map(sdf, range(10), [lod] * 10), [])
    return junta(L + lathes(lod))
COL = {PINT: (.75, .20, .07), CARB: (.045, .047, .052), GOMA: (.03, .03, .032), METAL: (.55, .56, .58), CINTA: (.05, .05, .055), SILL: (.05, .05, .055), PILOTO: (.8, .02, .02), PANT: (.1, .5, .5), NEGRO: (.04, .042, .046), DISCO: (.20, .20, .21), BIDON: (.85, .85, .83), LLANTA: (.05, .052, .058), RADIO: (.09, .09, .095)}
if __name__ == '__main__':
    from sacar import sacar
    for lod in (int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '01')):
        V, F, N, Z, H = todo(lod); np.savez_compressed(A + f'sal/bici{lod or ""}.npz', V=V, F=F, N=N, Z=Z, H=H); sacar(f'b{lod}', V, F, np.array([COL[z] for z in Z]), N); print('bici', lod, len(V), 'vértices', len(F), 'triángulos', {k: int((Z[F[:, 0]] == k).sum()) for k in np.unique(Z)})
