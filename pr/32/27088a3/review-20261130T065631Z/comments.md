## Comment 7270409463 at 2026-11-30T06:12:18Z

https://github.com/KaneNguyen03/poke-life/pull/32#issuecomment-7270409463

## PR 9a verification logs

Head `27088a3`. Screenshots are kept on the codebox under `/tmp/pr9a/live/out/` (1: after sign-in, en; 2: customer in vi; 3: after reload; 4: after the 16-minute wait).

<details><summary>Live scenario: <code>npm run db:reset</code>, then two-tabs.mjs (full 16-minute wait), PASS</summary>

```
2026-11-30T05:55:46.989Z net customer POST /api/v1/auth/refresh slot=customer 401
2026-11-30T05:55:48.158Z net customer POST /api/v1/auth/login slot=customer 200
2026-11-30T05:55:48.652Z customer tab shows its own user: Signed in as Dev Customer customer@dev.poke
2026-11-30T05:55:48.652Z customer signed in, url http://localhost:22833/
2026-11-30T05:55:49.266Z net admin POST /api/v1/auth/refresh slot=admin 401
2026-11-30T05:55:49.742Z net admin POST /api/v1/auth/login slot=admin 200
2026-11-30T05:55:50.190Z admin tab shows its own user: Signed in as Dev Admin admin@dev.poke
2026-11-30T05:55:50.190Z admin signed in, url http://localhost:22833/admin
2026-11-30T05:55:50.195Z after sign-in: context.cookies() lists poke_rt_customer, poke_rt_admin
2026-11-30T05:55:50.212Z after sign-in: customer tab storage holds no access token (2 tokens checked): ["document.cookie="]
2026-11-30T05:55:50.218Z after sign-in: admin tab storage holds no access token (2 tokens checked): ["document.cookie="]
2026-11-30T05:55:50.321Z screenshot /tmp/pr9a/live/out/1-customer-signed-in-en.png
2026-11-30T05:55:50.420Z screenshot /tmp/pr9a/live/out/1-admin-signed-in-en.png
2026-11-30T05:55:50.571Z screenshot /tmp/pr9a/live/out/2-customer-signed-in-vi.png
2026-11-30T05:55:51.293Z net customer POST /api/v1/auth/refresh slot=customer 200
2026-11-30T05:55:51.323Z customer tab shows its own user: Đã đăng nhập: Dev Customer customer@dev.poke
2026-11-30T05:55:51.365Z net admin POST /api/v1/auth/refresh slot=admin 200
2026-11-30T05:55:51.385Z admin tab shows its own user: Đã đăng nhập: Dev Admin admin@dev.poke
2026-11-30T05:55:51.387Z after reload: context.cookies() lists poke_rt_customer, poke_rt_admin
2026-11-30T05:55:51.395Z after reload: customer tab storage holds no access token (4 tokens checked): ["poke-locale=vi","document.cookie="]
2026-11-30T05:55:51.401Z after reload: admin tab storage holds no access token (4 tokens checked): ["poke-locale=vi","document.cookie="]
2026-11-30T05:55:51.464Z screenshot /tmp/pr9a/live/out/3-customer-after-reload-vi.png
2026-11-30T05:55:51.532Z screenshot /tmp/pr9a/live/out/3-admin-after-reload-vi.png
2026-11-30T05:55:51.532Z waiting 960 s with both tabs open
2026-11-30T05:56:51.534Z waited 60 s
2026-11-30T05:57:51.534Z waited 120 s
2026-11-30T05:58:51.590Z waited 180 s
2026-11-30T05:59:51.592Z waited 240 s
2026-11-30T06:00:51.593Z waited 300 s
2026-11-30T06:01:51.595Z waited 360 s
2026-11-30T06:02:51.596Z waited 420 s
2026-11-30T06:03:51.651Z waited 480 s
2026-11-30T06:04:51.652Z waited 540 s
2026-11-30T06:05:51.655Z waited 600 s
2026-11-30T06:06:51.656Z waited 660 s
2026-11-30T06:07:51.657Z waited 720 s
2026-11-30T06:08:51.663Z waited 780 s
2026-11-30T06:09:51.664Z waited 840 s
2026-11-30T06:10:51.671Z waited 900 s
2026-11-30T06:11:51.673Z waited 960 s
2026-11-30T06:11:51.836Z net customer POST /api/v1/auth/refresh slot=customer 200
2026-11-30T06:11:52.092Z net customer GET /api/v1/me slot=null 200
2026-11-30T06:11:52.146Z customer check result: Phiên hợp lệ: customer@dev.poke, kiểm tra lúc 06:11:51
2026-11-30T06:11:52.269Z net admin POST /api/v1/auth/refresh slot=admin 200
2026-11-30T06:11:52.326Z net admin GET /api/v1/me slot=null 200
2026-11-30T06:11:52.460Z admin check result: Phiên hợp lệ: admin@dev.poke, kiểm tra lúc 06:11:52
2026-11-30T06:11:52.460Z customer: after the click [{"method":"POST","path":"/api/v1/auth/refresh","slot":"customer","status":200},{"method":"GET","path":"/api/v1/me","slot":null,"status":200}]
2026-11-30T06:11:52.511Z customer tab shows its own user: Đã đăng nhập: Dev Customer customer@dev.poke
2026-11-30T06:11:52.511Z admin: after the click [{"method":"POST","path":"/api/v1/auth/refresh","slot":"admin","status":200},{"method":"GET","path":"/api/v1/me","slot":null,"status":200}]
2026-11-30T06:11:52.518Z admin tab shows its own user: Đã đăng nhập: Dev Admin admin@dev.poke
2026-11-30T06:11:52.541Z after the wait: context.cookies() lists poke_rt_customer, poke_rt_admin
2026-11-30T06:11:52.551Z after the wait: customer tab storage holds no access token (6 tokens checked): ["poke-locale=vi","document.cookie="]
2026-11-30T06:11:52.554Z after the wait: admin tab storage holds no access token (6 tokens checked): ["poke-locale=vi","document.cookie="]
2026-11-30T06:11:53.264Z screenshot /tmp/pr9a/live/out/4-customer-after-16-min.png
2026-11-30T06:11:53.602Z screenshot /tmp/pr9a/live/out/4-admin-after-16-min.png
2026-11-30T06:11:54.019Z PASS
```
</details>

