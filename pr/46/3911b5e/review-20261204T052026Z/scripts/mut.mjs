import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';
const clone = '/tmp/tmp.Lr3KYqM6On/clone';
const out = '/tmp/tmp.Lr3KYqM6On/logs/mutants';
mkdirSync(out, { recursive: true });
const list = JSON.parse(readFileSync('/tmp/tmp.Lr3KYqM6On/mutants.json', 'utf8'));
const only = process.argv.slice(2);
for (const m of list) {
  if (only.length && !only.includes(m.id)) continue;
  while (Number(readFileSync('/proc/loadavg', 'utf8').split(' ')[0]) > 4) execSync('sleep 15');
  let ok = true;
  for (const [file, from, to] of m.edits) {
    const p = `${clone}/${file}`; const s = readFileSync(p, 'utf8');
    const n = s.split(from).length - 1;
    if (n !== 1) { ok = false; appendFileSync(`${out}/summary.tsv`, `${m.id}\tNOT APPLIED (${n} matches in ${file})\n`); break; }
    writeFileSync(p, s.replace(from, to));
  }
  if (ok) {
    const diff = execSync(`git -C ${clone} diff`, { encoding: 'utf8' });
    const load = readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
    const r = spawnSync('bash', ['-c', `cd ${clone}/apps/api && ${m.cmd}`], { encoding: 'utf8', maxBuffer: 1 << 27, timeout: 1_200_000 });
    const clean = ((r.stdout ?? '') + (r.stderr ?? '')).replace(/\x1b\[[0-9;]*m/g, '');
    writeFileSync(`${out}/${m.id}.log`, `# ${m.id}: ${m.what}\n# load at start ${load}\n# cmd: ${m.cmd}\n# exit ${r.status}\n${diff}\n----- output -----\n${clean}`);
    const failed = [...new Set([...clean.matchAll(/(?:FAIL|×)\s+.*?>\s(.+)$/gm)].map((x) => x[1].trim()))].slice(0, 3).join(' || ');
    const tallies = [...clean.matchAll(/Tests\s+(.*)$/gm)].map((x) => x[1].trim()).join(' ; ');
    appendFileSync(`${out}/summary.tsv`, `${m.id}\t${r.status === 0 ? 'SURVIVED' : `KILLED (exit ${r.status})`}\t${failed}\t${tallies}\t${m.what}\n`);
    console.log(m.id, r.status);
  }
  execSync(`git -C ${clone} checkout -- .`);
}
