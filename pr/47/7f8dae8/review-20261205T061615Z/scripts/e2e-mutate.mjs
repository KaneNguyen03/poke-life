import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/logs/e2e/mutations-e2e.txt';
const W = 'apps/web/src/features';
const C = `${W}/checkout/CheckoutPage.tsx`;
const M = {
  E1: ['the pay button sends decline', `${W}/checkout/PayPage.tsx`, "onSimulate('succeed');", "onSimulate('decline');"],
  M29: ['cash order empties the cart by removing the key', C, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void useCart.persist.clearStorage();"],
  M33: ['a cash order leaves the cart full', C, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void 0;"],
  Q04: ['a 5xx counts as nothing written', `${W}/checkout/attempts.ts`, '  failure.status < 500 &&', '  failure.status < 600 &&'],
  Q15: ['the pay page refetch path does not empty a paid cart', `${W}/checkout/PayPage.tsx`, '      if (after.emptyCart) useCart.setState({ lines: [] });\n', ''],
  Q07: ['"sending" lost when the cart changes in another tab', C, "const state = held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING;", 'const state = held.lines === lines ? held.state : EDITING;'],
  Q10: ['CheckoutFlow not keyed by the viewer', C, '<CheckoutFlow key={viewer} session={session} attempts={attempts} />', '<CheckoutFlow session={session} attempts={attempts} />'],
  Q13: ['no cancelQueries before the simulate answer is written', `${W}/checkout/PayPage.tsx`, '      await queryClient.cancelQueries({ queryKey: query.queryKey });\n', ''],
};
const [mode, ...ids] = process.argv.slice(2);
for (const id of ids) {
  const [what, file, from, to] = M[id];
  const path = `${CLONE}/${file}`;
  const original = readFileSync(path, 'utf8');
  if (original.split(from).length !== 2) throw new Error(`${id}: pattern not found once`);
  writeFileSync(path, original.replace(from, to));
  const diff = execFileSync('git', ['diff', '--', file], { cwd: CLONE, encoding: 'utf8' });
  let out = '';
  let status;
  const command = mode === 'full' ? 'CI=1 npm run test:e2e' : 'npm run build -w @poke-life/web && npx playwright test';
  try {
    if (mode === 'full') {
      const run = spawnSync('npm', ['run', 'test:e2e'], { cwd: CLONE, encoding: 'utf8', env: { ...process.env, CI: '1' } });
      status = run.status;
      out = `${run.stdout}\n${run.stderr}`;
    } else {
      const build = spawnSync('npm', ['run', 'build', '-w', '@poke-life/web'], { cwd: CLONE, encoding: 'utf8' });
      if (build.status !== 0) throw new Error(`build failed ${build.stderr.slice(-300)}`);
      const run = spawnSync('npx', ['playwright', 'test'], { cwd: CLONE, encoding: 'utf8' });
      status = run.status;
      out = `${run.stdout}\n${run.stderr}`;
    }
  } finally {
    writeFileSync(path, original);
  }
  const lines = out.split('\n').filter((l) => /✘|passed|failed|flaky|Expected|Received/.test(l)).slice(0, 16).join('\n').replace(/localhost:\d+/g, 'localhost:<port>');
  const verdict = status === 0 ? 'SURVIVED' : 'KILLED';
  appendFileSync(LOG, `\n=== ${id} ${verdict} (exit ${status}) ${what}\n${diff}\ncommand: ${command}\n${lines}\n`);
  console.log(`${id} ${verdict} exit=${status} ${what}`);
  console.log(lines.split('\n').filter((l) => /✘|passed|failed|Expected|Received/.test(l)).slice(0, 8).join('\n'));
}
const dirty = execFileSync('git', ['status', '--short'], { cwd: CLONE, encoding: 'utf8' });
console.log(dirty === '' ? 'clone clean' : `CLONE DIRTY:\n${dirty}`);
