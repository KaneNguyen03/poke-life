const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { chromium } = require(path.join(process.env.REPO, 'node_modules/playwright'));

const fbdir = process.env.FBDIR;
const mode = process.env.MODE;
const out = '<captures-root>/captures';

function xwdToPng(buffer, crop) {
  const u32 = (at) => buffer.readUInt32BE(at);
  const headerSize = u32(0);
  const width = u32(16);
  const height = u32(20);
  const byteOrder = u32(28);
  const bitsPerPixel = u32(44);
  const bytesPerLine = u32(48);
  const ncolors = u32(76);
  if (bitsPerPixel !== 32) throw new Error(`bits per pixel ${bitsPerPixel}`);
  const start = headerSize + ncolors * 12;
  if (start + bytesPerLine * height !== buffer.length) throw new Error(`pixels start at ${start}, file ${buffer.length}`);
  const { x = 0, y = 0, w = width, h = height } = crop ?? {};
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let row = 0; row < h; row += 1) {
    raw[row * (w * 3 + 1)] = 0;
    for (let column = 0; column < w; column += 1) {
      const at = start + (y + row) * bytesPerLine + (x + column) * 4;
      const value = byteOrder === 0 ? buffer.readUInt32LE(at) : buffer.readUInt32BE(at);
      const to = row * (w * 3 + 1) + 1 + column * 3;
      raw[to] = (value >> 16) & 255;
      raw[to + 1] = (value >> 8) & 255;
      raw[to + 2] = value & 255;
    }
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type), data])) >>> 0);
    return Buffer.concat([length, Buffer.from(type), data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return {
    size: [width, height],
    png: Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', zlib.deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  };
}

(async () => {
  const args = ['--window-position=0,0', '--window-size=1100,700'];
  if (mode === 'dark') args.push('--force-dark-mode', '--enable-features=WebUIDarkMode');
  const browser = await chromium.launch({ headless: false, args });
  try {
    const context = await browser.newContext({ viewport: null, colorScheme: mode });
    const page = await context.newPage();
    await page.goto(`http://localhost:${process.env.WEB_PORT}/`);
    await page.getByRole('banner').getByRole('link', { name: 'Poke Life', exact: true }).waitFor();
    await page.waitForTimeout(3000);
    const screen = fs.readFileSync(path.join(fbdir, 'Xvfb_screen0'));
    const whole = xwdToPng(screen);
    fs.writeFileSync(path.join(out, `favicon-tab-${mode}-window.png`), whole.png);
    const strip = xwdToPng(screen, { x: 0, y: 0, w: 520, h: 90 });
    fs.writeFileSync(path.join(out, `favicon-tab-${mode}-strip.png`), strip.png);
    console.log(mode, 'screen', whole.size.join('x'));
  } finally {
    await browser.close();
  }
})();
