"""Viste al ciclista: maillot, culote, calcetines, guantes, zapatillas, casco, gafas y pelo. python3 jinete.py h|m  →  sal/jinete-{h,m}.npz (en fino)"""
import sys, numpy as np; from malla import *; from scipy import sparse; from scipy.sparse.linalg import spsolve; from scipy.sparse.csgraph import connected_components
import bici as BI
PIEL, MAILLOT, CULOTE, CALCETIN, GUANTE, ZAPA, SUELA, CASCO, FOAM, LENTE, MONTURA, PELO, CORREA = range(20, 33)
class Mal:   # malla con datos por vértice
    def __init__(s, V, F, **at): s.V, s.F, s.at = np.asarray(V, float), np.asarray(F), {k: np.asarray(v, float) for k, v in at.items()}
    def copia(s): return Mal(s.V.copy(), s.F.copy(), **{k: v.copy() for k, v in s.at.items()})
    def N(s): return normales(s.V, s.F)
def solo(m, ok):     # ok: por cara
    F = m.F[ok]; u, i = np.unique(F, return_inverse=True); return Mal(m.V[u], i.reshape(-1, 3), **{k: v[u] for k, v in m.at.items()})
def corta(m, f):
    "Corta los triángulos por f = 0: devuelve la malla con vértices nuevos justo en el borde y f en cada vértice"
    f = np.where(np.abs(f) < 1e-7, 1e-7, f); F = m.F; s = f[F] > 0; k = s.sum(1); ent = F[(k == 0) | (k == 3)]; mix = F[(k == 1) | (k == 2)]; sm = f[mix] > 0; solos = np.where(sm.sum(1) == 1, sm.argmax(1), (~sm).argmax(1)); r = np.stack([np.roll(np.arange(3), -i) for i in range(3)]); T = np.take_along_axis(mix, r[solos], 1)
    e = np.concatenate([T[:, [0, 1]], T[:, [0, 2]]]); es = np.sort(e, 1); u, i = np.unique(es, axis=0, return_inverse=True); i = i.ravel(); t = (f[u[:, 0]] / (f[u[:, 0]] - f[u[:, 1]]))[:, None]; mz = lambda X: np.concatenate([X, X[u[:, 0]] * (1 - (t if X.ndim > 1 else t[:, 0])) + X[u[:, 1]] * (t if X.ndim > 1 else t[:, 0])])
    n = len(m.V); a, b = n + i[:len(T)], n + i[len(T):]; F2 = np.concatenate([ent, np.stack([T[:, 0], a, b], 1), np.stack([a, T[:, 1], T[:, 2]], 1), np.stack([a, T[:, 2], b], 1)]); return Mal(mz(m.V), F2, **{k: mz(v) for k, v in m.at.items()}), np.concatenate([f, np.zeros(len(u))])
def parte(m, f):
    m2, g = corta(m, f); d = g[m2.F].sum(1) > 0; return solo(m2, d), solo(m2, ~d)
def ady(F, n):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); return ((A + A.T) > 0).astype(float)
def borde(F, n):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); S = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); D = (S - S.T).tocoo(); k = D.data > .5; return np.stack([D.row[k], D.col[k]], 1)   # aristas de borde, en el sentido de la cara
def subdivide(m, suave=True):
    F, n = m.F, len(m.V); e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, i = np.unique(e, axis=0, return_inverse=True); i = i.ravel() + n; k = len(F); a, b, c = i[:k], i[k:2 * k], i[2 * k:]
    F2 = np.concatenate([np.stack([F[:, 0], a, c], 1), np.stack([a, F[:, 1], b], 1), np.stack([c, b, F[:, 2]], 1), np.stack([a, b, c], 1)]); md = lambda X: np.concatenate([X, (X[u[:, 0]] + X[u[:, 1]]) / 2]); return Mal(md(m.V), F2, **{q: md(v) for q, v in m.at.items()})
def alisa(X, F, it, l=.5, fijo=None, solob=True):
    "Suaviza; el borde solo se suaviza a lo largo de sí mismo"
    n = len(X); A = ady(F, n); b = borde(F, n); eb = np.zeros(n, bool); eb[b.ravel()] = True; B = sparse.coo_matrix((np.ones(len(b)), (b[:, 0], b[:, 1])), (n, n)).tocsr(); B = B + B.T; M = sparse.diags((~eb).astype(float)) @ A + sparse.diags(eb.astype(float)) @ B; M = sparse.diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    if np.isscalar(l): l = np.full(n, float(l))
    if fijo is not None: l = l * (1 - fijo)
    l = l[:, None] if X.ndim > 1 else l
    for _ in range(it): X = X + l * (M @ X - X)
    return X
