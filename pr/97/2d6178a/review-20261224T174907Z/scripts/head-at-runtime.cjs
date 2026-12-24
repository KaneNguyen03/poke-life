const path = require('node:path');

const [repo, base, ...paths] = process.argv.slice(2);
const { chromium } = require(path.join(repo, 'node_modules/playwright'));

(async () => {
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const p of paths) {
      const page = await browser.newPage();
      await page.addInitScript(() => {
        window.__headMutations = [];
        new MutationObserver((records) => {
          for (const r of records) {
            const nodes = [...r.addedNodes, ...r.removedNodes].map((n) => n.outerHTML ?? n.nodeName);
            window.__headMutations.push(`${r.type} ${r.attributeName ?? ''} ${r.target.nodeName} ${nodes.join(' ')}`.slice(0, 200));
          }
        }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true, attributeFilter: undefined });
      });
      await page.goto(base + p, { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: 'Poke Life' }).first().waitFor({ state: 'visible' });
      await page.waitForTimeout(2000);
      const head = await page.evaluate(() => {
        const count = (s) => document.head.querySelectorAll(s).length;
        const og = {};
        for (const m of document.querySelectorAll('meta[property^="og:"]')) og[m.getAttribute('property')] = (og[m.getAttribute('property')] ?? 0) + 1;
        return {
          url: location.pathname,
          title: document.title,
          titleElements: document.querySelectorAll('title').length,
          descriptionMetas: document.querySelectorAll('meta[name="description"]').length,
          twitterCard: document.querySelectorAll('meta[name="twitter:card"]').length,
          ogCounts: og,
          metasOutsideHead: document.body.querySelectorAll('meta, title').length,
          headMutationsTouchingHead: window.__headMutations.filter((m) => / (HEAD|TITLE|META) /.test(m) || /<(meta|title|link)/i.test(m)),
          h1: document.querySelector('h1')?.textContent ?? null,
        };
      });
      results.push(head);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(results, null, 1));
})();
