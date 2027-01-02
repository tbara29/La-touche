// Carte légère : plan OpenStreetMap et photos aériennes IGN, déplacement au doigt, zoom à deux doigts.
(()=>{
const T=256,X=l=>(l+180)/360,Y=a=>{const s=Math.sin(a*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)},LA=y=>Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI;
const FONDS=[{u:(z,x,y)=>`https://tile.openstreetmap.org/${z}/${x}/${y}.png`,a:'© contributeurs <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'},
 {u:(z,x,y)=>`https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,a:'© IGN, France seulement'}];
function carte(el,o){let cx=X(o.lon),cy=Y(o.lat),z=o.z,f=0,pts=[],moi=null,raf=0;const im=new Map,ptr=new Map,couche=document.createElement('div'),mk=document.createElement('div');el.prepend(couche,mk);const at=el.querySelector('.at');at.innerHTML=FONDS[0].a;
 const pose=(e,x,y,w,h)=>{const s=T*2**z;e.style.left=(x-cx)*s+w/2+'px';e.style.top=(y-cy)*s+h/2+'px'};
 function dessiner(){raf=0;const w=el.clientWidth,h=el.clientHeight;if(!w)return;const tz=Math.min(19,Math.max(2,Math.round(z))),n=2**tz,s=T*2**(z-tz),px=cx*n,py=cy*n,vu=new Set;
  for(let y=Math.floor(py-h/2/s);y<=Math.floor(py+h/2/s);y++)for(let x=Math.floor(px-w/2/s);x<=Math.floor(px+w/2/s);x++){if(y<0||y>=n)continue;const k=[f,tz,x,y].join();vu.add(k);let i=im.get(k);if(!i){i=new Image;i.alt='';i.draggable=false;i.onerror=()=>{i.style.visibility='hidden'};i.src=FONDS[f].u(tz,(x%n+n)%n,y);im.set(k,i);couche.append(i)}i.style.cssText+=`;left:${(x-px)*s+w/2}px;top:${(y-py)*s+h/2}px;width:${s+.6}px;height:${s+.6}px`}
  for(const[k,i]of im)if(!vu.has(k)){i.remove();im.delete(k)}
  for(const p of pts)pose(p.e,X(p.lon),Y(p.lat),w,h);if(moi)pose(moi.e,moi.x,moi.y,w,h)}
 const vite=()=>{raf||=requestAnimationFrame(dessiner)},borner=()=>{z=Math.min(18.5,Math.max(2,z));cy=Math.min(.95,Math.max(.05,cy));cx=(cx%1+1)%1};
 function zoom(d,mx,my){const r=el.getBoundingClientRect(),dx=mx===undefined?0:mx-r.left-r.width/2,dy=my===undefined?0:my-r.top-r.height/2,a=T*2**z,z0=z;z=Math.min(18.5,Math.max(2,z+d));if(z===z0)return;const b=T*2**z;cx+=dx/a-dx/b;cy+=dy/a-dy/b;borner();vite()}
 let bouge=0;el.addEventListener('pointerdown',e=>{if(e.target.closest('.mb,.at'))return;if(!ptr.size)bouge=0;ptr.set(e.pointerId,[e.clientX,e.clientY])});
 const deux=()=>{const[a,b]=[...ptr.values()];return[Math.hypot(a[0]-b[0],a[1]-b[1]),(a[0]+b[0])/2,(a[1]+b[1])/2]};
 addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const s=T*2**z;if(ptr.size===2){const[d0,x0,y0]=deux();ptr.set(e.pointerId,[e.clientX,e.clientY]);const[d,x,y]=deux();cx-=(x-x0)/s;cy-=(y-y0)/s;bouge=99;if(d0>0&&d>0)zoom(Math.log2(d/d0),x,y);borner();vite();return}
  const dx=e.clientX-p[0],dy=e.clientY-p[1];bouge+=Math.abs(dx)+Math.abs(dy);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(bouge>6){cx-=dx/s;cy-=dy/s;borner();vite()}});
 for(const n of['pointerup','pointercancel'])addEventListener(n,e=>ptr.delete(e.pointerId));
 el.addEventListener('wheel',e=>{e.preventDefault();zoom(-e.deltaY/300,e.clientX,e.clientY)},{passive:false});el.addEventListener('dblclick',e=>{if(!e.target.closest('.mb'))zoom(1,e.clientX,e.clientY)});
 mk.addEventListener('click',e=>{const b=e.target.closest('.pt');if(b&&bouge<=6)o.choix(b.dataset.p)});
 el.querySelector('#mP').onclick=()=>zoom(1);el.querySelector('#mMo').onclick=()=>zoom(-1);new ResizeObserver(vite).observe(el);
 return{points(L){mk.textContent='';pts=L.map(p=>{const e=document.createElement('button');e.className='pt '+p.c+(p.on?' on':'');e.dataset.p=p.k;e.setAttribute('aria-label',p.n);e.title=p.n;mk.append(e);return{...p,e}});if(moi)mk.append(moi.e);vite()},
  cadrer(L){const F=L.filter(p=>p.lat>41&&p.lat<52&&p.lon>-6&&p.lon<10),G=F.length?F:L,x=G.map(p=>X(p.lon)),y=G.map(p=>Y(p.lat)),a=Math.min(...x),b=Math.max(...x),c=Math.min(...y),d=Math.max(...y),w=el.clientWidth||360,h=el.clientHeight||360;cx=(a+b)/2;cy=(c+d)/2;z=Math.min(9,Math.log2(Math.min((w-150)/Math.max(b-a,1e-6),(h-90)/Math.max(d-c,1e-6))/T));cx+=38/(T*2**z);borner();vite()},
  aller(a,l,zz){cy=Y(a);cx=X(l);if(zz)z=zz;borner();vite()},centre:()=>({lat:LA(cy),lon:cx*360-180,z}),moi(a,l){moi?.e.remove();const e=document.createElement('div');e.className='moi';mk.append(e);moi={e,x:X(l),y:Y(a)};vite()},
  fond(){f=1-f;at.innerHTML=FONDS[f].a;vite();return f}}}
// Le service classe mal les noms composés : on garde les résultats qui contiennent vraiment les mots demandés.
const mots=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(x=>x&&!/^(l|d|le|la|les|de|du|des|a|au|aux|et|en|sur)$/.test(x)),un=v=>Array.isArray(v)?v[0]:v;
async function chercher(q){const M=mots(q);if(!M.length)return[];
 const lire=async i=>{const r=await fetch(`https://data.geopf.fr/geocodage/search?limit=15&index=${i}&q=`+encodeURIComponent(q),{signal:AbortSignal.timeout?.(12000)});if(!r.ok)throw 0;return(await r.json()).features||[]};
 const D=await Promise.allSettled([lire('poi'),lire('address')]);if(D.every(x=>x.status==='rejected'))throw 0;const vus=[];
 return D.flatMap(x=>x.value||[]).map(x=>{const p=x.properties||{},nom=un(p.name)||un(p.toponym)||un(p.label)||q,ville=un(p.city)||'',c=[].concat(p.category||[]).join(' ')+' '+(p.type||''),N=mots(nom),W=[...N,...mots(ville)],ok=M.filter(m=>W.some(w=>w===m||m.length>3&&w.startsWith(m))).length/M.length;
   return{dep:String(un(p.depcode)||un(p.citycode)||un(p.postcode)||'').slice(0,/^9[78]/.test(un(p.citycode)||'')?3:2),n:[nom,ville!==nom&&ville].filter(Boolean).join(', '),lat:x.geometry.coordinates[1],lon:x.geometry.coordinates[0],ok,s:ok*3+M.filter(m=>N.includes(m)).length/Math.max(M.length,N.length)+(/commune|municipality/.test(c)?.6:0)+(/hydro|plan d'eau|lac|plage|cours d'eau/.test(c)?.5:0)+(p.score||0)*.3}})
  .filter(x=>x.ok>=.5).sort((a,b)=>b.s-a.s).filter(x=>{if(vus.some(y=>Math.abs(y.lat-x.lat)+Math.abs(y.lon-x.lon)<.015&&(y.n===x.n||x.n.startsWith(y.n)||y.n.startsWith(x.n))))return false;vus.push(x);return true}).slice(0,5)}
// Magasins de pêche ouverts d'un département, d'après l'annuaire officiel des entreprises.
const lireJ=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout?.(15000)});if(!r.ok)throw r.status;return r.json()},MOTM=/p[eê]che|fishing|app[aâ]t|carpe?\b|leurre/i;
async function departement(lat,lon){const p=(await lireJ(`https://data.geopf.fr/geocodage/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&index=address&limit=1`)).features?.[0]?.properties;return p?{code:p.depcode||(/^9[78]/.test(p.citycode)?p.citycode.slice(0,3):String(p.citycode||'').slice(0,2)),nom:String(p.context||'').split(',')[1]?.trim()||''}:null}
const beau=t=>t.toLowerCase().replace(/\bpeche/g,'pêche').replace(/\bappats?\b/g,m=>m.replace('a','a').replace('pat','pât')).replace(/(^|[\s'’(-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/ (De|Du|Des|La|Le|Les|Et|À|En|Au|Aux) /g,m=>m.toLowerCase());
async function magasins(dep){const B='https://recherche-entreprises.api.gouv.fr/search?minimal=true&include=siege,matching_etablissements&per_page=25&etat_administratif=A&limite_matching_etablissements=20&departement='+dep,page=async(q,n,f)=>lireJ(`${B}&q=${q}&page=${n}${f}`);
 const tout=async f=>{const R=[];for(const q of['peche','fishing','appats']){const a=await page(q,1,f);R.push(...a.results||[]);for(let n=2;n<=Math.min(3,a.total_pages||1);n++)R.push(...(await page(q,n,f)).results||[])}return R};
 let R=[];try{R=await tout('&activite_principale=47.64Z')}catch(e){if(e===429)throw e}if(!R.length)R=await tout('');
 const L=[];for(const c of R){if(c.statut_diffusion==='P')continue;for(const e of[...(c.matching_etablissements||[]),c.siege].filter(Boolean)){if(e.etat_administratif!=='A'||!e.latitude||e.statut_diffusion_etablissement==='P'||!(e.activite_principale==='47.64Z'||e.activite_principale_naf25==='47.63Y'||e.activite_principale==='47.63Y')||!String(e.code_postal||e.commune).startsWith(dep==='2A'||dep==='2B'?'20':dep))continue;
   const en=e.liste_enseignes?.[0]||e.nom_commercial;if(!en&&(c.nature_juridique==='1000'||c.nombre_etablissements_ouverts>5))continue;const n=en||c.nom_raison_sociale||c.nom_complet;if(!MOTM.test(n+' '+(c.nom_raison_sociale||'')))continue;
   const m={id:e.siret,n:beau(n),a:beau(e.adresse||''),lat:+e.latitude,lon:+e.longitude},x=L.findIndex(y=>y.id===m.id||Math.abs(y.lat-m.lat)+Math.abs(y.lon-m.lon)<.002);if(x<0)L.push(m)}}
 return L}
Object.assign(window.LT,{carte,chercher,departement,magasins});
})();
