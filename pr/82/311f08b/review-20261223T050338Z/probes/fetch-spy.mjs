import { appendFileSync } from 'node:fs';

const out = process.env.QA_FETCH_SPY_LOG;
const real = globalThis.fetch;
appendFileSync(out, `spy loaded pid=${process.pid}\n`);
globalThis.fetch = (input, init) => {
  let host = '?';
  try {
    host = new URL(input instanceof Request ? input.url : String(input)).hostname;
  } catch {}
  appendFileSync(out, `fetch host=${host}\n`);
  return real(input, init);
};
