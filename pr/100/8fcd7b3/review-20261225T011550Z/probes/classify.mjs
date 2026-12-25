import { readFileSync } from 'node:fs';

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
// Expected object, pretty-printed: lines 1-2 "Object {" and "committed": Array [, 3-6 the committed
// record, 7 "],", 8 "painted": Array [, 9-20 the three painted records, then closers.
function reads(message) {
  const lines = strip(message).split('\n');
  const failed = new Set();
  let exp = null;
  for (const raw of lines) {
    const line = raw.replace(/^ {4}/, '');
    const h = /^@@ -(\d+),\d+ \+\d+,\d+ @@/.exec(line);
    if (h) {
      exp = Number(h[1]);
      continue;
    }
    if (exp === null) continue;
    if (line.startsWith('- Expected') || line.startsWith('+ Received')) continue;
    const section = (n) => (n <= 7 ? 'committed' : 'painted');
    if (line.startsWith('-')) {
      failed.add(section(exp));
      exp += 1;
    } else if (line.startsWith('+')) failed.add(section(exp));
    else if (line.startsWith('  ')) exp += 1;
    else if (line.trim() === '') exp = exp; // blank between hunk and code frame
    if (/^\s*\d+ \|/.test(line) || /^\s*> \d+ \|/.test(line)) break;
  }
  if (failed.size === 0) {
    const first = strip(message).split('\n').find((l) => l.trim() !== '') ?? '';
    return `other: ${first.trim().slice(0, 120)}`;
  }
  return [...failed].sort().join('+');
}

const rows = [];
for (const file of process.argv.slice(2)) {
  const report = JSON.parse(readFileSync(file, 'utf8'));
  const walk = (suite) => {
    for (const s of suite.suites ?? []) walk(s);
    for (const spec of suite.specs ?? [])
      for (const t of spec.tests)
        for (const r of t.results) {
          const which = /vi chosen/.test(spec.title) ? 'vi' : 'en';
          rows.push({
            file: file.split('/').pop(),
            which,
            repeat: t.repeatEachIndex ?? 0,
            retry: r.retry,
            status: r.status,
            ms: r.duration,
            reads: r.status === 'passed' ? '' : reads(r.error?.message ?? r.errors?.[0]?.message ?? ''),
          });
        }
  };
  for (const s of report.suites) walk(s);
}
for (const r of rows)
  console.log(`${r.file} ${r.which} repeat=${r.repeat} attempt=${r.retry + 1} ${r.status} ${r.ms}ms ${r.reads}`);
const by = {};
for (const r of rows) {
  const k = `${r.which} ${r.status}${r.reads ? ` (${r.reads})` : ''}`;
  by[k] = (by[k] ?? 0) + 1;
}
console.log('SUMMARY', JSON.stringify(by), 'slowest', Math.max(...rows.map((r) => r.ms)), 'ms');
