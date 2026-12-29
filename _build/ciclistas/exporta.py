"""Junta ciclistas y bici en un archivo pequeño para la web. python3 exporta.py h|m|b  y luego  python3 exporta.py une"""
import sys, json, gzip, numpy as np; from malla import *; from concurrent.futures import ThreadPoolExecutor
S = 'sal/'; CARAS = {20: 8200, 21: 7600, 22: 2600, 23: 1300, 24: 2600, 25: 2300, 26: 900, 27: 5200, 28: 2400, 29: 420, 30: 420, 31: 700, 32: 196}; LODS = (1., .27, .075)
def puntos(V, F, n, seed=0):
    a = V[F]; ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1); r = np.random.RandomState(seed); i = r.choice(len(F), n, p=ar / ar.sum()); u = r.rand(n, 2); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u); return a[i, 0] + (a[i, 1] - a[i, 0]) * u[:, :1] + (a[i, 2] - a[i, 0]) * u[:, 1:]
def oclusion(X, N, Q, nd=72, h=.006, bias=.014):
    "Cuánto cielo ve cada punto, con mapas de profundidad desde muchas direcciones"
    g = np.pi * (3 - 5 ** .5); s = np.zeros(len(X)); t = np.zeros(len(X)); X2 = X + N * .004
    for i in range(nd):
        y = 1 - 2 * (i + .5) / nd; r = (1 - y * y) ** .5; d = np.array([r * np.cos(g * i), y, r * np.sin(g * i)]); u = norm(np.cross(d, [.3, .1, .95])); v = np.cross(d, u); P = np.stack([Q @ u, Q @ v], 1); mn = P.min(0) - .02; ij = ((P - mn) / h).astype(int); w = ij.max(0) + 3; D = np.full(w[0] * w[1], -9.); np.maximum.at(D, ij[:, 0] * w[1] + ij[:, 1], Q @ d)
        q = np.clip(((np.stack([X2 @ u, X2 @ v], 1) - mn) / h).astype(int), 0, w - 1); c = np.clip(N @ d, 0, 1) * (1. if y > -.1 else .55); ve = D[q[:, 0] * w[1] + q[:, 1]] < X2 @ d + bias; s += c * ve; t += c
    return s / np.maximum(t, 1e-6)
def afin(X, Y, Q, k=18):
    "Lleva a los puntos nuevos Q el dato Y (sitio de pie) con un ajuste local, para que los dibujos del maillot salgan rectos"
    if len(X) < 24: return Y[cKDTree(X).query(Q)[1]]
    d, i = cKDTree(X).query(Q, k=k); w = np.exp(-(d / (d[:, 8:9] + 1e-6)) ** 2)[:, :, None]; c = (X[i] * w).sum(1) / w.sum(1); y = (Y[i] * w).sum(1) / w.sum(1); A = X[i] - c[:, None]; B = Y[i] - y[:, None]; M = np.einsum('nki,nkj->nij', A * w, A); t = np.trace(M, axis1=1, axis2=2)[:, None, None]; S = np.linalg.solve(M + np.eye(3) * t * 2e-3, np.einsum('nki,nkj->nij', A * w, B)); r = y + np.einsum('ni,nij->nj', Q - c, S); lej = np.linalg.norm(r - y, axis=1) > .03; r[lej] = y[lej]; return r
def niveles(V, F, N, Z, extra, caras):
    "Simplifica cada zona suelta por separado"
    from scipy import sparse; from scipy.sparse.csgraph import connected_components as cc
    n = len(V); e = np.concatenate([F[:, :2], F[:, 1:]]); _, co = cc(sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); gru = {}
    for z in np.unique(Z):
        nz = (Z[F[:, 0]] == z).sum()
        for c in np.unique(co[F[Z[F[:, 0]] == z, 0]]): f = F[(co[F[:, 0]] == c) & (Z[F[:, 0]] == z)]; gru[(z, c)] = (f, len(f) / nz)
    out = []
    for q in LODS:
        def uno(k):
            f, p = gru[k]; u, i = np.unique(f, return_inverse=True); i = i.reshape(-1, 3); m = int(caras[int(k[0])] * p * q); 
            if q < 1 and m < 4 and len(f) > 30: return None
            if len(f) <= max(m, 12): return V[u], i, u, extra[0][u]
            v, f2, o = simplifica(V[u], i, max(m, 8)); return v, f2, u[o], afin(V[u], extra[0][u], v)
        with ThreadPoolExecutor(8) as ex: R = [r for r in ex.map(uno, list(gru)) if r and len(r[1])]
        o = 0; VV, FF, II, RR = [], [], [], []
        for v, f, i, r_ in R: VV.append(v); FF.append(f + o); II.append(i); RR.append(r_); o += len(v)
        I = np.concatenate(II); out.append((np.concatenate(VV), np.concatenate(FF), N[I], Z[I], [np.concatenate(RR)] + [x[I] for x in extra[1:]]))
    return out
