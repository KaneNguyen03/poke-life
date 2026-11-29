// Recounts the v1 API surface from the decorators in src/**/*.controller.ts at tag v1-2024.
// Usage: git worktree add /tmp/v1 v1-2024 && node docs/tools/v1-routes.mjs /tmp/v1
// Prints every handler with its effective access, then the S3 list (docs/v1-inventory.md).
import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2];
const files = fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter(f => f.endsWith('.controller.ts'));
const rows = [];
for (const f of files) {
  const lines = fs.readFileSync(path.join(root, 'src', f), 'utf8').split('\n');
  const base = (lines.join('\n').match(/@Controller\('([^']*)'\)/) || [])[1] ?? '';
  let pending = [];
  lines.forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('//')) return;
    if (/^@(Public|Roles)\(/.test(t)) pending.push(t);
    const m = t.match(/^@(Get|Post|Put|Patch|Delete)\(\s*'?([^')]*)'?\s*\)/);
    if (m) pending.push({ method: m[1].toUpperCase(), sub: m[2], line: i + 1 });
    if (/^(async\s+)?\w+\s*\(/.test(t) && pending.some(p => typeof p === 'object')) {
      const r = pending.find(p => typeof p === 'object');
      const pub = pending.includes('@Public()');
      const admin = pending.some(p => typeof p === 'string' && p.includes('UserRole.Admin'));
      rows.push({ method: r.method, path: ('/' + base + '/' + r.sub).replace(/\/+/g, '/').replace(/\/$/, ''),
        access: pub ? 'anon' : admin ? 'admin' : 'any', at: `src/${f}:${r.line}` });
      pending = [];
    }
  });
}
rows.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
for (const r of rows) console.log(`${r.access.padEnd(5)} ${r.method.padEnd(6)} ${r.path.padEnd(40)} ${r.at}`);
console.log(`\nhandlers: ${rows.length}  anon: ${rows.filter(r => r.access === 'anon').length}  any: ${rows.filter(r => r.access === 'any').length}  admin: ${rows.filter(r => r.access === 'admin').length}`);

// S3: handlers open to any signed-in user that read or change data belonging to another user.
// The judgement "belongs to another user" is written down here, one reason per handler, so it can be reviewed.
// Excluded on purpose: catalog reads (food, combo, ingredient, review lists), caller-scoped handlers
// (POST /order, GET /order/customerID, GET /food/customFoodOfCustomer, /auth/*), POST /custom-dish-ingredient
// (changes the shared catalog, not a user's data), and POST /transaction (unreachable: its DTO rejects every
// amount, see docs/v1-inventory.md S4).
const S3 = {
  'GET /customer': 'lists every customer with email, phone, address',
  'POST /customer': 'creates customer rows with any email; raw Prisma input',
  'GET /customer/:id': 'reads any customer',
  'PATCH /customer/:id': 'edits any customer; raw Prisma input',
  'DELETE /customer/:id': 'soft-deletes any customer',
  'GET /order/:id': 'reads any order (name, phone, address)',
  'GET /order/detail/:id': 'reads any order\'s lines',
  'PATCH /order/:id': 'changes any order\'s status, contact and payment method',
  'DELETE /order/:id': 'soft-deletes any order',
  'GET /order-detail': 'lists every order line',
  'GET /order-detail/:id': 'reads any order line',
  'GET /order-detail/order/:id': 'reads any order\'s lines',
  'POST /order-detail': 'adds a line at any price to any order; raw Prisma input',
  'GET /transaction': 'lists every payment',
  'GET /transaction/:id': 'reads any payment',
  'POST /review': 'posts a review as any customer; raw Prisma input',
  'PATCH /review/:id': 'edits any customer\'s review',
};
const byKey = new Map(rows.map(r => [`${r.method} ${r.path}`, r]));
console.log('\nS3: any signed-in user, another user\'s data');
for (const [k, why] of Object.entries(S3)) {
  const r = byKey.get(k);
  if (!r || r.access !== 'any') throw new Error(`S3 entry ${k} not found or not open to any user`);
  console.log(`  ${k.padEnd(30)} ${r.at.padEnd(52)} ${why}`);
}
const anonChat = rows.filter(r => r.access === 'anon' && r.path.startsWith('/chat'));
console.log(`S3 count: ${Object.keys(S3).length}  (+ ${anonChat.length} anonymous chat routes, S1)`);
