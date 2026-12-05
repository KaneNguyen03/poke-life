import { isValidResults } from '/tmp/tmp.UoYF45J2gm/clone/scripts/qa/eval-results.mjs';
const base = {
  schema: 1, suite: 'review', commit: '2fa81ea8779fc03f4fcf0c2308631d7063dddacb', event: 'manual', ref: 'main',
  started: '2026-12-10T08:00:00Z', cases: 1, passed: 1, failed: 0,
  outcomes: [{ id: 'r1-missing-guard', outcome: 'passed', detail: 'reported as B1' }],
};
const v = (name, f) => console.log(`${isValidResults(f) ? 'accepted' : 'REJECTED'}  ${name}`);
for (const d of [new Date(), new Date('2026-12-03T10:15:00.000Z'), new Date('2026-12-31T23:59:59.999Z'), new Date(0)]) {
  const iso = d.toISOString(), fixed = iso.replace(/\.\d+Z$/, 'Z');
  v(`started = toISOString() as is: ${iso.replace(/^\d{4}-\d\d-\d\dT[\d:]+/, 'T')}`, { ...base, started: iso });
  v(`started = toISOString().replace(/\\.\\d+Z$/, 'Z') -> ${/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(fixed) ? 'YYYY-MM-DDTHH:MM:SSZ' : fixed}`, { ...base, started: fixed });
}
v('started cut before the dot (the advice CodeRabbit flagged)', { ...base, started: new Date().toISOString().split('.')[0] });
v('a key inside metrics (any key allowed there)', { ...base, metrics: { anything_goes: 1, nested: { x: [1] } } });
v('a key inside subject', { ...base, subject: { model: 'm', skill: 's', extra: true } });
v('every one of the 17 top-level keys on an Actions file', { ...base, event: 'push', run: 1, attempt: 1, pull_requests: [], source: 'ci/2026-12-03/planted-defects-1-1-abcdef0/reports/planted-defects/results.json', metrics: {}, subject: {}, allure_report: 'poke-life report 1' });
v('a JSON "__proto__" key at the top level', JSON.parse(JSON.stringify(base).replace('{"schema"', '{"__proto__":{},"schema"')));
v('a JSON "__proto__" key in an outcome', JSON.parse(JSON.stringify(base).replace('{"id"', '{"__proto__":{},"id"')));
v('an outcome missing detail (keys subset)', { ...base, outcomes: [{ id: 'a', outcome: 'passed' }] });
