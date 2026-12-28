// Version web de La Touche : météo et marées en direct, guide, installation, hors connexion.
(()=>{
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},ecrire=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const err=(texte,fin)=>Object.assign(new Error(texte),{texte,fin});
const jour=(tz,plus=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now()+plus*864e5);
const decale=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const n1=(x,d=0)=>x.toFixed(d).replace('.',',');
const DIR=['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'],dir=a=>DIR[Math.round(a/45)%8],de=v=>/^[eo]/.test(v)?`d'${v}`:`de ${v}`;
const CIEL=c=>c===0?'Soleil':c<=2?'Éclaircies':c===3?'Couvert':c<=48?'Brouillard':c<=57?'Bruine':c<=67?'Pluie':c<=77?'Neige':c<=82?'Averses':c<=86?'Neige':'Orage';
const nums=a=>(a||[]).filter(x=>x!==null&&x!==undefined);
const max=a=>a.length?Math.max(...a):null,min=a=>a.length?Math.min(...a):null,moy=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
async function prendre(u){const r=await fetch(u,{signal:AbortSignal.timeout?.(15000)});if(!r.ok)throw err('Le service météo ne répond pas pour le moment. Réessaie dans quelques minutes.');return r.json()}

// Secours : MET Norway, remis au format horaire d'Open-Meteo, à l'heure du coin. Pas de rafales chez eux.
const TEMPS=s=>/thunder/.test(s)?95:/snow|sleet/.test(s)?/heavy/.test(s)?75:73:/showers/.test(s)?/heavy/.test(s)?82:80:/heavyrain/.test(s)?65:/lightrain/.test(s)?61:/rain/.test(s)?63:/fog/.test(s)?45:/^cloudy/.test(s)?3:/partlycloudy/.test(s)?2:/fair/.test(s)?1:0;
function depuisMet(j,tz){const H={time:[],temperature_2m:[],precipitation:[],weather_code:[],wind_speed_10m:[],wind_gusts_10m:[],wind_direction_10m:[],pressure_msl:[]},T=j.properties.timeseries,fm=new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
 T.forEach((x,i)=>{const t=Date.parse(x.time),pas=T[i+1]?Math.round((Date.parse(T[i+1].time)-t)/36e5):1,d=x.data.instant.details,un=pas===1&&x.data.next_1_hours,p=un||x.data.next_6_hours;if(!p)return;
  for(let h=0;h<Math.min(pas,6);h++){H.time.push(fm.format(t+h*36e5).replace(' ','T'));H.temperature_2m.push(d.air_temperature);H.precipitation.push((p.details?.precipitation_amount||0)/(un?1:6));H.weather_code.push(TEMPS(p.summary?.symbol_code||''));H.wind_speed_10m.push(d.wind_speed*3.6);H.wind_gusts_10m.push(d.wind_speed_of_gust===undefined?null:d.wind_speed_of_gust*3.6);H.wind_direction_10m.push(d.wind_from_direction);H.pressure_msl.push(d.air_pressure_at_sea_level)}});
 if(!H.time.length)throw err('Le service météo ne répond pas pour le moment. Réessaie dans quelques minutes.');return H}

// Pleines et basses mers : extrêmes de la courbe horaire, affinés par une parabole.
function marees(t,h,date){const R=[];for(let i=1;i<h.length-1;i++){const[a,b,c]=[h[i-1],h[i],h[i+1]];if([a,b,c].some(x=>x===null||x===undefined))continue;const pm=b>=a&&b>c,bm=b<=a&&b<c;if(!pm&&!bm)continue;
  const k=a-2*b+c,dx=k?(a-c)/(2*k):0,mn=Math.round((+t[i].slice(11,13)*60+dx*60)/10)*10;let d=t[i].slice(0,10),m=mn;if(m<0){m+=1440;d=decale(d,-1)}if(m>=1440){m-=1440;d=decale(d,1)}
  if(d===date)R.push({pm,h:Math.floor(m/60),m:m%60,v:b-(a-c)*dx/4})}return R}

function bulletin(p,date,fw,f,mer){const H=f.hourly,I=H.time.map((t,i)=>t.startsWith(date)&&+t.slice(11,13)>=5&&+t.slice(11,13)<=22?i:-1).filter(i=>i>=0),col=(o,k)=>nums(I.map(i=>o[k]?.[i]));
 if(!col(H,'temperature_2m').length)throw err('Pas encore de prévision pour cette date.');
 const air=col(H,'temperature_2m'),vv=col(H,'wind_speed_10m'),vent=moy(vv),raf=max(col(H,'wind_gusts_10m')),souffle=raf===null&&max(vv)>=40,pl=col(H,'precipitation').reduce((a,b)=>a+b,0),codes=I.map(i=>[+H.time[i].slice(11,13),H.weather_code[i]]);
 const im=I.find(i=>H.time[i].slice(11,13)==='12')??I[0],di=dir(H.wind_direction_10m[im]),orage=codes.find(c=>c[1]>=95);
 const M=mer?.hourly,ix=M?Object.fromEntries(M.time.map((t,i)=>[t,i])):{},JM=M?M.time.map((t,i)=>t.startsWith(date)?i:-1).filter(i=>i>=0):[],mc=k=>nums(JM.map(i=>M[k]?.[i])),vag=M?max(mc('wave_height')):null,eau=M?moy(mc('sea_surface_temperature')):null,niv=M?mc('sea_level_height_msl'):[],amp=niv.length?max(niv)-min(niv):null;
 const danger=[];if(orage)danger.push(`Orage possible vers ${orage[0]} h : une canne en carbone attire la foudre, range-la et éloigne-toi de l'eau.`);
 if(raf>=60)danger.push(`Rafales jusqu'à ${n1(raf)} km/h : reporte ta sortie.`);
 if(souffle)danger.push(`Vent fort, jusqu'à ${n1(max(vv))} km/h, avec des rafales probablement bien au-dessus : reporte ta sortie.`);
 if(vag>=1.5)danger.push(`Vagues jusqu'à ${n1(vag,1)} m : pas de pêche depuis les rochers ou les digues.`);
 if(fw&&pl>=15)danger.push('Fortes pluies : l\'eau peut monter vite, regarde Vigicrues avant de partir.');
 if(min(air)<=0)danger.push('Gel annoncé : berges et rochers glissants.');
 const non=orage||raf>=60||souffle||vag>=2.5,bof=danger.length||raf>=45||pl>=5;
 const resume=non?'Mieux vaut reporter.':bof?'Sortie possible, avec prudence.':'Bonnes conditions pour sortir.';
 const conseil=vent<10?'Peu de vent : l\'eau est calme et les poissons méfiants. Affine ton bas de ligne et reste discret.':vent<25?`Vent modéré ${de(di)} : le léger clapot met les poissons en confiance. Prospecte la rive vers laquelle il pousse.`:`Vent soutenu ${de(di)} : cherche un poste abrité, alourdis tes plombs et raccourcis tes lancers.`;
 const pr=col(H,'pressure_msl'),dp=pr.length>1?pr.at(-1)-pr[0]:0;
 const F=[['Air',`${n1(min(air))} à ${n1(max(air))} °C`],['Vent',`${n1(vent)} km/h`,`${de(di)}, ${raf===null?'rafales non indiquées':`rafales ${n1(raf)} km/h`}`],['Pluie',pl<.1?'Aucune':n1(pl,1)+' mm']];if(pr.length)F.push(['Pression',n1(moy(pr))+' hPa',dp>3?'en hausse':dp<-3?'en baisse':'stable']);
 if(vag!==null)F.push(['Vagues',n1(vag,1)+' m','au plus fort']);if(eau!==null)F.push(['Eau',n1(eau)+' °C','en surface']);
 if(amp!==null&&amp<.5)F.push(['Marée','Très faible',`environ ${n1(amp*100)} cm`]);
 else if(amp!==null)for(const m of marees(M.time,M.sea_level_height_msl,date))F.push([m.pm?'Pleine mer':'Basse mer',`vers ${m.h} h ${String(m.m).padStart(2,'0')}`]);
 const ls=I.filter(i=>[6,9,12,15,18,21].includes(+H.time[i].slice(11,13)));
 return`<h3 style="margin-top:20px">${resume}</h3>${danger.map(d=>`<p class="err" style="margin-top:8px">${d}</p>`).join('')}<dl class="facts">${F.map(x=>`<div><dt>${x[0]}</dt><dd>${x[1]}${x[2]?`<small>${x[2]}</small>`:''}</dd></div>`).join('')}</dl><p>${conseil}</p>
<table class="lt"><thead><tr><th>Heure</th><th>Ciel</th><th>Air</th><th>Vent</th>${vag!==null?'<th>Vagues</th>':''}</tr></thead><tbody>${ls.map(i=>{const v=M?.wave_height?.[ix[H.time[i]]];return`<tr><td>${+H.time[i].slice(11,13)} h</td><td>${CIEL(H.weather_code[i])}</td><td>${n1(H.temperature_2m[i])} °C</td><td>${n1(H.wind_speed_10m[i])} km/h</td>${vag!==null?`<td>${v==null?'':n1(v,1)+' m'}</td>`:''}</tr>`}).join('')}</tbody></table>${amp>=.5?'<p class="s">Heures de marée estimées par un modèle, approximatives près des côtes. Pour ta sécurité, fie-toi au Shom.</p>':''}`}

// Un seul relevé par coin pour 15 jours : il sert au bulletin et à l'indice de pêche.
let enCours=null;
async function donnees(p,fw){const k='lt-previ',cle=[p.n,p.lat,p.lon].join(),auj=jour(p.tz),g=lire(k,null),memo=g&&g.cle===cle?g:null;if(memo&&Date.now()-memo.t<18e5&&memo.j===auj)return memo;
 if(enCours?.cle===cle)return enCours.p;
 const q=`latitude=${p.lat}&longitude=${p.lon}&timezone=${encodeURIComponent(p.tz)}`,go=(async()=>{
  try{const[f,mer]=await Promise.all([prendre(`https://api.open-meteo.com/v1/forecast?${q}&start_date=${auj}&end_date=${decale(auj,14)}&hourly=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl`).catch(async()=>({src:'met',hourly:depuisMet(await prendre(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${(+p.lat).toFixed(4)}&lon=${(+p.lon).toFixed(4)}`),p.tz)})),
    fw?null:prendre(`https://marine-api.open-meteo.com/v1/marine?${q}&start_date=${decale(auj,-1)}&end_date=${decale(auj,7)}&hourly=wave_height,sea_surface_temperature,sea_level_height_msl`).catch(()=>null)]);
   const w={cle,t:Date.now(),j:auj,src:f.src,f:{hourly:f.hourly},mer:mer&&{hourly:mer.hourly}};if(fw||mer)ecrire(k,w);return w}
  catch(e){if(memo)return{...memo,vieux:1};throw e}finally{enCours=null}})();enCours={cle,p:go};return go}
async function meteo(p,date,fw){const auj=jour(p.tz);
 if(date<auj)throw err('Cette date est passée : choisis aujourd\'hui ou un jour à venir.',1);
 if(date>decale(auj,14))throw err('Les prévisions s\'arrêtent à 14 jours. Reviens plus près de ta sortie.',1);
 const w=await donnees(p,fw),loin=date>decale(auj,6),mer=loin?null:w.mer;let h=bulletin(p,date,fw,w.f,mer);
 if(!fw&&!mer)h+=`<p class="s">${loin?'Vagues et marées sont annoncées 7 jours à l\'avance.':'Vagues et marées indisponibles pour le moment.'}</p>`;
 if(w.src)h+='<p class="s">Prévisions de secours fournies par MET Norway, l\'institut météo norvégien, sans les rafales.</p>';
 return(w.vieux?`<p class="s" style="margin-top:12px">Sans réseau : prévisions relevées le ${new Date(w.t).toLocaleString('fr-FR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}.</p>`:'')+h}

// Guide : passe par /api, la clé reste sur le serveur.
const b64=b=>new Promise((ok,ko)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=ko;r.readAsDataURL(b)});
async function poster(u,corps){let r;try{r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(corps)})}catch{throw err('Pas de réseau. Réessaie quand tu capteras.')}
 if(!r.ok)throw err((await r.json().catch(()=>({}))).erreur||'Le guide ne répond pas. Réessaie dans un moment.');return r}
async function guide(messages,o={}){const r=await poster('/api/guide',{messages,recherche:!!o.webSearch,photo:o.images?.[0]?await b64(o.images[0]):undefined});
 const lec=r.body.getReader(),dec=new TextDecoder;let reste='',text='',fini=false;const S=new Map;
 for(;;){const{done,value}=await lec.read();if(done)break;reste+=dec.decode(value,{stream:true});const L=reste.split('\n');reste=L.pop();
  for(const l of L){if(!l.startsWith('data:'))continue;let e;try{e=JSON.parse(l.slice(5))}catch{continue}
   if(e.type==='error')throw err('Le guide a été interrompu. Réessaie.');if(e.type==='message_stop')fini=true;
   const d=e.delta;if(d?.type==='text_delta'){text+=d.text;o.onText?.({text})}
   if(d?.type==='citations_delta'&&d.citation?.url)S.set(d.citation.url,{url:d.citation.url,title:d.citation.title})}}
 if(!text.trim())throw err('Le guide n\'a pas pu répondre à cette question.');if(!fini)text+='\n\n(Réponse coupée : relance la question.)';
 return{text:text.trim(),sources:[...S.values()]}}
const sample=Object.assign(guide,{limits:async()=>({webSearch:true,images:true}),cameras:async q=>(await poster('/api/cameras',{lieu:q})).json(),magasin:async m=>(await poster('/api/magasin',m)).json()});
const etat=fetch('/api/etat').then(r=>r.json()).catch(()=>({}));
window.claude={use:async()=>(await etat).guide?sample:null};

let invite;addEventListener('beforeinstallprompt',e=>{e.preventDefault();invite=e;dispatchEvent(new Event('lt-invite'))});
function installer(bloc,txt,bouton){if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;
 const montrer=()=>{if(!invite)return;txt.textContent='Elle s\'ouvre comme une application et garde les fiches sans réseau.';bouton.hidden=bloc.hidden=false};
 addEventListener('lt-invite',montrer);montrer();bouton.onclick=async()=>{await invite.prompt();bloc.hidden=true};
 if(/iphone|ipad/i.test(navigator.userAgent)){txt.textContent='Sur iPhone : ouvre cette page dans Safari, touche Partager, puis « Sur l\'écran d\'accueil ».';bloc.hidden=false}}
const avis=async d=>d?(await poster('/api/avis',d)).json():(await fetch('/api/avis',{signal:AbortSignal.timeout?.(10000)})).json();
window.LT={donnees,meteo,installer,marees,avis};
const st=document.createElement('style');st.textContent='.lt{width:100%;border-collapse:collapse;margin:12px 0;font-size:15px}.lt th,.lt td{text-align:left;padding:8px 6px 8px 0;border-bottom:1px solid var(--line)}.lt th{font-size:13px;color:var(--soft);font-weight:500}';document.head.append(st);
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
})();
