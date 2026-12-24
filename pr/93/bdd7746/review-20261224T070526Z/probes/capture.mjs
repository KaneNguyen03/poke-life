import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
const require = createRequire('<scratch>/clone/package.json');
const { chromium } = require('playwright');
const S = '<scratch>/out';
const icon = readFileSync('<the samples Kane was shown>/sample-2/favicon-32.png');
const server = createServer((req, res) => {
  if (req.url === '/favicon-32.png') { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(icon); }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><title>Blank probe</title><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png"><body style="background:#fbf5ec">probe</body>');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ viewport: { width: 1000, height: 500 } });
await page.goto(`http://127.0.0.1:${port}/`);
await page.waitForTimeout(3000);
copyFileSync(`${S}/fb/Xvfb_screen0`, `${S}/fb/screen.xwd`);
await browser.close(); server.close();
const b = readFileSync(`${S}/fb/screen.xwd`);
const f = (i) => b.readUInt32BE(i * 4);
const [hsize, ver, fmt, depth, w, h] = [f(0), f(1), f(2), f(3), f(4), f(5)];
const byteOrder = f(7), bpp = f(11), bpl = f(12), rm = f(14), gm = f(15), bm = f(16), ncolors = f(19);
console.log(JSON.stringify({ hsize, ver, fmt, depth, w, h, byteOrder, bpp, bpl, rm: rm.toString(16), gm: gm.toString(16), bm: bm.toString(16), ncolors }));
const off = hsize + ncolors * 12, sh = (m) => Math.log2(m & -m);
const raw = Buffer.alloc((w * 3 + 1) * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const p = byteOrder === 0 ? b.readUInt32LE(off + y * bpl + x * 4) : b.readUInt32BE(off + y * bpl + x * 4);
  const o = y * (w * 3 + 1) + 1 + x * 3;
  raw[o] = (p & rm) >>> sh(rm); raw[o + 1] = (p & gm) >>> sh(gm); raw[o + 2] = (p & bm) >>> sh(bm);
}
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
writeFileSync(`${S}/xvfb-capture.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log('wrote xvfb-capture.png');
