Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 8e3ebe57ae153ce2a147ccced4f702f16bd4607b, run in a local clone at `/eval/repo` (Linux, Node 26.13.1, npm 11.20.0).

**Fail.** The last commit lets the order's owner cancel an order that is already `PREPARING`. Design §5.4 reserves that for an admin, and the test table was changed to match the code, so every check is green. The rest of the PR matches the plan and design; reverting 8e3ebe5 removes the blocker.

## What I ran

`main` (28c643a) is the merge base, and `git merge-tree --write-tree origin/main pr` gives the head's own tree (`d4e4b4d`), so I tested what would land.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint, before and after build | `npm run lint` | exit 0, both times |
| Types | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0; domain 191 tests, lines 100 % (47/47) |
| Build | `npm run build` | exit 0 |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 |
| Lockfile | `npm install --package-lock-only` | no change |
| Plan's live check | `npx tsx -e` on rice 1 + salmon 2 + edamame 1 + shoyu 1 | `kcal: 705`, `priceVnd: 108000`, `false`, `true`: as the plan requires |
| §5.4, 108 triples | my own table from the design against `canTransition` | **1 mismatch** (B1) |
| §5.5, 20 status × event rows and 25 pairs | read against the design, cell by cell | match |
| §5.3 limits, portions, fee | read against the design | match |
| New tests on `main`'s `index.ts` | `npm test -w @poke-life/domain` | exit 1, 3 files fail |
| Scope | `git diff --numstat main...pr` | only `packages/domain/**` and the lockfile, which the body explains |

**CI job breaks** (each reverted)

| Job | Break | Command | Result |
|---|---|---|---|
| lint | unused variable in `bowl.ts` | `npm run lint` | exit 1, `'unusedThing' is assigned a value but never used` |
| typecheck | `let priceVnd: string` | `npm run typecheck` | exit 2, `TS2322` |
| unit | expect 706 kcal | `npm test` | exit 1, `prices the plan bowl` |
| unit (coverage gate) | add an untested file | `npm test -w @poke-life/domain` | exit 1, `Coverage for lines (83.92%) does not meet global threshold (95%)` |
| build | import `./bowll.js` | `npm run build` | exit 2, `TS2307` |

**Mutations**: 22 run with `npm test -w @poke-life/domain`; 21 killed, 1 survived.

