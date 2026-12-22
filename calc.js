/* ENDURACE LAB · calculadoras compartidas (laboratorio y páginas de cada calculadora).
   Cada herramienta se activa solo si su marcado está en la página. Todo ocurre en el navegador. */
(() => {
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* ===== Utilidades de las calculadoras ===== */
const ps=s=>{s=String(s).trim();const p=s.split(":").map(Number);return s&&p.every(x=>!isNaN(x))?p.reduce((a,v)=>a*60+v,0):0};
const ft=s=>{s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0")};
const fill=el=>el.style.setProperty("--p",((el.value-el.min)/(el.max-el.min)*100)+"%");
function chips(id,cb){const box=$(id);box.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{box.querySelectorAll("button").forEach(x=>x.setAttribute("aria-checked",String(x===b)));cb(b)}))}
const chosen=id=>$(id).querySelector('[aria-checked="true"]');
/* Datos de «Mi cuenta» (si hay sesión en este navegador) para rellenar las calculadoras */
const MIS=(()=>{try{const k=Object.keys(localStorage).find(k=>/^sb-.+-auth-token$/.test(k));const v=k&&JSON.parse(localStorage.getItem(k));return(v&&v.user&&v.user.user_metadata&&v.user.user_metadata.perfil)||{}}catch(e){return{}}})();
const poner=(id,v)=>{const el=$(id);if(!el||v==null||v==="")return false;const n=+v;if(el.type=="range"&&(n<+el.min||n>+el.max))return false;el.value=v;return true};
poner("#kg",MIS.peso);
/* Aviso discreto cuando una calculadora se rellena con los datos de «Mi cuenta» */
const deCuenta=sel=>{const c=$(sel+" .tool-controls")||$(sel);if(!c||c.querySelector(".mis-note"))return;c.insertAdjacentHTML("afterbegin",'<p class="ctl-help mis-note" style="margin:0 0 14px;color:var(--orange)">Con tus datos de <a href="mi-cuenta">Mi cuenta</a>. Puedes cambiarlos aquí.</p>')};
/* Tu marca, compartida con los planes de Entrenos: se guarda como 10K equivalente (el mismo dato que usa el plan) */
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const ok10=s=>{const t=ps(s||"");return t>=1500&&t<=6000};
const LOCAL10=ok10(LS.get("endurace-editor-ref-Run"))?LS.get("endurace-editor-ref-Run"):"";
const M10=ok10(MIS.m10k)?MIS.m10k:LOCAL10;
const SESION=(()=>{try{return Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k))}catch(e){return false}})();
const guardaMarca=(t,d)=>{if(!t||!d)return;const e=Math.round(t*Math.pow(10/d,1.06));if(e>=1500&&e<=6000)LS.set("endurace-editor-ref-Run",ft(e))};
const deAntes=sel=>{if(MIS.m10k)return deCuenta(sel);const c=$(sel+" .tool-controls")||$(sel);if(!c||c.querySelector(".mis-note"))return;c.insertAdjacentHTML("afterbegin",'<p class="ctl-help mis-note" style="margin:0 0 14px;color:var(--orange)">Con la marca que pusiste la última vez. Puedes cambiarla aquí.</p>')};
/* Cada vez que el usuario toca una herramienta (no al cargar), se ejecuta fn */
const alTocar=(campo,fn)=>{const r=$(campo)&&($(campo).closest(".tool-controls")||$(campo).parentNode);if(!r)return;let tm;const go=()=>{clearTimeout(tm);tm=setTimeout(fn,500)};r.addEventListener("input",go);r.addEventListener("click",e=>{if(e.target.closest("button"))go()})};
/* ===== Siguiente paso tras cada resultado: de calcular a entrenar ===== */
const PLAN_N={"10k":"Mejorar mi 10K",half:"Media maratón",tri:"Empezar en triatlón",empezar:"Empezar a correr"};
const medidas={};
const usada=h=>{if(medidas[h])return;medidas[h]=1;if(window.Medir)Medir("calculadora_usada",{herramienta:h})};
function sigue(res,o){/* res: el elemento del resultado; o: {plan, titulo, texto, herramienta} */
  const g=res&&res.closest(".tool-grid");if(!g)return;
  let b=g.parentNode.querySelector(":scope > .sigue");
  if(!b){b=document.createElement("div");b.className="sigue";g.after(b)}
  if(!o){b.hidden=true;return}
  b.hidden=false;
  const url=o.plan?"entrenos?plan="+o.plan+"#planes":"entrenos#planes";
  b.innerHTML=`<div class="sigue-t"><b>${o.titulo}</b><p>${o.texto}</p></div><div class="sigue-a"><a class="button button-orange" href="${url}" data-medir="sigue_plan" data-donde="${o.herramienta}">${o.plan?"Ver mi plan · "+PLAN_N[o.plan]:"Ver los planes gratis"} <span>→</span></a>${SESION?"":`<a class="sigue-c" href="mi-cuenta?modo=crear" data-medir="invitacion_cuenta_clic" data-donde="${o.herramienta}">o guarda tus datos con una cuenta gratis</a>`}</div>`;
}
if(!document.getElementById("sigue-css")){const s=document.createElement("style");s.id="sigue-css";s.textContent=`
.sigue{margin:22px 0 6px;padding:20px 22px;border-radius:18px;display:flex;gap:16px 26px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:linear-gradient(150deg,rgba(255,91,31,.16),rgba(255,255,255,.03) 60%);box-shadow:inset 0 0 0 1px rgba(255,91,31,.4)}
.sigue-t{flex:1 1 300px;min-width:0}.sigue-t b{display:block;font:800 1.2rem/1.15 var(--font-head,inherit);text-transform:uppercase;letter-spacing:.01em}
.sigue-t p{margin:6px 0 0;color:#c3c7cb;font-size:.92rem;line-height:1.45}
.sigue-a{display:flex;flex-direction:column;gap:8px;align-items:flex-start}.sigue-a .button{padding:13px 20px;white-space:nowrap}
.sigue-c{color:var(--muted,#9a968f);font-size:.82rem;text-decoration:underline;text-underline-offset:3px}
@media(max-width:560px){.sigue{padding:18px}.sigue-a{width:100%;align-items:stretch;text-align:center}.sigue-a .button{justify-content:center;white-space:normal}}`;document.head.appendChild(s)}


