import { test } from '@playwright/test';
import { area } from './labels.mjs';

test.describe('A1 helper', () => {
  test('sets its feature through an .mjs re-export', async () => {
    await area('Admin users');
  });
});

test.describe('A2 escape', { annotation: { type: '\u0061llure.label.feature', description: 'Admin users' } }, () => {
  test('sets its feature through an escaped annotation type', () => {});
});
