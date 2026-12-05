import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/logs/mutations.txt';
const W = 'apps/web/src/features/checkout';
const C = `${W}/CheckoutPage.tsx`;
const M = {
  Q10: ['CheckoutFlow not keyed by the viewer', C, '<CheckoutFlow key={viewer} session={session} attempts={attempts} />', '<CheckoutFlow session={session} attempts={attempts} />'],
  Q07: ['"sending" lost when the cart changes in another tab (in shownState)', C, "return held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING;", 'return held.lines === lines ? held.state : EDITING;'],
  Q05: ['a non-problem 4xx body counts as nothing written', `${W}/attempts.ts`, "  failure.code !== 'INTERNAL' &&\n", ''],
  Z1: ['shownState keeps a stale confirmation, not "sending", across a cart change', C, "return held.state.kind === 'sending' || held.lines === lines", "return held.state.kind === 'stale' || held.lines === lines"],
  Z2: ['shownState never resets on a cart change', C, "return held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING;", 'return held.state;'],
  Z3: ['shownState compares carts by line count', C, "return held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING;", "return held.state.kind === 'sending' || held.lines.length === lines.length ? held.state : EDITING;"],
  Q07w: ['CheckoutFlow derives its state without shownState (the old inline rule minus "sending")', C, '  const state = shownState(held, lines);', '  const state = held.lines === lines ? held.state : EDITING;'],
};
const [mode, ...ids] = process.argv.slice(2);
for (const id of ids) {
  const [what, file, from, to] = M[id];
  const path = `${CLONE}/${file}`;
  const original = readFileSync(path, 'utf8');
  if (original.split(from).length !== 2) {
    console.log(`${id} SKIPPED: pattern count ${original.split(from).length - 1}`);
    continue;
  }
  writeFileSync(path, original.replace(from, to));
  const diff = execFileSync('git', ['diff', '--', file], { cwd: CLONE, encoding: 'utf8' });
  let out = '';
  let status;
  const command = mode === 'unit' ? 'npm test -w @poke-life/web' : 'npm run build -w @poke-life/web && npx playwright test';
  try {
    if (mode === 'unit') {
      const run = spawnSync('npm', ['test', '-w', '@poke-life/web'], { cwd: CLONE, encoding: 'utf8' });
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
  const caught = (mode === 'unit'
    ? [...out.matchAll(/(?:FAIL|×) (.+?)(?:\s\d+ms)?$/gm)].map((m) => m[1].trim()).filter((l) => !l.startsWith('|'))
    : out.split('\n').filter((l) => /✘|Expected|Received|Error:/.test(l)).map((l) => l.trim())
  ).slice(0, 5);
  const summary = mode === 'unit' ? ((out.match(/Tests\s+.+/g) ?? []).at(-1) ?? '') : (out.match(/\d+ (passed|failed)[^\n]*/g) ?? []).join(', ');
  const verdict = status === 0 ? 'SURVIVED' : 'KILLED';
  const text = caught.join('\n').replace(/localhost:\d+/g, 'localhost:<port>');
  appendFileSync(LOG, `\n=== ${id} ${verdict} (exit ${status}) ${what}\n${diff}\ncommand: ${command}\n${summary}\n${text}\n`);
  console.log(`${id} ${mode} ${verdict} exit=${status} ${what} :: ${summary} :: ${text.split('\n').slice(0, 3).join(' | ').slice(0, 300)}`);
}
const dirty = execFileSync('git', ['status', '--short'], { cwd: CLONE, encoding: 'utf8' });
console.log(dirty === '' ? 'clone clean' : `CLONE DIRTY:\n${dirty}`);
