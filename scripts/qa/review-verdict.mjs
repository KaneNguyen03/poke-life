import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { code as codeSpan, QA_LINE, verdictOf } from './qa-log.mjs';

const USAGE =
  'usage: node scripts/qa/review-verdict.mjs <review.md> | --pr <number> --head <full sha> [--review <id>]';
const SCHEMA_FILE = join(dirname(fileURLToPath(import.meta.url)), 'review-verdict.schema.json');
const NO_VERDICT = 'no verdict line';
const QA_WORDS = 'Independent QA';
const CONTROL =
  /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const FULL_SHA = /\b[0-9a-f]{40}\b/;
const ANY_RESULT = ['pass', 'fail', 'n/a'];
const ALWAYS_RUN = ['pass', 'fail'];
export const CHECKLIST = {
  scope: ALWAYS_RUN,
  tests_added: ANY_RESULT,
  failing_first: ANY_RESULT,
  no_comments: ALWAYS_RUN,
  no_secrets: ALWAYS_RUN,
  live_scenario: ANY_RESULT,
  regression_case: ANY_RESULT,
};
export const REGRESSION_CASE_FROM_PR = 81;
const CHECKLIST_ITEM_KEYS = ['result', 'reason'];
const PREFIX_OF_SEVERITY = { blocker: 'B', 'should-fix': 'S', note: 'N' };
const NEEDS_EVIDENCE = ['blocker', 'should-fix'];
const SCHEMA_KEYWORDS = new Set([
  '$schema',
  'title',
  'description',
  'type',
  'required',
  'additionalProperties',
  'properties',
  '$defs',
  'items',
  '$ref',
  'enum',
  'pattern',
  'minLength',
  'minimum',
  'oneOf',
]);

class Unusable extends Error {}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const has = (o, key) => Object.hasOwn(o, key);
export const code = (text) => codeSpan(typeof text === 'string' ? text.replace(CONTROL, '') : text);
const show = (v) => code(JSON.stringify(v) ?? String(v));
const IS_TYPE = {
  object: isObject,
  array: Array.isArray,
  string: (v) => typeof v === 'string',
  integer: Number.isInteger,
};

export const loadSchema = (file = SCHEMA_FILE) => {
  const schema = JSON.parse(readFileSync(file, 'utf8'));
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!isObject(node)) return;
    for (const key of Object.keys(node))
      if (!SCHEMA_KEYWORDS.has(key)) throw new Unusable(`schema keyword ${key} is not supported`);
    for (const group of ['properties', '$defs'])
      if (node[group]) Object.values(node[group]).forEach(visit);
    for (const key of ['items', 'oneOf']) if (node[key]) visit(node[key]);
  };
  visit(schema);
  return schema;
};

const where = (path) =>
  path.length
    ? path.map((p, i) => (typeof p === 'number' ? `[${p}]` : i ? `.${p}` : p)).join('')
    : 'the record';
const shapeOf = (s) => `{${(s.required ?? []).join(', ')}}`;

function schemaProblems(schema, value, path, root, out) {
  if (schema.$ref) {
    const def = root.$defs?.[schema.$ref.replace('#/$defs/', '')];
    if (!def) throw new Unusable(`schema reference ${schema.$ref} does not resolve`);
    return schemaProblems(def, value, path, root, out);
  }
  if (schema.oneOf) {
    const fits = schema.oneOf.filter((s) => {
      const trial = [];
      schemaProblems(s, value, path, root, trial);
      return !trial.length;
    });
    if (fits.length !== 1)
      out.push(
        `${where(path)} is ${show(value)}, which is not exactly one of ${schema.oneOf.map(shapeOf).join(', ')}`,
      );
    return;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    out.push(`${where(path)} is ${show(value)}, not one of ${schema.enum.join(', ')}`);
    return;
  }
  if (schema.type && !IS_TYPE[schema.type](value)) {
    out.push(
      `${where(path)} is ${show(value)}, not ${schema.type === 'string' ? 'a' : 'an'} ${schema.type}`,
    );
    return;
  }
  if (typeof value === 'string') {
    if (schema.minLength && value.trim().length < schema.minLength)
      out.push(`${where(path)} is empty`);
    else if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value))
      out.push(`${where(path)} is ${show(value)}, which does not match ${schema.pattern}`);
  }
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum)
    out.push(`${where(path)} is ${value}, below ${schema.minimum}`);
  if (isObject(value)) {
    for (const key of schema.required ?? [])
      if (!has(value, key)) out.push(`${where([...path, key])} is missing`);
    for (const [key, v] of Object.entries(value)) {
      if (schema.properties && has(schema.properties, key))
        schemaProblems(schema.properties[key], v, [...path, key], root, out);
      else if (schema.additionalProperties === false)
        out.push(`${where(path)} has the unknown key ${code(key)}`);
    }
  }
  if (Array.isArray(value) && schema.items)
    value.forEach((v, i) => schemaProblems(schema.items, v, [...path, i], root, out));
}

