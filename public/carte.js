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
  aller(a,l,zz){cy=Y(a);cx=X(l);if(zz)z=zz;borner();vite()},centre:()=>({lat:LA(cy),lon:cx*360-180}),moi(a,l){moi?.e.remove();const e=document.createElement('div');e.className='moi';mk.append(e);moi={e,x:X(l),y:Y(a)};vite()},
  fond(){f=1-f;at.innerHTML=FONDS[f].a;vite();return f}}}
async function chercher(q){const r=await fetch('https://data.geopf.fr/geocodage/search?limit=1&index=poi,address&q='+encodeURIComponent(q),{signal:AbortSignal.timeout?.(12000)});if(!r.ok)throw 0;const x=(await r.json()).features?.[0];if(!x)return null;const p=x.properties||{},u=v=>Array.isArray(v)?v[0]:v;return{n:u(p.label)||[u(p.name)||u(p.toponym),u(p.city)].filter(Boolean).join(', ')||q,lat:x.geometry.coordinates[1],lon:x.geometry.coordinates[0]}}
Object.assign(window.LT,{carte,chercher});
})();
