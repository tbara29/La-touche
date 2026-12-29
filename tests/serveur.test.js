import test from 'node:test';import assert from 'node:assert/strict';import w,{Compteur} from '../worker/index.js';
const O='https://la-touche.test';
function env(plus={}){const m=new Map,s={get:async k=>m.get(k),put:async(k,v)=>void m.set(k,v),deleteAll:async()=>m.clear(),list:async({prefix})=>new Map([...m].filter(x=>x[0].startsWith(prefix)))};const e={ANTHROPIC_API_KEY:'cle-de-test',MODELE:'modele',QUOTA_PERSONNE:'2',QUOTA_TOTAL:'3',ASSETS:{fetch:async()=>new Response('page')},...plus};const c=new Compteur({storage:s},e);e.COMPTEUR={idFromName:n=>n,get:()=>({fetch:(u,i)=>c.fetch(new Request(u,i))})};e.m=m;return e}
const post=(p,b,ip='1.1.1.1',h={})=>new Request(O+p,{method:'POST',headers:{Origin:O,'CF-Connecting-IP':ip,...h},body:JSON.stringify(b)});
const Q={messages:[{role:'user',content:'Quel leurre ?'}]};
const amont=(f)=>{globalThis.fetch=f};
test('état et pages',async()=>{assert.deepEqual(await(await w.fetch(new Request(O+'/api/etat'),env())).json(),{guide:true});assert.deepEqual(await(await w.fetch(new Request(O+'/api/etat'),env({ANTHROPIC_API_KEY:undefined}))).json(),{guide:false});assert.equal(await(await w.fetch(new Request(O+'/'),env())).text(),'page');assert.equal((await w.fetch(new Request(O+'/api/x'),env())).status,404)});
test('guide : envoi, recherche, photo',async()=>{let c;amont(async(u,i)=>{c=JSON.parse(i.body);return new Response('data: {}\n\n')});const r=await w.fetch(post('/api/guide',{...Q,recherche:true,photo:'/9j/AAAA'}),env());assert.equal(r.status,200);assert.equal(r.headers.get('content-type').split(';')[0],'text/event-stream');assert.equal(c.model,'modele');assert.equal(c.tools[0].name,'web_search');assert.equal(c.messages[0].content[0].type,'image');assert.match(c.system,/pêche/)});
test('sans clé, autre site, demandes incorrectes',async()=>{amont(()=>assert.fail('aucun appel attendu'));assert.equal((await w.fetch(post('/api/guide',Q),env({ANTHROPIC_API_KEY:undefined}))).status,503);assert.equal((await w.fetch(post('/api/guide',Q,'1',{Origin:'https://autre.test'}),env())).status,403);for(const b of [{},{messages:[]},{messages:[{role:'system',content:'x'}]},{messages:[{role:'user',content:'x'.repeat(40001)}]},{...Q,photo:'<svg>'}])assert.equal((await w.fetch(post('/api/guide',b),env())).status,400)});
test('quotas par personne et total, sans IP conservée',async()=>{amont(async()=>new Response('ok'));const e=env(),s=[];for(const ip of ['9.9.9.9','9.9.9.9','9.9.9.9','8.8.8.8','7.7.7.7'])s.push((await w.fetch(post('/api/guide',Q,ip),e)).status);assert.deepEqual(s,[200,200,429,200,429]);assert.ok(![...e.m.keys()].join().includes('9.9.9.9'))});
test('question rendue si le service échoue',async()=>{amont(async()=>new Response('{}',{status:529}));const e=env();assert.equal((await w.fetch(post('/api/guide',Q),e)).status,502);assert.equal(e.m.get('total'),0)});
test('caméras : adresses filtrées',async()=>{amont(async()=>Response.json({content:[{type:'text',text:'Voici {"cams":[{"lieu":"Sète","vue":"port","site":"x","url":"https://a.fr"},{"lieu":"b","url":"javascript:1"}]}'}]}));const r=await(await w.fetch(post('/api/cameras',{lieu:'Sète'}),env())).json();assert.equal(r.cams.length,1)});

