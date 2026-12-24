import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , headDir, baseDir, work] = process.argv;
const hooks = join(work, '.claude/hooks');
mkdirSync(hooks, { recursive: true });
copyFileSync(join(headDir, '.claude/hooks/guard.mjs'), join(hooks, 'guard.mjs'));
const source = readFileSync(join(headDir, '.claude/hooks/guard.test.mjs'), 'utf8');
const data = source.slice(0, source.indexOf('const tests = [];'));
writeFileSync(join(hooks, 'data.mjs'), `${data}\nexport { REFUSED, ALLOWED, emptyHome };\n`);
const { REFUSED, ALLOWED, emptyHome } = await import(join(hooks, 'data.mjs'));
const head = await import(join(headDir, '.claude/hooks/guard.mjs'));
const base = await import(join(baseDir, '.claude/hooks/guard.mjs'));
const corpus = Object.values(JSON.parse(readFileSync(join(headDir, '.claude/hooks/allowed-corpus.json'), 'utf8'))).flat();
const input = (e) => (typeof e === 'string' ? { tool_name: 'Bash', tool_input: { command: e }, cwd: join(work, 'nonexistent') } : e);
const answer = (guard, e) => guard.judge(input(e), { env: {}, home: emptyHome })?.id ?? null;
const groups = { ...Object.fromEntries(Object.entries(REFUSED).map(([id, xs]) => [`refused:${id}`, xs])), allowed: ALLOWED, corpus };
for (const [name, examples] of Object.entries(groups)) {
  const changed = examples.filter((e) => answer(head, e) !== answer(base, e));
  console.log(`${name.padEnd(24)} ${String(examples.length).padStart(4)} examples, ${changed.length} answer(s) differ`);
  for (const e of changed) console.log(`    head:${answer(head, e)} base:${answer(base, e)} ${JSON.stringify(e)}`.slice(0, 160));
}
