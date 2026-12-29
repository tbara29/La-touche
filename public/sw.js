// Hors connexion : la page et les images déjà vues restent disponibles au bord de l'eau.
const C='la-touche-13',BASE=['/','/web.js','/carte.js','/manifest.webmanifest','/icones/brochet-192.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(BASE)))});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==C)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),ici=u.origin===location.origin;
 if(r.method!=='GET'||ici&&u.pathname.startsWith('/api/')||!ici&&!/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return;
 const cle=r.mode==='navigate'&&u.pathname==='/'?'/':r;
 const reseau=fetch(r).then(async x=>{if(x.ok||x.type==='opaque')await (await caches.open(C)).put(cle,x.clone());return x});
 // Images et polices : la copie locale d'abord. Page et scripts : le réseau d'abord, pour rester à jour.
 if(!ici||/^\/(img|icones)\//.test(u.pathname)){e.waitUntil(reseau.catch(()=>{}));e.respondWith(caches.match(cle).then(x=>x||reseau))}
 else e.respondWith(reseau.catch(async()=>await caches.match(cle)||Response.error()))});
