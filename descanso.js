/* ENDURACE LAB · «¿Cómo estás hoy?» en Hoy: un toque tuyo y, si lo activas, el descanso que mide tu Garmin.
   Compara cada noche contigo (tus últimos 28 días), nunca con una tabla. Son reglas fijas, sin IA. El aviso de que no es un consejo médico está en privacidad#descanso y en el aviso legal.
   Lo que tocas (bien, normal, cansado) se queda en este aparato. El descanso está en garmin_descanso, que solo puede leer su dueño. */
(() => {
  const LS = "endurace-como", MIN = 10;   /* noches para saber qué es normal en ti */
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lee = hoy => { try { const x = JSON.parse(localStorage.getItem(LS)); return x && x.f === hoy ? x.v : 0; } catch (e) { return 0; } };
  const guarda = (hoy, v) => { try { v ? localStorage.setItem(LS, JSON.stringify({ f: hoy, v })) : localStorage.removeItem(LS); } catch (e) {} };
  const media = L => L.reduce((a, b) => a + b, 0) / L.length, desv = L => { const m = media(L); return Math.sqrt(media(L.map(x => (x - m) ** 2))); };
  const mediana = L => { const s = [...L].sort((a, b) => a - b), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  const horas = m => `${Math.floor(m / 60)} h ${String(Math.round(m) % 60).padStart(2, "0")}`;

  /* filas: [{ fecha, sueno, nota, hrv, reposo }] → { h: hoy, n: noches antes de hoy, base, malas: ["sueno", …] } */
  function evaluar(filas, hoy) {
    const h = filas.find(x => x.fecha === hoy) || null, d = new Date(hoy + "T12:00:00"); d.setDate(d.getDate() - 28);
    const desde = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const P = filas.filter(x => x.fecha < hoy && x.fecha >= desde), de = k => P.map(x => x[k]).filter(v => v > 0), S = de("sueno"), V = de("hrv"), R = de("reposo");
    const n = P.filter(x => x.sueno > 0 || x.hrv > 0).length, malas = [];
    const base = { sueno: S.length >= MIN ? mediana(S) : null, hrv: V.length >= MIN ? media(V) : null, reposo: R.length >= MIN ? mediana(R) : null };
    if (h) {
      if (h.sueno && (h.sueno < 330 || (base.sueno && h.sueno < 420 && h.sueno < base.sueno - 75))) malas.push("sueno");
      if (h.hrv && base.hrv && h.hrv < base.hrv - Math.max(desv(V), base.hrv * .08)) malas.push("hrv");
      if (h.reposo && base.reposo && h.reposo >= base.reposo + Math.max(4, 1.5 * desv(R))) malas.push("reposo");
    }
    return { h, n, base, malas };
  }

  const PORQUE = { sueno: "has dormido poco", hrv: "tu HRV está por debajo de tu rango habitual", reposo: "tu pulso en reposo está por encima de tu rango habitual" };
  const AMBOS = "tu HRV está por debajo de tu rango habitual y tu pulso en reposo, por encima", LAS3 = "has dormido poco, tu HRV está por debajo de tu rango habitual y tu pulso en reposo, por encima";
  const porque = m => m.length === 3 ? LAS3 : m.includes("hrv") && m.includes("reposo") ? AMBOS : y(m.map(k => PORQUE[k]));
  const y = L => L.length < 2 ? L.join("") : L.slice(0, -1).join(", ") + " y " + L[L.length - 1];
  /* Qué te diría hoy. v: 1 cansado · 2 normal · 3 bien · 0 sin contestar. suave: ofrecer el entreno más suave */
  function consejo(v, r, hay) {
    const m = r ? r.malas : [], mal = m.length, por = porque(m), Por = por ? por[0].toUpperCase() + por.slice(1) : "";
    const nada = "No te queda ningún entreno hoy.";
    if (v === 1) return { t: hay ? "Hoy, mejor suave" : "Prioriza la recuperación", d: (mal ? `Notas cansancio y ${por}. ` : "") + (hay ? "Acorta el entreno y baja la intensidad, o pásalo a otro día." : nada), suave: hay };
    if (mal > 1) return { t: hay ? "Hoy, mejor suave" : "Prioriza la recuperación", d: `${Por}. ${hay ? (v ? "Empieza suave y, si a los 15 minutos no respondes bien, no subas la intensidad." : "Acorta el entreno y baja la intensidad.") : nada}`, suave: hay };
    if (mal) return { t: "Una señal a vigilar", d: `${Por}. ${hay ? (v === 3 ? "Puedes hacer lo previsto, sin pasarte de intensidad." : "Alarga el calentamiento y, si no respondes bien, no subas la intensidad.") : nada}`, suave: hay && v !== 3 };
    const bien = r && r.h && r.n >= MIN ? "Tu descanso está en tu rango habitual." : "";
    if (v) return { t: hay ? "Sigue con lo previsto" : "Todo en orden", d: bien || (hay ? "Haz el entreno como está." : nada) };
    return bien ? { t: "Descanso normal", d: bien } : null;
  }

  function dato(n, v, dif, malo) { return `<div${malo ? ' class="mal"' : ""}><dt>${n}</dt><dd>${v}${dif ? ` <small>${dif}</small>` : ""}</dd></div>`; }
  function numeros(r) {
    if (!r || !r.h) return "";
    const h = r.h, b = r.base, s = x => (x > 0 ? "+" : "−") + Math.abs(x), sh = x => (x > 0 ? "+" : "−") + (Math.abs(x) < 60 ? Math.abs(x) + " min" : horas(Math.abs(x))), L = [];
    if (h.sueno) L.push(dato("Sueño", horas(h.sueno), b.sueno && Math.abs(h.sueno - b.sueno) >= 10 ? sh(Math.round(h.sueno - b.sueno)) : "", r.malas.includes("sueno")));
    if (h.reposo) L.push(dato("Pulso en reposo", h.reposo, b.reposo && Math.round(h.reposo - b.reposo) ? s(Math.round(h.reposo - b.reposo)) : "", r.malas.includes("reposo")));
    if (h.hrv) L.push(dato("HRV", h.hrv + " ms", b.hrv && Math.round((h.hrv / b.hrv - 1) * 100) ? s(Math.round((h.hrv / b.hrv - 1) * 100)) + " %" : "", r.malas.includes("hrv")));
    return L.length ? `<p class="des-f">Esta noche · Garmin</p><dl class="st des-n">${L.join("")}</dl>` : "";
  }

  /* o: { hoy, e: entreno de hoy sin hacer (o null), hay: hay algo previsto, hecho, filas } */
  function pinta(box, o) {
    const r = o.filas && o.filas.length ? evaluar(o.filas, o.hoy) : null, v = lee(o.hoy); box._o = o; box.hidden = !!o.hecho && !(r && r.h); if (box.hidden) return;
    const e = o.e, ya = e && /· (suave|easy)$/.test(e.nombre || ""), puede = e && !ya && e.editor && Array.isArray(e.editor.pasos) && e.editor.pasos.length && !e.editor.v && !e.origen && !e.autor;
    let c = consejo(v, r, o.hay && !o.hecho); if (c && c.suave && ya) c = { t: c.t, d: "El entreno de hoy ya está suavizado." };
    const nota = r && !r.h && o.filas.length ? `<p class="des-p">Aún no ha llegado tu descanso de esta noche. Sincroniza el reloj con Garmin Connect.</p>` : "";
    box.innerHTML = `<div class="des-a"><p class="k">¿CÓMO ESTÁS HOY?</p><div class="des-b" role="group" aria-label="Cómo estás hoy">${[[3, "Bien"], [2, "Normal"], [1, "Con cansancio"]].map(([k, n]) => `<button type="button" data-como="${k}" aria-pressed="${v === k}">${n}</button>`).join("")}</div></div>
      ${numeros(r)}${c ? `<div class="des-c"><p class="des-t">${c.t}</p><p class="ent-d">${c.d}</p>${c.suave && puede ? `<div class="row"><a class="b1" href="entrenos?dia=${o.hoy}&suave=${encodeURIComponent(e.id)}#cal">Suavizar el entreno</a></div>` : ""}</div>` : ""}${nota}
      ${r ? "" : `<p class="des-p" id="des-inv" hidden><a href="entrenos#reloj">Que te lo diga también tu Garmin: sueño, pulso en reposo y HRV →</a></p>`}`;
    /* Solo a quien tiene Garmin conectado y aún no lo ha activado */
    if (!r && window.Garmin && Garmin.estado && !o.sinInvitar) (box._est = box._est || Garmin.estado()).then(x => { const p = document.getElementById("des-inv"); if (p && x && x.conectado && x.descanso === false) p.hidden = false; }).catch(() => {});
  }
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-como]"); if (!b) return; const box = b.closest("section"), o = box && box._o; if (!o) return;
    const k = +b.dataset.como, v = lee(o.hoy) === k ? 0 : k; guarda(o.hoy, v); pinta(box, o); const f = box.querySelector(`[data-como="${k}"]`); if (f) f.focus();
    if (v && window.Medir) Medir("como_estas", { v: ["", "cansado", "normal", "bien"][v] });   /* solo el botón, nunca los datos de Garmin */
  });

  window.Descanso = { evaluar, consejo, pinta };
})();
