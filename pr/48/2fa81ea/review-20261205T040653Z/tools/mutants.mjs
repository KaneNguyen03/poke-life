import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const [clone, which] = process.argv.slice(2);
const target = `${clone}/scripts/qa/eval-results.mjs`;
const original = readFileSync(target, 'utf8');

const MUTANTS = [
  ['M1 event manual may keep source',
    "if (file.event === 'manual') return ACTIONS_ONLY.every((key) => !(key in file));",
    "if (file.event === 'manual') return ['run', 'attempt', 'pull_requests'].every((key) => !(key in file));"],
  ['M2 metrics: null accepted',
    "for (const key of ['metrics', 'subject']) if (key in file && !isObject(file[key])) return false;",
    "for (const key of ['metrics', 'subject']) if (key in file && file[key] !== null && !isObject(file[key])) return false;"],
  ['M3 allure_report pattern without its $ anchor',
    'const ALLURE_REPORT = /^[a-z0-9-]+ report [0-9]+$/;',
    'const ALLURE_REPORT = /^[a-z0-9-]+ report [0-9]+/;'],
  ['M4 ref from the raw file (artifact) instead of meta.json branch',
    'ref: meta.branch,',
    "ref: raw.ref ?? 'main',"],
  ['M5 tier defaults from the artifact name when the raw file has none',
    'if (raw.tier !== tier)',
    'if ((raw.tier ?? tier) !== tier)'],
  ['M6 a CHANGED row counts as caught',
    "outcome: rows.every((r) => r.result === 'CAUGHT') ? 'passed' : 'failed',",
    "outcome: rows.every((r) => r.result === 'CAUGHT' || r.result === 'CHANGED') ? 'passed' : 'failed',"],
  ['M7 folder name from the artifact commit',
    "const scored = [];",
    "const scored = []; const artSha = (() => { for (const a of Object.keys(TIER_OF_ARTIFACT)) { try { return JSON.parse(readFileSync(join(runDir, 'reports', a, 'results.json'), 'utf8')).commit; } catch {} } return meta.sha; })(); const folder2 = folder.replace(/[0-9a-f]{7}$/, String(artSha).slice(0, 7));"],
  ['M8 workflow filter dropped (a CI run is scored)',
    'if (meta.workflow !== PLANTED_WORKFLOW) return [];',
    ''],
  ['M9 write each tier before scoring the next',
    "    scored.push({ dest: `evals/${file.suite}/${folder}`, file });",
    "    scored.push({ dest: `evals/${file.suite}/${folder}`, file }); mkdirSync(join(process.argv[4], `evals/${file.suite}/${folder}`), { recursive: true }); writeFileSync(join(process.argv[4], `evals/${file.suite}/${folder}`, 'results.json'), JSON.stringify(file));"],
  ['M10 a refusal exits 0',
    '    process.exit(1);\n  }\n  for',
    '    process.exit(0);\n  }\n  for'],
  ['M11 outcome ids may repeat',
    '|| ids.has(o.id)) return false;',
    ') return false;'],
  ['M12 started any string',
    "if (typeof file.started !== 'string' || !UTC_SECOND.test(file.started)) return false;",
    "if (typeof file.started !== 'string') return false;"],
  ['M13 ref may be empty or missing',
    "if (typeof file.ref !== 'string' || file.ref === '') return false;",
    ''],
  ['M14 detail may be missing',
    "if (typeof o.detail !== 'string') return false;",
    ''],
  ['M15 detail cut at 401 code points',
    'const DETAIL_TEXT_LIMIT = 400;',
    'const DETAIL_TEXT_LIMIT = 401;'],
  ['M16 event pattern unchecked',
    "if (typeof file.event !== 'string' || !EVENT.test(file.event)) return false;",
    "if (typeof file.event !== 'string') return false;"],
  ['M17 shape A without pull_requests accepted',
    'Array.isArray(file.pull_requests) &&\n    file.pull_requests.every(isPositive) &&',
    "(!('pull_requests' in file) || (Array.isArray(file.pull_requests) && file.pull_requests.every(isPositive))) &&"],
  ['M18 source pattern dropped',
    "typeof file.source === 'string' &&\n    SOURCE.test(file.source) &&\n    !file.source.includes('..')",
    "typeof file.source === 'string'"],
  ['M19 detail uses the last row text, not the first',
    'const text = firstCodePoints(textOf(rows[0]), DETAIL_TEXT_LIMIT);',
    'const text = firstCodePoints(textOf(rows[rows.length - 1]), DETAIL_TEXT_LIMIT);'],
  ['M20 detail results not distinct (every row result joined)',
    "const results = [...new Set(rows.map((r) => r.result))].join('+');",
    "const results = rows.map((r) => r.result).join('+');"],
  ['M21 cut counts UTF-16 units, not code points',
    "const firstCodePoints = (text, n) => [...text].slice(0, n).join('');",
    'const firstCodePoints = (text, n) => text.slice(0, n);'],
  ['M22 commit upper-case hex accepted',
    'const COMMIT = /^[0-9a-f]{40}$/;',
    'const COMMIT = /^[0-9a-fA-F]{40}$/;'],
  ['M23 the CLI does not run the stored-file check',
    '    if (!isValidResults(file))\n      throw',
    '    if (false)\n      throw'],
  ['M24 run 0 accepted (count, not positive)',
    '    isPositive(file.run) &&',
    '    isCount(file.run) &&'],
];

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: clone, maxBuffer: 1 << 26, ...opts });
  return r;
}

const list = which ? MUTANTS.filter((m) => m[0].split(' ')[0] === which) : MUTANTS;
for (const [name, from, to] of list) {
  if (!original.includes(from)) {
    console.log(`${name}: NOT APPLIED (pattern not found)`);
    continue;
  }
  let mutated = original.replace(from, to);
  if (name.startsWith('M7')) mutated = mutated.replace('scored.push({ dest: `evals/${file.suite}/${folder}`, file });', 'scored.push({ dest: `evals/${file.suite}/${folder2}`, file });');
  writeFileSync(target, mutated);
  try {
    const u = run(process.execPath, ['scripts/qa/eval-results.test.mjs']);
    const fails = (u.stdout.match(/^FAIL .*/gm) || []).map((l) => l.slice(5));
    const last = u.stdout.trim().split('\n').pop();
    console.log(`${name}`);
    console.log(`  unit: exit ${u.status}; ${last}${u.stderr ? ' stderr: ' + u.stderr.split('\n')[0] : ''}`);
    for (const f of fails.slice(0, 4)) console.log(`    FAIL ${f}`);
    if (fails.length > 4) console.log(`    ... ${fails.length - 4} more`);
  } finally {
    writeFileSync(target, original);
  }
}
const diff = run('git', ['diff', '--stat']);
console.log(`restored; git diff --stat: [${diff.stdout.trim()}]`);
