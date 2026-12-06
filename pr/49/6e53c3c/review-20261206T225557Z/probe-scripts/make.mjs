import { writeFileSync } from 'node:fs';

const [out, ...specs] = process.argv.slice(2);
const HEAD = '2fa81ea8779fc03f4fcf0c2308631d7063dddacb';
const OLD = 'affdb6026b02ab3de3f5099d3f7960daacf983f3';
const SHAS = { head: HEAD, old: OLD, short: '2fa81ea', none: null };
const item = (result) => ({ result, reason: `${result} by the log` });
const checklist = {
  scope: item('pass'),
  tests_added: item('pass'),
  failing_first: item('pass'),
  no_comments: item('pass'),
  no_secrets: item('pass'),
  live_scenario: item('n/a'),
};
const ESC = '\u001b';
const first = (sha, words = 'Independent QA review') =>
  `${words} by a Claude Opus 5.5 agent working for Kane, of commit ${sha}, run in a stub.`;
const withRecord = (head, rec, last = `Verdict: ${rec.verdict}`) =>
  [head, '', '## Not verified', '', '- none', '', '```json', JSON.stringify(rec, null, 2), '```', '', last, ''].join('\n');
const rec = (sha, over = {}) => ({ verdict: 'pass', commit: sha, findings: [], checklist, ...over });
const bodies = (sha) => ({
  good: withRecord(first(sha), rec(sha)),
  bad: [first(sha), '', 'Verdict: pass', ''].join('\n'),
  reply: '',
  thanks: 'thanks, fixed in the next commit',
  bidi: [
    first(sha),
    '',
    '```json',
    JSON.stringify({ ...rec(sha), ['k\u202eRTL\u2066iso\u2069\u200bzw\u200fm\u061cal\ufeffbom\u2060wj\u00adshy\u180emvs\ufff9ann\u{e0041}tag']: 1 }),
    '```',
    '',
    'Verdict: pass \u202eevil\u2067x\u200e',
    '',
  ].join('\n'),
  replyqa: 'Independent QA review S1: fixed in the next commit.',
  rereview: withRecord(first(sha, 'Independent QA re-review'), rec(sha)),
  lower: withRecord(first(sha, 'independent QA review'), rec(sha)),
  blankfirst: '\n' + withRecord(first(sha), rec(sha)),
  bom: '﻿' + withRecord(first(sha), rec(sha)),
  space: ' ' + withRecord(first(sha), rec(sha)),
  quote: `As the earlier Independent QA review of commit ${sha} said, this is fixed.`,
  quotestart: `"Independent QA review" was the wording asked for; thanks.`,
  mismatch: withRecord(first(OLD), rec(OLD)),
  ctor: withRecord(first(sha), rec(sha, { findings: [{ id: 'N1', severity: 'constructor', title: 't', evidence: [] }] })),
  hostile: [
    first(sha),
    '',
    'text with `backticks` and $(touch /tmp/tmp.pMYfgzwGIM/probe/PWNED) and ${HOME}',
    '::set-output name=x::y',
    '```json',
    JSON.stringify({
      ...rec(sha),
      [`k${ESC}[31mRED${ESC}[0m\u0085\u009b31m\n::error::injected-from-key $(id)`]: 1,
      findings: [{ id: `B1${ESC}[8mHIDDEN`, severity: `should-fix${ESC}[8m`, title: 't', evidence: [] }],
    }),
    '```',
    '',
    `Verdict: pass ${ESC}[2K::warning::last-line $(id) \`x\` ‮evil`,
    '',
  ].join('\n'),
});
const reviews = specs.map((spec, i) => {
  const [id, kind, at = 'head', login = 'o', submitted = `2026-12-05T08:00:${String(10 + i)}Z`, state = 'COMMENTED'] =
    spec.split('|');
  const sha = at in SHAS ? SHAS[at] : at;
  return {
    id: Number(id),
    user: { login },
    state,
    commit_id: sha,
    body: bodies(sha ?? OLD)[kind],
    ...(submitted === 'pending' ? {} : { submitted_at: submitted }),
  };
});
writeFileSync(out, reviews.map((r) => JSON.stringify(r)).join('\n') + '\n');
