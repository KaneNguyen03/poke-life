import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { execSync, spawnSync } from 'node:child_process';

const clone = '/tmp/tmp.sN95cKdYOH/clone';
const out = '/tmp/tmp.sN95cKdYOH/logs/mutants';
const list = JSON.parse(readFileSync('/tmp/tmp.sN95cKdYOH/mutants.json', 'utf8'));
const only = process.argv.slice(2);
execSync(`mkdir -p ${out}`);

const UNIT = 'npx vitest run --project unit';
const INT = 'npx vitest run --project int';
const cmds = { unit: UNIT, int: INT };

function load() {
  return Number(readFileSync('/proc/loadavg', 'utf8').split(' ')[0]);
}

for (const m of list) {
  if (only.length && !only.includes(m.id)) continue;
  while (load() > 4) execSync('sleep 15');
  const edits = m.edits ?? [{ file: m.file, from: m.from, to: m.to }];
  const touched = [];
  let applied = true;
  for (const e of edits) {
    const path = `${clone}/${e.file}`;
    const src = readFileSync(path, 'utf8');
    const n = src.split(e.from).length - 1;
    if (n !== 1) {
      appendFileSync(`${out}/summary.tsv`, `${m.id}\tNOT APPLIED (${n} matches in ${e.file})\n`);
      applied = false;
      break;
    }
    writeFileSync(path, src.replace(e.from, e.to));
    touched.push(e.file);
  }
  let result = 'not applied';
  if (applied) {
    const diff = execSync(`git -C ${clone} diff`, { encoding: 'utf8' });
    const startLoad = load();
    const cmd = m.cmd.replace(/^(unit|int) /, (_, k) => `${cmds[k]} `);
    const r = spawnSync('bash', ['-lc', `cd ${clone}/${m.cwd ?? 'apps/api'} && ${cmd}`], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 900_000,
    });
    const output = (r.stdout ?? '') + (r.stderr ?? '');
    const clean = output.replace(/\x1b\[[0-9;]*m/g, '');
    writeFileSync(
      `${out}/${m.id}.log`,
      `# ${m.id}: ${m.what}\n# load at start ${startLoad}\n# cmd: ${cmd}\n# exit ${r.status}\n${diff}\n----- output -----\n${clean}`,
    );
    const failed = [...clean.matchAll(/(?:FAIL|×)\s+.*?>\s(.+)$/gm)].map((x) => x[1].trim());
    const tally = (clean.match(/Tests\s+.*$/m) ?? [''])[0].trim();
    const caughtBy = [...new Set(failed)].slice(0, 3).join(' || ');
    result = r.status === 0 ? `SURVIVED\t${tally}` : `KILLED (exit ${r.status})\t${tally}\t${caughtBy || clean.split('\n').filter((l) => /error|Error/.test(l)).slice(0, 2).join(' | ')}`;
  }
  execSync(`git -C ${clone} checkout -- ${touched.map((f) => `'${f}'`).join(' ') || '.'}`);
  const dirty = execSync(`git -C ${clone} status --porcelain --untracked-files=no`, { encoding: 'utf8' }).trim();
  appendFileSync(`${out}/summary.tsv`, `${m.id}\t${result}\t${m.what}${dirty ? `\tDIRTY: ${dirty}` : ''}\n`);
  console.log(`${m.id}\t${result.split('\t')[0]}`);
}
