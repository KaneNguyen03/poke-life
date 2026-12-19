import { test } from '@playwright/test';
import { area } from './zz-labels.mjs';

test('sets its feature through an .mts helper', async () => {
  await area('Admin users');
});
