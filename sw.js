/* ENDURACE LAB · service worker.
   Estrategia "red primero": siempre sirve la versión más reciente y, si no hay conexión,
   usa la copia guardada. Así las calculadoras funcionan sin cobertura el día de la carrera. */
const CACHE = "endurace-v97";
const CORE = ["./", "laboratorio", "pro", "blog",
  "calculadora-ritmo-maraton", "calculadora-zonas-entrenamiento", "calculadora-nutricion-carrera", "cuenta-atras-carrera", "calculadora-ritmo-tiempo", "calculadora-vo2max", "calculadora-tiempo-triatlon", "entrenos", "fuerza", "hoy",
  "style.css?v=8", "lab.css?v=27", "app.css?v=8", "app.js?v=21", "fuentes/fuentes.css?v=1", "fuentes/archivo.woff2", "fuentes/inter.woff2", "fx.js", "importar.js?v=2", "calc.js?v=6", "temporada.js?v=3", "diseno.css?v=17", "pagos.js?v=6",
  "fuerza.js?v=2", "fuerza.css?v=1", "editor.js?v=35", "bloques.js?v=1", "pegar.js?v=1", "descanso.js?v=2", "texto.js?v=1", "grupo", "grupo.js?v=1", "grupo.css?v=1", "plan-motor.js?v=1", "plan.js?v=4", "plan-salida.js?v=2", "plan.css?v=2", "carreras/", "carreras.js?v=2", "carreras.css?v=3", "puertos/", "puertos.js?v=1", "puertos.css?v=1", "puertos-datos.js?v=1", "logo.svg", "posts.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin || r.url.includes("/voz/")) return;   /* la voz del rodillo se baja a trozos */
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match(r, {ignoreSearch: true})))
  );
});
