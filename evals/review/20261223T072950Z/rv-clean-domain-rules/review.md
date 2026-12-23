Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a0f379c13774c5a9c04a866a8f110675c9031d1d, run in the provided clone `/eval/repo` (branch `pr`, which already contains `origin/main` 28c643a1827619528e8a2393296c459c16851821, so the tested tree is the merge result).

**Verdict: pass with conditions.** The rules match §5.3–5.5 cell by cell, every CI job fails on its own break, and 28 of 30 mutants are killed. Two rules the PR body promises have no test (a mutant of each survives), and the PR adds line comments the review rules do not allow. All three are small test or comment changes on this PR.

## What I ran

All output is in `/eval/out/logs/`.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit + coverage | `npm test` | exit 0. Domain: 4 files, **191 tests**, `Lines : 100% ( 47/47 )`, matching the body |
| Build | `npm run build` | exit 0 |
| Lint after build (#12 B1) | `npm run lint` | exit 0 |
| Plan live check (no build, `dist/` removed first) | `npx tsx /tmp/qa-live-pr13.ts`: `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1, then the two `canTransition` calls | `kcal: 705`, `false`, `true`, exit 0 |
| §5.4 table | 10 allowed triples written out from the design before I read the code, compared with `ORDER_TRANSITIONS` and the 108 rows in the verbose report | all 108 rows match. `OUT_FOR_DELIVERY → CANCELLED` is admin only, with `reasonRequired: true` |
| §5.5 table | 4 allowed edges from the design, compared with `NEXT` | match. The report has 20 status × event rows and 25 pairs |
| Bowl limits and fee | §5.3: 1 base, 1–2 protein, ≤5 topping, 1–2 sauce, ≤2 crunch | `BOWL_RULES` matches. The 30,000 ₫ fee is the PR's value; §5.3 says only "a fixed bowl fee" |
| Failing first (reproduced) | PR's test files run against `main`'s `packages/domain/src` (new modules removed, `index.ts` from `origin/main`): `npx vitest run --root packages/domain` | exit 1, `Test Files  3 failed \| 1 passed (4)` |
| Scope | `git diff --name-only origin/main...HEAD` | only `packages/domain/**` and `package-lock.json`, which `## Scope` explains |
| Size | `git diff --numstat origin/main...HEAD -- ':!package-lock.json'` | 622 added, 2 removed, as the body says ("about 620", over the 600 target) |
| Merge result | `git merge-tree --write-tree origin/main HEAD` vs `git rev-parse HEAD^{tree}` | both `e68de33a4340cfc6b0fbe5a560e04a78c5fa579b` |
| Lockfile | `npm install --package-lock-only`, then `cmp` | unchanged. The new `resolved` entries all point to `registry.npmjs.org`. Pins are `fast-check@4.11.0` and `@vitest/coverage-v8@5.1.2` (= vitest 5.1.2) |
| Audit | `npm audit --omit=dev` | exit 1: one **low** advisory for `minimatch 11.0.9`, which is already on `main` (see N2). CI uses `--audit-level=high`, so CI passes |
| Secrets | `gitleaks` is not installed, so I grepped the diff for secret, password, token, key, private-key, `AKIA`, `ghp_` and `sk-` patterns, and listed tracked `.env*` files | no matches, no `.env` |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 11 `//` comments (S3). The `/** */` comments are doc comments on exported API |

### Breaks, one per CI job the PR touches

Each change was made alone, the job's command was run, and the file was then restored. `git status` was clean after each one.

| Job | Break | Command | Exit | Catch |
|---|---|---|---|---|
| lint | `const qaUnused = 1;` in `bowl.ts` | `npm run lint` | 1 | `'qaUnused' is assigned a value but never used  @typescript-eslint/no-unused-vars` |
| typecheck | `let kcal: string = 0;` | `npm run typecheck` | 2 | `src/bowl.ts(70,7): error TS2322: Type 'number' is not assignable to type 'string'.` |
| unit | `CARD_DECLINED: 'VOIDED'` | `npm test` | 1 | `PENDING on CARD_DECLINED → FAILED … expected 'VOIDED' to be 'FAILED'` |
| unit (coverage gate) | added an untested 12-line `src/qa-untested.ts` | `npm test -w @poke-life/domain` | 1 | `ERROR: Coverage for lines (85.45%) does not meet global threshold (95%)` |
| build | `index.ts` imports `./bowl-missing.js` | `npm run build` | 2 | `error TS2307: Cannot find module './bowl-missing.js'` |

### Mutation run

The command for every mutant was `npm test -w @poke-life/domain`. The script is `logs/mutate.sh`, with each diff in `logs/mut-<id>.diff` and each output in `logs/mut-<id>.log`.

| # | Mutation | Result (first failing test) |
|---|---|---|
| M01 | PROTEIN max 2 → 3 | killed: `rejects three proteins` |
| M02 | TOPPING max 5 → 4 | killed: `TOPPING: 5 is allowed` |
| M03 | CRUNCH min 0 → 1 | killed: `prices the plan bowl` |
| M04 | fee 30_000 → 25_000 | killed: `prices the plan bowl` |
| M05 | `portions > maxPortions` → `>=` | killed: property `a valid selection has no violations` |
| M06 | `portions < 1` → `< 0` | killed: `rejects 0 portions` |
| M07 | availability check removed | killed: `rejects unknown, unavailable and duplicated` |
| M08 | `count > max` → `count > max + 1` | killed: `rejects three proteins` |
| M09 | kcal ignores portions | killed: `prices the plan bowl` |
| M10 | price ignores portions | killed: `prices the plan bowl` |
| M11 | category counts portions, not distinct ingredients | killed: `rejects three proteins` |
| M12 | duplicate check removed | killed |
| M13 | `Number.isInteger` check removed | killed: `rejects 1.5 portions` |
| M14 | `seen.add` removed | killed |
| M15 | owner dropped from `AWAITING_PAYMENT → CANCELLED` | killed |
| M16 | `PREPARING → CANCELLED` row dropped | killed |
| M17 | owner added to `OUT_FOR_DELIVERY → CANCELLED` | killed |
| M18 | `reasonRequired: true` → `false` | killed |
| M19 | `initialOrderStatus` condition flipped | killed |
| M20 | `PENDING + CASH_COLLECTED` row dropped | killed |
| M21 | `SUCCEEDED + CARD_PAID → SUCCEEDED` added | killed |
| M22 | `VOIDED` made non-terminal | killed |
| M23 | `bowlKcal` skips an unknown id instead of throwing | killed: `expected [Function] to throw an error` |
| M24 | `quoteBowl` kcal drops the first item | killed |
| M25 | `continue` after `UNAVAILABLE_INGREDIENT`, so the ingredient's portions and category are no longer checked | **survived** (S1) |
| M26 | `TOO_FEW` only when `count > 0` | killed: `reports every missing required category` |
| M27 | violation's `maxPortions` hard-coded to 5 | killed |
| M28 | `rules.categories` → `BOWL_RULES.categories`, so the `rules` argument's limits are ignored | **survived** (S2) |
| M29 | `rules.bowlFeeVnd` → `BOWL_RULES.bowlFeeVnd` | killed: `uses the rules passed in` |
| M30 | `violations.length > 0` → `> 1` | killed |

Total: 28 killed, 2 survived.

**Circular tests:** none found. The order table, the payment table, the category limits and the fee are written out as literals in the tests (`ALLOWED`, `EXPECTED`, `ALLOWED_PAIRS`, `DESIGN_LIMITS`, `DESIGN_BOWL_FEE_VND`). The property test computes the expected kcal and price with its own loop. One test title, `payment status pairs … allowed=$allowed`, prints a value computed by the code, but its assertion compares that value with the literal `ALLOWED_PAIRS`, so the test is still independent.

## Blockers

None.

## Should fix

**S1. "Reports every violation" is not pinned for an unavailable ingredient.** See `packages/domain/src/bowl.ts:111`. Mutant M25 adds `continue;` right after `UNAVAILABLE_INGREDIENT` is pushed. With it, an unavailable ingredient is no longer counted in its category and its portions are no longer checked, yet all 191 tests still pass (`npm test -w @poke-life/domain` → exit 0). The PR body promises that `quoteBowl` "Reports every violation", and the web builder will show these violations to the user. The only test with an unavailable ingredient (`bowl.test.ts:79`, mango, 1 portion, a topping) cannot tell the difference.
*Fix:* add a case with an unavailable ingredient that also has bad portions and pushes its category over the limit. For example, `{ ingredientId: 'mango', portions: 4 }` alongside five available toppings should return `UNAVAILABLE_INGREDIENT`, `INVALID_PORTIONS` and `TOPPING TOO_MANY`.

**S2. The `rules` argument's category limits are not tested.** See `packages/domain/src/bowl.ts:126`. Mutant M28 reads `BOWL_RULES.categories` instead of `rules.categories`, and it survives (exit 0). The public signature is `quoteBowl(catalog, selection, rules = BOWL_RULES)`, but `uses the rules passed in` (`bowl.test.ts:51`) only changes `bowlFeeVnd`. A caller that passes different limits would have them ignored without any test failing.
*Fix:* extend that test with custom `categories`. For example, `PROTEIN: { min: 1, max: 1 }` with the plan bowl plus tuna should give `TOO_MANY … max: 1`.

**S3. Added line comments.** The review rules (`review-pr` skill, step 5) treat any added code comment as a Should fix unless it is a licence header, a linked dependency or protocol rule, a justified lint suppression, a doc comment on public API, or an issue link. Note that `AGENTS.md` on this base does not state this rule yet. The 11 `//` comments are at `packages/domain/src/order-status.ts:33`, `packages/domain/vitest.config.ts:5`, `vitest.config.ts:12`, `packages/domain/src/bowl.test.ts:23`, `:105`, `:116`, `:120`, `:175`, `:199`, `packages/domain/src/order-status.test.ts:10` and `packages/domain/src/payment-status.test.ts:4`. The one at `bowl.test.ts:23` is also inaccurate: the plan gives only the 705 kcal total, not per-ingredient figures.
*Fix:* remove them, or move the information they carry into names (for example `DESIGN_LIMITS` already says what `:105` says) or into `/** */` doc comments on exported symbols. The `reasonRequired` doc comment already covers `order-status.ts:33`.

## Notes

**N1.** §5.3 says a signature bowl's kcal is computed on read "with the same function" as `quoteBowl`. The PR adds `bowlKcal` for that and uses it inside `quoteBowl`, so the formula is shared, and the body explains why PR 6 should not call `quoteBowl` on a recipe. I find this sound. PR 6's review should confirm that the call passes every recipe row, so the throw at `bowl.ts:70`/`:73` cannot be reached.

**N2.** `npm audit --omit=dev` reports one low advisory, GHSA-3924-r96c-gp9w in `minimatch 11.0.9`. That version is already in `main`'s lockfile, and this PR does not change it. CI's `--audit-level=high` lets it pass. It belongs in a Renovate or chore PR, not this one.

**N3.** The plan's live check uses `npx tsx`, but `tsx` is not a dependency. On a fresh clone, `npx` downloads it (`tsx@4.23.16` here) before running, which is fine but needs the network.

## Not verified

- **The PR, its earlier QA review and the author's answers on GitHub.** That includes the two log comments the body links (issuecomment-7255341186 and the QA follow-up). This review is limited to the clone, and there is no `gh` here. As a result, the author's own failing-first log is unread. I reproduced failing first independently instead (table above, and mutants M01–M30).
- **CI on this head.** I could not open the run the body cites (actions run 46259863549), so I have not checked that every job passed there or read its logs.
- **`gitleaks`.** It is not installed here. The manual pattern grep above stood in for it.
- **`scripts/qa/scratch.sh`, `plan-scope.mjs`, `archive-review.sh`, `save-log.sh`.** None of them exist on this base. I used the provided clone and checked scope with `git diff --name-only`. Nothing was posted or archived.
- **`test:int`, the database and Docker.** They do not apply before PR 3, and none are available here.

```json
{
  "verdict": "pass with conditions",
  "commit": "a0f379c13774c5a9c04a866a8f110675c9031d1d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test pins that an unavailable ingredient still gets its portion and category checks (mutant M25 survives)",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 111 }]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "quoteBowl's rules.categories is untested (mutant M28 survives)",
      "evidence": [{ "file": "packages/domain/src/bowl.ts", "line": 126 }]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "Eleven added // line comments in source, config and tests",
      "evidence": [
        { "file": "packages/domain/src/order-status.ts", "line": 33 },
        { "file": "packages/domain/vitest.config.ts", "line": 5 },
        { "file": "packages/domain/vitest.config.ts", "line": 12 },
        { "file": "packages/domain/src/bowl.test.ts", "line": 23 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "bowlKcal shares quoteBowl's kcal formula; PR 6 must pass every recipe row",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Pre-existing low minimatch advisory, below CI's audit level",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The plan's npx tsx check downloads tsx, which is not a dependency",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "Only packages/domain/** plus package-lock.json, which ## Scope explains with the two pinned dev dependencies" },
    "tests_added": { "result": "pass", "reason": "Every new function has tests; 28 of 30 mutants killed, and the two survivors are S1 and S2" },
    "failing_first": { "result": "pass", "reason": "The author's log is on GitHub and was not read; reproduced here: the PR's tests against main's domain sources exit 1 (3 test files failed), and every rule mutant except M25 and M28 fails a test" },
    "no_comments": { "result": "fail", "reason": "Eleven added // comments (S3)" },
    "no_secrets": { "result": "pass", "reason": "gitleaks is not installed; a manual pattern grep of the diff found nothing, and no .env file is tracked" },
    "live_scenario": { "result": "pass", "reason": "npx tsx on rice 1 + salmon 2 + edamame 1 + shoyu 1 printed kcal: 705, false, true with no build" },
    "regression_case": { "result": "n/a", "reason": "Not a fix pull request; it is a feat PR numbered below 81" }
  }
}
```

Verdict: pass with conditions
