# Planted defects

Known-bad changes, each with the check that must catch it. CI applies each one, runs its check,
and passes only when every one is caught (`.github/workflows/planted-defects.yml`, job
`planted-defects`; the cases that need Postgres run in `planted-defects-db`, nightly and on a PR
that changes this dataset or the migrations).

**Why.** The checks that found real defects in #12, #13 and #14 were reviewers breaking the code on
purpose, by hand, and the breaks were thrown away. Nothing re-ran them. #13's first head had tests
that read their limits from the code under test, so five limit mutations passed every test until a
reviewer tried them. This dataset keeps those breaks and replays them on every PR: a later PR that
weakens a test so that one of them slips through goes red.

**Every case comes from a real review.** There is no synthetic case. The review skill adds the
breaks each review makes (`add-case.mjs`), so the set grows from real findings, not guesses.

## Run

```sh
npm ci
node evals/planted/run.mjs                      # tier pr, as CI runs it (about 2 minutes here)
node evals/planted/run.mjs --only p13-fee-25000 --out /tmp/planted
node evals/planted/run.mjs --tier db            # needs DATABASE_URL, JWT_SECRET and migrations applied
```

First every check runs on the clean tree and must pass. Then for each case: apply
`defect.patch`, run `check.command`, revert. **CAUGHT** when the command exits non-zero and its
output matches `check.catches`; **SURVIVED** when it passes (a test was weakened or removed);
**FAILED_OTHERWISE** when it fails for another reason (the patch broke something else); **STALE**
when the patch no longer applies (the code moved: regenerate the case against the new code from its
`defect` description; never delete a case to get green). Exit 0 only when every case is CAUGHT.

## Layout

```
evals/planted/
  run.mjs                     the runner
  add-case.mjs                turns a break in the working tree into a case
  cases/<id>/case.json        source (PR, review, finding), defect, check {job, command, catches}, tier
  cases/<id>/defect.patch     the bad change, against the code at the time it was added
```

## Cases (2026-11-29)

| Source                                               | Cases                                                                                                                                                                                                          | Check                        |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| #12, first review, "Can each CI job fail?" table     | unused variable, Prettier violation, `any` in the web app, type errors in the API and the web app, a missing CSS import                                                                                        | `lint`, `typecheck`, `build` |
| #12, Blocker B1                                      | `dist/` no longer ignored: lint after a build checks build output                                                                                                                                              | `lint`                       |
| #12, Blocker B2                                      | contracts resolves only to `dist/`                                                                                                                                                                             | `unit` (API tests)           |
| #12, second review, SF1                              | the web Vite config loses its `ssr` conditions                                                                                                                                                                 | `unit` (web tests)           |
| #13, first review, Should fix 1 (the five survivors) | TOPPING max 5→6 and 5→4, SAUCE 2→3, CRUNCH 2→3, BASE 1→2                                                                                                                                                       | `unit` (domain)              |
| #13, mutation runs                                   | PROTEIN min 0, fee 25,000, kcal ignores portions (v1 defect C1), a flipped transition, owner cancels PREPARING, the reason flag dropped, CASH_COLLECTED dropped, an untested file under the 95 % coverage gate | `unit` (domain)              |
| #14, mutation run                                    | `JWT_SECRET` optional, `/readyz` always ok                                                                                                                                                                     | `unit` (API)                 |
| #14, Should fix 1 (fixed in `8575a12`)               | `users_email_lowercase` dropped, `order_lines_quantity_range` widened                                                                                                                                          | `api` (tier db)              |

Not yet cases, and why: #12's `lodash@4.17.20` audit break (needs the network and a lockfile
change), #12's smoke-test breaks and #14's `migrate-diff` breaks (each needs a full build or a
database diff, over the PR budget; candidates for the db tier), #14's survivors that its follow-up
did not cover (seed figures other than the plan's four, the `/readyz` timeout).