if($("#ptr")){
/* ===== Predictor de tiempos (Riegel) ===== */
const DIST=[[5,"5K"],[10,"10K"],[21.0975,"Media maratón"],[42.195,"Maratón"]];
const PRANGE={5:[840,3000],10:[1800,6300],21.0975:[3900,12600],42.195:[8100,25200]};
let pdist=10;
function setPredRange(t){const r=PRANGE[pdist],s=$("#ptr");s.min=r[0];s.max=r[1];s.value=Math.min(r[1],Math.max(r[0],t));fill(s)}
function pred(){const t=ps($("#pt").value);
if(!t){$("#pr").innerHTML='<p class="ctl-help">Escribe un tiempo válido, por ejemplo 45:00 o 1:39:30.</p>';$("#pt-pace").textContent="";return}
$("#pt-pace").textContent=ft(t/pdist)+" /km";
$("#pr").innerHTML=DIST.map(([k,n])=>{const T=t*Math.pow(k/pdist,1.06),me=k==pdist;
return`<div class="rcard${me?" me":""}"><span class="rk">${me?"TU MARCA":n.toUpperCase()}</span><b>${ft(T)}</b><span class="rs">${me?n+" · ":""}${ft(T/k)} /km</span></div>`}).join("");
const largo=pdist>20;sigue($("#pr"),{plan:largo?"half":"10k",herramienta:"predictor",titulo:largo?"Prepara tu próxima media":"Baja ese tiempo",texto:`Te preparamos la semana con tus ritmos para esta marca y te llega cada entreno al reloj. Gratis.`})}
chips("#pd",b=>{const old=pdist,t=ps($("#pt").value);pdist=+b.dataset.d;
const nt=t?Math.round(t*Math.pow(pdist/old,1.06)/5)*5:PRANGE[pdist][0]*1.5;$("#pt").value=ft(nt);setPredRange(nt);pred()});
$("#ptr").addEventListener("input",e=>{fill(e.target);$("#pt").value=ft(+e.target.value);pred()});
$("#pt").addEventListener("input",()=>{const t=ps($("#pt").value);if(t)setPredRange(t);pred()});

setPredRange(2700);
if(M10&&$("#pd [data-d='10']")){$("#pd [data-d='10']").click();$("#pt").value=M10;setPredRange(ps(M10));deAntes("#p-predictor")}
alTocar("#pt",()=>{guardaMarca(ps($("#pt").value),pdist);usada("predictor")});
pred();
}
if($("#zl")){
/* ===== Zonas ===== */
let zk="hr";
const zrow=(name,range,w,i)=>`<div class="zrow z${i}"><span class="zn">${name}</span><span class="zbar"><i style="width:${w}%"></i></span><span class="zv">${range}</span></div>`;
function zones(){["fm","fr","rt","ftp"].forEach(id=>fill($("#"+id)));
const fm=+$("#fm").value,fr=+$("#fr").value,rt=+$("#rt").value,f=+$("#ftp").value;
$("#fm-o").textContent=fm;$("#fr-o").textContent=fr;$("#rt-o").textContent=ft(rt);$("#ftp-o").textContent=f;
let h="";
if(zk=="hr"){h=[[50,60,"Z1 · Recuperación"],[60,70,"Z2 · Aeróbica"],[70,80,"Z3 · Tempo"],[80,90,"Z4 · Umbral"],[90,100,"Z5 · Máxima"]].map((z,i)=>zrow(z[2],Math.round(fr+z[0]/100*(fm-fr))+"–"+Math.round(fr+z[1]/100*(fm-fr))+" ppm",z[1],i)).join("")}
else if(zk=="pace"){h=[["Z1 · Recuperación","más lento de "+ft(rt*1.29),40],["Z2 · Aeróbica",ft(rt*1.29)+" – "+ft(rt*1.14),55],["Z3 · Tempo",ft(rt*1.13)+" – "+ft(rt*1.06),70],["Z4 · Umbral",ft(rt*1.05)+" – "+ft(rt),85],["Z5 · Intensa","más rápido de "+ft(rt),100]].map((z,i)=>zrow(z[0],z[1]+" /km",z[2],i)).join("")}
else{h=[[0,55,"Z1 · Recuperación"],[56,75,"Z2 · Resistencia"],[76,90,"Z3 · Tempo"],[91,105,"Z4 · Umbral"],[106,120,"Z5 · VO2máx"],[121,150,"Z6 · Anaeróbica"]].map((z,i)=>zrow(z[2],(z[0]?Math.round(f*z[0]/100)+"–":"hasta ")+Math.round(f*z[1]/100)+" W",z[1]/1.5,Math.min(i,4))).join("")}
$("#zl").innerHTML=h;
sigue($("#zl"),{plan:"",herramienta:"zonas",titulo:"Entrena en tu zona",texto:"En los planes, cada entreno te dice a qué ritmo o en qué zona ir, y el reloj te avisa si te pasas."})}
alTocar("#fm",()=>usada("zonas"));chips("#zk",b=>{zk=b.dataset.k;document.querySelectorAll("#p-zonas .tool-controls>[data-k]").forEach(d=>d.hidden=d.dataset.k!=zk);zones()});
["fm","fr","rt","ftp"].forEach(id=>$("#"+id).addEventListener("input",()=>{if(+$("#fr").value>=+$("#fm").value-40)$("#fr").value=+$("#fm").value-40;zones()}));
if([poner("#fm",MIS.fcmax),poner("#fr",MIS.fcrep),poner("#ftp",MIS.ftp),MIS.umbral&&poner("#rt",ps(MIS.umbral))].some(Boolean))deCuenta("#p-zonas");

zones();
}
if($("#nt")){
/* ===== Nutrición en carrera ===== */
const dur=d=>{const h=Math.floor(d),m=Math.round((d-h)*60);return(h?h+" h":"")+(m?(h?" ":"")+m+" min":"")};
function nutri(){const s=$("#nd");fill(s);const d=+s.value,c=+chosen("#nc").dataset.c;$("#nd-o").textContent=dur(d);
const H=d<1?[0,30]:d<=2.5?[30,60]:[60,90],L=[[400,500],[500,700],[600,800]][c],N=[300,600];
const tot=(r,u)=>Math.round(r[0]*d).toLocaleString("es-ES")+"–"+Math.round(r[1]*d).toLocaleString("es-ES")+" "+u;
const card=(k,r,u)=>`<div class="rcard"><span class="rk">${k}</span><b>${r[0]}–${r[1]}<small> ${u}/h</small></b><span class="rs">Total: ${tot(r,u)}</span></div>`;
$("#nt").innerHTML=card("HIDRATOS",H,"g")+card("LÍQUIDO",L,"ml")+card("SODIO",N,"mg");
$("#ne").innerHTML=H[1]?`<b>Cada 20 minutos:</b> ${Math.round(H[0]/3)}–${Math.round(H[1]/3)} g de hidratos y ${Math.round(L[0]/3)}–${Math.round(L[1]/3)} ml de líquido. Empieza pronto, antes de tener hambre o sed.`:"<b>En menos de una hora</b> no suele hacer falta comer: basta con llegar bien desayunado e hidratado."}
$("#nd").addEventListener("input",nutri);chips("#nc",nutri);

nutri();
}
if($("#co")){
/* ===== Cuenta atrás ===== */
const CDK={corta:{n:"5K–10K",t:1,s:4,b:6},media:{n:"media maratón",t:2,s:5,b:7},maraton:{n:"maratón",t:3,s:6,b:8},h70:{n:"medio Ironman",t:2,s:6,b:8},im:{n:"Ironman",t:3,s:8,b:10}};
const PH=[["BASE","Volumen suave y constancia: construye el motor aeróbico y la fuerza. La intensidad, con moderación."],["DESARROLLO","Sube la carga poco a poco, sin saltos de más del 10 % por semana, e introduce trabajo de umbral."],["ESPECÍFICO","Entrena a ritmo de carrera y prueba tu nutrición y tu material en las sesiones largas."],["PUESTA A PUNTO","Baja el volumen entre un 30 y un 50 % y mantén algo de intensidad corta. Duerme mucho."],["SEMANA DE CARRERA","Nada nuevo: sesiones cortas, buena hidratación y tu plan de carrera claro."]];
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function cdInit(){const sv=store.get("endurace-carrera");const d=new Date();d.setDate(d.getDate()+84);
$("#cn").value=sv&&sv.n||"";$("#cd").value=sv&&sv.d||d.toISOString().slice(0,10);
const k=sv&&CDK[sv.k]?sv.k:"maraton";$("#ck").querySelectorAll("button").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.k==k)));cdRender(false)}
function cdRender(save=true){const k=chosen("#ck").dataset.k,c=CDK[k],name=$("#cn").value.trim(),ds=$("#cd").value;
if(save)store.set("endurace-carrera",{n:name,d:ds,k});
if(!ds){$("#co").innerHTML='<p class="ctl-help">Elige la fecha de tu carrera.</p>';return}
const today=new Date();today.setHours(0,0,0,0);const race=new Date(ds+"T00:00:00"),days=Math.round((race-today)/864e5),wk=days/7;
const title=esc(name||("Tu "+c.n));
if(days<0){$("#co").innerHTML=`<div class="cd-big"><span class="rk">${title.toUpperCase()}</span><b>¡HECHO!</b><span class="rs">Fue hace ${-days} días.</span></div><p class="every"><b>¿Qué tal fue?</b> Mira cómo te fue en el <a href="laboratorio#informe">informe de tus entrenos</a>.</p>`;return}
const ph=days<=7?4:wk<=c.t?3:wk<=c.t+c.s?2:wk<=c.t+c.s+c.b?1:0;
const tot=Math.max(wk,c.t+c.s+c.b+4),seg=[tot-(c.t+c.s+c.b),c.b,c.s,c.t],pos=Math.max(0,Math.min(100,(1-wk/tot)*100));
const W=Math.floor(days/7),D=days%7;
$("#co").innerHTML=`<div class="cd-big"><span class="rk">${title.toUpperCase()} · ${race.toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"})}</span>
<b>${days===0?"¡HOY!":W?`${W}<small> sem</small>${D?` ${D}<small> d</small>`:""}`:`${D}<small> días</small>`}</b><span class="rs">${days===0?"Disfruta de tu carrera.":`Faltan ${days} días para la salida.`}</span></div>
<div class="cd-line" aria-hidden="true">${seg.map((w,i)=>`<span class="ph${i}${i===Math.min(ph,3)?" on":""}" style="flex:${Math.max(w,.4)}"><em>${PH[i][0]}</em></span>`).join("")}<i style="left:${pos}%"></i></div>
<p class="every"><b>Ahora toca: ${PH[ph][0].toLowerCase()}.</b> ${PH[ph][1]}</p>`;
sigue($("#co"),days>=0?{plan:{corta:"10k",media:"half",maraton:"half",h70:"tri",im:"tri"}[k]||"",herramienta:"cuenta_atras",titulo:"Empieza esta semana",texto:`Elige tu plan y cada entreno te llega al reloj con tus ritmos hasta el día de tu carrera.`}:null)}
alTocar("#cd",()=>usada("cuenta_atras"));$("#cn").addEventListener("input",()=>cdRender());$("#cd").addEventListener("input",()=>cdRender());chips("#ck",()=>cdRender());
cdInit();
}

