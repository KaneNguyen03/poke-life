import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const repo = process.argv[2];
const { FEATURES, featureFor } = await import(join(repo, 'packages/config/allure/index.js'));
const values = new Set(Object.values(FEATURES));
const files = [
  'apps/web/src/features/admin/layout/AdminLayout.test.tsx',
  'apps/web/src/features/admin/orders/OrdersBoard.test.tsx',
  'apps/web/src/features/admin/orders/board-live.test.ts',
  'apps/web/src/features/admin/catalog/CatalogPage.test.tsx',
  'apps/web/src/features/admin/catalog/catalog-admin.test.ts',
  'apps/web/src/features/admin/stats/StatsPage.test.tsx',
  'apps/web/src/features/admin/stats/stats.test.ts',
  'apps/api/src/modules/stats/stats.service.ts',
  'apps/api/test/stats/stats.int.test.ts',
  'apps/api/src/modules/orders/orders.service.ts',
  'apps/api/src/modules/catalog/catalog-admin.service.ts',
];
for (const f of files) console.log(`${featureFor(f)}\t${f}`);
for (const f of readdirSync(join(repo, 'e2e')).filter((n) => n.endsWith('.spec.ts')).sort()) {
  const text = readFileSync(join(repo, 'e2e', f), 'utf8');
  const labels = [...text.matchAll(/type:\s*'allure\.label\.feature',\s*description:\s*'([^']*)'/g)].map((m) => m[1]);
  const shown = labels.length ? labels.map((l) => `${l} (${values.has(l) ? 'a FEATURES value' : 'NOT a FEATURES value'})`).join(', ') : 'none declared';
  console.log(`${featureFor('e2e/' + f)}\te2e/${f}\tdeclares: ${shown}`);
}
