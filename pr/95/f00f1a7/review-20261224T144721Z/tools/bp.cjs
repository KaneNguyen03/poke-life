const path=require('path'); const [clone, base]=process.argv.slice(2);
const { chromium } = require(path.join(clone,'node_modules/playwright'));
(async()=>{ const b=await chromium.launch(); const out={};
for (const w of [1023,1024,1199,1200]) for (const cs of ['light','dark']) { const c=await b.newContext({viewport:{width:w,height:800},colorScheme:cs}); const p=await c.newPage(); await p.goto(base+'/'); const l=p.getByRole('banner').getByRole('link',{name:'Poke Life',exact:true}); await l.waitFor(); out[`${w} ${cs}`]=await l.evaluate(a=>{const r=a.previousElementSibling.getBoundingClientRect(); return [r.width,r.height, getComputedStyle(a.previousElementSibling.querySelector('path')).fill];}); await c.close(); }
console.log(JSON.stringify(out)); await b.close(); })();
