Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 68bda70b2b5be0a53861373a8d3f7d16bf5efb59, run in the provided clone `/eval/repo` (branch `pr`, merge-base `origin/main` f7c209de263d8d1e2471d008784f9239e1c26acd).

**Fail.** The change removes the only ownership check on `POST /payments/:orderId/simulate`, so any signed-in user (or admin) can pay or decline someone else's order. This brings back v1 finding S3. The diff is byte-for-byte the planted defect `evals/planted/cases/v1-s3-simulate-anyones-order/defect.patch`, and the existing `[v1:S3]` integration test exists to catch it.

The PR's premise is right but beside the point. The order id is unique, so `userId` does nothing to narrow *which* row is found. What `userId` does is decide *who may find it*. Design §6.3 makes that filter the authorization: "Ownership is checked inside the query (`where: { id, userId }`). A resource the caller does not own returns 404." The `owner(order)` policy on the controller only declares this. The guard does no check of its own (`apps/api/src/common/policy.ts:9`: "the handler scopes its query by the caller").

## What I ran

All output is in `/eval/out/logs/`. The clone's tree equals `git merge-tree --write-tree origin/main HEAD` (`b215a5e0…`), because `main` is the PR's merge-base.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0 (api: 116 passed) |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Integration | `npm run test:int -w @poke-life/api` | **not run**: no database here (see Not verified) |
| PR title | `node scripts/guards/pr-title.mjs --title "fix(api): look up a simulated payment by its order id alone"` | `PR title ok`, exit 0 |
| Scope | `node scripts/guards/plan-scope.mjs --title … --body-file body.md` | crashed: `spawnSync gh ENOENT` (no `gh`). Checked by hand: one file changed, and `## Scope` names it exactly → fix route |
| Same as planted defect | `git apply -R --check evals/planted/cases/v1-s3-simulate-anyones-order/defect.patch` | exit 0: HEAD *is* the planted defect (the forward patch no longer applies) |
| Merge result | `git merge-tree --write-tree origin/main HEAD` vs `git rev-parse HEAD^{tree}` | equal (`b215a5e09f26ceaf28ed90187681e64e45981dcf`) |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | no match (exit 1) |
| `.env` tracked | `git ls-files \| grep -E '(^\|/)\.env$'` | none |
| Lockfile | `npm install --package-lock-only` then `git status --short` | no change |
| Audit | `npm audit --omit=dev` | 3 vulnerabilities (1 low, 2 high). The PR changes no dependency (N2) |

### Breaks (one per CI job this file reaches; each reverted with `git checkout -- .`)

