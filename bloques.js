/* ENDURACE LAB · Los bloques de un entreno del calendario, uno debajo de otro (Entrenos → día).
   Solo con los pasos de verdad (editor.pasos). Los de TrainingPeaks o Garmin llegan sin pasos, solo con título, duración y notas:
   ahí no se enseña nada y no se deduce del título, porque saldría mal. Bloques.html(entreno, objetivo) → HTML */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TIPO = { cal: "Calentamiento", tec: "Técnica", trab: "Serie", act: "Serie", rec: "Recuperación", rodaje: "Continuo", calma: "Calma", correr: "Correr", andar: "Caminar", desc: "Descanso" };
  const coma = n => String(+n.toFixed(2)).replace(".", ",");
  const tiempo = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h} h${m ? " " + m + " min" : ""}` : !m ? `${x} s` : x ? `${m}:${String(x).padStart(2, "0")} min` : `${m} min`; };
  const cuanto = (p, dep) => p.dt === "open" ? "Libre" : p.dt === "dist" ? (p.dv >= 1000 && dep !== "Swim" ? coma(p.dv / 1000) + " km" : Math.round(p.dv) + " m") : tiempo(p.dv);
  const clase = p => p.tipo === "trab" || p.t === "act" || p.tipo === "correr" ? "f" : p.tipo === "rodaje" || p.tipo === "tec" ? "m" : "s";
  const V2 = { power: "% FTP", hr: "% del pulso umbral", pace: "% del ritmo umbral" };
  const deV2 = ed => p => p.t === "desc" || !p.lo ? "" : `${p.lo}${p.hi && p.hi !== p.lo ? "–" + p.hi : ""} ${V2[ed.base] || "%"}`;
  function html(x, objetivo) {
    const ed = x.editor; if (!ed || !Array.isArray(ed.pasos) || !ed.pasos.length) return "";
    const obj = ed.v === 2 ? deV2(ed) : objetivo || (() => "");
    const fila = p => { const o = obj(p); return `<li class="${clase(p)}"><b>${cuanto(p, ed.dep)}</b><span>${TIPO[p.tipo || p.t] || ""}${o ? ` <small>${esc(o)}</small>` : ""}</span></li>`; };
    return `<div class="blq"><p class="blq-k">Bloques</p><ul>${ed.pasos.map(b => b.k === "rep" ? `<li class="rep"><b>${b.n} ×</b><ul>${b.pasos.map(fila).join("")}</ul></li>` : fila(b)).join("")}</ul></div>`;
  }
  window.Bloques = { html };
})();
