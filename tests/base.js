// Imite la base SQLite d'un Durable Object avec celle de Node.
import {DatabaseSync} from 'node:sqlite';
export const base=()=>{const b=new DatabaseSync(':memory:');return{sql:{exec:(q,...p)=>{if(!p.length&&q.includes(';')){b.exec(q);return[]}const s=b.prepare(q);return s.all(...p.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x)).map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,v instanceof Uint8Array?v.buffer.slice(v.byteOffset,v.byteOffset+v.length):v])))}}}};
export const avecClub=async env=>{const {Club}=await import('../worker/index.js'),c=new Club({storage:base()});env.CLUB={idFromName:n=>n,get:()=>({fetch:(u,i)=>c.fetch(new Request(u,i))})};return env};