if($("#rpr")){
/* ===== Ritmo ⇄ tiempo, con pasos intermedios ===== */
let rdist=10, rneg=0, runi="km";
const km=()=>{if(rdist!=="otra")return rdist;const v=+String($("#rkm").value).replace(",",".")||0;return Math.max(.1,runi==="m"?v/1000:v)};
const NEG=.015;
function paso(D,p){/* tiempo acumulado en el punto d, con salida negativa opcional */
  const p1=p*(1+NEG*rneg),p2=p*(1-NEG*rneg);return d=>d<=D/2?d*p1:D/2*p1+(d-D/2)*p2}
function puntos(D){let st=D<=10?1:D<=21.1?5:D<=42.2?5:10;const a=[];for(let d=st;d<D-.05;d+=st)a.push(d);if(D>21.2&&D<42.3&&!a.includes(21.0975))a.push(21.0975);a.sort((x,y)=>x-y);a.push(D);return a}
const kmTxt=d=>Math.abs(d-21.0975)<.001?"Media (21,1)":Math.abs(d-42.195)<.001?"Meta (42,2)":d<1||(runi==="m"&&rdist==="otra"&&d%1)?Math.round(d*1000).toLocaleString("es-ES")+" m":(Math.round(d*100)/100).toString().replace(".",",")+" km";
function pintar(p){const D=km(),T=p*D,t=paso(D,p);
  $("#rr").innerHTML=`<div class="rcard me"><span class="rk">TIEMPO FINAL</span><b>${ft(T)}</b></div><div class="rcard"><span class="rk">RITMO MEDIO</span><b>${ft(p)}<small> /km</small></b></div><div class="rcard"><span class="rk">VELOCIDAD</span><b>${(3600/p).toFixed(1).replace(".",",")}<small> km/h</small></b></div>`;
  const pts=puntos(D);
  $("#rsp").innerHTML=`<table><thead><tr><th>Punto</th><th>Paso</th>${rneg?"<th>Ritmo</th>":""}</tr></thead><tbody>${pts.map(d=>`<tr${d===D?' class="fin"':""}><td>${kmTxt(d)}</td><td>${ft(t(d))}</td>${rneg?`<td>${ft(d<=D/2?p*(1+NEG):p*(1-NEG))} /km</td>`:""}</tr>`).join("")}</tbody></table>`;
  sigue($("#rr"),{plan:D<=12?"10k":"half",herramienta:"ritmo",titulo:`Entrena para hacer ${ft(T)}`,texto:"Un plan con los ritmos que necesitas para ese objetivo, con cada entreno directo a tu reloj."})}
function desdeRitmo(){const p=ps($("#rp").value);if(!p||p<120||p>1200){$("#rr").innerHTML='<p class="ctl-help">Escribe un ritmo válido, por ejemplo 5:00.</p>';return}
  const s=$("#rpr");s.value=Math.min(s.max,Math.max(s.min,p));fill(s);$("#rtt").value=ft(p*km());pintar(p)}
function desdeTiempo(){const T=ps($("#rtt").value);if(!T){$("#rr").innerHTML='<p class="ctl-help">Escribe un tiempo válido, por ejemplo 50:00 o 3:30:00.</p>';return}
  const p=T/km();$("#rp").value=ft(p);const s=$("#rpr");s.value=Math.min(s.max,Math.max(s.min,p));fill(s);pintar(p)}
alTocar("#rp",()=>usada("ritmo"));$("#rp").addEventListener("input",desdeRitmo);
$("#rtt").addEventListener("input",desdeTiempo);
$("#rpr").addEventListener("input",e=>{fill(e.target);$("#rp").value=ft(+e.target.value);desdeRitmo()});
$("#rkm").addEventListener("input",desdeRitmo);
chips("#rd",b=>{rdist=b.dataset.d==="otra"?"otra":+b.dataset.d;$("#rd-otra").hidden=rdist!=="otra";desdeRitmo()});
chips("#rs",b=>{rneg=+b.dataset.s;desdeRitmo()});
chips("#ru",b=>{const v=+String($("#rkm").value).replace(",",".")||0,nu=b.dataset.u;if(nu!==runi&&v)$("#rkm").value=nu==="m"?Math.round(v*1000):+(v/1000).toFixed(3);runi=nu;desdeRitmo()});
desdeRitmo();
}
if($("#vtr")){
/* ===== VO2máx (VDOT de Daniels y Gilbert) y ritmos de entrenamiento ===== */
const O2=v=>-4.6+.182258*v+.000104*v*v;                                   /* coste de O2 a v m/min */
const PCT=t=>.8+.1894393*Math.exp(-.012778*t)+.2989558*Math.exp(-.1932605*t); /* % del VO2máx sostenible t min */
const VD=(m,s)=>{const t=s/60;return O2(m/t)/PCT(t)};
const VEL=o=>(-.182258+Math.sqrt(.182258**2+4*.000104*(4.6+o)))/(2*.000104);
const PACE=o=>60000/VEL(o);                                                  /* s/km */
const TIEMPO=(m,V)=>{let lo=60,hi=36000;for(let i=0;i<60;i++){const md=(lo+hi)/2;VD(m,md)>V?lo=md:hi=md}return lo};
const VR={5:[840,3000],10:[1800,6300],21.0975:[3900,12600],42.195:[8100,25200]};
const NIVEL=[[32,"Empezando","Cada semana que entrenes lo notarás."],[40,"Popular","El nivel de mucha gente que corre carreras populares."],[47,"En forma","Mejor que la mayoría de corredores populares."],[54,"Avanzado","Un nivel muy bueno de corredor aficionado."],[61,"Muy alto","Nivel de los primeros puestos de carreras populares."],[68,"Élite amateur","Marcas de podio en carreras locales."],[999,"Élite","Nivel de corredores de élite."]];
let vdist=10;
function vRange(t){const r=VR[vdist],e=$("#vtr");e.min=r[0];e.max=r[1];e.value=Math.min(r[1],Math.max(r[0],t));fill(e)}
function vo2(){const t=ps($("#vt").value);
if(!t){$("#vr").innerHTML='<p class="ctl-help">Escribe un tiempo válido, por ejemplo 45:00 o 1:39:30.</p>';$("#vp").innerHTML="";$("#vt-pace").textContent="";return}
$("#vt-pace").textContent=ft(t/vdist)+" /km";
const V=VD(vdist*1000,t),n=NIVEL.find(x=>V<x[0]);
const v1=Math.round(V*10)/10;
$("#vr").innerHTML=`<div class="rcard me"><span class="rk">TU VO2MÁX ESTIMADO</span><b>${v1.toFixed(1).replace(".",",")}<small> ml/kg/min</small></b><span class="rs">VDOT de Jack Daniels</span></div><div class="rcard"><span class="rk">TU NIVEL</span><b>${n[1].toUpperCase()}</b><span class="rs">${n[2]}</span></div>`+
[[21.0975,"MEDIA MARATÓN"],[42.195,"MARATÓN"]].filter(([k])=>k!=vdist).map(([k,nm])=>{const T=TIEMPO(k*1000,V);return`<div class="rcard"><span class="rk">${nm} CON ESTE VO2MÁX</span><b>${ft(T)}</b><span class="rs">${ft(T/k)} /km</span></div>`}).join("");
const M=TIEMPO(42195,V)/42.195;
const R=[["Rodaje suave","Fácil (E)",`${ft(PACE(.70*V))} – ${ft(PACE(.62*V))}`,"La mayor parte de tu semana. Debes poder hablar."],["Ritmo maratón","Maratón (M)",ft(M),"Tiradas largas con bloques a ritmo de carrera."],["Umbral","Umbral (T)",ft(PACE(.88*V)),"Series de 5 a 20 min o un tempo de 20 a 30 min."],["Series largas","Intervalos (I)",ft(PACE(.975*V)),"Series de 3 a 5 min, con recuperación parecida."],["Series cortas","Repeticiones (R)",ft(PACE(1.044*V)),"Series de 200 a 400 m, con recuperación completa."]];
$("#vp").innerHTML=`<table><thead><tr><th>Entreno</th><th>Ritmo</th><th>Para qué</th></tr></thead><tbody>${R.map(r=>`<tr><td><b>${r[0]}</b><br><small>${r[1]}</small></td><td>${r[2]} /km</td><td>${r[3]}</td></tr>`).join("")}</tbody></table>`;
sigue($("#vr"),{plan:vdist>20?"half":"10k",herramienta:"vo2",titulo:"Entrena a estos ritmos",texto:"Elige el plan y cada serie y cada rodaje te llegan al reloj con estos ritmos, sin apuntar nada."})}
chips("#vd",b=>{const old=vdist,t=ps($("#vt").value);vdist=+b.dataset.d;const nt=t?Math.round(t*Math.pow(vdist/old,1.06)/5)*5:VR[vdist][0]*1.5;$("#vt").value=ft(nt);vRange(nt);vo2()});
$("#vtr").addEventListener("input",e=>{fill(e.target);$("#vt").value=ft(+e.target.value);vo2()});
$("#vt").addEventListener("input",()=>{const t=ps($("#vt").value);if(t)vRange(t);vo2()});
vRange(2700);
if(M10&&$("#vd [data-d='10']")){$("#vd [data-d='10']").click();$("#vt").value=M10;vRange(ps(M10));deAntes("#p-vo2")}
alTocar("#vt",()=>{guardaMarca(ps($("#vt").value),vdist);usada("vo2")});
vo2();
}

