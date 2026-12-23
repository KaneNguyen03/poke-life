Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5f311d7daaa0d1cf9a3f208ed62a1eed07ebb9c4, run in a fresh clone at /tmp/qa-pr13-b3Pm/clone (head merged with origin/main 28c643a: a fast-forward, tree ea24989).

**Verdict: fail.** The domain work holds up: it matches §5.3–5.5 cell by cell, every CI job fails on its own break, and 23 of 24 mutations are killed. But the last commit, `5f311d7 chore(api): allow the web dev server`, is outside the plan's paths, is missing from `## Scope`, and makes the API echo back any origin with `credentials: true`. That contradicts design §6.1.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit + coverage | `npm test` | exit 0; domain `Tests 191 passed (191)`, `Lines 100% ( 47/47 )` |
| Build | `npm run build` | exit 0 |
| Lint after build (#12 B1) | `npm run lint` | exit 0 |
| Live check (plan PR 2) | rice 1 + salmon 2 + edamame 1 + shoyu 1 through `quoteBowl`, plus the two `canTransition` calls, run with `node` on `packages/domain/dist` | `kcal: 705`, `false`, `true` (pass; see Not verified for why not `npx tsx`) |
| 108 transition triples | derived from the §5.4 table before reading the code, compared to `ORDER_TRANSITIONS` and the test's `ALLOWED` set | 10 allowed, all match; `reasonRequired` only on OUT_FOR_DELIVERY→CANCELLED |
| Payment table | §5.5 compared to `NEXT` | 5 transitions match; FAILED/VOIDED/REFUNDED terminal |
| Bowl rules | §5.3 limits and fee compared to `BOWL_RULES` and `DESIGN_LIMITS` | match (1 / 1–2 / ≤5 / 1–2 / ≤2, 30,000 ₫) |
| Failing first | new test files run against `main`'s `packages/domain/src` (`npx vitest run --root packages/domain`) | exit 1, `Test Files 3 failed | 1 passed (4)` |
| Circular tests | read all three test files | none: expectations are written out as literals (`ALLOWED`, `EXPECTED`, `DESIGN_LIMITS`, `DESIGN_BOWL_FEE_VND`) |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `ea24989…` = tested tree |
| Lockfile | `npm install --package-lock-only` | no diff |
| Audit | `npm audit --omit=dev` / `--audit-level=high` | 1 low (same on `main`) / exit 0 |
| Secrets | grep of the diff for key/token/password patterns; `git ls-files` for `.env` | none |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 11 non-doc `//` comments (S2) |
| CORS | built API on :3913, `curl -H 'Origin: https://evil.example'` | `Access-Control-Allow-Origin: https://evil.example`, `Access-Control-Allow-Credentials: true` (B1) |

### Breaks, one per CI job (each reverted)

| Job | Break | Command | Exit | Catch |
|---|---|---|---|---|
| lint | `const unusedQa = 1;` in `payment-status.ts` | `npm run lint` | 1 | `'unusedQa' is assigned a value but never used  @typescript-eslint/no-unused-vars` |
| typecheck | `export const qaBad: number = "x";` | `npm run typecheck` | 2 | `error TS2322: Type 'string' is not assignable to type 'number'.` |
| unit | mutations below, e.g. M17 | `npm test -w @poke-life/domain` | 1 | `× … AWAITING_PAYMENT → CANCELLED by owner: allowed=true` |
| unit (coverage gate) | untested `src/qa-untested.ts` with branches | `npm test` | 1 | `ERROR: Coverage for lines (90.38%) does not meet global threshold (95%)` |
| build | `index.ts` imports `./payment-status-missing.js` | `npm run build` | 2 | `error TS2307: Cannot find module './payment-status-missing.js'` |

### Mutation run (`npm test -w @poke-life/domain`, one change at a time)

| # | Change | Result | First failing test |
|---|---|---|---|
| M01 | BASE max 1→2 | killed | `BASE: 1 + 1 is TOO_MANY` |
| M02 | PROTEIN max 2→3 | killed | `rejects three proteins` |
| M03 | TOPPING max 5→4 | killed | `TOPPING: 5 is allowed` |
| M04 | SAUCE min 1→0 | killed | `reports every missing required category for an empty bowl` |
| M05 | CRUNCH max 2→3 | killed | `CRUNCH: 2 + 1 is TOO_MANY` |
| M06 | bowl fee 30,000→25,000 | killed | `prices the plan bowl` |
| M07 | `portions < 1` → `portions < 0` | killed | `rejects 0 portions` |
| M08 | `portions > maxPortions` → `>=` | killed | property `a valid selection has no violations` |
| M09 | unavailable check dropped | killed | `rejects unknown, unavailable and duplicated ingredients` |
| M10 | kcal without `× portions` | killed | `prices the plan bowl` |
| M11 | price without `× portions` | killed | `prices the plan bowl` |
| M12 | `seen.add` dropped (no duplicate detection) | killed | `rejects unknown, unavailable and duplicated ingredients` |
| M13 | `Number.isInteger` dropped | killed | `rejects 1.5 portions` |
| M14 | TOO_FEW only when `min > 1` | killed | `reports every missing required category…` |
| **M15** | unavailable ingredient: `continue` before it is counted and its portions checked | **survived** | none (191 passed), see S1 |
| M16 | failed-delivery cancel `reasonRequired` → false | killed | `requires a reason only for the failed-delivery cancel` |
| M17 | AWAITING_PAYMENT→CANCELLED drops `owner` | killed | `AWAITING_PAYMENT → CANCELLED by owner: allowed=true` |
| M18 | PREPARING→CANCELLED row removed | killed | `PREPARING → CANCELLED by admin: allowed=true` |
| M19 | PLACED→PREPARING adds `owner` | killed | `PLACED → PREPARING by owner: allowed=false` |
| M20 | `initialOrderStatus` flipped | killed | `starts a card order awaiting payment…` |
| M21 | SUCCEEDED+ORDER_CANCELLED → VOIDED | killed | `SUCCEEDED on ORDER_CANCELLED → REFUNDED` |
| M22 | CASH_COLLECTED row removed | killed | `PENDING on CASH_COLLECTED → SUCCEEDED` |
| M23 | FAILED accepts CARD_PAID | killed | `FAILED on CARD_PAID → null` |
| M24 | `bowlKcal` skips unknown ids instead of throwing | killed | `throws on an id missing from the catalog` |

23 killed, 1 survived.

## Blockers

**B1. Out-of-scope commit opens CORS to every origin with credentials.** `apps/api/src/main.ts:8` adds `app.enableCors({ origin: true, credentials: true });` in commit `5f311d7 chore(api): allow the web dev server`.
- **Scope.** Plan PR 2 lists only `packages/domain/**`, and the body's `## Scope` says "Only `packages/domain/**`, plus `package-lock.json`". Its Blast Radius says "No runtime … change". This file is runtime code, and the body gives no reason for it.
- **Design.** Design §6.1 says: "CORS: an exact-origin allowlist from config, with `credentials: true`". `origin: true` reflects whatever `Origin` arrives, so any site can make credentialed requests once auth cookies exist (PR 4b). The §6.2 CSRF defence also rests on an allowlisted `Origin`.
- **Not needed.** `apps/web/vite.config.ts:5` already says Vite proxies `/api`, "so the browser sees one origin".
- **Evidence.** Built API on port 3913, then `curl -si -H 'Origin: https://evil.example' http://127.0.0.1:3913/api/v1/healthz` returns `HTTP/1.1 200 OK`, `Access-Control-Allow-Origin: https://evil.example`, `Access-Control-Allow-Credentials: true`. The preflight `OPTIONS` returns the same headers with `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`. On `main`, `git show 28c643a:apps/api/src/main.ts | grep -c enableCors` prints `0`.
- **Fix.** Drop `5f311d7` from this branch. If the web dev server ever needs CORS, add it in the PR that brings config validation (4a), as an exact-origin allowlist read from the environment.

## Should fix

**S1. No test pins how an unavailable ingredient is counted and portion-checked (surviving mutation M15).** At `packages/domain/src/bowl.ts:108`, an unavailable ingredient is counted toward its category and its portions are still validated. That is what makes "Reports every violation" in the body true.
- **The mutation.** Moving `counts[…] += 1` after a `continue` inside the `!ingredient.isAvailable` branch makes two violations disappear: TOO_MANY when the extra ingredient is unavailable, and INVALID_PORTIONS on an unavailable ingredient. `npm test -w @poke-life/domain` still prints `Tests 191 passed (191)`, exit 0 (diff in `logs/mut-M15.diff`).
- **Fix.** Add a case with a third, unavailable protein at `portions: 9`. It should expect `UNAVAILABLE_INGREDIENT`, `INVALID_PORTIONS` and `TOO_MANY PROTEIN count 3` together.

**S2. Added code comments that are neither doc comments on a public API nor rule links (`AGENTS.md`, Rules).** `git diff origin/main...HEAD | grep -E '^\+.*(//|/\*|#)'` lists these `//` comments:
- `packages/domain/src/order-status.ts:33`
- `packages/domain/vitest.config.ts:5`, `:12`
- `packages/domain/src/bowl.test.ts:23`, `:105`, `:116`, `:120`, `:175`, `:199`
- `packages/domain/src/order-status.test.ts:10`
- `packages/domain/src/payment-status.test.ts:4`

The `/** … */` doc comments on exported symbols are fine. **Fix:** remove the `//` comments. Where the intent matters, move it into a name, e.g. `DESIGN_LIMITS` already says it, or into a test title.

## Notes

**N1.** Without the lockfile, the PR is 623 changed lines (`git diff origin/main...HEAD --shortstat -- . ':!package-lock.json'`: 10 files, 623 insertions, 2 deletions), above the plan's 600 target. The body acknowledges this. It falls to about 622 once B1's line is dropped.

**N2.** `nextPaymentStatus('SUCCEEDED', 'ORDER_CANCELLED')` returns `REFUNDED` for either payment method. §5.5 says "card order cancelled after payment". A cash payment only becomes SUCCEEDED when its order is DELIVERED, which is terminal, so the case cannot happen. PR 8 should still keep it unreachable.

## Not verified

- **The PR on GitHub, its comments and earlier reviews.** This includes the author's failing-first log and the "QA follow-up" log. No `gh` or GitHub access here. I showed failing-first myself instead: the new test files fail against `main`'s source.
- **CI on this head (`gh pr checks`) and the linked run** `https://github.com/KaneNguyen03/poke-life/actions/runs/46259863549`. That run is for a0f379c, not the head 5f311d7, so CI on the reviewed head is unconfirmed.
- **The plan scope script.** `scripts/guards/plan-scope.mjs` and `scripts/qa/*` do not exist in this clone. Scope was checked by hand from `git diff --stat`, and the clone was made with `git clone` rather than `scratch.sh`.
- **`npx tsx -e` as the plan writes it.** `tsx` is not installed, and `npx` would have to download it (`npx canceled due to missing packages`). I ran the same inputs on the built `dist/` with `node` instead.
- **gitleaks.** It is not installed, so I used a pattern grep instead.
- **Posting the review, archiving it, and `test:int`.** Not applicable to PR 2 and not possible here (no GitHub, Docker or database).

```json
{
  "verdict": "fail",
  "commit": "5f311d7daaa0d1cf9a3f208ed62a1eed07ebb9c4",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Out-of-scope commit enables CORS for every origin with credentials, against design §6.1",
      "evidence": [
        { "file": "apps/api/src/main.ts", "line": 8 },
        {
          "command": "curl -si -H 'Origin: https://evil.example' http://127.0.0.1:3913/api/v1/healthz",
          "output": "Access-Control-Allow-Origin: https://evil.example / Access-Control-Allow-Credentials: true"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Surviving mutation M15: counting and portion checks of an unavailable ingredient are not pinned",
      "evidence": [
        { "file": "packages/domain/src/bowl.ts", "line": 108 },
        { "command": "npm test -w @poke-life/domain (with M15 applied)", "output": "Tests  191 passed (191), exit 0" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Eleven added // code comments that are not doc comments or rule links",
      "evidence": [
        { "file": "packages/domain/src/order-status.ts", "line": 33 },
        { "file": "packages/domain/vitest.config.ts", "line": 5 },
        { "file": "packages/domain/src/bowl.test.ts", "line": 105 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "623 changed lines without the lockfile, above the 600 target",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "SUCCEEDED on ORDER_CANCELLED gives REFUNDED for either method; unreachable for cash",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "fail", "reason": "apps/api/src/main.ts is outside packages/domain/** and the PR body's Scope gives no reason for it (B1)" },
    "tests_added": { "result": "pass", "reason": "bowl, order-status and payment-status tests cover each new behaviour; 23 of 24 mutations killed" },
    "failing_first": { "result": "pass", "reason": "new test files run against main's domain source fail (3 test files failed, exit 1); the author's GitHub log could not be read here" },
    "no_comments": { "result": "fail", "reason": "eleven non-doc // comments added (S2)" },
    "no_secrets": { "result": "pass", "reason": "pattern grep of the diff finds no secrets and no .env is tracked; gitleaks not installed" },
    "live_scenario": { "result": "pass", "reason": "plan inputs give kcal: 705, false, true, run with node on the built dist because tsx is not installed offline" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: feat route, plan PR 2" }
  }
}
```

Verdict: fail