function fencedBlocks(lines) {
  const blocks = [];
  let open = null;
  lines.forEach((line, i) => {
    if (!open) {
      const m = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/.exec(line);
      if (m) open = { fence: m[1], info: m[2].toLowerCase(), start: i };
      return;
    }
    const m = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
    if (m && m[1][0] === open.fence[0] && m[1].length >= open.fence.length) {
      blocks.push({
        info: open.info,
        start: open.start,
        end: i,
        text: lines.slice(open.start + 1, i).join('\n'),
      });
      open = null;
    }
  });
  return { blocks, unclosed: open };
}

function checklistProblems(checklist, pr) {
  const out = [];
  for (const [key, allowed] of Object.entries(CHECKLIST)) {
    if (!has(checklist, key)) {
      if (key === 'regression_case' && pr < REGRESSION_CASE_FROM_PR) continue;
      out.push(`checklist.${key} is missing`);
      continue;
    }
    const item = checklist[key];
    if (!isObject(item) || !Object.keys(item).every((k) => CHECKLIST_ITEM_KEYS.includes(k))) {
      out.push(`checklist.${key} is ${show(item)}, not {result, reason}`);
      continue;
    }
    if (!allowed.includes(item.result))
      out.push(
        `checklist.${key}.result is ${show(item.result)}, not one of ${allowed.join(', ')}${allowed === ALWAYS_RUN ? ' (the reviewer runs this check on every pull request)' : ''}`,
      );
    if (typeof item.reason !== 'string' || !item.reason.trim())
      out.push(`checklist.${key}.reason is missing or empty`);
  }
  return out;
}

function ruleProblems(record) {
  if (!Array.isArray(record.findings)) return [];
  const out = [];
  const findings = record.findings.filter(isObject);
  const ofSeverity = (s) => findings.filter((f) => f.severity === s).map((f) => code(f.id));
  const blockers = ofSeverity('blocker');
  const shouldFix = ofSeverity('should-fix');
  const failed = isObject(record.checklist)
    ? Object.keys(CHECKLIST).filter((k) => record.checklist[k]?.result === 'fail')
    : [];
  if (record.verdict === 'pass') {
    if (blockers.length) out.push(`verdict pass with the blocker ${blockers.join(', ')}`);
    if (failed.length) out.push(`verdict pass with the checklist fail ${failed.join(', ')}`);
  }
  if (record.verdict === 'pass with conditions') {
    if (blockers.length)
      out.push(`verdict pass with conditions with the blocker ${blockers.join(', ')}`);
    if (!shouldFix.length) out.push('verdict pass with conditions without a should-fix');
  }
  if (record.verdict === 'fail' && !blockers.length) out.push('verdict fail without a blocker');
  const seen = new Set();
  for (const f of findings) {
    const prefix = has(PREFIX_OF_SEVERITY, f.severity) ? PREFIX_OF_SEVERITY[f.severity] : null;
    if (typeof f.id === 'string' && prefix && !f.id.startsWith(prefix))
      out.push(`finding ${code(f.id)} is a ${code(f.severity)}, so its id starts with ${prefix}`);
    if (NEEDS_EVIDENCE.includes(f.severity) && !(Array.isArray(f.evidence) && f.evidence.length))
      out.push(
        `finding ${code(f.id)} is a ${code(f.severity)} with no evidence: give a file and line, a log link, or a command with its output`,
      );
    if (seen.has(f.id)) out.push(`finding id ${code(f.id)} is used twice`);
    seen.add(f.id);
  }
  return out;
}

