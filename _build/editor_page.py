"""Página del editor de entrenamientos (entrenos.html). La genera generar_paginas.py. Oculta (noindex) mientras se prueba."""

EDITOR = '''
  <main class="lab-page ed-page">
    <style>
      .ed-wrap{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:28px;align-items:start}
      .ed-q{display:flex;align-items:center;gap:10px;font:700 1.25rem var(--font-head);text-transform:uppercase;letter-spacing:.03em;margin:22px 0 12px}
      .ed-q:first-child{margin-top:0}
      .ed-q span{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--orange);color:#111;font-size:.95rem}
      .ed-sports{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
      .ed-sports button,.ed-tipos button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 8px;border:1px solid rgba(255,255,255,.14);background:#0e0e10;color:var(--white);font:600 .9rem var(--font-body);cursor:pointer;transition:.15s}
      .ed-sports i{font-style:normal;color:var(--orange);display:grid}
      .ed-sports button[aria-checked="true"],.ed-tipos button[aria-checked="true"]{border-color:var(--orange);background:rgba(255,91,31,.1);box-shadow:inset 0 0 0 1px var(--orange)}
      .ed-tipos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
      .ed-tipos button{align-items:flex-start;text-align:left;padding:14px}
      .ed-tipos b{font:700 1.15rem var(--font-head);text-transform:uppercase}
      .ed-tipos small{color:var(--muted);font-size:.78rem;line-height:1.35;font-weight:400}
      .ed-para{color:var(--muted);font-size:.92rem;margin:14px 0}
      .ed-bar{display:flex;align-items:flex-end;gap:2px;height:70px;margin:6px 0 16px}
      .ed-bar i{display:block;min-width:3px;border-radius:3px 3px 0 0}
      .ed-list{list-style:none;margin:0 0 6px;padding:0;display:grid;gap:8px}
      .ed-list ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}
      .ed-it{border:1px solid rgba(255,255,255,.09);background:var(--panel2);border-left:4px solid var(--c)}
      .ed-it.open{border-color:var(--c);box-shadow:0 0 0 1px var(--c)}
      .ed-it-h{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;background:none;border:0;color:var(--white);font:inherit;font-size:.93rem;text-align:left;cursor:pointer}
      .ed-it-h b{min-width:70px;font:700 1.15rem var(--font-head)}
      .ed-it-row{display:flex;align-items:center}
      .ed-x2{flex:0 0 40px;height:40px;margin-right:6px;border:0;border-radius:50%;background:none;color:#8d8b86;font-size:1.4rem;line-height:1;cursor:pointer}
      .ed-x2:hover{color:#e5484d;background:#1d1d21}
      .ed-cal-top{display:flex;align-items:center;gap:8px;margin:0 0 12px}
      .ed-cal-top h2{flex:1;margin:0;font-size:1.5rem;text-transform:uppercase}
      .ed-cal-top button{width:40px;height:40px;border:1px solid rgba(255,255,255,.14);background:#0e0e10;color:var(--white);font-size:1.2rem;cursor:pointer}
      .ed-cal-top .hoy{width:auto;padding:0 12px;font:600 .82rem var(--font-body)}
      .ed-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
      .ed-cal .dn{font-size:.68rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);text-align:center;padding:4px 0}
      .ed-cal button{position:relative;min-height:86px;display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:6px;border:1px solid rgba(255,255,255,.09);background:var(--panel2);color:var(--white);font:inherit;text-align:left;cursor:pointer;min-width:0}
      .ed-cal button.fuera{opacity:.38}
      .ed-cal button.hoy{border-color:var(--orange)}
      .ed-cal button[aria-pressed="true"]{box-shadow:inset 0 0 0 2px var(--orange);background:rgba(255,91,31,.1)}
      .ed-cal .num{font:700 1rem var(--font-head);color:#c3c7cb}
      .ed-cal .ev{display:block;font-size:.7rem;line-height:1.25;padding:2px 5px;border-radius:3px;background:#1b2128;border-left:3px solid #6b7480;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .ed-cal .ev.ok{border-left-color:#3fb950;background:#12301f}
      .ed-cal .ev.no{border-left-color:#e5484d}
      .ed-cal .ev.pen{border-left-color:var(--orange)}
      .ed-cal .ev.lib{border-left-color:#3fb950;background:#0f1a14;color:#a9d8b8}
      .ed-dia{margin-top:16px}
      .ed-dia h3{font:700 1.3rem var(--font-head);text-transform:uppercase;margin:0 0 10px}
      .ed-hl{list-style:none;margin:0;padding:0;display:grid;gap:10px}
      .ed-hl li{padding:12px 14px;border:1px solid rgba(255,255,255,.09);background:var(--panel2);border-left:4px solid #6b7480}
      .ed-hl li.ok{border-left-color:#3fb950}.ed-hl li.no{border-left-color:#e5484d}.ed-hl li.pen{border-left-color:var(--orange)}
      .ed-hl .t{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .ed-hl .n{flex:1;font-weight:700;min-width:0}
      .ed-hl .e{font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.14);color:var(--muted)}
      .ed-hl .e.ok{background:#12301f;border-color:#2f7d4f;color:#7fd9a0}
      .ed-hl .e.no{border-color:#6b3a2a;color:#f0a58a}
      .ed-hl .d{font-size:.86rem;color:var(--muted);margin-top:4px}
      .ed-hl .ac{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px}
      .ed-hl .ac input[type=date]{padding:6px 8px;font-size:.85rem}
      #ed-cal-edit{margin:0 0 16px}
      #ed-cal-edit .ed-card{border-color:var(--orange);margin:0}
      @media (max-width:600px){.ed-cal-top h2{font-size:1.15rem}.ed-cal{gap:2px}.ed-cal button{min-height:58px;padding:4px 3px}.ed-cal .ev{font-size:0;height:6px;padding:0;border-left-width:0;border-radius:3px;background:#6b7480}.ed-cal .ev.ok,.ed-cal .ev.lib{background:#3fb950}.ed-cal .ev.no{background:#e5484d}.ed-cal .ev.pen{background:var(--orange)}}
      .ed-it-h span{flex:1;color:#d4d6d8}
      .ed-it-h em{font-style:normal;color:var(--orange)}
      .ed-dot{display:none}
      .ed-it-b{padding:2px 14px 14px;border-top:1px solid rgba(255,255,255,.09)}
      .ed-lbl{font-size:.68rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:12px 0 6px}
      .ed-stp{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .ed-val{display:inline-flex;align-items:center;gap:6px}.ed-val input{width:96px;text-align:center;font-weight:700}
      .ed-rd{width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:#0e0e10;color:var(--white);font-size:1.3rem;line-height:1;cursor:pointer}
      .ed-rd:hover{border-color:var(--orange);color:var(--orange)}
      .ed-cs{display:flex;flex-wrap:wrap;gap:6px}
      .ed-cs button{padding:8px 12px;border:1px solid rgba(255,255,255,.14);background:#0e0e10;color:var(--white);font:600 .82rem var(--font-body);cursor:pointer;border-radius:999px}
      .ed-cs button[aria-pressed="true"]{background:var(--orange);border-color:var(--orange);color:#111}
      .ed-mini{padding:7px 11px;border:1px solid rgba(255,255,255,.14);background:none;color:var(--white);font:600 .8rem var(--font-body);cursor:pointer}
      .ed-mini:hover{border-color:var(--orange);color:var(--orange)}
      .ed-del:hover{border-color:#e5484d;color:#e5484d}
      .ed-ops{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
      .ed-more{margin-top:12px}.ed-more summary{cursor:pointer;font-size:.82rem;color:var(--muted)}.ed-more .ed-row{margin-top:8px}
      .ed-repb{border:1px dashed rgba(255,255,255,.2);padding:10px}
      .ed-rep-h2{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px;font-weight:700;font-size:.85rem;text-transform:uppercase;letter-spacing:.1em}
      .ed-rep-h2 b{font:700 1.5rem var(--font-head);min-width:28px;text-align:center;color:var(--orange)}
      .ed-sp{flex:1}
      .ed-addin{margin-top:8px}
      .ed-tip{font-size:.8rem;color:var(--muted);margin:10px 0 0}
      .ed-edit{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}
      .ed-edit summary{cursor:pointer;font-weight:700;color:var(--orange);margin-bottom:12px}
      .ed-card{border:1px solid var(--line);background:var(--panel);padding:22px;margin-bottom:16px}
      .ed-card h2{font-size:1.5rem;margin:0 0 14px}
      .ed-top{display:grid;grid-template-columns:minmax(0,1fr) 160px;gap:12px;margin-top:16px}
      .ed-top label,.ed-k{display:flex;flex-direction:column;gap:6px;font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
      .ed-page input:not([type=range]),.ed-page select{max-width:100%;font:inherit;font-size:.95rem;color:var(--white);background:#0e0e10;border:1px solid rgba(255,255,255,.14);padding:9px 10px;min-width:0}
      .ed-page input:not([type=range]):focus,.ed-page select:focus{outline:none;border-color:var(--orange)}
      .ed-tpl{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}
      .ed-tpl-g{font-size:.68rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--orange);margin:10px 0 0}
      .ed-tpl button{font:600 .82rem var(--font-body);color:var(--white);background:#0e0e10;border:1px solid rgba(255,255,255,.14);padding:8px 12px;cursor:pointer}
      .ed-tpl button:hover{border-color:var(--orange)}
      .ed-rit{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:.85rem;margin-top:8px}
      .ed-rit b{color:var(--orange);font-weight:600;margin-right:4px}
      .ed-step{border:1px solid rgba(255,255,255,.09);border-left:3px solid rgba(255,255,255,.2);background:var(--panel2);padding:12px;margin-bottom:10px;display:grid;gap:8px}
      .ed-step.t-cal,.ed-step.t-calma{border-left-color:#6b8f71}.ed-step.t-trab{border-left-color:var(--orange)}.ed-step.t-rec{border-left-color:#5b7c99}.ed-step.t-rodaje{border-left-color:#6b8f71}
      .ed-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .ed-row>select:first-child{flex:1}
      .ed-dur{display:flex;align-items:center;gap:6px;flex:1}.ed-dur input{width:110px}
      .ed-u{color:var(--muted);font-size:.85rem}
      .ed-pair{display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:.85rem}.ed-pair input{width:80px}
      .ed-x{margin-left:auto;width:34px;height:34px;border:1px solid rgba(255,255,255,.14);background:none;color:var(--muted);font-size:1.2rem;cursor:pointer}
      .ed-x:hover{color:var(--orange);border-color:var(--orange)}
      .ed-rep{border:1px dashed rgba(255,255,255,.2);padding:12px 12px 4px;margin-bottom:10px}
      .ed-rep-h{display:flex;align-items:center;gap:8px;margin-bottom:10px;font-weight:700;font-size:.85rem;text-transform:uppercase;letter-spacing:.1em}
      .ed-rep-h input{width:60px;text-align:center}
      .ed-add-in{background:none;border:0;color:var(--orange);font:600 .85rem var(--font-body);padding:4px 0 10px;cursor:pointer}
      .ed-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}
      .ed-sum{display:flex;gap:18px;font-size:.95rem;margin-bottom:12px}.ed-sum b{font:700 1.6rem var(--font-head)}
      .ed-txt{white-space:pre-wrap;font:.82rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:#0e0e10;border:1px solid rgba(255,255,255,.09);padding:12px;margin:0 0 10px;color:#d4d6d8}
      .ed-msg{font-size:.9rem;margin:12px 0 0;min-height:1.2em}.ed-msg a{color:var(--orange)}
      .ed-help{font-size:.84rem;color:var(--muted);margin:10px 0 0}.ed-help a{color:var(--orange)}
      .ed-help ol{padding-left:18px;margin:8px 0 0}
      .ed-side{position:sticky;top:96px}
      @media(max-width:900px){.ed-wrap{grid-template-columns:minmax(0,1fr)}.ed-side{position:static}.ed-top{grid-template-columns:1fr}}
      .app .ed-card,.app .ed-step,.app .ed-rep{border-radius:14px}
      .ed-page button.button-orange{background:var(--orange);color:#111}
      .ed-page button.button-orange:hover{background:#ff8755}
      .ed-plan{border-color:var(--orange)}
      .ed-plan .eyebrow{margin:0 0 6px}
      .ed-plan h2{margin-bottom:6px}
      .ed-sem{list-style:none;margin:16px 0 14px;padding:0;display:grid;gap:8px}
      .ed-sem li{display:flex;align-items:center;gap:12px;border:1px solid rgba(255,255,255,.09);background:var(--panel2);padding:10px 12px}
      .ed-sem-d{min-width:44px;display:flex;flex-direction:column;align-items:center;font:700 1rem var(--font-head);text-transform:uppercase;color:var(--orange)}
      .ed-sem-d small{font-size:1.3rem;color:var(--white)}
      .ed-sem li div{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
      .ed-sem li div small{color:var(--muted);font-size:.8rem}
      .ed-sem li .ed-des{display:block;color:#c3c7cb;font-size:.8rem;line-height:1.45;margin-top:4px}
      #ed-sem-edit{margin:0 0 16px}
      #ed-sem-edit .ed-card{border-color:var(--orange);margin:0}
      .app .ed-sem li{border-radius:12px}
      .ed-sem li.on{border-color:var(--orange);box-shadow:inset 0 0 0 1px var(--orange)}
      .ed-sem em{font-style:normal;color:var(--orange)}
      .ed-enplan{display:flex;flex-direction:column;gap:10px;border:1px solid var(--orange);background:rgba(255,91,31,.1);padding:12px 14px;margin-bottom:16px;font-size:.9rem}
      .ed-enplan-b{display:flex;flex-wrap:wrap;gap:8px}
      .app .ed-enplan{border-radius:12px}
      .ed-tabs{display:flex;gap:6px;margin:0 0 24px;padding:5px;background:#0e0e10;border:1px solid rgba(255,255,255,.09);width:max-content;max-width:100%;overflow-x:auto}
      .ed-tabs button{position:relative;flex:0 0 auto;padding:11px 18px;border:0;background:none;color:#c3c7cb;font:600 .92rem var(--font-body);cursor:pointer;white-space:nowrap}
      .ed-tabs button[aria-selected="true"]{background:var(--orange);color:#111}
      .ed-tabs i{position:absolute;top:8px;right:8px;width:7px;height:7px;border-radius:50%;background:#3fb950}
      .ed-reloj{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px;align-items:start}
      .ed-reloj .ed-card{margin:0}
      .app .ed-tabs{width:100%;border-radius:14px;position:sticky;top:62px;z-index:5}
      .app .ed-tabs button{flex:1;padding:10px 6px;border-radius:10px;font-size:.84rem}
    
      .an{margin-top:10px;border-top:1px solid rgba(255,255,255,.08);padding-top:8px}
      .an summary{cursor:pointer;font-size:.84rem;font-weight:600;color:var(--orange);list-style:none}
      .an summary::-webkit-details-marker{display:none}
      .an summary:before{content:"＋ "}.an[open] summary:before{content:"－ "}
      .an-b{margin-top:8px;font-size:.88rem;line-height:1.6;color:#c9c6c0}
      .an-b p{margin:0 0 8px}.an-b b{color:var(--white)}.an-b a{color:var(--orange)}
      .an-b .an-nota{font-size:.74rem;color:var(--muted)}
      .an-pro{position:relative;margin:4px 0 8px}
      .an-blur{filter:blur(5px);opacity:.55;user-select:none;pointer-events:none}
      .an-lock{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:4px}
      .an-lock span{font:700 .62rem var(--font-body);letter-spacing:.14em;background:var(--orange);color:#0b0b0b;padding:3px 8px;border-radius:6px}
      .an-lock b{font:800 1rem var(--font-head);text-transform:uppercase}
      .an-lock small{color:#c9c6c0;max-width:36ch}
      /* diseño 2026: esquinas suaves */
      .ed-card{border-radius:20px}
      .ed-tabs{border-radius:999px;padding:5px}.ed-tabs button{border-radius:999px}
      .ed-sports button,.ed-tipos button,#ed-planes button,.ed-planes button{border-radius:14px}
      .ed-it,.ed-repb,.ed-enplan,.ed-sem li,.ed-hl li,.ed-msg-box{border-radius:14px}
      .ed-it{overflow:hidden}
      .ed-mini,.ed-page input:not([type=range]),.ed-page select{border-radius:10px}
      .ed-cal button,.ed-cal-top button{border-radius:10px}
      .ed-cs button{border-radius:999px}
</style>
    <section class="section section-dark lab-top"><div class="container">
      <div class="section-heading">
        <p class="eyebrow"><span class="dot"></span> ENTRENOS</p>
        <h1>TU ENTRENO,<br><span class="orange">EN TU RELOJ</span></h1>
        <p class="section-intro">Elige un plan de semana o crea tu entreno en un minuto, con tus ritmos, y envíalo a tu reloj.</p>
      </div>
      <div class="ed-tabs" role="tablist" aria-label="Entrenos">
        <button type="button" role="tab" data-pest="cal" aria-selected="false" id="ed-tab-cal" hidden>Calendario</button>
        <button type="button" role="tab" data-pest="planes" aria-selected="true">Planes</button>
        <button type="button" role="tab" data-pest="crear" aria-selected="false">Crear entreno</button>
        <button type="button" role="tab" data-pest="reloj" aria-selected="false">Mi reloj<i id="ed-tab-dot" hidden></i></button>
        <a class="ed-tab-rod" href="rodillo">Rodillo <span class="pro-badge">PRO</span></a>
      </div>

      <!-- PLANES DE SEMANA -->
      <div class="ed-pane" id="pane-cal" role="tabpanel" hidden>
        <div id="ed-cal-sin" class="ed-card" hidden><h2>TU CALENDARIO</h2><p class="ed-para" style="margin:0 0 12px">Conecta tu Garmin y aquí verás, día a día, los entrenos que te pones y los que has hecho, con tus datos reales.</p><button type="button" class="button button-orange" data-ir="reloj">Conectar mi reloj</button></div>
        <div id="ed-cal-con" hidden>
          <div id="ed-cal-edit" hidden></div>
          <div class="ed-card">
            <div class="ed-cal-top"><button type="button" id="ed-cal-ant" aria-label="Mes anterior">‹</button><h2 id="ed-cal-mes">Mes</h2><button type="button" class="hoy" id="ed-cal-hoy">Hoy</button><button type="button" id="ed-cal-sig" aria-label="Mes siguiente">›</button></div>
            <div class="ed-cal" id="ed-cal" role="grid"></div>
            <p class="ed-msg" id="ed-cal-msg" aria-live="polite"></p>
          </div>
          <div class="ed-card ed-dia" id="ed-dia"></div>
        </div>
      </div>
      <div class="ed-pane" id="pane-planes" role="tabpanel">
        <div class="ed-card ed-plan">
            <h2>¿NO SABES QUÉ ENTRENAR?</h2>
            <p class="ed-para" style="margin-top:0">Elige tu objetivo y te preparamos la semana con tus ritmos. Envíala entera a tu reloj o abre cada día para cambiarlo.</p>
            <div class="ed-tipos" id="ed-planes" role="radiogroup" aria-label="Plan de semana"></div>
            <div id="ed-semana" hidden>
              <div class="ed-top"><label>Empieza el<input type="date" id="ed-sem-ini"></label></div>
              <p class="ed-para" id="ed-sem-para"></p>
              <ol class="ed-sem" id="ed-sem-list"></ol>
              <div id="ed-sem-edit" hidden></div>
              <button type="button" class="button button-orange" id="ed-sem-enviar" style="width:100%">Enviar la semana a mi reloj ↗</button>
              <p class="ed-msg" id="ed-sem-msg" aria-live="polite"></p>
            </div>
        </div>
      </div>

      <!-- CREAR ENTRENO -->
      <div class="ed-pane" id="pane-crear" role="tabpanel" hidden>
        <div class="ed-wrap">
          <div>
            <div class="ed-card">
            <p class="ed-q"><span>1</span> ¿Qué deporte?</p>
            <div class="ed-sports" id="ed-dep" role="radiogroup" aria-label="Deporte">
              <button type="button" role="radio" data-d="Swim" aria-checked="false"><i aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="6" r="2"/><path d="M4 12l5-3 3 3 3-2"/><path d="M2 17c2 0 2-1.5 4-1.5S8 17 10 17s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="M2 21c2 0 2-1.5 4-1.5S8 21 10 21s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/></svg></i>Natación</button><button type="button" role="radio" data-d="Ride" aria-checked="false"><i aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17l4-8h6l3 8M9.5 9L12 17M14 5h3"/></svg></i>Bici</button><button type="button" role="radio" data-d="Run" aria-checked="true"><i aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="15" cy="4" r="2"/><path d="M8 21l3-6 3 2v5M6 12l3-4 4 1 3 4 3 1"/><path d="M11 15l-1-4"/></svg></i>Carrera</button>
            </div>
            <p class="ed-q"><span>2</span> ¿Qué te apetece hoy?</p>
            <div class="ed-tipos" id="ed-tipos" role="radiogroup" aria-label="Tipo de entreno"></div>
            <p class="ed-q"><span>3</span> ¿Cuánto tiempo tienes? <b id="ed-min-o" class="orange"></b></p>
            <input type="range" class="slider" id="ed-min" min="20" max="180" step="5" value="45" aria-label="Minutos disponibles">
            <p class="ed-q"><span>4</span> Tu nivel</p>
            <div class="chips" id="ed-nivel" role="radiogroup" aria-label="Nivel"><button type="button" role="radio" data-n="0" aria-checked="false">Empezando</button><button type="button" role="radio" data-n="1" aria-checked="true">Intermedio</button><button type="button" role="radio" data-n="2" aria-checked="false">Avanzado</button></div>
            <div id="ed-rit-wrap" style="margin-top:18px">
              <label class="ed-k"><span id="ed-ref-k">Tu 10K, para calcular tus ritmos</span><input id="ed-ref" inputmode="numeric" placeholder="45:00" style="max-width:140px"></label>
              <div class="ed-rit" id="ed-rit"></div>
            </div>
            </div>
          <div class="ed-card" id="ed-pasos-card">
            <div class="ed-enplan" id="ed-enplan" hidden></div>
            <div class="ed-top" style="margin-top:0">
              <label>Nombre<input id="ed-nombre" maxlength="60" placeholder="Ej.: Series 5 × 1 km"></label>
              <label>Día<input id="ed-fecha" type="date"></label>
            </div>
            <p class="ed-para" id="ed-para"></p>
            <div class="ed-bar" id="ed-bar" aria-hidden="true"></div>
            <ol class="ed-list" id="ed-list"></ol>
            <p class="ed-tip">Toca un paso para cambiarlo.</p>
            <div class="ed-actions"><button type="button" class="button button-outline" id="ed-add">+ Paso</button><button type="button" class="button button-outline" id="ed-add-rep">+ Bloque que se repite</button></div>
          </div>

          </div>
          <div class="ed-side">
          <div class="ed-card">
            <h2>RESUMEN</h2>
            <div class="ed-sum" id="ed-sum"></div>
            <details><summary class="ed-k" style="cursor:pointer">Ver el entreno en formato Intervals.icu</summary><pre class="ed-txt" id="ed-txt"></pre><button type="button" class="text-link" id="ed-copiar" style="background:none;border:0;padding:0;cursor:pointer">Copiar texto</button></details>
            <button type="button" class="button button-orange" id="ed-enviar-garmin" style="width:100%;margin-top:16px" hidden>Enviar a mi Garmin ↗</button>
            <button type="button" class="button button-orange" id="ed-enviar" style="width:100%;margin-top:10px">Enviar a mi reloj ↗</button>
            <p class="ed-msg" id="ed-msg" aria-live="polite"></p>
            <a class="button button-outline ed-rodillo" id="ed-rodillo" href="rodillo?e=editor" style="width:100%;margin-top:10px" hidden>Hacerlo ahora en el rodillo</a>
          </div>
          </div>
        </div>
      </div>

      <!-- MI RELOJ -->
      <div class="ed-pane" id="pane-reloj" role="tabpanel" hidden>
        <p class="ed-para" style="margin-top:0">Conecta tu reloj una vez y envía tus entrenos con un toque. Funciona con Garmin, Coros, Suunto, Wahoo y Apple Watch.</p>
        <div class="ed-reloj">
          <div class="ed-card" id="ed-garmin" hidden>
            <h2>GARMIN CONNECT</h2>
            <div id="ed-g-on" hidden><p style="margin:0">Tu cuenta de Garmin está conectada. Los entrenos llegan directos a tu calendario de Garmin Connect y de ahí al reloj. Cuando los haces, la actividad vuelve sola aquí y a tu informe.</p><p class="ed-help" id="ed-g-sinact" hidden>Para que vuelvan tus actividades, desconecta y vuelve a conectar Garmin y deja marcado <b>compartir actividades</b>.</p><button type="button" class="text-link" id="ed-g-desconectar" style="background:none;border:0;padding:0;margin-top:8px;cursor:pointer">Desconectar Garmin</button></div>
            <div id="ed-g-off"><p style="margin:0 0 10px">Conecta tu cuenta de Garmin: envía los entrenos directos a tu reloj y, cuando los hagas, tus actividades vuelven solas a tu informe.</p><button type="button" class="button button-orange" id="ed-g-conectar">Conectar Garmin</button><p class="ed-help" id="ed-g-sin" hidden>Necesitas una cuenta de ENDURACE LAB (gratis): te llevamos a crearla y vuelves aquí.</p><p class="ed-help">Al conectar, guardamos en tu cuenta los entrenos que envías y tus actividades de Garmin (fecha, deporte, duración, distancia, pulso y potencia) para marcarlos como hechos y mostrarte tu informe. Al desconectar se borran. <a href="privacidad#garmin">Privacidad</a></p></div>
            <p class="ed-msg" id="ed-g-msg" aria-live="polite"></p>
          </div>
          <div class="ed-card">
            <div id="ed-conectado" hidden><p style="margin:0">Conectado a Intervals.icu como <b id="ed-quien">tu cuenta</b>.</p><button type="button" class="text-link" id="ed-desconectar" style="background:none;border:0;padding:0;margin-top:8px;cursor:pointer">Desconectar</button></div>
            <div id="ed-conectar">
              <h2>CONECTA INTERVALS.ICU</h2>
              <label class="ed-k">Tu clave de API<input id="ed-clave" type="password" autocomplete="off" placeholder="Pega aquí tu clave"></label>
              <button type="button" class="button button-outline" id="ed-guardar-clave" style="margin-top:10px">Conectar</button>
              <p class="ed-msg" id="ed-clave-msg" aria-live="polite"></p>
              <div class="ed-help">La clave se guarda solo en este navegador. La encuentras en Intervals.icu → <b>Settings</b> → <b>Developer Settings</b> → <b>API Key</b>.</div>
            </div>
            <div class="ed-help"><b>Para que llegue al reloj:</b><ol><li>Conecta tu Garmin (o Coros, Suunto, Wahoo) en Intervals.icu → Settings.</li><li>Activa la opción de subir los entrenos planificados al reloj.</li><li>Sincroniza el reloj: el entreno aparece en el calendario del día.</li></ol></div>
          </div>
        </div>
      </div>
    </div></section>
  </main>
'''
