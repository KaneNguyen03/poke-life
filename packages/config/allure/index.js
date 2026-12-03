import { basename, join, relative, resolve } from 'node:path';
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

/** @param {string} path a test file's path from the repository root */
export function featureFor(path) {
  let best = '';
  for (const prefix of Object.keys(FEATURES))
    if (path.startsWith(prefix) && prefix.length > best.length) best = prefix;
  return FEATURES[best] ?? FALLBACK;
}

/** @param {string} path @param {string | undefined} describe */
export const storyFor = (path, describe) =>
  describe?.trim() || basename(path).replace(/(\.int)?\.test\.[cm]?[jt]sx?$/, '');

/**
 * Adds `feature` and `story` to an Allure test result, from its `parentSuite` (the spec path from
 * the workspace root) and `suite` (the first describe), unless the result already has them.
 * @param {{ labels: { name: string, value: string }[] }} result
 * @param {string} workspaceRoot
 */
export function addLabels(result, workspaceRoot) {
  /** @param {string} name */
  const label = (name) => result.labels.find((l) => l.name === name)?.value;
  const spec = label('parentSuite');
  if (!spec) return;
  const path = relative(repoRoot, join(workspaceRoot, spec)).split('\\').join('/');
  const add = [
    { name: 'feature', value: featureFor(path) },
    { name: 'story', value: storyFor(path, label('suite')) },
  ];
  for (const l of add) if (!label(l.name)) result.labels.push(l);
}
/**
 * Vitest `test` options that add the Allure reporter after `base`, only when ALLURE_RESULTS_DIR is
 * set; otherwise none, so the config's own reporters (and Vitest's defaults in CI) stay as they are.
 * @param {string[]} [base]
 * @returns {{ reporters?: string[] }}
 */
export const allureReporters = (base = ['default']) =>
  process.env.ALLURE_RESULTS_DIR ? { reporters: [...base, '@poke-life/config/allure'] } : {};

export default class PokeAllureReporter extends AllureVitestReporter {
  constructor() {
    const resultsDir = process.env.ALLURE_RESULTS_DIR;
    if (!resultsDir) throw new Error('allure reporter: ALLURE_RESULTS_DIR is not set');
    const state = { root: process.cwd() };
    super({
      resultsDir,
      listeners: [
        {
          /** @param {{ labels: { name: string, value: string }[] }} result */
          beforeTestResultStop: (result) => addLabels(result, state.root),
        },
      ],
    });
    this.state = state;
  }

  /**
   * @override
   * @param {import("vitest/node").Vitest} vitest
   */
  onInit(vitest) {
    this.state.root = vitest.config.root;
    super.onInit(vitest);
  }
}
