import json, numpy as np
def sacar(n, V, F, C=(.8, .8, .8), N=None):
    V = np.asarray(V, np.float32); F = np.asarray(F); F = np.concatenate([F[:, :3], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    C = np.broadcast_to(np.asarray(C, np.float32), V.shape); d = __import__('os').path.dirname(__import__('os').path.abspath(__file__)) + '/sal/' + n
    json.dump(dict(nv=len(V), ni=F.size, n=N is not None), open(d + '.json', 'w')); open(d + '.bin', 'wb').write(V.tobytes() + (np.asarray(N, np.float32).tobytes() if N is not None else b'') + np.ascontiguousarray(C).tobytes() + F.astype(np.uint32).tobytes())
