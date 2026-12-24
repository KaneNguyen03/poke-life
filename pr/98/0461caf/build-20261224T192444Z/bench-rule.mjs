import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const { judge, RULES } = await import(join(dir, '.claude/hooks/guard.mjs'));
const corpus = Object.values(JSON.parse(readFileSync(join(dir, '.claude/hooks/allowed-corpus.json'), 'utf8')))
  .flat()
  .filter((c) => !/\bpush\b/.test(c));
const input = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent' });
const others = RULES.filter((rule) => rule.id !== 'env-dump');
const time = (rules) => {
  const started = performance.now();
  for (let i = 0; i < 20; i += 1) for (const c of corpus) judge(input(c), { env: {}, home: '/nonexistent', rules });
  return ((performance.now() - started) * 1000) / (20 * corpus.length);
};
time(RULES);
time(others);
const withRule = [];
const withoutRule = [];
for (let r = 0; r < 9; r += 1) {
  withoutRule.push(time(others));
  withRule.push(time(RULES));
}
const median = (xs) => xs.sort((a, b) => a - b)[4].toFixed(1);
console.log(
  `judge per command, ${corpus.length} corpus commands without push, x20, 9 alternating rounds: without env-dump ${median(withoutRule)} us, with env-dump ${median(withRule)} us`,
);
