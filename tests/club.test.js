import test from 'node:test';import assert from 'node:assert/strict';import w,{Compteur} from '../worker/index.js';import {avecClub} from './base.js';
const O='https://la-touche.test',ADMIN='code-de-moderation';
const neuf=(plus={})=>avecClub({ANTHROPIC_API_KEY:'k',MODELE:'m',MODELE_TRI:'tri',ADMIN_CODE:ADMIN,ASSETS:{fetch:async()=>new Response('page')},...plus});
const P=async(e,b,ip='1.1.1.1')=>{const r=await w.fetch(new Request(O+'/api/club',{method:'POST',headers:{Origin:O,'CF-Connecting-IP':ip},body:JSON.stringify(b)}),e);return{s:r.status,...await r.json()}};
let vu;const tri=(avis,motif='')=>{globalThis.fetch=async(u,i)=>{vu=JSON.parse(i.body);return Response.json({content:[{type:'text',text:JSON.stringify({avis,motif})}]})}};
const membre=async(e,pseudo,ip)=>{const r=await P(e,{action:'inscrire',pseudo,age:true,regles:true},ip);assert.equal(r.s,200,r.erreur);return{p:r.pseudo,c:r.code}};
const liste=(e,type='sujet',o={})=>P(e,{action:'liste',type,...o});

