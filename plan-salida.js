/* ENDURACE LAB · Llévate el plan sin reloj: archivo para el calendario del móvil (.ics) y PDF para imprimir.
   Todo se hace en el navegador, sin librerías ni servidores. plan.js lo carga solo cuando se pulsa uno de los botones
   y dice qué semanas van (s.va): 2 gratis, todas con LAB PRO. */
(() => {
  const WEB = "endurace-lab.com", ua = navigator.userAgent || "";
  const IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(ua);
  const APP = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|Snapchat/i.test(ua);   /* navegador metido dentro de otra app: no deja descargar */
  const hoy = () => window.PlanMotor.iso(new Date()), hm = window.PlanMotor.hm, r5 = window.PlanMotor.r5;
  const dia = f => new Date(f + "T12:00:00");
  const fecha = (f, o) => dia(f).toLocaleDateString("es-ES", o);
  const nombreArchivo = d => "plan-" + ((d.conf.n || d.plan.C.n).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "carrera");

  function descargar(blob, nombre) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  const dentroDeApp = () => "Estás dentro de otra app y desde aquí no se puede descargar. Abre el menú <b>⋯</b> de arriba, elige <b>«Abrir en el navegador»</b> y vuelve a pulsar: tu plan va en el enlace.";

  /* ---------- Calendario (.ics) ---------- */
  function ics(d) {
    if (APP) return dentroDeApp();
    const T = t => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"), F = f => f.replace(/-/g, "");
    /* Las líneas de un .ics no pueden pasar de 75 bytes */
    const dobla = l => { const out = []; let s = "", n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { out.push(s); s = " "; n = 1; } s += c; n += b; } out.push(s); return out.join("\r\n"); };
    const ahora = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", version = Math.floor(Date.now() / 6e4) - 28e6, h = hoy();
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ENDURACE LAB//Plan//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${T("Plan · " + (d.conf.n || d.plan.C.n))}`];
    let n = 0;
    d.semanas.filter(s => s.va).forEach(s => s.ses.filter(x => x.fecha >= h).forEach(x => {
      const carrera = x.que === "carrera", y = window.PlanMotor.masDias(x.fecha, 1); n++;
      const txt = [carrera ? "" : x.des, x.para ? x.para[1] : "", x.para ? x.para[2] : "", `Semana ${s.i + 1} de ${d.plan.N} · ${s.etiqueta}`, `https://www.${WEB}/entrenos#planes`].filter(Boolean).join("\n\n");
      L.push("BEGIN:VEVENT", `UID:${F(d.conf.f)}-${d.conf.k}-${s.i}-${x.rol}@${WEB}`, `DTSTAMP:${ahora}`, `SEQUENCE:${version}`, `DTSTART;VALUE=DATE:${F(x.fecha)}`, `DTEND;VALUE=DATE:${F(y)}`,
        `SUMMARY:${T(carrera ? "🏁 " + x.nombre : `${x.dep === "fza" ? "" : d.TIPO[x.dep] + " · "}${x.nombre}${/ min$|h( \d+)?$/.test(x.nombre) && x.dep !== "fza" ? "" : ` (${hm(x.min)})`}`)}`, `DESCRIPTION:${T(txt)}`, "TRANSP:TRANSPARENT", "END:VEVENT");
    }));
    L.push("END:VCALENDAR");
    descargar(new Blob([L.map(dobla).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }), nombreArchivo(d) + ".ics");
    return `<b>Descargado: ${n} sesiones.</b> ` + (IOS ? "Toca la flecha de descargas de Safari, abre el archivo y pulsa «Añadir todo»."
      : ANDROID ? "Ábrelo con tu app de calendario. Si tu móvil no te deja, hazlo en un ordenador: Google Calendar → Configuración → Importar."
      : "Ábrelo con tu calendario. En Google Calendar: Configuración → Importar y exportar.");
  }

  /* ---------- PDF ----------
     Lo justo para texto, líneas y rectángulos con las letras que trae cualquier lector (Helvetica). Medidas en puntos; A4. */
  const ANCHOS = {
    n: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    b: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584],
  };
  const OTROS = { "×": 584, "·": 278, "–": 556, "—": 1000, "«": 556, "»": 556, "…": 1000, "€": 556, "¿": 611, "¡": 333, "º": 365, "ª": 370, "’": 222 };
  /* Signos que no están en Latin-1 pero sí en la codificación del PDF; el resto se sustituye */
  const ANSI = { "–": 0x96, "—": 0x97, "…": 0x85, "€": 0x80, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94 }, CAMBIO = { "→": "a", "✓": "", "↗": "", "\u202f": " ", "\u00a0": " ", "≥": ">=", "≤": "<=", "🏁": "" };
  const limpia = t => [...String(t)].map(c => c in CAMBIO ? CAMBIO[c] : c.charCodeAt(0) > 255 && !(c in ANSI) ? "" : c).join("");
  const ancho = (t, tam, b) => [...limpia(t)].reduce((s, c) => s + (OTROS[c] ?? ANCHOS[b ? "b" : "n"][(c.normalize("NFD").charCodeAt(0) || 32) - 32] ?? 556), 0) * tam / 1000;
  function partir(t, max, tam, b) { const out = []; let l = ""; for (const p of limpia(t).split(" ")) { const n = l ? l + " " + p : p; if (ancho(n, tam, b) > max && l) { out.push(l); l = p; } else l = n; } if (l) out.push(l); return out; }

  class Pdf {
    constructor() { this.W = 595; this.H = 842; this.pags = []; }
    pagina() { this.o = []; this.pags.push(this.o); return this; }
    color(c) { return c.map(v => (v / 255).toFixed(3)).join(" "); }
    rect(x, y, w, h, c) { this.o.push(`${this.color(c)} rg ${x.toFixed(1)} ${(this.H - y - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`); }
    marco(x, y, w, h, c) { this.o.push(`${this.color(c)} RG .8 w ${x.toFixed(1)} ${(this.H - y - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`); }
    txt(x, y, t, tam, { b = false, c = [30, 30, 32], der = false } = {}) {
      t = limpia(t); if (der) x -= ancho(t, tam, b);
      const hex = [...t].map(ch => (ANSI[ch] || ch.charCodeAt(0)).toString(16).padStart(2, "0")).join("");
      this.o.push(`BT /${b ? "B" : "N"} ${tam} Tf ${this.color(c)} rg ${x.toFixed(1)} ${(this.H - y).toFixed(1)} Td <${hex}> Tj ET`);
    }
    blob(titulo) {
      const t16 = "FEFF" + [...titulo].map(c => c.charCodeAt(0).toString(16).padStart(4, "0")).join(""), objs = [], n = this.pags.length;
      objs.push("<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${this.pags.map((_, i) => `${6 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>", `<< /Title <${t16}> /Producer (ENDURACE LAB) >>`);
      this.pags.forEach((o, i) => { const s = o.join("\n"); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /N 3 0 R /B 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
      let f = "%PDF-1.4\n"; const pos = []; objs.forEach((o, i) => { pos.push(f.length); f += `${i + 1} 0 obj\n${o}\nendobj\n`; });
      const x = f.length; f += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF`;
      return new Blob([f], { type: "application/pdf" });   /* todo es ASCII: los textos van en hexadecimal */
    }
  }

  async function pdf(d) {
    if (APP) return dentroDeApp();
    const NAR = [232, 78, 20], GRIS = [110, 110, 114], SUAVE = [225, 225, 228], FASE = [[90, 113, 134], [94, 134, 163], [255, 122, 41], [47, 170, 98]], M = 42, p = new Pdf(), AN = p.W - 2 * M, { plan, conf } = d;
    let y = 0;
    const cabecera = primera => { p.pagina(); p.txt(M, 40, "ENDURACE", 11, { b: true }); p.txt(M + ancho("ENDURACE", 11, true), 40, "_LAB", 11, { b: true, c: NAR }); p.txt(p.W - M, 40, WEB, 9, { c: GRIS, der: true }); p.rect(M, 50, AN, 1.5, NAR); y = primera ? 86 : 74; };
    cabecera(true);
    const nom = partir(conf.n || plan.C.n, AN, 24, true).slice(0, 2); nom.forEach(l => { p.txt(M, y, l, 24, { b: true }); y += 28; });
    const f = fecha(conf.f, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    p.txt(M, y - 4, `${conf.n ? plan.C.n + " · " : ""}${conf.n ? f : f[0].toUpperCase() + f.slice(1)}`, 11, { c: GRIS }); y += 20;
    /* Resumen */
    const caja = [["Semanas", String(plan.N)], ["Por semana", `${hm(r5(plan.inicio))} a ${hm(r5(plan.pico))}`], ["Sesión más larga", hm(r5(plan.largo))], d.ritmo ? ["Ritmo de carrera", `${Math.floor(Math.round(d.ritmo) / 60)}:${String(Math.round(d.ritmo) % 60).padStart(2, "0")} /km`] : ["Sesiones", String(plan.total)]];
    caja.forEach(([k, v], i) => { const x = M + i * AN / 4; p.txt(x, y, k, 8.5, { c: GRIS }); p.txt(x, y + 17, v, 13, { b: true }); }); y += 40;
    /* Barras: una por semana */
    const mx = Math.max(...d.semanas.map(s => s.min - s.fuerza), 1), w = AN / plan.N, alto = 62; let fa = -1;
    d.semanas.forEach((s, i) => { const v = s.min - s.fuerza, hh = Math.max(2, v / mx * alto), c = FASE[s.fase].map(q => s.tipo === "descarga" ? Math.round(q + (255 - q) * .55) : q); p.rect(M + i * w + 1, y + alto - hh, w - 2, hh, c);
      if (s.fase !== fa) { fa = s.fase; const g = d.semanas.filter(z => z.fase === s.fase).length; if (g * w > ancho(window.PlanMotor.NFASE[s.fase], 7.5) + 3) p.txt(M + i * w + 1, y + alto + 11, window.PlanMotor.NFASE[s.fase], 7.5, { c: GRIS }); } });
    p.rect(M, y + alto, AN, .6, SUAVE); y += alto + 30;
    if (d.ritmos && d.ritmos.length) { p.txt(M, y, "Tus ritmos por km", 9, { b: true }); let x = M + 92; d.ritmos.forEach(([k, v]) => { p.txt(x, y, k, 9, { c: GRIS }); x += ancho(k, 9) + 4; p.txt(x, y, v, 9, { b: true }); x += ancho(v, 9, true) + 13; }); y += 24; }
    /* Semanas */
    d.semanas.filter(s => s.va).forEach(s => {
      const filas = s.ses.map(x => ({ x, des: x.que === "carrera" ? [] : partir(x.dep === "fza" ? "Ejercicios en " + WEB + "/fuerza" : x.des, AN - 150, 8).slice(0, 2) })), alt = 30 + filas.reduce((t, r) => t + 17 + r.des.length * 10, 0) + 8;
      if (y + Math.min(alt, 700) > p.H - 46) cabecera();
      p.rect(M, y - 11, 3, 15, FASE[s.fase]); p.txt(M + 10, y, `Semana ${s.i + 1}`, 11, { b: true }); p.txt(M + 14 + ancho(`Semana ${s.i + 1}`, 11, true), y, `${fecha(s.ini, { day: "numeric", month: "short" })} al ${fecha(s.fin, { day: "numeric", month: "short" })} · ${s.etiqueta}`, 9.5, { c: GRIS });
      p.txt(p.W - M, y, hm(r5(s.min - s.fuerza)), 11, { b: true, der: true }); y += 8; p.rect(M, y, AN, .6, SUAVE); y += 15;
      let ant = "";
      filas.forEach(({ x, des }) => {
        if (y > p.H - 60) cabecera();
        const car = x.que === "carrera"; if (!car) p.marco(M + 1, y - 7.5, 8, 8, [170, 170, 174]);
        if (ant !== x.fecha) p.txt(M + 16, y, fecha(x.fecha, { weekday: "short", day: "numeric" }).replace(",", "").replace(".", ""), 9.5, { b: true, c: car ? NAR : [30, 30, 32] }); ant = x.fecha;
        p.txt(M + 62, y, car ? x.nombre : `${plan.C.dep === "Tri" || x.dep === "fza" ? (x.dep === "fza" ? "" : d.TIPO[x.dep] + " · ") : ""}${x.nombre}`, 10, { b: x.clave, c: car ? NAR : [30, 30, 32] });
        if (!car) p.txt(p.W - M, y, hm(x.min), 9.5, { c: GRIS, der: true });
        des.forEach(l => { y += 10; p.txt(M + 62, y, l, 8, { c: GRIS }); }); y += 17;
      });
      y += 12;
    });
    /* Sin LAB PRO: cuánto queda y dónde está */
    const resto = d.semanas.filter(s => !s.va && s.fin >= hoy()).length;
    if (resto) {
      if (y > p.H - 140) cabecera();
      p.rect(M, y - 8, AN, 46, [253, 240, 234]); p.rect(M, y - 8, 3, 46, NAR);
      p.txt(M + 14, y + 10, resto === 1 ? "Queda 1 semana más" : `Quedan ${resto} semanas más`, 12, { b: true });
      p.txt(M + 14, y + 26, `Las ves todas en ${WEB}/entrenos. Con LAB PRO te llevas el plan entero.`, 9, { c: GRIS }); y += 62;
    }
    if (y > p.H - 70) cabecera();
    partir("Es una guía para personas sanas, no la supervisión de un entrenador. Si te duele algo al correr, para. Si tienes una lesión o una enfermedad, o llevas mucho sin hacer deporte, consulta antes con tu médico.", AN, 8).forEach(l => { p.txt(M, y, l, 8, { c: GRIS }); y += 11; });
    p.pags.forEach((o, i) => { p.o = o; p.txt(p.W - M, p.H - 24, `${i + 1} de ${p.pags.length}`, 8, { c: GRIS, der: true }); });
    const nombre = nombreArchivo(d) + ".pdf", b = p.blob("Plan " + (conf.n || plan.C.n)), arch = new File([b], nombre, { type: "application/pdf" });
    /* En el móvil, el menú de compartir deja guardarlo, imprimirlo o mandarlo por WhatsApp */
    if ((IOS || ANDROID) && navigator.canShare && navigator.canShare({ files: [arch] })) { try { await navigator.share({ files: [arch] }); return ""; } catch (e) { if (e && e.name === "AbortError") return ""; } }
    descargar(b, nombre); return "<b>Descargado.</b> Tienes una casilla por sesión para ir marcando.";
  }
  window.PlanSalida = { ics, pdf, APP };
})();
