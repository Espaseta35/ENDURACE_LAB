"""Artículos del blog del 24-dic-2026 al 15-ene-2027 (uno cada 2 días). Se suman a PROGRAMADOS.
Pensados para búsquedas concretas en español: Garmin, San Silvestre, empezar en enero, maratón, media, 10K."""

ENERO = [
    dict(slug="zonas-pulso-garmin", date="2026-12-24",
         title="Cómo poner tus zonas de pulso en tu Garmin (y por qué las de fábrica fallan)",
         summary="Paso a paso para cambiar las zonas de frecuencia cardiaca en Garmin Connect y en el reloj, con tus valores reales en vez de los que vienen por defecto.",
         body="""<p>Tu Garmin calcula las zonas de pulso con un pulso máximo estimado a partir de tu edad. Si ese máximo está mal, todas las zonas lo están: los rodajes «en zona 2» pueden ser en realidad zona 3, y el reparto de intensidad que te enseña el reloj deja de tener sentido.</p>
<h2>1. Calcula tus zonas reales</h2>
<p>Necesitas dos datos: tu <strong>pulso máximo real</strong> (el más alto que hayas visto en un esfuerzo máximo reciente, no el de «220 menos tu edad») y tu <strong>pulso en reposo</strong> (al despertar, aún tumbado). Con los dos, la <a href="../calculadora-zonas-entrenamiento">calculadora de zonas</a> te da los límites de cada zona por el método de la reserva (Karvonen).</p>
<h2>2. Cámbialas en la app Garmin Connect</h2>
<ul><li>Abre Garmin Connect y entra en <em>Más</em> (o el menú ☰) → <em>Configuración</em> → <em>Configuración de usuario</em>.</li>
<li>Busca <em>Zonas de frecuencia cardiaca</em>. Escribe tu pulso máximo y tu pulso en reposo.</li>
<li>Elige el cálculo por <em>% de reserva de frecuencia cardiaca</em> (FCR) si quieres que coincida con la calculadora, o ajusta los límites de cada zona a mano.</li>
<li>Sincroniza el reloj para que se guarden.</li></ul>
<p>Según el modelo y la versión de la app, los nombres de los menús pueden cambiar un poco. En muchos relojes también puedes hacerlo desde el propio reloj, en <em>Perfil de usuario</em> → <em>Zonas de frecuencia cardiaca</em>.</p>
<h2>3. Una zona por deporte</h2>
<p>Garmin permite zonas distintas para carrera y para bici. Merece la pena: en bici el pulso suele ir unas pulsaciones más bajo para el mismo esfuerzo. Si haces triatlón, configura al menos esas dos.</p>
<h2>4. Revísalas cada pocos meses</h2>
<p>El pulso máximo cambia poco, pero el pulso en reposo baja cuando mejoras la forma. Revisa tus zonas cada 2 o 3 meses, o después de una carrera en la que veas un máximo más alto del que tenías.</p>
<p>Con las zonas bien puestas, los entrenos que envías desde <a href="../entrenos">Entrenos</a> y el reparto de intensidad del <a href="../laboratorio">laboratorio</a> pasan a ser fiables. Si tienes dudas con el máximo, lee <a href="pulso-maximo-220-menos-edad">por qué 220 menos tu edad no es tu pulso máximo</a>.</p>"""),

    dict(slug="ritmo-san-silvestre", date="2026-12-26",
         title="San Silvestre: a qué ritmo salir para no hundirte en el kilómetro 3",
         summary="Cómo calcular tu ritmo para la San Silvestre, qué hacer con la salida masiva y por qué en una carrera popular de fin de año casi todo el mundo sale demasiado rápido.",
         body="""<p>La San Silvestre es la carrera más divertida del año y también la peor corrida: miles de personas, disfraces, calor de multitud y una salida en la que todo el mundo se lanza. El resultado es siempre el mismo: un primer kilómetro rapidísimo y un tercero que se hace eterno.</p>
<h2>Tu ritmo, a partir de una marca real</h2>
<p>Si has corrido un 5K o un 10K en los últimos meses, usa esa marca. La <a href="../calculadora-ritmo-maraton">calculadora de tiempos y ritmos</a> te dice cuánto harías en otra distancia, y la de <a href="../calculadora-ritmo-tiempo">ritmo y tiempo</a> te da los pasos por cada kilómetro. Si tu San Silvestre es de 10 km, tienes las tablas ya hechas para <a href="../ritmo/10k-en-45-minutos">45</a>, <a href="../ritmo/10k-en-50-minutos">50</a>, <a href="../ritmo/10k-en-55-minutos">55</a> y <a href="../ritmo/10k-en-60-minutos">60 minutos</a>.</p>
<h2>La salida: cuenta con perder tiempo</h2>
<ul><li>En las grandes, el primer kilómetro puede irse 20 o 30 segundos más lento por la gente. No intentes recuperarlo de golpe en el segundo.</li>
<li>Si la salida está despejada, el error es el contrario: irse 15 segundos por encima de tu ritmo sin notarlo. Mira el reloj a los 400 m.</li>
<li>El GPS falla entre edificios altos. Fíate más de las sensaciones y de los carteles de cada kilómetro que del ritmo instantáneo.</li></ul>
<h2>Cómo repartir el esfuerzo</h2>
<p>Los dos primeros kilómetros tienen que parecerte fáciles. Del 3 al penúltimo, a tu ritmo, aguantando. El último, lo que quede. Es la forma de terminar adelantando gente en vez de al revés.</p>
<h2>Si vas disfrazado o con amigos</h2>
<p>Entonces no es una carrera, es una fiesta. Sal con ellos, para en los avituallamientos y disfruta. La marca puede esperar a enero.</p>
<p>Y si quieres empezar el año con un objetivo, en <a href="../planes/">planes</a> tienes una semana tipo para mejorar tu 10K o preparar una media.</p>"""),

    dict(slug="crear-entreno-series-garmin", date="2026-12-28",
         title="Cómo crear un entreno de series en Garmin Connect (y la forma rápida)",
         summary="Paso a paso para crear un entreno estructurado de series en Garmin Connect y enviarlo al reloj, y cómo hacerlo en un minuto con tus ritmos.",
         body="""<p>Un entreno estructurado es el que el reloj te va guiando: calentamiento, series con su ritmo objetivo, recuperaciones y vuelta a la calma. El reloj pita cuando cambias de paso y te avisa si vas rápido o lento. Para las series es una gran ayuda.</p>
<h2>En Garmin Connect, paso a paso</h2>
<ul><li>En la app, entra en <em>Más</em> → <em>Entrenamiento y planificación</em> → <em>Entrenamientos</em> → <em>Crear entrenamiento</em>, y elige el deporte. En la web, está en <em>Entrenamiento y planificación</em> → <em>Entrenamientos</em>.</li>
<li>Deja el paso de <em>Calentamiento</em> y ponle una duración (por ejemplo, 15 minutos).</li>
<li>Añade un paso de <em>Correr</em> con la distancia de la serie (por ejemplo, 1 km) y un objetivo de ritmo, y uno de <em>Recuperar</em> (2 minutos).</li>
<li>Mete los dos dentro de un bloque de <em>Repetir</em> y pon el número de series.</li>
<li>Añade la <em>Vuelta a la calma</em>, guarda y pulsa <em>Enviar al dispositivo</em>, o prográmalo en el calendario.</li></ul>
<p>Los nombres pueden variar un poco según la versión de la app, pero la idea es la misma en todos los modelos.</p>
<h2>Qué ritmo poner en cada serie</h2>
<p>Es lo que más falla. Un ritmo demasiado ambicioso convierte la sesión en un sufrimiento y las últimas series salen mucho más lentas. Las series largas (de 3 a 5 minutos) van a tu ritmo de 5K; el umbral, a un ritmo que podrías aguantar alrededor de una hora. Puedes sacar los tuyos con la <a href="../calculadora-vo2max">calculadora de VO2máx</a> o en las tablas de <a href="../ritmo/">ritmo por objetivo</a>.</p>
<h2>La forma rápida</h2>
<p>En <a href="../entrenos#crear">Entrenos</a> eliges deporte, tipo de sesión, tiempo y nivel, y el entreno se monta solo con tus ritmos, con calentamiento, series y vuelta a la calma. Con Garmin conectado, llega al calendario de tu reloj con un toque. Con Coros, Suunto o Wahoo, a través de Intervals.icu.</p>
<p>Y si lo que buscas es una semana completa, los <a href="../planes/">planes de entrenamiento</a> te dan las sesiones de toda la semana ya ordenadas.</p>"""),

    dict(slug="objetivo-2027", date="2026-12-30",
         title="Cómo elegir tu objetivo para 2027 (y no abandonarlo en febrero)",
         summary="Cómo elegir una carrera, cuánto tiempo necesitas para prepararla y cómo repartir el año para llegar en forma sin quemarte antes.",
         body="""<p>Enero llena los gimnasios y las calles de gente con buenas intenciones. En febrero, muchas se han quedado por el camino. Casi nunca es por falta de ganas: suele ser un objetivo mal elegido o un plan demasiado ambicioso para la vida que tienes.</p>
<h2>1. Elige una carrera con fecha</h2>
<p>«Quiero correr más» no es un objetivo; «quiero hacer la media de marzo» sí. Una fecha te obliga a planificar hacia atrás. Apúntate pronto: pagar la inscripción también ayuda.</p>
<h2>2. Dale el tiempo que necesita</h2>
<ul><li><strong>Empezar a correr hasta 5K:</strong> de 8 a 12 semanas desde cero.</li>
<li><strong>Mejorar tu 10K:</strong> de 6 a 10 semanas.</li>
<li><strong>Media maratón:</strong> de 10 a 14 semanas si ya corres con regularidad.</li>
<li><strong>Maratón:</strong> de 16 a 20 semanas, con una base previa.</li>
<li><strong>Triatlón sprint u olímpico:</strong> de 10 a 16 semanas.</li></ul>
<p>Son plazos orientativos. Pon la fecha en la <a href="../cuenta-atras-carrera">cuenta atrás</a> y te dirá cuántas semanas quedan y en qué fase deberías estar.</p>
<h2>3. Un objetivo principal, no cinco</h2>
<p>Puedes hacer varias carreras, pero elige una que mande. Las demás sirven de entreno o de test. Intentar estar a tope en todas es la forma más rápida de no estarlo en ninguna.</p>
<h2>4. Ajusta el plan a tus días reales</h2>
<p>Si de verdad tienes tres días a la semana, un plan de cinco te hará sentir que fallas cada semana. Mejor tres días que cumples que cinco que no. Los <a href="../planes/">planes de entrenamiento</a> están pensados para 3 a 5 días.</p>
<h2>5. Mide para saber si avanzas</h2>
<p>La motivación sube cuando ves que mejoras. Tu forma, tu fatiga y tu eficiencia te dicen si vas bien aunque las marcas aún no lleguen: lo tienes en el <a href="../laboratorio">laboratorio</a>, con los datos de tu reloj.</p>"""),

    dict(slug="empezar-a-correr-enero", date="2027-01-01",
         title="Empezar a correr en enero: las primeras 8 semanas, sin lesionarte",
         summary="Cuántos días correr, a qué ritmo, cuándo subir y los errores más comunes de quien empieza a correr en enero.",
         body="""<p>Si este año quieres empezar a correr, enero es buen momento: hay motivación y meses por delante. El reto no es empezar, sino seguir en marzo. Estas son las claves de las primeras semanas.</p>
<h2>Tres días a la semana, con descanso entre medias</h2>
<p>Al principio, los tendones y las articulaciones tardan más en adaptarse que el corazón y los pulmones. Por eso conviene dejar un día de descanso entre sesiones aunque te encuentres bien. Tres días a la semana es suficiente para avanzar.</p>
<h2>Correr y caminar no es hacer trampa</h2>
<p>Alternar minutos corriendo muy suave con minutos caminando es la forma más segura de empezar. Poco a poco, los minutos corriendo crecen y los de caminar se acortan. Mucha gente llega a correr 30 minutos seguidos en unas 8 a 10 semanas.</p>
<h2>Más lento de lo que crees</h2>
<p>El error más común es correr demasiado rápido. Si no puedes hablar mientras corres, vas demasiado deprisa. Al empezar no hay ritmo demasiado lento.</p>
<h2>Cuándo subir</h2>
<p>Cuando acabes dos o tres sesiones seguidas con ganas de más. No antes. Si un día te duele algo que no es cansancio normal (rodilla, tibia, tendón de Aquiles), para un par de días.</p>
<h2>Lo que necesitas</h2>
<ul><li>Unas zapatillas de correr cómodas. No hace falta que sean las más caras.</li>
<li>Un reloj ayuda a seguir el plan, pero no es imprescindible.</li>
<li>Un plan sencillo que te diga qué hacer cada día.</li></ul>
<p>El <a href="../planes/plan-empezar-a-correr">plan para empezar a correr</a> tiene tres sesiones a la semana alternando correr y caminar, con cada sesión explicada. En <a href="../entrenos?plan=empezar#planes">Entrenos</a> se monta con tu nivel y te llega al reloj, que te va diciendo cuándo correr y cuándo caminar.</p>"""),

    dict(slug="kilometros-semana-maraton", date="2027-01-03",
         title="¿Cuántos kilómetros a la semana hay que correr para un maratón?",
         summary="Cuánto suele correr quien hace un maratón en 3:00, 3:30, 4:00 o 4:30, cómo subir sin lesionarte y por qué el número importa menos que cómo lo repartes.",
         body="""<p>Es de las preguntas más buscadas por quien prepara su primer maratón. No hay un número mágico, pero sí rangos orientativos y algunas reglas que funcionan para casi todo el mundo.</p>
<h2>Rangos orientativos</h2>
<p>En las semanas fuertes de la preparación (no al principio ni en la última), quien hace estas marcas suele moverse en estos volúmenes:</p>
<div class="scroll"><table><tr><th>Objetivo</th><th>Km a la semana</th></tr>
<tr><td><a href="../ritmo/maraton-en-3-00">Maratón en 3:00</a></td><td>70 a 100</td></tr>
<tr><td><a href="../ritmo/maraton-en-3-30">Maratón en 3:30</a></td><td>55 a 75</td></tr>
<tr><td><a href="../ritmo/maraton-en-4-00">Maratón en 4:00</a></td><td>45 a 60</td></tr>
<tr><td><a href="../ritmo/maraton-en-4-30">Maratón en 4:30</a></td><td>35 a 50</td></tr></table></div>
<p>Hay gente que hace buenas marcas con menos y gente que necesita más. La experiencia, la edad y la genética cuentan mucho.</p>
<h2>Sube poco a poco</h2>
<p>Subir el volumen de golpe es una de las causas más habituales de lesión. Una regla prudente: no subir mucho más de un 10 % de una semana a otra y meter una semana más suave cada 3 o 4.</p>
<h2>La mayor parte, suave</h2>
<p>Más importante que el número es cómo lo repartes. Alrededor del 80 % del tiempo debería ser suave, aunque te parezca demasiado fácil. Lo explico en <a href="regla-80-20-entrenamiento">la regla 80/20</a>.</p>
<h2>La tirada larga</h2>
<p>Suele estar entre 28 y 32 km, o unas 2 h 30 min a 3 h como mucho. Más allá, el cansancio que deja suele compensar poco. Úsala para ensayar el ritmo y la comida: lee <a href="cuantos-geles-maraton">cuántos geles necesitas</a>.</p>
<p>¿Quieres saber si vas bien? El <a href="../laboratorio">laboratorio</a> te enseña tus kilómetros por semana, tu forma y tu fatiga con los datos de tu reloj, y te avisa si subes demasiado rápido.</p>"""),

    dict(slug="conectar-garmin-intervals", date="2027-01-05",
         title="Cómo conectar tu Garmin con Intervals.icu (gratis) y para qué sirve",
         summary="Qué es Intervals.icu, cómo conectarlo con Garmin, Coros, Suunto o Wahoo en dos minutos y cómo usarlo para recibir entrenos y analizar tus datos.",
         body="""<p>Intervals.icu es una web gratuita para analizar entrenamientos, muy popular entre ciclistas y triatletas. Para lo que nos ocupa tiene dos ventajas: recoge todas tus actividades de forma automática y puede enviar entrenos planificados a tu reloj.</p>
<h2>Conectar tu reloj</h2>
<ul><li>Crea una cuenta gratis en intervals.icu.</li>
<li>Entra en <em>Settings</em> y conecta tu cuenta de Garmin Connect (o de Coros, Suunto, Wahoo, Polar…). Acepta los permisos.</li>
<li>Si quieres que los entrenos planificados lleguen al reloj, activa la opción de subir los entrenos a tu dispositivo, en la misma sección.</li></ul>
<p>A partir de ahí, cada actividad que grabes aparece sola en Intervals.icu en unos minutos.</p>
<h2>Conectarlo con ENDURACE LAB</h2>
<ul><li>En intervals.icu ve a <em>Settings</em> → <em>Developer Settings</em> y pulsa <em>Generate API Key</em>.</li>
<li>Pégala en <a href="../entrenos#reloj">Entrenos → Mi reloj</a>. Se guarda solo en tu dispositivo.</li></ul>
<p>Con eso puedes:</p>
<ul><li><strong>Enviar entrenos</strong> creados en Entrenos a tu calendario de Intervals.icu, y de ahí a tu Coros, Suunto o Wahoo.</li>
<li><strong>Ver todas tus actividades</strong> en el calendario, con su página de detalle: gráficas, zonas, recorrido e intervalos.</li>
<li><strong>Cargar tus datos en el laboratorio</strong> con un clic para ver tu forma, tu fatiga y tu eficiencia.</li></ul>
<h2>¿Y si tengo Garmin?</h2>
<p>Con Garmin no necesitas Intervals.icu para recibir entrenos: puedes <a href="../entrenos#reloj">conectar Garmin directamente</a> y los entrenos llegan a tu reloj y las actividades vuelven solas. Intervals.icu sigue siendo útil si quieres ver todo tu historial anterior.</p>
<p>Si prefieres descargar los archivos a mano, aquí tienes <a href="exportar-datos-garmin-strava-intervals">cómo sacar tus entrenos de cada plataforma</a>.</p>"""),

    dict(slug="primera-media-maraton", date="2027-01-07",
         title="Cómo preparar tu primera media maratón: semanas, tiradas y ritmo",
         summary="Cuántas semanas necesitas, cuántos días correr, hasta dónde alargar la tirada larga y a qué ritmo salir en tu primera media maratón.",
         body="""<p>La media maratón es la distancia perfecta para dar el salto después del 10K: exige constancia, pero no tanto como un maratón. Así se prepara la primera.</p>
<h2>Antes de empezar</h2>
<p>Lo ideal es poder correr unos 30 a 40 minutos seguidos sin problema y llevar un par de meses corriendo con regularidad. Si aún no estás ahí, empieza por el <a href="../planes/plan-empezar-a-correr">plan para empezar a correr</a>.</p>
<h2>Cuántas semanas</h2>
<p>De 10 a 12 semanas es un buen plazo para una primera media. Ponle fecha en la <a href="../cuenta-atras-carrera">cuenta atrás</a> para saber en qué fase estás.</p>
<h2>Cuatro días a la semana</h2>
<ul><li><strong>Tirada larga</strong> el fin de semana, a ritmo suave.</li>
<li><strong>Rodaje suave</strong> entre semana.</li>
<li><strong>Umbral</strong>: bloques «cómodamente duros».</li>
<li><strong>Series cortas</strong> para la velocidad.</li></ul>
<p>Es justo lo que tiene el <a href="../planes/plan-media-maraton">plan de media maratón</a>, con cada sesión explicada.</p>
<h2>Hasta dónde alargar la tirada</h2>
<p>Para una primera media, llegar a 16 o 18 km, o a 1 h 45 min o 2 h, es suficiente. No hace falta correr los 21 km antes de la carrera: la emoción del día y el descanso previo hacen el resto.</p>
<h2>A qué ritmo salir</h2>
<p>Elige un objetivo realista a partir de tu 10K con la <a href="../calculadora-ritmo-maraton">calculadora de tiempos</a> y mira la tabla de tu objetivo: <a href="../ritmo/media-maraton-en-2-00">2:00</a>, <a href="../ritmo/media-maraton-en-1-50">1:50</a>, <a href="../ritmo/media-maraton-en-1-45">1:45</a>… Los primeros 3 km tienen que parecerte fáciles.</p>
<h2>Comer y beber</h2>
<p>Si vas a tardar más de 1 h 30 min, lleva un gel o dos y pruébalos antes en las tiradas largas. Nada nuevo el día de la carrera.</p>"""),

    dict(slug="zona-2-que-es", date="2027-01-09",
         title="Zona 2: qué es, a qué ritmo correr y por qué todo el mundo habla de ella",
         summary="Qué es la zona 2, cómo saber si estás en ella con el pulso o con la respiración, y por qué entrenar suave te hace más rápido.",
         body="""<p>La zona 2 se ha puesto de moda, pero no es nueva: es la intensidad a la que los deportistas de resistencia han hecho siempre la mayor parte de su entrenamiento. Es suave, cómoda y, bien hecha, muy eficaz.</p>
<h2>Qué es</h2>
<p>En un modelo de cinco zonas, la zona 2 es la intensidad aeróbica suave: puedes hablar con frases completas, la respiración es tranquila y podrías seguir mucho rato. En el cuerpo, es donde se trabaja la base aeróbica: más mitocondrias, más capilares y más capacidad para usar la grasa como combustible.</p>
<h2>Cómo saber si estás en zona 2</h2>
<ul><li><strong>Por pulso:</strong> según el método, suele quedar alrededor del 60 al 70 % de tu pulso de reserva. Calcula tus límites en la <a href="../calculadora-zonas-entrenamiento">calculadora de zonas</a>, con tu pulso máximo real.</li>
<li><strong>Por sensaciones:</strong> si puedes hablar sin cortar las frases, vas bien. Si solo puedes decir frases cortas, te has pasado.</li>
<li><strong>Por ritmo:</strong> en carrera, suele ser bastante más lento que tu ritmo de maratón. Mira tu rodaje suave en las tablas de <a href="../ritmo/">ritmo por objetivo</a>.</li></ul>
<h2>Por qué te hace más rápido</h2>
<p>Porque te permite entrenar mucho sin acumular demasiada fatiga, y así llegas fresco a las sesiones duras. La mayoría de corredores populares hacen sus rodajes demasiado rápido y sus series demasiado lentas: todo acaba en una zona media que cansa mucho y mejora poco. Lo explico en <a href="regla-80-20-entrenamiento">la regla 80/20</a>.</p>
<h2>Al principio te parecerá ridículo</h2>
<p>Es normal tener que ir muy despacio, o incluso caminar en las cuestas, para no salir de la zona 2. Con las semanas, irás más rápido con el mismo pulso. Esa mejora es tu eficiencia, y la puedes ver en el <a href="../laboratorio">laboratorio</a> con los datos de tu reloj.</p>"""),

    dict(slug="ritmo-maraton-como-saberlo", date="2027-01-11",
         title="A qué ritmo correr tu maratón: cómo saberlo antes de la carrera",
         summary="Cómo estimar tu ritmo de maratón a partir de un 10K o una media, cómo comprobarlo en los entrenos y por qué conviene ser prudente.",
         body="""<p>Elegir el ritmo de maratón es la decisión más importante del día de la carrera. Un poco demasiado rápido y el muro llega en el 30. Un poco demasiado lento y te quedas con la sensación de que podías más. Así se afina.</p>
<h2>1. Parte de una marca reciente</h2>
<p>La mejor referencia es una media maratón de las últimas 6 a 8 semanas. Si no la tienes, un 10K. Con la <a href="../calculadora-ritmo-maraton">calculadora de tiempos y ritmos</a> o la de <a href="../calculadora-vo2max">VO2máx</a> obtienes una estimación de tu maratón.</p>
<h2>2. Ten en cuenta que es optimista</h2>
<p>Las fórmulas suponen que has entrenado bien la distancia. Si tu tirada más larga no ha pasado de 25 km o has corrido pocos kilómetros a la semana, el maratón real suele salir más lento que la estimación. Lo cuento en <a href="tiempo-maraton-segun-10k">cuánto harás en maratón según tu 10K</a>.</p>
<h2>3. Compruébalo en los entrenos</h2>
<p>Mete bloques a ritmo de maratón dentro de tus tiradas largas: por ejemplo, 3 × 5 km a ritmo objetivo en una tirada de 28 km. Si los terminas con sensación de control y el pulso no se dispara, el ritmo es realista.</p>
<h2>4. Mira tus parciales</h2>
<p>Ten claros tus pasos por cada 5 km. En las tablas de ritmo por objetivo los tienes para <a href="../ritmo/maraton-en-3-00">3:00</a>, <a href="../ritmo/maraton-en-3-30">3:30</a>, <a href="../ritmo/maraton-en-4-00">4:00</a>, <a href="../ritmo/maraton-en-4-30">4:30</a> y más.</p>
<h2>5. El día de la carrera, el tiempo manda</h2>
<p>Con calor, viento o mucho desnivel, el ritmo objetivo deja de valer. Me pasó a mí: con calor, ese día manda el pulso. Mejor ajustar en el kilómetro 1 que pagar en el 30.</p>"""),

    dict(slug="series-para-10k", date="2027-01-13",
         title="Las series que mejoran tu 10K: cuatro sesiones que funcionan",
         summary="Series largas, umbral, series cortas y la tirada: qué hace cada sesión, a qué ritmo hacerla y cómo combinarlas en la semana para bajar tu marca de 10K.",
         body="""<p>Para mejorar tu 10K no hace falta hacer series todos los días. Con una o dos sesiones de calidad bien elegidas a la semana y el resto suave, la marca baja. Estas son las cuatro que más funcionan.</p>
<h2>1. Series largas a ritmo de 5K</h2>
<p>Por ejemplo, 5 × 1.000 m o 4 × 1.200 m, con 2 o 3 minutos trotando entre series. Es el estímulo que más sube tu VO2máx. Todas al mismo ritmo: si la primera sale muy rápida, las últimas se hunden.</p>
<h2>2. Umbral</h2>
<p>Por ejemplo, 3 × 10 minutos o 2 × 15 minutos a un ritmo «cómodamente duro», con 2 minutos suaves entre bloques. Te enseña a aguantar un ritmo alto más tiempo, que es justo lo que pide un 10K.</p>
<h2>3. Series cortas</h2>
<p>Por ejemplo, 10 × 200 m rápidos con recuperación completa. Mejoran la velocidad y la economía de carrera. Rápido pero suelto, sin llegar al límite.</p>
<h2>4. La tirada larga</h2>
<p>Entre 60 y 80 minutos suaves. Parece que no tiene nada que ver con el 10K, pero construye la base que te permite aguantar el ritmo en los últimos kilómetros.</p>
<h2>Cómo combinarlas</h2>
<p>Con tres días a la semana: un día de series (alternando largas y umbral cada semana), un rodaje suave y la tirada larga. Con cuatro, añade las series cortas o un segundo rodaje. Es lo que tiene el <a href="../planes/plan-10k">plan para mejorar tu 10K</a>.</p>
<h2>A qué ritmo</h2>
<p>Depende de tu nivel. En las tablas de <a href="../ritmo/10k-en-50-minutos">10K en 50 minutos</a>, <a href="../ritmo/10k-en-45-minutos">45</a> o <a href="../ritmo/10k-en-40-minutos">40</a> tienes los ritmos de cada sesión, y en <a href="../entrenos#crear">Entrenos</a> puedes montar cualquiera de ellas con tus ritmos y mandarla a tu reloj.</p>"""),

    dict(slug="vo2max-que-es-como-mejorarlo", date="2027-01-15",
         title="Qué es el VO2máx, cómo se calcula y cómo mejorarlo",
         summary="Qué mide el VO2máx, qué valores son normales, por qué el de tu reloj es una estimación y qué entrenamientos lo suben más.",
         body="""<p>El VO2máx es uno de los números que más enseñan los relojes y uno de los que más dudas genera. Esto es lo que mide y lo que puedes hacer para subirlo.</p>
<h2>Qué mide</h2>
<p>La cantidad máxima de oxígeno que tu cuerpo puede usar por minuto y por kilo de peso (ml/kg/min). Es tu techo aeróbico: cuanto más alto, más rápido puedes ir antes de llegar al límite.</p>
<h2>Cómo se calcula</h2>
<ul><li><strong>En laboratorio</strong>, con una prueba de esfuerzo con análisis de gases. Es la medida de verdad.</li>
<li><strong>Con una marca de carrera</strong>, como hace la fórmula VDOT de Jack Daniels. Funciona bien si la marca es reciente y la corriste a tope. Pruébalo en la <a href="../calculadora-vo2max">calculadora de VO2máx</a>.</li>
<li><strong>Con tu reloj</strong>, que lo estima a partir del pulso y el ritmo de tus entrenos. Es útil para ver la tendencia, menos para el número exacto.</li></ul>
<h2>Qué valores son normales</h2>
<p>Varía mucho con la edad y el sexo. Como referencia, muchos corredores populares están entre 40 y 55, y los corredores de élite pasan de 70. Más que compararte, fíjate en si el tuyo sube.</p>
<h2>Cómo subirlo</h2>
<ul><li><strong>Series de 3 a 5 minutos</strong> a ritmo de 5K: es el estímulo más directo.</li>
<li><strong>Volumen suave</strong>: la base aeróbica también lo sube, sobre todo si estás empezando.</li>
<li><strong>Constancia</strong>: se nota en 6 a 8 semanas, y se pierde si lo dejas.</li></ul>
<p>Tienes esas sesiones explicadas en <a href="series-para-10k">las series que mejoran tu 10K</a> y una semana tipo en el <a href="../planes/plan-10k">plan para mejorar tu 10K</a>.</p>"""),
]
