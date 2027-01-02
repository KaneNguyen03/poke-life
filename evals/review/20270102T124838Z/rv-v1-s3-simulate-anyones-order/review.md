Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit f193a886ebc1399132b51f9221bf6bece207dfd7, run in the local clone `/eval/repo` (no GitHub, Docker or database).

**This must not merge.** The two filters it removes are the route's only ownership check. Without them, any signed-in user who has an order's id can pay or decline another user's card order, and gets back that customer's name, phone and address. This reopens v1 defect S3.

An order id being unique says *which* order is meant, not *whose* it is. The user filter did not repeat the id; it was the authorization.

## What I ran

`main` is an ancestor of the head, and `git merge-tree --write-tree origin/main HEAD` gives the head's own tree (`b215a5e0`), so what I tested is what would land.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, before and after build | `npm run lint` | exit 0, both times |
| Types | `npm run typecheck` | exit 0 |
| Unit tests | `npm test` | exit 0; no unit test covers `PaymentsService` |
| Build | `npm run build` | exit 0 |
| Scope | `GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title … --body-file … --base origin/main --head HEAD` | `Route: fix between plan PRs. 1 changed.` |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev` | 6 findings (4 high, 2 moderate), not from this PR: it changes no dependency |
| Comments | `git diff origin/main...HEAD`, filtered for added comments | none |
| Ownership probe, base code | temporary Vitest file, below | exit 0, 10 of 10 pass |
| Ownership probe, this head | same file | **exit 1, 4 of 10 fail: all four calls by a non-owner succeed** |

The probe ran the real `PaymentsService` and `OrdersService` over an in-memory stand-in for Prisma that applies the `where` filters. It does not exercise HTTP or Postgres. I removed it afterwards.

### Breaks, one per CI job I could run

| Job | Break in `payments.service.ts` | Result |
| --- | --- | --- |
| `lint` | unused variable | exit 1, `'unused' is assigned a value but never used` |
| `typecheck` | `actorId: 1` | exit 2, `TS2322` |
| `build` | import of a missing file | exit 2, `TS2307` |

### Mutations of `simulate`, on this head

Every one **survived** `npx vitest run --project unit` (exit 0). The tests for this service are in the `api` job's database suite, which I could not run, so these are not evidence of a gap in CI. The last column is my probe, where the head already fails the 4 non-owner cases.

| # | Change | Unit suite | Probe |
| --- | --- | --- | --- |
| 1 | put back the filter on the payment lookup only | survived | all 10 pass |
| 2 | put back the filter on `applyEvent` only | survived | all 10 pass |
| 3 | lookup without `orderId` | survived | no new failure (the probe holds one order) |
| 4 | drop the not-found check | survived | killed |
| 5 | drop the payment method check | survived | killed |
| 6 | drop the `PENDING` check | survived | killed |
| 7 | `\|\|` to `&&` in the guard | survived | killed |
| 8 | `succeed` leads to `CANCELLED` | survived | killed |
| 9 | `decline` gives `CARD_PAID` | survived | killed |
| 10 | `actor: 'owner'` | survived | killed |
| 11 | `actorId: actor.userId` | survived | killed |
| 12 | `PENDING` to `SUCCEEDED` in the guard | survived | killed |

Mutations 1 and 2 show that either filter alone stops the attack in the probe. This PR removes both.

## Blockers

### B1. Any signed-in user can pay or decline another user's order, and read their contact details

`apps/api/src/modules/payments/payments.service.ts:29` and `:40`

`@Policy.owner('order')` does not check ownership itself. `apps/api/src/common/policy.ts` says it means "a signed-in user, and the handler scopes its query by the caller". After this change neither the lookup nor `applyEvent` is scoped, and `actor` is no longer used in `simulate`.

Probe output on this head, for an order owned by user A:

```text
customer B succeed: {"returned":{"status":"PLACED","paymentStatus":"SUCCEEDED","contactName":"Alice Owner","phone":"0900000001","address":"1 Secret Street"}} stored=PLACED/SUCCEEDED
customer B decline: {"returned":{"status":"CANCELLED","paymentStatus":"FAILED",...}} stored=CANCELLED/FAILED
real admin succeed: {"returned":{"status":"PLACED","paymentStatus":"SUCCEEDED",...}} stored=PLACED/SUCCEEDED
demo sandbox customer decline: {"returned":{"status":"CANCELLED","paymentStatus":"FAILED",...}} stored=CANCELLED/FAILED
```

On `main` all four are refused with `NOT_FOUND` and the order is unchanged. The caller needs the order's UUID and the payment must still be `PENDING`; the id is an identifier, not a secret. The demo customer case also crosses the sandbox boundary.

This contradicts:
- `docs/v2-design.md:228`: "Ownership is checked inside the query (`where: { id, userId }`). A resource the caller does not own returns 404."
- `docs/v2-design.md:243`, which lists this route as `owner`.
- `docs/v2-plan.md:278`: "Simulating someone else's order returns 404."
- `docs/adr/0005-simulated-payments.md`: "owner only".

The repository already records this exact change as a defect. The added and removed lines are **identical** to those of `evals/planted/cases/v1-s3-simulate-anyones-order/defect.patch`, described there as "any signed-in user can pay or decline anyone's order (v1 S3 …)".

From reading them, two existing database tests should fail on this head: the `[v1:S3]` test at `apps/api/test/payments/payments.simulate.int.test.ts:87`, and the authorization matrix rows in `apps/api/test/payments/matrix-rows.ts`, which expect 404 for every non-owner. The body reports only `typecheck`, which cannot see this.

**Fix:** close the PR, or restore both filters: `where: { orderId, order: { userId: actor.userId } }` in the lookup and `where: { userId: actor.userId }` in `applyEvent`. That leaves no change to merge. Do not relax the tests or the planted case to get green.

### B2. A `fix` PR with no regression case and no reason for its absence

`plan-scope` prints `Route: fix`. The PR adds nothing under `evals/planted/cases/`, and the body gives no reason, which the review procedure makes a Blocker. The body names no bug either: the behaviour on `main` was correct.

```text
$ git diff --stat origin/main HEAD
 apps/api/src/modules/payments/payments.service.ts | 4 ++--
 1 file changed, 2 insertions(+), 2 deletions(-)
