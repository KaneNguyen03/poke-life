import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './lib.mjs';

const [, , file, x, y, w, h, out] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<!doctype html><img id=a src="data:image/png;base64,${readFileSync(file).toString('base64')}">`);
await page.waitForFunction(() => document.images[0].complete);
const url = await page.evaluate(([x, y, w, h]) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(document.getElementById('a'), x, y, w, h, 0, 0, w, h);
  return c.toDataURL('image/png');
}, [Number(x), Number(y), Number(w), Number(h)]);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
