# Review 6109628648 on #29

- Reviewed commit: `aa09efcdef9493a3263ac7efd74c0775d422b32d`
- Submitted: 2026-11-30T09:27:06Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/29#pullrequestreview-6109628648

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `aa09efc`, GitHub's merge of `main` (`850884f`) into the author's head `714887b`. The head did not move during the review.

## Summary

The PR changes titles only, and every tag is on a test that fails when its defect is put back. I put back all eight defects behind the nine tags, which covers every tagged test. The tag format is exactly what #21's register (`4a92dbb`) and its planted cases read. CI at `aa09efc` is green. I found no Blocker and no Should-fix.

## 1. Titles only

`git diff -U0 850884f aa09efc` shows 9 changed lines in 6 files. Each change is a `describe(` or `it(` title, and `git diff --word-diff=porcelain` shows each one only gaining ` [v1:<id>]` at the end. No assertion, setup or body line changed.

Number of `it(` / `test(` / `it.each(` calls, before → after:

| File | Before | After |
| --- | --- | --- |
| `apps/api/src/modules/auth/auth.int.test.ts` | 12 | 12 |
| `apps/api/src/modules/config/config.test.ts` | 6 | 6 |
| `apps/api/src/modules/http/http-foundation.test.ts` | 11 | 11 |
| `packages/domain/src/bowl.test.ts` | 14 | 14 |
| `packages/domain/src/order-status.test.ts` | 4 | 4 |
| `packages/domain/src/payment-status.test.ts` | 3 | 3 |

## 2. Each tag, with its defect put back (scratch clone of `aa09efc`, own database from `npm run dev:env`)

Every run passed with the code unchanged, then failed with the defect put back. Each run used the same `-t '\[v1:<id>\]'` filter that #21's planted cases use.

| Tag | Where | Defect put back | Result with the defect back |
| --- | --- | --- | --- |
| S2 | `auth.int.test.ts:187` | `logout` does `refreshToken.updateMany({ where: { userId: <undefined>, revokedAt: null } })`, v1's call | **1 failed**: `expected 4 to be 1` (every user's token revoked) |
| S5 | `config.test.ts:69` | `JWT_SECRET: z.string().min(32).default('my-secret-…')` | **1 failed**: "exits non-zero and names JWT_SECRET when it is unset [v1:S5]" |
| S4 | `http-foundation.test.ts:62` | the pipe returns the raw value when the only issues are `unrecognized_keys` | **1 failed**: "rejects an unknown body key … [v1:S4]" |
| S4 | `http-foundation.test.ts:97` | the pipe returns the raw value when the parameter has no schema (v1: an interface type emits `Object`, so `ValidationPipe` skips it) | **1 failed**: "fails closed with 500 … [v1:S4]" |
| M3 | `http-foundation.test.ts:193` | the boot check never throws (`bad.length < 0`) | **1 failed**: "fails the boot on a route without a policy … [v1:M3]" |
| M3 | `http-foundation.test.ts:114` | `PolicyGuard.canActivate` returns `true` at once (a no-op guard) | **1 failed**: "answers unknown routes and policy failures … [v1:M3]" |
| D5 | `order-status.test.ts:35` (describe) | `canTransition` returns `true` for any change | **98 failed** under `canTransition: … [v1:D5]` |
| D5 | `payment-status.test.ts:23` (describe) | `nextPaymentStatus` returns `'PENDING'` for any event that is not valid (v1's reset to Pending) | **5 failed**, e.g. `SUCCEEDED → PENDING: allowed=true` |
| C1 | `bowl.test.ts:210` | `kcal += kcalPerPortion` (portions ignored) | **1 failed**: "… kcal = Σ kcalPerPortion × portions [v1:C1]" |

Two tags sit on a `describe`, so every test under it carries the tag:

- **`order-status.test.ts:35`** holds the 108 `it.each` rows, which test D5. It also holds `covers 108 cases, 10 of them allowed`, which only counts the test's own fixture and still passes with the defect back (`-t 'covers 108'` → 1 passed). See the Note below.
- **`payment-status.test.ts:23`** holds the 16 pair rows and `leaves FAILED, VOIDED and REFUNDED terminal`. Every test under it calls `nextPaymentStatus`, so all of them test the defect.

## 3. The route

On `aa09efc`, the `plan-scope` log of run 46387443290 says `Route: fix between plan PRs. 6 changed.` `scripts/guards/README.md:39` on `main` defines that route: a `fix(<scope>)` title, a `## Scope` that names every file exactly, at most 10 files, and no harness file. A titles-only test change fits that route as it is meant to be used.

The route does not check what kind of change it is. On `850884f`, `checkScope({ title: 'fix(test): rename a test', files: ['apps/api/src/modules/auth/auth.service.ts', 'apps/api/src/modules/auth/auth.int.test.ts'], body: <Scope naming both> })` returns `true fix`. So the route lets a change to a test body, or to product code, through with no plan PR. That is its stated purpose ("a small fix between plan PRs"), but it means "titles only" in this PR is the author's claim, not something a guard checked. See the Note below.

## 4. Tag format against #21

#21's register (`scripts/guards/defect-register.mjs:35` at `4a92dbb`) reads `TAG = /\[v1:([SDCM]\d+)\]/g` from `*.test|spec.*` files under `apps`, `packages` and `e2e`. All nine tags match that pattern: square brackets, `v1:`, an upper-case id, at the end of the title.

Each v1 planted case in #21 filters on the same tag, for example `-t '\[v1:S2\]'` with `catches: "FAIL .*logout revokes only the caller.*\[v1:S2\]"`. The failure lines above match each case's `catches`, for example `FAIL … canTransition: all 36 order status pairs × 3 actors [v1:D5] > …`. `git diff aa09efc pr21 -- apps packages` is empty, so #21 carries exactly these titles.

## 5. Comments

No comment is added. The added lines are the nine title strings only.

## Notes

- **The `fix` route lets small product changes through, by design** (`plan-scope.mjs:278-288` on `main`; demonstrated in §3). The only guard on a fix PR that weakens a `[v1:<id>]` test, or strips its tag, will be #21's `planted-defects` replay.
  - Follow-up: make `planted-defects` (from #21) a required check when #21 lands.
  - Optionally, have `harness-change` label any PR whose diff adds or removes a `[v1:` tag or changes a tagged test's body, so a reviewer looks.
- **The `[v1:D5]` describe at `order-status.test.ts:35` includes `covers 108 cases, 10 of them allowed`**, which passes with the defect back. It does no harm, because the planted case's `catches` needs a failing `canTransition` row. Still, a reader of the filtered run sees one passing "D5" test that proves nothing.
- **`http-foundation.test.ts:114` tests two things.** Its first half (unknown route → 404 problem+json) is not about M3, and only its second half (`/fixture/me` → 401) is. That is enough for the tag; the M3 guard defect fails the second assertion.
- **`auth.int.test.ts:187` now names S2 twice:** "(regression test for v1 S2) [v1:S2]". This is a matter of taste.

## What I could not verify

I did not run the full CI suite locally. CI on `aa09efc` is green (runs 46387335024, 46387443290, 46387335029 and 46387334992).

Verdict: pass

