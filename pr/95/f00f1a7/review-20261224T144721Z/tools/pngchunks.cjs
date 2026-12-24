const fs = require('fs');
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f);
  let o = 8; const out = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o); const type = b.toString('latin1', o + 4, o + 8);
    let info = '';
    if (type === 'IHDR') info = `${b.readUInt32BE(o + 8)}x${b.readUInt32BE(o + 12)} depth=${b[o + 16]} colour=${b[o + 17]}`;
    if (['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME', 'pHYs', 'iCCP', 'sRGB', 'gAMA', 'cHRM'].includes(type)) info = JSON.stringify(b.toString('latin1', o + 8, o + 8 + Math.min(len, 120)));
    out.push(type + (info ? '(' + info + ')' : ''));
    o += 12 + len;
  }
  console.log(f.split('/').slice(-2).join('/'), b.length, 'B:', out.filter((t, i, a) => !(t === 'IDAT' && a[i - 1] === 'IDAT')).join(' '));
}
