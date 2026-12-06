import { readFileSync, writeFileSync } from 'node:fs';

const R = '/tmp/tmp.nerPtrw654/real';
const c = (result, reason) => ({ result, reason });
const note = (id, title, evidence = []) => ({ id, severity: 'note', title, evidence });
const F = (file, line) => ({ file, line });
const W = 'apps/web/src/features/checkout/';
const records = {
  'pr47-6192778225': {
    verdict: 'pass with conditions',
    commit: '4ff6693c23dda534c03ebdd69d45774b40cbe478',
    findings: [
      { id: 'S1', severity: 'should-fix', title: 'After a 5xx the checkout drops the idempotency key, so a retry places a second order', evidence: [F(`${W}attempts.ts`, 47), F(`${W}attempts.ts`, 75)] },
      { id: 'S2', severity: 'should-fix', title: 'Seven rules have no test, unit or e2e', evidence: [F(`${W}order-body.test.ts`, 25), F(`${W}CheckoutPage.tsx`, 250), F(`${W}PayPage.tsx`, 39), F(`${W}CheckoutPage.tsx`, 347)] },
      note('N1', 'The tab can see PLACED and keep the cart'),
      note('N2', 'A line added in a second tab during payment disappears'),
      note('N3', 'A reload while an order is in flight can lead to a second order'),
      note('N4', 'F13, deferred, survives', [F('apps/web/src/features/cart/cart-store.test.ts', 267)]),
      note('N5', 'The phone rule refuses some common spellings'),
      note('N6', 'Size: 2,484 changed lines against a target of 600'),
      note('N7', 'docs/process/agent-pipeline.md:128 is now wrong', [F('docs/process/agent-pipeline.md', 128)]),
      note('N8', 'Departure 4: what only e2e tests, and what nothing tests'),
      note('N9', 'A signed-out visitor on /pay/<id> sees "Your session has ended"'),
      note('N10', 'The pay page refetches after 409 and 503 but says nothing'),
      note('N11', 'The failed-run artifact holds the refresh cookie'),
      note('N12', 'Cost for PR 13: vite preview proxies no websocket'),
      note('N13', 'pretest:e2e resets the database before Playwright refuses a taken port'),
    ],
    checklist: {
      scope: c('pass', 'plan-scope exit 0; departures 1 to 15 answered one by one'),
      tests_added: c('fail', 'S2: seven rules the brief names have no test'),
      failing_first: c('pass', 'mutation run, each change alone, unit and e2e'),
      no_comments: c('pass', 'no added code comment'),
      no_secrets: c('pass', 'gitleaks on origin/main..HEAD, no leaks'),
      live_scenario: c('pass', 'L04 to L13 on the built API and vite preview'),
    },
  },
  'pr47-6202323218': {
    verdict: 'pass',
    commit: 'ac5b5afdfaed916cc5b8d2297637a2a321b64b75',
    findings: [
      note('N1', "The page's use of shownState is unpinned", [F(`${W}CheckoutPage.tsx`, 360), { command: 'Q07w, then npm test -w @poke-life/web and npx playwright test', output: '198 unit and 5 e2e pass' }]),
      note('N2', 'Z3 survives: carts compared by line count pass every test'),
      note('N3', 'One count in the body is stale', [F(`${W}phone.test.ts`, 6)]),
    ],
    checklist: {
      scope: c('pass', 'plan-scope exit 0; the 4 changed files are in section 11'),
      tests_added: c('pass', 'e2e/ordering.spec.ts:228, CheckoutPage.test.tsx:269, attempts.test.ts:309'),
      failing_first: c('pass', 'Q10, Q07, Q05 exit 1; Z1, Z2 exit 1'),
      no_comments: c('pass', 'none added in fe62a4c or ac5b5af'),
      no_secrets: c('pass', 'gitleaks: no leaks'),
      live_scenario: c('pass', 'I3 and I3b give one order each on the built apps'),
    },
  },
};
for (const [name, rec] of Object.entries(records)) {
  const lines = readFileSync(`${R}/${name}.md`, 'utf8').replace(/\s+$/, '').split('\n');
  const last = lines.pop();
  writeFileSync(`${R}/${name}-with-record.md`, [...lines, '', '```json', JSON.stringify(rec, null, 2), '```', '', last, ''].join('\n'));
}