class Piel:
    def __init__(s, m, k=3): m2 = subdivide(m); s.V, s.N = m2.V, normales(m2.V, m2.F); s.t = cKDTree(s.V)
    def fuera(s, X, t, veces=1):
        "Empuja hacia fuera lo que quede a menos de t de la piel"
        for _ in range(veces): d, i = s.t.query(X, k=4); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); h = ((X[:, None] - s.V[i]) * s.N[i]).sum(2); n = norm((s.N[i] * w[:, :, None]).sum(1)); g = (h * w).sum(1); X = X + n * np.maximum(t - g, 0)[:, None]
        return X
def arrugas(m, amp, lam, semilla=1):
    "Pliegues donde la tela se comprime al pasar de estar de pie (V0) a ir en bici: perpendiculares a la compresión"
    V, V0, F = m.V, m.at['V0'], m.F; n = len(V); N = normales(V, F); T = norm(V[F[:, 1]] - V[F[:, 0]]); nf = norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); B = np.cross(nf, T); e = lambda X, a, b: X[F[:, b]] - X[F[:, a]]
    P = np.stack([np.stack([(e(V, 0, 1) * T).sum(1), (e(V, 0, 1) * B).sum(1)], 1), np.stack([(e(V, 0, 2) * T).sum(1), (e(V, 0, 2) * B).sum(1)], 1)], 2); t0 = norm(e(V0, 0, 1)); n0 = norm(np.cross(e(V0, 0, 1), e(V0, 0, 2))); b0 = np.cross(n0, t0); P0 = np.stack([np.stack([(e(V0, 0, 1) * t0).sum(1), (e(V0, 0, 1) * b0).sum(1)], 1), np.stack([(e(V0, 0, 2) * t0).sum(1), (e(V0, 0, 2) * b0).sum(1)], 1)], 2)
    det = np.linalg.det(P); P = np.where(np.abs(det)[:, None, None] < 1e-14, np.eye(2)[None] * 1e-3, P); G = P0 @ np.linalg.inv(P); C = np.einsum('nki,nkj->nij', G, G); w, U = np.linalg.eigh(C); st = 1 / np.sqrt(np.maximum(w[:, 1], 1e-6)); d = U[:, 0, 1, None] * T + U[:, 1, 1, None] * B   # st < 1: comprimido a lo largo de d
    ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); W = sparse.coo_matrix((np.tile(ar, 3), (F.T.ravel(), np.tile(np.arange(len(F)), 3))), (n, len(F))).tocsr(); W = sparse.diags(1 / np.maximum(np.asarray(W.sum(1)).ravel(), 1e-12)) @ W
    com = alisa(W @ np.clip(1 - st, 0, .5), F, 25); O = np.einsum('ni,nj->nij', d, d) * np.clip(1 - st, .02, 1)[:, None, None]; Ov = (W @ O.reshape(-1, 9)); Ov = alisa(Ov, F, 40).reshape(-1, 3, 3); w, U = np.linalg.eigh(Ov); dv = U[:, :, 2]; dv = norm(dv - N * (dv * N).sum(1, keepdims=True)); dv = dv * np.where(dv @ np.array([.12, .75, .65]) < 0, -1, 1)[:, None]
    # fase: su gradiente sigue la dirección de compresión (Poisson)
    df = norm(dv[F].mean(1)); A2 = ar; gi = [np.cross(nf, V[F[:, (k + 2) % 3]] - V[F[:, (k + 1) % 3]]) / np.maximum(A2, 1e-12)[:, None] for k in range(3)]; I, J, S = [], [], []; b = np.zeros(n)
    for a in range(3):
        np.add.at(b, F[:, a], A2 / 2 * (gi[a] * df).sum(1))
        for c in range(3): I.append(F[:, a]); J.append(F[:, c]); S.append(A2 / 2 * (gi[a] * gi[c]).sum(1))
    L = sparse.coo_matrix((np.concatenate(S), (np.concatenate(I), np.concatenate(J))), (n, n)).tocsr() + sparse.eye(n) * 1e-9; ph = spsolve(L.tocsc(), b); rng = np.random.RandomState(semilla); r1 = alisa(rng.randn(n), F, 60); r1 /= r1.std(); r2 = alisa(rng.randn(n), F, 30); r2 /= r2.std()
    on = np.sin(2 * np.pi * ph / lam + r1 * 1.1); on = np.sign(on) * np.abs(on) ** .8; return on, com, r2
