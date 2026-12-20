/* ENDURACE LAB · Intervals.icu desde el navegador, con la clave que guardaste en Entrenos o en el Laboratorio.
   Tus actividades (todas las que tenga Intervals: Garmin, historial, otras apps) y, de cada una, sus series
   segundo a segundo, sus intervalos y el recorrido, para el calendario y la página del entreno.
   Nada de esto se guarda en ENDURACE LAB: se lee de Intervals cada vez y solo lo ves tú. */
(() => {
  const IV = "https://intervals.icu/api/v1", LSK = "endurace-intervals", MAXP = 1200;
  const clave = () => { try { return localStorage.getItem(LSK) || ""; } catch (e) { return ""; } };
  async function pedir(ruta) {
    const k = clave(); if (!k) throw "Conecta Intervals.icu en Entrenos → Mi reloj.";
    let r;
    try { r = await fetch(IV + ruta, { headers: { Authorization: "Basic " + btoa("API_KEY:" + k) } }); }
    catch (e) { throw "No he podido conectar con Intervals.icu. Revisa tu conexión e inténtalo de nuevo."; }
    if (r.status === 401 || r.status === 403) throw "Intervals.icu no acepta tu clave. Vuelve a conectarla en Entrenos → Mi reloj.";
    if (r.status === 404) return null;
    if (!r.ok) throw `Intervals.icu ha respondido con un error (${r.status}).`;
    return r.json();
  }
  /* Deporte de Intervals → el mismo nombre que usa Garmin en el resto de la web */
  const TIPOS = { Run: "RUNNING", TrailRun: "TRAIL_RUNNING", VirtualRun: "TREADMILL_RUNNING", Ride: "CYCLING", VirtualRide: "INDOOR_CYCLING", GravelRide: "GRAVEL_CYCLING", MountainBikeRide: "MOUNTAIN_BIKING", EBikeRide: "E_BIKE_FITNESS",
    Swim: "LAP_SWIMMING", OpenWaterSwim: "OPEN_WATER_SWIMMING", Walk: "WALKING", Hike: "HIKING", WeightTraining: "STRENGTH_TRAINING", Yoga: "YOGA", Rowing: "ROWING", Elliptical: "ELLIPTICAL", NordicSki: "CROSS_COUNTRY_SKIING", AlpineSki: "RESORT_SKIING" };
  const tipoG = t => TIPOS[t] || String(t || "OTHER").replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
  const n = v => v != null && v !== "" && isFinite(+v) ? +v : null;
  const iso = d => d.slice(0, 10);

  function aActividad(a) {
    if (!a || !a.id) return null;
    const seg = n(a.elapsed_time) || n(a.moving_time) || 0;
    return {
      summary_id: "iv:" + a.id, iv_id: String(a.id), origen: "intervals", user_id: null,
      fecha: iso(String(a.start_date_local || a.start_date || "")), inicio: a.start_date || null,
      deporte: tipoG(a.type), nombre: a.name || "", segundos: seg, movimiento: n(a.moving_time), metros: n(a.distance) ?? n(a.icu_distance) ?? 0,
      fc_media: n(a.average_heartrate) && Math.round(a.average_heartrate), fc_max: n(a.max_heartrate) && Math.round(a.max_heartrate),
      potencia: n(a.icu_average_watts ?? a.average_watts) && Math.round(a.icu_average_watts ?? a.average_watts), kcal: n(a.calories),
      desnivel: n(a.total_elevation_gain), desnivel_neg: n(a.total_elevation_loss), vel_media: n(a.average_speed), vel_max: n(a.max_speed),
      cad_media: n(a.average_cadence), dispositivo: a.device_name || null, carga: n(a.icu_training_load), fuente: a.source || "",
      vacia: !(a.moving_time || a.elapsed_time),
    };
  }

  /* Tus actividades entre dos fechas (AAAA-MM-DD) */
  async function actividades(desde, hasta) {
    const L = await pedir(`/athlete/0/activities?oldest=${desde}&newest=${hasta}`);
    return (Array.isArray(L) ? L : []).map(aActividad).filter(a => a && a.fecha && !a.vacia && a.segundos > 0);
  }
  async function actividad(id) { return aActividad(await pedir(`/activity/${encodeURIComponent(id)}`)); }

  /* Series, intervalos y recorrido de una actividad, con el mismo formato que el detalle de Garmin */
  async function detalle(id) {
    const tipos = "time,distance,heartrate,watts,velocity_smooth,altitude,cadence,temp,latlng";
    const [S, I] = await Promise.all([
      pedir(`/activity/${encodeURIComponent(id)}/streams?types=${tipos}`).catch(() => null),
      pedir(`/activity/${encodeURIComponent(id)}/intervals`).catch(() => null),
    ]);
    const por = {}; (Array.isArray(S) ? S : []).forEach(s => { if (s && s.type) por[s.type] = s; });
    const t = por.time && Array.isArray(por.time.data) ? por.time.data : null;
    if (!t || t.length < 5) return { series: null, vueltas: vueltasDe(I), ruta: null, temp_media: null };
    const paso = Math.max(1, Math.ceil(t.length / MAXP)), idx = t.map((_, i) => i).filter(i => i % paso === 0);
    const col = (k, dec) => { const d = por[k] && por[k].data; if (!Array.isArray(d)) return undefined; const v = idx.map(i => d[i] == null || !isFinite(+d[i]) ? null : +(+d[i]).toFixed(dec)); return v.some(x => x !== null) ? v : undefined; };
    const series = { t: idx.map(i => t[i] - t[0]) };
    [["d", "distance", 0], ["fc", "heartrate", 0], ["v", "velocity_smooth", 2], ["alt", "altitude", 1], ["pot", "watts", 0], ["cad", "cadence", 0], ["temp", "temp", 1]].forEach(([k, s, dec]) => { const v = col(s, dec); if (v) series[k] = v; });
    /* latlng: o pares [lat, lng] o dos listas (data = latitud, data2 = longitud) */
    let ruta = null; const ll = por.latlng;
    if (ll && Array.isArray(ll.data)) {
      const par = i => Array.isArray(ll.data[i]) ? ll.data[i] : [ll.data[i], ll.data2 ? ll.data2[i] : null];
      ruta = idx.map(par).filter(p => p && isFinite(+p[0]) && isFinite(+p[1]) && (+p[0] || +p[1])).map(p => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)]);
      if (ruta.length < 2) ruta = null;
    }
    const temps = (series.temp || []).filter(x => x != null);
    return { series, vueltas: vueltasDe(I), ruta, temp_media: temps.length ? +(temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : null };
  }
  function vueltasDe(I) {
    const L = I && Array.isArray(I.icu_intervals) ? I.icu_intervals : Array.isArray(I) ? I : [];
    const V = L.map(x => { const s = n(x.elapsed_time) || n(x.moving_time), m = n(x.distance); return s ? { s, m, fc: n(x.average_heartrate) && Math.round(x.average_heartrate), v: n(x.average_speed) || (m && s ? +(m / s).toFixed(2) : null), pot: n(x.average_watts) && Math.round(x.average_watts) } : null; }).filter(Boolean);
    return V.length > 1 ? V : null;
  }

  window.Intervals = { clave, actividades, actividad, detalle };
})();
