import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, listFile] = process.argv.slice(2);
const list = JSON.parse(readFileSync(listFile, 'utf8'));
const selftest = () =>
  spawnSync(process.execPath, [join(clone, 'evals/review/score.test.mjs')], { cwd: clone, encoding: 'utf8' });
let red = 0;
for (const m of list) {
  const file = join(clone, m.file);
  const before = readFileSync(file, 'utf8');
  const edits = m.edits ?? [{ from: m.from, to: m.to }];
  const bad = edits.find((e) => before.split(e.from).length - 1 !== 1);
  if (bad) {
    console.log(`SKIP ${m.id}: a pattern is not found exactly once in ${m.file}`);
    continue;
  }
  writeFileSync(file, edits.reduce((t, e) => t.replace(e.from, e.to), before));
  const r = selftest();
  writeFileSync(file, before);
  const out = r.stdout + r.stderr;
  const summary = out.match(/review scorer and cases: (\d+\/\d+) passed/)?.[1] ?? 'no summary (crashed)';
  const firstFail = out.split('\n').find((l) => l.startsWith('FAIL ')) ?? out.split('\n').find((l) => /Error|Refused/.test(l)) ?? '';
  const status = r.status === 0 ? 'SURVIVED' : 'KILLED';
  if (r.status !== 0) red++;
  console.log(`${status} ${m.id} (exit ${r.status}, ${summary}): ${m.what}${r.status ? ` | ${firstFail.slice(0, 160)}` : ''}`);
}
const clean = spawnSync('git', ['-C', clone, 'status', '--short'], { encoding: 'utf8' }).stdout.trim();
console.log(`${red}/${list.length} turned the self-test red; working tree ${clean ? `NOT clean: ${clean}` : 'clean'}`);
