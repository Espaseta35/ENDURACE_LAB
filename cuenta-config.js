/* Cuentas e historial (Supabase). La URL y la clave publicable son públicas: pueden ir en la web.
   NUNCA pongas aquí la clave secreta (service_role / sb_secret_…).
   google: true cuando el proveedor de Google esté activado en Supabase → Authentication → Providers. */
window.ENDURACE_CUENTA = {
  url: "https://jhkbfdeswjebuuqfevue.supabase.co",
  key: "sb_publishable_fxWTP19aTHJ8LGzUWJLqWA_ZCAfJbjg",
  google: false,
  /* Nombre interno (slug) de la función de Garmin en Supabase → Edge Functions */
  garmin: "rapid-endpoint",
  /* Nombre interno (slug) de la función de pagos (LAB PRO). Si Supabase le pone otro, cámbialo aquí */
  pagos: "pagos",
  /* Captación de clientes de entrenadores (/c/<slug>): nombre de la función y clave PÚBLICA (site key) de Cloudflare Turnstile */
  captacion: "captacion",
  /* Rodillo: guarda las sesiones como actividad y marca el calendario */
  rodillo: "bright-action",
  /* Strava (subir sesiones del rodillo): nombre de la función en Supabase. Vacío = el botón no sale */
  strava: "",
  turnstile: "0x4AAAAAAGzVaDrVhnXFBBJQ"
};