<details><summary>Each guard fails when broken (breaks not pushed)</summary>

```
=== BREAK 1: key parity, remove nav.signOut from vi.json
     × en and vi have identical keys 43ms
     × gives every message a non-empty text with the same placeholders in each locale 10ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  src/shared/i18n/messages.test.ts > i18n catalogs > en and vi have identical keys
 FAIL  src/shared/i18n/messages.test.ts > i18n catalogs > gives every message a non-empty text with the same placeholders in each locale
      Tests  2 failed | 2 passed (4)
=== BREAK 2: lock, each tab refreshes without the Web Lock
 apps/web/src/shared/api/client.ts | 3 +--
 1 file changed, 1 insertion(+), 2 deletions(-)
     × two tabs of one slot that both get a 401 make one refresh call 684ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 2 to be 1 // Object.is equality
      Tests  1 failed | 2 passed (3)
=== BREAK 3: hand-off, one channel name for both slots
-  return `poke-refresh:${slot}`;
+  return `poke-refresh`;
     × never delivers an admin-slot hand-off to a customer tab 69ms
     × calls the configured API origin, or the same origin by default, with credentials on auth routes 58ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { status: 'signed-out' } to deeply equal { status: 'signed-in', user: { …(6) } }
AssertionError: expected [ [ …(3) ], …(2) ] to deeply equal [ [ …(3) ], …(4) ]
      Tests  2 failed | 1 passed (3)
=== BREAK 4: token's place, write the access token to localStorage
+    localStorage.setItem('poke-access', session.accessToken);
2026-11-30T05:54:27.691Z FAIL after sign-in: customer tab storage holds an access token
  throw new Error(message);
Error: after sign-in: customer tab storage holds an access token
=== BREAK 4: token's place, write the access token to sessionStorage
+    sessionStorage.setItem('poke-access', session.accessToken);
2026-11-30T05:54:58.100Z FAIL after sign-in: customer tab storage holds an access token
  throw new Error(message);
Error: after sign-in: customer tab storage holds an access token
=== BREAK 5: CORS, allow any origin that starts with an allowed one
-    origin: [...app.get(AppConfig, { strict: false }).env.WEB_ORIGINS],
+    origin: app.get(AppConfig, { strict: false }).env.WEB_ORIGINS.map((allowed) => new RegExp(`^${allowed.replaceAll('.', '\\.')}`)),
     × refuses the look-alike origin https://poke.example.test.evil.test 28ms
     × refuses the look-alike origin https://poke.example.test:8443 4ms
     × refuses the look-alike origin http://localhost:51730 5ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
      Tests  3 failed | 5 passed (8)
=== BREAK 6: CORS, allow any origin that ends with an allowed host
-    origin: [...app.get(AppConfig, { strict: false }).env.WEB_ORIGINS],
+    origin: (origin, done) => { done(null, app.get(AppConfig, { strict: false }).env.WEB_ORIGINS.some((allowed) => origin !== undefined && origin.endsWith(new URL(allowed).host))); },
     × refuses the look-alike origin https://evil-poke.example.test 37ms
     × refuses the look-alike origin https://xpoke.example.test 9ms
     × refuses the look-alike origin http://poke.example.test 9ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
      Tests  3 failed | 5 passed (8)
=== tree clean after breaks:
```
</details>

