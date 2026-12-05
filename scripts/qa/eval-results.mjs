import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = 'usage: node scripts/qa/eval-results.mjs <run-dir> <ci-path> <evals-dir>';
const PLANTED_WORKFLOW = 'planted-defects';
const TIER_OF_ARTIFACT = {
  'planted-defects': 'pr',
  'planted-defects-v1': 'v1',
  'planted-defects-db': 'db',
};
const RUNNER_RESULTS = [
  'CAUGHT',
  'SURVIVED',
  'FAILED_OTHERWISE',
  'STALE',
  'BASELINE_FAILS',
  'MISSING',
  'CHANGED',
  'NOT_REWRITTEN',
];
const NAME = /^[a-z0-9-]+$/;
const EVENT = /^[a-z_]+$/;
const COMMIT = /^[0-9a-f]{40}$/;
const UTC_SECOND = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const ALLURE_REPORT = /^[a-z0-9-]+ report [0-9]+$/;
const SOURCE = /^ci\/\S+\/results\.json$/;
const DETAIL_TEXT_LIMIT = 400;
const ACTIONS_ONLY = ['run', 'attempt', 'pull_requests', 'source'];
const FILE_KEYS = [
  'schema',
  'suite',
  'commit',
  'event',
  'ref',
  'started',
  'cases',
  'passed',
  'failed',
  'outcomes',
  ...ACTIONS_ONLY,
  'metrics',
  'subject',
  'allure_report',
];
const OUTCOME_KEYS = ['id', 'outcome', 'detail'];

class Refused extends Error {}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isPositive = (v) => Number.isInteger(v) && v > 0;
const textOf = (row) =>
  typeof row.evidence === 'string'
    ? row.evidence
    : typeof row.detail === 'string'
      ? row.detail
      : '';
const firstCodePoints = (text, n) => [...text.toWellFormed()].slice(0, n).join('');
const onlyKeys = (o, keys) => Object.keys(o).every((key) => keys.includes(key));

export function scorePlanted(raw, meta, { artifact, source }) {
  const tier = TIER_OF_ARTIFACT[artifact];
  if (!tier) throw new Refused(`${artifact} is not a planted artifact`);
  if (!isObject(raw)) throw new Refused(`${artifact}: the file is not a JSON object`);
  if (raw.tier !== tier)
    throw new Refused(
      `${artifact}: tier ${JSON.stringify(raw.tier)} is not ${tier}, the tier its artifact name fixes`,
    );
  if (!Array.isArray(raw.results)) throw new Refused(`${artifact}: results is not an array`);
  const rowsById = new Map();
  raw.results.forEach((row, i) => {
    if (!isObject(row)) throw new Refused(`${artifact}: row ${i} is not an object`);
    if (typeof row.id !== 'string' || !NAME.test(row.id))
      throw new Refused(
        `${artifact}: row ${i} has id ${JSON.stringify(row.id)}, outside [a-z0-9-]+`,
      );
    if (!RUNNER_RESULTS.includes(row.result))
      throw new Refused(
        `${artifact}: row ${i} has result ${JSON.stringify(row.result)}, not one of the runner's`,
      );
    if (!rowsById.has(row.id)) rowsById.set(row.id, []);
    rowsById.get(row.id).push(row);
  });
  const outcomes = [...rowsById].map(([id, rows]) => {
    const results = [...new Set(rows.map((r) => r.result))].join('+');
    const text = firstCodePoints(textOf(rows[0]), DETAIL_TEXT_LIMIT);
    return {
      id,
      outcome: rows.every((r) => r.result === 'CAUGHT') ? 'passed' : 'failed',
      detail: text ? `${results} ${text}` : results,
    };
  });
  const passed = outcomes.filter((o) => o.outcome === 'passed').length;
  return {
    schema: 1,
    suite: `planted-${tier}`,
    commit: meta.sha,
    event: meta.event,
    ref: meta.branch,
    started: meta.created,
    run: meta.run,
    attempt: meta.attempt,
    pull_requests: meta.pull_requests,
    source,
    cases: outcomes.length,
    passed,
    failed: outcomes.length - passed,
    outcomes,
  };
}