if($("#trr")){
/* ===== Tiempo en triatlón ===== */
const TRI={sprint:{n:"Sprint",s:.75,b:20,r:5,bf:1.03,rf:1.04,tr:180},ol:{n:"Olímpico",s:1.5,b:40,r:10,bf:1,rf:1.06,tr:240},half:{n:"Half",s:1.9,b:90,r:21.0975,bf:.95,rf:1.10,tr:360},im:{n:"Ironman",s:3.8,b:180,r:42.195,bf:.90,rf:1.22,tr:600}};
let tk="half";
function tri(){const c=TRI[tk],sw=ps($("#tsw").value),bk=+$("#tbk").value,pf=+chosen("#tp").dataset.p,r10=ps($("#trn").value);
fill($("#tbk"));$("#tbk-o").textContent=String(bk).replace(".",",");
if(!sw||!r10){$("#trr").innerHTML='<p class="ctl-help">Escribe tu ritmo de natación (por ejemplo 2:00) y tu 10K (por ejemplo 45:00).</p>';return}
$("#trn-pace").textContent=ft(r10/10)+" /km";
const S=sw*c.s*10,V=bk*c.bf*pf,B=c.b/V*3600,RP=r10*Math.pow(c.r/10,1.06)*c.rf/c.r,Rn=RP*c.r,T=S+B+Rn+c.tr;
const card=(k,v,sub,cls="")=>`<div class="rcard${cls}"><span class="rk">${k}</span><b>${v}</b><span class="rs">${sub}</span></div>`;
$("#trr").innerHTML=`<div class="rcard me" style="grid-column:1/-1"><span class="rk">TU TIEMPO EN UN ${c.n.toUpperCase()}</span><b>${ft(T)}</b><span class="rs">${String(c.s).replace(".",",")} km nadando · ${c.b} km en bici · ${String(Math.round(c.r*10)/10).replace(".",",")} km corriendo</span></div>`+
card("NATACIÓN",ft(S),ft(sw)+" /100 m")+card("BICI",ft(B),V.toFixed(1).replace(".",",")+" km/h de media")+card("CARRERA",ft(Rn),ft(RP)+" /km")+card("TRANSICIONES",ft(c.tr),"T1 + T2, aproximado");
sigue($("#trr"),{plan:"tri",herramienta:"triatlon",titulo:"Prepara tu triatlón",texto:"Natación, bici y carrera en una semana de 5 días, con tus ritmos y directa a tu reloj."})}
chips("#td",b=>{tk=b.dataset.t;tri()});chips("#tp",tri);
$("#tswr").addEventListener("input",e=>{fill(e.target);$("#tsw").value=ft(+e.target.value);tri()});
$("#tsw").addEventListener("input",()=>{const t=ps($("#tsw").value);if(t){const e=$("#tswr");e.value=Math.min(e.max,Math.max(e.min,t));fill(e)}tri()});
$("#tbk").addEventListener("input",tri);
$("#trnr").addEventListener("input",e=>{fill(e.target);$("#trn").value=ft(+e.target.value);tri()});
$("#trn").addEventListener("input",()=>{const t=ps($("#trn").value);if(t){const e=$("#trnr");e.value=Math.min(e.max,Math.max(e.min,t));fill(e)}tri()});
fill($("#tswr"));fill($("#trnr"));
let usa=false;
if(M10){$("#trn").value=M10;const e=$("#trnr");e.value=Math.min(e.max,Math.max(e.min,ps(M10)));fill(e);usa=!!MIS.m10k}
alTocar("#trn",()=>{guardaMarca(ps($("#trn").value),10);const n=ps($("#tsw").value);if(n>=60&&n<=300)LS.set("endurace-editor-ref-Swim",ft(n));usada("triatlon")});
if(MIS.nado&&ps(MIS.nado)){$("#tsw").value=MIS.nado;const e=$("#tswr");e.value=Math.min(e.max,Math.max(e.min,ps(MIS.nado)));fill(e);usa=true}
if(poner("#tbk",MIS.vbici))usa=true;
if(usa)deCuenta("#p-tri");
tri();
}
})();