<details><summary>Local checks: lint, typecheck, test, build, test:int</summary>

```
1       Tests  15 passed (15)
1       Tests  191 passed (191)
1       Tests  2 passed (2)
1       Tests  39 passed (39)
1  Test Files  1 passed (1)
2  Test Files  4 passed (4)
1  Test Files  7 passed (7)
5 > eslint . --max-warnings 0
1 > node --test eslint/*.test.js
1 > npm run lint --workspaces && prettier --check .
3 > tsc -p tsconfig.build.json
5 > tsc -p tsconfig.json
1 ✓ built in 1.65s
 Test Files  8 passed (8)
      Tests  60 passed (60)
```
</details>

<details><summary>two-tabs.mjs (playwright-core 1.65.1 in a scratch dir, Chromium 1255)</summary>

```js
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.WEB_URL ?? 'http://localhost:22833';
const PASSWORD = process.env.DEV_ACCOUNT_PASSWORD;
const WAIT_MS = Number(process.env.WAIT_MS ?? 16 * 60 * 1000);
const OUT = process.env.OUT ?? '/tmp/pr9a/live/out';
if (!PASSWORD) throw new Error('DEV_ACCOUNT_PASSWORD is not set');
mkdirSync(OUT, { recursive: true });

const log = (...args) => console.log(new Date().toISOString(), ...args);
const fail = (message) => {
  log('FAIL', message);
  throw new Error(message);
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ locale: 'en-US' });
const tabs = {
  customer: { page: await context.newPage(), email: 'customer@dev.poke' },
  admin: { page: await context.newPage(), email: 'admin@dev.poke' },
};
const network = [];
const tokens = new Set();

for (const [label, tab] of Object.entries(tabs)) {
  tab.page.on('response', async (response) => {
    const request = response.request();
    const url = new URL(response.url());
    if (!url.pathname.startsWith('/api/')) return;
    const entry = {
      at: Date.now(),
      tab: label,
      method: request.method(),
      path: url.pathname,
      slot: request.headers()['x-poke-slot'] ?? null,
      status: response.status(),
    };
    network.push(entry);
    log('net', label, entry.method, entry.path, `slot=${entry.slot}`, entry.status);
    if (entry.path.startsWith('/api/v1/auth/') && entry.status === 200) {
      const body = await response.json().catch(() => null);
      if (body?.accessToken) tokens.add(body.accessToken);
    }
  });
}

async function shows(label, timeout = 30_000) {
  const { page, email } = tabs[label];
  await page.getByTestId('current-user').filter({ hasText: email }).waitFor({ timeout });
  const text = await page.getByTestId('current-user').innerText();
  if (!text.includes(email)) fail(`${label} tab shows "${text}"`);
  log(`${label} tab shows its own user:`, text.replace(/\s+/g, ' '));
}

async function checkCookies(step) {
  const names = (await context.cookies()).map((cookie) => cookie.name);
  for (const name of ['poke_rt_customer', 'poke_rt_admin'])
    if (!names.includes(name)) fail(`${step}: cookie ${name} missing; have ${names.join(',')}`);
  log(`${step}: context.cookies() lists`, names.filter((n) => n.startsWith('poke_rt_')).join(', '));
}

async function storageDump(page) {
  return page.evaluate(async () => {
    const values = [];
    for (const store of [localStorage, sessionStorage])
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        values.push(`${key}=${store.getItem(key)}`);
      }
    values.push(`document.cookie=${document.cookie}`);
    for (const info of await indexedDB.databases()) {
      const db = await new Promise((resolve, reject) => {
        const open = indexedDB.open(info.name);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      for (const storeName of db.objectStoreNames) {
        const all = await new Promise((resolve) => {
          const request = db.transaction(storeName).objectStore(storeName).getAll();
          request.onsuccess = () => resolve(request.result);
        });
        values.push(`idb:${info.name}/${storeName}=${JSON.stringify(all)}`);
      }
      db.close();
    }
    return values;
  });
}

async function checkStorage(step) {
  if (tokens.size < 2) fail(`${step}: expected tokens from both tabs, saw ${tokens.size}`);
  for (const [label, { page }] of Object.entries(tabs)) {
    const values = await storageDump(page);
    for (const token of tokens)
      if (values.some((value) => value.includes(token)))
        fail(`${step}: ${label} tab storage holds an access token`);
    log(`${step}: ${label} tab storage holds no access token (${tokens.size} tokens checked):`, JSON.stringify(values));
  }
}

const shot = async (label, name) => {
  const path = `${OUT}/${name}.png`;
  await tabs[label].page.screenshot({ path, fullPage: true });
  log('screenshot', path);
};

const signIn = async (label, path) => {
  const { page, email } = tabs[label];
  await page.goto(`${BASE}${path}`);
  if (path === '/') await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await shows(label);
  log(`${label} signed in, url ${page.url()}`);
};

await signIn('customer', '/');
await signIn('admin', '/admin/login');
await checkCookies('after sign-in');
await checkStorage('after sign-in');
await shot('customer', '1-customer-signed-in-en');
await shot('admin', '1-admin-signed-in-en');

await tabs.customer.page.getByRole('button', { name: 'vi', exact: true }).click();
await shot('customer', '2-customer-signed-in-vi');

await Promise.all(Object.values(tabs).map(({ page }) => page.reload()));
await shows('customer');
await shows('admin');
await checkCookies('after reload');
await checkStorage('after reload');
await shot('customer', '3-customer-after-reload-vi');
await shot('admin', '3-admin-after-reload-vi');

if (process.env.STOP_AFTER_RELOAD) {
  writeFileSync(`${OUT}/network.json`, JSON.stringify(network, null, 2));
  await browser.close();
  log('PASS (stopped after reload)');
  process.exit(0);
}

log(`waiting ${WAIT_MS / 1000} s with both tabs open`);
const waitStart = Date.now();
while (Date.now() - waitStart < WAIT_MS) {
  await new Promise((resolve) => setTimeout(resolve, 60_000));
  log(`waited ${Math.round((Date.now() - waitStart) / 1000)} s`);
}

const clickedAt = Date.now();
for (const [label, { page }] of Object.entries(tabs)) {
  await page.getByRole('button', { name: /Check my session|Kiểm tra phiên/ }).click();
  await page.getByTestId('session-check').filter({ hasText: tabs[label].email }).waitFor({ timeout: 30_000 });
  log(`${label} check result:`, await page.getByTestId('session-check').innerText());
}

for (const label of Object.keys(tabs)) {
  const after = network.filter((entry) => entry.tab === label && entry.at >= clickedAt);
  const refreshIndex = after.findIndex(
    (entry) => entry.method === 'POST' && entry.path === '/api/v1/auth/refresh',
  );
  const refresh = after[refreshIndex];
  if (!refresh) fail(`${label}: no refresh after the click`);
  if (refresh.slot !== label) fail(`${label}: refresh sent X-Poke-Slot ${refresh.slot}`);
  if (refresh.status !== 200) fail(`${label}: refresh returned ${refresh.status}`);
  const next = after[refreshIndex + 1];
  if (!next || next.status !== 200) fail(`${label}: request after refresh was ${JSON.stringify(next)}`);
  log(`${label}: after the click`, JSON.stringify(after.map(({ method, path, slot, status }) => ({ method, path, slot, status }))));
  await shows(label, 5_000);
}
await checkCookies('after the wait');
await checkStorage('after the wait');
await shot('customer', '4-customer-after-16-min');
await shot('admin', '4-admin-after-16-min');

writeFileSync(`${OUT}/network.json`, JSON.stringify(network, null, 2));
await browser.close();
log('PASS');
```
</details>

