"""Contenido de las páginas «Cómo funciona» y «Sobre ENDURACE LAB».
Las genera generar_paginas.py con la misma cabecera y pie que el resto."""

def _card(n, ico, t, p):
    return f'<article class="method-card"><div class="method-top"><span class="card-index">{n}</span><span class="method-icon">{ico}</span></div><h3>{t}</h3><p>{p}</p></article>'

def _feat(n, k, t, que, mira):
    return f'''<article class="cf-feat"><div class="cf-feat-h"><span class="card-index">{n}</span><p class="plan-kicker">{k}</p><h3>{t}</h3></div>
      <div class="cf-feat-b"><p>{que}</p><div class="cf-mira"><b>Qué mirar</b><p>{mira}</p></div></div></article>'''

COMO_FUNCIONA = f'''
  <main class="lab-page cf-page">
    <section class="section section-dark lab-top"><div class="container">
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> CÓMO FUNCIONA</p>
        <h1>DE TU RELOJ<br><span class="orange">A UNA DECISIÓN.</span></h1>
        <p class="section-intro">Tu reloj guarda meses de datos que casi nunca miras con calma. El laboratorio los convierte en un informe que se entiende en un minuto: si estás en forma o solo cansado, cómo repartes la intensidad y si tu motor mejora.</p>
        <div class="hero-actions"><a class="button button-orange" href="laboratorio.html#informe">Analiza tus entrenos <span>↗</span></a><a class="text-link" href="laboratorio.html#informe">o prueba con datos de ejemplo <span>↗</span></a></div>
      </div>
      <div class="method-grid">
        {_card("01", "◉", "EXPORTA", "Descarga tus entrenos de Garmin Connect, Strava, TrainingPeaks o tus archivos FIT, GPX o TCX. O conecta Intervals.icu y cárgalos con un clic, sin descargar nada.")}
        {_card("02", "⌁", "SUBE", "Arrastra el archivo al laboratorio. Se analiza dentro de tu navegador: tu archivo no viaja a ningún servidor.")}
        {_card("03", "▥", "ENTIENDE", "En segundos tienes tu informe: forma y fatiga, intensidad, eficiencia, volumen y nutrición, con lo que significa cada número.")}
        {_card("04", "↗", "SIGUE", "Si creas una cuenta gratis, tus entrenos se guardan y tu informe sale directo cada vez que entras. Sube archivos nuevos y se van sumando.")}
      </div>
    </div></section>

    <section class="section section-dark section-line"><div class="container">
      <div class="section-heading"><p class="eyebrow">TU INFORME</p><h2>CINCO PREGUNTAS.<br><span class="orange">CINCO RESPUESTAS.</span></h2>
      <p class="section-intro">El informe se adapta a tu deporte: triatlón, running, ciclismo u otro de resistencia. Lo ideal es subir de 3 a 6 meses de entrenos.</p></div>
      <figure class="cf-ejemplo" style="margin:0 0 48px;max-width:960px">
        <p class="eyebrow" style="margin-bottom:14px">ASÍ ES TU INFORME</p>
        <img src="informe-ejemplo.webp" alt="Ejemplo de informe del laboratorio: resumen de 72 entrenos, forma 82, fatiga 95 y frescura -13, con la gráfica de forma y fatiga" width="960" height="1204" loading="lazy" style="display:block;width:100%;height:auto;border:1px solid var(--line)">
        <figcaption style="margin-top:12px;font-size:.88rem;color:var(--muted)">Datos de ejemplo. <a class="text-link" href="laboratorio.html#informe">Pruébalo tú con datos de ejemplo o con los tuyos <span>↗</span></a></figcaption>
      </figure>
      <div class="cf-feats">
        {_feat("01", "FORMA Y FATIGA", "¿Estoy en forma o solo cansado?", "Cada entreno suma una carga (TSS) según su duración e intensidad. Con ella se calculan tres líneas: tu <b>forma</b> (la carga de las últimas 6 semanas, que sube despacio), tu <b>fatiga</b> (la de los últimos 7 días, que sube y baja rápido) y tu <b>frescura</b>, que es la diferencia entre las dos.", "Una frescura entre −10 y −30 es la zona en la que se construye forma; por debajo de −30, te estás pasando. Para competir, lo ideal es llegar entre +5 y +25. Si tu archivo no trae TSS, lo estimo con tu pulso.")}
        {_feat("02", "INTENSIDAD", "¿Entreno demasiado fuerte?", "Cuánto de tu tiempo pasas suave, a ritmo medio y fuerte, y qué tipo de reparto tienes: polarizado, piramidal, con mucha zona media o con mucha intensidad.", "Los deportistas de resistencia que mejor progresan hacen la mayor parte de su tiempo suave. Si tienes mucha «zona gris», prueba a hacer los rodajes más suaves y las series más duras.")}
        {_feat("03", "EFICIENCIA", "¿Está mejorando mi motor?", "La velocidad o la potencia que generas por cada pulsación en tus sesiones aeróbicas, semana a semana. Es la forma más directa de ver si tu base aeróbica mejora.", "Si la línea sube, vas más rápido con el mismo pulso: estás mejorando aunque no lo notes en las marcas. El calor y el cansancio la bajan un poco, así que fíjate en la tendencia.")}
        {_feat("04", "VOLUMEN", "¿Cuánto entreno de verdad?", "Tus horas por semana y cómo se reparten entre natación, ciclismo, carrera y otras actividades.", "Subidas bruscas de volumen de una semana a otra son una causa habitual de lesiones. Mejor subir poco a poco y meter una semana más suave cada 3 o 4.")}
        {_feat("05", "NUTRICIÓN", "¿Como lo suficiente para lo que entreno?", "Los hidratos de carbono orientativos que necesitas cada día según las horas que entrenaste.", "Son pautas deportivas generales. Si tienes una condición médica o un objetivo de peso, consúltalo con un dietista-nutricionista.")}
      </div>
      <p class="cf-note">Y además, <b>tu temporada en historias</b>: tus horas, tus kilómetros, tu mejor mes y tu tipo de atleta, con imágenes listas para compartir en Instagram.</p>
    </div></section>

    <section class="section section-dark section-line"><div class="container">
      <div class="section-heading"><p class="eyebrow">CALCULADORAS</p><h2>SIN SUBIR<br><span class="orange">NADA.</span></h2>
      <p class="section-intro">Para cuando solo necesitas un número. Gratis y sin registrarte.</p></div>
      <div class="cf-tools">
        <a href="calculadora-ritmo-maraton.html"><b>Predictor de tiempos</b><span>Tu 5K, 10K, media y maratón a partir de una marca reciente.</span></a>
        <a href="calculadora-zonas-entrenamiento.html"><b>Zonas de entrenamiento</b><span>De pulso, de ritmo y de potencia, con tus valores.</span></a>
        <a href="calculadora-nutricion-carrera.html"><b>Nutrición en carrera</b><span>Hidratos, líquido y sodio según tu tiempo y el calor.</span></a>
        <a href="cuenta-atras-carrera.html"><b>Cuenta atrás</b><span>Cuántas semanas quedan y en qué fase deberías estar.</span></a>
      </div>
    </div></section>

    <section class="section section-dark section-line"><div class="container">
      <div class="section-heading"><p class="eyebrow">GRATIS, CON CUENTA O PRO</p><h2>TÚ ELIGES<br><span class="orange">HASTA DÓNDE.</span></h2></div>
      <div class="cf-plans">
        <article><p class="plan-kicker">SIN REGISTRARTE</p><h3>Gratis</h3><ul><li>Informe completo cada vez que subes un archivo</li><li>Todas las calculadoras</li><li>No se guarda nada</li></ul></article>
        <article><p class="plan-kicker">CON CUENTA GRATIS</p><h3>Tu panel</h3><ul><li>Tu informe sale directo al entrar</li><li>Tus últimos 6 meses de entrenos guardados</li><li>Calendario con tus carreras A, B y C</li><li>Historial de tus 3 últimos informes</li></ul><a class="text-link" href="mi-cuenta?modo=crear">Crear cuenta <span>↗</span></a></article>
        <article class="on"><p class="plan-kicker">LAB PRO · PRÓXIMAMENTE</p><h3>Al completo</h3><ul><li>Tu semana ideal y tu estado de cada día</li><li>Récords, constancia, riesgo de sobrecarga y previsión de tu carrera</li><li>2 años de entrenos e historial ilimitado</li><li>Comparador de periodos e informes en PDF</li></ul><a class="text-link" href="pro">Conoce LAB PRO <span>↗</span></a></article>
      </div>
    </div></section>

    <section class="section section-dark section-line"><div class="container cf-two">
      <div><p class="eyebrow">TUS DATOS</p><h2>SON TUYOS.</h2></div>
      <div class="seo-text"><p>El análisis se hace <strong>en tu navegador</strong>. Si no creas una cuenta, tu archivo no sale de tu dispositivo y no se guarda nada.</p>
      <p>Si creas una cuenta, se guarda un resumen de cada entreno y tus informes para que no tengas que volver a subirlos. Solo los ves tú, y puedes descargarlos o borrarlos cuando quieras desde tu panel. Si conectas Intervals.icu, tu clave se queda solo en tu dispositivo.</p>
      <p>Más detalles en la <a href="privacidad.html">política de privacidad</a>.</p></div>
    </div></section>

    <section class="section section-dark section-line"><div class="container cf-two">
      <div><p class="eyebrow">CON LOS PIES EN EL SUELO</p><h2>LO QUE NO HACE.</h2></div>
      <div class="seo-text"><ul>
        <li><strong>Son estimaciones.</strong> Dependen de que tus umbrales (FTP, ritmo o pulso umbral) estén bien. Si no lo están, el informe te avisa cuando ve números que no cuadran.</li>
        <li><strong>Tus sensaciones también cuentan.</strong> Los datos ayudan a decidir, pero el sueño, el estrés o un catarro no salen en el reloj.</li>
        <li><strong>No es consejo médico.</strong> Si tienes dolor, una lesión o una condición médica, consulta con un profesional sanitario.</li>
      </ul></div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">PRUÉBALO</p><h2>UN MINUTO.<br><span>TUS DATOS.</span></h2><p>Sube tus entrenos o prueba con datos de ejemplo.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="laboratorio.html#informe">Analiza tus entrenos ↗</a><a class="text-link" href="sobre.html">Quién está detrás <span>↗</span></a></div></div></section>
  </main>
'''

