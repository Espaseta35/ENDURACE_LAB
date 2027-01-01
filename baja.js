/* ENDURACE LAB · Dejar de recibir el correo semanal (enlace que va en cada correo: /baja?t=código). No hace falta entrar en la cuenta. */
(() => {
  const $ = i => document.getElementById(i), C = window.ENDURACE_CUENTA || {}, t = new URLSearchParams(location.search).get("t") || "";
  const di = (tit, txt, b) => { $("ba-t").textContent = tit; $("ba-p").innerHTML = txt; $("ba-b").hidden = !b; };
  const nada = () => di("ESTE ENLACE YA NO SIRVE", `Puedes quitarlo desde <a href="mi-cuenta#ajustes">Mi cuenta → Ajustes</a> o escribirme a <a href="mailto:info@endurace-lab.com">info@endurace-lab.com</a> y lo hago yo.`);
  async function pide(accion) {
    const r = await fetch(`${C.url}/functions/v1/correo-lunes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion, token: t }) });
    if (!r.ok) throw r.status;
  }
  if (!/^[a-f0-9]{64}$/.test(t)) return nada();
  pide("baja").then(() => di("HECHO", "Ya no te llegará el correo de los domingos. Tu cuenta y tu plan siguen igual.", true)).catch(nada);
  $("ba-si").addEventListener("click", async e => { e.target.disabled = true; try { await pide("alta"); di("DE VUELTA", "El próximo domingo te vuelve a llegar. Abre tu plan una vez para que lleve tus entrenos."); } catch (err) { nada(); } });
})();
