import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const { judge } = await import(join(dir, '.claude/hooks/guard.mjs'));
const corpus = Object.values(JSON.parse(readFileSync(join(dir, '.claude/hooks/allowed-corpus.json'), 'utf8'))).flat();
const input = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: '/nonexistent' });
for (const c of corpus) judge(input(c), { env: {}, home: '/nonexistent' });
const rounds = [];
for (let r = 0; r < 7; r += 1) {
  const started = performance.now();
  for (let i = 0; i < 10; i += 1) for (const c of corpus) judge(input(c), { env: {}, home: '/nonexistent' });
  rounds.push((performance.now() - started) / (10 * corpus.length));
}
rounds.sort((a, b) => a - b);
console.log(`judge per command: median ${(rounds[3] * 1000).toFixed(1)} us over ${corpus.length} corpus commands x 10, 7 rounds`);
