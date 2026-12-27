/* ENDURACE LAB · Dejar de recibir el correo del lunes (enlace que va en cada correo: /baja?t=código). No hace falta entrar en la cuenta. */
(() => {
  const $ = i => document.getElementById(i), C = window.ENDURACE_CUENTA || {}, t = new URLSearchParams(location.search).get("t") || "";
  const di = (tit, txt, b) => { $("ba-t").textContent = tit; $("ba-p").innerHTML = txt; $("ba-b").hidden = !b; };
  const nada = () => di("THIS LINK NO LONGER WORKS", `You can turn it off from <a href="mi-cuenta#ajustes">My account → Settings</a> or write to me at <a href="mailto:info@endurace-lab.com">info@endurace-lab.com</a> and I'll do it for you.`);
  async function pide(accion) {
    const r = await fetch(`${C.url}/functions/v1/correo-lunes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion, token: t }) });
    if (!r.ok) throw r.status;
  }
  if (!/^[a-f0-9]{64}$/.test(t)) return nada();
  pide("baja").then(() => di("DONE", "You won't get the Monday email any more. Your account and your plan stay the same.", true)).catch(nada);
  $("ba-si").addEventListener("click", async e => { e.target.disabled = true; try { await pide("alta"); di("WELCOME BACK", "You'll get it again next Monday. Open your plan once so it includes your sessions."); } catch (err) { nada(); } });
})();
