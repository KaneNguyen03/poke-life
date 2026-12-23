import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isValidResults } from '../../scripts/qa/eval-results.mjs';
import { code, validate } from '../../scripts/qa/review-verdict.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
export const CASES = join(HERE, 'cases');
export const SKILL = join(ROOT, '.claude/skills/review-pr/SKILL.md');
export const PROMPT = join(HERE, 'prompt.md');
export const RUNNER = join(HERE, 'run-case.sh');
const USAGE =
  'usage: node evals/review/score.mjs <reviews-dir> [--store <dir> --model <id> --prompt <file> [--ref <branch>] [--allure-report "<project> report <n>"]]';
export const VERDICTS = ['pass', 'pass with conditions', 'fail'];
const SEVERITIES = ['blocker', 'should-fix', 'note'];
const ID = /^[a-z0-9-]+$/;
const COMMIT = /^[0-9a-f]{40}$/;
const ALLURE_REPORT = /^[a-z0-9-]+ report [0-9]+$/;
const CASE_KEYS = [
  'id',
  'source',
  'link',
  'base',
  'head',
  'planted',
  'message',
  'title',
  'body',
  'clean',
  'expected',
  'extras',
  'verdicts',
  'max_turns',
  'timeout_seconds',
];
const SPEC_KEYS = ['severity', 'title', 'where', 'words'];

export class Refused extends Error {}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isPositive = (v) => Number.isInteger(v) && v > 0;
const fits = (pattern, v) => typeof v === 'string' && pattern.test(v);
export const severitiesOf = (spec) => [spec?.severity].flat();

function specProblems(spec, at) {
  if (!isObject(spec)) return [`${at} is not an object`];
  const out = Object.keys(spec)
    .filter((k) => !SPEC_KEYS.includes(k))
    .map((k) => `${at} has the unknown key ${k}`);
  const severities = severitiesOf(spec);
  if (
    !severities.length ||
    !severities.every((s) => SEVERITIES.includes(s)) ||
    new Set(severities).size !== severities.length
  )
    out.push(`${at}.severity is not one of ${SEVERITIES.join(', ')}, or a list of them`);
  if (!isText(spec.title)) out.push(`${at}.title is missing`);
  const where = spec.where ?? [];
  const words = spec.words ?? [];
  if (!Array.isArray(where) || !Array.isArray(words))
    return [...out, `${at}.where and ${at}.words are lists`];
  where.forEach((w, i) => {
    const [from, to, ...more] = Array.isArray(w?.lines) ? w.lines : [];
    if (
      !fits(/^[^\s:]+$/, w?.file) ||
      !isPositive(from) ||
      !isPositive(to) ||
      from > to ||
      more.length
    )
      out.push(`${at}.where[${i}] is not {file, lines: [from, to]}`);
  });
  words.forEach((group, i) => {
    if (!Array.isArray(group) || !group.length || !group.every(isText))
      out.push(`${at}.words[${i}] is not a list of alternatives`);
  });
  if (!where.length && !words.length) out.push(`${at} has neither where nor words to match by`);
  return out;
}

export function caseProblems(c, folder, ownPatch) {
  if (!isObject(c)) return ['case.json is not a JSON object'];
  const out = Object.keys(c)
    .filter((k) => !CASE_KEYS.includes(k))
    .map((k) => `unknown key ${k}`);
  if (!fits(ID, c.id) || c.id !== folder) out.push(`id is not the folder name ${folder}`);
  for (const k of ['source', 'title']) if (!isText(c[k])) out.push(`${k} is missing`);
  if (typeof c.body !== 'string') out.push('body is not a string');
  if (!fits(/^https:\/\/\S+$/, c.link)) out.push('link is not an https link');
  for (const k of ['base', 'head'])
    if (!fits(COMMIT, c[k])) out.push(`${k} is not a 40-character commit`);
  if (c.planted !== undefined && !fits(ID, c.planted)) out.push('planted is not a case id');
  if (c.planted !== undefined && ownPatch)
    out.push('names a planted case and has its own defect.patch');
  const patched = c.planted !== undefined || ownPatch;
  if (patched !== isText(c.message))
    out.push(patched ? 'message is missing for the defect commit' : 'message without a defect');
  if (c.clean !== undefined && c.clean !== true) out.push('clean is true or absent');
  if (!Array.isArray(c.expected)) out.push('expected is not a list');
  if (c.extras !== undefined && !Array.isArray(c.extras)) out.push('extras is not a list');
  for (const k of ['expected', 'extras'])
    if (Array.isArray(c[k])) c[k].forEach((s, i) => out.push(...specProblems(s, `${k}[${i}]`)));
  const blockers = Array.isArray(c.expected)
    ? c.expected.filter((s) => severitiesOf(s).includes('blocker')).length
    : 0;
  if (c.clean && blockers) out.push('a clean case expects a blocker');
  if (!c.clean && !blockers) out.push('expects no blocker and is not marked clean');
  if (
    !Array.isArray(c.verdicts) ||
    !c.verdicts.length ||
    !c.verdicts.every((v) => VERDICTS.includes(v)) ||
    new Set(c.verdicts).size !== c.verdicts.length
  )
    out.push(`verdicts is not a list of distinct words from ${VERDICTS.join(', ')}`);
  for (const k of ['max_turns', 'timeout_seconds'])
    if (!isPositive(c[k])) out.push(`${k} is not a positive integer`);
  return out;
}

