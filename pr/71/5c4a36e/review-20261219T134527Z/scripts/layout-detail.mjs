import { adminSignIn, browser, CAPTURES, log, newPage, openCatalog, save } from './lib.mjs';

const { page } = await newPage(320, 844);
await adminSignIn(page);
await openCatalog(page);
const detail = (selector) =>
  page.evaluate((selector) => {
    const out = [];
    for (const box of document.querySelectorAll(selector)) {
      const outer = box.getBoundingClientRect();
      for (const element of box.querySelectorAll('*')) {
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || (rect.right <= outer.right + 0.5 && rect.left >= outer.left - 0.5)) continue;
        let clipped = false;
        for (let a = element.parentElement; a && a !== box; a = a.parentElement) {
          const style = getComputedStyle(a);
          const r = a.getBoundingClientRect();
          if (style.overflow !== 'visible' && r.right <= outer.right + 0.5 && r.left >= outer.left - 0.5) clipped = true;
        }
        out.push({
          box: box.dataset.ingredient ?? box.dataset.product ?? box.tagName,
          element: `${element.tagName.toLowerCase()}.${[...element.classList].filter((c) => /nowrap|pill|rounded-full|tabular/.test(c)).join('.')}`,
          text: element.textContent.trim().slice(0, 30),
          by: Math.round(Math.max(rect.right - outer.right, outer.left - rect.left)),
          clippedByAnAncestorInside: clipped,
          whiteSpace: getComputedStyle(element).whiteSpace,
        });
      }
    }
    return out;
  }, selector);

log('## 100 %, 320 px: the <img> hits');
log((await detail('li[data-product]')).filter((x) => x.element.startsWith('img')).slice(0, 4));
await page.evaluate(() => {
  document.documentElement.style.fontSize = '200%';
});
await page.waitForTimeout(100);
log('## 200 %, 320 px: the page');
log(await detail('tr[data-ingredient], li[data-product]'));
const pill = page.locator('li[data-product="teriyaki-chicken"]');
await pill.scrollIntoViewIfNeeded();
await pill.screenshot({ path: `${CAPTURES}/l-320-200pct-teriyaki-row.png` });
await page.locator('li[data-product="teriyaki-chicken"] button').nth(1).click();
await page.locator('dialog[open]').waitFor();
log('## 200 %, 320 px: the recipe editor of teriyaki-chicken (9,065 kcal)');
log(await detail('dialog[open]'));
log('dialog scrollWidth/clientWidth:', await page.locator('dialog[open]').evaluate((d) => [d.scrollWidth, d.clientWidth]));
await page.screenshot({ path: `${CAPTURES}/l-320-200pct-recipe-editor.png` });
await page.keyboard.press('Escape');
await page.locator('li[data-product="classic-salmon"] button').nth(1).click();
await page.locator('dialog[open]').waitFor();
log('## 200 %, 320 px: the recipe editor of classic-salmon (seeded recipe)');
log(await detail('dialog[open]'));
log('output:', await page.locator('dialog[open] output').innerText());
save('<scratch>/out/layout-02-what-paints-past.txt');
await browser.close();