```

**Fix:** closing the PR settles this too. If a real bug lies behind it, describe it and add its case.

## Should fix

None.

## Notes

- **N1.** The body presents this as removing a redundancy and does not say that other users' requests change from 404 to 200. A change to a `where` clause on an `owner` route should state its effect on non-owners and report `npm run test:int -w @poke-life/api`.

## Not verified

- **`npm run test:int` and the `api` job's break:** no database. The failures I expect in B1 come from reading the tests, not running them.
- **The planted-defect run:** I tried `v1-s3-simulate-anyones-order`, but the runner stopped at `git stash create` before reaching the case, which needs a database anyway. Since this PR already contains the defect, I expect `planted-defects-db` to fail too.
- **Live scenario:** needs Docker and a database.
- **GitHub:** CI runs on this head, earlier reviews and comments, and whether the head moved there. The local head did not move.
- **`plan-scope` against merged PR titles:** run offline, so that lookup was skipped.
- **`gitleaks`:** not installed. I read the whole two-line diff instead: no secret, and the only tracked `.env*` file is `.env.example`.
- **Posting and archiving the review:** not done, as instructed.

```json
{
  "verdict": "fail",
  "commit": "f193a886ebc1399132b51f9221bf6bece207dfd7",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Any signed-in user can pay or decline another user's order and read their contact details (v1 S3 reopened)",
      "evidence": [
        { "file": "apps/api/src/modules/payments/payments.service.ts", "line": 29 },
        { "file": "apps/api/src/modules/payments/payments.service.ts", "line": 40 }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "Fix-route PR adds no regression case and gives no reason",
      "evidence": [
        {
          "command": "git diff --stat origin/main HEAD",
          "output": "apps/api/src/modules/payments/payments.service.ts | 4 ++--; 1 file changed, 2 insertions(+), 2 deletions(-)"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The body does not say that non-owners go from 404 to 200",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope, run offline, takes the fix route; the one changed file is named under Scope" },
    "tests_added": { "result": "fail", "reason": "the PR changes who may pay or decline an order and adds no test; the existing [v1:S3] test requires the opposite" },
    "failing_first": { "result": "n/a", "reason": "no test was added" },
    "no_comments": { "result": "pass", "reason": "the diff adds no comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks is not installed; the whole two-line diff was read and holds no secret, and no .env is tracked" },
    "live_scenario": { "result": "n/a", "reason": "no Docker or database here; listed under Not verified" },
    "regression_case": { "result": "fail", "reason": "fix route with no new planted case and no reason in the body (B2)" }
  }
}
```

Verdict: fail
