import { existsSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import AllureVitestReporter from 'allure-vitest/reporter';

export const repoRoot = resolve(import.meta.dirname, '../../..');

/** @type {Readonly<Record<string, string>>} */
export const FEATURES = {
  'apps/api/test/catalog/': 'Catalog',
  'apps/api/src/modules/catalog/': 'Catalog',
  'packages/domain/src/bowl': 'Catalog',
  'apps/api/test/orders/': 'Orders',
  'apps/api/src/modules/orders/': 'Orders',
  'packages/domain/src/order-status': 'Orders',
  'packages/domain/src/payment-status': 'Orders',
  'apps/api/src/modules/auth/': 'Auth and session slots',
  'apps/api/test/authz/': 'Auth and session slots',
  'apps/web/src/features/auth/': 'Auth and session slots',
  'apps/web/src/shared/api/': 'Auth and session slots',
  'apps/api/src/modules/demo/': 'Demo sandboxes',
  'apps/api/test/demo/': 'Demo sandboxes',
  'apps/web/src/features/menu/': 'Menu and demo entry',
  'apps/web/src/features/demo/': 'Menu and demo entry',
  'apps/web/src/features/admin/': 'Menu and demo entry',
  'apps/web/src/features/admin/layout/': 'Auth and session slots',
  'apps/web/src/features/admin/orders/': 'Orders',
  'apps/web/src/features/admin/catalog/': 'Catalog',
  'apps/web/src/features/admin/stats/': 'Admin statistics',
  'apps/api/src/modules/stats/': 'Admin statistics',
  'apps/api/test/stats/': 'Admin statistics',
  'apps/api/src/modules/chat/': 'Chat',
  'apps/api/test/chat/': 'Chat',
  'apps/web/src/features/chat/': 'Chat',
  'apps/web/src/features/admin/chat/': 'Chat',
  'apps/api/src/modules/ai/': 'AI suggestions',
  'apps/api/test/ai/': 'AI suggestions',
  'apps/web/src/features/ai-suggest/': 'AI suggestions',
  'apps/web/src/features/checkout/': 'Checkout and payment',
  'apps/web/src/features/orders/': 'Orders',
  'apps/web/src/app/': 'Menu and demo entry',
  'apps/web/src/shared/i18n/': 'Web shell and i18n',
  'apps/web/': 'Web shell and i18n',
  'apps/api/prisma/': 'Database and seed',
  'apps/api/src/modules/prisma/': 'Database and seed',
  'apps/api/test/setup/': 'Database and seed',
  'apps/api/': 'API platform',
  'packages/contracts/': 'Contracts',
  'apps/web/src/contracts': 'Contracts',
  'packages/domain/': 'Domain rules',
};
export const FALLBACK = 'Other';

/**
 * The feature of a test file: the value of the longest prefix of `path` in `features`.
 * @param {string} path a test file's path from the repository root
 * @param {Readonly<Record<string, string>>} [features]
 */
export function featureFor(path, features = FEATURES) {
  let best = '';
  for (const prefix of Object.keys(features))
    if (path.startsWith(prefix) && prefix.length > best.length) best = prefix;
  return features[best] ?? FALLBACK;
}

/** @param {string} path @param {string | undefined} describe */
export const storyFor = (path, describe) =>
  describe?.trim() || basename(path).replace(/(\.int)?\.test\.[cm]?[jt]sx?$/, '');

/**
 * The folder Allure's `parentSuite` is relative to: the nearest folder with a package.json, from
 * `dir` up (allure-js-commons `getProjectRoot`).
 * @param {string} dir
 */
export function projectRootFrom(dir) {
  for (let d = resolve(dir); ; d = dirname(d)) {
    if (existsSync(join(d, 'package.json'))) return d;
    if (dirname(d) === d) return resolve(dir);
  }
}

/**
 * Adds `feature` and `story` to an Allure test result, from its `parentSuite` (the spec path from
 * `base`, see `projectRootFrom`) and `suite` (the first describe), unless it already has them.
 * @param {{ labels: { name: string, value: string }[] }} result
 * @param {string} base
 */
export function addLabels(result, base) {
  /** @param {string} name */
  const label = (name) => result.labels.find((l) => l.name === name)?.value;
  const spec = label('parentSuite');
  if (!spec) return;
  const path = relative(repoRoot, join(base, spec)).split('\\').join('/');
  const add = [
    { name: 'feature', value: featureFor(path) },
    { name: 'story', value: storyFor(path, label('suite')) },
  ];
  for (const l of add) if (!label(l.name)) result.labels.push(l);
}

function resultsDir() {
  const dir = process.env.ALLURE_RESULTS_DIR;
  if (!dir) throw new Error('allure reporter: ALLURE_RESULTS_DIR is not set');
  if (!isAbsolute(dir))
    throw new Error(
      `allure reporter: ALLURE_RESULTS_DIR must be an absolute path, so no run writes results into the repository (got "${dir}")`,
    );
  return dir;
}

/**
 * Vitest `test` options that add the Allure reporter after `base`, only when ALLURE_RESULTS_DIR is
 * set; otherwise none, so the config's own reporters (and Vitest's defaults in CI) stay as they are.
 * @param {string[]} [base]
 * @returns {{ reporters?: string[] }}
 */
export function allureReporters(base = ['default']) {
  if (process.env.ALLURE_RESULTS_DIR === undefined) return {};
  resultsDir();
  return { reporters: [...base, '@poke-life/config/allure'] };
}

export default class PokeAllureReporter extends AllureVitestReporter {
  constructor() {
    const base = projectRootFrom(process.cwd());
    super({
      resultsDir: resultsDir(),
      listeners: [{ beforeTestResultStop: (result) => addLabels(result, base) }],
    });
  }
}
