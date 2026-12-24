const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(path.join(process.env.REPO, 'node_modules/playwright'));

const repo = process.env.REPO;
const scratch = process.env.SCRATCH;
const jobs = [
  { out: 'docs/design/logo/lockup.png', w: 486, h: 120, bg: 'transparent', src: 'docs/design/logo/lockup.svg', iw: 486, ih: 120 },
  { out: 'docs/design/logo/lockup-dark.png', w: 486, h: 120, bg: 'transparent', src: 'docs/design/logo/lockup-dark.svg', iw: 486, ih: 120 },
  { out: 'apps/web/public/apple-touch-icon.png', w: 180, h: 180, bg: '#fbf5ec', src: 'docs/design/logo/favicon.svg', iw: 132, ih: 132 },
];

(async () => {
  const browser = await chromium.launch();
  try {
    for (const job of jobs) {
      const html = path.join(scratch, 'render.html');
      fs.writeFileSync(
        html,
        `<!doctype html><html><head><style>html,body{margin:0;width:${job.w}px;height:${job.h}px;background:${job.bg};display:flex;align-items:center;justify-content:center;overflow:hidden}img{display:block}</style></head><body><img src="${path.join(repo, job.src)}" width="${job.iw}" height="${job.ih}"></body></html>`,
      );
      const page = await browser.newPage({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 });
      await page.goto('file://' + html);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.querySelector('img').decode());
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(repo, job.out), omitBackground: job.bg === 'transparent' });
      await page.close();
      console.log(job.out);
    }
  } finally {
    await browser.close();
  }
})();
