/* ENDURACE LAB · Natación: el tiempo nadando de verdad, sin los descansos entre series.
   El ritmo por 100 m sale siempre de aquí. Orden: lo que dice el reloj (tiempo en movimiento o velocidad media)
   y, si no lo separa, los datos de la sesión. Si no hay forma de saberlo, null (y no se enseña el ritmo). */
(() => {
  /* Segundos nadando acumulados en cada punto de la sesión (mismo largo que t) */
  function activo(t, d, v) {
    const n = t.length, dt = t.map((x, i) => i ? Math.max(0, x - t[i - 1]) : 0), tot = t[n - 1] - t[0], A = new Array(n).fill(0);
    const llena = f => { for (let i = 1; i < n; i++) A[i] = A[i - 1] + f(i); return A; };
    /* 1. el reloj marca velocidad cero mientras descansas */
    if (v && v.some(x => x > .3)) { let par = 0; for (let i = 1; i < n; i++) if (v[i] != null && v[i] <= .15) par += dt[i]; if (par > tot * .02 && par < tot * .85) return llena(i => v[i] != null && v[i] <= .15 ? 0 : dt[i]); }
    if (!d) return null;
    /* 2. un largo que tarda mucho más que los de al lado lleva dentro un descanso */
    const T = []; let a = d.findIndex(x => x != null), quieto = 0; if (a < 0) return null; const ini = a;
    for (let i = a + 1; i < n; i++) if (d[i] != null && d[i] > d[a]) { T.push({ a, b: i, s: t[i] - t[a], m: d[i] - d[a] }); a = i; }
    if (T.length < 4) return null; quieto = t[n - 1] - t[a];
    const q = T.map(x => x.s / x.m), ord = [...q].sort((x, y) => x - y), ref = ord[Math.floor(ord.length * .35)];
    T.forEach((x, i) => { const al = Math.min(q[i - 1] ?? Infinity, q[i + 1] ?? Infinity); let r = q[i]; if (q[i] > al * 1.35) r = Math.max(al, ref * .8); if (r > ref * 2.2) r = ref; x.n = x.s - r * x.m >= 4 ? r * x.m : x.s; });
    const F = new Float64Array(n).fill(1); T.forEach(x => { for (let i = x.a + 1; i <= x.b; i++) F[i] = x.n / x.s; }); for (let i = 1; i <= ini; i++) F[i] = 0; if (quieto > 4) for (let i = a + 1; i < n; i++) F[i] = 0;
    return llena(i => dt[i] * F[i]);
  }
  const serie = s => s && Array.isArray(s.t) && s.t.length > 5 ? activo(s.t, s.d, s.v) : null;
  /* Segundos nadando de una actividad (a: el resumen; s: sus series, si se tienen) */
  function segundos(a, s) {
    const T = +a.segundos || 0, m = +a.metros || 0, mov = +a.movimiento || 0, vel = +a.vel_media || 0; if (!T || !m) return null;
    const vale = x => x >= T * .15 && x < T * .985 && m / x < 2.3;
    if (vale(mov)) return mov; if (vel && vale(m / vel)) return m / vel;
    const abiertas = /OPEN/i.test(a.deporte || ""), A = abiertas ? null : serie(s), r = A && A[A.length - 1]; if (r && r >= T * .15 && m / r < 2.3) return Math.min(T, r);
    return mov || abiertas ? T : null;
  }
  /* Vueltas de la sesión: cuánto se nadó en cada una (los descansos marcados como vuelta salen con 0 m) */
  function vueltas(V, s) {
    const A = serie(s); let c = 0; return V.map(x => { const de = c, a = c + (+x.s || 0); c = a; if (!(x.m > 0)) return null; if (x.n > 0) return x.n; if (!A) return x.s;
      const en = q => { let i = s.t.findIndex(y => y >= q); if (i < 0) i = s.t.length - 1; return A[i]; }, r = en(a) - en(de); return r > x.s * .2 && x.m / r < 2.3 ? Math.min(x.s, r) : x.s; });
  }
  /* Lo que ya se sabe sin mirar las series: el resumen del reloj o lo calculado otra vez en este aparato */
  const LS = "endurace-nadando", pedidos = new Set(), mem = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } };
  const sabido = a => +a.nado || segundos(a) || (a.activity_id && +mem()[a.activity_id]) || null;
  /* Si el resumen no separa los descansos, se mira una vez el detalle de la sesión. true: hay dato nuevo y toca repintar */
  async function completar(a) {
    if (!/SWIM/i.test(a.deporte || "") || sabido(a) || !a.activity_id || pedidos.has(a.activity_id) || !(window.Garmin && Garmin.detalle)) return false;
    pedidos.add(a.activity_id); const d = await Garmin.detalle(a.activity_id, a.user_id), n = d && d.series ? segundos(a, d.series) : null; if (!n) return false;
    a.nado = Math.round(n); try { const L = Object.entries({ ...mem(), [a.activity_id]: a.nado }).slice(-80); localStorage.setItem(LS, JSON.stringify(Object.fromEntries(L))); } catch (e) {}
    return true;
  }
  window.Nado = { segundos, activo: serie, vueltas, sabido, completar };
})();
