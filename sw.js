/* ENDURACE LAB · service worker.
   Estrategia "red primero": siempre sirve la versión más reciente y, si no hay conexión,
   usa la copia guardada. Así las calculadoras funcionan sin cobertura el día de la carrera. */
const CACHE = "endurace-v46";
const CORE = ["./", "laboratorio", "pro", "ig", "blog",
  "calculadora-ritmo-maraton", "calculadora-zonas-entrenamiento", "calculadora-nutricion-carrera", "cuenta-atras-carrera", "calculadora-ritmo-tiempo", "calculadora-vo2max", "calculadora-tiempo-triatlon", "entrenos",
  "style.css?v=8", "lab.css?v=25", "app.css?v=6", "app.js?v=9", "fx.js", "importar.js?v=2", "calc.js?v=5", "temporada.js?v=3", "diseno.css?v=4", "pagos.js", "logo.svg", "posts.json"];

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
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match(r, {ignoreSearch: true})))
  );
});
