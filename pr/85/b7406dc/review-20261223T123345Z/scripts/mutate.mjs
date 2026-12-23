import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/out/mutants.jsonl';
const NOAI = '<scratch>/work/noai.sh';
const PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx';
const MAP = '{suggestion.items.map(({ ingredientId, portions }) => {';
const XN = "{portions > 1 ? ` ×${String(portions)}` : ''}";

const MUTANTS = {
  Q19: { why: 'a card drops "×n"', from: XN, to: "{''}" },
  Q20: { why: "every card draws the first card's items", from: MAP, to: '{(cards[0] ?? suggestion).items.map(({ ingredientId, portions }) => {' },
  Q27: { why: "each card draws the next card's items (right rows, wrong cards)", from: MAP, to: '{(cards[(index + 1) % cards.length] ?? suggestion).items.map(({ ingredientId, portions }) => {' },
  Q28: { why: '"×n" sits on the item after the one with the portions', from: `${MAP}\n`, to: `{suggestion.items.map(({ ingredientId }, at) => { const portions = suggestion.items[(at + suggestion.items.length - 1) % suggestion.items.length]?.portions ?? 1;\n` },
  Q29: { why: '"×1" shown for a single portion', from: XN, to: '{` ×${String(portions)}`}' },
  Q30: { why: 'the row lists its items in reverse order', from: MAP, to: '{[...suggestion.items].reverse().map(({ ingredientId, portions }) => {' },
  Q31: { why: 'the row names items in English whatever the page language', from: '{localName(ingredient, locale)}', to: "{localName(ingredient, 'en')}" },
};

const sh = (cmd, args, opts = {}) => spawnSync(NOAI, [cmd, ...args], { cwd: CLONE, encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
const fails = (out) => [...new Set([...out.matchAll(/(?:✘|×)\s+(?:\d+\s+)?(?:\[chromium\] › )?([^\n]{0,170})/g)].map((m) => m[1].replace(/\s+\(\d+(\.\d+)?m?s\)$/, '').replace(/\s+\d+ms$/, '').trim()))];
const only = process.argv.slice(2);
for (const [id, m] of Object.entries(MUTANTS)) {
  if (only.length && !only.includes(id)) continue;
  const path = `${CLONE}/${PANEL}`;
  const src = readFileSync(path, 'utf8');
  if (!src.includes(m.from)) { appendFileSync(LOG, `${JSON.stringify({ id, error: 'pattern not found' })}\n`); console.log(id, 'pattern not found'); continue; }
  writeFileSync(path, src.replace(m.from, m.to));
  const row = { id, why: m.why };
  try {
    const u = sh('npx', ['vitest', 'run', 'src/features/ai-suggest', 'src/features/bowl-builder'], { cwd: `${CLONE}/apps/web` });
    row.unit = { exit: u.status, red: u.status ? fails(u.stdout + u.stderr) : [], count: (u.stdout.match(/Tests\s+[^\n]+/) ?? [''])[0].trim() };
    const b = sh('npm', ['run', 'build', '-w', '@poke-life/web']);
    if (b.status) row.e2e = { exit: `build ${b.status}`, red: fails(b.stdout + b.stderr) };
    else {
      const r = sh('npx', ['playwright', 'test', 'e2e/ai-suggest.spec.ts']);
      row.e2e = { exit: r.status, red: r.status ? fails(r.stdout + r.stderr) : [], passed: (r.stdout.match(/\d+ passed/) ?? [''])[0] };
    }
  } finally {
    execFileSync('git', ['checkout', '--', PANEL], { cwd: CLONE });
  }
  row.verdict = row.unit.exit !== 0 || row.e2e.exit !== 0 ? 'KILLED' : 'SURVIVED';
  appendFileSync(LOG, `${JSON.stringify(row)}\n`);
  console.log(JSON.stringify(row));
}
console.log('git status after:', JSON.stringify(execFileSync('git', ['status', '--short'], { cwd: CLONE, encoding: 'utf8' })));
