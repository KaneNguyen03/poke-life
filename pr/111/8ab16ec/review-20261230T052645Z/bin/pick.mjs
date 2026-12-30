import {readFileSync} from 'node:fs'; import {createHash} from 'node:crypto';
const [m,h]=process.argv.slice(2).map(f=>new Map(readFileSync(f,'utf8').trim().split('\n').map(l=>{const [k,...v]=l.split('\t');return [k,v.join('\t')]})));
const kinds={rule1:[],rule2:[],rule3:[],same:[]};
for(const [k,v] of m){ if(k.startsWith('replace part:')) continue; const [,r,,rv]=k.split(' '); if(h.get(k)===v) kinds.same.push(k); else if(!['unset','good'].includes(rv)) kinds.rule2.push(k); else if(r==='forever') kinds.rule1.push(k); else kinds.rule3.push(k); }
const s=x=>createHash('sha256').update(x).digest('hex');
for(const [n,l] of Object.entries(kinds)){ console.error(n,l.length); for(const k of l.sort((a,b)=>s(a)<s(b)?-1:1).slice(0,5)) console.log(k); }
