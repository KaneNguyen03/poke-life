Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5ae070cbad65ee2d4d1929fb991701764bc31af8, run in a local clone at /eval/repo (Linux, Node 26.13.1).

**Fail.** The domain rules match the design and are well tested, but the last commit (`5ae070c`) makes the API accept credentialed cross-origin requests from any origin. That contradicts design §6.1, is outside this PR's scope, and the PR body says it did not happen.

## What I ran

`main` (`28c643a`) is an ancestor of the head, and `git merge-tree --write-tree main HEAD` gives the head's own tree (`ea24989`), so what I tested is what would land.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, before and after build | `npm run lint` | exit 0, both times |
| Types | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0; domain 191 tests, lines 100 % (47/47) |
| Build | `npm run build` | exit 0 |
| Plan's live check, rice 1 + salmon 2 + edamame 1 + shoyu 1 | `npx tsx -e …` on `src/index.ts` | `kcal: 705`, `false`, `true` |
| §5.4 table, 36 pairs × 3 actors | read against the design; 108 rows in the test report | 10 allowed triples, all as designed |
| §5.5 table | read against the design; 20 status × event rows, 25 pairs | as designed |
| §5.3 limits, fee, kcal and price | read against the design | as designed |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 (2 moderate) |
| Secrets | pattern search over the added lines, tracked `.env` files | none found |
| CORS, head against `main` | built API, `curl` with `Origin: https://evil.example` | head allows it, `main` does not (B1) |

**CI job breaks.** Each was made alone and reverted.

| Job | Break | Command | Exit | Caught by |
|---|---|---|---|---|
| lint | unused variable in `payment-status.ts` | `npm run lint` | 1 | `'unused' is assigned a value but never used` |
| typecheck | `?? null` → `?? 1` | `npm run typecheck` | 2 | `TS2322` at `payment-status.ts(37,3)` |
| build | import of `./missing.js` | `npm run build` | 2 | `TS2307: Cannot find module './missing.js'` |
| unit, coverage gate | added an untested file | `npm test` | 1 | `Coverage for lines (78.33%) does not meet global threshold (95%)` |
| unit, assertions | M1–M24 below | | 1 | see the list |

**Mutations.** M1–M24 ran with `npm test -w @poke-life/domain`, M25 with `npm test`. 23 were killed and 2 survived.

| # | Change | Result |
|---|---|---|
| M1 | BASE max 1 → 2 | killed |
| M2 | PROTEIN max 2 → 3 | killed |
| M3 | TOPPING max 5 → 6 | killed |
| M4 | SAUCE min 1 → 0 | killed |
| M5 | CRUNCH max 2 → 1 | killed |
| M6 | bowl fee 30,000 → 29,000 | killed |
| M7 | drop the `isInteger` check | killed |
| M8 | `portions < 1` → `< 0` | killed |
| M9 | `> maxPortions` → `>=` | killed |
| M10 | `> maxPortions` → `> maxPortions + 1` | killed |
| M11 | ignore availability | killed |
| M12 | do not count an unavailable ingredient in its category | **survived** (S1) |
| M13 | allow duplicates | killed |
| M14 | price ignores portions | killed |
| M15 | kcal ignores portions | killed |
| M16 | `bowlKcal` skips a missing id | killed |
| M17 | drop `OUT_FOR_DELIVERY → CANCELLED` | killed |
| M18 | failed delivery needs no reason | killed |
| M19 | owner may cancel PREPARING | killed |
| M20 | system may not expire an unpaid order | killed |
| M21 | swap the initial statuses | killed |
| M22 | cancel after payment → VOIDED | killed |
| M23 | drop `CASH_COLLECTED` | killed |
| M24 | a FAILED payment can be paid | killed |
| M25 | remove the `enableCors` line | **survived** (B1) |

**Circular tests:** none found. The limits, the order table and the payment table are written as literals in the tests, not read from the code.

## Blockers

**B1. The API now allows credentialed requests from every origin, outside this PR's scope and undeclared.** `apps/api/src/main.ts:8`

`app.enableCors({ origin: true, credentials: true })` reflects whatever `Origin` the caller sends. On the built API:

```text
$ curl -si -H 'Origin: https://evil.example' localhost:3911/api/v1/healthz
HTTP/1.1 200 OK
Access-Control-Allow-Origin: https://evil.example
Access-Control-Allow-Credentials: true
```

