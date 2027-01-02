import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watched } from '../../evals/review/score.mjs';
import { isValidResults } from './eval-results.mjs';
import { code } from './qa-log.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
export const PAGE = 'evals/review/trend.md';
const RUN_FILE = /^evals\/review\/([^/]+)\/results\.json$/;
const RUN_ROW = /^\| `\d{4}-\d{2}-\d{2}T/;
const USAGE = 'usage: node scripts/qa/eval-trend.mjs [--check | --save]';
const WATCHED = {
  skill: 'the review skill',
  prompt: 'the prompt',
  cases: 'the cases',
  runner: 'the runner',
};

class Refused extends Error {}

const isCount = (v) => Number.isInteger(v) && v >= 0;
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isReviewRun(file) {
  if (!isValidResults(file) || file.suite !== 'review') return false;
  const { metrics: m, subject: s } = file;
  if (!isObject(m) || !isObject(s) || typeof s.model !== 'string') return false;
  if (![m.expected_blockers, m.found_blockers, m.false_blockers].every(isCount)) return false;
  if (m.found_blockers > m.expected_blockers) return false;
  return m.expected_blockers
    ? m.blocker_recall === m.found_blockers / m.expected_blockers
    : m.blocker_recall === null;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (o) => (isObject(o) ? Object.fromEntries(Object.entries(o).sort()) : o);
export const staleOf = (subject, current) =>
  Object.keys(WATCHED).filter((k) => !same(sorted(subject?.[k]), sorted(current[k])));

export function dropOf(run, previous) {
  if (run.cases === 0) return 'no cases';
  if (!previous) return '';
  const [now, before] = [run.metrics, previous.metrics];
  const why = [];
  if (now.blocker_recall !== null && before.blocker_recall !== null)
    if (now.blocker_recall < before.blocker_recall)
      why.push(`Blocker recall ${recall(now)} < ${recall(before)}`);
  if (now.false_blockers > before.false_blockers)
    why.push(`false Blockers ${now.false_blockers} > ${before.false_blockers}`);
  return why.join('; ');
}

const recall = (m) =>
  m.blocker_recall === null
    ? `${m.found_blockers}/${m.expected_blockers}`
    : `${m.found_blockers}/${m.expected_blockers} (${(m.blocker_recall * 100).toFixed(1)} %)`;

export function trendOf(files, current) {
  const runs = [];
  const failing = [];
  for (const { path, text } of files) {
    const folder = RUN_FILE.exec(path)?.[1];
    if (!folder) continue;
    let file = null;
    try {
      file = JSON.parse(text);
    } catch {}
    if (isReviewRun(file)) runs.push({ folder, ...file });
    else failing.push(path);
  }
  runs.sort((a, b) => b.started.localeCompare(a.started) || b.folder.localeCompare(a.folder));
  const drops = runs.map((run, i) => dropOf(run, runs[i + 1]));
  const stale = runs.length ? staleOf(runs[0].subject, current) : [];
  const lines = [
    '# Review eval trend',
    '',
    'Blocker recall and false Blockers of each review-eval run in `evals/review/<UTC>/` on this',
    'branch, newest first, built by `scripts/qa/eval-trend.mjs` on `main`. The pass/fail trend of',
    'test runs is in Allure, not here.',
    '',
    stale.length
      ? `**STALE**: ${stale.map((k) => WATCHED[k]).join(', ')} changed on \`main\` since the newest run. Its figures are below; a new full run needs Kane's word first (\`evals/review/README.md\`).`
      : 'Current: the review skill, the prompt, the cases and the runner on `main` are the ones the newest run used.',
    '',
    '| Started | Folder | Commit | Model | Passed | Blocker recall | False Blockers | Allure | Drop |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...runs.map(
      (run, i) =>
        `| ${code(run.started)} | ${code(run.folder)} | ${code(run.commit.slice(0, 7))} | ${code(run.subject.model)} | ${run.passed}/${run.cases} | ${recall(run.metrics)} | ${run.metrics.false_blockers} | ${code(run.allure_report ?? '')} | ${drops[i] ? `**DROP**: ${drops[i]}` : ''} |`,
    ),
  ];
  if (failing.length)
    lines.push(
      '',
      'Files that fail the check of a review run, not shown above:',
      '',
      ...failing.sort().map((p) => `- ${code(p)}`),
    );
  const problems = [
    ...(stale.length ? [`STALE: ${stale.map((k) => WATCHED[k]).join(', ')} changed`] : []),
    ...(drops[0] ? [`the newest run carries the drop mark: ${drops[0]}`] : []),
    ...failing.map((p) => `${p} fails the check of a review run`),
  ];
  return { runs, failing, stale, problems, page: `${lines.join('\n')}\n` };
}

