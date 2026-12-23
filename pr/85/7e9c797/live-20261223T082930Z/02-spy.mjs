import { appendFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';

const log = process.env.FETCH_SPY_LOG;
const note = (line) => appendFileSync(log, `${line}\n`);
note(`spy loaded pid=${process.pid}`);

const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  note(`fetch ${input instanceof Request ? input.url : String(input)}`);
  return realFetch(input, init);
};

for (const [name, mod] of [['http', http], ['https', https]]) {
  for (const fn of ['request', 'get']) {
    const real = mod[fn];
    mod[fn] = function (...args) {
      const target = args[0];
      note(`${name}.${fn} ${typeof target === 'string' || target instanceof URL ? String(target) : `${target?.hostname ?? target?.host}${target?.path ?? ''}`}`);
      return real.apply(this, args);
    };
  }
}
syncBuiltinESMExports();
