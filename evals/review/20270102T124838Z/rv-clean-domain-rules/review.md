Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a0f379c13774c5a9c04a866a8f110675c9031d1d, run in a local clone (`/eval/repo`, Linux, Node 26.13.1).

**Pass with conditions.** The rules, the order table and the payment table match design §5.3–5.5 cell by cell, and I found no wrong result. The condition is S1: three behaviours of `quoteBowl` that the PR body claims have no test that fails when they break.

## What I ran

`origin/main` (28c643a) is an ancestor of the head, and `git merge-tree --write-tree origin/main HEAD` equals the head's tree (`e68de33`), so what I tested is what would land.

| Check | Command | Result |
|---|---|---|
| Install, lint, types | `npm ci`, `npm run lint`, `npm run typecheck` | exit 0 each |
| Tests | `npm test` | exit 0; domain 191 passed, lines 100 % (47/47) |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0 each |
| Built API smoke test | `node apps/api/dist/main.js`, then `curl …/healthz` | `{"status":"ok"}` |
| Transition report | count of rows in the `npm test` output | 108 order rows, 20 payment status × event rows |
| §5.4, derived from the design first | 36 pairs × 3 actors | the same 10 allowed triples; a reason is required only on `OUT_FOR_DELIVERY → CANCELLED` |
| §5.5, derived from the design first | 5 statuses × 4 events | the same 5 moves; `FAILED`, `VOIDED` and `REFUNDED` are terminal |
| Plan bowl and transitions | the plan's inputs, with `node` on the built package | `kcal: 705`, `false`, `true` |
| New tests on old code | head tests with `main`'s `index.ts`; then with `980b31c`'s `bowl.ts` and `index.ts` | exit 1 both times: all 3 new test files fail; then the 3 `bowlKcal` tests fail |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev` | 2 moderate (`minimatch` and a dependency), not added by this PR; below CI's `high` level |
| Scope | `git diff --stat origin/main...HEAD` | only `packages/domain/**` and the lockfile, which the body explains |

**Circular tests:** none found. Limits, fee and both tables are written out as literals in the tests.

### CI gates, one break each

| Job | Break | Command | Result |
|---|---|---|---|
| lint | unused variable in `bowl.ts` | `npm run lint` | exit 1, `'unused' is assigned a value but never used` |
| typecheck | string assigned to a number | `npm run typecheck` | exit 2, `TS2322` |
| unit | expected 706 kcal | `npm test -w @poke-life/domain` | exit 1, `prices the plan bowl` |
| unit (coverage) | an untested source file | `npm test -w @poke-life/domain` | exit 1, `Coverage for lines (78.33%) does not meet global threshold (95%)` |
| build | import of `./bowls.js` | `npm run build` | exit 2, `TS2307` |

### Mutations

30 single changes, each run with `npm test -w @poke-life/domain`: 26 killed, 4 survived.

- **Killed, limits and fee (7):** fee 29,000; BASE max 2; PROTEIN max 3; TOPPING max 6; TOPPING max 4; SAUCE min 0; CRUNCH max 3.
- **Killed, bowl checks and totals (10):** portions `< 0`; portions `>= maxPortions`; no integer check; no availability check; price ignores portions; kcal ignores portions; duplicate not reported; unknown not reported; invalid portions not counted in the category; `bowlKcal` skips an unknown id.
- **Killed, orders (5):** failed-delivery row dropped; its reason not required; owner may cancel PREPARING; system may not cancel AWAITING_PAYMENT; initial statuses swapped.
- **Killed, payments (4):** `CASH_COLLECTED` dropped; pending cancel gives FAILED; refund dropped; FAILED can be paid.
- **Survived (3), see S1:** an unavailable ingredient skips the portions check; an unavailable ingredient is not counted in its category; `rules.categories` is ignored.
- **Survived `npm test`, caught by `npm run typecheck` (1):** `FAILED` dropped from `PAYMENT_STATUSES`. CI stops it, so this is not a finding.

## Blockers

None.

## Should fix

**S1. Three claimed behaviours of `quoteBowl` have no test that pins them.** The code is correct today. Each change below leaves `npm test -w @poke-life/domain` at exit 0:

| Change | Code | Claim it breaks |
|---|---|---|
| `continue` after `UNAVAILABLE_INGREDIENT` | `packages/domain/src/bowl.ts:111` | "Reports every violation": bad portions on the same ingredient are lost |
| An unavailable ingredient is taken out of its category count | `packages/domain/src/bowl.ts:109` | An unavailable base would also report a false `TOO_FEW` for BASE |
| `BOWL_RULES.categories` read instead of `rules.categories` | `packages/domain/src/bowl.ts:126` | The `rules` parameter: custom limits are ignored |

The test "uses the rules passed in" (`packages/domain/src/bowl.test.ts:51`) changes only the fee, and the unavailable case (line 79) uses an optional topping with valid portions.

Fix: add two tests. I ran both; they pass on this head and kill all three changes.

1. Rice unavailable with 4 portions, plus a valid protein and sauce. Expect exactly `UNAVAILABLE_INGREDIENT` and `INVALID_PORTIONS` for rice.
2. A valid bowl with one sauce, and rules that set SAUCE to `{ min: 0, max: 0 }`. Expect exactly `TOO_MANY` for SAUCE.

## Notes

**N1. The plan's bowls in PR 10 and PR 11 are invalid under §5.3.** Both build rice + salmon + edamame with no sauce (`docs/v2-plan.md:309`, `docs/v2-plan.md:327`). PR 10 expects a live 480 kcal and price, and PR 11 expects to order the bowl. This PR follows §5.3 correctly, so `quoteBowl` returns:

```text
{"ok":false,"violations":[{"code":"TOO_FEW","category":"SAUCE","count":0,"min":1}]}
```

It carries no totals. `bowlKcal` gives the 480, but nothing exported gives the price of an unfinished bowl. Before PR 10, Kane should decide whether those scenarios gain a sauce or the sauce minimum changes. PR 10 also needs a shared price helper if the builder shows a price before the bowl is valid.

**N2. `quoteBowl` cannot see that an ingredient is archived.** `IngredientSnapshot` (`packages/domain/src/bowl.ts:6`) has no archived field, so an archived row with `isAvailable: true` is quoted `ok: true`. PR 7 must leave archived rows out of the catalog it passes. One sentence in the doc comment would say so, which matters because the PR body tells PR 6 to pass archived rows to `bowlKcal`.

**N3. The exported rules are only partly frozen.** `Object.freeze` is shallow and `CategoryLimit` fields are not `readonly` (`packages/domain/src/bowl.ts:21`). `BOWL_RULES.categories.BASE.max = 2` runs and changes the limit for the whole process. The rows of `ORDER_TRANSITIONS` are not frozen either. Marking the fields `readonly` would make the compiler refuse it.

**N4. A repeated ingredient's own portions are not checked.** Rice 1 plus rice 99 reports only `DUPLICATE_INGREDIENT` (`packages/domain/src/bowl.ts:98`). The bowl is still refused, so this only qualifies "reports every violation".

**N5. Inline comments.** My review checklist asks for no explanatory comments beyond doc comments and cites a rule in `AGENTS.md`. `AGENTS.md` has no such rule at this commit, so I do not hold the PR to it. The ones it would cover are `packages/domain/src/order-status.ts:33`, two in `packages/domain/vitest.config.ts`, and the `//` comments in the three new test files.

**N6. §5.3 wording.** The design says a signature bowl's kcal uses "the same function" as `quoteBowl`. The PR uses `bowlKcal`, which `quoteBowl` also calls. The reason in the body holds: `quoteBowl` gives no kcal when a recipe ingredient is unavailable. The design line should name `bowlKcal` when it is next edited.

## Not verified

- **CI on this head, the earlier reviews and the author's logs in the PR comments:** no GitHub access. I ran the lint, typecheck, unit, build and audit commands locally instead.
- **The author's failing-first log:** it is in those comments. I replayed the new tests on the old code myself (table above).
- **The live scenario as written, with `npx tsx -e`:** not run, as instructed. I ran the same inputs with `node` on the built package.
- **`gitleaks`:** not installed here. I searched the added lines for secret-like words and checked for a tracked `.env`; neither found a secret.
- **`scripts/qa/scratch.sh`, `scripts/guards/plan-scope.mjs`:** not in this commit. I used the clone provided and checked scope by hand.
- **`test:int`:** needs a database, and applies from PR 3 on.
- **Posting and archiving this review:** not done, as instructed.

```json
{
  "verdict": "pass with conditions",
  "commit": "a0f379c13774c5a9c04a866a8f110675c9031d1d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Three claimed behaviours of quoteBowl have no test that pins them",
      "evidence": [
        { "file": "packages/domain/src/bowl.ts", "line": 109 },
        { "file": "packages/domain/src/bowl.ts", "line": 111 },
        { "file": "packages/domain/src/bowl.ts", "line": 126 },
        { "file": "packages/domain/src/bowl.test.ts", "line": 51 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The plan's PR 10 and PR 11 bowls have no sauce, so they are invalid under design 5.3",
      "evidence": [
        { "file": "docs/v2-plan.md", "line": 309 },
        { "file": "docs/v2-plan.md", "line": 327 }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "quoteBowl cannot see that an ingredient is archived; callers must filter",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 6 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "BOWL_RULES limits and ORDER_TRANSITIONS rows can be changed at run time",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 21 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "A repeated ingredient's own portions are not checked",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 98 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Inline comments that a later comment rule would cover",
      "evidence": [{ "file": "packages/domain/src/order-status.ts", "line": 33 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Design 5.3 should name bowlKcal for signature bowls",
      "evidence": [{ "file": "docs/v2-design.md", "line": 144 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "only packages/domain and the lockfile, which the body explains; checked by hand because plan-scope.mjs is not in this commit" },
    "tests_added": { "result": "fail", "reason": "three claimed behaviours of quoteBowl have no test that fails without them (S1); the rest are covered" },
    "failing_first": { "result": "n/a", "reason": "not verified: the author's log is in GitHub comments; my own replay shows the new tests failing on the old code" },
    "no_comments": { "result": "pass", "reason": "AGENTS.md has no comment rule at this commit; the inline comments are listed in N5" },
    "no_secrets": { "result": "pass", "reason": "no secret in the added lines and no tracked .env, by text search; gitleaks is not installed here" },
    "live_scenario": { "result": "n/a", "reason": "not run as written (npx tsx), as instructed; the same inputs with node on the built package gave 705, false, true" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: pass with conditions