test('magasin : fiche nettoyée, sources vérifiées, gardée pour les suivants',async()=>{let n=0;amont(async()=>{n++;return Response.json({content:[{type:'web_search_tool_result',content:[{type:'web_search_result',url:'https://magasin.fr/a'}]},{type:'text',text:'{"trouve":true,"resume":"Vend des <b>vifs</b>.","vifs":"oui","appats":["Asticots","Dynamite"],"peches":["Carpe"],"services":[],"horaires":"9 h à 19 h","tel":"04 67 00 00 00","site":"javascript:1","sources":["https://magasin.fr/a","https://invente.fr"]}'}]})});
 const e=env(),b={nom:'Lunel Pêche',adresse:'604 avenue du Vidourle 34400 Lunel'},r=await(await w.fetch(post('/api/magasin',b),e)).json();assert.equal(r.vifs,'oui');assert.deepEqual(r.appats,['Asticots']);assert.equal(r.site,'');assert.deepEqual(r.sources,['https://magasin.fr/a']);assert.ok(!r.resume.includes('<'));
 assert.deepEqual(await(await w.fetch(post('/api/magasin',b),e)).json(),r);assert.equal(n,1);assert.equal((await w.fetch(post('/api/magasin',{nom:'x'}),e)).status,400)});

test('la page et ses scripts se lisent sans faute',async()=>{const fs=await import('node:fs'),vm=await import('node:vm'),P=new URL('../public/',import.meta.url),t=n=>fs.readFileSync(new URL(n,P),'utf8');
 for(const n of['web.js','carte.js','sw.js'])new vm.Script(t(n),{filename:n});const p=[...t('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.ok(p.length);for(const m of p)new vm.Script(m[1],{filename:'index.html'})});

test('avis : un par jour et par personne, vérifiés, anonymes',async()=>{const e=env(),n=(b,ip)=>w.fetch(post('/api/avis',b,ip),e),C='Lac du Salagou';
 assert.equal((await n({coin:C,note:2,espece:'brochet'},'1.1.1.1')).status,200);await n({coin:C,note:0},'1.1.1.1');const r=await(await n({coin:C,note:2,espece:'perche'},'2.2.2.2')).json();
 assert.deepEqual(r.coins[C].map(x=>[x.n,x.e]),[[0,undefined],[2,'perche']]);assert.ok(!JSON.stringify(r).includes('"q"'));
 for(const b of[{coin:'Mon coin secret',note:2},{coin:C,note:5},{coin:C,note:1,espece:'dragon'}])assert.equal((await n(b,'3.3.3.3')).status,400);
 assert.deepEqual(await(await w.fetch(new Request(O+'/api/avis'),e)).json(),r);
 const {COINS}=await import('../worker/coins.js');let d;for(const c of COINS.slice(0,11))d=await n({coin:c,note:1},'4.4.4.4');assert.equal(d.status,429)});

test('chaque nom de la page est unique',async()=>{const fs=await import('node:fs'),h=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8').replace(/<script[\s\S]*?<\/script>/g,''),v=new Set,d=[];
 for(const m of h.matchAll(/\sid="([\w-]+)"/g))v.has(m[1])?d.push(m[1]):v.add(m[1]);assert.deepEqual(d,[])});

test('aucune fonction de la page n\'en remplace une autre',async()=>{const fs=await import('node:fs'),h=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),v=new Set,d=[];
 for(const s of h.matchAll(/<script>([\s\S]*?)<\/script>/g))for(const m of s[1].matchAll(/(?:^|[\n;}])\s*(?:async )?function (\w+)\(/g))v.has(m[1])?d.push(m[1]):v.add(m[1]);assert.deepEqual(d,[])});
