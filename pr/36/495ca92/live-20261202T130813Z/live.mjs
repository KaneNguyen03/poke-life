import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [playwrightDir, webPort, apiPort, out, label = 'live'] = process.argv.slice(2);
const { chromium } = createRequire(join(playwrightDir, 'package.json'))('playwright-core');

const WEB = `http://localhost:${webPort}`;
const API = `http://localhost:${apiPort}/api/v1`;
const NBSP = ' ';
const JWT_START = Buffer.from('{"alg"').toString('base64').slice(0, 3);

const SEED = [
  ['classic-salmon', 'SIGNATURE_BOWL', 'Classic Salmon', 'Cá hồi truyền thống', 159000, 843],
  ['spicy-tuna', 'SIGNATURE_BOWL', 'Spicy Tuna', 'Cá ngừ cay', 169000, 723],
  ['tropical-shrimp', 'SIGNATURE_BOWL', 'Tropical Shrimp', 'Tôm nhiệt đới', 149000, 640],
  ['garden-tofu', 'SIGNATURE_BOWL', 'Garden Tofu', 'Đậu hũ vườn xanh', 119000, 508],
  ['teriyaki-chicken', 'SIGNATURE_BOWL', 'Teriyaki Chicken', 'Gà teriyaki', 139000, 825],
  ['salmon-tuna-duo', 'SIGNATURE_BOWL', 'Salmon & Tuna Duo', 'Song ngư cá hồi cá ngừ', 179000, 890],
  ['miso-soup', 'SIDE', 'Miso soup', 'Súp miso', 25000, 40],
  ['salted-edamame', 'SIDE', 'Salted edamame', 'Đậu nành Nhật muối', 30000, 120],
  ['gyoza', 'SIDE', 'Vegetable gyoza', 'Há cảo chay', 45000, 210],
  ['matcha-mochi', 'SIDE', 'Matcha mochi', 'Bánh mochi trà xanh', 35000, 160],
];

const group = (n, separator) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
const price = (n, locale) => `${group(n, locale === 'vi' ? '.' : ',')}${NBSP}₫`;
const kcal = (n) => `${group(n, ',')}${NBSP}kcal`;

