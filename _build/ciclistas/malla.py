"""Herramientas: formas por distancia (SDF), superficie, simplificar, revolución"""
import ctypes, numpy as np
from scipy.spatial import cKDTree
import os; A = os.path.dirname(os.path.abspath(__file__)) + '/'
_q = ctypes.CDLL(A + 'qem.dylib'); _q.simplifica.restype = ctypes.c_int
def limpia(V, F, *at):
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; u, i = np.unique(F, return_inverse=True); return (V[u], i.reshape(-1, 3)) + tuple(a[u] for a in at)
def simplifica(V, F, meta, peso=None, zona=None, borde=8.):
    "Devuelve V, F y, para cada vértice, el del original más cercano (para copiar sus datos)"
    V0 = np.array(V, np.float64); v = V0.copy(order='C'); f = np.array(F, np.int32, order='C').copy(); D = ctypes.POINTER(ctypes.c_double); I = ctypes.POINTER(ctypes.c_int)
    pe = None if peso is None else np.array(peso, np.float64).ctypes.data_as(D); zo = None if zona is None else np.array(zona, np.int32); zp = None if zo is None else zo.ctypes.data_as(I)
    m = _q.simplifica(len(v), v.ctypes.data_as(D), len(f), f.ctypes.data_as(I), int(meta), pe, zp, ctypes.c_double(borde)); V2, F2 = limpia(v, f[:m]); return V2, F2, cKDTree(V0).query(V2)[1]
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def normales(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return norm(N)
# ---------- distancias ----------
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def smax(a, b, k): return -smin(-a, -b, k)
def une(L, k=.012):
    r = L[0]
    for x in L[1:]: r = smin(r, x, k)
    return r
def elipse(u, v, a, b, e=2.):
    "Distancia aproximada a una elipse (o superelipse) de semiejes a, b"
    if e == 2.: k0 = np.sqrt((u / a) ** 2 + (v / b) ** 2); k1 = np.sqrt((u / a ** 2) ** 2 + (v / b ** 2) ** 2); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    k0 = (np.abs(u / a) ** e + np.abs(v / b) ** e) ** (1 / e); return (k0 - 1) * np.minimum(a, b)
def tubo(P, a, b, sa, sb=None, e=2., cola=0., lat=(1, 0, 0), punta=True):
    "Tubo de a hasta b; sección (semiancho, semifondo) que cambia de sa a sb. cola > 0: perfil de ala con la cola cortada"
    a, b = np.array(a, float), np.array(b, float); sb = sb or sa; d = b - a; L = np.linalg.norm(d); d /= L; X = np.array(lat, float); X = X - d * (X @ d); X /= np.linalg.norm(X); Y = np.cross(d, X); Y *= np.sign(Y[2]) or 1
    q = P - a; t = q @ d; s = np.clip(t / L, 0, 1); w, f = sa[0] + (sb[0] - sa[0]) * s, sa[1] + (sb[1] - sa[1]) * s; u, v = q @ X, q @ Y
    if cola: v2 = np.where(v < 0, v / (1 + cola), v); r = np.maximum(elipse(u, v2, w, f, e), -v - f * (1 + cola * .55))
    else: r = elipse(u, v, w, f, e)
    if punta: ex = np.maximum(np.maximum(-t, t - L), 0); r = np.where(ex > 0, np.sqrt(np.maximum(r, 0) ** 2 + ex ** 2) + np.minimum(r, 0) * 0, r) if punta == 'recta' else np.sqrt(np.maximum(r + np.minimum(w, f), 0) ** 2 + ex ** 2) - np.minimum(w, f)
    return r
def curva(P, pts, sec, k=0, fino=0, **o):
    "Tubo por una línea: sec = sección en cada punto. fino > 0: la línea se redondea con más puntos (sin bultos en las uniones)"
    pts = np.array(pts, float); sec = np.array(sec, float)
    if fino: q = spline(np.column_stack([pts, sec]), fino); pts, sec = q[:, :3], q[:, 3:]
    r = None
    for i in range(len(pts) - 1): d = tubo(P, pts[i], pts[i + 1], tuple(sec[i]), tuple(sec[i + 1]), **o); r = d if r is None else np.minimum(r, d)
    return r
def elipsoide(P, c, r, R=None):
    q = P - np.array(c, float); q = q @ R if R is not None else q; r = np.array(r, float); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / r ** 2, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def caja(P, c, h, r=.004, R=None): q = P - np.array(c, float); q = np.abs(q @ R if R is not None else q) - (np.array(h, float) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def spline(p, n=12):
    p = np.array(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(len(p) - 1):
        a, b, c, d = q[i:i + 4]
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    return np.array(out + [p[-1]])
def superficie(f, mn, mx, h, proy=3):
    "Superficie f = 0 dentro de una caja («surface nets»): vértices sobre la superficie y normales exactas"
    mn, mx = np.array(mn, float), np.array(mx, float); n = np.ceil((mx - mn) / h).astype(int) + 1; ej = [mn[k] + h * np.arange(n[k]) for k in range(3)]
    # primero en basto, para no calcular donde no hay nada
    c = 4; nb = n // c + 2; eb = [mn[k] + h * c * np.arange(nb[k]) for k in range(3)]; Gb = np.stack(np.meshgrid(*eb, indexing='ij'), -1).reshape(-1, 3); fb = f(Gb).reshape(nb); cerca = np.abs(fb) < h * c * 2.4
    D = np.full(n, 1.); D[:] = np.repeat(np.repeat(np.repeat(fb, c, 0), c, 1), c, 2)[:n[0], :n[1], :n[2]]; m = np.repeat(np.repeat(np.repeat(cerca, c, 0), c, 1), c, 2)
    m2 = np.zeros_like(m); 
    for dx in (0, c - 1): 
        for dy in (0, c - 1):
            for dz in (0, c - 1): m2[dx:, dy:, dz:] |= m[:m.shape[0] - dx, :m.shape[1] - dy, :m.shape[2] - dz]
    m = (m | m2)[:n[0], :n[1], :n[2]]; I = np.argwhere(m); D[m] = f(mn + I * h)
    S = D < 0; C = np.zeros(np.array(D.shape) - 1, int)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): C += S[dx:D.shape[0] - 1 + dx, dy:D.shape[1] - 1 + dy, dz:D.shape[2] - 1 + dz]
    act = (C > 0) & (C < 8); id_ = np.full(C.shape, -1); id_[act] = np.arange(act.sum()); ce = np.argwhere(act); suma = np.zeros((len(ce), 3)); cnt = np.zeros(len(ce)); of = np.array([[i, j, k] for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    for ax in range(3):
        for o in of[of[:, ax] == 0]:
            p, q = ce + o, ce + o; q = q.copy(); q[:, ax] += 1; a, b = D[tuple(p.T)], D[tuple(q.T)]; s = (a < 0) != (b < 0); t = np.where(s, a / np.where(s, a - b, 1), 0); x = (p + 0.); x[:, ax] += t; suma[s] += x[s]; cnt[s] += 1
    V = mn + h * suma / np.maximum(cnt, 1)[:, None]; Fs = []
    for ax in range(3):
        a1, a2 = (ax + 1) % 3, (ax + 2) % 3; sl = [slice(None)] * 3; s0 = list(sl); s1 = list(sl); s0[ax] = slice(0, -1); s1[ax] = slice(1, None); cam = S[tuple(s0)] != S[tuple(s1)]; I = np.argwhere(cam); I = I[(I[:, a1] > 0) & (I[:, a2] > 0) & (I[:, a1] < C.shape[a1]) & (I[:, a2] < C.shape[a2])]; den = S[tuple(s0)][tuple(I.T)]
        q = []
        for d1, d2 in ((1, 1), (0, 1), (0, 0), (1, 0)): J = I.copy(); J[:, a1] -= d1; J[:, a2] -= d2; q.append(id_[tuple(J.T)])
        q = np.stack(q, 1); q[~den] = q[~den][:, ::-1]; Fs.append(q[(q >= 0).all(1)])
    F = np.concatenate(Fs); F = np.concatenate([F[:, :3], F[:, [0, 2, 3]]]); g = lambda X: np.stack([f(X + d) - f(X - d) for d in np.eye(3) * h * .25], 1) / (h * .5)
    for _ in range(proy): G = g(V); d = f(V); V = V - np.clip(d / np.maximum((G ** 2).sum(1), .05), -h, h)[:, None] * G
    return V, F, norm(g(V))
def modelo(f, mn, mx, h, caras):
    "Forma ya simplificada, con la normal exacta de la fórmula"
    V, F, _ = superficie(f, mn, mx, h); V, F, _ = simplifica(V, F, caras); e = h * .25; N = norm(np.stack([f(V + d) - f(V - d) for d in np.eye(3) * e], 1)); return V, F, N
def giro(perfil, n, eje='x', cerrado=False):
    "Revolución: perfil = [(posición a lo largo del eje, radio)…]"
    p = np.array(perfil, float); m = len(p); a = np.linspace(0, 2 * np.pi, n, endpoint=False); V = np.stack([np.repeat(p[:, 0][None], n, 0), p[:, 1][None] * np.cos(a)[:, None], p[:, 1][None] * np.sin(a)[:, None]], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n), np.arange(m if cerrado else m - 1), indexing='ij'); i, j = i.ravel(), j.ravel(); i2, j2 = (i + 1) % n, (j + 1) % m; F = np.concatenate([np.stack([i * m + j, i2 * m + j, i2 * m + j2], 1), np.stack([i * m + j, i2 * m + j2, i * m + j2], 1)]); return V, F
def junta(L):
    "Une [(V, F, N, zona, hueso)…]"
    V, F, N, Z, H, o = [], [], [], [], [], 0
    for v, f, n, z, h in L: V.append(v); F.append(f + o); N.append(n); Z.append(np.full(len(v), z) if np.isscalar(z) else z); H.append(np.full(len(v), h) if np.isscalar(h) else h); o += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(N), np.concatenate(Z), np.concatenate(H)
def duras(V, F, ang=40):
    "Normales con aristas vivas: separa los vértices donde la superficie se dobla más de «ang» grados"
    n = norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); co = np.cos(np.radians(ang)); porv = {}
    for i, t in enumerate(F):
        for v in t: porv.setdefault(v, []).append(i)
    V2, N2, F2 = [], [], F.copy(); 
    for v, L in porv.items():
        gr = []
        for i in L:
            for g in gr:
                if n[g[0]] @ n[i] > co: g.append(i); break
            else: gr.append([i])
        for g in gr:
            k = len(V2); V2.append(V[v]); N2.append(norm((n[g] * ar[g, None]).sum(0)))
            for i in g: F2[i][F[i] == v] = k
    return np.array(V2), F2, np.array(N2)