export function validate(body, { commitId, pr, schema = loadSchema() } = {}) {
  const text = String(body ?? '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const problems = [];
  if (!text.startsWith(QA_LINE))
    problems.push(
      `the first line does not open with "${QA_LINE}", so the QA log does not count this review`,
    );
  const reviewed = FULL_SHA.exec(lines[0])?.[0];
  if (!reviewed) problems.push('the first line names no full 40-character commit');
  const lastIndex = lines.findLastIndex((l) => l.trim());
  const verdict = verdictOf(text);
  if (verdict === NO_VERDICT)
    problems.push(
      `the last line is not a verdict line: ${code(lines[lastIndex]) || 'the review is empty'}`,
    );
  const { blocks, unclosed } = fencedBlocks(lines);
  if (unclosed)
    problems.push(`the fenced block opened on line ${unclosed.start + 1} is never closed`);
  const block = blocks.filter((b) => b.info === 'json').at(-1);
  if (!block) {
    problems.push(
      'no verdict record: a QA review carries one fenced json block just before its verdict line',
    );
    return { problems };
  }
  if (lines.slice(block.end + 1, lastIndex).some((l) => l.trim()))
    problems.push(
      `the record (the last json block, lines ${block.start + 1} to ${block.end + 1}) is not just before the verdict line: only blank lines may stand between them`,
    );
  let record;
  try {
    record = JSON.parse(block.text);
  } catch (e) {
    problems.push(`the record is not JSON: ${code(e.message)}`);
    return { problems };
  }
  schemaProblems(schema, record, [], schema, problems);
  if (!isObject(record)) return { problems };
  if (typeof record.commit === 'string') {
    if (reviewed && record.commit !== reviewed)
      problems.push(
        `the record's commit ${code(record.commit)} is not ${code(reviewed)}, the commit in the first line`,
      );
    if (commitId && record.commit !== commitId)
      problems.push(
        `the record's commit ${code(record.commit)} is not ${code(commitId)}, the commit the review was posted on`,
      );
  }
  if (
    verdict !== NO_VERDICT &&
    schema.properties.verdict.enum.includes(record.verdict) &&
    record.verdict !== verdict
  )
    problems.push(
      `the record's verdict ${show(record.verdict)} is not the last line's ${show(verdict)}`,
    );
  if (isObject(record.checklist)) problems.push(...checklistProblems(record.checklist, pr));
  problems.push(...ruleProblems(record));
  return { problems, record };
}

const summary = (record) =>
  `ok, ${code(record.verdict)} at ${code(record.commit.slice(0, 7))} with ${record.findings.length} findings`;

function report(label, { problems, record }) {
  if (problems.length) {
    for (const p of problems) console.log(`review-verdict: ${label}${p}`);
    return 1;
  }
  console.log(`review-verdict: ${label}${summary(record)}`);
  return 0;
}

function reviewsOf(pr) {
  const repo = process.env.GITHUB_REPOSITORY ?? 'KaneNguyen03/poke-life';
  const owner = process.env.QA_REVIEWER ?? repo.split('/')[0];
  const out = execFileSync(
    'gh',
    ['api', '--paginate', `repos/${repo}/pulls/${pr}/reviews?per_page=100`, '--jq', '.[] | tojson'],
    { encoding: 'utf8', maxBuffer: 64 << 20 },
  );
  const all = out
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  const claimsQa = (r) =>
    r?.user?.login === owner && typeof r.body === 'string' && r.body.startsWith(QA_WORDS);
  return { all, claimsQa };
}

function main(argv) {
  const flag = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
  const pr = flag('pr');
  const head = flag('head');
  const started = flag('review');
  const fail = (message, status) => {
    console.error(`review-verdict: ${message}`);
    process.exit(status);
  };
  try {
    const schema = loadSchema();
    if (pr !== undefined || head !== undefined) {
      if (!/^[1-9][0-9]*$/.test(pr ?? '') || !/^[0-9a-f]{40}$/.test(head ?? '')) fail(USAGE, 2);
      if (started !== undefined && !/^[1-9][0-9]*$/.test(started)) fail(USAGE, 2);
      const { all, claimsQa } = reviewsOf(pr);
      const review = started === undefined ? null : all.find((r) => String(r.id) === started);
      if (started !== undefined && !review) fail(`review ${started} is not on #${pr}`, 2);
      if (review && claimsQa(review)) {
        const at = review.commit_id;
        if (typeof at !== 'string' || !/^[0-9a-f]{40}$/.test(at))
          fail(`review ${Number(review.id)} has no commit_id of 40 hex characters`, 2);
        const where = at === head ? '' : `, on ${at.slice(0, 7)}, not head ${head.slice(0, 7)}`;
        process.exit(
          report(
            `review ${Number(review.id)}${where}: `,
            validate(review.body, { commitId: review.commit_id, pr: Number(pr), schema }),
          ),
        );
      }
      const newest = all
        .filter((r) => claimsQa(r) && r.commit_id === head)
        .filter((r) => typeof r.submitted_at === 'string')
        .sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at))
        .at(-1);
      if (!newest && review && !claimsQa(review)) {
        console.log(
          `review-verdict: review ${started} is not a QA review, and head ${head.slice(0, 7)} of #${pr} has no QA review, so there is nothing to judge`,
        );
        process.exit(0);
      }
      if (!newest) {
        console.log(
          `review-verdict: no QA review on head ${head.slice(0, 7)} of #${pr}, so nothing says it passed`,
        );
        process.exit(1);
      }
      process.exit(
        report(
          `review ${Number(newest.id)}: `,
          validate(newest.body, { commitId: newest.commit_id, pr: Number(pr), schema }),
        ),
      );
    }
    if (argv.length !== 1 || argv[0].startsWith('-')) fail(USAGE, 2);
    process.exit(report('', validate(readFileSync(argv[0], 'utf8'), { schema })));
  } catch (e) {
    if (
      e instanceof Unusable ||
      e.code === 'ENOENT' ||
      e.status !== undefined ||
      e instanceof SyntaxError
    )
      fail(`cannot check: ${code(e.message)}`, 2);
    throw e;
  }
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main(process.argv.slice(2));