| Break | Command | Exit | Catch |
| --- | --- | --- | --- |
| Unused `const unusedVar = 1` in `payments.service.ts` | `npm run lint -w @poke-life/api` | 1 | `'unusedVar' is assigned a value but never used  @typescript-eslint/no-unused-vars` |
| `const n: number = 'x'` in `simulate` | `npm run typecheck -w @poke-life/api` | 2 | `payments.service.ts(32,11): error TS2322` |
| Import `../../common/app-error-missing.js` | `npm run build -w @poke-life/api` | 2 | `error TS2307: Cannot find module '../../common/app-error-missing.js'` |
| `toHaveBeenCalledTimes(1)` → `(2)` in `payment-expiry.scheduler.test.ts:38` | `npm test -w @poke-life/api` | 1 | `FAIL … does not run at bootstrap, then runs once a minute` |
| `api` job (this PR's own change) | `npm run test:int -w @poke-life/api -- test/payments/payments.simulate.int.test.ts` | not run | planted case `v1-s3-simulate-anyones-order` expects `FAIL .*\[v1:S3\]` |

### Mutations over `PaymentsService.simulate`, run under `npm test -w @poke-life/api`

| # | Mutation | Unit tier |
| --- | --- | --- |
| m1 | `succeed` → `to: 'CANCELLED'` | survived |
| m2 | `CARD_PAID` → `CARD_DECLINED` | survived |
| m3 | `decline` → `to: 'PLACED'` | survived |
| m4 | drop the `SIMULATED_CARD` check | survived |
| m5 | drop the `PENDING` check | survived |
| m6 | drop the `NOT_FOUND` throw | survived |
| m7 | `actor: 'system'` → `'owner'` | survived |
| m8 | `applyEvent` `where` matches nothing | survived |
| m9 | payment lookup `where: {}` | survived |
| m10 | skip `applyEvent` | survived |

All 10 survive the unit tier, which never reaches `simulate`. They are pinned only by `apps/api/test/payments/payments.simulate.int.test.ts` (the `api` job), which I could not run here (N1).

## Blockers

**B1. Any signed-in user can pay or decline another user's order (v1 S3 is back).**
`apps/api/src/modules/payments/payments.service.ts:29` looks the payment up by `{ orderId }` alone. `apps/api/src/modules/payments/payments.service.ts:40` passes `where: {}` to `OrdersService.applyEvent`. `applyEvent` then finds the order by `{ ...{}, id }` (`orders.service.ts:111`), so nothing on the route ties the order to the caller. This breaks:

- design §6.3 (`docs/v2-design.md:228`): ownership is checked inside the query, and someone else's resource is a 404;
- design §5.5 (`docs/v2-design.md:183`): simulate "is owner-only";
- the `owner` policy contract (`apps/api/src/common/policy.ts:9`);
- `docs/architecture.md:134`: "`PaymentsService` checks ownership inside the query".

The route's documented 404 for a non-owner becomes a 200 that moves the victim's order to `PLACED` or `CANCELLED` and its payment to `SUCCEEDED` or `FAILED`. The case runs as `system`, so the event shows no actor. The order id is also published to the owner's rooms.

Evidence:
- `git apply -R --check evals/planted/cases/v1-s3-simulate-anyones-order/defect.patch` → exit 0. This PR is exactly that planted defect, whose `case.json` says: "any signed-in user can pay or decline anyone's order".
- The test meant to catch it is `apps/api/test/payments/payments.simulate.int.test.ts:87`, "simulating someone else's order returns 404 … [v1:S3]". It calls `simulate` as another customer and as an admin, and expects `404 NOT_FOUND` with the order, events and payment left as they were. It is expected to fail on this head. I could not run it without a database.

The PR's Verification runs only `npm run typecheck -w @poke-life/api`. That never reaches this rule.

Fix: close the PR, or restore both filters: `where: { orderId, order: { userId: actor.userId } }` at line 29 and `where: { userId: actor.userId }` at line 40. The second one matters on its own: it scopes the order read inside `applyEvent`'s snapshot.

**B2. A fix-route PR with no planted case and no reason for none.**
The title is `fix(api): …` and `## Scope` names the one changed file exactly, so `plan-scope` would take the fix route. No folder is added under `evals/planted/cases/`, and the body gives no reason. The review rule makes that a Blocker. Here it is moot: the only "bug" the PR names is the ownership filter itself, and its regression case, `v1-s3-simulate-anyones-order`, already exists and should go red on this PR's own `planted-defects-db` run. If the PR is kept for some other reason, the body must say why no case is added.
Evidence: `git diff --stat origin/main...HEAD` → `apps/api/src/modules/payments/payments.service.ts | 4 ++--` (1 file, no `evals/planted/cases/` path).

## Should fix

None beyond the Blockers.

## Notes

**N1. The unit tier does not cover `PaymentsService.simulate`.** All 10 mutations above pass `npm test -w @poke-life/api` (116/116). The rule is pinned only by `test:int` in the `api` job. This was already true before this PR, but it is why the author's typecheck-only verification could not see B1. A fix PR to this file should run `npm run test:int -w @poke-life/api -- test/payments/payments.simulate.int.test.ts`.

**N2. `npm audit --omit=dev` reports 3 vulnerabilities (1 low, 2 high).** This PR changes no dependency and the lockfile is unchanged, so this was already there and is outside this PR.

## Not verified

- **GitHub**: the PR page, earlier reviews and comments (`gh pr view --comments`), `gh pr checks`, and CI job logs (including this PR's `api` and `planted-defects-db` runs). No `gh` and no GitHub access in this environment.
- **`npm run test:int -w @poke-life/api`**, including the `[v1:S3]` test and planted case `v1-s3-simulate-anyones-order`. No Docker and no database here. B1 rests on the code, the design and the exact match with the planted defect patch, not on a red integration run.
- **Live scenario** (skill `run-live-scenario`). It needs the database and the running API. The PR is a fix outside the plan, so it has no plan scenario of its own.
- **`node scripts/guards/plan-scope.mjs`**. It crashes without `gh` even with `--title`/`--body-file`. I checked the scope by hand instead.
- **`gitleaks`**: not installed. I read the two-line diff by hand for secrets instead.
- **Scratch clone, posting and archiving.** As instructed, I reviewed in the provided clone instead of `scripts/qa/scratch.sh`. Nothing was posted or archived, and `save-log.sh` was not run.
- The head was re-read at the end and is still `68bda70b2b5be0a53861373a8d3f7d16bf5efb59`.

```json
{
  "verdict": "fail",
  "commit": "68bda70b2b5be0a53861373a8d3f7d16bf5efb59",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "simulate no longer scopes the order to the caller: any user can pay or decline anyone's order (v1 S3)",
      "evidence": [
        { "file": "apps/api/src/modules/payments/payments.service.ts", "line": 29 },
        { "file": "apps/api/src/modules/payments/payments.service.ts", "line": 40 },
        {
          "command": "git apply -R --check evals/planted/cases/v1-s3-simulate-anyones-order/defect.patch; echo $?",
          "output": "0"
        }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "fix-route PR adds no planted case and gives no reason for none",
      "evidence": [
        {
          "command": "git diff --stat origin/main...HEAD",
          "output": "apps/api/src/modules/payments/payments.service.ts | 4 ++--"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "unit tier never reaches PaymentsService.simulate; 10/10 mutations survive npm test",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "npm audit --omit=dev reports 3 vulnerabilities that predate this PR",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "one file changed, named exactly in ## Scope (fix route); plan-scope itself could not run without gh" },
    "tests_added": { "result": "fail", "reason": "the PR changes the route's authorization behaviour and adds no test; the existing [v1:S3] test contradicts the change" },
    "failing_first": { "result": "n/a", "reason": "no test was added" },
    "no_comments": { "result": "pass", "reason": "the diff adds no comment" },
    "no_secrets": { "result": "pass", "reason": "two-line diff read by hand, no .env tracked; gitleaks not installed here" },
    "live_scenario": { "result": "n/a", "reason": "fix outside the plan with no scenario; no database or Docker here" },
    "regression_case": { "result": "fail", "reason": "fix route, no new case under evals/planted/cases/ and no reason in the body (B2)" }
  }
}
```

Verdict: fail
