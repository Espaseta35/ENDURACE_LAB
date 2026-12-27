/* ENDURACE LAB · Directorio de entrenadores (/entrenadores).
   Cada ficha la escribe el entrenador en su panel y Joan la revisa antes de que salga (función «directorio_entrenadores» de Supabase). */
(() => {
  const $ = s => document.querySelector(s), C = window.ENDURACE_CUENTA || {}, EN = document.documentElement.lang === "en";
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const MOD = { online: "Online", presencial: "In person", "las dos": "Online and in person" };
  const DEP = { Triatlón: "Triathlon", Running: "Running", Trail: "Trail", Ciclismo: "Cycling", Natación: "Swimming", Fuerza: "Strength" };
  let L = [], dep = "", mod = "";

  const inicial = n => esc(String(n || "").trim().split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase());
  const foto = c => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c.foto || "") ? `<img src="${c.foto}" alt="" width="64" height="64">` : `<span class="di-in" aria-hidden="true">${inicial(c.nombre)}</span>`;
  function ficha(c) {
    const datos = [c.ciudad, MOD[c.modalidad], c.precio_desde ? `From €${c.precio_desde} a month` : ""].filter(Boolean);
    return `<article class="di-c"><div class="di-h">${foto(c)}<div><h2>${esc(c.nombre)}</h2>${datos.length ? `<p>${datos.map(esc).join(" · ")}</p>` : ""}</div></div>
      ${(c.deportes || []).length ? `<ul class="di-d">${c.deportes.map(d => `<li>${esc(DEP[d] || d)}</li>`).join("")}</ul>` : ""}
      ${c.intro || c.titular ? `<p class="di-t">${esc(c.intro || c.titular)}</p>` : ""}${c.titulacion ? `<p class="di-ti"><b>Qualification:</b> ${esc(c.titulacion)}</p>` : ""}
      <a class="button button-orange" href="/c/${encodeURIComponent(c.slug)}?utm_source=directorio" data-medir="directorio_contactar">Contact</a></article>`;
  }
  function pintar() {
    const V = L.filter(c => (!dep || (c.deportes || []).includes(dep)) && (!mod || c.modalidad === mod || c.modalidad === "las dos"));
    $("#di-lista").innerHTML = V.map(ficha).join("") || `<p class="di-nada">Nobody matches those filters. <button type="button" class="text-link" data-di="todo">See all</button></p>`;
    document.querySelectorAll("#di-filtros [data-dep]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.dep === dep)));
    document.querySelectorAll("#di-filtros [data-mod]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mod === mod)));
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-dep],[data-mod],[data-di]"); if (!b) return;
    if (b.dataset.di) dep = mod = ""; else if (b.dataset.dep !== undefined) dep = dep === b.dataset.dep ? "" : b.dataset.dep; else mod = mod === b.dataset.mod ? "" : b.dataset.mod;
    pintar();
  });
  (async () => {
    try { const r = await fetch(`${C.url}/rest/v1/rpc/directorio_entrenadores`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json" }, body: "{}" }); if (r.ok) L = await r.json(); } catch (e) {}
    if (!Array.isArray(L)) L = [];
    $("#di-carga").hidden = true;
    if (!L.length) { $("#di-vacio").hidden = false; return; }
    const D = Object.keys(DEP).filter(d => L.some(c => (c.deportes || []).includes(d)));
    if (L.length > 3) { $("#di-filtros").innerHTML = `${D.map(d => `<button type="button" data-dep="${esc(d)}" aria-pressed="false">${esc(DEP[d])}</button>`).join("")}<i></i><button type="button" data-mod="online" aria-pressed="false">Online</button><button type="button" data-mod="presencial" aria-pressed="false">In person</button>`; $("#di-filtros").hidden = false; }
    $("#di-lista").hidden = $("#di-nota").hidden = false; pintar();
  })();
})();