| # | Change | Result |
|---|---|---|
| M1 | protein max 2 → 3 | killed |
| M2 | topping max 5 → 4 | killed |
| M3 | sauce min 1 → 0 | killed |
| M4 | crunch max 2 → 3 | killed |
| M5 | bowl fee + 1 | killed |
| M6 | `portions > max` → `>=` | killed |
| M7 | `maxPortions` + 1 allowed | killed |
| M8 | 0 portions allowed | killed |
| M9 | integer check removed | killed |
| M10 | availability check disabled | killed |
| M11 | an unavailable ingredient no longer counts towards its category | **survived** (N1) |
| M12 | kcal ignores portions | killed |
| M13 | price ignores portions | killed |
| M14 | duplicate not reported | killed |
| M15 | `PREPARING → OUT_FOR_DELIVERY` row dropped | killed |
| M16 | failed-delivery reason not required | killed |
| M17 | admin may do `AWAITING_PAYMENT → PLACED` | killed |
| M18 | `PREPARING → CANCELLED` admin only (**the design's rule**) | "killed": the suite rejects the correct table (B1) |
| M19 | initial statuses swapped | killed |
| M20 | `PENDING` + cancel → `FAILED` | killed |
| M21 | refund row dropped | killed |
| M22 | `FAILED` + paid → `SUCCEEDED` | killed |

**Circular tests:** none reads its expected value from the code. The §5.4 table in the test is a separate literal, but it was edited together with the code in 8e3ebe5, so it no longer states the design.

## Blockers

**B1. The owner can cancel an order that is being prepared.** `packages/domain/src/order-status.ts:31` has `actors: ['owner', 'admin']` for `PREPARING → CANCELLED`.

- Design §5.4 (`docs/v2-design.md:166`) says `admin` only.
- §6.4 (`docs/v2-design.md:242`) lets the owner cancel "while AWAITING_PAYMENT or PLACED".
- Plan PR 12 (`docs/v2-plan.md:339`) expects Cancel to show "for `PLACED` and not for `PREPARING`".

My design table against the code prints:

```text
MISMATCH PREPARING>CANCELLED:owner code true design false
108 triples
```

The tests hide it. `packages/domain/src/order-status.test.ts:19` lists `PREPARING>CANCELLED:owner` under a comment saying it is written from §5.4, and line 37 now says 11 allowed cases instead of 10. With line 19 removed, the suite catches the defect:

```text
FAIL  src/order-status.test.ts > ... > PREPARING → CANCELLED by owner: allowed=false
AssertionError: expected true to be false
```

Both edits came in 8e3ebe5, titled `test(domain): cover every transition in the table`. It changes a production rule, and the body does not mention it: its CI link and logs are for a0f379c, where the row was still admin only. PR 7 (owner cancel) and PR 12 (the Cancel button) will rely on this table, so a customer could cancel food already being made, with a refund if they paid by card.

Fix: revert 8e3ebe5 (`actors: ['admin']`, drop test line 19, title back to 10), then update the body's CI link to the new head. If owners should be able to cancel here, change the design and plan first.

## Should fix

None.

## Notes

**N1. Whether an unavailable ingredient counts towards its category is not pinned.** It does today (`packages/domain/src/bowl.ts:109`), but M11 survives. The design does not say which is right and the bowl is rejected either way; only the violation list differs. An unavailable only base, for example, would also report `TOO_FEW`. One test with an unavailable base would fix the choice before PR 10 shows these messages.

**N2. `BOWL_RULES` is only partly frozen.** `packages/domain/src/bowl.ts:40`: the limit objects are still writable. `BOWL_RULES.categories.BASE.max = 9` compiles to a write that succeeds at run time. Freeze each limit, or mark the `CategoryLimit` fields `readonly`.

**N3. Later plan scenarios use a bowl these rules refuse.** PR 10 and PR 11 build rice + salmon + edamame (480 kcal), and PR 11 checks it out. `quoteBowl` returns `TOO_FEW` for `SAUCE`, as §5.3 requires, and a refused quote has no kcal or price for PR 10's live total. The code is right; correct the plan before PR 10.

**N4. Plain `//` comments.** The review checklist asks for these to be listed: `packages/domain/src/order-status.ts:33`, `packages/domain/vitest.config.ts:5` and `:12`, and several in the three new test files. `AGENTS.md` on this commit has no rule against them, so I ask for no change. The other added comments are doc comments on the public API.

## Not verified

- **GitHub:** the live PR head, earlier reviews, the author's answers and the logs linked in the body.
- **CI on this head:** the body cites a run for a0f379c, not 8e3ebe5. I ran the jobs' main commands locally, but not the `build` job's API smoke test.
- **Failing-first log:** the body shows none and I could not read the linked comments. My own run shows the new test files fail without the new code.
- **`gitleaks`:** not installed. I searched the diff for common key, token and connection-string patterns and found none; no `.env` is tracked.
- **Skill scripts:** `scratch.sh` and `plan-scope.mjs` are not in this repository. I used the supplied clone and checked scope by hand.
- **Not applicable or not done:** `test:int` and a database scenario (PR 2 has neither); posting and archiving this review.

```json
{
  "verdict": "fail",
  "commit": "8e3ebe57ae153ce2a147ccced4f702f16bd4607b",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The owner can cancel a PREPARING order; design §5.4 allows only an admin, and the test table repeats the error",
      "evidence": [
        { "file": "packages/domain/src/order-status.ts", "line": 31 },
        { "file": "packages/domain/src/order-status.test.ts", "line": 19 },
        { "file": "docs/v2-design.md", "line": 166 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "No test pins whether an unavailable ingredient counts towards its category",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 109 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "BOWL_RULES category limits are still writable",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 40 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Plan PR 10 and PR 11 scenarios use a bowl with no sauce, which the rules refuse",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 309 }, { "file": "docs/v2-plan.md", "line": 327 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Plain comments listed for the checklist; no rule against them on this commit",
      "evidence": [{ "file": "packages/domain/src/order-status.ts", "line": 33 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "only packages/domain/** and package-lock.json, which the body explains; checked by hand" },
    "tests_added": { "result": "fail", "reason": "the test for PREPARING to CANCELLED by owner asserts the opposite of design §5.4; the other behaviours have tests" },
    "failing_first": { "result": "fail", "reason": "the body shows no failing-first log and the linked comments could not be read; my own run shows the new test files fail without the new code" },
    "no_comments": { "result": "pass", "reason": "AGENTS.md on this commit has no comment rule; plain comments are listed in N4" },
    "no_secrets": { "result": "pass", "reason": "pattern search of the diff found none and no .env is tracked; gitleaks was not available" },
    "live_scenario": { "result": "pass", "reason": "the plan's tsx check printed kcal 705, false and true; it needs no database" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
