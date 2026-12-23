// How long the page's ordinary GET /ingredients takes under Chrome's network presets, and what the
// suggestions POST takes, on the head build. Chrome DevTools presets (CDP Network.emulateNetworkConditions).
import { writeFileSync } from 'node:fs';
import { chromium, newShop } from './lib.mjs';
const PRESETS = {
  none: null,
  'Fast 4G': { latency: 165, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 },
  'Slow 4G / Fast 3G': { latency: 562.5, downloadThroughput: (1.44 * 1024 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 },
  '3G (Slow 3G)': { latency: 2000, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 },
};
const browser = await chromium.launch();
const out = {};
try {
  for (const [name, preset] of Object.entries(PRESETS)) {
    const runs = [];
    for (let i = 0; i < 3; i += 1) {
      const { context, page } = await newShop(browser);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      if (preset) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...preset });
      const times = {};
      page.on('requestfinished', async (r) => {
        const p = new URL(r.url()).pathname;
        if (p !== '/api/v1/ingredients' && p !== '/api/v1/ai/bowl-suggestions') return;
        const t = r.timing();
        (times[p.split('/').pop()] ??= []).push(Math.round(t.responseEnd));
      });
      await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
      await page.locator('[data-category] li[data-slug]').first().waitFor({ timeout: 60_000 });
      const panel = page.getByTestId('ai-suggest');
      await panel.locator('[data-action="toggle-suggest"]').click();
      await panel.getByRole('button', { name: 'Show suggestions' }).click();
      await page.waitForFunction(() => /Suggestions|No bowl/.test(document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? ''), null, { timeout: 60_000 });
      await page.waitForTimeout(500);
      runs.push(times);
      await context.close();
    }
    out[name] = runs;
    console.log(name, JSON.stringify(runs));
  }
} finally {
  await browser.close();
}
writeFileSync('<scratch>/live/50-network-presets.json', JSON.stringify(out, null, 1));