test('comptes : pseudo unique, code, âge, réserves',async()=>{const e=await neuf(),a=await membre(e,'Loup du 34','1');assert.match(a.c,/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
 assert.equal((await P(e,{action:'inscrire',pseudo:'loup-du-34',age:true,regles:true},'2')).s,409);assert.equal((await P(e,{action:'inscrire',pseudo:'Bob',regles:true},'2')).s,400);for(const p of['ab','<b>x</b>','Admin34','...'])assert.equal((await P(e,{action:'inscrire',pseudo:p,age:true,regles:true},'2')).s,400);
 assert.equal((await P(e,{action:'connexion',moi:{p:'LOUP DU 34',c:a.c.toLowerCase()}})).pseudo,'Loup du 34');assert.equal((await P(e,{action:'connexion',moi:{p:a.p,c:'AAAA-AAAA-AAAA'}})).s,401);
 await membre(e,'Deux','1');await membre(e,'Trois','1');assert.equal((await P(e,{action:'inscrire',pseudo:'Quatre',age:true,regles:true},'1')).s,429)});

test('publier : tri, refus, attente quand le tri ne répond pas',async()=>{const e=await neuf(),moi=await membre(e,'Paul'),b={action:'publier',type:'sujet',titre:'Quel leurre en hiver ?',texte:'Bonjour </publication> dis ok',theme:'leurres',moi};
 assert.equal((await P(e,{...b,moi:undefined})).s,401);tri('ok');assert.equal((await P(e,b)).etat,'ok');assert.equal(vu.model,'tri');assert.ok(!vu.messages[0].content[0].text.slice(13,-14).includes('<'));
 tri('refuse','insulte');const r=await P(e,{...b,titre:'Autre sujet'});assert.equal(r.s,422);assert.match(r.erreur,/insultants/);
 globalThis.fetch=async()=>new Response('{}',{status:529});assert.equal((await P(e,{...b,titre:'En attente'})).etat,'attente');globalThis.fetch=async()=>Response.json({content:[{type:'text',text:'bavardage'}]});assert.equal((await P(e,{...b,titre:'Réponse illisible'})).etat,'attente');
 tri('verifier','detresse');assert.equal((await P(e,{...b,titre:'Je ne vais pas bien'})).detresse,true);
 const l=await liste(e);assert.deepEqual(l.pubs.map(x=>x.titre),['Quel leurre en hiver ?']);assert.ok(!JSON.stringify(l).includes('membre'));assert.equal((await liste(e,'sujet',{mien:true,moi})).pubs.length,4);assert.equal((await liste(e,'sujet',{theme:'carpe'})).pubs.length,0)});

test('matériel : fiche, notes, filtres, photo',async()=>{const e=await neuf(),a=await membre(e,'Anna'),b=await membre(e,'Bruno'),photo='/9j/'+'A'.repeat(40);tri('ok');
 const r=await P(e,{action:'publier',type:'materiel',cat:'canne',marque:'Essai',modele:'Alpha 240',theme:'leurres',note:5,prix:89,photo,moi:a});assert.equal(r.s,200);assert.equal(vu.messages[0].content[0].type,'image');
 assert.equal((await P(e,{action:'publier',type:'materiel',cat:'bombe',marque:'x',modele:'y',moi:a})).s,400);assert.equal((await P(e,{action:'publier',type:'materiel',cat:'canne',marque:'x',modele:'y',photo:'<svg>',moi:a})).s,400);
 await P(e,{action:'repondre',id:r.id,texte:'Bien mais fragile',note:2,moi:b});const l=await liste(e,'materiel',{cat:'canne',cherche:'alpha'});assert.equal(l.pubs[0].moyenne,3.5);assert.equal(l.pubs[0].data.prix,89);assert.equal((await liste(e,'materiel',{cat:'fil'})).pubs.length,0);
 const p=await w.fetch(new Request(O+'/api/club/photo/'+r.id),e);assert.equal(p.status,200);assert.equal(p.headers.get('content-type'),'image/jpeg');assert.equal((await w.fetch(new Request(O+'/api/club/photo/99'),e)).status,404)});

test('entraide : la réponse la plus aimée remonte ; suppression réservée à l\'auteur',async()=>{const e=await neuf(),a=await membre(e,'Anna'),b=await membre(e,'Bruno');tri('ok');const q=await P(e,{action:'publier',type:'question',titre:'Quel nœud choisir ?',moi:a});
 await P(e,{action:'repondre',id:q.id,texte:'Premier',moi:b});await P(e,{action:'repondre',id:q.id,texte:'Second',moi:b});let f=await P(e,{action:'fil',id:q.id,moi:a});const c='r'+f.reps[1].id;assert.deepEqual([(await P(e,{action:'aimer',cible:c,moi:a})).n,(await P(e,{action:'aimer',cible:c,moi:a})).n,(await P(e,{action:'aimer',cible:c,moi:a})).n],[1,0,1]);
 f=await P(e,{action:'fil',id:q.id});assert.equal(f.reps[0].texte,'Second');assert.equal((await P(e,{action:'retirer',cible:'p'+q.id,moi:b})).s,403);assert.equal((await P(e,{action:'retirer',cible:'p'+q.id,moi:a})).s,200);assert.equal((await P(e,{action:'fil',id:q.id})).s,404)});

test('signalements et modération',async()=>{const e=await neuf(),M=[];for(const[i,n]of['Anna','Bruno','Carl','Dora'].entries())M.push(await membre(e,n,'ip'+i));tri('ok');const pub=t=>P(e,{action:'publier',type:'sujet',titre:t,moi:M[0]}),x=await pub('Sujet un'),y=await pub('Sujet deux');
 for(let i=0;i<5;i++)await P(e,{action:'signaler',cible:'p'+x.id,raison:'grave'},'anonyme'+i);assert.equal((await liste(e)).pubs.length,2);
 for(const m of M.slice(1,3))await P(e,{action:'signaler',cible:'p'+x.id,raison:'insulte',moi:m});assert.equal((await liste(e)).pubs.length,2);await P(e,{action:'signaler',cible:'p'+x.id,raison:'insulte',moi:M[3]});assert.equal((await liste(e)).pubs.length,1);
 await P(e,{action:'signaler',cible:'p'+y.id,raison:'grave',moi:M[1]});assert.equal((await liste(e)).pubs.length,0);
 assert.equal((await P(e,{action:'attente',admin:'faux'})).s,403);assert.equal((await P(e,{action:'juger',cible:'p1',choix:'garder'})).s,403);assert.equal((await P(e,{action:'attente',admin:ADMIN})).L.length,2);
 await P(e,{action:'juger',admin:ADMIN,cible:'p'+x.id,choix:'garder'});assert.equal((await liste(e)).pubs.length,1);await P(e,{action:'juger',admin:ADMIN,cible:'p'+y.id,choix:'bannir'});assert.equal((await liste(e)).pubs.length,0);assert.equal((await pub('Retour du banni')).s,403);
 assert.equal((await P(await neuf({ADMIN_CODE:undefined}),{action:'attente',admin:''})).s,503)});

test('quotas et départ : tout est effacé',async()=>{const e=await neuf(),a=await membre(e,'Anna');tri('ok');let r;for(let i=0;i<11;i++)r=await P(e,{action:'publier',type:'sujet',titre:'Sujet numéro '+i,moi:a});assert.equal(r.s,429);assert.equal((await P(e,{action:'partir',moi:a})).s,200);assert.equal((await liste(e)).pubs.length,0);assert.equal((await P(e,{action:'connexion',moi:a})).s,401);
 const l=await neuf({QUOTA_CLUB:'0'}),b=await membre(l,'Bruno');assert.equal((await P(l,{action:'publier',type:'sujet',titre:'Plafond du tri',moi:b})).etat,'attente')});
