"""Cuerpo humano (MakeHuman, CC0) en postura de ciclista. python3 -I cuerpo.py  →  sal/cuerpo-{h,m}.npz
Sistema: metros, x a la izquierda del ciclista, y arriba, z hacia delante; el suelo es y = 0 y los ejes de las ruedas están en z = ±.495"""
import os, sys, json, numpy as np
from scipy import sparse
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
MH = __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 'mh/')
V3 = lambda *a: np.array(a, float)
def obj():
    V, F, G, g = [], [], [], ''
    for l in open(MH + 'makehuman_data_3dobjs_base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l[2:].strip()
        elif l.startswith('f ') and g == 'body': F.append([int(x.split('/')[0]) - 1 for x in l.split()[1:5]])
    return np.array(V), np.array([f if len(f) == 4 else f + [f[-1]] for f in F])
def forma(n):
    D = np.zeros((19158, 3))
    for l in open(MH + 't/' + n + '.target'):
        if l[:1] in '#\n ': continue
        a = l.split(); D[int(a[0])] += [float(x) for x in a[1:4]]
    return D
SEXO = {'h': dict(alto=1.79, mezcla={'caucasian-male-young': .62, 'african-male-young': .22, 'asian-male-young': .16, 'universal-male-young-averagemuscle-minweight': .25, 'universal-male-young-maxmuscle-minweight': .75}),
        'm': dict(alto=1.765, mezcla={'caucasian-female-young': 1.0, 'universal-female-young-averagemuscle-minweight': .45, 'universal-female-young-maxmuscle-minweight': .5})}
# huesos nuestros (los que se mueven en la web) y de cuáles del original salen
def nuestro(b):
    s = '.L' if b.endswith('.L') else '.R' if b.endswith('.R') else ''; n = b[:-2] if s else b
    if n in ('root', 'pelvis', 'spine05'): return 'cadera'
    if n in ('spine04', 'spine03'): return 'lumbar'
    if n in ('spine02', 'spine01', 'breast', 'clavicle', 'shoulder01'): return 'pecho' if n not in ('clavicle', 'shoulder01') else 'hombro' + s
    if n.startswith('neck'): return 'cuello'
    if n.startswith('upperarm'): return 'brazo' + s
    if n.startswith('lowerarm'): return 'ante' + s
    if n in ('wrist',) or n.startswith('metacarpal') or n.startswith('finger'): return 'mano' + s
    if n.startswith('upperleg'): return 'muslo' + s
    if n.startswith('lowerleg'): return 'pierna' + s
    if n == 'foot' or n.startswith('toe'): return 'pie' + s
    return 'cabeza'
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def marco(d, r): d = norm(d); r = norm(r - d * (r @ d)); return np.stack([d, r, np.cross(d, r)], 1)
def girar(eje, g): eje = norm(np.array(eje, float)); g = np.radians(g); K = np.array([[0, -eje[2], eje[1]], [eje[2], 0, -eje[0]], [-eje[1], eje[0], 0]]); return np.eye(3) + np.sin(g) * K + (1 - np.cos(g)) * K @ K
def vecinos(F, n):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]) if F.shape[1] == 4 else np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    e = e[e[:, 0] != e[:, 1]]; A = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); g = np.asarray(A.sum(1)).ravel(); return sparse.diags(1 / np.maximum(g, 1)) @ A
def normales(V, F):
    T = np.concatenate([F[:, :3], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F; n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return norm(N)
def dos_huesos(a, b, l1, l2, polo):
    d = b - a; L = min(np.linalg.norm(d), (l1 + l2) * .9995); u = norm(d); p = norm(polo - u * (polo @ u)); c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); return a + u * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
def reja():
    "Distancia a la goma, la maneta, el manillar y la cinta, en una rejilla (lado izquierdo, x > 0)"
    import bici as BI
    mn, mx, h = V3(.120, .775, .350), V3(.300, 1.010, .640), .0025; n = np.ceil((mx - mn) / h).astype(int) + 1; G = np.stack(np.meshgrid(*[mn[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    from scipy.ndimage import map_coordinates; import os; c = os.path.dirname(os.path.abspath(__file__)) + '/sal/reja.npy'
    if os.path.exists(c): D = np.load(c)
    else: D = np.minimum.reduce([BI.goma(G), BI.maneta(G), BI.bajos(G), BI.manillar(G)]).reshape(n); np.save(c, D)
    return lambda P: map_coordinates(D, ((P - mn) / h).T, order=1, mode='nearest')
class Mano:
    "La mano izquierda se posa en la goma de la maneta y los dedos se cierran hasta tocar"
    def __init__(s, V, M, nom, cab, e):
        s.e = e; s.hb = [b for b in nom if b.endswith(e) and (b.startswith('wrist') or b.startswith('metacarpal') or b.startswith('finger'))]; s.cab = cab; j = [nom.index(b) for b in s.hb]; W = M[:, j].toarray(); s.i = np.where(W.sum(1) > .55)[0]; W = W[s.i]; s.W = W / W.sum(1, keepdims=True); s.V = V[s.i]; s.pal = s.W[:, [q for q, b in enumerate(s.hb) if b.startswith('wrist') or b.startswith('metacarpal')]].sum(1) > .75
        s.ded = {n: s.W[:, [q for q, b in enumerate(s.hb) if b.startswith(f'finger{n}')]].sum(1) > .5 for n in range(1, 6)}
        m0 = cab('wrist' + e); s.dm0 = norm(cab('finger3-1' + e) - m0); s.pul0 = norm(cab('finger2-1' + e) - cab('finger5-1' + e))
    def huesos(s, p, k, dedos, pulgar):
        m1 = p[:3] * V3(k, 1, 1); dm1 = norm(V3(-k * np.sin(p[3]), np.sin(p[4]), 1)); RM = marco(dm1, V3(-k * np.sin(p[5]), np.cos(p[5]), 0)) @ marco(s.dm0, s.pul0).T; e = s.e; cab = s.cab; R, T = {'wrist' + e: RM}, {'wrist' + e: m1}; fin = lambda b, q: T[b] + R[b] @ (q - cab(b))
        def pon(b, rot, pa): T[b] = fin(pa, cab(b)); R[b] = rot
        for n in range(1, 5): pon(f'metacarpal{n}{e}', RM, 'wrist' + e)
        eje = norm(RM @ (s.pul0 - s.dm0 * (s.pul0 @ s.dm0))); pal = -norm(np.cross(RM @ s.dm0, eje)) * k   # pal: de la palma al dorso
        for n in range(2, 6):
            ac = 0; pa = f'metacarpal{n - 1}{e}'; ab = girar(pal, k * dedos[n][3])
            for f in (1, 2, 3): b = f'finger{n}-{f}{e}'; ac += dedos[n][f - 1]; pon(b, ab @ girar(eje, -k * ac) @ RM, pa); pa = b
        a, o, f2, f3 = pulgar; dm = RM @ s.dm0; Q = girar(dm, k * o) @ girar(pal, -k * a); pa = 'wrist' + e; pb = norm(np.cross(Q @ RM @ norm(cab('finger1-3' + e) - cab('finger1-1' + e)), Q @ eje)); 
        for f, g in ((1, 0), (2, f2), (3, f2 + f3)): b = f'finger1-{f}{e}'; pon(b, girar(pb, k * g) @ Q @ RM, pa); pa = b
        return R, T
    def piel(s, p, dedos, pulgar, cual=None):
        R, T = s.huesos(p, 1, dedos, pulgar); c = slice(None) if cual is None else cual; V, W = s.V[c], s.W[c]; X = np.zeros_like(V)
        for q, b in enumerate(s.hb): X += W[:, q, None] * (T[b] + (V - s.cab(b)) @ R[b].T)
        return X
    def ajusta(s, D, p0):
        from scipy.optimize import minimize
        Z = {n: (0, 0, 0, 0) for n in range(2, 6)}; pu = (0, 0, 0, 0); p0 = np.array(p0); esc = np.array([.012, .012, .015, .20, .20, .22])
        def coste(u): p = p0 + u * esc; d = D(s.piel(p, Z, pu, s.pal)); return (np.minimum(d - .0005, 0) ** 2).sum() * 4e4 + np.sort(d)[:60].clip(0).mean() * 120 + (u ** 2).sum() * .05
        r = minimize(coste, np.zeros(6), method='Powell', options=dict(maxiter=6, xtol=1e-2, ftol=1e-3)); p = p0 + r.x * esc; ded = {}
        ded = {2: (26, 30, 16, 3), 3: (36, 36, 20, 1), 4: (52, 48, 28, -2), 5: (58, 52, 32, -5)}   # índice y corazón sobre la maneta, los otros dos rodean la goma
        c = s.ded[1]; yema = None
        def cp(u): X = s.piel(p, Z, u * 30, c); d = D(X); return (np.minimum(d, 0) ** 2).sum() * 6e4 + np.sort(d)[:40].clip(0).mean() * 260 + .10 * ((u - np.array([-.3, 1.0, .5, .5])) ** 2).sum()
        rp = min((minimize(cp, np.array(u0), method='Nelder-Mead', options=dict(maxiter=170, xatol=1e-2, fatol=1e-4)) for u0 in ([-.3, 1.0, .5, .5], [.3, 1.8, .8, .5], [-.3, 1.0, -.6, -.5])), key=lambda r: r.fun); return p, ded, tuple(rp.x * 30), r.fun, rp.fun
# ---------- la bici: medidas de una talla 56 ----------
BB = V3(0, .270, -.091); BIELA = .1725; SILLIN = V3(0, .985, -.300); MANOS = (.2130, .9500, .4180, .10, -.04, .86)   # muñeca (sitio) y giro de la mano; de ahí se ajusta sola a la maneta
def pedal(ang, lado): return BB + V3(lado * .118, -BIELA * np.cos(ang), BIELA * np.sin(ang))   # ang 0 = abajo, 90° = delante
def pose(sx='h', ang=np.radians(82), verboso=True):
    V, F = obj(); 
    for n, w in SEXO[sx]['mezcla'].items(): V = V + forma(n) * w
    J = json.load(open(MH + 'makehuman_data_rigs_default.mhskel')); W0 = json.load(open(MH + 'makehuman_data_rigs_default_weights.mhw'))['weights']
    usa = np.unique(F); esc = SEXO[sx]['alto'] / np.ptp(V[usa, 1]); V = V * esc; V[:, 1] -= V[usa, 1].min()
    jt = {k: V[v].mean(0) for k, v in J['joints'].items()}; B = J['bones']; cab = lambda b: jt[B[b]['head']]; col = lambda b: jt[B[b]['tail']]
    hijos = {}; [hijos.setdefault(v['parent'], []).append(k) for k, v in B.items()]
    R, T = {}, {}   # rotación global y nuevo sitio de la cabeza de cada hueso
    def pon(b, rot, sitio): R[b], T[b] = rot, sitio
    fin = lambda b, p: T[b] + R[b] @ (p - cab(b))   # adónde va un punto unido a ese hueso
    lat = V3(1, 0, 0); med = {}
    n = len(V); nom = list(W0); tr = [(i, j, w) for j, b in enumerate(nom) for i, w in W0[b]]; tr = np.array(tr); M = sparse.coo_matrix((tr[:, 2], (tr[:, 0].astype(int), tr[:, 1].astype(int))), (n, len(nom))).tocsr(); M = sparse.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1e-6)) @ M
    mano = Mano(V, M, nom, cab, '.L' if cab('upperleg01.L')[0] > 0 else '.R'); pm, dedos, pulgar, e1, e2 = mano.ajusta(reja(), MANOS); med['mano'] = pm; med['pulgar'] = np.array(pulgar); med['dedos'] = np.array([dedos[q] for q in range(2, 6)]); med['ajuste'] = np.array([e1, e2])
    # pelvis: basculada hacia delante, con los isquiones en el sillín
    hL, hR = cab('upperleg01.L'), cab('upperleg01.R'); hc0 = (hL + hR) / 2; bas = 33 if sx == 'h' else 38
    lado = np.sign(hL[0]); RP = girar((1, 0, 0), bas); hc = V3(0, SILLIN[1] + .082 - (.026 if sx == 'm' else 0), SILLIN[2] + .052)
    pon('root', RP, hc + RP @ (cab('root') - hc0))
    for s in 'LR': pon('pelvis.' + s, RP, fin('root', cab('pelvis.' + s)))
    # columna: se redondea en la zona lumbar y acaba casi recta en el pecho
    g = bas
    for b, d in (('spine05', 6), ('spine04', 7), ('spine03', 6), ('spine02', 2), ('spine01', -1)) if sx == 'h' else (('spine05', 7), ('spine04', 8), ('spine03', 7), ('spine02', 3), ('spine01', 0)): p = B[b]['parent']; g += d; pon(b, girar((1, 0, 0), g), fin(p, cab(b)))
    for b, d in (('neck01', -14), ('neck02', -13), ('neck03', -11), ('head', -8)) if sx == 'h' else (('neck01', -16), ('neck02', -16), ('neck03', -13), ('head', -11)): p = B[b]['parent']; g += d; pon(b, girar((1, 0, 0), g), fin(p, cab(b)))
    med['cabeza'] = g
    for s in 'LR':
        k = lado if s == 'L' else -lado; e = '.' + s
        # hombro adelantado y algo hacia dentro
        RC = R['spine01']; giro = girar(RC @ V3(0, 1, 0), -k * 13) @ girar(RC @ V3(0, 0, 1), -k * 5)
        pon('clavicle' + e, giro @ RC, fin('spine01', cab('clavicle' + e))); pon('shoulder01' + e, giro @ RC, fin('clavicle' + e, cab('shoulder01' + e)))
        RHm, THm = mano.huesos(pm, k, dedos, pulgar) if mano.e == e else Mano(V, M, nom, cab, e).huesos(pm, k, dedos, pulgar)
        h0, c0, m0 = cab('upperarm01' + e), cab('lowerarm01' + e), cab('wrist' + e); h1 = fin('shoulder01' + e, h0); m1 = THm['wrist' + e]; l1, l2 = np.linalg.norm(c0 - h0), np.linalg.norm(m0 - c0)
        c1 = dos_huesos(h1, m1, l1, l2, V3(k * .50, -1, -.25)); med['codo' + e] = np.degrees(np.arccos(np.clip(norm(c1 - h1) @ norm(m1 - c1), -1, 1)))
        # el eje del codo en reposo: brazo × adelante
        n0 = np.cross(norm(m0 - h0), V3(0, 0, 1)); n1 = norm(np.cross(norm(c1 - h1), norm(m1 - c1))); n0 = norm(n0)
        if (np.cross(norm(c0 - h0), V3(0, 0, 1)) @ n0) < 0: n0 = -n0
        RA = marco(c1 - h1, n1) @ marco(c0 - h0, n0).T; pon('upperarm01' + e, RA, h1); pon('upperarm02' + e, RA, fin('upperarm01' + e, cab('upperarm02' + e)))
        RM = RHm['wrist' + e]; pul0 = norm(cab('finger2-1' + e) - cab('finger5-1' + e)); RB0 = marco(m1 - c1, n1) @ marco(m0 - c0, n0).T   # antebrazo sin giro
        # reparte la pronación entre codo y muñeca
        a = norm(m1 - c1); q0 = RB0 @ pul0; q1 = RM @ pul0; q0 = norm(q0 - a * (q0 @ a)); q1 = norm(q1 - a * (q1 @ a)); tw = np.degrees(np.arctan2(np.cross(q0, q1) @ a, q0 @ q1)); med['giro' + e] = tw
        pon('lowerarm01' + e, girar(a, tw * .3) @ RB0, c1); pon('lowerarm02' + e, girar(a, tw * .72) @ RB0, fin('lowerarm01' + e, cab('lowerarm02' + e)))
        for b in RHm: pon(b, RHm[b], THm[b])
        # pierna: rodilla y tobillo para que la cala quede sobre el pedal
        q0, r0, t0 = cab('upperleg01' + e), cab('lowerleg01' + e), cab('foot' + e); q1 = fin('root', q0); pun = 14   # punta del pie algo hacia abajo
        bola0 = cab('toe2-1' + e) * V3(1, 0, 1) + V3(0, .002, 0); RF = girar((1, 0, 0), pun); ped = pedal(ang, k); t1 = ped + V3(0, .021, 0) + RF @ (t0 - bola0) * V3(.35, 1, 1)
        l1, l2 = np.linalg.norm(r0 - q0), np.linalg.norm(t0 - r0); r1 = dos_huesos(q1, t1, l1, l2, V3(k * .06, .3, 1)); med['rodilla' + e] = np.degrees(np.arccos(np.clip(norm(r1 - q1) @ norm(t1 - r1), -1, 1)))
        RM1 = marco(r1 - q1, lat) @ marco(r0 - q0, lat).T; RT = marco(t1 - r1, lat) @ marco(t0 - r0, lat).T
        pon('upperleg01' + e, RM1, q1); pon('upperleg02' + e, RM1, fin('upperleg01' + e, cab('upperleg02' + e))); pon('lowerleg01' + e, RT, r1); pon('lowerleg02' + e, RT, fin('lowerleg01' + e, cab('lowerleg02' + e))); pon('foot' + e, RF, t1)
        med['pierna' + e] = np.array([l1, l2]); med['cadera' + e], med['tob' + e], med['ped' + e] = q1, t1, ped
    # el resto sigue a su padre
    def baja(b):
        if b not in R: p = B[b]['parent']; pon(b, R[p], fin(p, cab(b)))
        for h in hijos.get(b, []): baja(h)
    baja('root')
    # piel: mezcla de huesos + «delta mush» para que ingles, rodillas y hombros no se hundan
    X = np.zeros((n, 3))
    for j, b in enumerate(nom): w = M[:, j].toarray().ravel(); i = w > 0; X[i] += w[i, None] * (T[b] + (V[i] - cab(b)) @ R[b].T)
    A = vecinos(F, n)
    def alisa(P, k):
        for _ in range(k): P = P * .4 + .6 * (A @ P)
        return P
    def base(P):
        N = normales(P, F); r = np.zeros((n, 3)); e = F[:, 1]; r[F[:, 0]] = P[F[:, 1]] - P[F[:, 0]]; r[F[:, 2]] = P[F[:, 3]] - P[F[:, 2]]; r[F[:, 1]] = P[F[:, 2]] - P[F[:, 1]]; t = norm(r - N * (r * N).sum(1, keepdims=True)); return np.stack([t, np.cross(N, t), N], 2)
    k = 16; S0 = alisa(V, k); D = np.einsum('nji,nj->ni', base(S0), V - S0); S1 = alisa(X, k); Y = S1 + np.einsum('nij,nj->ni', base(S1), D)
    # manos, pies y cabeza: rígidos, no hace falta (y así no se encogen los dedos)
    rig = np.zeros(n); 
    for j, b in enumerate(nom):
        if nuestro(b)[:4] in ('mano', 'pie.', 'cabe') or nuestro(b) in ('pie.L', 'pie.R', 'cabeza'): rig += M[:, j].toarray().ravel()
    rig = alisa(np.clip(rig, 0, 1)[:, None], 3); X = X * rig + Y * (1 - rig)
    # nuestros huesos
    NH = ['cadera', 'lumbar', 'pecho', 'cuello', 'cabeza'] + [x + s for s in ('.L', '.R') for x in ('hombro', 'brazo', 'ante', 'mano', 'muslo', 'pierna', 'pie')]
    P = np.zeros((n, len(NH))); [np.add.at(P, (slice(None), NH.index(nuestro(b))), M[:, j].toarray().ravel()) for j, b in enumerate(nom)]
    ded = sum(M[:, j].toarray().ravel() for j, b in enumerate(nom) if b.startswith('finger') and b[8] in ('23' if b[6] != '1' else '3'))
    puntos = {b: T[b] for b in T}; puntos0 = {b: cab(b) for b in B}
    if verboso: print(sx, {k: (np.round(v, 3).tolist() if hasattr(v, 'tolist') else round(float(v), 1)) for k, v in med.items()}, 'hombro', np.round(T['upperarm01.L'], 3), 'cabeza', np.round(T['head'], 3), 'alto total', round(X[usa, 1].max(), 3))
    return dict(ded=ded, V0=V, V=X, F=F, P=P, NH=NH, T=puntos, T0=puntos0, R=R)
if __name__ == '__main__':
    for s in sys.argv[1]:
        d = pose(s); np.savez_compressed(f'{os.path.dirname(os.path.abspath(__file__))}/sal/cuerpo-{s}.npz', ded=d['ded'], V0=d['V0'], V=d['V'], F=d['F'], P=d['P'], NH=d['NH'], Tn=list(d['T']), Tv=np.array(list(d['T'].values())), T0=np.array([d['T0'][k] for k in d['T']]), Rv=np.array([d['R'][k] for k in d['T']]))