def curvado(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def prenda(m, piel, t, it, pas, sub=1, lam=.5):
    "Tela tensa: se alisa muchas veces sin entrar nunca en la piel, así salva los huecos como la licra"
    for _ in range(sub): m = subdivide(m)
    X = m.V + m.N() * t; n = len(X)
    for _ in range(pas): X = alisa(X, m.F, it, lam); X = piel.fuera(X, t)
    m.V = alisa(X, m.F, 2, .4); return m
def labio(m, dentro=.0045, fondo=.0016):
    "Remate del borde: una tira que vuelve hacia la piel, para que se note el grosor"
    b = borde(m.F, len(m.V)); u, i = np.unique(b, return_inverse=True); i = i.reshape(-1, 2); N = m.N(); n = len(m.V); A = ady(m.F, n); med = (sparse.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A) @ m.V; fu = norm(m.V[u] - med[u]); fu = norm(fu - N[u] * (fu * N[u]).sum(1, keepdims=True)); P1 = m.V[u] + fu * fondo * .6 - N[u] * dentro * .35; P2 = m.V[u] - N[u] * dentro; k = len(u); a, c = b[:, 1], b[:, 0]; a1, c1 = n + i[:, 1], n + i[:, 0]
    F = np.concatenate([m.F, np.stack([a, c, c1], 1), np.stack([a, c1, a1], 1), np.stack([a1, c1, c1 + k], 1), np.stack([a1, c1 + k, a1 + k], 1)]); r = Mal(np.concatenate([m.V, P1, P2]), F, **{q: np.concatenate([v, v[u], v[u]]) for q, v in m.at.items()}); r.at['lab'] = np.concatenate([np.zeros(n), np.ones(2 * k)]); return r
def viste(sx):
    d = np.load(f'sal/cuerpo-{sx}.npz', allow_pickle=False); F = d['F']; F = np.concatenate([F[:, :3], F[:, [0, 2, 3]]]); F = F[(F[:, 0] != F[:, 2]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 1])]; NH = list(d['NH']); J0 = dict(zip(d['Tn'], d['T0'])); J = dict(zip(d['Tn'], d['Tv'])); R = dict(zip(d['Tn'], d['Rv']))
    P = d['P']; m = solo(Mal(d['V'], F, V0=d['V0'], P=P, ded=d['ded']), np.ones(len(F), bool)); h = {n: i for i, n in enumerate(NH)}; V0, P = m.at['V0'], m.at['P']; k = np.sign(J0['upperleg01.L'][0]); piel = Piel(m); L = []
    def eje(V0, a, b): a, b = J0[a], J0[b]; q = b - a; return ((V0 - a) @ q) / (q @ q)
    lado = lambda V0, s: (V0[:, 0] * k > 0) if s == '.L' else (V0[:, 0] * k <= 0)
    # ---------- por dónde se corta cada prenda (en la postura de pie) ----------
    hy = J0['upperleg01.L'][1]; cu = J0['neck01'];
    def f_brazo(V0, P, s, c): t = eje(V0, 'upperarm01' + s, 'lowerarm01' + s); return np.where(lado(V0, s) & (P[:, [h['brazo' + s], h['ante' + s], h['mano' + s]]].sum(1) > .5), c - t, 1.)
    def f_maillot(V0, P):
        baj = hy + .040 - .055 * curvado(-V0[:, 2], -.06, .10); f = (V0[:, 1] - baj) / .1; f = np.minimum(f, np.minimum(f_brazo(V0, P, '.L', .80), f_brazo(V0, P, '.R', .80)) * 3); inc = cu[1] + .034 + (V0[:, 2] - cu[2]) * -.55; g = np.where(np.abs(V0[:, 0]) < .115, (inc - V0[:, 1]) / .1, 1.); return np.minimum(f, g)
    def f_culote(V0, P):
        t = np.where(V0[:, 0] * k > 0, eje(V0, 'upperleg01.L', 'lowerleg01.L'), eje(V0, 'upperleg01.R', 'lowerleg01.R')); return np.where(P[:, [h[q] for q in ('cadera', 'lumbar', 'pecho', 'muslo.L', 'muslo.R', 'pierna.L', 'pierna.R')]].sum(1) > .5, np.minimum((.705 - t) * 4, (hy + .13 - V0[:, 1]) / .1), -1.)
    def f_calce(V0, P): t = np.where(V0[:, 0] * k > 0, eje(V0, 'lowerleg01.L', 'foot.L'), eje(V0, 'lowerleg01.R', 'foot.R')); return np.where(P[:, [h['pierna.L'], h['pierna.R'], h['pie.L'], h['pie.R']]].sum(1) > .3, t - .60, -1.)
    mano = lambda P: P[:, h['mano.L']] + P[:, h['mano.R']]
    def f_guante(V0, P, ded): t = np.where(V0[:, 0] * k > 0, eje(V0, 'lowerarm01.L', 'wrist.L'), eje(V0, 'lowerarm01.R', 'wrist.R')); return np.where(np.abs(V0[:, 0]) > .3, np.minimum((t - .985) * 4, .5 - ded), -1.)
    # ---------- culote ----------
    cul, _ = parte(m, f_culote(V0, P)); cul = prenda(cul, piel, .0028, 12, 7, 1); on, com, r2 = arrugas(cul, 1, .036, 8); cul.V = cul.V + cul.N() * (on * np.clip(com * 5, 0, 1) * (.3 + .7 * curvado(r2, -1, 1.2)) * .0016)[:, None]; cul, _ = parte(cul, (hy + .075 - .055 * curvado(-cul.at['V0'][:, 2], -.06, .10) - cul.at['V0'][:, 1]) / .1); L.append((labio(cul, .0034), CULOTE)); pcul = Piel(cul)
    # ---------- maillot ----------
    mai, _ = parte(m, f_maillot(V0, P)); mai = prenda(mai, piel, .0045, 14, 7, 2)
    on, com, r2 = arrugas(mai, 1, .046, 3); V0m = mai.at['V0']; esp = curvado(-V0m[:, 2], .0, .09); alto = (V0m[:, 1] - hy) / (cu[1] - hy); A = np.clip(com * 7, 0, 1) * (.45 + .55 * curvado(r2, -1, 1.2)) * (1 - .75 * esp * curvado(alto, .15, .4)); A = A * curvado(f_maillot(V0m, mai.at['P']), .1, .6); mai.V = mai.V + mai.N() * (on * A * .0011)[:, None]
    # tensión suave en diagonal desde las axilas y bolsillos de la espalda con algo dentro
    x, y, z = V0m[:, 0], alto, V0m[:, 2]; atras = curvado(-mai.N()[:, 1] * -1, -.2, .5) * (z < -.0) * 1.; bol = curvado(y, .045, .075) * (1 - curvado(y, .30, .345)) * curvado(.118 - np.abs(x), 0, .02) * (z < .005); u3 = np.abs(((x + .118) / .0787) % 1 - .5) * 2; bol3 = bol * (1 - u3 ** 6) * (.55 + .45 * np.sin(np.clip((y - .045) / .30, 0, 1) * np.pi)); mai.V = piel.fuera(mai.V + mai.N() * (bol3 * .0062)[:, None], .003); mai.at['bol'] = bol; cer = pcul.t.query(mai.V)[0] < .010; mai.V[cer] = pcul.fuera(mai.V[cer], .0018, 2); mai.V = alisa(mai.V, mai.F, 3, .4); L.append((labio(mai, .0050), MAILLOT))
    # ---------- calcetín, guantes ----------
    cal, _ = parte(m, f_calce(V0, P)); cal = prenda(cal, piel, .0017, 5, 3, 1); L.append((labio(cal, .0022), CALCETIN)); gu, _ = parte(m, f_guante(V0, P, m.at['ded'])); gu = prenda(gu, piel, .0012, 3, 2, 0); L.append((labio(gu, .0018), GUANTE))
    # ---------- zapatillas: horma de carretera a la medida del pie ----------
    for s in ('.L', '.R'):
        RF = R['foot' + s]; an = J['foot' + s]; lat = np.sign(an[0]); q0 = (m.V[P[:, h['pie' + s]] > .9] - an) @ RF; suelo = q0[:, 1].min(); z0, z1 = q0[:, 2].min() - .005, q0[:, 2].max() + .010; La = z1 - z0; bz = np.linspace(0, 1, 9); cx = []
        for t in bz: k_ = np.abs((q0[:, 2] - z0) / La - t) < .09; cx.append((q0[k_, 0].max() + q0[k_, 0].min()) / 2)
        cx = np.polyfit(bz, cx, 3); bo = np.abs((q0[:, 2] - z0) / La - .68) < .06; ew = (np.ptp(q0[bo, 0]) / 2 + .003) / .049
        TT = [0, .02, .06, .14, .26, .40, .55, .68, .80, .90, .96, .99, 1]; AW = [.004, .016, .026, .0325, .0335, .0350, .0420, .0485, .0455, .0345, .0225, .0115, .004]; AH = [.022, .048, .064, .078, .090, .088, .070, .057, .047, .039, .031, .023, .015]
        from scipy.interpolate import PchipInterpolator as PI; fw, fh = PI(TT, AW), PI(TT, AH)
        def zapa(Q):
            x, y, t = Q[:, 0], Q[:, 1] - (suelo - .006), np.clip((Q[:, 2] - z0) / La, 0, 1); w, hh = fw(t) * ew, fh(t); x = x - np.polyval(cx, t); sub = .004 * curvado(t, .80, 1.) + .003 * curvado(t, .25, .45) * (1 - curvado(t, .45, .62)); y = y - sub; yc = .020; up = y > yc
            r = np.where(up, (np.abs(x / w) ** 2.3 + np.abs((y - yc) / np.maximum(hh - yc, .004)) ** 2.1) ** (1 / 2.2), (np.abs(x / (w * (.93 + .07 * np.clip(y / yc, 0, 1)))) ** 5 + np.abs((y - yc) / yc) ** 5) ** .2); f = (r - 1) * np.minimum(w, .030); ex = np.maximum(np.maximum(z0 - Q[:, 2], Q[:, 2] - z1), 0); f = np.where(ex > 0, np.maximum(f, 0) + ex, f)
            col = .070 - .010 * np.exp(-((t - .20) / .08) ** 2) + .014 * curvado(t, .26, .42); return smax(f, y - col, .005)
        v, f, n = superficie(zapa, [q0[:, 0].min() - .02, suelo - .012, z0 - .008], [q0[:, 0].max() + .02, suelo + .105, z1 + .008], .0026); tz = (v[:, 2] - z0) / La; z = Mal(v @ RF.T + an, f, nn=n @ RF.T, V0=np.zeros_like(v), P=np.repeat(np.eye(len(NH))[h['pie' + s]][None], len(v), 0), q=v); sup, sue = parte(z, (v[:, 1] - suelo + .006 - (.0105 + .004 * curvado(tz, .8, 1) + .005 * curvado(-tz, -.15, 0))) / .01); L.append((sup, ZAPA)); L.append((sue, SUELA)); PB = np.eye(len(NH))[h['pie' + s]]
        cv, cf, cn = modelo(lambda Q: caja(Q, (np.polyval(cx, .66), suelo - .009, z0 + .66 * La), (.026, .005, .030), .004), [-.05, suelo - .018, z0 + .4 * La], [.05, suelo, z0 + .9 * La], .002, 120); L.append((Mal(cv @ RF.T + an, cf, nn=cn @ RF.T, V0=np.zeros_like(cv), P=np.repeat(PB[None], len(cv), 0)), SUELA))
        for tt, yy in ((.50, .052), (.66, .038)):   # ruedas de cierre, por fuera
            i = np.argmin(np.hypot(tz - tt, (v[:, 1] - suelo - yy) / La) + 9 * ((v[:, 0] - np.polyval(cx, tz)) * lat < 0)); pc, n1 = z.V[i], z.at['nn'][i]; V, Fg = giro([(-.003, .0085), (.0040, .0080), (.0052, .0068), (.0052, .001)], 16); B = np.stack([n1, norm(np.cross(n1, RF[:, 2])), np.zeros(3)], 1); B[:, 2] = np.cross(n1, B[:, 1]); v2, fg, nn = duras(V @ B.T + pc, Fg, 40); L.append((Mal(v2, fg, nn=nn if (nn * (v2 - pc)).sum() > 0 else -nn, V0=np.zeros_like(v2), P=np.repeat(PB[None], len(v2), 0)), SUELA))
    # ---------- piel que se ve ----------
    vis = np.maximum.reduce([-(f_maillot(V0, P) - .16), np.full(len(V0), -1.)]); tapa = np.maximum.reduce([np.where(f_maillot(V0, P) > .05, 1., -1.), np.where(f_culote(V0, P) > .10, 1., -1.), np.where(f_calce(V0, P) > .06, 1., -1.), np.where((f_guante(V0, P, m.at['ded']) > .12) & (m.at['ded'] < .1), 1., -1.)]); vista = solo(m, ~(tapa[m.F] > 0).all(1)); L.append((vista, PIEL))
    # ---------- cabeza: casco, gafas, correas y pelo ----------
    RH = R['head']; cab = V0[:, 1] > J0['head'][1] + .02; X = (m.V - J['head']) @ RH; c0 = X[(P[:, h['cabeza']] > .9)]; crn = c0[c0[:, 1] > .115]; top = c0[:, 1].max(); zc = (crn[:, 2].max() + crn[:, 2].min()) / 2; ojo = ((J['eye.L'] + J['eye.R']) / 2 - J['head']) @ RH; an = c0[np.abs(c0[:, 1] - (ojo[1] + .045)) < .02][:, 0].max(); lar = (crn[:, 2].max() - crn[:, 2].min()) / 2
    print(sx, 'cabeza: alto', round(top, 3), 'ancho', round(an, 3), 'medio largo', round(lar, 3), 'centro z', round(zc, 3), 'ojos', np.round(ojo, 3)); inc = np.radians(-4); RC = np.array([[1, 0, 0], [0, np.cos(inc), -np.sin(inc)], [0, np.sin(inc), np.cos(inc)]]); cc = np.array([0, top - .072, zc - .004])
    def casco(Q, fuera=False):
        q = (Q - cc) @ RC; x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; zz = z / np.where(z > 0, lar + .040, lar + .052); w = an + .0235; hh = np.where(y > 0, .072 + .0245, .085); e = (np.abs(x / w) ** 2.25 + np.abs(y / hh) ** 2.1 + np.abs(zz) ** 2.35) ** (1 / 2.25); o = (e - 1) * w * .92
        if fuera: return o
        di = (np.abs(x / (an + .0065)) ** 2.1 + np.abs(y / np.where(y > 0, .0785, .10)) ** 2 + np.abs(z / (lar + .010)) ** 2.1) ** (1 / 2.05); de = (di - 1) * an; baj = -.030 - .020 * curvado(-z, -.05, .055) + .014 * curvado(z, .03, .12) - .010 * np.exp(-((z + .012) / .03) ** 2) + .020 * curvado(-z, .075, .125); f = smax(smax(o, -de, .006), baj - y, .008)
        # tomas de aire: tres delante, dos largas arriba y salidas detrás
        def ran(xc, z0, z1, a, alt=0): t = np.clip((z - z0) / (z1 - z0), 0, 1); an_ = a * np.sin(np.pi * np.clip(t * .94 + .03, 0, 1)) ** .55; return np.hypot(np.maximum(np.abs(x - xc) - an_, 0), np.maximum(np.maximum(z0 - z, z - z1), 0)) - .0022
        for v in (ran(0, .028, .150, .0085), ran(.031, .010, .128, .0090), ran(.0585, -.012, .088, .0075), ran(.021, -.092, -.020, .0070), ran(.050, -.098, -.040, .0065)): f = smax(f, -np.maximum(v, -(o + .0135)), .0045)
        return f
    h_ = .0030; mn, mx = np.array([-.115, top - .165, zc - .165]), np.array([.115, top + .045, zc + .160]); v, f, _ = superficie(casco, mn, mx, h_); nn = norm(np.stack([casco(v + e) - casco(v - e) for e in np.eye(3) * .001], 1)); fue = np.abs(casco(v, True)) < .0022; pon = lambda X: X @ RH.T + J['head']; fc = fue[f].all(1); PB = np.eye(len(NH))[h['cabeza']]
    PB = np.eye(len(NH))[h['cabeza']]; e1, e2 = parte(Mal(pon(v), f, nn=nn @ RH.T, V0=np.zeros((len(v), 3)), P=np.repeat(PB[None], len(v), 0)), (casco(v, True) + .0024) / .01); L.append((e1, CASCO)); L.append((e2, FOAM))
    # gafas: una pantalla curva con montura arriba y patillas
    nu, nv = 40, 12; U, W = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv), indexing='ij'); zo = c0[(np.abs(c0[:, 0]) < .012) & (np.abs(c0[:, 1] - ojo[1] - .006) < .01)][:, 2].max(); rx, rz = an + .0015, .088; g = U * 1.12; arr = ojo[1] + .0235 - .0035 * U ** 2; aba = ojo[1] - .0290 + .012 * np.abs(U) ** 3 + .0195 * np.exp(-(U / .115) ** 2); Y = aba + (arr - aba) * W; zf = zo + .0085 - (Y - ojo[1]) * .10; XX = rx * np.sin(g) / np.sin(1.12) * 1.; ZZ = zf - rz * (1 - np.cos(g)); G = np.stack([XX, Y, ZZ], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); fl = np.concatenate([np.stack([a, a + nv, a + nv + 1], 1), np.stack([a, a + nv + 1, a + 1], 1)]); n0 = normales(G, fl); fl = fl if (n0[:, 2].mean() > 0) else fl[:, ::-1]; n0 = normales(G, fl); L.append((Mal(pon(G), fl, nn=n0 @ RH.T, V0=np.zeros_like(G), P=np.repeat(PB[None], len(G), 0)), LENTE))
    ar = np.stack([rx * np.sin(np.linspace(-1.12, 1.12, 33)) / np.sin(1.12), ojo[1] + .0235 - .0035 * np.linspace(-1, 1, 33) ** 2, zo + .0085 - .0023 - rz * (1 - np.cos(np.linspace(-1.12, 1.12, 33)))], 1); fin = ar[-1]; pat = [fin, fin + [.0025, -.003, -.025], [an + .0045, ojo[1] + .014, fin[2] - .062], [an + .0010, ojo[1] + .004, fin[2] - .092]]
    mon = lambda Q: np.minimum(np.minimum.reduce([tubo(Q, ar[i], ar[i + 1], (.0022, .0024), lat=(0, 1, 0)) for i in range(0, 32)]), curva(np.stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]], 1), pat, [(.0016, .0050), (.0016, .0045), (.0016, .0032), (.0016, .0028)], fino=3, lat=(1, 0, 0)))
    v, f, nn = modelo(mon, np.minimum(ar.min(0), [-an - .008, 0, fin[2] - .1]) - [.006, -ojo[1] * 0 + .006, .004] + [0, ojo[1] * 0, 0], np.array([an + .012, ojo[1] + .034, zo + .02]), .0020, 1100) if False else (None,) * 3
    lo = np.array([-an - .012, ojo[1] - .010, fin[2] - .10]); hi = np.array([an + .012, ojo[1] + .034, zo + .020]); v, f, nn = modelo(mon, lo, hi, .0018, 1000); L.append((Mal(pon(v), f, nn=nn @ RH.T, V0=np.zeros_like(v), P=np.repeat(PB[None], len(v), 0)), MONTURA))
    # correas del casco: dos por lado que se juntan bajo la oreja y pasan por la barbilla
    T = cKDTree(c0); Nc = (m.N()[(P[:, h['cabeza']] > .9)]) @ RH; bar = c0[(np.abs(c0[:, 0]) < .01) & (c0[:, 2] > zc + .02)]; men = bar[np.argmin(bar[:, 1] + 0 * bar[:, 2])]; oy = ojo[1] - .030; oz = zc - .010
    for s in (1, -1):
        for pts in ([[s * (an + .004), ojo[1] + .034, oz + .042], [s * an, ojo[1] - .005, oz + .024], [s * (an - .004), oy - .024, oz + .012]], [[s * (an + .004), ojo[1] + .026, oz - .042], [s * an, ojo[1] - .012, oz - .018], [s * (an - .004), oy - .024, oz + .012]], [[s * (an - .004), oy - .024, oz + .012], [s * .050, oy - .058, oz + .022], [s * .024, men[1] - .001, men[2] - .030], [0, men[1] - .003, men[2] - .027]]):
            c = spline(pts, 7); 
            for _ in range(3): dd, i = T.query(c, k=5); n = norm(Nc[i].mean(1)); p = c0[i].mean(1); c = c + n * np.maximum(.0022 - ((c - p) * n).sum(1), 0)[:, None]
            c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4; t = norm(np.gradient(c, axis=0)); dd, i = T.query(c, k=5); n = norm(Nc[i].mean(1)); n = norm(n - t * (n * t).sum(1, keepdims=True)); b = np.cross(t, n) * .0062; kk = len(c); V = np.concatenate([c + b + n * .0008, c - b + n * .0008]); q = np.arange(kk - 1); f = np.concatenate([np.stack([q, q + 1, q + kk + 1], 1), np.stack([q, q + kk + 1, q + kk], 1)]); 
            if (normales(V, f) * np.concatenate([n, n])).sum() < 0: f = f[:, ::-1]
            L.append((Mal(pon(V), f, nn=np.concatenate([n, n]) @ RH.T, V0=np.zeros_like(V), P=np.repeat(PB[None], len(V), 0)), CORREA))
    if sx == 'm':   # coleta
        nu_ = np.array([0, top - .140, zc - lar - .004]); g = lambda q: np.array(q) + nu_; co = lambda Q: curva(Q, [g((0, .012, .010)), g((0, .002, -.030)), g((.004, -.035, -.058)), g((.010, -.095, -.064)), g((.012, -.155, -.052)), g((.010, -.190, -.040))], [(.011, .011), (.013, .013), (.0190, .0165), (.0180, .0150), (.0110, .0095), (.0030, .0030)], fino=6) + .0016 * np.sin(np.arctan2(Q[:, 0] - .008, Q[:, 2] + .06 - nu_[2]) * 9 + Q[:, 1] * 40); v, f, nn = modelo(co, nu_ + [-.03, -.205, -.095], nu_ + [.045, .035, .025], .0026, 1200); L.append((Mal(pon(v), f, nn=nn @ RH.T, V0=np.zeros_like(v), P=np.repeat(PB[None], len(v), 0)), PELO))
    # pelo corto: la parte de la cabeza que asoma por detrás del casco
    return L, m, J, R, NH, dict(top=top, an=an, lar=lar, zc=zc, ojo=ojo)
