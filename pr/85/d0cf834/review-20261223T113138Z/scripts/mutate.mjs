import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/out/mutants.jsonl';
const NOAI = '<scratch>/work/noai.sh';
const PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx';
const ASK_CALL = 'void ask(client, { targetKcal, diet, locale }).then((next) => {';

const MUTANTS = {
  Q2: { why: '"Use this bowl" loads the first card whatever was pressed', from: 'onUse(suggestion.items);', to: 'onUse(cards[0]?.items ?? suggestion.items);' },
  Q4: { why: 'the diet chips are not sent', from: ASK_CALL, to: 'void ask(client, { targetKcal, diet: [], locale }).then((next) => {' },
  Q5: { why: 'the locale is not sent (always en)', from: ASK_CALL, to: "void ask(client, { targetKcal, diet, locale: 'en' }).then((next) => {" },
  Q6: { why: 'the double-press guard removed', from: '        if (asking.current) return;\n', to: '' },
  Q7: { why: 'a language switch asks again by itself', from: '  const asking = useRef(false);\n', to: "  const asking = useRef(false);\n  useEffect(() => {\n    if (answer.kind === 'answered') void ask(client, { targetKcal, diet, locale }).then(setAnswer);\n  }, [locale]);\n" },
  Q8: { why: 'a network failure is retried once', from: '  } catch (error) {\n    return {', to: '  } catch (error) {\n    if (!(error instanceof ApiError)) return ask(client, asked);\n    return {' },
  N8: { why: 'the ref guard replaced by the old render-closure guard', from: '        if (asking.current) return;\n', to: "        if (answer.kind === 'loading') return;\n" },
  Q19: { why: 'the card drops "×n" for more than one portion', from: "{portions > 1 ? ` ×${String(portions)}` : ''}", to: "{''}" },
  Q20: { why: 'every card draws the first card\'s items', from: '{suggestion.items.map(({ ingredientId, portions }) => {', to: '{(cards[0] ?? suggestion).items.map(({ ingredientId, portions }) => {' },
  Q21: { why: 'a changed diet does not take the cards away', from: '    (latest.asked.targetKcal !== targetKcal ||\n      latest.asked.diet.length !== diet.length ||\n      diet.some((choice) => !latest.asked.diet.includes(choice)))', to: '    latest.asked.targetKcal !== targetKcal' },
  Q22: { why: 'a changed target does not take the cards away', from: '    (latest.asked.targetKcal !== targetKcal ||\n      latest.asked.diet.length', to: '    (false ||\n      latest.asked.diet.length' },
  Q23: { why: 'the cards carry the page\'s lang, not the asked one', from: '<h3 lang={askedIn}', to: '<h3 lang={locale}' },
  Q24: { why: 'the guard is never reopened after an answer', from: '          asking.current = false;\n', to: '' },
  Q25: { why: 'no line after a language switch', from: '{cards.length > 0 && askedIn !== locale ? (', to: '{false ? (' },
  Q26: { why: 'a fallback card keeps its reason', from: '{fallback ? null : (', to: '{false ? null : (' },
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
    row.unit = { exit: u.status, red: u.status ? fails(u.stdout + u.stderr) : [] };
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
