/* ENDURACE LAB · Lee un entreno escrito («15' suave + 6x1000 a 4:15 rec 2' + 10' calma») y lo convierte en los pasos del editor.
   Son reglas, no IA, y todo pasa en el navegador: el texto no sale del móvil. Entiende español e inglés; no enseña ningún texto propio, por eso no se traduce.
   EntrenoTexto.leer(texto, ctx) → [{ dep, duda, titulo, fecha, pasos, avisos: ["sinrec", …], fuera: ["línea que no he usado"] }]
   ctx: { dep, hoy: "2027-01-04", ftp, ritmo(dep, clave) → s, ritmoDist(m) → s/km }.  Pruebas: ~/endurace_taller/pega/pruebas.js */
(() => {
  const P = (tipo, dt, dv, tt, ta, tb = "") => ({ k: "paso", tipo, dt, dv, tt, ta: String(ta), tb: String(tb) });
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const quita = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  /* ---------- 1. Limpiar ---------- */
  const PAL = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10 };
  const UNI = "(?:min|seg|hora|km|kilom|metros|serie|repet|bloque|veces|vuelta|ronda|recta|progres|sprint|cuesta|hour|sec|set|rep|times|round|mile|milla)";
  function limpia(l) {
    let s = l.slice(0, 1500).replace(/\d{7,}/g, " ").replace(/[\u2018\u2019\u00b4`\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').replace(/''/g, '"').replace(/[\u2013\u2014\u2212]/g, "-").replace(/[\u00d7\u2715\u2716]/g, "x").replace(/(\d)\s*\*\s*(\d)/g, "$1x$2")
      .replace(/[*_#>`~]+/g, " ").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{20E3}\u{200D}]/gu, " ").replace(/\u2192/g, " + ").replace(/\u00a0/g, " ");
    s = quita(s).toLowerCase().replace(/[{}]/g, " ").replace(/~|\baprox(?:imadamente)?\b\.?|\bapprox\.?|\bunos\b|\bunas\b/g, " ")
      .replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2").replace(/(\d),(\d{3})(?=\s*m)/g, "$1$2").replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2");
    s = s.replace(/tres cuartos de hora/g, "45 min").replace(/\bmedia hora\b|\bhalf an hour\b/g, "30 min").replace(/\bmedio minuto\b/g, "30 seg").replace(/\bmedio (?:km|kilometro)\b/g, "500 metros").replace(/\bminuto y medio\b/g, "min 30 seg");
    s = s.replace(new RegExp(`\\b(${Object.keys(PAL).join("|")})\\s+(?=${UNI})`, "g"), (_, w) => PAL[w] + " ");
    return s.replace(/\s+/g, " ").trim();
  }

  /* ---------- 2. Cantidades: {t seg} {d m} {m ¿metros o minutos?} {c m:ss} {p ritmo} {e tiempo de la serie} {z zona} {x veces}… ---------- */
  const T = "(\\d{1,2})(?::|'|\\.)(\\d{2})(?!\\d)\"?", N = "(\\d+(?:\\.\\d+)?)", A = "\\s*(?:-|a|y|o|to)\\s*";
  const seg = (a, b) => +a * 60 + +b, re = (x, f = "g") => new RegExp(x, f), media = (a, b, r) => Math.round((+a + +b) / 2 / r) * r;
  const MIN = "(?:'(?!')|\\s*min(?:uto|ute)?s?\\b)", SEG = "(?:\"|\\s*(?:s|sg|segs?|segundos?|secs?|seconds?)\\b)", HOR = "\\s*(?:h|hrs?|horas?|hours?)\\b";
  function marca(s, dep) {
    const swim = dep === "Swim", r = (x, f) => { s = s.replace(re(x), f); };
    /* «20 a 120 %» o «15 a 250 w»: no es un rango, son los minutos y luego la intensidad */
    const rango = (k, a, b) => b && (+a < 40 || +a < b * .45) ? ` ${a} {${k}${b}} ` : ` {${k}${a}${b ? "-" + b : ""}} `;
    r("\\b(\\d{2})[\"s]?\\s*/\\s*(\\d{2})[\"s]?\\s*x\\s*(\\d{1,2})\\b", " {x$3} ({t$1} / {t$2}) ");
    const total = /^[^:]*\d\s*(?:km|k)\b[^:]*:(?!\d)/.test(s);
    r("(\\d|\\))\\s*x\\s*(?=[\\d(])", "$1 x "); r("\\bx\\s*(\\d{1,2})\\s*(?:veces|series|reps?|times)?\\s*\\.?$", " {y$1}"); r("\\b(\\d{1,2})\\s+de\\s+(?=\\d{3,4}(?:\\s*m|\\b)(?!\\s*(?:w|vat|kcal)))", "$1 x "); r("\\br\\s*[:=/.]?\\s*(?=\\d)", " rec ");
    const rit = (a, b, u) => { const k = /^1/.test(u) ? "s" : "p", m = /^mi/.test(u) ? 1.609 : 1; return ` {${k}${Math.round(a / m)}${b ? "-" + Math.round(b / m) : ""}} `; }, POR = "\\s*(?:min(?:utos?)?)?\\s*(?:/|por|per|el|al)\\s*(?:cada\\s*)?(km|k\\b|kilometro|100\\s*(?:metros|m\\b)?|milla|mile|mi\\b)";
    r(`${N}(?:${A}${N})?\\s*(?:km\\/h|kmh|kph)\\b`, " ");
    r(`${T}${A}${T}${POR}`, (_, a, b, c, d, u) => rit(seg(a, b), seg(c, d), u)); r(`${T}${POR}`, (_, a, b, u) => rit(seg(a, b), 0, u));
    r(`\\b(\\d)\\s*-\\s*(\\d)\\s*(?:'|min)\\s*(?:/|por)\\s*(km)`, (_, a, b, u) => rit(a * 60, b * 60, u)); r(`\\b(\\d{1,2})\\s*(?:'|min(?:utos)?)\\s*(?:/|por|el)\\s*(km|100\\s*m?)`, (_, a, u) => rit(a * 60, 0, u));
    r(`\\ben\\s+(\\d{1,2})(?::|')(\\d{2})(?!\\d)"?(?!${HOR})`, (_, a, b) => ` {e${seg(a, b)}} `); r(`\\ben\\s+(\\d{2,3})${SEG}`, (_, a) => ` {e${a}} `);
    const EN = "(?:@|\\ba\\s+ritmo\\s+de|\\bal?\\s+ritmo|\\britmo(?:\\s+de)?|\\bentre|\\bat|\\bpace|\\ba|\\bde)\\s*:?\\s*", NOH = `(?!\\d|${HOR}|${MIN}|\\s*(?:km|k|m|x)\\b)`;
    r(`${EN}${T}${A}${T}${NOH}`, (m, a, b, c, d) => /^de/.test(m) ? m : ` {p${seg(a, b)}-${seg(c, d)}} `);
    r(`${EN}${T}${NOH}`, (m, a, b) => /^de/.test(m) ? m : ` {p${seg(a, b)}} `); r(`${T}\\s*-\\s*${T}`, (_, a, b, c, d) => ` {p${seg(a, b)}-${seg(c, d)}} `);
    r(`${N}(?:${A}${N})?\\s*%\\s*(?:(?:de|del|of)\\s+)?(?:(?:la|tu|el|your)\\s+)?(ftp|umbral|fc\\s*max\\w*|fcm|fc|frecuencia(?:\\s+cardiaca)?(?:\\s+max\\w*)?|pulso(?:\\s+max\\w*)?|pulsaciones|hr\\s*max|max\\s*hr|hr)?`, (_, a, b, q) => rango(!q ? "o" : /^(ftp|umb)/.test(q) ? "f" : "h", a, b));
    r(`\\b(\\d{2,4})(?:\\s*(?:-|a|y|/)\\s*(\\d{2,4}))?\\s*(?:w|watts?|vatios)\\b`, (_, a, b) => rango("w", a, b));
    r(`\\b(\\d{2,3})(?:\\s*(?:-|a|y|/)\\s*(\\d{2,3}))?\\s*(?:ppm|bpm|lpm|pulsaciones|latidos)\\b`, (_, a, b) => rango("b", a, b));
    r("(?:cadencia\\s*(?:de|a)?\\s*)?\\b\\d{2,3}(?:\\s*(?:-|a|/)\\s*\\d{2,3})?\\s*rpm\\b|\\bcadencia\\s*:?\\s*\\d{2,3}(?:\\s*-\\s*\\d{2,3})?", m => !dep && /rpm/.test(m) ? " rpm " : " ");
    r(`\\b(?:rpe|esfuerzo|borg)\\s*:?\\s*(?:de\\s*)?${N}(?:\\s*(?:-|a)\\s*${N})?(?:\\s*(?:\\/|de|sobre)\\s*10\\b)?(?!${MIN}|\\s*km)`, (_, a, b) => ` {r${b ? (+a + +b) / 2 : a}} `); r(`\\b(\\d{1,2})(?:\\s*-\\s*(\\d{1,2}))?\\s*(?:\\/|sobre)\\s*10\\b(?!\\d|')`, (_, a, b) => ` {r${b ? (+a + +b) / 2 : a}} `);
    r(`\\b(?:zona|zone|z)s?\\s*-?\\s*([1-7])(?:(?:\\s*[-/]\\s*|\\s+(?:a|y|o|to)\\s+(?=z))(?:zona\\s*|zone\\s*|z)?([1-7])(?!\\d|\\s*(?:x|'|"|min|seg|km|h\\b|m\\b|series|veces|rep|bloq|hora)))?(?![\\dx])(?:\\s*(?:de\\s+|en\\s+)?(fc|pulso|hr|frecuencia\\w*|ritmo|pace|potencia|power))?`, (_, a, b, q) => ` {z${!q ? "" : /^(r|pa)/.test(q) ? "r" : /^po/.test(q) ? "w" : "h"}${b ? Math.max(a, Math.min(2, b)) : a}} `);
    /* ritmo de una distancia: «a ritmo de 10K» */
    r(`\\b(\\d+(?:\\.\\d+)?)\\s*(?:-|a|o|to)\\s*(\\d+(?:\\.\\d+)?)\\s*(?:km|kms|k|kilometros)\\b`, (_, a, b) => ` {d${media(a, b, .5) * 1000}} `);
    r("\\b(?:ritmo|rit\\.?|pace|race pace|esfuerzo|intensidad)\\s*(?:de\\s*)?(?:(?:tu|mi|la|un|una)\\s+)?(?:(?:carrera|competicion)\\s*(?:de\\s*)?)?(5|10|15|21|42)\\s*(?:k|km|kms|kilometros)?\\b(?!\\s*x|:|\\s*min|')|(?:@|\\bat|\\ba)\\s*(?:ritmo\\s*)?(5|10|15|21|42)\\s*k(?:m)?\\b(?:\\s*(?:pace|effort))?|\\b(5|10|15|21|42)\\s*k\\s*(?:race\\s*)?(?:pace|effort)", (_, a, b, c) => ` {k${a || b || c}} `);
    r("\\b(?:ritmo\\s*(?:de\\s*)?)?(?:media maraton|medio maraton|half marathon|21k|hmp)\\b", " {k21} "); r("\\b(?:ritmo\\s*(?:de\\s*)?)(?:maraton|marathon)\\b|\\bmarathon pace\\b|\\ba ritmo rm\\b|\\brm\\b|\\bmp\\b", " {k42} ");
    /* escaleras: 1'-2'-3'-2'-1' · 200-400-600-400-200 */
    r(`\\b\\d{1,2}(?:'|\\s*min)?(?:\\s*[-/]\\s*\\d{1,2}(?:'|\\s*min)?){1,}\\s*[-/]\\s*\\d{1,2}(?:'(?!')|\\s*min(?:utos?|s)?\\b)`, m => ` {l${m.match(/\d+/g).map(x => x * 60).join("_")}} `);
    r("\\b\\d{2,4}(?:\\s*(?:metros|mts?|m)\\b)?(?:\\s*[-/+]\\s*\\d{2,4}(?:\\s*(?:metros|mts?|m)\\b)?){2,}(?![\\d'\":.]|\\s*(?:x|min|km|w))", m => ` {n${m.match(/\d+/g).join("_")}} `);
    /* tiempos */
    r(`\\b(\\d+)${HOR}\\s*(?:y\\s*)?(media|cuarto)`, (_, a, b) => ` {t${a * 3600 + (b === "media" ? 1800 : 900)}} `); r("\\b(\\d+)\\s*h\\s*(\\d{2})(?!\\d|\\s*x|:)(?:\\s*(?:min\\w*|m\\b|'))?", (_, a, b) => ` {t${a * 3600 + b * 60}} `);
    r(`\\b(\\d+)${HOR}\\s*(?:y\\s*)?(\\d{1,2})${MIN}`, (_, a, b) => ` {t${a * 3600 + b * 60}} `); r("\\b(\\d{1,2}):(\\d{2}):(\\d{2})\\b", (_, a, b, c) => ` {t${a * 3600 + b * 60 + +c}} `); r(`\\b(\\d{1,2}):(\\d{2})${HOR}`, (_, a, b) => ` {t${a * 3600 + b * 60}} `);
    r(`\\b${N}(?:${A}${N})?${HOR}`, (_, a, b) => ` {t${Math.round((b ? (+a + +b) / 2 : a) * 3600)}} `);
    r("\\b(\\d{1,3})'\\s?(\\d{2})(?!\\d|\\s*(?:x|'|min|km|m\\b|series|rep))\"?", (_, a, b) => ` {t${seg(a, b)}} `); r(`\\b(\\d{1,3})\\s*min(?:utos?|utes?|s)?\\.?\\s*(?:y\\s*)?(\\d{1,2})${SEG}`, (_, a, b) => ` {t${seg(a, b)}} `);
    r(`\\b(\\d{1,3})${MIN}\\s*y\\s*medio`, (_, a) => ` {t${a * 60 + 30}} `); r(`\\b${N}'?${A}${N}${MIN}`, (_, a, b) => ` {t${b >= 5 ? media(a, b, 1) * 60 : Math.round((+a + +b) * 30)}} `); r(`\\b${N}${MIN}`, (_, a) => ` {t${Math.round(a * 60)}} `);
    r(`\\b${N}"?${A}${N}${SEG}`, (_, a, b) => ` {t${media(a, b, 5)}} `); r(`\\b(\\d{1,3})${SEG}`, (_, a) => ` {t${a}} `);
    /* distancias */
    r(`\\b${N}\\s*(?:km|kms|kilometros?|k)\\b`, (_, a) => ` {d${Math.round(a * 1000)}} `); r(`\\b${N}\\s*(?:millas?|miles?|mi)\\b`, (_, a) => ` {d${Math.round(a * 1609)}} `); r("\\b(\\d+)\\s*(?:largos?|lengths?)\\b", (_, a) => ` {d${a * 25}} `);
    r("\\b(\\d+)\\s*(?:metros?|mts?|mtrs?|meters?)\\b", (_, a) => ` {d${a}} `); r("\\b(\\d+)\\s*m\\b\\.?", (_, a) => ` {m${a}} `); r("\\b(\\d{1,2}):(\\d{2})\\b", (_, a, b) => ` {c${seg(a, b)}} `);
    /* repeticiones */
    r("\\{t(\\d+)\\}\\s*/\\s*\\{t(\\d+)\\}\\s*x\\s*(\\d{1,2})\\b", " {x$3} ({t$1} / {t$2}) ");
    r("\\b(\\d{1,2})\\s*x\\s*", (_, a) => ` {x${a}} `); r("\\)\\s*x\\s*(\\d{1,2})\\b", (_, a) => `) {y${a}} `);
    r("\\b(\\d{1,2})\\s*(rectas|progresivos|progresiones|aceleraciones|strides|sprints?|esprints?|cuestas|hills?)\\s*(?:de|of)?\\s*", (m, a, b, i, t) => /\{x\d+\}\s*$/.test(t.slice(0, i)) ? m : ` {x${a}} ${b} `);
    r("\\b(?:repetir|repite|repeat|x)?\\s*(\\d{1,2})\\s*(?:series|serie|repeticiones|repeticion|reps?|repes|intervalos|rondas|bloques|bloque|tandas|sets?|veces|vez|times|rounds|repeats|vueltas)(?=[\\s:.,)]|$)\\s*(?:de\\b|of\\b)?\\s*", (_, a) => ` {x${a}} `); r("\\b(?:repetir|repite|repeat)\\s*x?\\s*(\\d{1,2})\\b", (_, a) => ` {x${a}} `);
    r("(\\{x\\d+\\})\\s*(\\d{1,2})\\s*\\/\\s*(\\d{1,2})(?![\\d.:'])", (_, x, a, b) => `${x} {t${a * (a >= 15 ? 1 : 60)}} / {t${b * (a >= 15 ? 1 : 60)}} `);
    r("(\\{x\\d+\\})\\s*(\\d{1,5})(?![\\d.:'])", (_, x, a) => `${x} ${swim || a >= 50 ? `{d${a}}` : `{t${a * 60}} {?}`} `);
    /* recuperación: r2', R: 90, desc 20, c/1:45 */
    r("\\b(?:rec(?:up\\w*|overy|\\.)?|descans\\w*|desc\\.?|pausas?|rest(?:ing)?|entre series de)(?=\\W|$)", " rec "); r("(?:\\bde\\s+)?\\b(?:entre\\s+(?:las\\s+|los\\s+|cada\\s+)?(series?|bloques?|repeticiones|repeticion|repes|intervalos|medias|ellas|ellos)|between(?:\\s+(?:reps|sets|each|intervals))?)\\b", (_, a) => /^(serie|bloq)/.test(a || "") ? " rec bloque " : " rec ");
    r("\\brec\\s*(?:de\\s*)?[:=]?\\s*(\\d{1,3})(?![\\d.:'\"x])", (_, a) => !swim && a >= 100 && a % 100 === 0 ? ` rec {d${a}} ` : ` rec {t${swim || a > 5 ? a : a * 60}} `); r("(?:\\bc\\s*/|\\bcada|\\bsaliendo\\s*(?:a|cada|en)?|\\bevery)\\s*\\{[tc](\\d+)\\}", (_, a) => ` {i${a}} `);
    r("(\\{[dm]\\d+\\})\\s+(?:en|in)\\s+\\{[tc](\\d+)\\}", (_, d, a) => `${d} {e${a}} `);
    if (dep !== "Ride" && !swim) r("\\ba\\s+([3-7])([0-5]\\d)(?=\\s*(?:$|[,;.)]|rec\\b|con\\b|y\\b|\\+))", (_, a, b) => ` {p${seg(a, b)}} `);
    /* números sin unidad: metros si son redondos y grandes; si van con «suave», «fuerte»…, minutos (o km si el total va en km) */
    if (dep !== "Ride") r("(^|[\\s+,;:(])(\\d{2,5})(?=\\s|$|[+,;).])", (m, a, b) => b % (swim ? 25 : 50) || (!swim && b < 100) || b > 42000 ? m : `${a}{d${b}}`);
    if (!swim) r("(^|[\\s+,;:(])(\\d{1,2})\\s+(?=(?:de\\s+|muy\\s+|en\\s+|a\\s+)?(?:suave|facil|trot|easy|tranquil|comod|fuerte|rapid|calent|enfri|calma|soltar|umbral|\\{[pfwz]))", (m, a, b) => `${a}{${total ? "d" + b * 1000 : "t" + b * 60}} ${total ? "" : "{?}"} `);
    if (dep !== "Ride") r("(\\{[dm]\\d+\\}[,\\s(]*)\\{c(\\d+)\\}", (_, a, b) => `${a}{${b > 900 ? "e" : "p"}${b}}`);
    return s.replace(/\s+/g, " ").trim();
  }

  /* ---------- 3. Palabras ---------- */
  const CAL = /\bcalent|\bwarm|\bwu\b|\bactivacion\b/, CALMA = /vuelta a la calma|\benfri|\bcalma\b|\bcool|\bcd\b|\bsoltar\b/, REC = /\brec\b/, PRIN = /\b(parte|bloque|trabajo|serie)s?\s+(principal|central|especific\w*)|\bprincipal\b|\bmain\b|\bseries\b/;
  const FUERZA = /sentadilla|zancadas?\b|plancha|abdominal|gluteo|peso muerto|flexiones|\bcore\b|squat|lunge|plank|gemelos|dominadas|movilidad|estiramiento|estirar|mobility|stretch|foam|pilates|yoga|pesas|gimnasio|\bfuerza\b(?!\s*(?:en|sobre)\s*(?:la\s*)?bici)/;
  const NOTA = /hidrat|\bbebe\b|\bcome\b|\bgel(?:es)?\b|\bduerme|\btotal\b|\bduracion\b|\bvolumen\b|\bkcal\b|\btss\b|\bobjetivo\b|\bconsejo|\bestimad|\bdistancia\s*:|\bgramos\b|\bcarbohidrat|\bdorm|\bdormi/;
  const ANDAR = /\bandando\b|\bandar\b|\bcamin|\bwalk/, TROTAR = /\bcorr(?:er|iendo|e)\b|\btrot|\brun/;
  const SUAVE = /suave|facil|comod|tranquil|trot|rodaje|rodar|easy|regenerat|conversa|relaja|jog|slow|\blento|soltar|recupera|\brec\b/;
  const VOC = {
    Run: [["R", /sprint|a tope|maxim|all.?out|\brectas?\b|progresivos|progresiones|aceleracion|strides|velocidad/], ["I", /vo2|fuerte|rapid|intens|\bdur[oa]\b|\bhard|\bfast/], ["I", /cuestas?|hills?|\btest\b/, 1], ["T", /umbral|threshold|\btempo\b|controlad/], ["M", /moderad|\bmedio\b|\bviv[oa]s?\b|alegre|steady|maraton|marathon/], ["E", SUAVE], ["E", /aerobic|resistencia/]],
    Ride: [["150", /sprint|a tope|maxim|all.?out/], ["110-120", /vo2|fuerte|\bdur[oa]\b|intens|\bhard|\bfast|rapid/], ["88-93", /sweet\s*spot|\bsst\b/], ["95-100", /umbral|threshold|\bftp\b/], ["76-85", /\btempo\b|moderad|\bmedio\b|half|ironman/], ["z1", /recupera|\brec\b|muy suave|soltar|regenerat/], ["z2", SUAVE], ["z2", /aerobic|resistencia|endurance|fondo/]],
    Swim: [["V", /sprint|a tope|maxim|all.?out|velocidad/], ["F", /rapid|fuerte|\bdur[oa]\b|\bhard|\bfast|intens/], ["C", /\bcss\b|\ba3\b|\baei\b|umbral|threshold|ritmo de (?:carrera|competicion|triatlon)/], ["A", /aerobic|moderad|comod|\bmedio\b|steady|resistencia|\ba2\b|\baem\b/], ["S", SUAVE], ["S", /\ba1\b|\bael\b/]],
  };
  const TEC = /tecnica|drill|\bpull\b|\bpies\b|patada|\bpalas\b|punto muerto|\bkick|ejercicios?\b|\bcatch\b/;
  const PIS = { Swim: /aguas abiertas|open water|neopreno|\{d(?:25|50|75|100)\}\s*\{i|nata|\bnad|piscina|crol|\bswim|\bpool|\bcss\b|largos|brazada|\bpull\b|\bpalas\b|\{s\d/g, Ride: /\brpm\b|\bbici|cicl|rodillo|\bftp\b|\{[fw]\d|pedal|\bbike|\bride\b|cycling|sweet|\bpuerto\b|\brueda\b/g, Run: /\bcorr[ei]|\bcarrera\b|\btrot|\brodaje|\{p(?:1[5-9]|[2-9]\d)\d|\{k\d|\brun|\bjog|\bpista\b|\bandando|\bcamin|\brectas\b|zapatill/g };
  const FIJO = { Swim: /aguas abiertas|\bnatacion|\bnadar|\bnado\b|\bswim|\bpiscina/, Ride: /\bbici|\brodillo|\bciclismo|\bbike|\bcycling/, Run: /\bcorrer|\bcorriendo|\bcarrera a pie|\brunning|\brun\b|\bcarrera\s*:/ };
  const deporte = s => { let m = 0, d = ""; for (const k of ["Run", "Ride", "Swim"]) { const n = (s.match(PIS[k]) || []).length; if (n > m) { m = n; d = k; } } return d; };
  const fijo = s => { const L = Object.keys(FIJO).filter(k => FIJO[k].test(s)); return L.length === 1 ? L[0] : ""; };

  /* ---------- 4. De un trozo a un paso ---------- */
  const Q = /\{([tdmcln])([\d._-]+)\}/g, CANT = /\{[tdmcln][\d._-]+\}/;
  const cant = s => { const L = []; let m; Q.lastIndex = 0; while ((m = Q.exec(s))) L.push({ k: m[1], v: m[2], i: m.index, f: m.index + m[0].length }); return L; };
  const tok = (s, k) => { const m = s.match(re(`\\{${k}([\\d.]+)(?:-([\\d.]+))?\\}`, "")); return m && [+m[1], m[2] ? +m[2] : 0]; };
  function hacer(C) {
    const { ctx, dep, av } = C, swim = dep === "Swim", ride = dep === "Ride";
    const zona = (z, max = 5) => Math.max(1, Math.min(max, z));
    /* objetivo que dice el texto, o null */
    function objetivo(s, dv, dt) {
      let x; const et = s.match(/^[^{:]*:\s*(.*\{.*)$/); if (et && (x = objetivo(et[1], dv, dt))) return x;
      const ritx = (a, b) => ["ritx", mmss(a), b && b !== a ? mmss(b) : ""];
      if (!ride && (x = tok(s, "s"))) return swim ? ritx(...x) : null;
      if (!ride && (x = tok(s, "p"))) {
        let [a, b] = x;
        if (swim ? dt === "dist" && dv !== 100 && a > 150 : a < 150 && dt === "dist") { const k = (swim ? 100 : 1000) / dv; a *= k; b *= k; }   /* «400 a 1:30» es el tiempo de la serie, no el ritmo por km */
        if (swim ? a >= 50 && a <= 300 : a >= 140 && a <= 900) return ritx(a, b);
      }
      if (!ride && (x = tok(s, "e")) && dt === "dist") return ritx(x[0] / dv * (swim ? 100 : 1000), 0);
      if ((x = tok(s, "w"))) { if (!ctx.ftp) { av.add("ftp"); } else return ["ftp", Math.round(x[0] / ctx.ftp * 100), x[1] ? Math.round(x[1] / ctx.ftp * 100) : ""]; }
      if ((x = tok(s, "f") || (ride && tok(s, "o")))) return ride ? ["ftp", Math.round(x[0]), x[1] ? Math.round(x[1]) : ""] : null;
      if ((x = tok(s, "zh"))) return ["zhr", zona(x[0])]; if ((x = tok(s, "zw"))) return ride ? ["zw", zona(x[0], 7)] : ["zhr", zona(x[0])]; if ((x = tok(s, "zr"))) return ride ? ["zw", x[0]] : ["zr", zona(x[0])];
      if ((x = tok(s, "z"))) return ride ? ["zw", zona(x[0], 7)] : swim ? ["zr", zona(x[0])] : ["zhr", zona(x[0])];
      if ((x = tok(s, "h"))) { const h = x[1] ? (x[0] + x[1]) / 2 : x[0]; return swim ? null : ["zhr", h < 60 ? 1 : h < 70 ? 2 : h < 80 ? 3 : h < 90 ? 4 : 5]; }
      if ((x = tok(s, "k")) && dep === "Run") { const k = x[0], r = k !== 42 && k !== 5 && ctx.ritmoDist && ctx.ritmoDist(k === 21 ? 21097 : k * 1000); return r ? ritx(r, 0) : ["rit", k === 5 ? "I" : k === 42 ? "M" : "T"]; }
      if ((x = tok(s, "r"))) { const v = x[0]; return ride ? (v <= 2 ? ["zw", 1] : v <= 4.5 ? ["zw", 2] : v <= 6.5 ? ["ftp", 76, 85] : v <= 8 ? ["ftp", 95, 100] : v < 10 ? ["ftp", 110, 120] : ["ftp", 150]) : ["rit", swim ? (v <= 4.5 ? "S" : v <= 6.5 ? "A" : v <= 8 ? "C" : v < 10 ? "F" : "V") : v <= 4.5 ? "E" : v <= 6.5 ? "M" : v < 8 ? "T" : v < 10 ? "I" : "R"]; }
      if (tok(s, "b")) av.add("ppm");
      let mejor = null, pos = 1e9; VOC[dep].forEach(([k, r, floja]) => { const m = s.match(r); if (m && !floja && m.index < pos) { pos = m.index; mejor = k; } }); if (mejor === null) VOC[dep].forEach(([k, r, floja]) => { if (floja && r.test(s)) mejor = k; });
      return mejor === null ? null : !ride ? ["rit", mejor] : /^z/.test(mejor) ? ["zw", mejor[1]] : ["ftp", ...mejor.split("-")];
    }
    const llano = (o, tipo) => o || (ride ? ["zw", tipo === "rec" || tipo === "calma" ? 1 : 2] : ["rit", swim ? (tipo === "rodaje" ? "A" : "S") : "E"]);
    /* sin ritmo escrito: el normal para una serie de esa duración, y se avisa */
    function porDefecto(dv, dt) {
      const s = dt === "time" ? dv : swim ? dv * 1.4 : ride ? dv / 9 : dv * .27;
      return ride ? (s <= 45 ? ["ftp", 150] : s <= 300 ? ["ftp", 110, 120] : ["ftp", 95, 100]) : swim ? ["rit", dv <= 50 && dt === "dist" ? "F" : "C"] : ["rit", s <= 110 ? "R" : s <= 420 ? "I" : "T"];
    }
    function medida(q, en, s) {
      let v = +q.v;
      if (q.k === "t") return ["time", v]; if (q.k === "d") return ["dist", v];
      if (q.k === "c") { if (!en && !swim && v < 600 && !/\{[pe]/.test(s)) { av.add("horas"); return ["time", v * 60]; } return ["time", v]; }
      return swim || (!ride && (en ? v >= 25 : v > 90)) ? ["dist", v] : ["time", v * 60];   /* «10m» suelto son minutos; «6x80m», metros */
    }
    /* s: un trozo con una cantidad. en: dentro de una repetición. pide: tipo obligado */
    function paso(s, q, en, secc, pide) {
      const [dt, v] = medida(q, en, s), dv = Math.round(v); if (!(dt === "time" ? dv >= 5 && dv <= 43200 : dv >= 10 && dv <= 300000)) return null;
      const anda = dep === "Run" && ANDAR.test(s), o = objetivo(s, dv, dt), tipo = pide || (CAL.test(s) ? "cal" : CALMA.test(s) ? "calma" : REC.test(s) ? "rec" : anda ? "andar" : swim && TEC.test(s) ? "tec" : secc || "");
      if (tipo === "rec" && swim && dt === "time") return P("rec", "time", dv, "zr", 1);
      if (anda) return { ...P(tipo === "rec" ? "rec" : "andar", dt, dv, "zhr", 1), pie: 1 };
      if (/^(cal|calma|rec|tec)$/.test(tipo)) return { ...(o ? {} : { lib: 1 }), ...P(tipo, dt, dv, ...llano(tipo === "tec" && o && o[1] !== "S" && !/\{/.test(s.replace(Q, "")) ? null : o, tipo)) };
      if (o) { const facil = (o[0] === "rit" && /^[ESA]$/.test(o[1])) || (/^z/.test(o[0]) && +o[1] <= 2); return P(facil || (!en && !/\{[pefwz]/.test(s) && o[1] === "M") ? "rodaje" : "trab", dt, dv, ...o); }
      return en ? { ...P("trab", dt, dv, ...porDefecto(dv, dt)), def: 1 } : { ...P("rodaje", dt, dv, ...llano(null, "rodaje")), lib: 1 };
    }
    const facil = p => (p.tt === "rit" && /^[ES]$/.test(p.ta)) || (p.tt === "zw" && +p.ta <= 2) || (p.tt === "zhr" && +p.ta <= 2) || p.tt === "zr" && +p.ta <= 1;
    const CORTE = /[,;/+(]|-(?=[^{}]*(?:\{|$))|\bbajando\b|\bvolviendo\b|\bcon\b|\bwith\b|\brec\b|\by\b|\btrot|\bjog|\bseguid|\bmas\b/;
    /* Lo que va detrás de «6 x»: la serie, su descanso y lo que haya */
    function cuerpo(rest, secc) {
      const L = cant(rest); if (!L.length) return null; const segm = [];
      L.forEach((q, k) => { let ini = k ? q.i : 0; if (k) { const ant = L[k - 1].f, m = rest.slice(ant, q.i).match(CORTE); if (m) ini = ant + m.index; } segm.push([ini, q]); });
      const tx = segm.map(([i], k) => rest.slice(i, k < segm.length - 1 ? segm[k + 1][0] : undefined));
      /* «con 2' de rec a 4:15»: el ritmo es de la serie */
      if (tx.length > 1 && REC.test(tx[1]) && !objetivo(tx[0], 1000, "dist")) { const m = tx[1].match(/\{[pefw][\d.-]+\}/); if (m) { tx[0] += " " + m[0]; tx[1] = tx[1].replace(m[0], ""); } }
      const out = []; let reca = false;
      segm.forEach(([, q], k) => {
        const s = tx[k];
        if (q.k === "l" || q.k === "n") { q.v.split("_").forEach(v => { const p = paso(s, { k: q.k === "l" ? "t" : "d", v }, true, "", secc === "cal" ? null : null); if (p) out.push(p); }); return; }
        const rec = k && REC.test(s); if (rec && reca) return;
        const p = paso(s, q, true, "", rec ? "rec" : ""); if (!p) return;
        if (k && !rec && (facil(p) || !objetivo(s, 1000, "dist")) && p.tipo !== "andar") { p.tipo = "rec"; Object.assign(p, swim && p.dt === "time" ? { tt: "zr", ta: "1", tb: "" } : (([tt, ta, tb = ""]) => ({ tt, ta: String(ta), tb: String(tb) }))(llano(objetivo(s, 1000, "dist"), "rec"))); delete p.def; if (segm.length === 2) reca = true; }
        if (p.tipo === "rec") reca = true; out.push(p);
      });
      const cada = tok(rest, "i"); if (cada && out.length === 1 && out[0].dt === "time" && cada[0] - out[0].dv >= 5) out.push(P("rec", "time", cada[0] - out[0].dv, ...(swim ? ["zr", 1] : llano(null, "rec"))));
      else if (cada && out.length === 1 && out[0].dt === "dist") {
        const w = out[0], r = w.tt === "ritx" ? w.ta.split(":").reduce((a, b) => a * 60 + +b, 0) : (w.tt === "rit" && ctx.ritmo && ctx.ritmo(dep, w.ta)) || (swim ? 135 : 270);
        out.push(P("rec", "time", Math.max(5, Math.round((cada[0] - w.dv / (swim ? 100 : 1000) * r) / 5) * 5), ...(swim ? ["zr", 1] : ["rit", "E"]))); av.add("cada");
      }
      /* escaleras: el mismo descanso entre cada tramo */
      if (L.some(q => q.k === "l" || q.k === "n")) { const r = out.find(p => p.tipo === "rec"), W = out.filter(p => p.tipo !== "rec"); return r ? W.flatMap(p => [p, { ...r }]) : W; }
      return out;
    }
    return { objetivo, paso, cuerpo, llano, facil };
  }

  /* ---------- 5. Separar una línea en trozos ---------- */
  const SIG = "(?:\\{[xtdmcln]|\\bcalent|\\benfri|\\bvuelta a la calma|\\bwarm|\\bcool|\\bcd\\b|\\bwu\\b|\\brec\\b|\\bcon\\s+\\{[tdmc][^}]*\\}\\s*(?:de\\s*)?rec)";
  const SEP = re(`^(?:;|\\s\\+\\s*|\\+|\\s(?:y\\s+)?(?:luego|despues|then|followed by|seguid[oa]s?\\s+(?:de|por)|(?:para\\s+)?(?:acabar|terminar|finalizar|acabando|terminando)(?:\\s+con)?(?!\\s+(?:con\\s+)?(?:los|las|el|la)\\s+ultim)|por ultimo|finalmente|finally|finish with)\\s|\\.\\s+(?!(?:de|del|a|al|con|en|y|por)\\b)|,\\s*(?=(?:y\\s+|and\\s+)?${SIG})|\\s(?:y|and|mas)\\s+(?=${SIG})|\\s-\\s(?=${SIG}))`, "");
  function trozos(s) {
    const out = []; let n = 0, a = "", i = 0;
    while (i < s.length) {
      const c = s[i]; if (c === "(" || c === "[") n++; else if (c === ")" || c === "]") n = Math.max(0, n - 1);
      if (!n && c === "," && CANT.test(a) && !/\{x/.test(a) && !REC.test(s.slice(i).split(/[,;+]/)[1] || "") && /^,[^,;+(]*\{[tdmcln]/.test(s.slice(i)) && !/^,\s*(?:(?:y|con|los|las|el|la|the|acabando|terminando)\s+)*(?:ultim|last|final)/.test(s.slice(i))) { out.push([a, ","]); a = ""; i++; continue; }
      if (!n) { const m = s.slice(i).match(SEP); if (m) { out.push([a, m[0]]); a = ""; i += m[0].length; continue; } }
      a += c; i++;
    }
    out.push([a, ""]); return out.map(([t, f], k) => ({ t: t.trim(), sep: k ? out[k - 1][1].trim() : "" })).filter(x => x.t);
  }
  /* «6 x ( … )» y «( … ) x 6» */
  function grupo(s) {
    let i = -1, n = 0; const x = s.match(/\{x(\d+)\}[^{([]*[([]/), y = s.match(/\)\s*\{[xy](\d+)\}/);
    if (x) i = x.index + x[0].length - 1; else if (y && /^[^{]*[([]/.test(s)) i = s.search(/[([]/); else return null;
    for (let j = i; j < s.length; j++) { if (/[([]/.test(s[j])) n++; else if (/[)\]]/.test(s[j]) && !--n) { const d = s.slice(i + 1, j), cola = s.slice(j + 1).replace(/^\s*\{y\d+\}/, ""); return CANT.test(d) && !(x && /^[^{]*\{(?![xtdmcln])/.test(d)) ? { n: +(x || y)[1], pre: s.slice(0, x ? x.index : i), d, cola } : null; } }
    return { n: +(x || y)[1], pre: s.slice(0, x ? x.index : i), d: s.slice(i + 1), cola: "" };
  }
  /* Un paréntesis que solo aclara («15 min (muy suave)»): cuentan sus palabras, no sus minutos, salvo que hable del descanso */
  const aclara = s => s.replace(/[([]([^()[\]]*)[)\]]/g, (m, d) => { const antes = CANT.test(s.slice(0, s.indexOf(m))); return !antes || /\brec\b|\{i/.test(d) || (/\{x/.test(s) && /^\s*(?:\+|con\b)/.test(d)) ? ` , ${d} ` : " " + d.replace(Q, " ").replace(/\{x\d+\}/g, " ") + " "; }).replace(/[()[\]]/g, " ").replace(/\s+/g, " ").trim();

  /* ---------- 6. Un entreno ---------- */
  function entreno(lineas, dep, ctx) {
    let quedan = false; const av = new Set(), fuera = [], items = [], C = hacer({ ctx, dep, av }); let secc = "";
    const L = lineas.map(l => ({ ...l, s: l.n ? marca(l.n, dep) : "" }));
    const clon = x => JSON.parse(JSON.stringify(x));
    const repetir = (n, D, cola) => {   /* el editor solo admite un nivel de repetición: las de dentro se escriben seguidas */
      n = Math.max(1, Math.min(50, n)); if (!D.length) return [];
      if (D.every(x => x.k === "paso")) { const p = cola ? [...D, cola] : D; if (p.length === 1 && n > 1 && p[0].tipo !== "rodaje") av.add("sinrec"); return n === 1 ? p : [{ k: "rep", n, pasos: p }]; }
      const out = []; for (let i = 0; i < Math.min(n, 10); i++) { out.push(...clon(D)); if (cola && i < n - 1) out.push(clon(cola)); } return out;
    };
    const primera = s => { const q = cant(s)[0]; return q && C.paso(s, q, true, "", "rec"); };
    function linea(s, en) {
      if (/^[^(]*\{[xy]\d+\}\s*\.?$/.test(s) && (s.match(/\{[xy]\d/g) || []).length === 1 && cant(s).length > 1 && !CAL.test(s) && !CALMA.test(s)) s = s.replace(/^([^{]*:)?(.*?)[,\s]*\{[xy](\d+)\}\s*\.?$/, "{x$3} ($2)");
      s = s.replace(/\{x(\d+)\}\s*(?:de\s*)?:\s*([^;([]*?)(?=\.\s|\.?$|;)/, (m, n, d) => /\{x/.test(d) || cant(d).length < 2 || !/[+,/]| y /.test(d) ? m : `{x${n}} (${d})`);
      const out = [], T = trozos(s), sl = secc; let huerfano = "";
      const cab0 = T.length > 1 && T[0].t.match(/^\W*[^{]*:/), propia = cab0 ? (CAL.test(cab0[0]) ? "cal" : CALMA.test(cab0[0]) ? "calma" : "") : ""; secc = propia || secc;
      T.forEach(({ t, sep }, k) => {
        const g = grupo(t); let x;
        if (g) { const D = linea(g.d, true); if (D.length) { if (D.length > 1 && D.every(p => p.k === "paso")) { const u = D[D.length - 1]; if (C.facil(u) && u.tipo !== "andar" && !D.slice(0, -1).some(p => p.tipo === "rec")) { u.tipo = "rec"; if (dep === "Swim" && u.dt === "time") Object.assign(u, { tt: "zr", ta: "1" }); } }
            if (D.length > 1 && D.every(p => p.k === "paso" && !p.pie && p.tipo !== "rec") && D[D.length - 1].def) { const u = D[D.length - 1], [tt, ta] = dep === "Swim" && u.dt === "time" ? ["zr", 1] : C.llano(null, "rec"); Object.assign(u, { tipo: "rec", tt, ta: String(ta), tb: "" }); delete u.def; }
            if ((D.length === 1 || D[0].def) && D[0].k === "paso" && C.objetivo(g.cola, 1000, "dist") && !REC.test(g.cola)) { const o = C.objetivo(g.cola, D[0].dv, D[0].dt); Object.assign(D[0], { tt: o[0], ta: String(o[1]), tb: String(o[2] || ""), tipo: D[0].tipo === "rodaje" ? "trab" : D[0].tipo }); delete D[0].def; }
            out.push(...repetir(g.n, D, REC.test(g.cola) || (CANT.test(g.cola) && !/\{x/.test(g.cola)) ? primera(g.cola) : null)); return; } }
        if (k && (/\{x/.test(t) || CAL.test(t) || CALMA.test(t) || (T[k - 1] && /\{x/.test(T[k - 1].t)))) secc = "";
        t = aclara(t); if (FUERZA.test(t) && !(dep === "Ride" && /\{[tdm]/.test(t)) && !/\{[pwfzkehs]/.test(t)) { huerfano = t; return; }
        const rec0 = REC.test(t) && !/\{x/.test(t), ult = out[out.length - 1] || (!en && !k ? items[items.length - 1] : null);
        /* «…, 2' rec» o una línea «Recuperación: 2 min»: es de la serie anterior */
        if (rec0 && ult && ult.k === "rep" && !CAL.test(t) && !CALMA.test(t)) { const p = primera(t); if (p) { if (!ult.pasos.some(z => z.tipo === "rec")) { ult.pasos.push(p); av.delete("sinrec"); } else if (/bloque|entre series|entre bloques/.test(t) && out.length) { const u = JSON.stringify(ult), W = []; while (out.length && JSON.stringify(out[out.length - 1]) === u) W.push(out.pop()); W.forEach((w, i) => out.push(w, ...(i < W.length - 1 || W.length === 1 ? [clon(p)] : []))); } out.usado = true; } return; }
        if (rec0 && out.length > 1) { let j = out.length; while (j && out[j - 1].k === "paso" && out[j - 1].tipo === "trab") j--; const p = primera(t); if (p && out.length - j > 1) { const W = out.splice(j); W.forEach((w, i) => out.push(w, ...(i < W.length - 1 ? [clon(p)] : []))); return; } }
        if (ult && ult.k === "rep" && ult.pasos.length === 1 && ((/^(,|y|and|mas|-)$/.test(sep.replace(/^,\s*(?:y|and)$/, ",")) && out.length) || (!k && !en && T.length === 1 && quedan)) && !/\{x/.test(t) && !CAL.test(t) && !CALMA.test(t)) { const q = cant(t)[0], p = q && C.paso(t, q, true, "", "rec"); if (p && (p.dt === "time" ? p.dv <= 300 : p.dv <= 600) && (C.facil(p) || p.tt === "zr")) { ult.pasos.push(p); av.delete("sinrec"); out.usado = true; return; } }
        if ((x = t.match(/^(.*?)\{x(\d+)\}(.*)$/))) {
          const pre = x[1], n = +x[2], rest = x[3], tipo = CAL.test(pre) ? "cal" : "", nom = pre + " ";
          if (!CANT.test(rest) && dep === "Run" && /\brectas?\b|progresiv|progresion|aceleracion|strides/.test(rest)) { const q = cant(pre)[0], p = q && C.paso(pre, q, false, secc); if (p) out.push(p); out.push(...repetir(n, [P("trab", "dist", 100, "rit", "R")])); av.add("rectas"); return; }
          if (!CANT.test(rest)) { if (CANT.test(pre) && !/\{x/.test(rest)) { const p = C.paso(pre, cant(pre)[0], en, secc); if (p) out.push(...(/\bcon\b|\by\b/.test(pre.slice(cant(pre)[0].f)) ? [p] : repetir(n, [p]))); } else huerfano = t; return; }
          let D;
          if (/\{x\d+\}/.test(rest)) {   /* 2 x 4x400 r1' R3' */
            const rs = [...rest.matchAll(/\brec\b/g)], c = rs.length > 1 ? rs[1].index : rest.length; D = linea(rest.slice(0, c), true); const r = rs.length > 1 ? primera(rest.slice(c)) : null; if (D.length) out.push(...repetir(n, D, r)); return;
          }
          D = C.cuerpo(rest + (CANT.test(pre) ? "" : " " + pre.replace(CAL, "").replace(/\bseries?\b/g, "")), tipo) || [];
          if (!D.length) { huerfano = t; return; }
          const bloque = repetir(n, D);
          /* «1h30 suave con 3x10' a umbral»: el total incluye las series; el resto se reparte antes y después */
          const q0 = cant(pre)[0];
          if (q0 && /\bcon\b|\bwith\b|\binclu|\bmetiendo\b|\bdentro\b/.test(pre)) {
            const p = C.paso(pre, q0, false, ""), usa = n * D.reduce((a, z) => a + (z.dt === p.dt ? z.dv : z.dt === "time" ? z.dv / (dep === "Run" ? .33 : .12) : z.dv * (dep === "Run" ? .3 : .12)), 0), r = p.dt === "time" ? 300 : 500, resto = p.dv - usa;
            if (resto >= 2 * r) { const a = Math.max(r, Math.round(resto * .6 / r) * r), b = Math.max(r, Math.round((resto - a) / r) * r); out.push({ ...p, tipo: p.tipo === "trab" ? "rodaje" : p.tipo, dv: a }, ...bloque, { ...p, tipo: p.tipo === "trab" ? "rodaje" : p.tipo, dv: b }); av.add("reparto"); return; }
            out.push(p, ...bloque); return;
          }
          if (q0) { const p = C.paso(pre, q0, false, secc); if (p) out.push(p); }
          out.push(...bloque); return;
        }
        const Qs = cant(t); if (!Qs.length && !en && ult && /\{[pkfwzehso]/.test(t)) {
          const p = ult.k === "rep" ? ult.pasos.find(z => z.def) : ult.lib ? ult : null, o = p && C.objetivo(t, p.dv, p.dt);
          if (o) { Object.assign(p, { tt: o[0], ta: String(o[1]), tb: String(o[2] || "") }); delete p.def; delete p.lib; out.usado = true; return; }
        }
        if (!Qs.length) { if (/\d/.test(t.replace(/\{[^}]*\}|\b[a-z]+\d+\b/g, "")) || (!out.length && FUERZA.test(t))) huerfano = t; return; }
        const fin = Qs.length === 2 && t.slice(Qs[0].f, Qs[1].i).search(/\b(?:con\s+|y\s+|,\s*)?(?:acabando\s+(?:con\s+)?|terminando\s+(?:con\s+)?)?(?:(?:los|las|el|the)\s+)?(?:ultim[oa]s?|last|final)\b/);
        if (fin !== false && fin >= 0) {   /* «18 km suaves con los últimos 5 a ritmo maratón»: los últimos van dentro del total */
          const c = Qs[0].f + fin, a = C.paso(t.slice(0, c), Qs[0], false, secc), b = C.paso(t.slice(c), Qs[1], false, "");
          if (a && b && a.dt === b.dt && a.dv > b.dv) { a.dv -= b.dv; if (a.tipo === "trab" && !C.objetivo(t.slice(0, c), a.dv, a.dt)) a.tipo = "rodaje"; if (!C.facil(b)) b.tipo = "trab"; a.ent = 1; out.push(a, b); return; }
        }
        if (Qs[0].k === "l" || Qs[0].k === "n") { out.push(...(C.cuerpo(t) || [])); return; }
        /* «10 km en 50 min», «3 min fuerte / 2 min suave», «45 min 8 km» */
        const tramos = Qs.length > 1 && /\/|-/.test(t.slice(Qs[0].f, Qs[1].i)) ? t.split(/\s[/-]\s|\//).filter(z => CANT.test(z)) : [t];
        if (Qs.length > tramos.length && !(Qs.length === 2 && /\{e/.test(t))) huerfano = t;
        tramos.forEach(z => { const p = C.paso(z, cant(z)[0], en, secc); if (p) out.push(p); });
      });
      secc = sl; if (huerfano) out.nada = true; if (/\{\?\}/.test(s) && out.length) av.add("min");
      return out;
    }
    const titulo = l => l && /^\W*(?:\{x\d+\})?\W*(?:repetir|repite|repeat|bloque|series?|de|veces|cada|:|-|\s)*$/.test(l.s) && /\{x\d+\}/.test(l.s);
    const cabeza = s => (CAL.test(s) || CALMA.test(s) || PRIN.test(s)) && !/\{[xpefwzkrh]/.test(s) && s.replace(Q, " ").replace(CAL, " ").replace(CALMA, " ").replace(/\b(?:parte|bloque|trabajo|principal|central|especific\w*|series?|main|set|block|part|de|del|la|el|the|up|down|amiento|amento|entamiento|ar|amiento|en|total)\b|[^a-z]/g, " ").replace(/\b\w{1,9}(?:miento|mento)\b/g, " ").trim().length < 3;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], s = l.s; if (!s) continue;
      const sig = L.slice(i + 1).find(z => z.s);
      if (/^(?:semana|week)\s*\d+\W*$/.test(l.n) || (sig && CANT.test(L.slice(i + 1).map(z => z.s).join(" ")) && /:\s*$/.test(l.n) && !/\{x/.test(s) && !cabeza(s) && cant(s).length < 2 && /\b(?:entren|sesion|workout|session|rutina|plan|propuesta)/.test(s))) continue;
      const nueva = CAL.test(s) ? "cal" : CALMA.test(s) ? "calma" : PRIN.test(s) || /\{x/.test(s) ? "main" : null, esCab = cabeza(s);
      if (nueva && (esCab || nueva === "main")) secc = nueva === "main" ? "" : nueva;
      if (esCab && CANT.test(s) && sig && CANT.test(sig.s) && !cabeza(sig.s) && !(CAL.test(sig.s) || CALMA.test(sig.s)) && ((sig.vin && !l.vin) || sig.sang > l.sang || (l.neg && !sig.neg))) continue;   /* «Calentamiento (15 min)» con el detalle debajo */
      if (esCab && !CANT.test(s)) continue;
      if (NOTA.test(s) && !/\{x/.test(s) && !/\{[pwfz]/.test(s)) { if (/\{[tdmc]/.test(s) && !/\btotal\b|\bduracion\b|\bvolumen\b|\bestimad|\bdistancia\b|\bobjetivo\b/.test(s)) fuera.push(l.o); continue; }
      if (titulo(l)) {   /* «6x» o «Repetir 6 veces:» y debajo los pasos */
        const n = +s.match(/\{x(\d+)\}/)[1], D = [], mete = L.slice(i + 1, i + 3).some(z => z.s && z.sang > l.sang); let j = i + 1;
        for (; j < L.length; j++) { const z = L[j]; if (!z.s || (mete && z.sang <= l.sang) || /\{x/.test(z.s) || CAL.test(z.s) || CALMA.test(z.s) || (!z.vin && !mete && D.length && !REC.test(z.s))) break; const antes = D.length; D.push(...linea(z.s, true)); if (D.length === antes) fuera.push(z.o); else if (antes) { const u = D[D.length - 1]; if (u.k === "paso" && C.facil(u) && u.tipo !== "andar") { u.tipo = "rec"; if (dep === "Swim" && u.dt === "time") Object.assign(u, { tt: "zr", ta: "1" }); } } }
        if (D.length) { items.push(...repetir(n, D)); i = j - 1; continue; }
      }
      quedan = L.slice(i + 1).some(z => CANT.test(z.s));
      /* «10 km: 2 suaves + 6 a ritmo…»: el total de delante no es un paso */
      const h = s.match(/^([^:{]*\{[tdm][\d.]+\}[^:{]*):\s*(.+)$/), cuerpoTxt = h && cant(h[2]).length > 1 ? h[2] : s;
      if (nueva === "main" || (nueva && !esCab)) secc = ""; const D = linea(cuerpoTxt, false); if (esCab) secc = "";
      if (D.length) items.push(...D); if (D.nada || (!D.length && !D.usado && /\{[tdmxc]/.test(s))) fuera.push(l.o);
    }
    /* El primer rodaje suave antes de las series es el calentamiento, y el último, la calma */
    const duro = items.findIndex(x => x.k === "rep" || x.tipo === "trab"), ultimo = items.length - 1 - [...items].reverse().findIndex(x => x.k === "rep" || x.tipo === "trab");
    const corta = p => p.dt === "time" ? p.dv <= 1800 : p.dv <= 6000;
    items.forEach(x => { if (x.k === "rep" && x.pasos.length > 1 && !x.pasos.some(p => p.tipo === "trab" || p.tipo === "tec" || p.pie) && x.pasos[0].tipo === "rodaje") x.pasos[0].tipo = "trab"; });
    if (duro > 0 && corta(items[0]) && !av.has("reparto") && !items.some(x => x.tipo === "cal") && items[0].tipo === "rodaje" && !items[0].ent && C.facil(items[0])) items[0].tipo = "cal";
    if (duro >= 0 && !av.has("reparto") && ultimo < items.length - 1 && !items.some(x => x.tipo === "calma")) { const u = items[items.length - 1]; if (u.tipo === "rodaje" && C.facil(u) && corta(u)) u.tipo = "calma"; }
    if (items.length === 1 && items[0].tipo === "trab") items[0].tipo = "rodaje";   /* uno solo y seguido no es una serie */
    /* Correr y andar: si las series no llevan ritmo y se descansa andando, es «correr / andar» */
    items.forEach(x => { if (x.k === "rep" && x.pasos.some(p => p.pie) && x.pasos.every(p => p.pie || p.def || p.tipo === "rodaje")) x.pasos.forEach(p => { Object.assign(p, p.pie ? { tipo: "andar" } : { tipo: "correr", tt: "zhr", ta: "2", tb: "" }); delete p.def; }); });
    items.forEach(x => { if (x.k === "rep" && x.pasos.length > 1) x.pasos.forEach((p, i) => { if (i && p.pie && x.pasos[i - 1].tipo === "trab") p.tipo = "rec"; }); });
    items.forEach(x => (x.k === "rep" ? x.pasos : [x]).forEach(p => { if (p.def) av.add("sinritmo"); delete p.def; delete p.pie; delete p.ent; delete p.lib; }));
    return { pasos: items.slice(0, 60), avisos: [...av], fuera };
  }

  /* ---------- 7. Días y entrenos de una semana ---------- */
  const DIA = { lun: 1, mar: 2, mie: 3, jue: 4, vie: 5, sab: 6, dom: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 0 }, MES = ["ene|jan", "feb", "mar", "abr|apr", "may", "jun", "jul", "ago|aug", "sep", "oct", "nov", "dic|dec"];
  const SEM = "lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday";
  const SALUDO = /^(?:(?:hola|buenas|buenos dias|buenas tardes|buenas noches|hey|ey|hi|hello)\b[^,.!:?\d]{0,25}[,.!:?]+\s*)+/, RHOY = /^(?:para\s+)?(hoy|pasado manana|manana|today|tomorrow)\b/;
  const RDIA = /^(?:el\s+|on\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/, RNUM = /^(?:dia|day|sesion|session|entreno|entrenamiento|workout)\s*(?:n[ºo.]*\s*)?(\d{1,2})\b(?!\s*(?:x|'|min|km|k\b|m\b))/;
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function fechaEn(s, hoy) {
    let m = s.match(/\b(\d{1,2})\s*(?:de\s+)?([a-z]{3,10})\b(?:\s*(?:de\s+)?(\d{4}))?/), d = 0, mes = -1, a = 0;
    if (m && +m[1] <= 31) { mes = MES.findIndex(x => re(`^(?:${x})`, "").test(m[2]) && /^(ene|jan|feb|mar(?!at)|abr|apr|may|jun|jul|ago|aug|sep|oct|nov|dic|dec)/.test(m[2])); d = +m[1]; a = +m[3] || 0; }
    if (mes < 0 && (m = s.match(/\b(\d{1,2})[/](\d{1,2})(?:[/](\d{2,4}))?\b/)) && +m[2] <= 12 && +m[1] <= 31) { d = +m[1]; mes = +m[2] - 1; a = m[3] ? +m[3] % 100 + 2000 : 0; }
    if (mes < 0 || !d) return ""; const f = new Date((a || hoy.getFullYear()) + "-01-01T12:00:00"); f.setMonth(mes, d); if (!a && f < hoy - 864e5 * 30) f.setFullYear(f.getFullYear() + 1); return iso(f);
  }
  function leer(texto, ctx = {}) {
    const hoy = new Date((ctx.hoy || iso(new Date())) + "T12:00:00"); texto = String(texto || "").slice(0, 12000).replace(/\r/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/[ \t]{20,}/g, " ");
    const lin = [], corta = o => {   /* «Martes 6x800…, jueves 50' Z2 y domingo 16 km»: una línea por día */
      const n = quita(o).toLowerCase(); if (n.length !== o.length || /\|/.test(o)) return [o];
      const R = re(`(^|[\\s,.;]+(?:y\\s+|and\\s+)?(?:el\\s+|on\\s+)?)(${SEM}|hoy|manana)\\b`), P = []; let m; while ((m = R.exec(n))) if (m[2] !== "manana" || !/\bla\s*$/.test(n.slice(0, m.index + m[1].length))) P.push(m.index);
      if (P.length < 2) return [o]; const T = P.map((p, i) => o.slice(p, P[i + 1]).replace(/^[\s,.;]+(?:(?:y|and)\s+)?/i, "")); if (!T.every(t => /\d|descans|libre|fuerza|\brest\b|\boff\b/i.test(t))) return [o];
      const ini = o.slice(0, P[0]).trim(); return ini ? [ini, ...T] : T;
    };
    texto.split("\n").flatMap(corta).forEach(o => {
      if (/^\s*\|?[\s:|-]+\|?\s*$/.test(o) && o.includes("-")) { if (!/\|/.test(o)) lin.push({ o: "", n: "", sang: 0 }); return; }
      if (/^\s*\|.*\|/.test(o)) { const c = o.split("|").map(x => x.trim()).filter(Boolean); if (RDIA.test(limpia(c[0]))) { lin.push({ o: c[0], n: limpia(c[0]), sang: 0, tabla: true }); c.slice(1).forEach(x => lin.push({ o: x, n: limpia(x), sang: 0, tabla: true })); } else if (c.some(x => /\d/.test(x))) c.forEach(x => lin.push({ o: x, n: limpia(x), sang: 0 })); return; }
      const m = o.match(/^(\s*)((?:[-–—•·▪◦●*➤➡✅☑]|\d{1,2}[.)])\s+)?(.*)$/u); lin.push({ o: m[3].replace(/[*_#`]+/g, "").trim(), n: limpia(m[3]).replace(/^\d{1,2}[.)]\s+/, "").replace(SALUDO, ""), sang: m[1].replace(/\t/g, "    ").length, vin: !!m[2], neg: /^\s*(#|\*\*)/.test(o) });
    });
    /* trocear por días */
    const S = []; let act = null; const abre = (l, x) => { act = { cab: l, dia: x, lin: [], resto: "" }; S.push(act); };
    lin.forEach(l => {
      const h = l.n.match(RHOY); if (h) { const f = new Date(hoy); f.setDate(f.getDate() + (/^(hoy|today)/.test(h[1]) ? 0 : /^pasado/.test(h[1]) ? 2 : 1)); abre(l, { d: f.getDay(), f: 1 }); act.f = iso(f); act.resto = l.n.slice(h[0].length).replace(/^[\s:.,()-]+/, ""); act.ro = ""; return; }
      const varias = l.n.match(re(`^(?:los\\s+)?((?:${SEM})(?:\\s*(?:,|/|y|and)\\s*(?:el\\s+)?(?:${SEM}))+)\\b`, "")); if (varias) { const ds = varias[1].match(re(SEM)).map(x => DIA[x.slice(0, 3)]); abre(l, { d: ds[0], mas: ds.slice(1) }); act.resto = l.n.slice(varias[0].length).replace(/^[\s:.,()-]+/, ""); act.ro = l.o.replace(/^[^:–—-]*[:–—-]\s*/, ""); return; }
      const d = l.n.match(RDIA), k = !d && l.n.match(RNUM);
      if (d || k) { abre(l, d ? { d: DIA[d[1].slice(0, 3)] } : { n: +k[1] }); const r = l.n.slice((d || k)[0].length).replace(/^[\s:.,()-]+/, ""); act.f = fechaEn(l.n.slice(0, (d || k)[0].length + 25), hoy); act.resto = r.replace(/^\(?\d{1,2}(?:\/\d{1,2}(?:\/\d{2,4})?|\s+de\s+[a-z]+)\)?[\s:.,-]*/, ""); act.ro = l.o.replace(/^[^:–—-]*[:–—-]\s*/, ""); return; }
      if (!act) abre(null, null); act.lin.push(l);
    });
    const global = deporte(marca(limpia(texto.replace(/\n/g, " ; ")), "")), out = []; let ult = null; const varios = S.filter(s => s.dia).length > 1;
    /* Días que no dicen el deporte: el de los demás si solo hay pistas de uno (vatios, ritmos…); si se nombran varios, correr */
    const T0 = S.filter(s => s.dia).map(s => marca(s.resto + " ; " + s.lin.map(l => l.n).join(" ; "), "")), dic = T0.map(fijo).filter(Boolean), pis = [...new Set(T0.map(deporte).filter(Boolean))];
    const comun = !varios ? global : fijo(marca(((S[0] || {}).dia ? [] : (S[0] || { lin: [] }).lin).map(l => l.n).join(" ; "), "")) || (!dic.length && pis.length === 1 ? pis[0] : "Run");
    S.forEach(s => {
      const con = s.lin.some(l => /\d/.test(l.n)); let titulo = "", L = s.lin;
      if (s.resto) { if (con) titulo = s.ro; else L = [{ o: s.ro, n: s.resto, sang: 0 }, ...s.lin]; }
      const T = marca(L.map(l => l.n).join(" ; ") + " ; " + s.resto, ""), dep0 = ctx.forzar || fijo(s.resto || "") || fijo(T) || deporte(T) || comun || ctx.dep || "Run";
      /* una primera línea sin viñeta que solo da nombre al entreno */
      const i0 = L.findIndex(l => l.n);
      if (!titulo && i0 >= 0 && !L[i0].vin) { const l = L[i0], t = marca(l.n, dep0), sig = L.slice(i0 + 1).filter(z => z.n).map(z => marca(z.n, dep0)), q = t.match(/\{x(\d+)\}\s*\{[td]([\d.]+)\}/);
        if (sig.some(z => CANT.test(z)) && !CAL.test(t) && !CALMA.test(t) && !NOTA.test(t) && !PRIN.test(t.replace(/\bseries\b/, "")) && (!/\{[tdmcx]/.test(t) || (q && sig.some(z => z.includes(`{x${q[1]}} {`) && z.includes(q[2]))) || (/^(entren|sesion|workout|session|rutina|plan)/.test(l.n) && !t.includes("+")) || (/^[^{]*\{[td][\d.]+\}\W*$/.test(t) && l.neg && sig.filter(z => CANT.test(z)).length > 1))) { titulo = l.o; L = L.slice(i0 + 1); } }
      /* bici y luego correr: dos entrenos el mismo día */
      const partes = []; let dep = dep0, buf = [];
      if (ctx.forzar) partes.push([dep0, L]); else {
        L.forEach(l => { const T0 = trozos(marca(l.n, dep)), f = T0.map(x => fijo(x.t)); if (new Set(f.filter(Boolean)).size > 1 && T0.every(x => !grupo(x.t))) { l.n.split(/\s*(?:\+|;|\sluego\s|\sdespues\s|\sy\s(?=\d))\s*/).forEach(t => { const x = fijo(t); if (x && x !== dep) { if (buf.length) partes.push([dep, buf]); dep = x; buf = []; } buf.push({ ...l, n: t }); }); return; }
          const x = fijo(l.n); if (x && x !== dep && /\d/.test(l.n + (L[L.indexOf(l) + 1] || { n: "" }).n)) { if (buf.some(z => /\d/.test(z.n))) { partes.push([dep, buf]); buf = []; } dep = x; } buf.push(l); });
        partes.push([dep, buf]);
      }
      let f = s.f; if (!f && s.dia) { const b = new Date(ult ? ult + "T12:00:00" : hoy); if (s.dia.n) { b.setTime(hoy.getTime()); b.setDate(b.getDate() + s.dia.n); } else { if (ult && varios) b.setDate(b.getDate() + (b.getDay() === s.dia.d ? 0 : 0)); b.setDate(b.getDate() + (s.dia.d - b.getDay() + 7) % 7); } f = iso(b); } if (f) ult = f;
      if (!s.dia && !f && L.length) f = fechaEn((L[0] || { n: "" }).n.replace(/\d{1,2}\/\d{1,2}(?=\D*(?:min|km))/, ""), hoy);
      const de = out.length;
      partes.forEach(([d, ls]) => { const r = entreno(ls, d, ctx); if (!r.pasos.length && !r.fuera.length) return;
        const lim = titulo.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{20E3}\u{200D}]/gu, "").replace(/\s*[:.–-]\s*$/, "").replace(/^[\s:–-]+/, "").trim(); out.push({ dep: d, duda: !ctx.forzar && !deporte(T) && !fijo(s.resto || ""), titulo: lim.length > 2 && lim.length <= 60 && partes.length === 1 && !/^(descanso|rest|hola|buenas)\b|\b(toca|tienes|tocan)\b/i.test(lim) ? lim : "", fecha: f || "", dia: !!s.dia, src: ls.map(l => l.neg ? `**${l.o}**` : " ".repeat(Math.min(12, l.sang)) + (l.vin ? "- " : "") + l.o).join("\n"), ...r }); });
      ((s.dia || {}).mas || []).forEach(d2 => { const b = new Date(f + "T12:00:00"); b.setDate(b.getDate() + (d2 - b.getDay() + 7) % 7); const g = iso(b); ult = g; out.slice(de, de + partes.length).forEach(x => out.push({ ...JSON.parse(JSON.stringify(x)), fecha: g })); });
    });
    const buenos = out.filter(x => x.pasos.length); if (buenos.length) buenos[0].fuera.unshift(...out.filter(x => !x.pasos.length).flatMap(x => x.fuera)); return buenos;
  }
  window.EntrenoTexto = { leer, marca, limpia };
})();