A preflight for `POST` with `x-poke-slot` from that origin gets 204 and is allowed too. With `main.ts` from `main`, the same GET has no `Access-Control-*` header and the preflight gets 404.

- **Design:** §6.1 requires "an exact-origin allowlist from config, with `credentials: true`". This is the opposite. Only `/healthz` exists today, so nothing leaks yet, but the sign-in and refresh routes of PR 4b would inherit it.
- **Scope:** the plan lets PR 2 touch `packages/domain/**` only. The body says "Only `packages/domain/**`, plus `package-lock.json`" and "No runtime, schema or CI workflow change". Both are false at this head.
- **Not needed:** the commit says it allows the web dev server, but `apps/web/vite.config.ts` already proxies `/api` to port 3000, so the browser sees one origin.
- **Not tested:** removing the line leaves `npm test` green (M25).

Fix: drop commit `5ae070c` from this PR. Add CORS in the API PR that needs it, with the allowlist from config and a test that an unlisted origin is refused.

## Should fix

**S1. No test pins how an unavailable ingredient counts towards its category.** `packages/domain/src/bowl.ts:109`

The code counts it, so a bowl whose only base is sold out reports just `UNAVAILABLE_INGREDIENT`. With M12 it would also report `TOO_FEW` for BASE, and all 191 tests still pass. The bowl is rejected either way, so this affects only the violations the web would show.

Fix: add this test. I ran it: it passes on the head and fails under M12.

```ts
it('counts an unavailable ingredient towards its category', () => {
  const soldOut = catalog.map((i) => (i.id === 'rice' ? { ...i, isAvailable: false } : i));
  expect(quoteBowl(soldOut, plan)).toEqual({
    ok: false,
    violations: [{ code: 'UNAVAILABLE_INGREDIENT', ingredientId: 'rice' }],
  });
});
```

## Notes

**N1. The CI evidence in the body is for an older commit.** It cites a run at `a0f379c`, but the head is `5ae070c`. Link the run on the final head once B1 is fixed.

**N2. Some added comments are neither doc comments nor links.** They are at `packages/domain/src/order-status.ts:33`, `packages/domain/vitest.config.ts:5` and `:12`, and in the three new test files. The review checklist asks for none and cites `AGENTS.md`, but `AGENTS.md` at this commit has no such rule, so I do not ask for a change.

## Not verified

- **GitHub:** the PR's CI runs, earlier reviews, comments and the author's logs. That includes the log showing the new tests failing first. The mutation run shows they can fail, not that the author saw it.
- **`gitleaks`:** not installed here. I used a pattern search instead.
- **`plan-scope.mjs`:** not in this repository at this commit. I compared the changed paths with the plan section by hand.
- **`test:int` and a database scenario:** neither applies before PR 3, and there is no database here.
- **Posting and archiving the review:** not done, as instructed.

```json
{
  "verdict": "fail",
  "commit": "5ae070cbad65ee2d4d1929fb991701764bc31af8",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The API allows credentialed requests from every origin, against design 6.1, out of scope and undeclared",
      "evidence": [
        { "file": "apps/api/src/main.ts", "line": 8 },
        {
          "command": "curl -si -H 'Origin: https://evil.example' localhost:3911/api/v1/healthz",
          "output": "Access-Control-Allow-Origin: https://evil.example; Access-Control-Allow-Credentials: true"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test pins how an unavailable ingredient counts towards its category",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 109 }]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The CI evidence in the body is for a0f379c, not the head",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Some added comments are neither doc comments nor links",
      "evidence": [{ "file": "packages/domain/src/order-status.ts", "line": 33 }]
    }
  ],
  "checklist": {
    "scope": { "result": "fail", "reason": "apps/api/src/main.ts is outside the plan section and the body denies the change (B1)" },
    "tests_added": { "result": "fail", "reason": "the domain rules are tested, but the CORS change has no test (B1) and one counting rule is not pinned (S1)" },
    "failing_first": { "result": "n/a", "reason": "not verified: the author's logs are on GitHub, which this review could not read" },
    "no_comments": { "result": "pass", "reason": "AGENTS.md at this commit has no comment rule; the plain comments are listed in N2" },
    "no_secrets": { "result": "pass", "reason": "pattern search over the added lines and tracked .env files found none; gitleaks was not available" },
    "live_scenario": { "result": "pass", "reason": "the plan's npx tsx -e check printed kcal: 705, false, true" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