if __name__ == '__main__':
    k = sys.argv[1]
    if k in 'hm':
        d = np.load(S + f'jinete-{k}.npz'); b = np.load(S + 'bici.npz'); V, F, N, Z, V0, P = (d[x] for x in ('V', 'F', 'N', 'Z', 'V0', 'P')); Q = np.concatenate([puntos(V, F, 500000), puntos(b['V'][:], b['F'][b['H'][b['F'][:, 0]] == 0], 200000)]); V0 = np.where(np.abs(V0).sum(1, keepdims=True) < 1e-9, V, V0)
        L = niveles(V, F, N, Z, [V0, P], CARAS); r = {}
        for i, (v, f, n, z, (v0, p)) in enumerate(L): ao = oclusion(v, n, Q); w = np.argsort(-p, 1)[:, :4]; pw = np.take_along_axis(p, w, 1); pw = pw / pw.sum(1, keepdims=True); r.update({f'V{i}': v, f'F{i}': f, f'N{i}': n, f'Z{i}': z, f'R{i}': v0, f'J{i}': w, f'W{i}': pw, f'A{i}': ao}); print(k, i, len(v), len(f), 'ao', round(ao.min(), 2), round(ao.mean(), 2))
        np.savez(S + f'exp-{k}.npz', **r)
    elif k == 'b':
        r = {}
        for i in (0, 1):
            d = np.load(S + ('bici1.npz' if i else 'bici.npz')); H = d['H']; V = d['V']; Q = puntos(V, d['F'], 350000); ao = np.ones(len(V)); m = H < 6; ao[m] = oclusion(V[m], d['N'][m], Q, 48); r.update({f'V{i}': V, f'F{i}': d['F'], f'N{i}': d['N'], f'Z{i}': d['Z'], f'R{i}': V, f'J{i}': np.stack([H + 19, H * 0, H * 0, H * 0], 1), f'W{i}': np.tile([1., 0, 0, 0], (len(V), 1)), f'A{i}': ao}); print('bici', i, len(V), len(d['F']))
        np.savez(S + 'exp-b.npz', **r)
    else:
        man, bl = {'mallas': {}, 'hueso': {}}, b''
        def mete(a):
            global bl
            o = len(bl); bl += a.tobytes(); bl += b'\0' * (-len(bl) % 4); return o
        for q, nl in (('h', 3), ('m', 3), ('b', 2)):
            d = np.load(S + f'exp-{q}.npz')
            for i in range(nl):
                V, F = d[f'V{i}'], d[f'F{i}']; W = np.round(d[f'W{i}'] * 255); W[:, 0] += 255 - W.sum(1); e = {'nv': len(V), 'ni': int(F.size)}
                e['p'] = mete(np.round(V * 16000).astype('<i2')); e['n'] = mete(np.round(norm(d[f'N{i}']) * 127).astype('i1')); e['r'] = mete(np.round(d[f'R{i}'] * 16000).astype('<i2')); e['z'] = mete(d[f'Z{i}'].astype('u1')); e['j'] = mete(d[f'J{i}'].astype('u1')); e['w'] = mete(W.astype('u1')); e['a'] = mete(np.round(np.clip(d[f'A{i}'], 0, 1) * 255).astype('u1')); e['i'] = mete(F.astype('<u2') if len(V) < 65536 else F.astype('<u4')); man['mallas'][q + str(i)] = e
        for q in 'hm':
            c = np.load(S + f'cuerpo-{q}.npz'); T = dict(zip(c['Tn'], c['Tv'])); T0 = dict(zip(c['Tn'], c['T0'])); s = '.L' if T0['upperleg01.L'][0] > 0 else '.R'; o = '.R' if s == '.L' else '.L'; f = lambda n: [round(float(x), 4) for x in T[n]]
            man['hueso'][q] = dict(NH=[str(x) for x in c['NH']], lado=s, **{n: f(b) for n, b in dict(cadera='root', lumbar='spine04', pecho='spine02', cuello='neck01', cabeza='head').items()}, **{n + l: f(b + l) for l in '.L .R'.split() for n, b in dict(hombro='clavicle', brazo='upperarm01', ante='lowerarm01', mano='wrist', muslo='upperleg01', pierna='lowerleg01', pie='foot').items()}, de_pie=dict(cadera=float(T0['upperleg01.L'][1]), cuello=float(T0['neck01'][1]), hombro=[abs(float(T0['upperarm01.L'][0])), float(T0['upperarm01.L'][1])], codo=[abs(float(T0['lowerarm01.L'][0])), float(T0['lowerarm01.L'][1])]))
        # público: el mismo cuerpo, de pie y ligero (la ropa la pinta la web)
        for q in 'hm':
            c = np.load(S + f'cuerpo-{q}.npz'); F = c['F']; F = np.concatenate([F[:, :3], F[:, [0, 2, 3]]]); F = F[(F[:, 0] != F[:, 2]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 1])]; NH = [str(x) for x in c['NH']]
            for i, n in ((0, 3400), (1, 620)):
                us, F1 = np.unique(F, return_inverse=True); F1 = F1.reshape(-1, 3); VU = c['V0'][us]; V, F2, o = simplifica(VU, F1, n); N = normales(VU, F1)[o]; g = c['P'][us][o]; br = lambda l: g[:, [NH.index(b + l) for b in ('brazo', 'ante', 'mano')]].sum(1); a = br('.L') - br('.R'); a = a * np.sign(V[np.argmax(a), 0]); an = g[:, [NH.index(b) for b in ('ante.L', 'ante.R', 'mano.L', 'mano.R')]].sum(1)
                man['mallas'][f'p{q}{i}'] = {'nv': len(V), 'ni': int(F2.size), 'p': mete(np.round(V * 16000).astype('<i2')), 'n': mete(np.round(N * 127).astype('i1')), 'b': mete(np.round(np.stack([a, an], 1) * 127).astype('i1')), 'i': mete(F2.astype('<u2'))}; print('publico', q, i, len(V), len(F2))
        j = json.dumps(man).encode(); j += b' ' * (-len(j) % 4); x = np.uint32(len(j)).tobytes() + j + bl; g = gzip.compress(x, 9, mtime=0); open(S + 'ciclistas.bin.gz', 'wb').write(g); print('archivo', len(x), '→', len(g))
