import { moduleBoundaries } from '<scratch>/clone/packages/config/eslint/module-boundaries.js';
import { pureImports } from '<scratch>/clone/packages/config/eslint/pure-packages.js';

const NAMES = ['config', 'prisma', 'logger', 'http', 'auth', 'users', 'demo', 'catalog', 'orders', 'payments', 'realtime', 'chat', 'stats', 'ai'];
const run = (rule, filename, specifier, options) => {
  const reports = [];
  const handlers = rule.create({ filename, options, report: (r) => reports.push(r.messageId) });
  handlers.ImportDeclaration?.({ source: { type: 'Literal', value: specifier } });
  return reports.join(',') || 'ok';
};
const table = (apiRoot, options) =>
  NAMES.flatMap((from) => [
    ...NAMES.map((to) => `${from}->${to}:${run(moduleBoundaries, `${apiRoot}/src/modules/${from}/x.ts`, `../${to}/x.js`, options)}`),
    `${from}->domain:${run(moduleBoundaries, `${apiRoot}/src/modules/${from}/x.ts`, '@poke-life/domain', options)}`,
  ]).concat(
    NAMES.map((to) => `common->${to}:${run(moduleBoundaries, `${apiRoot}/src/common/x.ts`, `../modules/${to}/x.js`, options)}`),
    NAMES.map((to) => `health->${to}:${run(moduleBoundaries, `${apiRoot}/src/health/x.ts`, `../modules/${to}/x.js`, options)}`),
    [`app.module->orders:${run(moduleBoundaries, `${apiRoot}/src/app.module.ts`, './modules/orders/x.js', options)}`],
  );
const diff = (a, b) => a.filter((x, i) => x !== b[i]);

for (const [label, apiRoot] of [
  ['CI path', '/home/runner/work/poke-life/poke-life/apps/api'],
  ['module-table fake path', '/repo/apps/api'],
  ['checkout path holding apps/api/src', '/srv/apps/api/src/clones/poke-life/apps/api'],
  ['checkout path holding apps/api (no src)', '/home/apps/api/poke-life/apps/api'],
]) {
  const withRoot = table(apiRoot, [{ root: apiRoot }]);
  const without = table(apiRoot, []);
  const d = diff(without, withRoot);
  console.log(`${label}: ${withRoot.length} verdicts; with root vs without root: ${d.length} differ${d.length ? ` (e.g. without root ${d.slice(0, 3).join(' ')}; with root ${withRoot.filter((x, i) => x !== without[i]).slice(0, 3).join(' ')})` : ''}`);
}

for (const [label, root] of [
  ['domain, CI path', '/home/runner/work/poke-life/poke-life/packages/domain'],
  ['domain, checkout path holding packages/contracts', '/srv/packages/contracts/clones/poke-life/packages/domain'],
  ['contracts, checkout path holding packages/domain', '/srv/packages/domain/clones/poke-life/packages/contracts'],
]) {
  const file = `${root}/src/x.ts`;
  const w = ['@nestjs/common', 'zod', 'node:fs', './y.js'].map((s) => `${s}:${run(pureImports, file, s, [{ root }])}`);
  const wo = ['@nestjs/common', 'zod', 'node:fs', './y.js'].map((s) => `${s}:${run(pureImports, file, s, [])}`);
  console.log(`${label}: with root ${w.join(' ')} | without root ${wo.join(' ')}`);
}
