const fs=require('fs'), path=require('path'); const [clone, art]=process.argv.slice(2);
const { chromium } = require(path.join(clone,'node_modules/playwright'));
const url=(f,t)=>`data:${t};base64,${fs.readFileSync(f).toString('base64')}`;
(async()=>{ const b=await chromium.launch(); const out={};
for (const [mode, dpr, w, h] of [['img 486x120 at DPR 1',1,486,120],['img 162x40 at DPR 3',3,162,40]]) {
  const p=await b.newPage({deviceScaleFactor:dpr, viewport:{width:600,height:200}});
  for (const n of ['lockup','lockup-dark']) {
    await p.setContent(`<body style="margin:0;background:transparent"><img width="${w}" height="${h}" style="display:block" src="${url(path.join(clone,'docs/design/logo',n+'.svg'),'image/svg+xml')}"></body>`);
    await p.waitForFunction(()=>document.images[0].complete); await p.waitForTimeout(200);
    const shot=await p.locator('img').screenshot({omitBackground:true});
    if (dpr===1) fs.writeFileSync(path.join(art,`render-${n}-svg-486x120.png`), shot);
    out[`${n}.png vs ${n}.svg as ${mode}`]=await p.evaluate(async({a,b})=>{const load=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=u;}); const d=img=>{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);return [img.width,img.height,x.getImageData(0,0,img.width,img.height).data];};
      const [aw,ah,A]=d(await load(a)), [bw,bh,B]=d(await load(b)); if(aw!==bw||ah!==bh) return {size:[[aw,ah],[bw,bh]]};
      let n=0,max=0; for(let i=0;i<A.length;i+=4){const dd=Math.max(...[0,1,2,3].map(k=>Math.abs(A[i+k]-B[i+k]))); if(dd)n++; if(dd>max)max=dd;} return {size:[aw,ah],differ:n,maxDelta:max};},
      {a:url(path.join(clone,'docs/design/logo',n+'.png'),'image/png'), b:`data:image/png;base64,${shot.toString('base64')}`});
  }
  await p.close();
}
console.log(JSON.stringify(out,null,1)); await b.close(); })().catch(e=>{console.error(e);process.exit(1);});
