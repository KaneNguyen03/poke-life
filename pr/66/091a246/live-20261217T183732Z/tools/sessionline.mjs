import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, openContext, startDemo, WEB, OUT } from './lib.mjs';

const ROOT = '<worktree>';
const FILE = `${ROOT}/apps/web/src/features/auth/SessionCheck.tsx`;
const mine = readFileSync(FILE, 'utf8');
const main = execFileSync('git', ['-C', ROOT, 'show', 'origin/main:apps/web/src/features/auth/SessionCheck.tsx'], { encoding: 'utf8' });

const browser = await chromium.launch();
const out = (await openContext(browser, '198.51.100.43')).newPage();
const signedOut = await out;
const inCtx = await openContext(browser, '198.51.100.44');
const signedIn = await inCtx.newPage();
await startDemo(signedIn);

async function measure(label) {
  const rows = [];
  for (const [state, page] of [['signed-out', signedOut], ['signed-in', signedIn]]) {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${WEB}/`);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      const panel = page.getByTestId('demo-panel').locator('xpath=..');
      const line = panel.locator('xpath=./*[last()]');
      const style = await line.evaluate((el) => {
        const s = getComputedStyle(el);
        const inner = el.querySelector('button') ? getComputedStyle(el.querySelector('button')) : s;
        return { tag: el.tagName, text: el.textContent.trim().slice(0, 40), fontSize: s.fontSize, lineHeight: s.lineHeight, buttonFontSize: inner.fontSize };
      });
      const shot = await panel.screenshot({ path: `${OUT}/demo-panel-${label}-${state}-${width}.png` });
      rows.push({ label, state, width, ...style, panelSha256: createHash('sha256').update(shot).digest('hex').slice(0, 16) });
    }
  }
  return rows;
}

const after = await measure('after');
writeFileSync(FILE, main);
await new Promise((r) => setTimeout(r, 3000));
let before;
try {
  before = await measure('before');
} finally {
  writeFileSync(FILE, mine);
}
console.log(JSON.stringify({ before, after, same: before.map((b, i) => b.panelSha256 === after[i].panelSha256) }, null, 1));
await browser.close();
