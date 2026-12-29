// Serveur de La Touche. Les pages sont servies par Cloudflare ; ce fichier ne gère que /api.
// Le guide reste éteint tant que le secret ANTHROPIC_API_KEY n'est pas posé sur le Worker.
import {COINS,ESPECES} from './coins.js';
import {Club,Refus,club,photoClub} from './club.js';
export {Club};
const API='https://api.anthropic.com/v1/messages';
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const SYSTEME=`Tu es le guide de l'application La Touche et tu ne traites que la pêche à la ligne et ce qui l'entoure (poissons, matériel, lieux, météo, marées, règles, sécurité, cuisine du poisson). Pour tout autre sujet, dis en une phrase que tu n'aides que pour la pêche. N'aide jamais à contourner une règle de pêche. Pour toute taille, date ou quota, rappelle que l'arrêté local fait foi. Ne garantis jamais qu'un poisson est comestible. Réponds en français, en texte simple, sauf si la demande exige du JSON : alors uniquement ce JSON.`;

// Compteur quotidien, pour garder la facture sous contrôle. Aucune adresse IP n'est conservée.
export class Compteur{
 constructor(state,env){this.s=state.storage;this.env=env}
 async fetch(req){const{action,qui,cle,val,avis}=await req.json(),jour=new Date().toISOString().slice(0,10);
  // Fiches de magasins partagées 30 jours, dans une instance à part que le compteur ne vide pas.
  if(action==='lire'){const f=await this.s.get('m:'+cle);return json({val:f&&Date.now()-f.t<2592e6?f.val:null})}
  if(action==='garder'){await this.s.put('m:'+cle,{t:Date.now(),val});return json({ok:true})}
  // Avis des pêcheurs : instance à part, un avis par coin, par personne et par jour, effacé après 14 jours.
  if(action==='avis'){const o={};for(const[k,L]of await this.s.list({prefix:'a:'})){const r=L.filter(x=>Date.now()-x.t<12096e5).map(({t,n,e})=>({t,n,e}));if(r.length)o[k.slice(2)]=r}return json({coins:o})}
  if(action==='noter'){let v=await this.s.get('votes');if(v?.jour!==jour)v={jour,p:{},total:0};const deja=(v.p[qui]||[]).includes(cle);if(!deja&&((v.p[qui]||[]).length>=10||v.total>=2000))return json({ok:false});
   if(!deja){(v.p[qui]||=[]).push(cle);v.total++;await this.s.put('votes',v)}
   const L=(await this.s.get('a:'+cle)||[]).filter(x=>Date.now()-x.t<12096e5&&x.q!==qui);L.push({t:Math.floor(Date.now()/9e5)*9e5,...avis,q:qui});await this.s.put('a:'+cle,L.slice(-40));return json({ok:true})}
  if(await this.s.get('jour')!==jour){await this.s.deleteAll();await this.s.put('jour',jour)}
  const p='p:'+qui,[a,t]=[await this.s.get(p)||0,await this.s.get('total')||0];
  if(action==='rendre'){await this.s.put(p,Math.max(0,a-1));await this.s.put('total',Math.max(0,t-1));return json({ok:true})}
  if(a>=+(this.env.QUOTA_PERSONNE||20))return json({ok:false,pourquoi:'personne'});
  if(t>=+(this.env.QUOTA_TOTAL||100))return json({ok:false,pourquoi:'total'});
  await this.s.put(p,a+1);await this.s.put('total',t+1);return json({ok:true})}}

