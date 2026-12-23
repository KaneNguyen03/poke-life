import { appendFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const log = process.env.PROBE_LOG;
const who = process.argv.slice(1, 3).join(' ');
appendFileSync(log, `process ${process.pid} ${who}\n`);

const seen = new Set();
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    const hit = /[\\/]node_modules[\\/](mysql2|lru\.min|sql-escaper)[\\/]/.exec(result.url ?? '');
    if (hit && !seen.has(hit[1])) {
      seen.add(hit[1]);
      appendFileSync(log, `LOAD ${process.pid} ${who} -> ${result.url}\n`);
    }
    return result;
  },
});
