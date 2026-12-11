import { readFileSync } from 'node:fs';
const { MUTANTS } = await import('<scratch>/tools/mutants.mjs');
const P51 = {
  K1: 'the database armed before the load wait', K2: 'TERM leaving the suite running', K3: 'the database left behind',
  K4: 'an interrupt leaving the load wait running', D1: 'destroy before stop_children', O3: '`until` made a fixed 1 s sleep',
  O11: 'the `date` line back', O14: 'the load gate waits for `host busy`, with K4', M8: "`until`'s error without its description",
  M10: '`stopStub` checks the wrong path', PA: '`cleanup()` without the group stop', PB: '`cleanup()` without the stub stop',
  PC: '`cleanup()` with the stops after the `rmSync`', PD: 'the group stop skipped only in the hung `db:reset` run',
};
const rows = readFileSync('<scratch>/out/mutants/summary.txt', 'utf8').trim().split('\n').map((l) => l.split('\t'));
const clean = (s) => s.replace(/\|/g, '\\|').replace(/`/g, "'");
const group = (id) => /^Z/.test(id) ? 'new' : /^Y/.test(id) ? 'second' : (/^(A\d|X\d|N10)/.test(id) ? 'first' : 'p51');
const out = { p51: [], first: [], second: [], new: [] };
for (const [id, kind, , verdict, info, detail] of rows) {
  if (id === 'none' || id === 'noneqa') continue;
  const desc = P51[id] ?? MUTANTS[id]?.[0] ?? id;
  const [counts = '', lines = ''] = detail.split(' | ');
  let by;
  if (verdict === 'survived') by = `**survived** (${clean(counts.replace(/^.*?(\d+\/\d+ passed).*$/, '$1') || 'exit 0')})`;
  else if (kind === 'allure') {
    const cases = [...new Set(lines.split(';').filter((x) => x.startsWith('✖ ') && !x.startsWith('✖ failing')).map((x) => x.replace(/^✖ /, '').replace(/ \([0-9.]+ms\)$/, '').slice(0, 60)))];
    by = `caught: ${cases.map((c) => `"${clean(c)}"`).join(', ')}`;
  } else {
    const fails = [...new Set(lines.split(';').filter((x) => x.startsWith('FAIL ')).map((x) => x.replace(/^FAIL /, '').replace(/ \(got .*$/, '').slice(0, 75)))];
    by = `caught: ${fails.slice(0, 2).map((c) => `"${clean(c)}"`).join(', ')}${fails.length > 2 ? ` and ${fails.length - 2} more` : ''}`;
  }
  out[group(id)].push(`| ${id} | ${clean(desc)} | ${by} |`);
}
const head = '| Mutant | Change | Result |\n| --- | --- | --- |\n';
console.log(`#51's reviews:\n\n${head}${out.p51.join("\n")}\n\nMy review of \`7783fb7\` (X8c and X9c put back e4af794's five-group mask and rule):\n\n${head}${out.first.join("\n")}\n\nMy review of \`24f75b5\` (Y4b and Y9b re-anchored on the call line):\n\n${head}${out.second.join("\n")}\n\nNew, on the lines these commits changed:\n\n${head}${out.new.join("\n")}`);