const secrets = new Map();
const checks = [];
const file = (name) => join(out, `${label}-${name}`);
const log = (line) => {
  console.log(line);
  appendFileSync(file('steps.txt'), `${line}\n`);
};
const check = (name, expected, actual) => {
  const pass = JSON.stringify(expected) === JSON.stringify(actual);
  checks.push({ name, expected, actual, pass });
  log(`${pass ? 'PASS' : 'FAIL'} ${name}\n  expected: ${JSON.stringify(expected)}\n  actual:   ${JSON.stringify(actual)}`);
};
const step = (title) => log(`\n## ${new Date().toISOString()} ${title}`);
const shot = async (page, name) => {
  await page.screenshot({ path: file(`${name}.png`), fullPage: true });
  log(`screenshot ${label}-${name}.png (${page.url()})`);
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const tabs = new Map();
const responses = [];
const pending = new Set();
context.on('page', (page) => {
  page.on('pageerror', (error) => log(`pageerror in ${tabs.get(page) ?? '?'}: ${error.message}`));
});
context.on('response', (response) => {
  const url = new URL(response.url());
  if (!url.pathname.startsWith('/api/')) return;
  const request = response.request();
  const entry = {
    tab: tabs.get(response.frame()?.page()) ?? '?',
    method: request.method(),
    path: url.pathname + url.search,
    slot: request.headers()['x-poke-slot'] ?? null,
    status: response.status(),
  };
  responses.push(entry);
  appendFileSync(
    file('api-responses.txt'),
    `${responses.length}\t${entry.tab}\t${entry.method}\t${entry.path}\tx-poke-slot=${entry.slot ?? '-'}\t${entry.status}\n`,
  );
  if (response.ok() && request.method() === 'POST') {
    const read = response
      .json()
      .then((body) => {
        if (typeof body?.accessToken === 'string') secrets.set(body.accessToken, `access token from ${url.pathname}`);
      })
      .catch(() => undefined);
    pending.add(read);
    void read.finally(() => pending.delete(read));
  }
});
const drain = async () => {
  await Promise.all([...pending]);
};

const readMenu = (page) =>
  page.$$eval('main section:has(h2)', (sections) =>
    sections.map((section) => ({
      title: section.querySelector('h2')?.textContent ?? null,
      cards: [...section.querySelectorAll('[data-testid=product-card]')].map((card) => ({
        slug: card.dataset.slug,
        available: card.dataset.available,
        name: card.querySelector('[data-field=name]')?.textContent ?? null,
        kcal: card.querySelector('[data-field=kcal]')?.textContent ?? null,
        price: card.querySelector('[data-field=price]')?.textContent ?? null,
      })),
    })),
  );

const text = (locator) => locator.innerText({ timeout: 15_000 }).catch(() => null);

try {
  step('open / signed out');
  const tab1 = await context.newPage();
  tabs.set(tab1, 'tab1');
  await tab1.goto(`${WEB}/`);
  await tab1.locator('[data-testid=product-card]').nth(9).waitFor({ timeout: 15_000 });
  const apiProducts = await (await fetch(`${API}/products`)).json();
  writeFileSync(
    file('api-products.txt'),
    `$ curl ${API}/products  (same run)\n${apiProducts
      .map((p) => `${p.slug}\t${p.kind}\t${p.nameEn}\t${p.nameVi}\tpriceVnd=${p.priceVnd}\tkcal=${p.kcal}\tisAvailable=${p.isAvailable}`)
      .join('\n')}\n`,
  );
  const bySlug = new Map(apiProducts.map((p) => [p.slug, p]));
  const menuEn = await readMenu(tab1);
  writeFileSync(file('menu-en.json'), `${JSON.stringify(menuEn, null, 2)}\n`);
  check('section titles, bowls then sides', ['Signature bowls', 'Sides'], menuEn.map((s) => s.title));
  check('6 signature bowls', 6, menuEn[0]?.cards.length);
  check('4 sides', 4, menuEn[1]?.cards.length);
  const shown = new Map(menuEn.flatMap((s) => s.cards.map((c) => [c.slug, { ...c, section: s.title }])));
  for (const [slug, kind, nameEn, , priceVnd, seedKcal] of SEED) {
    const card = shown.get(slug);
    const fromApi = bySlug.get(slug);
    check(`${slug}: card (en) vs seed literal`, {
      section: kind === 'SIDE' ? 'Sides' : 'Signature bowls',
      name: nameEn,
      kcal: kcal(seedKcal),
      price: price(priceVnd, 'en'),
      available: 'true',
    }, card && { section: card.section, name: card.name, kcal: card.kcal, price: card.price, available: card.available });
    check(`${slug}: card kcal and price vs GET /api/v1/products in this run`, [kcal(fromApi?.kcal), price(fromApi?.priceVnd, 'en')], [card?.kcal, card?.price]);
  }
  await shot(tab1, '01-menu-en');

  step('switch to vi');
  await tab1.getByRole('button', { name: 'vi', exact: true }).click();
  await tab1.getByRole('heading', { name: 'Bát poke đặc trưng' }).waitFor({ timeout: 15_000 });
  const menuVi = await readMenu(tab1);
  writeFileSync(file('menu-vi.json'), `${JSON.stringify(menuVi, null, 2)}\n`);
  const shownVi = new Map(menuVi.flatMap((s) => s.cards.map((c) => [c.slug, c])));
  for (const [slug, , , nameVi, priceVnd] of SEED) {
    check(`${slug}: vi shows nameVi (seed literal and API)`, [nameVi, bySlug.get(slug)?.nameVi, price(priceVnd, 'vi')], [
      shownVi.get(slug)?.name,
      shownVi.get(slug)?.name,
      shownVi.get(slug)?.price,
    ]);
  }
  await shot(tab1, '02-menu-vi');
  await tab1.getByRole('button', { name: 'en', exact: true }).click();
  await tab1.getByRole('heading', { name: 'Signature bowls' }).waitFor({ timeout: 15_000 });
  check('back to en before the demo', 'en', await tab1.evaluate(() => document.documentElement.lang));

  step('Try the demo');
  await tab1.getByRole('button', { name: 'Try the demo' }).click();
  const currentUser = tab1.getByTestId('current-user');
  await currentUser.filter({ hasText: 'Demo guest' }).waitFor({ timeout: 15_000 }).catch(() => undefined);
  const guestText = await text(currentUser);
  const tag = /guest-([0-9a-f]+)@sandbox\.invalid/.exec(guestText ?? '')?.[1] ?? null;
  log(`current-user: ${JSON.stringify(guestText)}`);
  check('tab1 current-user shows Demo guest and guest-<tag>@sandbox.invalid', true, /Demo guest/.test(guestText ?? '') && tag !== null);
  await shot(tab1, '03-demo-guest');

  step('Open admin view');
  const opened = context.waitForEvent('page', { timeout: 15_000 });
  await tab1.getByRole('button', { name: 'Open admin view' }).click();
  const tab2 = await opened;
  tabs.set(tab2, 'tab2');
  await tab2.waitForLoadState('load');
  await tab2.getByTestId('admin-layout').waitFor({ timeout: 15_000 }).catch(() => undefined);
  await drain();
  const adminText = await text(tab2.getByTestId('admin-user'));
  log(`tab2 url: ${tab2.url()}\nadmin-user: ${JSON.stringify(adminText)}`);
  check('tab2 is at /admin', '/admin', new URL(tab2.url()).pathname);
  check('tab2 admin layout shows Demo admin and admin-<tag>@sandbox.invalid (same tag)', true,
    tag !== null && /Demo admin/.test(adminText ?? '') && (adminText ?? '').includes(`admin-${tag}@sandbox.invalid`));
  check('tab1 shows no popup-blocked notice', 0, await tab1.getByText('Your browser blocked the new tab.').count());
  const adminSession = responses.findIndex((r) => r.path === '/api/v1/demo/sandboxes/current/admin-session');
  const adminRefresh = responses.findIndex((r, i) => i > adminSession && r.tab === 'tab2' && r.path === '/api/v1/auth/refresh' && r.slot === 'admin');
  check('POST admin-session answers 204', [204, 'POST'], [responses[adminSession]?.status, responses[adminSession]?.method]);
  check('then tab2 POST /api/v1/auth/refresh with x-poke-slot: admin answers 200', [200, 'POST'], [responses[adminRefresh]?.status, responses[adminRefresh]?.method]);
  await shot(tab2, '04-admin-tab');

  step('reload both tabs');
  await tab1.reload();
  await tab2.reload();
  await tab1.getByTestId('current-user').filter({ hasText: 'Demo guest' }).waitFor({ timeout: 15_000 }).catch(() => undefined);
  await tab2.getByTestId('admin-layout').waitFor({ timeout: 15_000 }).catch(() => undefined);
  await drain();
  const guestAfter = await text(tab1.getByTestId('current-user'));
  const adminAfter = await text(tab2.getByTestId('admin-user'));
  log(`after reload tab1 current-user: ${JSON.stringify(guestAfter)}\nafter reload tab2 url: ${tab2.url()} admin-user: ${JSON.stringify(adminAfter)}`);
  check('after reload, tab1 is still the guest', true, tag !== null && /Demo guest/.test(guestAfter ?? '') && (guestAfter ?? '').includes(`guest-${tag}@sandbox.invalid`));
  check('after reload, tab2 is still at /admin', '/admin', new URL(tab2.url()).pathname);
  check('after reload, tab2 still shows the admin layout with the admin', true, tag !== null && /Demo admin/.test(adminAfter ?? '') && (adminAfter ?? '').includes(`admin-${tag}@sandbox.invalid`));
  await shot(tab1, '05-tab1-after-reload');
  await shot(tab2, '06-tab2-after-reload');

  step('cookies and storage');
  const cookies = await context.cookies();
  for (const cookie of cookies) if (cookie.name.startsWith('poke_rt_')) secrets.set(cookie.value, `cookie ${cookie.name}`);
  log(`cookie jar (values redacted):\n${cookies
    .map((c) => `  ${c.name} path=${c.path} httpOnly=${c.httpOnly} secure=${c.secure} sameSite=${c.sameSite} value=[redacted, ${c.value.length} chars]`)
    .join('\n')}`);
  check('context.cookies() lists poke_rt_customer and poke_rt_admin', ['poke_rt_admin', 'poke_rt_customer'],
    cookies.map((c) => c.name).filter((n) => n.startsWith('poke_rt_')).sort());
  for (const [name, page] of [['tab1', tab1], ['tab2', tab2]]) {
    const storage = await page.evaluate(async () => ({
      local: Object.entries(localStorage),
      session: Object.entries(sessionStorage),
      idb: (await indexedDB.databases()).map((d) => d.name),
      cookie: document.cookie,
    }));
    const blob = JSON.stringify(storage);
    const hits = [...secrets.keys()].filter((s) => blob.includes(s)).length + (blob.includes(JWT_START) ? 1 : 0);
    log(`${name} storage: localStorage keys ${JSON.stringify(storage.local.map(([k]) => k))}, sessionStorage keys ${JSON.stringify(storage.session.map(([k]) => k))}, IndexedDB ${JSON.stringify(storage.idb)}, document.cookie length ${storage.cookie.length}`);
    check(`${name}: no access token in localStorage, sessionStorage, IndexedDB or document.cookie`, 0, hits);
  }
  log(`secrets known to this run: ${secrets.size} (access tokens from 2xx POST responses and poke_rt_ cookie values)`);
} catch (error) {
  log(`ERROR ${error instanceof Error ? error.stack : String(error)}`);
  checks.push({ name: 'script finished', pass: false });
} finally {
  await browser.close();
}

const summary = checks.map((c) => `${c.pass ? 'PASS' : 'FAIL'}\t${c.name}`).join('\n');
writeFileSync(file('summary.txt'), `${summary}\n${checks.filter((c) => !c.pass).length} failed of ${checks.length}\n`);

let leaks = 0;
for (const name of readdirSync(out)) {
  const content = readFileSync(join(out, name));
  for (const [secret, kind] of secrets)
    if (content.includes(secret)) {
      leaks += 1;
      log(`${kind} (${secret.length} chars) found in ${name}`);
    }
  if (content.includes(JWT_START)) {
    leaks += 1;
    log(`the JWT start found in ${name}`);
  }
}
log(`redaction grep over ${readdirSync(out).length} files for ${secrets.size} token and cookie values and the JWT start: ${leaks} matches`);
appendFileSync(file('summary.txt'), `redaction grep: ${leaks} matches\n`);
const failed = checks.filter((c) => !c.pass).length;
log(`\n${failed} failed of ${checks.length}`);
process.exit(failed === 0 && leaks === 0 ? 0 : 1);