<details><summary>breaks.sh</summary>

```bash
#!/usr/bin/env bash
set -u
REPO=/home/ubuntu/orca/workspaces/poke-life/pr9a-web-shell
cd "$REPO"
export $(grep ^DEV_ACCOUNT_PASSWORD .env)
CLIENT=apps/web/src/shared/api/client.ts
restore() { git checkout -- "$1"; git diff --quiet || { echo "tree not clean"; exit 1; }; }

echo "=== BREAK 1: key parity, remove nav.signOut from vi.json"
python3 -c "import json;p='apps/web/src/shared/i18n/locales/vi.json';d=json.load(open(p));d.pop('nav.signOut');json.dump(d,open(p,'w'),ensure_ascii=False,indent=2)"
npx vitest run --root apps/web src/shared/i18n/messages.test.ts 2>&1 | grep -E "✓|×|FAIL|Tests |^\s+[-+] " | head -20
restore apps/web/src/shared/i18n/locales/vi.json

echo "=== BREAK 2: lock, each tab refreshes without the Web Lock"
python3 - <<'EOF'
p='apps/web/src/shared/api/client.ts'; s=open(p).read()
old="""    refreshing ??= deps.locks
      .request(slotLockName(slot), () => {"""
assert old in s
s=s.replace(old,"""    refreshing ??= ((_name: string, task: () => Promise<HeldToken | null>) => task())(slotLockName(slot), () => {""")
open(p,'w').write(s)
EOF
git diff --stat
npx vitest run --root apps/web src/shared/api/client.test.ts 2>&1 | grep -E "✓|×|AssertionError|Tests " | head -20
restore $CLIENT

echo "=== BREAK 3: hand-off, one channel name for both slots"
sed -i 's|return `poke-refresh:${slot}`;|return `poke-refresh`;|' $CLIENT
git diff -U0 $CLIENT | grep '^[-+] '
npx vitest run --root apps/web src/shared/api/client.test.ts 2>&1 | grep -E "✓|×|AssertionError|Tests " | head -20
restore $CLIENT

for store in localStorage sessionStorage; do
  echo "=== BREAK 4: token's place, write the access token to $store"
  python3 - "$store" <<'EOF'
import sys
p='apps/web/src/shared/api/client.ts'; s=open(p).read()
old="""  const adopt = (session: SessionResponse): HeldToken => {
"""
assert old in s
s=s.replace(old, old+f"    {sys.argv[1]}.setItem('poke-access', session.accessToken);\n")
open(p,'w').write(s)
EOF
  git diff -U0 $CLIENT | grep '^[-+] '
  sleep 3
  npm run -s db:reset >/dev/null 2>&1
  STOP_AFTER_RELOAD=1 OUT=/tmp/pr9a/live/break-$store node /tmp/pr9a/live/two-tabs.mjs 2>&1 | grep -E "FAIL|PASS|Error" | head -3
  restore $CLIENT
done

echo "=== BREAK 5: CORS, allow any origin that starts with an allowed one"
python3 - <<'EOF'
p='apps/api/src/app.setup.ts'; s=open(p).read()
old="origin: [...app.get(AppConfig, { strict: false }).env.WEB_ORIGINS],"
assert old in s
s=s.replace(old,"origin: app.get(AppConfig, { strict: false }).env.WEB_ORIGINS.map((allowed) => new RegExp(`^${allowed.replaceAll('.', '\\\\.')}`)),")
open(p,'w').write(s)
EOF
git diff -U0 apps/api/src/app.setup.ts | grep '^[-+] '
(cd apps/api && npx vitest run --project int src/app.setup.int.test.ts 2>&1 | grep -E "✓|×|Tests " | head -20)
restore apps/api/src/app.setup.ts

echo "=== BREAK 6: CORS, allow any origin that ends with an allowed host"
python3 - <<'EOF'
p='apps/api/src/app.setup.ts'; s=open(p).read()
old="origin: [...app.get(AppConfig, { strict: false }).env.WEB_ORIGINS],"
s=s.replace(old,"origin: (origin, done) => { done(null, app.get(AppConfig, { strict: false }).env.WEB_ORIGINS.some((allowed) => origin !== undefined && origin.endsWith(new URL(allowed).host))); },")
open(p,'w').write(s)
EOF
git diff -U0 apps/api/src/app.setup.ts | grep '^[-+] '
(cd apps/api && npx vitest run --project int src/app.setup.int.test.ts 2>&1 | grep -E "✓|×|Tests " | head -20)
restore apps/api/src/app.setup.ts
echo "=== tree clean after breaks:"; git status --short
```
</details>


