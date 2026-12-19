import { browser, CAPTURES, log, newPage, save, WEB } from './lib.mjs';

const { page } = await newPage(1440, 900);
await page.goto(`${WEB}/build`);
await page.locator('li[data-slug]').first().waitFor({ timeout: 20000 });
log('ingredient cards on /build:', await page.locator('li[data-slug]').count());
const card = page.locator('li[data-slug="edamame"]');
log('edamame cards:', await card.count());
if (await card.count()) {
  log('data-available:', await card.getAttribute('data-available'), '| text:', (await card.innerText()).replace(/\s+/g, ' '));
  log('Add disabled:', await card.getByRole('button', { name: 'Add Edamame' }).isDisabled());
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${CAPTURES}/live-build-edamame-unavailable.png` });
}
save('<scratch>/out/live-03b-build-after-load.txt');
await browser.close();
