import { readFileSync } from 'node:fs';
const { MUTANTS } = await import('/tmp/tmp.1HiEPmFnYu/tools/mutants.mjs');
const P51 = {
  K1: 'the database armed before the load wait', K2: 'TERM leaving the suite running', K3: 'the database left behind',
  K4: 'an interrupt leaving the load wait running', D1: 'destroy before stop_children', O3: '`until` made a fixed 1 s sleep',
  O11: 'the `date` line back', O14: 'the load gate waits for `host busy`, with K4', M8: "`until`'s error without its description",
  M10: '`stopStub` checks the wrong path', PA: '`cleanup()` without the group stop', PB: '`cleanup()` without the stub stop',
  PC: '`cleanup()` with the stops after the `rmSync`', PD: 'the group stop skipped only in the hung `db:reset` run',
};
const rows = readFileSync('/tmp/tmp.1HiEPmFnYu/logs/mutants/summary.txt', 'utf8').trim().split('\n').map((l) => l.split('\t'));
const clean = (s) => s.replace(/\|/g, '\\|').replace(/`/g, "'");
const own = new Set(Object.keys(MUTANTS).filter((k) => /^(X|A|N10)/.test(k)));
const out = { p51: [], own: [] };
for (const [id, kind, , verdict, , detail] of rows) {
  if (id === 'none' || id === 'noneqa') continue;
  const desc = P51[id] ?? MUTANTS[id]?.[0] ?? id;
  const [, lines = ''] = detail.split(' | ');
  let by;
  if (verdict === 'survived') by = '**survived**';
  else if (kind === 'allure') {
    const cases = [...new Set(lines.split(';').filter((x) => x.startsWith('✖ ') && !x.startsWith('✖ failing')).map((x) => x.replace(/^✖ /, '').replace(/ \([0-9.]+ms\)$/, '').slice(0, 70)))];
    const why = lines.split(';').find((x) => /^\s+(AssertionError|Error)/.test(x))?.trim().replace(/still running: [0-9,]+/, 'still running: <pids>').replace(/stop [0-9]+ is before/, 'stop <t> is before').slice(0, 110);
    by = `caught: ${cases.map((c) => `"${clean(c)}"`).join(', ')}${why ? ` (${clean(why)})` : ''}`;
  } else {
    const fails = [...new Set(lines.split(';').filter((x) => x.startsWith('FAIL ')).map((x) => x.replace(/^FAIL /, '').replace(/ \(got .*$/, '').slice(0, 80)))];
    by = `caught: ${fails.slice(0, 3).map((c) => `"${clean(c)}"`).join(', ')}${fails.length > 3 ? ` and ${fails.length - 3} more` : ''}`;
  }
  (own.has(id) ? out.own : out.p51).push(`| ${id} | ${clean(desc)} | ${by} |`);
}
const head = '| Mutant | Change | Result |\n| --- | --- | --- |\n';
console.log(`#51's mutants:\n\n${head}${out.p51.join('\n')}\n\nMy own, on lines this PR changes:\n\n${head}${out.own.join('\n')}`);
