import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/out/mutants.jsonl';
const NOAI = '<scratch>/work/noai.sh';
const PANEL = 'apps/web/src/features/ai-suggest/SuggestPanel.tsx';
const PAGE = 'apps/web/src/features/bowl-builder/BowlBuilderPage.tsx';

const MUTANTS = {
  Q1: { why: 'card kcal computed from the target, not the response', file: PANEL, from: '{formatKcal(suggestion.kcal, locale)}', to: '{formatKcal(answer.kind === \'answered\' ? answer.targetKcal : 0, locale)}', run: ['unit', 'e2e'] },
  Q2: { why: '"Use this bowl" loads the first card whatever was pressed', file: PANEL, from: 'onUse(suggestion.items);', to: 'onUse(cards[0]?.items ?? suggestion.items);', run: ['unit', 'e2e'] },
  Q3: { why: 'card price shows the kcal number', file: PANEL, from: '{formatVnd(suggestion.priceVnd, locale)}', to: '{formatVnd(suggestion.kcal * 150, locale)}', run: ['unit'] },
  Q4: { why: 'the diet chips are not sent', file: PANEL, from: 'void ask(client, { targetKcal, diet: [...diet], locale })', to: 'void ask(client, { targetKcal, diet: [], locale })', run: ['unit', 'e2e'] },
  Q5: { why: 'the locale is not sent (always en)', file: PANEL, from: 'void ask(client, { targetKcal, diet: [...diet], locale })', to: "void ask(client, { targetKcal, diet: [...diet], locale: 'en' })", run: ['unit', 'e2e'] },
  Q6: { why: 'the double-press guard is removed', file: PANEL, from: "if (answer.kind === 'loading') return;\n", to: '', run: ['unit', 'e2e'] },
  Q7: { why: 'a language switch asks again by itself', file: PANEL, from: '  const [answer, setAnswer] = useState<Answer>({ kind: \'none\' });\n', to: "  const [answer, setAnswer] = useState<Answer>({ kind: 'none' });\n  useEffect(() => {\n    if (answer.kind === 'answered') void ask(client, { targetKcal, diet: [...diet], locale }).then(setAnswer);\n  }, [locale]);\n", run: ['unit', 'e2e'] },
  Q8: { why: 'a network failure is retried once', file: PANEL, from: '  } catch (error) {\n    return {', to: '  } catch (error) {\n    if (!(error instanceof ApiError)) return ask(client, request);\n    return {', run: ['unit', 'e2e'] },
  Q9: { why: 'the target is not sent (always 600)', file: PANEL, from: 'void ask(client, { targetKcal, diet: [...diet], locale })', to: 'void ask(client, { targetKcal: FIRST_TARGET_KCAL, diet: [...diet], locale })', run: ['e2e'] },
  Q10: { why: 'the builder never says it is building (no replace warning)', file: PAGE, from: 'building={selection.length > 0}', to: 'building={false}', run: ['unit', 'e2e'] },
  Q11: { why: '"Use this bowl" appends to the bowl being built', file: PAGE, from: "dispatch({ type: 'load', selection: items });", to: "dispatch({ type: 'load', selection: [...selection, ...items] });", run: ['unit', 'e2e'] },
  Q12: { why: '"Use this bowl" loads every portion as 1', file: PAGE, from: "dispatch({ type: 'load', selection: items });", to: "dispatch({ type: 'load', selection: items.map((item) => ({ ...item, portions: 1 })) });", run: ['unit', 'e2e'] },
  Q13: { why: 'cards stay on screen while the panel is closed', file: PANEL, from: '{open && cards.length > 0 ? (', to: '{cards.length > 0 ? (', run: ['unit', 'e2e'] },
  Q14: { why: 'the fallback badge styled as an error', file: PANEL, from: 'className={slotBadgeClass}', to: 'className={`${slotBadgeClass} bg-danger-soft text-danger`}', run: ['unit'] },
  Q15: { why: 'slider minimum 325', file: PANEL, from: 'min={MIN_TARGET_KCAL}', to: 'min={MIN_TARGET_KCAL + 25}', run: ['unit'] },
  Q16: { why: 'aria-describedby dropped from "Use this bowl"', file: PANEL, from: 'aria-describedby={building ? noteId : undefined}', to: '', run: ['unit', 'e2e'] },
  Q17: { why: 'the empty answer shown as an error', file: PANEL, from: ": { text: t('ai.empty', { kcal: formatKcal(answer.targetKcal, locale) }), look: QUIET_LINE }", to: ": { text: t('errors.generic'), look: ERROR_LINE }", run: ['unit'] },
  Q18: { why: 'signed-out visitors see nothing', file: PANEL, from: "if (session.status === 'signed-out') return <SignedOutPanel />;", to: "if (session.status === 'signed-out') return null;", run: ['unit', 'e2e'] },
};

const sh = (cmd, args, opts = {}) => spawnSync(NOAI, [cmd, ...args], { cwd: CLONE, encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
const firstFail = (out) => (out.match(/(?:FAIL|✘|×|✗)\s+[^\n]{0,180}/) ?? out.match(/\d+\) [^\n]{0,180}/) ?? [''])[0].trim();

const only = process.argv.slice(2);
for (const [id, m] of Object.entries(MUTANTS)) {
  if (only.length && !only.includes(id)) continue;
  const path = `${CLONE}/${m.file}`;
  const src = readFileSync(path, 'utf8');
  if (!src.includes(m.from)) { appendFileSync(LOG, `${JSON.stringify({ id, error: 'pattern not found' })}\n`); console.log(id, 'pattern not found'); continue; }
  writeFileSync(path, src.replace(m.from, m.to));
  const row = { id, why: m.why, file: m.file };
  try {
    if (m.run.includes('unit')) {
      const r = sh('npx', ['vitest', 'run', 'src/features/ai-suggest', 'src/features/bowl-builder'], { cwd: `${CLONE}/apps/web` });
      row.unit = { exit: r.status, catch: r.status ? firstFail(r.stdout + r.stderr) : (r.stdout.match(/Tests\s+\d+ passed[^\n]*/) ?? [''])[0] };
    }
    if (m.run.includes('e2e')) {
      const b = sh('npm', ['run', 'build', '-w', '@poke-life/web']);
      if (b.status) row.e2e = { exit: `build ${b.status}`, catch: firstFail(b.stdout + b.stderr) };
      else {
        const r = sh('npx', ['playwright', 'test', 'e2e/ai-suggest.spec.ts']);
        row.e2e = { exit: r.status, catch: r.status ? firstFail(r.stdout + r.stderr) : (r.stdout.match(/\d+ passed[^\n]*/) ?? [''])[0] };
      }
    }
  } finally {
    execFileSync('git', ['checkout', '--', m.file], { cwd: CLONE });
  }
  row.verdict = [row.unit?.exit, row.e2e?.exit].some((e) => e !== undefined && e !== 0) ? 'KILLED' : 'SURVIVED';
  appendFileSync(LOG, `${JSON.stringify(row)}\n`);
  console.log(JSON.stringify(row));
}
const status = execFileSync('git', ['status', '--short'], { cwd: CLONE, encoding: 'utf8' });
console.log('git status after:', JSON.stringify(status));
