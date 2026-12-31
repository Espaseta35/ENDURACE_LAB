/* ENDURACE LAB · «¿Cómo estás hoy?» en Hoy: un toque tuyo y, si lo activas, el descanso que mide tu Garmin.
   Compara cada noche contigo (tus últimos 28 días), nunca con una tabla. Son reglas fijas, sin IA, y no es un consejo médico.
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

  const PORQUE = { sueno: "has dormido poco", hrv: "tu HRV está más baja de lo normal en ti", reposo: "tu pulso en reposo está más alto de lo normal en ti" };
  const AMBOS = "tu HRV está más baja y tu pulso en reposo más alto de lo normal en ti", LAS3 = "has dormido poco, tienes la HRV más baja y el pulso en reposo más alto de lo normal en ti";
  const porque = m => m.length === 3 ? LAS3 : m.includes("hrv") && m.includes("reposo") ? AMBOS : y(m.map(k => PORQUE[k]));
  const y = L => L.length < 2 ? L.join("") : L.slice(0, -1).join(", ") + " y " + L[L.length - 1];
  /* Qué te diría hoy. v: 1 cansado · 2 normal · 3 bien · 0 sin contestar. suave: ofrecer el entreno más suave */
  function consejo(v, r, hay) {
    const m = r ? r.malas : [], mal = m.length, por = porque(m), Por = por ? por[0].toUpperCase() + por.slice(1) : "";
    if (v === 1) return { t: hay ? "Hoy, mejor suave" : "Descansa sin culpa", d: (mal ? `Te notas cansado o cansada y ${por}. ` : "") + (hay ? "Un día flojo no estropea nada: haz el entreno más corto y más suave, o pásalo a otro día." : "Hoy no tienes nada puesto. Recuperar también es entrenar."), suave: hay };
    if (mal > 1) return { t: hay ? "Hoy, mejor suave" : "Buen día para recuperar", d: `${Por}. ${hay ? (v ? "Aunque te notes bien, no te pases: si a los 15 minutos no va, déjalo en suave." : "Yo haría el entreno más corto y más suave.") : "Aprovecha para descansar."}`, suave: hay };
    if (mal) return { t: "Una señal a vigilar", d: `${Por}. ${hay ? (v === 3 ? "Si te encuentras bien, haz lo previsto sin pasarte." : "Calienta con calma y decide: si no va, déjalo en suave.") : "Hoy no tienes nada puesto: buen día para descansar."}`, suave: hay && v !== 3 };
    if (v === 3) return { t: hay ? "Adelante con lo previsto" : "Buen día para moverte", d: r && r.h && r.n >= MIN ? "Has descansado como siempre y te notas bien." : hay ? "Te notas bien: haz el entreno como está." : "Te notas bien y no tienes nada puesto." };
    if (v === 2) return { t: hay ? "Sigue con lo previsto" : "Día normal", d: hay ? "Calienta bien y a por ello." : "Hoy no tienes nada puesto." };
    return r && r.h && r.n >= MIN ? { t: "Has descansado como siempre", d: hay ? "Nada raro esta noche. ¿Y tú, cómo te notas?" : "Nada raro esta noche." } : null;
  }

  function dato(n, v, dif, malo) { return `<div${malo ? ' class="mal"' : ""}><dt>${n}</dt><dd>${v}${dif ? ` <small>${dif}</small>` : ""}</dd></div>`; }
  function numeros(r) {
    if (!r || !r.h) return "";
    const h = r.h, b = r.base, s = x => (x > 0 ? "+" : "−") + Math.abs(x), sh = x => (x > 0 ? "+" : "−") + (Math.abs(x) < 60 ? Math.abs(x) + " min" : horas(Math.abs(x))), L = [];
    if (h.sueno) L.push(dato("Sueño", horas(h.sueno), b.sueno && Math.abs(h.sueno - b.sueno) >= 10 ? sh(Math.round(h.sueno - b.sueno)) : "", r.malas.includes("sueno")));
    if (h.reposo) L.push(dato("Pulso en reposo", h.reposo, b.reposo && Math.round(h.reposo - b.reposo) ? s(Math.round(h.reposo - b.reposo)) : "", r.malas.includes("reposo")));
    if (h.hrv) L.push(dato("HRV", h.hrv + " ms", b.hrv && Math.round((h.hrv / b.hrv - 1) * 100) ? s(Math.round((h.hrv / b.hrv - 1) * 100)) + " %" : "", r.malas.includes("hrv")));
    return L.length ? `<dl class="st des-n">${L.join("")}</dl>` : "";
  }

  /* o: { hoy, e: entreno de hoy sin hacer (o null), hay: hay algo previsto, hecho, filas } */
  function pinta(box, o) {
    const r = o.filas && o.filas.length ? evaluar(o.filas, o.hoy) : null, v = lee(o.hoy); box._o = o; box.hidden = !!o.hecho && !(r && r.h); if (box.hidden) return;
    const e = o.e, ya = e && /· (suave|easy)$/.test(e.nombre || ""), puede = e && !ya && e.editor && Array.isArray(e.editor.pasos) && e.editor.pasos.length && !e.editor.v && !e.origen && !e.autor;
    let c = consejo(v, r, o.hay && !o.hecho); if (c && c.suave && ya) c = { t: c.t, d: "Ya tienes el entreno más corto y más suave. Ve con calma." };
    const nota = r && r.h && r.n < MIN ? `<p class="des-p">Tu Garmin necesita ${MIN} noches para saber qué es normal en ti. Llevas ${r.n + 1}.</p>` : r && !r.h && o.filas.length ? `<p class="des-p">Aún no ha llegado tu descanso de esta noche. Sincroniza el reloj con Garmin Connect.</p>` : "";
    box.innerHTML = `<div class="des-a"><p class="k">¿CÓMO ESTÁS HOY?</p><div class="des-b" role="group" aria-label="Cómo estás hoy">${[[3, "Bien"], [2, "Normal"], [1, "Con cansancio"]].map(([k, n]) => `<button type="button" data-como="${k}" aria-pressed="${v === k}">${n}</button>`).join("")}</div></div>
      ${numeros(r)}${c ? `<div class="des-c"><p class="des-t">${c.t}</p><p class="ent-d">${c.d}</p>${c.suave && e && (e.autor || e.origen) ? `<p class="des-p">Te lo ha puesto tu entrenador: díselo antes de cambiarlo.</p>` : ""}${c.suave && puede ? `<div class="row"><a class="b1" href="entrenos?dia=${o.hoy}&suave=${encodeURIComponent(e.id)}#cal">Suavizar el entreno</a></div>` : ""}</div>` : ""}${nota}
      ${r ? `<p class="des-p">Datos de tu Garmin. Es orientativo, no un consejo médico.</p>` : `<p class="des-p" id="des-inv" hidden><a href="entrenos#reloj">Que te lo diga también tu Garmin: sueño, pulso en reposo y HRV →</a></p>`}`;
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
