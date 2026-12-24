import { classify, lines } from './analyze.mjs';

for (const row of lines(process.argv[2])) {
  const rec = row.rec;
  console.log(`\n### ${row.title.slice(0, 60)}… | page ${row.url}`);
  if (!rec) {
    console.log('  no recording');
    continue;
  }
  const use = rec.events.find((e) => e.type === 'key:Enter' && /^(Use this bowl|Dùng bát này)/.test(e.text));
  const t0 = use ? use.t : 0;
  console.log(`  "Use this bowl" Enter at t=${use ? use.t : 'none'} ms; events after it:`);
  for (const e of rec.events.filter((e) => e.t >= t0 && e.t <= t0 + 4000))
    console.log(`    +${e.t - t0} ms ${e.type} "${e.text.slice(0, 40)}"`);
  const frames = rec.frames.filter((f) => f.t >= t0 - 100);
  let viFrames = 0;
  let viNotPressed = 0;
  let lastKey = '';
  for (const f of frames) {
    const c = classify(f.text);
    if (c.viUi > 0) {
      viFrames += 1;
      if (f.pressed !== 'vi') viNotPressed += 1;
    }
    const key = `${f.lang}|${f.pressed}|${c.viUi > 0}|${c.enUi > 0}|${f.h1}`;
    if (key !== lastKey && f.t <= t0 + 4000)
      console.log(`    frame n${f.n} +${f.t - t0} ms lang=${f.lang} pressed=${f.pressed} viUi=${c.viUi} enUi=${c.enUi} h1="${f.h1}" ${c.viSample.join(' / ')}`);
    lastKey = key;
  }
  const all = rec.frames.filter((f) => classify(f.text).viUi > 0);
  console.log(`  frames from the press on: ${frames.length} recorded changes; with Vietnamese UI text: ${viFrames}; of those without VI pressed: ${viNotPressed}`);
  console.log(`  whole document: ${rec.frames.length} recorded changes, ${all.length} with Vietnamese UI text, ${all.filter((f) => f.pressed !== 'vi').length} of them without VI pressed`);
}
