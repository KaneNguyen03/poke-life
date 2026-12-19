import { readFileSync } from 'node:fs';

const [, , caseFile, mainCaseFile, logFile] = process.argv;
const head = JSON.parse(readFileSync(caseFile, 'utf8')).check.catches;
const main = JSON.parse(readFileSync(mainCaseFile, 'utf8')).check.catches;
const log = readFileSync(logFile, 'utf8');
const judge = (src, out) => {
  const re = new RegExp(src, 'im');
  const matched = re.test(out);
  const evidence = out.split('\n').find((l) => re.test(l))?.trim().slice(0, 200) ?? '';
  return { matched, evidence };
};
const lines = log.split('\n');
const errIdx = lines.map((l, i) => (/error\s+(Module "|src\/common may not)/.test(l) ? i : -1)).filter((i) => i >= 0);
const name = (l) => l.match(/Module "([^"]+)"/)?.[1] ?? 'src/common';
const cut = (drop) => lines.filter((_, i) => !drop.includes(i)).join('\n');
const cutWithHeader = (drop) => lines.filter((_, i) => !drop.includes(i) && !drop.includes(i + 1)).join('\n');

const W6 = head.replace('|(?<![\\s\\S])', '|').replace(/\(\?!\[\\s\\S\]\)$/, '');
const W8 = head
  .replace('(?=[\\s\\S]*error\\s+Module "payments"', '(?:[\\s\\S]*error\\s+Module "payments"')
  .replace(/(Module "payments" may not import module "users" \\\(design §6\\\.6\\\)\\s\+poke\/module-boundaries\))/, '$1?');
const variants = { main, head, W6_widened: W6, W8_payments_optional: W8 };

console.log(`real lint log: ${lines.length} lines, ${errIdx.length} module-boundaries error lines`);
for (const [k, src] of Object.entries(variants)) {
  const full = judge(src, log);
  console.log(`\n[${k}] full log: ${full.matched ? 'CAUGHT' : 'not matched'}; evidence: ${full.evidence || '(empty)'}`);
  let caughtCut = [];
  for (const i of errIdx) {
    const a = judge(src, cut([i])).matched;
    const b = judge(src, cutWithHeader([i])).matched;
    if (a || b) caughtCut.push(name(lines[i]));
  }
  console.log(`[${k}] one of the ${errIdx.length} lines cut (alone, and with its file header): still CAUGHT for ${caughtCut.length} of ${errIdx.length}${caughtCut.length ? ': ' + caughtCut.join(', ') : ''}`);
  const onlyCommon = errIdx.filter((i) => name(lines[i]) !== 'src/common');
  console.log(`[${k}] all ten module-folder lines cut, src/common line kept (multi-line output): ${judge(src, cutWithHeader(onlyCommon)).matched ? 'CAUGHT' : 'not matched'}`);
}

const commonLine = lines[errIdx.find((i) => name(lines[i]) === 'src/common')];
const probes = {
  'the src/common line alone, as printed': commonLine,
  'the same line trimmed': commonLine.trim(),
  'the line plus a trailing newline': commonLine + '\n',
  'the line preceded by a newline': '\n' + commonLine,
  'npm header + the line': '> @poke-life/api@0.0.0 lint\n' + commonLine,
  'the line + summary': commonLine + '\n✖ 1 problem (1 error, 0 warnings)',
  'one line, the error split by spaces only': 'x error   src/common may not import a module ("orders")   poke/module-boundaries y',
  'the error with newlines inside its \\s+ gaps': 'error\nsrc/common may not import a module ("orders")\npoke/module-boundaries',
  'a module line alone': lines[errIdx.find((i) => name(lines[i]) === 'payments')],
  'src/common importing another module, alone': commonLine.replace('"orders"', '"users"'),
};
console.log('\nwhole-text branch probes (head catches):');
for (const [k, v] of Object.entries(probes)) console.log(`  ${judge(head, v).matched ? 'MATCH   ' : 'no match'}  ${k}`);
