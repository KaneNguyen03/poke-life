import { firstThree, lines } from './analyze.mjs';

const overlap = (a, b) =>
  a && b && a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

for (const file of process.argv.slice(2))
  for (const row of lines(file)) {
    const three = firstThree(row.rec);
    if (!three) {
      console.log(`${row.label} w${row.width} ${row.path} r${row.run}: no text frame`);
      continue;
    }
    const f = three[0];
    const later = row.rec.frames.at(-1);
    const diff = Object.keys(f).filter((k) => !['n', 't', 'text', 'viCount'].includes(k) && JSON.stringify(f[k]) !== JSON.stringify(later[k]));
    console.log(
      `${row.label} w${row.width} ${row.path} r${row.run}: first text frame n${f.n} t${f.t} lang=${f.lang} cart=${f.cartPos} ${JSON.stringify(f.cartBox)} badge=${JSON.stringify(f.badgeBox)} "${f.badgeText}" overlap=${overlap(f.cartBox, f.badgeBox) ? 'YES' : 'no'} h1Font=${(f.h1Font ?? '').slice(0, 30)} h1Box=${JSON.stringify(f.h1Box)} | next: ${three.slice(1).map((x) => `n${x.n} lang=${x.lang} cart=${x.cartPos}`).join(', ')} | settled differs in: ${diff.join(',') || 'nothing'} (settled cart=${later.cartPos} ${JSON.stringify(later.cartBox)} h1Box=${JSON.stringify(later.h1Box)})`,
    );
  }
