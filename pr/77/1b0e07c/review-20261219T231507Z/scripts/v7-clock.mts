import { randomUUIDv7 } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { ascendingIds } from '<scratch>/clone/apps/api/src/modules/chat/chat.service.ts';
const tsOf = (id: string) => parseInt(id.replace(/-/g, '').slice(0, 12), 16);
let ahead = 0, maxAhead = 0;
for (let i = 0; i < 20_000; i++) { const now = Date.now(); const t = tsOf(randomUUIDv7()); if (t > now + 1) { ahead++; maxAhead = Math.max(maxAhead, t - now); } }
console.log('plain v7: ids whose timestamp is ahead of Date.now() by more than 1 ms:', ahead, 'max ms ahead', maxAhead);
const next = ascendingIds();
const slow: number[] = []; let n = 0; const end = performance.now() + 2000;
while (performance.now() < end) { const s = performance.now(); next(); const d = performance.now() - s; n++; if (d > 2) slow.push(Math.round(d)); }
console.log(`ascendingIds for 2 s in a tight loop: ${n} ids; calls over 2 ms: ${slow.length}; their ms: ${slow.slice(0, 20).join(' ')}`);
const gen = ascendingIds(); const s5: number[] = [];
for (let i = 0; i < 5; i++) { const s = performance.now(); gen(); s5.push(+(performance.now() - s).toFixed(3)); }
console.log('5 ids in a row (chat-like burst), ms per call:', s5.join(' '));
