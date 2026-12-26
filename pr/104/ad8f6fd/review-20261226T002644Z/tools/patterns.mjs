import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = process.argv[2], logs = process.argv[3];
const titles = {};
for (const f of ['deploy', 'restore', 'backup', 'job']) titles[f] = JSON.parse(readFileSync(`${logs}/titles-${f}.json`, 'utf8'));
const cases = readdirSync(`${root}/evals/planted/cases`).filter(d => existsSync(`${root}/evals/planted/cases/${d}/case.json`)).map(d => JSON.parse(readFileSync(`${root}/evals/planted/cases/${d}/case.json`, 'utf8')));
let bad = 0;
for (const c of cases) {
  const m = /--test-name-pattern="([^"]*)" infra\/test\/(\w+)\.test\.mjs/.exec(c.check.command);
  if (!m) continue;
  const [, pat, file] = m;
  const re = new RegExp(pat);
  const list = titles[file];
  const descs = list.filter(x => x.kind === 'describe');
  const sel = list.filter(x => x.kind === 'test').filter(t => {
    if (re.test(t.name) || re.test(t.full)) return true;
    const parents = descs.filter(d => t.full.startsWith(d.full + ' ') && d.depth < t.depth);
    return parents.some(d => re.test(d.name) || re.test(d.full));
  });
  const cre = new RegExp(c.check.catches, 'im');
  const catchHits = list.filter(x => cre.test(`  ✖ ${x.name} (12ms)`)).map(x => x.name);
  const special = /[\\^$*+?()[\]{}|]/.test(pat);
  const ok = sel.length === 1 && catchHits.length === 1 && catchHits[0] === sel[0].name;
  if (!ok) bad++;
  console.log(`${ok ? 'OK ' : 'BAD'} ${c.id} [${file}] selects=${sel.length} catchesMatch=${catchHits.length} specialChars=${special}${sel.length !== 1 ? ' :: ' + sel.map(s => s.full).join(' || ') : ''}`);
}
for (const [f, list] of Object.entries(titles)) {
  const t = list.filter(x => x.kind === 'test');
  for (const a of t) {
    if (/[\\^$*+?()[\]{}|]/.test(a.name)) console.log(`special-char title [${f}]: ${a.name}`);
    for (const b of t) if (a !== b && b.name.includes(a.name)) console.log(`title contained in another [${f}]: "${a.name}" in "${b.name}"`);
  }
  const names = t.map(x => x.name); const dup = names.filter((n, i) => names.indexOf(n) !== i);
  if (dup.length) console.log(`duplicate titles [${f}]: ${dup}`);
}
console.log('bad', bad);
