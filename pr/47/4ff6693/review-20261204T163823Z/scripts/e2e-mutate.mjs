import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/logs/e2e/mutations-e2e.txt';
const W = 'apps/web/src/features';
const M = {
  E1: ['the pay button sends decline', `${W}/checkout/PayPage.tsx`, "onSimulate('succeed');", "onSimulate('decline');"],
  M03: ['quantity of a bowl line dropped (sent as 1)', `${W}/checkout/order-body.ts`, '    quantity: line.quantity,\n  };', '    quantity: 1,\n  };'],
  M08: ['"Place order" enabled while a request is in flight', `${W}/checkout/CheckoutPage.tsx`, "disabled={!wholeCart || state.kind === 'sending'}", 'disabled={!wholeCart}'],
  M09: ['cart emptied when a card order is created, before it is paid', `${W}/checkout/CheckoutPage.tsx`, "      await navigate(next.path);\n      if (next.kind === 'placed') useCart.setState({ lines: [] });", '      await navigate(next.path);\n      useCart.setState({ lines: [] });'],
  M10: ['pay page shows Pay for an expired order', `${W}/checkout/PayPage.tsx`, "{state === 'payable' ? (", "{state === 'payable' || state === 'expired' ? ("],
  M27: ['decline empties the cart', `${W}/checkout/PayPage.tsx`, "      if (next.kind === 'placed') {\n        await navigate(next.path);\n        useCart.setState({ lines: [] });\n      }", "      useCart.setState({ lines: [] });\n      if (next.kind === 'placed') await navigate(next.path);"],
  M29: ['checkout empties the cart by removing the storage key', `${W}/checkout/CheckoutPage.tsx`, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void useCart.persist.clearStorage();"],
  M33: ['a cash order leaves the cart full', `${W}/checkout/CheckoutPage.tsx`, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void 0;"],
};
const [id, mode = 'playwright'] = process.argv.slice(2);
const [what, file, from, to] = M[id];
const path = `${CLONE}/${file}`;
const original = readFileSync(path, 'utf8');
if (original.split(from).length !== 2) throw new Error(`${id}: pattern not found once`);
writeFileSync(path, original.replace(from, to));
const diff = execFileSync('git', ['diff', '--', file], { cwd: CLONE, encoding: 'utf8' });
let out = '';
let status;
try {
  if (mode === 'full') {
    const run = spawnSync('npm', ['run', 'test:e2e'], { cwd: CLONE, encoding: 'utf8', env: { ...process.env, CI: '1' } });
    status = run.status;
    out = `${run.stdout}\n${run.stderr}`;
  } else {
    const build = spawnSync('npm', ['run', 'build', '-w', '@poke-life/web'], { cwd: CLONE, encoding: 'utf8' });
    if (build.status !== 0) throw new Error(`build failed: ${build.stderr.slice(-400)}`);
    const run = spawnSync('npx', ['playwright', 'test'], { cwd: CLONE, encoding: 'utf8' });
    status = run.status;
    out = `${run.stdout}\n${run.stderr}`;
  }
} finally {
  writeFileSync(path, original);
}
const lines = out.split('\n').filter((l) => /✘|✓|passed|failed|flaky|Error:|Expected|Received/.test(l)).slice(0, 14).join('\n');
const verdict = status === 0 ? 'SURVIVED' : 'KILLED';
const command = mode === 'full' ? 'CI=1 npm run test:e2e' : 'npm run build -w @poke-life/web && npx playwright test';
appendFileSync(LOG, `\n=== ${id} ${verdict} (exit ${status}) ${what}\n${diff}\ncommand: ${command}\n${lines.replace(/localhost:\d+/g, 'localhost:<port>')}\n`);
console.log(`${id} ${verdict} exit=${status} ${what}`);
console.log(lines.replace(/localhost:\d+/g, 'localhost:<port>').split('\n').filter((l) => /✘|passed|failed|flaky/.test(l)).join('\n'));