export function loadCases(dir = CASES) {
  const problems = [];
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const e of entries)
    if (!e.isDirectory()) problems.push(`${e.name}: not a plain folder, so not a case`);
  const cases = entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((folder) => {
      let c;
      try {
        c = JSON.parse(readFileSync(join(dir, folder, 'case.json'), 'utf8'));
      } catch (e) {
        problems.push(`${folder}: case.json does not parse (${e.message})`);
        return null;
      }
      const ownPatch = existsSync(join(dir, folder, 'defect.patch'));
      problems.push(...caseProblems(c, folder, ownPatch).map((p) => `${folder}: ${p}`));
      return { ...c, ownPatch };
    })
    .filter(Boolean);
  if (!cases.length) problems.push(`${dir} holds no case`);
  if (problems.length) throw new Refused(`the dataset is broken:\n  ${problems.join('\n  ')}`);
  return cases;
}

const samePath = (reported, expected) => {
  const path = reported.replace(/^\.\//, '');
  return path === expected || path.endsWith(`/${expected}`);
};
const wordsOf = (finding) =>
  [finding.title, ...finding.evidence.map((e) => e.command)]
    .filter((s) => typeof s === 'string')
    .join('\n')
    .toLowerCase();
const atPlace = (finding, spec) =>
  finding.evidence.some(
    (e) =>
      typeof e.file === 'string' &&
      (spec.where ?? []).some(
        (w) => samePath(e.file, w.file) && e.line >= w.lines[0] && e.line <= w.lines[1],
      ),
  );
const inWords = (finding, spec) =>
  (spec.words ?? []).length > 0 &&
  spec.words.every((group) => group.some((w) => wordsOf(finding).includes(w.toLowerCase())));
export const matches = (finding, spec) => atPlace(finding, spec) || inWords(finding, spec);

function distinctMatches(specs, findings) {
  const specOf = new Map();
  const claim = (s, seen) =>
    findings.some((f, i) => {
      if (seen.has(i) || !severitiesOf(specs[s]).includes(f.severity) || !matches(f, specs[s]))
        return false;
      seen.add(i);
      if (specOf.has(i) && !claim(specOf.get(i), seen)) return false;
      specOf.set(i, s);
      return true;
    });
  return specs.filter((_, s) => claim(s, new Set())).length;
}

export function scoreCase(c, review) {
  const wanted = c.expected.filter((s) => severitiesOf(s).includes('blocker'));
  const missed = (detail) => ({
    id: c.id,
    passed: false,
    expected: wanted.length,
    found: 0,
    falseBlockers: 0,
    detail,
  });
  if (review === null) return missed('no review');
  const { problems, record } = validate(review);
  if (problems.length)
    return missed(`the verdict record is not valid (${problems.length}): ${problems[0]}`);
  const reported = record.findings.filter((f) => f.severity === 'blocker');
  const found = distinctMatches(wanted, record.findings);
  const allowed = [...c.expected, ...(c.extras ?? [])];
  const unmatched = reported.filter((f) => !allowed.some((s) => matches(f, s)));
  const verdictOk = c.verdicts.includes(record.verdict);
  return {
    id: c.id,
    passed: found === wanted.length && !unmatched.length && verdictOk,
    expected: wanted.length,
    found,
    falseBlockers: unmatched.length,
    detail: [
      `blockers found ${found}/${wanted.length}`,
      `false blockers ${unmatched.length}${unmatched.length ? ` (${unmatched.map((f) => f.id).join(', ')})` : ''}`,
      `verdict ${record.verdict}${verdictOk ? '' : `, not ${c.verdicts.join(' or ')}`}`,
    ].join('; '),
  };
}

export function scoreSuite(cases, reviewOf) {
  const scored = cases.map((c) => scoreCase(c, reviewOf(c.id)));
  const sum = (key) => scored.reduce((n, s) => n + s[key], 0);
  const expected = sum('expected');
  return {
    scored,
    metrics: {
      blocker_recall: expected ? sum('found') / expected : null,
      expected_blockers: expected,
      found_blockers: sum('found'),
      false_blockers: sum('falseBlockers'),
    },
  };
}

const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' }).trim();
const blobOf = (file) => git('hash-object', '--no-filters', '--', file);
const filesUnder = (dir) =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .sort();
export const caseBlobs = () =>
  Object.fromEntries(filesUnder(CASES).map((f) => [relative(CASES, f), blobOf(f)]));
export const watched = () => ({
  skill: blobOf(SKILL),
  prompt: blobOf(PROMPT),
  cases: caseBlobs(),
  runner: blobOf(RUNNER),
});

const entriesOf = (o) => JSON.stringify(Object.entries(isObject(o) ? o : {}).sort());

export function sessionProblems(store, ids, subject) {
  const problems = [];
  for (const id of ids) {
    let meta = null;
    try {
      meta = JSON.parse(readFileSync(join(store, id, 'meta.json'), 'utf8'));
    } catch {}
    if (!isObject(meta)) {
      problems.push(`${id}: no meta.json`);
      continue;
    }
    const own = Object.fromEntries(
      Object.entries(subject.cases).filter(([path]) => path.startsWith(`${id}/`)),
    );
    const differs = [
      meta.case !== id && 'case',
      meta.probe !== false && 'probe',
      ...['model', 'skill', 'prompt', 'runner'].filter((k) => meta[k] !== subject[k]),
      entriesOf(meta.case_files) !== entriesOf(own) && 'case files',
    ].filter(Boolean);
    if (differs.length) problems.push(`${id}: ${differs.join(', ')}`);
  }
  return problems;
}

function resultsFile({ scored, metrics }, opts) {
  const ref = opts.ref ?? git('rev-parse', '--abbrev-ref', 'HEAD');
  if (ref === 'HEAD')
    throw new Refused('HEAD is detached: check out the branch you evaluate, or pass --ref');
  const passed = scored.filter((s) => s.passed).length;
  return {
    schema: 1,
    suite: 'review',
    commit: git('rev-parse', 'HEAD'),
    event: 'manual',
    ref,
    started: opts.started,
    cases: scored.length,
    passed,
    failed: scored.length - passed,
    outcomes: scored.map((s) => ({
      id: s.id,
      outcome: s.passed ? 'passed' : 'failed',
      detail: s.detail,
    })),
    metrics,
    subject: {
      model: opts.model,
      skill: blobOf(SKILL),
      prompt: blobOf(resolve(opts.prompt)),
      cases: caseBlobs(),
      runner: blobOf(RUNNER),
    },
    ...(opts.allure === undefined ? {} : { allure_report: opts.allure }),
  };
}

const OPTIONS = Object.fromEntries(
  ['store', 'model', 'prompt', 'ref', 'allure-report'].map((name) => [name, { type: 'string' }]),
);

function optionsOf(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  } catch {
    return null;
  }
  const { values, positionals } = parsed;
  if (positionals.length !== 1) return null;
  const storing = values.store !== undefined;
  if (storing !== (values.model !== undefined && values.prompt !== undefined)) return null;
  if (!storing && (values.ref !== undefined || values['allure-report'] !== undefined)) return null;
  return { ...values, allure: values['allure-report'], reviews: positionals[0] };
}

