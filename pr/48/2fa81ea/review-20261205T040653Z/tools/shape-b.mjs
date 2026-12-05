import { isValidResults } from '/tmp/tmp.RPyx7xiC7b/clone/scripts/qa/eval-results.mjs';
const base = {
  schema: 1, suite: 'review', commit: '2fa81ea8779fc03f4fcf0c2308631d7063dddacb', event: 'manual', ref: 'main',
  started: '2026-12-10T08:00:00Z', cases: 2, passed: 1, failed: 1,
  outcomes: [
    { id: 'r1-missing-guard', outcome: 'passed', detail: 'reported as B1' },
    { id: 'r2-race', outcome: 'failed', detail: '' },
  ],
  metrics: { recall: 0.5, precision: 1, tokens: 123456 }, subject: { model: 'claude-opus-5-5', skill: 'review-pr@abc1234' },
  allure_report: 'poke-life report 12',
};
const v = (name, f) => console.log(`${isValidResults(f) ? 'accepted' : 'REJECTED'}  ${name}`);
v('PR 5 review file, all optional fields', base);
v('the same with no optional field', (({ metrics, subject, allure_report, ...r }) => r)(base));
v('empty review run (0, 0, 0)', { ...base, cases: 0, passed: 0, failed: 0, outcomes: [] });
v('metrics {} and subject {}', { ...base, metrics: {}, subject: {} });
v('started from new Date().toISOString() (milliseconds)', { ...base, started: '2026-12-10T08:00:00.123Z' });
v('started with +00:00 offset', { ...base, started: '2026-12-10T08:00:00+00:00' });
v('detail null on a passed case', { ...base, outcomes: [{ ...base.outcomes[0], detail: null }, base.outcomes[1]] });
v('detail missing on a passed case', { ...base, outcomes: [{ id: 'r1-missing-guard', outcome: 'passed' }, base.outcomes[1]] });
v('same case id twice (two trials of one case)', { ...base, outcomes: [base.outcomes[0], { ...base.outcomes[1], id: 'r1-missing-guard' }] });
v('ref empty (detached HEAD)', { ...base, ref: '' });
v('commit upper-case hex', { ...base, commit: base.commit.toUpperCase() });
v('event manual with pull_requests: []', { ...base, pull_requests: [] });
v('event manual with source', { ...base, source: 'ci/x/results.json' });
v('event workflow_dispatch with none of the four', { ...base, event: 'workflow_dispatch' });
v('an unknown top-level key (model)', { ...base, model: 'claude-opus-5-5' });
v('an unknown top-level key holding a link (allure_url, an example link)', { ...base, allure_url: 'https://allure.example/report/12' });
v('allure_report misspelt as allureReport holding a link', (({ allure_report, ...r }) => ({ ...r, allureReport: 'https://allure.example/r/12' }))(base));
v('an unknown key in an outcome (trial: 1)', { ...base, outcomes: [{ ...base.outcomes[0], trial: 1 }, base.outcomes[1]] });
v('metrics null', { ...base, metrics: null });
v('subject array', { ...base, subject: [] });
v('schema "1" (string)', { ...base, schema: '1' });
v('cases 2.0 parsed from JSON', JSON.parse(JSON.stringify(base).replace('"cases":2', '"cases":2.0')));
v('allure_report "poke-life report 12\\n"', { ...base, allure_report: 'poke-life report 12\n' });
v('Actions shape: run 0', { ...base, event: 'push', run: 0, attempt: 1, pull_requests: [], source: 'ci/2026-12-03/x-1-1-abcdef0/reports/planted-defects/results.json' });
v('Actions shape: source with ..', { ...base, event: 'push', run: 1, attempt: 1, pull_requests: [], source: 'ci/../x/results.json' });
v('Actions shape: valid push on main', { ...base, event: 'push', run: 1, attempt: 1, pull_requests: [48], source: 'ci/2026-12-03/planted-defects-1-1-abcdef0/reports/planted-defects/results.json' });
