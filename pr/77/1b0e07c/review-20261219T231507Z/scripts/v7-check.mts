import { randomUUIDv7 } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { ascendingIds } from '<scratch>/clone/apps/api/src/modules/chat/chat.service.ts';
let down = 0, prev = '';
for (let i = 0; i < 100_000; i++) { const id = randomUUIDv7(); if (id <= prev) down++; prev = id; }
console.log('plain randomUUIDv7: 100,000 consecutive ids, not ascending:', down);
const next = ascendingIds();
let last = '', bad = 0, worst = 0, perMs = new Map<string, number>();
const t0 = performance.now();
for (let i = 0; i < 100_000; i++) {
  const s = performance.now(); const id = next(); const d = performance.now() - s;
  if (d > worst) worst = d;
  if (id <= last || !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) bad++;
  last = id; const ms = id.slice(0, 13); perMs.set(ms, (perMs.get(ms) ?? 0) + 1);
}
console.log('ascendingIds: 100,000 ids, not ascending or not v7:', bad, '| total ms', (performance.now() - t0).toFixed(1), '| worst single call ms', worst.toFixed(3), '| max ids in one ms', Math.max(...perMs.values()));