def monta(L):
    V, F, N, Z, V0, P, La, o = [], [], [], [], [], [], [], 0
    for m, z in L: V.append(m.V); F.append(m.F + o); N.append(m.at['nn'] if 'nn' in m.at else m.N()); Z.append(np.full(len(m.V), z)); V0.append(m.at['V0']); P.append(m.at['P']); La.append(m.at.get('lab', np.zeros(len(m.V)))); o += len(m.V)
    return tuple(np.concatenate(x) for x in (V, F, N, Z, V0, P, La))
COL = {PIEL: (.70, .47, .35), MAILLOT: (.80, .22, .07), CULOTE: (.035, .037, .042), CALCETIN: (.85, .85, .83), GUANTE: (.05, .05, .055), ZAPA: (.86, .86, .84), SUELA: (.04, .04, .045), CASCO: (.86, .86, .85), FOAM: (.03, .03, .033), LENTE: (.03, .05, .10), MONTURA: (.03, .03, .03), PELO: (.10, .06, .04), CORREA: (.04, .04, .04)}
if __name__ == '__main__':
    from sacar import sacar; sx = sys.argv[1]; L, m, J, R, NH, H = viste(sx); V, F, N, Z, V0, P, La = monta(L); np.savez_compressed(f'sal/jinete-{sx}.npz', V=V, F=F, N=N, Z=Z, V0=V0, P=P, La=La, NH=NH, Jn=list(J), Jv=np.array(list(J.values())), Rv=np.array([R[k] for k in J]), H=np.array([H['top'], H['an'], H['lar'], H['zc'], *H['ojo']])); sacar('j-' + sx, V, F, np.array([COL[z] for z in Z]), N); print(sx, len(V), 'vértices', len(F), 'triángulos', {int(k): int((Z[F[:, 0]] == k).sum()) for k in np.unique(Z)})