export function isValidResults(file) {
  if (!isObject(file) || !onlyKeys(file, FILE_KEYS) || file.schema !== 1) return false;
  if (typeof file.suite !== 'string' || !NAME.test(file.suite)) return false;
  if (typeof file.commit !== 'string' || !COMMIT.test(file.commit)) return false;
  if (typeof file.event !== 'string' || !EVENT.test(file.event)) return false;
  if (typeof file.ref !== 'string' || file.ref === '') return false;
  if (typeof file.started !== 'string' || !UTC_SECOND.test(file.started)) return false;
  if (![file.cases, file.passed, file.failed].every(isCount)) return false;
  if (!Array.isArray(file.outcomes) || file.outcomes.length !== file.cases) return false;
  if (file.passed + file.failed !== file.cases) return false;
  const ids = new Set();
  for (const o of file.outcomes) {
    if (!isObject(o) || !onlyKeys(o, OUTCOME_KEYS)) return false;
    if (typeof o.id !== 'string' || !NAME.test(o.id) || ids.has(o.id)) return false;
    if (o.outcome !== 'passed' && o.outcome !== 'failed') return false;
    if (typeof o.detail !== 'string') return false;
    ids.add(o.id);
  }
  if (file.outcomes.filter((o) => o.outcome === 'passed').length !== file.passed) return false;
  for (const key of ['metrics', 'subject']) if (key in file && !isObject(file[key])) return false;
  if ('allure_report' in file)
    if (typeof file.allure_report !== 'string' || !ALLURE_REPORT.test(file.allure_report))
      return false;
  if (file.event === 'manual') return ACTIONS_ONLY.every((key) => !(key in file));
  return (
    isPositive(file.run) &&
    isPositive(file.attempt) &&
    Array.isArray(file.pull_requests) &&
    file.pull_requests.every(isPositive) &&
    typeof file.source === 'string' &&
    SOURCE.test(file.source) &&
    !file.source.includes('..')
  );
}

function scoreRun(runDir, ciPath) {
  const meta = JSON.parse(readFileSync(join(runDir, 'meta.json'), 'utf8'));
  if (meta.workflow !== PLANTED_WORKFLOW) return [];
  const folder = `${String(meta.created).replace(/[-:]/g, '')}-${meta.run}-${meta.attempt}-${String(meta.sha).slice(0, 7)}`;
  const scored = [];
  for (const artifact of Object.keys(TIER_OF_ARTIFACT)) {
    const rel = join('reports', artifact, 'results.json');
    if (!existsSync(join(runDir, rel))) continue;
    let raw;
    try {
      raw = JSON.parse(readFileSync(join(runDir, rel), 'utf8'));
    } catch (e) {
      throw new Refused(`${artifact}: results.json is not JSON (${e.message})`);
    }
    const file = scorePlanted(raw, meta, { artifact, source: `${ciPath}/${rel}` });
    if (!isValidResults(file))
      throw new Refused(`${artifact}: the scored file fails the schema 1 check`);
    scored.push({ dest: `evals/${file.suite}/${folder}`, file });
  }
  return scored;
}

function main() {
  const [runDir, ciPath, evalsDir] = process.argv.slice(2);
  if (!runDir || !ciPath || !evalsDir) {
    console.error(USAGE);
    process.exit(2);
  }
  let scored;
  try {
    scored = scoreRun(runDir, ciPath);
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    console.error(`eval-results: refused, no eval folder is written for this run: ${e.message}`);
    process.exit(1);
  }
  for (const { dest, file } of scored) {
    mkdirSync(join(evalsDir, dest), { recursive: true });
    writeFileSync(join(evalsDir, dest, 'results.json'), `${JSON.stringify(file, null, 2)}\n`);
    console.log(dest);
  }
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main();