export const rowsIn = (page) => (page ?? '').split('\n').filter((l) => RUN_ROW.test(l)).length;

function remoteUrl() {
  if (process.env.QA_LOGS_REMOTE) return process.env.QA_LOGS_REMOTE;
  const slug =
    process.env.GITHUB_REPOSITORY ||
    execFileSync('git', ['-C', ROOT, 'remote', 'get-url', 'origin'], { encoding: 'utf8' })
      .trim()
      .replace(/^.*github\.com[:/]/, '')
      .replace(/\.git$/, '');
  return `https://github.com/${slug}.git`;
}

function readQaLogs() {
  const dir = mkdtempSync(join(tmpdir(), 'eval-trend-'));
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
  };
  const git = (...args) =>
    execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 1 << 28,
    });
  try {
    git('init', '-q', '--bare');
    git('remote', 'add', 'origin', remoteUrl());
    try {
      git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', 'qa-logs');
    } catch {
      throw new Refused('the qa-logs branch could not be read');
    }
    const paths = git('ls-tree', '-r', '--name-only', 'FETCH_HEAD', '--', 'evals/review')
      .split('\n')
      .filter((p) => RUN_FILE.test(p) || p === PAGE);
    const text = (p) => git('cat-file', 'blob', `FETCH_HEAD:${p}`);
    return {
      files: paths.filter((p) => p !== PAGE).map((path) => ({ path, text: text(path) })),
      page: paths.includes(PAGE) ? text(PAGE) : null,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main(argv) {
  const mode = argv[0] ?? '';
  if (argv.length > 1 || !['', '--check', '--save'].includes(mode)) {
    console.error(USAGE);
    process.exit(2);
  }
  let tip;
  try {
    tip = readQaLogs();
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    console.error(`eval-trend: ${e.message}; nothing saved`);
    process.exit(1);
  }
  const trend = trendOf(tip.files, watched());
  if (!trend.runs.length) {
    console.error(
      `eval-trend: no valid review run under evals/review/ on qa-logs (${tip.files.length} results.json read); nothing saved`,
    );
    process.exit(1);
  }
  if (mode === '') {
    process.stdout.write(trend.page);
    process.exit(0);
  }
  if (mode === '--check') {
    for (const p of trend.problems) console.log(`eval-trend: ${p}`);
    if (!trend.problems.length) console.log(`eval-trend: current, ${trend.runs.length} run(s)`);
    process.exit(trend.problems.length ? 1 : 0);
  }
  const before = rowsIn(tip.page);
  if (trend.runs.length < before) {
    console.error(
      `eval-trend: the page would show ${trend.runs.length} run(s), the page on qa-logs shows ${before}; nothing saved`,
    );
    process.exit(1);
  }
  const dir = mkdtempSync(join(tmpdir(), 'eval-trend-page-'));
  try {
    writeFileSync(join(dir, 'trend.md'), trend.page);
    const sha = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short=7', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
    const r = spawnSync(
      join(HERE, 'save-log.sh'),
      [join(dir, 'trend.md'), PAGE, `qa-logs: review trend after ${sha}`],
      { cwd: ROOT, stdio: 'inherit', env: { ...process.env, QA_LOGS_REPLACE: PAGE } },
    );
    process.exitCode = r.status ?? 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main(process.argv.slice(2));
