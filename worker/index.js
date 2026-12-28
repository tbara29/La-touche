// Serveur de La Touche. Les pages sont servies par Cloudflare ; ce fichier ne gère que /api.
// Le guide reste éteint tant que le secret ANTHROPIC_API_KEY n'est pas posé sur le Worker.
const API='https://api.anthropic.com/v1/messages';
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
class Refus extends Error{constructor(m,s=400){super(m);this.status=s}}
const SYSTEME=`Tu es le guide de l'application La Touche et tu ne traites que la pêche à la ligne et ce qui l'entoure (poissons, matériel, lieux, météo, marées, règles, sécurité, cuisine du poisson). Pour tout autre sujet, dis en une phrase que tu n'aides que pour la pêche. N'aide jamais à contourner une règle de pêche. Pour toute taille, date ou quota, rappelle que l'arrêté local fait foi. Ne garantis jamais qu'un poisson est comestible. Réponds en français, en texte simple, sauf si la demande exige du JSON : alors uniquement ce JSON.`;

// Compteur quotidien, pour garder la facture sous contrôle. Aucune adresse IP n'est conservée.
export class Compteur{
 constructor(state,env){this.s=state.storage;this.env=env}
 async fetch(req){const{action,qui}=await req.json(),jour=new Date().toISOString().slice(0,10);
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

export default{async fetch(req,env){const u=new URL(req.url);
 try{
  if(u.pathname==='/api/etat'&&req.method==='GET')return json({guide:!!env.ANTHROPIC_API_KEY});
  const f={'/api/guide':guide,'/api/cameras':cameras}[u.pathname];
  if(!f)return u.pathname.startsWith('/api/')?json({erreur:'Adresse inconnue.'},404):env.ASSETS.fetch(req);
  if(req.method!=='POST')return json({erreur:'Méthode refusée.'},405);
  if(req.headers.get('Origin')!==u.origin)return json({erreur:'Demande refusée.'},403);
  const brut=await req.text();if(brut.length>2.2e6)throw new Refus('Demande trop lourde.',413);
  let d;try{d=JSON.parse(brut)}catch{throw new Refus('Demande incorrecte.')}
  return await f(req,env,d||{});
 }catch(e){if(e instanceof Refus)return json({erreur:e.message},e.status);console.error(e);return json({erreur:'Une erreur est survenue. Réessaie.'},500)}}};
