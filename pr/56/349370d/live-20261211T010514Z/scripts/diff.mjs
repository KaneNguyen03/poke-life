import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [reference, mine, out] = process.argv.slice(2);
const data = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const browser = await chromium.launch();
const page = await browser.newPage();
const result = await page.evaluate(
  async ([referenceUrl, mineUrl]) => {
    const load = (url) =>
      new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.src = url;
      });
    const [a, b] = await Promise.all([load(referenceUrl), load(mineUrl)]);
    const width = b.width;
    const height = b.height;
    const pixels = (image) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, width, height).data;
    };
    const [pa, pb] = [pixels(a), pixels(b)];
    const canvas = new OffscreenCanvas(width, height * 3);
    const context = canvas.getContext('2d');
    context.drawImage(a, 0, 0, width, height, 0, 0, width, height);
    context.drawImage(b, 0, height);
    const diff = context.createImageData(width, height);
    let changed = 0;
    const rows = new Set();
    for (let index = 0; index < pa.length; index += 4) {
      const delta = Math.max(...[0, 1, 2].map((c) => Math.abs(pa[index + c] - pb[index + c])));
      const hit = delta > 40;
      if (hit) {
        changed += 1;
        rows.add(Math.floor(index / 4 / width));
      }
      diff.data.set(hit ? [220, 0, 0, 255] : [pb[index] / 3 + 170, pb[index + 1] / 3 + 170, pb[index + 2] / 3 + 170, 255], index);
    }
    context.putImageData(diff, 0, height * 2);
    const blob = await canvas.convertToBlob();
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return { width, height, changed, share: changed / (width * height), png: btoa(binary), referenceHeight: a.height };
  },
  [data(reference), data(mine)],
);
writeFileSync(out, Buffer.from(result.png, 'base64'));
console.log(`${mine.split('/').pop()} vs ${reference.split('/').pop()}: ${result.width}x${result.height}, ${result.changed} pixels differ by more than 40 (${(result.share * 100).toFixed(2)}%)`);
await browser.close();