async function empreinte(req){const t=(req.headers.get('CF-Connecting-IP')||'local')+new Date().toISOString().slice(0,10),h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return[...new Uint8Array(h)].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('')}
async function appeler(req,env,corps){
 if(!env.ANTHROPIC_API_KEY)throw new Refus("Le guide n'est pas encore activé.",503);
 const c=env.COMPTEUR.get(env.COMPTEUR.idFromName('global')),qui=await empreinte(req),dire=action=>c.fetch('https://compteur/',{method:'POST',body:JSON.stringify({action,qui})}).then(r=>r.json());
 const q=await dire('prendre');if(!q.ok)throw new Refus(q.pourquoi==='personne'?'Tu as posé toutes tes questions du jour. Reviens demain.':'Le guide a atteint sa limite du jour. Reviens demain.',429);
 let r;try{r=await fetch(API,{method:'POST',headers:{'x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},body:JSON.stringify({model:env.MODELE,...corps})})}catch{r=null}
 if(!r?.ok){await dire('rendre');console.error('guide',r?.status,r?(await r.text()).slice(0,300):'réseau');throw new Refus(r?.status===429||r?.status===529?'Le guide est très demandé. Réessaie dans une minute.':r?.status===401||r?.status===403?'La clé du guide est refusée.':'Le guide est momentanément indisponible.',502)}
 return r}
const outil=n=>[{type:'web_search_20250305',name:'web_search',max_uses:n}];

async function guide(req,env,d){
 const M=d.messages;if(!Array.isArray(M)||!M.length||M.length>10||M.some(m=>!['user','assistant'].includes(m?.role)||typeof m.content!=='string'||!m.content.trim())||M[0].role!=='user'||M.at(-1).role!=='user'||M.reduce((n,m)=>n+m.content.length,0)>40000)throw new Refus('Question incorrecte ou trop longue.');
 const messages=M.map(m=>({role:m.role,content:m.content}));
 if(d.photo!==undefined){if(typeof d.photo!=='string'||d.photo.length>2e6||!/^\/9j\/[A-Za-z0-9+/=]+$/.test(d.photo))throw new Refus('Cette photo ne peut pas être lue.');
  const x=messages.at(-1);x.content=[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:d.photo}},{type:'text',text:x.content}]}
 const r=await appeler(req,env,{max_tokens:2000,stream:true,system:SYSTEME,messages,...(d.recherche===true?{tools:outil(3)}:{})});
 return new Response(r.body,{headers:{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}

async function cameras(req,env,d){const lieu=typeof d.lieu==='string'?d.lieu.replace(/\s+/g,' ').trim().slice(0,100):'';if(!lieu)throw new Refus('Indique un lieu.');
 const r=await appeler(req,env,{max_tokens:2000,tools:outil(4),messages:[{role:'user',content:`Trouve en ligne des webcams publiques gratuites montrant l'eau près de ce lieu : ${JSON.stringify(lieu)}. Réponds uniquement en JSON : {"cams":[{"lieu":"","vue":"court, en français","site":"","url":""}]}. 5 maximum, les plus proches d'abord, uniquement des url présentes dans tes résultats. Liste vide si rien.`}]});
 const t=((await r.json()).content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');let cams=[];
 try{cams=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1)).cams||[]}catch{throw new Refus('La recherche n\'a pas abouti. Réessaie.',502)}
 return json({cams:cams.filter(c=>/^https?:\/\//.test(c?.url||'')).slice(0,5).map(c=>({lieu:String(c.lieu||''),vue:String(c.vue||''),site:String(c.site||''),url:c.url}))})}

const APPATS=['Vers de mer','Vers de terre','Asticots','Crabes et coquillages','Appâts congelés','Bouillettes et graines','Amorces','Leurres'],PECHES=['Leurres','Surfcasting','Bateau et gros','Carpe','Coup et feeder','Mouche','Silure'],SERVICES=['Carte de pêche','Réparation','Montage de lignes','Location'];
async function magasin(req,env,d){const court=(x,n)=>typeof x==='string'?x.replace(/[\s"<>{}]+/g,' ').trim().slice(0,n):'',nom=court(d.nom,80),adresse=court(d.adresse,140);if(!nom||!adresse)throw new Refus('Magasin inconnu.');
 const cle=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode((nom+'|'+adresse).toLowerCase())))].slice(0,16).map(b=>b.toString(16).padStart(2,'0')).join(''),reserve=o=>env.COMPTEUR.get(env.COMPTEUR.idFromName('magasins')).fetch('https://compteur/',{method:'POST',body:JSON.stringify({cle,...o})}).then(r=>r.json());
 const deja=(await reserve({action:'lire'})).val;if(deja)return json(deja);
 const r=await appeler(req,env,{max_tokens:2500,tools:outil(4),messages:[{role:'user',content:`Cherche en ligne ce que propose ce magasin de pêche français. Nom : "${nom}". Adresse : "${adresse}". Vérifie que les pages parlent bien de ce magasin à cette adresse ou dans cette commune, pas d'un homonyme. N'indique que ce qu'une page dit clairement : ne devine rien, ne déduis rien du type de magasin. Réponds uniquement en JSON : {"trouve":true,"resume":"une ou deux phrases en français","vifs":"oui, non ou inconnu","appats":[],"peches":[],"services":[],"horaires":"ou vide","tel":"ou vide","site":"url officielle ou vide","sources":["url des pages utilisées"]}. vifs vaut oui seulement si une page dit qu'il vend des vifs ou poissons vivants pour la pêche. appats, choisis dans : ${APPATS.join(', ')}. peches, choisies dans : ${PECHES.join(', ')}. services, choisis dans : ${SERVICES.join(', ')}. trouve vaut false si aucune page ne parle de ce magasin.`}]});
 const B=(await r.json()).content||[],vues=new Set(B.filter(b=>b.type==='web_search_tool_result'&&Array.isArray(b.content)).flatMap(b=>b.content.map(x=>x.url))),t=B.filter(b=>b.type==='text').map(b=>b.text).join('');let j;
 try{j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}catch{throw new Refus('La recherche n\'a pas abouti. Réessaie.',502)}
 const dans=(x,L)=>(Array.isArray(x)?x:[]).filter(y=>L.includes(y)),url=u=>/^https?:\/\/[^\s"'<>]+$/.test(u||'')?u:'',sources=(Array.isArray(j.sources)?j.sources:[]).filter(u=>vues.has(u)&&url(u)).slice(0,4),ok=j.trouve===true&&sources.length>0;
 const f=ok?{trouve:true,date:new Date().toISOString().slice(0,10),resume:court(j.resume,400),vifs:['oui','non'].includes(j.vifs)?j.vifs:'inconnu',appats:dans(j.appats,APPATS),peches:dans(j.peches,PECHES),services:dans(j.services,SERVICES),horaires:court(j.horaires,250),tel:/^[+\d][\d .()-]{8,20}$/.test(j.tel||'')?j.tel:'',site:url(j.site),sources}:{trouve:false,date:new Date().toISOString().slice(0,10)};
 await reserve({action:'garder',val:f});return json(f)}

const carnetAvis=(env,o)=>env.COMPTEUR.get(env.COMPTEUR.idFromName('avis')).fetch('https://compteur/',{method:'POST',body:JSON.stringify(o)}).then(r=>r.json());
async function noter(req,env,d){if(!COINS.includes(d.coin)||![0,1,2].includes(d.note)||d.espece&&!ESPECES.includes(d.espece))throw new Refus('Avis incorrect.');
 const r=await carnetAvis(env,{action:'noter',qui:await empreinte(req),cle:d.coin,avis:{n:d.note,...(d.espece&&d.note?{e:d.espece}:{})}});if(!r.ok)throw new Refus('Tu as déjà noté 10 coins aujourd\'hui. Reviens demain.',429);return json(await carnetAvis(env,{action:'avis'}))}

const leClub=async(req,env,d)=>json(await club(req,env,d,await empreinte(req)));

export default{async fetch(req,env){const u=new URL(req.url);
 try{
  if(u.pathname==='/api/etat'&&req.method==='GET')return json({guide:!!env.ANTHROPIC_API_KEY});
  if(u.pathname==='/api/avis'&&req.method==='GET')return json(await carnetAvis(env,{action:'avis'}));
  const ph=req.method==='GET'&&u.pathname.match(/^\/api\/club\/photo\/(\d{1,12})$/);if(ph)return await photoClub(env,ph[1]);
  const f={'/api/club':leClub,'/api/avis':noter,'/api/guide':guide,'/api/cameras':cameras,'/api/magasin':magasin}[u.pathname];
  if(!f)return u.pathname.startsWith('/api/')?json({erreur:'Adresse inconnue.'},404):env.ASSETS.fetch(req);
  if(req.method!=='POST')return json({erreur:'Méthode refusée.'},405);
  if(req.headers.get('Origin')!==u.origin)return json({erreur:'Demande refusée.'},403);
  const brut=await req.text();if(brut.length>2.2e6)throw new Refus('Demande trop lourde.',413);
  let d;try{d=JSON.parse(brut)}catch{throw new Refus('Demande incorrecte.')}
  return await f(req,env,d||{});
 }catch(e){if(e instanceof Refus)return json({erreur:e.message},e.status);console.error(e);return json({erreur:'Une erreur est survenue. Réessaie.'},500)}}};
