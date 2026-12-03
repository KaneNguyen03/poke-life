import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { addLabels, allureReporters, featureFor, repoRoot, storyFor } from './index.js';

test('the longest path prefix decides the feature, with a fallback', () => {
  assert.equal(featureFor('apps/api/test/catalog/catalog-read.int.test.ts'), 'Catalog');
  assert.equal(featureFor('apps/api/test/demo/demo.int.test.ts'), 'Demo sandboxes');
  assert.equal(featureFor('apps/api/src/health/readyz.int.test.ts'), 'API platform');
  assert.equal(featureFor('apps/web/src/shared/api/slot.test.ts'), 'Auth and session slots');
  assert.equal(featureFor('apps/web/src/features/menu/MenuPage.test.tsx'), 'Menu and demo entry');
  assert.equal(featureFor('apps/web/src/shared/i18n/messages.test.ts'), 'Web shell and i18n');
  assert.equal(featureFor('packages/domain/src/order-status.test.ts'), 'Orders');
  assert.equal(featureFor('packages/domain/src/assert-never.test.ts'), 'Domain rules');
  assert.equal(featureFor('e2e/ordering.spec.ts'), 'Other');
});

test('the story is the first describe, else the file name', () => {
  assert.equal(storyFor('apps/api/test/catalog/read.int.test.ts', undefined), 'read');
  assert.equal(storyFor('apps/web/src/x/Card.test.tsx', ' menu cards '), 'menu cards');
});

test('labels come from the spec path and suite, once, and never replace given ones', () => {
  const result = {
    labels: [
      { name: 'parentSuite', value: 'test/catalog/catalog-read.int.test.ts' },
      { name: 'suite', value: 'public catalog reads' },
    ],
  };
  addLabels(result, join(repoRoot, 'apps/api'));
  addLabels(result, join(repoRoot, 'apps/api'));
  assert.deepEqual(result.labels.slice(2), [
    { name: 'feature', value: 'Catalog' },
    { name: 'story', value: 'public catalog reads' },
  ]);
  const given = {
    labels: [
      { name: 'parentSuite', value: 'src/a.test.ts' },
      { name: 'feature', value: 'Mine' },
    ],
  };
  addLabels(given, join(repoRoot, 'packages/domain'));
  assert.deepEqual(given.labels.slice(1), [
    { name: 'feature', value: 'Mine' },
    { name: 'story', value: 'a' },
  ]);
  const none = { labels: [] };
  addLabels(none, repoRoot);
  assert.deepEqual(none.labels, []);
});

test('no reporter option unless ALLURE_RESULTS_DIR is set', () => {
  const saved = process.env.ALLURE_RESULTS_DIR;
  try {
    delete process.env.ALLURE_RESULTS_DIR;
    assert.deepEqual(allureReporters(['verbose']), {});
    process.env.ALLURE_RESULTS_DIR = '/tmp/x';
    assert.deepEqual(allureReporters(), {
      reporters: ['default', '@poke-life/config/allure'],
    });
  } finally {
    if (saved === undefined) delete process.env.ALLURE_RESULTS_DIR;
    else process.env.ALLURE_RESULTS_DIR = saved;
  }
});