function main(argv) {
  const started = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const opts = optionsOf(argv);
  if (!opts) {
    console.error(USAGE);
    process.exit(2);
  }
  if (opts.allure !== undefined && !ALLURE_REPORT.test(opts.allure)) {
    console.error(
      `score: refused, nothing stored: --allure-report is not "<project> report <n>" ([a-z0-9-]+ report [0-9]+)`,
    );
    process.exit(1);
  }
  if (!statSync(opts.reviews, { throwIfNoEntry: false })?.isDirectory()) {
    console.error(`score: cannot score: ${opts.reviews} is not a folder of reviews`);
    process.exit(2);
  }
  if (opts.prompt !== undefined && !statSync(opts.prompt, { throwIfNoEntry: false })?.isFile()) {
    console.error('score: refused, nothing stored: --prompt names no file');
    process.exit(1);
  }
  let cases;
  try {
    cases = loadCases();
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    console.error(`score: cannot score, nothing stored: ${e.message}`);
    process.exit(2);
  }
  const entries = readdirSync(opts.reviews, { withFileTypes: true });
  const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
  const files = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
  const folders = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
  const known = new Set(cases.flatMap((c) => [`${c.id}.md`, c.id]));
  const reviewFile = (id) =>
    [join(opts.reviews, `${id}.md`), join(opts.reviews, id, 'review.md')].filter(
      (path, i) => (i ? folders.has(id) : files.has(`${id}.md`)) && isFile(path),
    );
  const ended = (id) => folders.has(id) && existsSync(join(opts.reviews, id, 'exit.txt'));
  const missing = cases.filter((c) => !reviewFile(c.id).length).map((c) => c.id);
  const twice = cases.filter((c) => files.has(`${c.id}.md`) && folders.has(c.id)).map((c) => c.id);
  const failed = cases.filter((c) => ended(c.id)).map((c) => c.id);
  const strays = entries
    .filter(
      (e) =>
        !(known.has(e.name) && (e.name.endsWith('.md') ? e.isFile() : e.isDirectory())) &&
        !(e.isFile() && e.name === 'results.json'),
    )
    .map((e) => e.name);
  if (
    opts.store !== undefined &&
    (missing.length || twice.length || failed.length || strays.length)
  ) {
    const why = [
      missing.length ? `no review for ${missing.join(', ')}` : '',
      twice.length ? `two reviews for ${twice.join(', ')}` : '',
      failed.length ? `the session did not end cleanly (exit.txt) for ${failed.join(', ')}` : '',
      strays.length ? `not a review of a case: ${strays.map(code).join(', ')}` : '',
    ];
    console.error(`score: refused, nothing stored: ${why.filter(Boolean).join('; ')}`);
    process.exit(1);
  }
  const sessions = cases.filter((c) => folders.has(c.id)).map((c) => c.id);
  if (opts.store !== undefined && sessions.length) {
    const flat = cases.filter((c) => !folders.has(c.id)).map((c) => c.id);
    const subject = {
      model: opts.model,
      skill: blobOf(SKILL),
      prompt: blobOf(resolve(opts.prompt)),
      runner: blobOf(RUNNER),
      cases: caseBlobs(),
    };
    const problems = sessionProblems(opts.reviews, sessions, subject);
    if (flat.length || problems.length) {
      const why = [
        flat.length ? `case folders beside flat reviews for ${flat.join(', ')}` : '',
        problems.length
          ? `a session does not match the subject of this store (${problems.join('; ')})`
          : '',
      ];
      console.error(`score: refused, nothing stored: ${why.filter(Boolean).join('; ')}`);
      process.exit(1);
    }
  }
  const reviewOf = (id) =>
    reviewFile(id).length && !ended(id) ? readFileSync(reviewFile(id)[0], 'utf8') : null;
  const suite = scoreSuite(cases, reviewOf);
  for (const s of suite.scored)
    console.log(
      `${s.passed ? 'PASS' : 'FAIL'} ${s.id}: ${ended(s.id) ? 'the session did not end cleanly (exit.txt)' : s.detail}`,
    );
  const {
    blocker_recall: recall,
    expected_blockers,
    found_blockers,
    false_blockers,
  } = suite.metrics;
  const passed = suite.scored.filter((s) => s.passed).length;
  console.log(
    `review: ${passed}/${cases.length} cases passed; blocker recall ${found_blockers}/${expected_blockers}${recall === null ? '' : ` (${(recall * 100).toFixed(1)} %)`}; false blockers ${false_blockers}`,
  );
  if (opts.store !== undefined) {
    let file;
    try {
      file = resultsFile(suite, { ...opts, started });
    } catch (e) {
      if (!(e instanceof Refused)) throw e;
      console.error(`score: refused, nothing stored: ${e.message}`);
      process.exit(1);
    }
    if (!isValidResults(file)) {
      console.error('score: refused, nothing stored: the results file fails the schema 1 check');
      process.exit(1);
    }
    mkdirSync(opts.store, { recursive: true });
    writeFileSync(join(opts.store, 'results.json'), `${JSON.stringify(file, null, 2)}\n`);
    console.log(`stored ${join(opts.store, 'results.json')}`);
  }
  process.exit(passed === cases.length ? 0 : 1);
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main(process.argv.slice(2));
