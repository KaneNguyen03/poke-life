import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
import list from './mutants.mjs';
const clone = '/tmp/tmp.S0JQDyXhmH/clone';
const T = 'apps/api/test/orders/orders.transitions.int.test.ts';
const out = '/tmp/tmp.S0JQDyXhmH/logs/fixcheck.txt';
const LIST = "    ['the owner’s list', 'order_events', () => client.call('GET', '/orders', { actor: customer })],\n";
const fixes = {
  A: [[T, LIST, LIST + "    ['the owner’s list', 'payments', () => client.call('GET', '/orders', { actor: customer })],\n"]],
  B: [[T, "          paymentStatus: 'PENDING',\n        });\n      });", "          paymentStatus: 'PENDING',\n          events: [{ from: null, to: 'PLACED' }],\n        });\n      });"]],
};
const edit = ([file, from, to]) => {
  const p = `${clone}/${file}`; const s = readFileSync(p, 'utf8');
  if (s.split(from).length !== 2) throw new Error(`anchor not unique in ${file}`);
  writeFileSync(p, s.replace(from, to));
};
for (const [fix, fixEdits] of Object.entries(fixes))
  for (const mutant of ['none', 'n13', 'n02']) {
    while (Number(readFileSync('/proc/loadavg', 'utf8').split(' ')[0]) > 4) execSync('sleep 15');
    fixEdits.forEach(edit);
    if (mutant !== 'none') list.find((m) => m.id === mutant).edits.forEach(edit);
    const r = spawnSync('bash', ['-c', `cd ${clone}/apps/api && npx vitest run --project int test/orders/orders.transitions.int.test.ts -t 'one snapshot'`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const clean = ((r.stdout ?? '') + (r.stderr ?? '')).replace(/\x1b\[[0-9;]*m/g, '');
    const tally = (clean.match(/Tests\s+(.*)$/m) ?? ['', ''])[1].trim();
    const fails = [...new Set([...clean.matchAll(/×\s+.*?>\s(.+?)\s+\d+ms$/gm)].map((x) => x[1].replace(/^.*?reads /, 'reads ')))].join(' || ');
    const line = `fix ${fix} + ${mutant}: exit ${r.status}, ${tally}${fails ? ` — failed: ${fails}` : ''}`;
    appendFileSync(out, line + '\n');
    console.log(line);
    execSync(`git -C ${clone} checkout -- apps/api/src apps/api/test/orders`);
  }
