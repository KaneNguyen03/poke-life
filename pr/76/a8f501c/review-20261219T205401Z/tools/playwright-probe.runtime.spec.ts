import { test } from '@playwright/test';
import { feature } from 'allure-js-commons';

test.describe('runtime label', () => {
  test('declares its feature through the runtime API', async () => {
    await feature('Admin users');
  });
});

test.describe('annotation label', { annotation: { type: 'allure.label.feature', description: 'Admin statistics' } }, () => {
  test('declares its feature through an annotation', () => {});
});

test.describe('no label', () => {
  test('declares no feature', () => {});
});
