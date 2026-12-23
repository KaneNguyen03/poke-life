import { appendFileSync } from 'node:fs';

const out = process.env.QA_FETCH_SPY_LOG;
const real = globalThis.fetch;
appendFileSync(out, `spy loaded pid=${process.pid}\n`);
globalThis.fetch = (input, init) => {
  let host = '?';
  try {
    host = new URL(input instanceof Request ? input.url : String(input)).hostname;
  } catch {}
  const local = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  appendFileSync(out, `fetch host=${host}${local ? '' : ' BLOCKED'}\n`);
  if (!local) return Promise.reject(new TypeError(`QA fetch recorder blocked a request to ${host}`));
  return real(input, init);
};
