import { writeFileSync } from 'node:fs';

const [out, scenario] = process.argv.slice(2);
const HEAD = '2fa81ea8779fc03f4fcf0c2308631d7063dddacb';
const OLD = 'affdb6026b02ab3de3f5099d3f7960daacf983f3';
const first = (sha, words = 'Independent QA review') =>
  `${words} by a Claude Opus 5.5 agent working for Kane, of commit ${sha}, run in a stub.`;
const item = (result) => ({ result, reason: `${result} by the log` });
const checklist = {
  scope: item('pass'),
  tests_added: item('pass'),
  failing_first: item('pass'),
  no_comments: item('pass'),
  no_secrets: item('pass'),
  live_scenario: item('n/a'),
};
const rec = (over = {}) => ({ verdict: 'pass', commit: HEAD, findings: [], checklist, ...over });
const body = ({ sha = HEAD, r = rec(), last = `Verdict: ${r.verdict}`, words, pre = '' } = {}) =>
  [first(sha, words), '', pre, '## Not verified', '', '- none', '', '```json', typeof r === 'string' ? r : JSON.stringify(r, null, 2), '```', '', last, ''].join('\n');
const noRecord = [first(HEAD), '', 'Verdict: pass', ''].join('\n');
const posted = (id, b, { login = 'o', commit = HEAD, t = `2026-12-05T08:00:${String(id).padStart(2, '0')}Z`, state = 'COMMENTED' } = {}) => ({
  id,
  user: { login },
  state,
  commit_id: commit,
  body: b,
  ...(t === null ? {} : { submitted_at: t }),
});
const ESC = '\u001b';
const S = {
  older_commit_only: [posted(1, body({ sha: OLD, r: rec({ commit: OLD }) }), { commit: OLD })],
  two_on_head_newer_bad: [posted(1, body()), posted(2, noRecord)],
  two_on_head_newer_good: [posted(1, noRecord), posted(2, body())],
  dismissed_newer_good: [posted(1, noRecord), posted(2, body(), { state: 'DISMISSED' })],
  commit_id_differs: [posted(1, body({ sha: OLD, r: rec({ commit: OLD }) }), { commit: HEAD })],
  nonqa_started_bad_on_head: [posted(1, noRecord), posted(2, '')],
  stranger_started_bad_on_head: [posted(1, noRecord), posted(2, body(), { login: 'stranger' })],
  valid: [posted(1, body())],
  rereview_words: [posted(1, body({ words: 'Independent QA re-review' }))],
  hostile: [
    posted(1, [
      first(HEAD),
      '',
      'text with `backticks` and $(touch /tmp/tmp.nerPtrw654/probe/PWNED) and ${HOME}',
      '::set-output name=x::y',
      '```json',
      JSON.stringify({
        ...rec(),
        [`k${ESC}[31mRED${ESC}[0m\n::error::injected-from-key $(id)`]: 1,
        findings: [{ id: `B1${ESC}[8mHIDDEN`, severity: 'should-fix', title: 't', evidence: [] }],
      }),
      '```',
      '',
      `Verdict: pass ${ESC}[2K::warning::last-line $(id) \`x\``,
      '',
    ].join('\n')),
  ],
  hostile_json_error: [
    posted(1, [first(HEAD), '', '```json', `{ "verdict": "pass",\n::error::from-json-error ${ESC}[31mX`, '```', '', 'Verdict: pass', ''].join('\n')),
  ],
  huge: [posted(1, body({ pre: 'x'.repeat(1 << 20) + '\n' }))],
  huge_line_backticks: [posted(1, body({ pre: '```' + '`'.repeat(1 << 20) + ' x\n' }))],
};
if (!S[scenario]) throw new Error(`no scenario ${scenario}`);
writeFileSync(out, S[scenario].map((r) => JSON.stringify(r)).join('\n') + '\n');
