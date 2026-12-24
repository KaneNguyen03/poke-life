import { appendFileSync } from 'node:fs';
import { expect } from 'vitest';
// Records the received value of the file's one toBeGreaterThan (repair.test.ts:137); same pass rule.
expect.extend({
  toBeGreaterThan(received, expected) {
    appendFileSync(process.env.REPAIR_COUNT_LOG, `${received}\n`);
    return { pass: received > expected, message: () => `expected ${received} to be greater than ${expected}` };
  },
});
