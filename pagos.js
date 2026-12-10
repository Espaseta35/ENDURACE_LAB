/*
  Pagos de ENDURACE LAB (Stripe).
  - activo: false → nadie ve los pagos, salvo quien entre una vez con ?pagos=1 (para probar; se quita con ?pagos=0).
  - prueba: true  → la función «pagos» usa claves de prueba de Stripe (sk_test_…): se paga con la tarjeta
    4242 4242 4242 4242 y no se cobra nada. Cámbialo a false cuando pongas las claves reales.
  Los enlaces de abajo son de los antiguos planes de entrenamiento (pagar.html). LAB PRO va por la función «pagos».
  Instrucciones en _build/LEEME.txt.
*/
window.ENDURACE_PAGOS = {
  activo: false,
  prueba: true,
  enlaces: {
    "esencial-mensual": "", "esencial-trimestral": "", "esencial-semestral": "",
    "pro-mensual": "", "pro-trimestral": "", "pro-semestral": "",
    "premium-mensual": "", "premium-trimestral": "", "premium-semestral": "",
    "carrera": "", "sesion": ""
  }
};

(() => {
  const P = window.ENDURACE_PAGOS;
  const beta = (() => { try { if (/[?&]pagos=1/.test(location.search)) localStorage.setItem("endurace-pagos-beta", "1"); if (/[?&]pagos=0/.test(location.search)) localStorage.removeItem("endurace-pagos-beta"); return localStorage.getItem("endurace-pagos-beta") === "1"; } catch (e) { return false; } })();
  /* ¿Se enseñan los pagos de LAB PRO en esta visita? */
  P.visibles = !!(P.activo || beta);

  async function llamar(body, sinSesion) {
    const C = window.Cuenta;
    if (!C || !C.activo) throw "El servicio de cuentas no está disponible.";
    const sb = await C.sb();
    if (!sinSesion && !(await C.usuario())) throw "Entra en tu cuenta para continuar.";
    const { data, error } = await sb.functions.invoke((window.ENDURACE_CUENTA || {}).pagos || "pagos", { body });
    if (error) { let m = ""; try { m = (await error.context.json()).error; } catch (e) {} throw m || "No se ha podido conectar con el sistema de pago. Inténtalo de nuevo."; }
    return data;
  }
  window.Pagos = {
    /* Plazas de fundador que quedan (cualquiera puede consultarlo) */
    plazas: () => llamar({ accion: "plazas" }, true),
    /* Tu suscripción guardada (plan, estado, renovación, baja programada) */
    estado: () => llamar({ accion: "estado" }),
    /* Ir a pagar: mensual, anual o fundador */
    checkout: async plan => { const r = await llamar({ accion: "checkout", plan }); location.href = r.url; },
    /* Portal de Stripe: cambiar tarjeta, cambiar de plan, ver facturas o darse de baja */
    portal: async () => { const r = await llamar({ accion: "portal" }); location.href = r.url; },
  };

  /* Enlace del pie «Gestionar mi suscripción» (solo con pagos visibles y sesión PRO de pago) */
  document.addEventListener("DOMContentLoaded", () => {
    if (!P.visibles) return;
    document.querySelectorAll("[data-portal]").forEach(el => {
      const a = el.querySelector("a") || el;
      a.addEventListener("click", async e => { e.preventDefault(); try { await window.Pagos.portal(); } catch (err) { alert(String(err)); } });
      el.hidden = false;
    });
  });
})();