SOBRE = '''
  <main class="lab-page cf-page">
    <section class="section section-dark lab-top"><div class="container">
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> SOBRE ENDURACE LAB</p>
        <h1>BUILT ON DATA.<br><span class="orange">DRIVEN BY ENDURANCE.</span></h1>
        <p class="section-intro">ENDURACE LAB es un laboratorio gratuito para deportistas de resistencia: traduce los datos de tu reloj en decisiones que se entienden.</p>
      </div>
    </div></section>

    <section class="section section-light"><div class="container about-grid">
      <figure class="about-photo"><img src="sobre-mi.jpg" alt="Joan corriendo por un puente con Toledo al fondo" width="960" height="1200" loading="lazy"><figcaption>JOAN · FUNDADOR</figcaption></figure>
      <div class="about-copy">
        <p class="eyebrow">QUIÉN ESTÁ DETRÁS</p>
        <h2>SOY JOAN.<br><span class="orange">ME MUEVEN LOS DATOS Y EL DEPORTE.</span></h2>
        <p>Soy triatleta aficionado y científico de datos, con un grado en Estadística Empresarial y un máster en Inteligencia Artificial. He corrido maratones, con una mejor marca de 3:12, y he terminado un triatlón de media distancia en menos de cinco horas.</p>
        <p>Preparando esas carreras me di cuenta de algo: tenía cientos de sesiones registradas y casi nunca las miraba con calma. Y cuando las miraba, no siempre me decían la verdad. Durante semanas, mis rodajes suaves marcaban una carga imposible porque tenía el ritmo umbral desactualizado, y todos mis números estaban inflados sin que yo lo supiera.</p>
        <p>ENDURACE LAB nace de ahí: de querer una herramienta que lea tus datos, te avise cuando algo no cuadra y te diga en lenguaje normal cómo estás y qué te conviene.</p>
        <div class="about-facts"><div><strong>3:12</strong><span>Mejor marca personal en maratón</span></div><div><strong>&lt;5 h</strong><span>Triatlón de media distancia</span></div><div><strong>117+</strong><span>Sesiones analizadas en mi preparación</span></div></div>
        <p class="small-note">La experiencia deportiva y la formación en análisis de datos no equivalen a una titulación oficial de entrenador. ENDURACE LAB ofrece herramientas de análisis, no un servicio sanitario ni de entrenamiento personal.</p>
      </div>
    </div></section>

<!--CALELLA-->
    <section class="section section-dark"><div class="container">
      <div class="section-heading"><p class="eyebrow">EN QUÉ CREEMOS</p><h2>CUATRO<br><span class="orange">PRINCIPIOS.</span></h2></div>
      <div class="method-grid">
        <article class="method-card"><div class="method-top"><span class="card-index">01</span><span class="method-icon">◉</span></div><h3>GRATIS LO ESENCIAL</h3><p>El informe y las calculadoras son gratis y sin registrarte. Saber cómo estás no debería costar dinero.</p></article>
        <article class="method-card"><div class="method-top"><span class="card-index">02</span><span class="method-icon">⌁</span></div><h3>TUS DATOS, TUYOS</h3><p>Todo se analiza en tu navegador. Si guardas algo en tu cuenta, solo lo ves tú y lo borras cuando quieras.</p></article>
        <article class="method-card"><div class="method-top"><span class="card-index">03</span><span class="method-icon">▥</span></div><h3>FÁCIL DE ENTENDER</h3><p>Cada número viene con lo que significa y qué hacer con él. Sin jerga innecesaria.</p></article>
        <article class="method-card"><div class="method-top"><span class="card-index">04</span><span class="method-icon">↗</span></div><h3>HONESTO</h3><p>Son estimaciones y lo decimos. Los datos ayudan a decidir; tus sensaciones también cuentan.</p></article>
      </div>
    </div></section>

    <section class="section section-dark section-line"><div class="container cf-two">
      <div><p class="eyebrow">HACIA DÓNDE VA</p><h2>ESTO<br>ACABA DE<br><span class="orange">EMPEZAR.</span></h2></div>
      <div class="seo-text">
        <p>El laboratorio ya lee <strong>Garmin, Strava, Intervals.icu, TrainingPeaks</strong> y archivos de Coros, Polar, Suunto, Wahoo y MyWhoosh. Con una cuenta gratis, tu informe te espera cada vez que entras.</p>
        <p>Lo siguiente es <a href="pro"><strong>LAB PRO</strong></a>: tu semana ideal según tu forma y tu carrera, tu estado de cada día y análisis más profundos de tu evolución.</p>
        <p>Cada semana publico en el <a href="blog.html">blog</a> y en redes ideas y experimentos sobre entrenamiento con datos. Si echas algo en falta, escríbeme: el laboratorio crece con lo que me pedís.</p>
      </div>
    </div></section>

    <section class="section section-dark section-line" id="contacto"><div class="container">
      <style>
        .ct-head{display:flex;justify-content:space-between;align-items:end;gap:30px;flex-wrap:wrap;margin-bottom:34px}
        .ct-head h2{font-size:clamp(2.8rem,6vw,4.6rem)}
        .ct-head p:not(.eyebrow){max-width:420px;margin:0;color:var(--muted)}
        .ct-grid{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:14px}
        .ct{position:relative;display:flex;flex-direction:column;gap:6px;min-height:230px;padding:26px;border:1px solid var(--line);background:#101419;color:var(--white);text-decoration:none;overflow:hidden;transition:border-color .2s,transform .2s}
        .ct:hover{border-color:var(--orange);transform:translateY(-2px)}
        .ct-i{display:grid;place-items:center;width:52px;height:52px;border-radius:14px;background:rgba(255,107,44,.13);color:var(--orange)}
        .ct-i svg{width:26px;height:26px}
        .ct b{margin-top:26px;font:700 1.9rem/1 var(--font-head);text-transform:uppercase}
        .ct .ct-h{color:var(--orange);font-weight:600;font-size:.92rem;word-break:break-all}
        .ct .ct-d{flex:1;color:var(--muted);font-size:.88rem;line-height:1.45}
        .ct .ct-go{margin-top:14px;font-size:.78rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
        .ct .ct-go span{color:var(--orange);padding-left:6px}
        .ct-ig{background:linear-gradient(150deg,#2a1a0f,#101419 70%);border-color:#4a3020}
        .ct-ig .ct-i{background:var(--orange);color:#111}
        @media(max-width:900px){.ct-grid{grid-template-columns:1fr}.ct{min-height:0;padding:22px}.ct b{margin-top:18px}}
        .app .ct{border-radius:18px}
      </style>
      <div class="ct-head">
        <div><p class="eyebrow">CONTACTO</p><h2>HABLEMOS<span class="orange">.</span></h2></div>
        <p>¿Una duda con tu informe, una idea para el laboratorio o una colaboración? Escríbeme: contesto yo, sin bots.</p>
      </div>
      <div class="ct-grid">
        <a class="ct ct-ig" href="https://www.instagram.com/endurace_lab/" target="_blank" rel="noopener"><span class="ct-i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></span><b>Instagram</b><span class="ct-h">@endurace_lab</span><span class="ct-d">Reels con datos cada semana y el diario del camino a Calella. Si me escribes por privado, también contesto.</span><span class="ct-go">Sígueme<span aria-hidden="true">↗</span></span></a>
        <a class="ct" href="https://www.tiktok.com/@endurace_lab" target="_blank" rel="noopener"><span class="ct-i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3.1c-1.4.1-2.6-.3-3.9-1.1v5.9c0 3.4-2.3 5.8-5.7 5.8S5 17.9 5.2 14.6c.2-3 2.8-5.2 6-4.8v3.2c-1.4-.3-2.8.5-2.9 1.9-.1 1.5 1 2.6 2.4 2.6 1.5 0 2.5-1.1 2.5-2.8V3h3.4z"/></svg></span><b>TikTok</b><span class="ct-h">@endurace_lab</span><span class="ct-d">Vídeos cortos: mitos, errores y trucos de entrenamiento con números.</span><span class="ct-go">Sígueme<span aria-hidden="true">↗</span></span></a>
        <a class="ct" href="mailto:info@endurace-lab.com"><span class="ct-i" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></span><b>Correo</b><span class="ct-h">info@endurace-lab.com</span><span class="ct-d">Para dudas largas, colaboraciones o marcas.</span><span class="ct-go">Escríbeme<span aria-hidden="true">↗</span></span></a>
      </div>
    </div></section>

    <section class="final-cta"><div class="container final-cta-inner"><p class="eyebrow">TU TURNO</p><h2>NO ENTRENES<br><span>A CIEGAS.</span></h2><p>Sube tus entrenos y descubre dónde estás en un minuto.</p><div class="hero-actions" style="justify-content:center"><a class="button button-orange" href="laboratorio.html#informe">Analiza tus entrenos ↗</a><a class="text-link" href="como-funciona.html">Cómo funciona <span>↗</span></a></div></div></section>
  </main>
'''
