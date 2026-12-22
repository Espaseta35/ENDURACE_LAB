"""Artículos del blog con fecha. Cada uno aparece en la web el día de su «date»
(la acción de GitHub «Publicar blog» regenera el blog cada mañana a las 8:00).
Los que tienen fecha futura no se publican: ni página, ni lista, ni sitemap."""

PROGRAMADOS = [
    dict(slug="tiempo-maraton-segun-10k", date="2026-11-30",
         title="Qué tiempo harás en maratón según tu 10K (con tabla)",
         summary="Tu marca de 10K da una buena pista de tu maratón. La tabla con las equivalencias, la fórmula que hay detrás y por qué a muchos les sale más lento.",
         body="""<p>Es la pregunta de cada otoño: «si corro el 10K en 45 minutos, ¿en cuánto puedo hacer el maratón?». Hay una forma bastante fiable de estimarlo a partir de una marca reciente, y también unos cuantos motivos por los que el día de la carrera puede salir distinto.</p>
<h2>La tabla</h2>
<p>Equivalencias calculadas con la fórmula de Riegel a partir de un 10K reciente:</p>
<table><thead><tr><th>10K</th><th>Media maratón</th><th>Maratón</th><th>Ritmo maratón</th></tr></thead><tbody>
<tr><td>40:00</td><td>1:28:15</td><td>3:04:00</td><td>4:22 /km</td></tr>
<tr><td>45:00</td><td>1:39:17</td><td>3:27:01</td><td>4:54 /km</td></tr>
<tr><td>50:00</td><td>1:50:19</td><td>3:50:01</td><td>5:27 /km</td></tr>
<tr><td>55:00</td><td>2:01:21</td><td>4:13:01</td><td>6:00 /km</td></tr>
<tr><td>60:00</td><td>2:12:23</td><td>4:36:01</td><td>6:32 /km</td></tr>
<tr><td>65:00</td><td>2:23:25</td><td>4:59:01</td><td>7:05 /km</td></tr>
</tbody></table>
<h2>De dónde sale</h2>
<p>Peter Riegel, un ingeniero estadounidense, observó en 1977 que el tiempo no crece en proporción a la distancia: al doblarla, tardas algo más del doble porque no puedes mantener el mismo ritmo. Su fórmula es <strong>T2 = T1 × (D2 / D1)<sup>1,06</sup></strong>. Ese 1,06 es la «penalización» por ir más lejos.</p>
<h2>Por qué a muchos les sale más lento</h2>
<p>La fórmula supone que estás tan preparado para el maratón como para el 10K. Eso casi nunca es verdad en corredores populares:</p>
<ul><li><strong>Poco volumen:</strong> con menos de 40 a 50 km por semana o sin tiradas largas de 28 a 32 km, el muro llega antes y el maratón real suele salir más lento que la tabla.</li>
<li><strong>Nutrición:</strong> en un 10K no comes nada; en un maratón, si no tomas hidratos, te quedas sin energía hacia el km 30.</li>
<li><strong>Calor y recorrido:</strong> unos grados de más o un perfil con cuestas cambian el ritmo que puedes sostener.</li></ul>
<p>Úsala como techo optimista. Si tu preparación ha sido corta, sal unos segundos por kilómetro más lento que el ritmo de la tabla y acelera en la segunda mitad si vas bien.</p>
<h2>Cómo afinarla</h2>
<p>Cuanto más se parezca la marca de partida a la carrera objetivo, mejor: una media maratón reciente predice el maratón mejor que un 10K. Y la marca tiene que ser reciente, de las últimas 6 a 8 semanas, y corrida a tope.</p>
<p>Pon tu marca en el <a href="../calculadora-ritmo-maraton.html">predictor de tiempos</a> y te da los tiempos y ritmos para 5K, 10K, media y maratón.</p>"""),

    dict(slug="cuantos-geles-maraton", date="2026-12-02",
         title="Cuántos geles tomar en un maratón y cuándo tomarlos",
         summary="Cuántos hidratos necesitas por hora, cuántos geles son según tu tiempo, cuándo empezar y cómo entrenar el estómago para no tener problemas.",
         body="""<p>Hacia el km 30 de un maratón tus reservas de glucógeno se acaban. Si no has ido metiendo hidratos durante la carrera, llega el famoso muro. Los geles sirven para retrasarlo, pero hay que tomar los suficientes y a tiempo.</p>
<h2>Cuántos hidratos por hora</h2>
<p>Las guías de nutrición deportiva recomiendan, para esfuerzos de más de 2 horas y media, entre <strong>60 y 90 g de hidratos por hora</strong>. Llegar a 90 g exige geles que mezclen glucosa y fructosa y un estómago entrenado. Si nunca has comido en carrera, <strong>empieza por 30 a 60 g por hora</strong>.</p>
<h2>Cuántos geles son</h2>
<p>Un gel normal lleva entre 20 y 25 g de hidratos (míralo en la etiqueta: algunos llevan 40). Con geles de unos 25 g:</p>
<table><thead><tr><th>Tiempo de maratón</th><th>A 45 g/h</th><th>A 60 g/h</th></tr></thead><tbody>
<tr><td>3:00</td><td>5–6 geles</td><td>7 geles</td></tr>
<tr><td>3:30</td><td>6 geles</td><td>8 geles</td></tr>
<tr><td>4:00</td><td>7 geles</td><td>9–10 geles</td></tr>
<tr><td>4:30</td><td>8 geles</td><td>10–11 geles</td></tr>
</tbody></table>
<p>Si bebes bebida isotónica en los avituallamientos, cuéntala: medio litro suele llevar entre 30 y 40 g.</p>
<h2>Cuándo tomarlos</h2>
<ul><li><strong>El primero, entre el minuto 30 y el 45.</strong> No esperes a tener hambre ni a notar el bajón: entonces ya es tarde.</li>
<li><strong>Después, uno cada 20 a 30 minutos</strong>, con regularidad.</li>
<li><strong>Siempre con agua</strong>, mejor justo en un avituallamiento. Un gel sin agua es más difícil de digerir.</li>
<li><strong>Los de cafeína, a partir de la mitad</strong>, si ya los has probado antes.</li></ul>
<h2>Entrena el estómago</h2>
<p>El intestino se adapta: cuanto más practicas comer corriendo, mejor lo toleras. Usa en tus tiradas largas <strong>los mismos geles</strong> que llevarás en la carrera y ve subiendo la cantidad poco a poco. El día del maratón no es momento de probar una marca nueva.</p>
<h2>Antes de la salida</h2>
<p>Los dos días previos, come más hidratos de lo normal (arroz, pasta, pan, patata) y menos fibra. El día de la carrera, desayuna lo de siempre unas 3 horas antes.</p>
<p>Calcula tus hidratos, líquido y sodio según tu tiempo y el calor con la <a href="../calculadora-nutricion-carrera.html">calculadora de nutrición en carrera</a>. Son orientaciones generales: si tienes alguna condición médica o digestiva, consúltalo con un profesional.</p>
<aside class="promo" aria-label="Publicidad"><p class="promo-k">PUBLICIDAD · CÓDIGO DE DESCUENTO</p><p class="promo-t">¿Necesitas geles o electrolitos? En <a href="https://www.zumub.com/ES" target="_blank" rel="sponsored noopener">Zumub</a> tienes un <b>10 % de descuento</b> con el código <code class="promo-code">ENDURACE</code>.</p></aside>"""),

    dict(slug="semana-antes-del-maraton", date="2026-12-04",
         title="La semana del maratón, día a día: qué hacer y qué evitar",
         summary="Entrenos, comida, sueño y logística de los últimos 7 días antes de tu maratón, para llegar fresco a la salida y sin sorpresas.",
         body="""<p>La última semana no vas a ganar forma: el trabajo ya está hecho. Lo que sí puedes hacer es perderla, llegando cansado, con el estómago revuelto o con una ampolla de unas zapatillas nuevas. El objetivo de estos días es llegar fresco.</p>
<h2>Lunes a miércoles: menos volumen, algo de ritmo</h2>
<p>Corre más o menos la mitad de lo que hacías en una semana normal, en rodajes suaves. Mantén algún estímulo corto: unas rectas o 2 a 3 km a ritmo de maratón para que las piernas recuerden la velocidad. Nada de series duras: ya no da tiempo a asimilarlas.</p>
<h2>Jueves: el último toque</h2>
<p>Un rodaje corto con unos minutos a ritmo de maratón. Revisa la previsión del tiempo y ajusta tu ritmo objetivo si va a hacer calor.</p>
<h2>Viernes: descanso o casi</h2>
<p>Día libre o 20 minutos muy suaves. Empieza a comer más hidratos y a beber con normalidad. <strong>Duerme bien esta noche:</strong> la víspera de la carrera casi nadie duerme bien por los nervios y es normal; lo que cuenta es el descanso de los días anteriores.</p>
<h2>Sábado: preparar</h2>
<ul><li>Un trote de 15 a 20 minutos con unas rectas, para soltar piernas.</li>
<li>Recoge el dorsal pronto y no pases horas de pie en la feria.</li>
<li>Comidas ricas en hidratos y bajas en fibra y grasa. Nada que no hayas comido antes.</li>
<li>Deja preparado todo: dorsal, imperdibles, chip, geles, ropa, zapatillas ya usadas, vaselina y reloj cargado.</li></ul>
<h2>Domingo: la carrera</h2>
<ul><li>Desayuno de siempre, unas 3 horas antes.</li>
<li>Llega con tiempo: los nervios de llegar tarde se pagan en el km 30.</li>
<li><strong>Sal conservador.</strong> Los primeros kilómetros parecen fáciles; si vas 10 segundos por km por encima de tu ritmo, lo pagarás al final.</li>
<li>Toma el primer gel hacia el minuto 30 o 45 y sigue tu plan.</li></ul>
<h2>La regla de oro</h2>
<p><strong>Nada nuevo el día de la carrera:</strong> ni zapatillas, ni geles, ni desayuno, ni ritmo. Todo lo que uses ha tenido que pasar antes por una tirada larga.</p>
<p>Pon la fecha de tu próxima carrera en la <a href="../cuenta-atras-carrera.html">cuenta atrás</a> para ver en qué fase estás y cuánto queda.</p>"""),

    dict(slug="recuperar-despues-maraton", date="2026-12-06",
         title="Cómo recuperar después de un maratón: tus primeros 14 días",
         summary="Qué comer, cuándo volver a correr y qué señales vigilar en las dos semanas después del maratón para recuperar bien y no lesionarte.",
         body="""<p>Un maratón deja daño muscular, inflamación y las reservas de energía vacías, aunque a los tres días ya te sientas bien. Las piernas se recuperan antes que el resto: por eso muchas lesiones llegan cuando vuelves demasiado pronto a apretar.</p>
<h2>Nada más cruzar la meta</h2>
<ul><li>Sigue caminando 10 a 15 minutos en lugar de sentarte de golpe.</li>
<li>Bebe y come algo en la primera hora: hidratos para reponer y algo de proteína.</li>
<li>Abrígate: al parar, el cuerpo se enfría muy rápido.</li></ul>
<h2>Días 1 a 3: descanso</h2>
<p>Caminar, moverte con suavidad y comer bien. Las agujetas suelen ser peores el segundo día. No hace falta correr: no ganas nada y retrasas la recuperación.</p>
<h2>Días 4 a 7: moverte sin impacto</h2>
<p>Si te apetece, bici suave, natación o elíptica de 20 a 40 minutos. Si quieres correr, que sean trotes cortos de 20 a 30 minutos, muy suaves y en terreno blando.</p>
<h2>Días 8 a 14: volver a correr</h2>
<p>Rodajes suaves que vayan creciendo poco a poco. Todavía sin series ni ritmos de competición. Una regla popular dice que hace falta más o menos un día de recuperación por cada milla de carrera, unas 3 o 4 semanas para un maratón, antes de volver a competir fuerte. No es exacta, pero apunta en la buena dirección.</p>
<h2>Señales para frenar</h2>
<ul><li><strong>Pulso en reposo más alto de lo normal</strong>, 5 pulsaciones o más, al despertar.</li>
<li><strong>Dolor localizado</strong> en un punto concreto de un hueso o un tendón, que no mejora o empeora al correr. Esto no son agujetas: consúltalo con un profesional sanitario.</li>
<li>Cansancio que no se va, mal sueño o falta de ganas de entrenar.</li></ul>
<h2>Míralo en tus datos</h2>
<p>Después de la carrera tu frescura cae en picado y tu fatiga se dispara. Es buena señal que la frescura vuelva a valores positivos antes de meter intensidad otra vez. Sube tus entrenos al <a href="../laboratorio.html">informe del laboratorio</a> para ver tu forma, tu fatiga y tu frescura día a día.</p>"""),

    dict(slug="pulso-maximo-220-menos-edad", date="2026-12-08",
         title="Por qué «220 menos tu edad» falla y cómo medir tu pulso máximo real",
         summary="La fórmula más famosa del deporte puede fallar más de 10 pulsaciones. De dónde sale, qué alternativas hay y cómo medir tu pulso máximo con seguridad.",
         body="""<p>Casi todo el mundo ha calculado alguna vez su pulso máximo restando su edad a 220. El problema es que esa fórmula da una media de población, no tu valor. Y si el pulso máximo está mal, todas tus zonas están mal.</p>
<h2>De dónde sale</h2>
<p>La fórmula se popularizó a principios de los años 70 a partir de una recopilación de datos de estudios muy distintos entre sí, y nunca se pensó para calcular el pulso máximo de una persona concreta. Las revisiones posteriores encontraron que la desviación entre personas de la misma edad ronda las <strong>10 a 12 pulsaciones</strong>. Dos corredores de 40 años pueden tener 170 y 195 de máximo.</p>
<h2>¿Hay fórmulas mejores?</h2>
<p>La de Tanaka (<strong>208 − 0,7 × edad</strong>), de 2001, se ajusta mejor en promedio, sobre todo a partir de los 40. Pero sigue siendo una media: el error individual es parecido. Sirve para empezar, no para afinar.</p>
<h2>Cómo medirlo de verdad</h2>
<p>La forma más fiable es una prueba de esfuerzo médica. En el campo, una alternativa habitual:</p>
<ul><li>Calienta bien, 15 a 20 minutos, con unos progresivos.</li>
<li>Haz 3 repeticiones de unos 3 minutos cuesta arriba, cada una más fuerte que la anterior, la última a tope.</li>
<li>Usa una <strong>banda de pecho</strong>: los sensores de muñeca suelen fallar en esfuerzos muy intensos.</li>
<li>Tu pulso máximo es aproximadamente el valor más alto que veas.</li></ul>
<p>También vale el pulso más alto que hayas registrado al final de una carrera de 5K o 10K en la que lo diste todo.</p>
<p><strong>Importante:</strong> haz esta prueba solo si estás sano y acostumbrado a entrenar. Si tienes factores de riesgo cardiovascular, más de 35 años y vienes del sedentarismo, o algún síntoma, hazte antes un reconocimiento médico.</p>
<h2>Y mejor todavía: el umbral</h2>
<p>Para fijar zonas, el pulso o el ritmo umbral (lo que puedes sostener unos 60 minutos) suele ser más útil que el máximo, porque refleja tu forma actual y no solo tu genética.</p>
<p>Con tu pulso máximo y en reposo, o tu umbral, calcula tus zonas en la <a href="../calculadora-zonas-entrenamiento.html">calculadora de zonas</a>.</p>"""),

    dict(slug="como-poner-entreno-en-garmin", date="2026-12-10",
         title="Cómo poner un entreno en tu reloj Garmin (y saber si lo has cumplido)",
         summary="Tres formas de llevar un entreno estructurado a tu Garmin, Coros, Suunto o Wahoo: a mano, con un plan gratis de ENDURACE LAB o directo desde tu calendario. Y cómo comprobar después si lo hiciste.",
         body="""<p>Salir a hacer series mirando el móvil o intentando recordar «eran 6 de 800 con 2 minutos de recuperación» es la mejor forma de hacerlas mal. Si el entreno está en tu reloj, él te dice cuándo empieza cada serie, a qué ritmo vas y cuánto te queda. Solo tienes que correr.</p>
<h2>Qué es un entreno estructurado</h2>
<p>Es un entreno dividido en pasos: calentamiento, series, recuperaciones y vuelta a la calma, cada uno con su duración (tiempo o distancia) y su objetivo (ritmo, pulso o potencia). Por ejemplo:</p>
<ul><li>Calentamiento: 15 min suave.</li>
<li>6 × (800 m a ritmo de 5K + 2 min trotando).</li>
<li>Vuelta a la calma: 10 min suave.</li></ul>
<p>En el reloj, cada paso aparece en pantalla con su objetivo, y el reloj vibra cuando toca cambiar.</p>
<h2>Opción 1: a mano, en Garmin Connect</h2>
<p>En la app Garmin Connect, ve a la sección de <strong>Entrenamiento</strong> → <strong>Entrenamientos</strong> → <strong>Crear entrenamiento</strong>. Eliges el deporte, añades los pasos uno a uno y, al guardarlo, lo programas en el calendario o lo envías al reloj. Funciona, pero cada entreno te lleva varios minutos y tienes que saber qué ritmos poner.</p>
<h2>Opción 2: un plan gratis que se pone solo</h2>
<p>En <a href="../entrenos.html">Entrenos de ENDURACE LAB</a> eliges tu objetivo (empezar a correr, mejorar tu 10K, media maratón, triatlón, bici o natación) y tienes la semana hecha, <strong>con tus ritmos</strong>. Cada día te dice qué hacer y por qué, y puedes cambiar cualquier paso. Si prefieres hacerte tu propio entreno, eliges deporte, qué te apetece y cuánto tiempo tienes, y se monta en un minuto.</p>
<h2>Opción 3: que llegue solo a tu reloj</h2>
<p>Desde el mismo sitio lo envías con un toque:</p>
<ul><li><strong>Garmin:</strong> conectas tu cuenta de Garmin Connect una vez y los entrenos aparecen en el calendario del reloj el día que tocan.</li>
<li><strong>Coros, Suunto o Wahoo:</strong> a través de Intervals.icu (gratuito), que los pasa a tu reloj.</li></ul>
<p>Después solo tienes que sincronizar el reloj. El día del entreno lo encontrarás en el calendario o en la lista de entrenamientos.</p>
<h2>¿Lo hiciste? Compruébalo sin apuntar nada</h2>
<p>Si conectas Garmin, cuando terminas la actividad vuelve sola a tu calendario de ENDURACE LAB: el entreno se marca como <strong>hecho</strong> y ves al lado lo previsto y lo que hiciste de verdad (tiempo, distancia, pulso y potencia). Los días que no salieron se quedan en rojo, para que veas tu semana de un vistazo.</p>
<p>Y con esas actividades se actualiza tu <a href="../laboratorio.html">informe del laboratorio</a>: forma, fatiga y frescura, y si tus rodajes suaves son suaves de verdad.</p>
<h2>Tres consejos para que funcione</h2>
<ul><li><strong>Pon ritmos realistas.</strong> Si los objetivos son demasiado rápidos, el reloj te pitará todo el rato y acabarás ignorándolo. Usa tu marca reciente en 10K o tu ritmo umbral.</li>
<li><strong>Revisa el pulso máximo y las zonas del reloj.</strong> Si están mal, los objetivos por pulso también lo estarán. Puedes calcularlas en la <a href="../calculadora-zonas-entrenamiento.html">calculadora de zonas</a>.</li>
<li><strong>Si un día no puedes, muévelo</strong> en vez de saltártelo. Desde el calendario lo cambias de día y se cambia también en el reloj.</li></ul>
<p>Pruébalo con tu próxima sesión de series: <a href="../entrenos.html">elige un plan o crea tu entreno</a>, envíalo y sal a correr.</p>"""),

    dict(slug="regla-80-20-entrenamiento", date="2026-12-10",
         title="La regla 80/20: cómo saber si entrenas demasiado fuerte",
         summary="Qué es el entrenamiento 80/20, de dónde viene, por qué la mayoría de populares hace lo contrario y cómo comprobar tu reparto real de intensidad.",
         body="""<p>Si cada entreno lo terminas cansado, probablemente no estás entrenando más, sino peor. Los mejores deportistas de resistencia hacen la mayor parte de su entrenamiento sorprendentemente suave.</p>
<h2>De dónde viene</h2>
<p>El fisiólogo Stephen Seiler analizó cómo entrenaban deportistas de élite de resistencia: esquí de fondo, remo, ciclismo y atletismo. Vio un patrón que se repetía: <strong>alrededor del 80 % de las sesiones eran a baja intensidad</strong> y el 20 % restante, duras de verdad. Muy poco en medio.</p>
<h2>Lo que hacen muchos populares</h2>
<p>Lo contrario: casi todos los rodajes en la «zona gris», a un ritmo cómodo pero no suave. Es demasiado duro para recuperar y demasiado suave para mejorar tu techo. El resultado es cansancio acumulado y estancamiento.</p>
<h2>Cómo saber qué es suave</h2>
<ul><li><strong>Prueba del habla:</strong> puedes mantener una conversación con frases completas.</li>
<li><strong>Por pulso:</strong> por debajo de tu primer umbral, más o menos tus zonas 1 y 2.</li>
<li><strong>Por sensaciones:</strong> terminas con la sensación de que podrías haber seguido mucho más.</li></ul>
<p>Al principio, correr suave de verdad cuesta: parece demasiado lento. Es normal, y es justo lo que construye tu base aeróbica.</p>
<h2>Cómo aplicarlo</h2>
<ul><li>Con 5 entrenos por semana: 4 suaves y 1 duro. Con 7 a 9: uno o dos días de calidad.</li>
<li>Los días duros, que sean duros: series, umbral o ritmo de carrera.</li>
<li>Si vas muy justo de tiempo (menos de 4 horas por semana), algo más de intensidad puede tener sentido, pero los rodajes siguen siendo suaves.</li></ul>
<h2>Comprueba tu reparto real</h2>
<p>Lo que creemos que hacemos y lo que hacemos no suele coincidir. El <a href="../laboratorio.html">informe del laboratorio</a> te dice cuánto tiempo pasas en cada zona y si tu reparto es polarizado, piramidal o tienes demasiada zona media. Necesita archivos con pulso (FIT, GPX o TCX) o la exportación de TrainingPeaks o Intervals.icu.</p>"""),

    dict(slug="exportar-datos-garmin-strava-intervals", date="2026-12-12",
         title="Cómo sacar tus entrenos de Garmin, Strava, Intervals.icu o TrainingPeaks",
         summary="Paso a paso para descargar tus actividades de cada plataforma y analizarlas gratis: forma, fatiga, intensidad y eficiencia.",
         body="""<p>Tu reloj guarda meses de datos que casi nunca miras con calma. Sacarlos es más fácil de lo que parece. Así se hace en cada plataforma.</p>
<h2>Intervals.icu: la forma más cómoda</h2>
<p>Intervals.icu es gratis y se conecta con Garmin, Coros, Polar, Suunto, Wahoo y MyWhoosh. Una vez conectado tu reloj, no tienes que descargar nada:</p>
<ul><li>En intervals.icu ve a <em>Settings</em> → <em>Developer Settings</em> y pulsa <em>Generate API Key</em>.</li>
<li>Pégala en «Conecta Intervals.icu» del laboratorio. Se guarda solo en tu dispositivo.</li></ul>
<h2>Garmin Connect</h2>
<ul><li>Desde el ordenador, entra en connect.garmin.com → <em>Actividades</em> → <em>Todas las actividades</em>.</li>
<li>Baja con la rueda hasta que se carguen los meses que quieras.</li>
<li>Pulsa <em>Exportar CSV</em>, arriba a la derecha.</li></ul>
<p>Ese CSV trae el resumen de cada actividad, pero no el tiempo en cada zona. Para el análisis de intensidad, descarga los archivos originales (.FIT) de cada actividad desde el icono de la rueda, o usa Intervals.icu.</p>
<h2>Strava</h2>
<ul><li>En strava.com: tu foto → <em>Ajustes</em> → <em>Mi cuenta</em> → <em>Descarga o elimina tu cuenta</em> → <em>Solicitar archivo</em>.</li>
<li>Te llega un correo con un ZIP. Súbelo tal cual o solo el archivo <em>activities.csv</em> que hay dentro.</li></ul>
<h2>TrainingPeaks</h2>
<ul><li>Desde el ordenador, abre los ajustes de tu cuenta → <em>Export Data</em> → <em>Workout Summary</em>.</li>
<li>Elige las fechas y descarga el CSV. Es el más completo: trae la carga (TSS) y los minutos por zona.</li></ul>
<h2>Coros, Polar, Suunto, Wahoo y MyWhoosh</h2>
<p>Descarga los archivos .FIT, .GPX o .TCX desde su app o web y súbelos todos a la vez o en un ZIP. Con MyWhoosh, lo más cómodo es conectarlo directamente a Intervals.icu.</p>
<h2>¿Cuántos meses?</h2>
<p>Lo ideal es de <strong>3 a 6 meses</strong>: es lo que hace falta para calcular bien tu forma y ver si tu eficiencia mejora.</p>
<p>Sube lo que hayas descargado al <a href="../laboratorio.html">informe del laboratorio</a>. Se analiza en tu navegador y, si quieres, se guarda en tu cuenta para que la próxima vez salga directamente.</p>"""),

    # Publicado a mano el 16-dic-2026 sin pasar por aquí: recuperado para que salga en el blog y en el sitemap
    dict(slug="saltarse-un-entreno", date="2026-12-16",
         title='Hoy no puedo entrenar: qué hacer con el entreno que te saltas',
         summary='Moverlo, recortarlo o dejarlo pasar: cómo decidirlo según el tipo de sesión, y por qué un entreno perdido no cambia tu forma.',
         body="""<p>Trabajo, niños, un catarro o simplemente un día sin fuerzas. Saltarse un entreno le pasa a todo el mundo y en cualquier plan. Lo que sí marca la diferencia es cómo reaccionas: querer recuperarlo todo metiendo dos sesiones duras seguidas suele salir peor que dejarlo pasar.</p>
<h2>Un entreno no cambia tu forma</h2>
<p>Tu forma (el CTL que ves en los gráficos) es la media de tu carga de las últimas seis semanas, más o menos. Una sesión perdida la baja apenas un par de puntos. En cambio, acumular fatiga para compensarla sí puede costarte la semana siguiente entera.</p>
<h2>Primero, mira qué sesión era</h2>
<ul><li><strong>Rodaje suave o recuperación:</strong> déjalo pasar. Es la que menos se echa de menos.</li>
<li><strong>Sesión clave</strong> (series, umbral o tirada larga): muévela si puedes, mejor al siguiente día libre y sin dejar dos días duros seguidos.</li>
<li><strong>Fuerza o técnica:</strong> pásala a un día suave. Combina bien con un rodaje corto.</li></ul>
<h2>Tres reglas para moverlo</h2>
<ul><li><strong>Nunca dos días duros seguidos.</strong> Entre unas series y la tirada larga, al menos un día suave o de descanso.</li>
<li><strong>Lejos de la carrera.</strong> Si estás en la semana de la carrera, mejor saltarla que apretar de más.</li>
<li><strong>Si la semana ya va justa, recorta.</strong> Hacer la mitad de una sesión clave, por ejemplo 3 series en vez de 6, vale más que nada y no te deja hundido para los días siguientes.</li></ul>
<h2>Si es por cansancio o porque estás enfermo</h2>
<p>A veces el cuerpo avisa: pulso en reposo cinco o más pulsaciones por encima de lo normal, sueño malo varios días o ninguna gana de entrenar. Ahí lo inteligente es descansar, no mover la sesión.</p>
<p>Una pauta habitual con los catarros: si los síntomas son solo de cuello para arriba (mocos, algo de garganta), puedes moverte suave si te apetece; si son de cuello para abajo (fiebre, dolor muscular, pecho cargado), descanso. Si tienes fiebre o te notas mal de verdad, consulta con un profesional sanitario antes de volver.</p>
<h2>Cómo hacerlo en ENDURACE LAB</h2>
<p>Si tienes cuenta, en tu pantalla «Hoy» el botón <strong>«Hoy no puedo»</strong> pasa el entreno al siguiente día libre y lo cambia también en tu reloj. Desde el <a href="../entrenos#cal">calendario de Entrenos</a> puedes moverlo al día que quieras, y si aún no tienes plan, elige uno de los <a href="../entrenos#planes">planes de semana gratis</a>.</p>"""),
]

# Del 24-dic-2026 al 15-ene-2027, uno cada 2 días (en un archivo aparte para que este no crezca tanto)
from articulos_enero import ENERO  # noqa: E402
PROGRAMADOS += ENERO
