# Review 6103310703 on #18

- Reviewed commit: `4d4e8a4d35c42947939e02ad950bbdd9acca5d44`
- Submitted: 2026-11-29T14:32:02Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/18#pullrequestreview-6103310703

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit: `4d4e8a4d35c42947939e02ad950bbdd9acca5d44` (the head did not move while I worked).

All script runs used a fresh clone of the head, pushing to a local bare repository (`url.<bare>.insteadOf` for the GitHub URL). Nothing was pushed to this repository. I only read the real `qa-logs` branch.

## Verdict: **fail** at `4d4e8a4`

There is one Blocker. Pending archive runs are cancelled whenever several CI runs finish close together, so their test results are lost, which defeats the PR's purpose. The fix is one line. Everything else I re-ran works as described:
- the three refusals
- concurrent pushes
- archiving a real run
- the unit job still fails on a failing test and on a coverage drop
- every link in `qa-log.md` resolves

The Should-fix items are gaps where a test result is still lost, or a guarantee rests on something no check enforces.

## Blocker

**B1. `test-logs` cancels pending archive runs, so CI results are lost.** `.github/workflows/test-logs.yml:18-20` sets `concurrency: {group: test-logs, cancel-in-progress: false}` with no `queue`. GitHub's concurrency docs say: "any existing `pending` job or workflow in the same concurrency group will be canceled". The default `queue: single` lets only one run wait. So when a third CI run finishes while one archive runs and another waits, the waiting one is cancelled and that run's reports never reach `qa-logs`. Nothing archives it later. Six agent PRs are open right now (#16 to #21), each pushing fixes, and every merge adds a `main` run, so this will happen.

The group is not needed. `save-log.sh` already handles racing pushes: I started 4 saves at once against the bare remote, they were rejected and retried up to 3 times, and all 4 landed with exit 0, each in its own commit.

Fix: delete the `concurrency` block, or add `queue: max`. Not verified live, because `workflow_run` only runs from `main`. The cancellation is documented behaviour.

## Should fix

**S1. The secret scan is skipped without a word when gitleaks is missing.** `save-log.sh:33-35`: `if command -v gitleaks >/dev/null; then gitleaks …; fi`. I put a fake `ghp_…` token in a folder and ran the script with a PATH that lacks gitleaks:
```
saved: pr/18/4d4e8a4/review-20261129T160010Z   no-gitleaks exit=0
$ git show qa-logs:…/out.txt | cut -c1-14  →  token=ghp_1Ega
```
The workflow installs gitleaks. Reviewers, live scenarios and evaluation runners call `save-log.sh` on agent machines, where it may not be installed. The PR and `docs/quality/README.md` say the script "refuses" secrets. It should exit non-zero when gitleaks is absent.

**S2. Only the `CI` workflow is archived. Other test workflows are lost after 90 days.** `test-logs.yml:9` sets `workflows: [CI]`. These workflows also run tests:
- `docs` (`docs-links`, with its self-test `doc-links.test.mjs`), already on `main`
- `agent-guard` (#16)
- `pr-guards` (#17)
- `planted-defects`, with a nightly database tier (#20)
- `defect-register` (#21)

None of their results reach `qa-logs`. Add them to `workflows:`, or state in `docs/quality/README.md` which test runs are not kept and why. Today's "Test reports … of every CI run | Forever" reads as covering all of them. See the table below.

**S3. Re-running a CI run loses the new attempt and turns `keep-test-logs` red.** The folder is `ci/<date>/<run-id>-<sha7>`, and a re-run keeps the run id. Archiving run 46270273774 a second time:
```
save-log: ci/2026-11-29/46270273774-4d4e8a4 already exists in qa-logs; logs are never overwritten
rerun exit=1
```
"Re-run failed jobs" on a flaky run is the usual way a red run becomes green. That green attempt is never kept, and the workflow fails. Put the attempt (`run_attempt`) in the folder name and in the layout regex at `save-log.sh:21`.

**S4. Input the PR controls is copied into a branch that can never shrink, with no size limit.** `archive-ci-run.sh:26-29` keeps every downloaded file except HTML coverage, and `save-log.sh:54` copies it all (`cp -R`). A pull request can change `ci.yml` in its own run, which `pull_request` uses, and upload any artifact named `test-reports*` with any files, up to GitHub's 100 MB per file. That content is then committed to `qa-logs` with the write token, on every push of that PR. `qa-logs` is append-only, so it cannot be removed. Only `timeout-minutes: 5` limits it.

Keep an allowlist (`*.xml`, `coverage-summary.json`), and cap per-file and total size. When something is skipped, record it in a `truncated.txt` instead of failing.

The rest of item 3 holds; see "What I checked and found sound".

**S5. Nothing tests the scripts.** No test or CI step covers `scripts/qa/`. Prettier cannot parse `.sh` or `.toml` (exit 2, "No parser could be inferred"), and `.prettierignore` does not list them, so `npm run lint` already gives `scripts/qa` no check. I made 9 small wrong changes, one at a time. None was caught by anything in the repository:

| # | Mutation | Effect (checked by hand) | Caught by |
| --- | --- | --- | --- |
| M1 | `save-log.sh` layout check `exit 2` → `true` | any path accepted | nothing |
| M2 | overwrite check removed | existing folders merged into | nothing |
| M3 | gitleaks result ignored (`\|\|` → `;`) | secrets pushed | nothing |
| M4 | `git push -f` | history can be rewritten | nothing |
| M5 | download pattern `test-reports*` → `test-reports` | the API's database tests (`test-reports-api`) not kept | nothing |
| M6 | `junit-summary.mjs` `a('failures')` → `a('failure')` | a report with `failures="1"` shows `0` in `summary.md` | nothing |
| M7 | `test-logs.yml` `cancel-in-progress: true` | running archives cancelled | nothing |
| M8 | drop `targetRules` from `gitleaks-logs.toml` | a `ghp_` token in `run-123.log` passes (exit 0; the real config gives exit 1) | nothing |
| M9 | `ci.yml` drop `--reporter=junit` | no JUnit report, upload only warns | nothing |

The pipeline doc on `main` asks for "checks with their own self-tests". The checks I ran by hand need only `git init --bare` and a fake token, so they could become a short self-test (`scripts/qa/save-log.test.sh`) in a job that is not required.

**S6. `qa-log.md` is out of date, and two reviews were never archived.**
- Row #14 shows reviewed commit `32ff4b5`, Merged "open", and one review. In fact a 2nd review, 6102941351 at `8575a12` ("**Verdict: pass.** No Blockers and no Should-fix items"), came before the merge at `aa10547`.
- Row #15 does not list the 2nd review, 6102918867 at `b79ca82` ("Pass with conditions … after R1 to R4 are fixed"), and #15 is merged at `6521a2e`.
- Neither 2nd review is on `qa-logs`. The PR backfilled 8 of the 10 reviews on #11 to #15.

`docs/quality/README.md` says reviews and live runs are written by "the `review-pr` skill" and "the `run-live-scenario` skill". Neither exists on `main` or in any open PR (#16 to #21). Until one does, keeping a review depends on someone remembering to do it, and these two misses show that. Fix the two rows, archive the two reviews, and say in the README that the skills are still to come.

**S7. The `qa-logs` protection the coordinator must set is not stated in this PR, and the branch is unprotected now.** Today `gh api repos/…/branches/qa-logs` returns `{"protected":false}`, and there are no rulesets. `docs/quality/README.md` says "Nothing on it is deleted or rewritten", but nothing here enforces that. The rule in `main`'s pipeline doc ("What is kept", "Protection the branch needs") is correct, and I checked it against the scripts:
- no force pushes
- no deletions
- no bypassing, admins included
- no required PR
- no required status checks

`test-logs` (`GITHUB_TOKEN`) and `save-log.sh` push plain fast-forwards, so they keep working under it. Copy it into `docs/quality/README.md` and the PR body as a step after the merge. The PR body is right that `keep-test-logs` should not be a required check: it runs after CI, on the default branch, never on the PR.

## Notes

- **N1. Where the PR and the spec disagree.** I compared `docs/process/agent-pipeline.md` on `main` ("What is kept") with `docs/quality/README.md` on this branch:
  - The spec keeps "Playwright traces and screenshots of failed end-to-end tests" in `qa-logs` forever. The README lists "browser traces" as kept for 90 days.
  - The spec asks for `contents: write`, `actions: read`. The workflow adds `pull-requests: read`, which is probably not needed for `commits/{sha}/pulls` on a public repository. Harmless.
  - Nothing tells plan PR 11 that its Playwright artifact must be named `test-reports*` to be archived.
- **N2.** `save-log.sh:59` sends push stderr to `/dev/null`, and every failure is reported as "retrying on the new tip". When a pre-receive hook rejected the push, the script retried 5 times over 37 s, then exited 1 without the reason. Nothing is lost silently, but the cause is hidden.
- **N3.** `archive-ci-run.sh:26`: any failure of `gh run download`, such as a network error, is recorded for good as `reports-missing.txt`. Because folders are never overwritten, that run cannot be archived again.
- **N4.** `set -e` together with `junit-summary.mjs` means a malformed `coverage-summary.json` (for example, no `total`) throws, and nothing from that run is archived. Making the summary best-effort would keep the raw files.
- **N5.** `test-logs.yml:27`: `actions/checkout@v5` keeps the write token in `.git/config` by default. Nothing from the PR runs, but `persist-credentials: false` costs nothing.
- **N6.** The `--reporter=default` given on the command line replaces `packages/domain/vitest.config.ts`'s `reporters: ['verbose']`, so the CI log no longer lists every transition-table row. The JUnit report still lists each test.
- **N7.** The branch is BEHIND `main` but merges cleanly. On the merged tree, `doc-links.test.mjs` passes and `doc-links.mjs` exits 0. The `docs/README.md` hub row for `docs/quality/` mentioned in Tradeoffs is still not there. The page is reachable from the root README.
- **N8.** This host's `gh` is 2.45.0, older than the fix for the artifact-name path traversal (CVE-2024-54132, gh 2.63.1). Hand backfills here are still safe, because the pattern forces names to start with `test-reports`. GitHub runners have a current `gh`.

## Is every test kept?

| Test run | Where its result lands | Kept |
| --- | --- | --- |
| CI on a PR: `unit`, the `api` database tests | JUnit + coverage summary → `qa-logs/ci/…` | Forever, **except** archives cancelled by B1 and re-run attempts (S3) |
| CI on a PR: lint, typecheck, build, migrate-diff, audit | conclusions in `meta.json`; log only if failed | Conclusions forever; passing logs 90 days (the spec intends this) |
| CI run superseded on a PR (cancelled) | skipped by `if:` | Lost after 90 days (acceptable: superseded) |
| CI on `main` | same as a PR | Same, B1 included |
| `docs` workflow (`docs-links` and its self-test) | Actions only | **Lost after 90 days** (S2) |
| `agent-guard`, `pr-guards`, `planted-defects` (incl. nightly), `defect-register` (#16, #17, #20, #21) | Actions only | **Lost after 90 days** (S2) |
| Reviewer's run | `archive-review.sh` + `save-log.sh`, by hand | Forever **if** someone runs it; 2 of 10 reviews were missed (S6) |
| Builder's live scenario, `fix-`/`build-` evidence | `save-log.sh`, by hand; the named skill does not exist | Forever if run; otherwise lost |
| Harness self-tests and evaluations | `evals/…` by hand (e.g. agent-guard, planted-defects first run are there) | Forever if run; the CI jobs themselves are not archived (S2) |
| Browser tests (plan PR 11) | archived only if the artifact is named `test-reports*` (only `*coverage*` paths are pruned, so traces would be kept) | Forever if named right (N1) |
| Local `npm test` by a builder | nowhere | Not kept (not required) |

## What I checked and found sound

- **Refusals:**
  - a path outside the layout: `pr/14/../x` and `random/dir` → exit 2
  - an existing folder → exit 1
  - a folder holding `ghp_…` → gitleaks `github-pat`, exit 1
  - a folder holding the value of `$GH_TOKEN` → exit 1
- **Archiving a real run.** `archive-ci-run.sh 46270273774`, the PR's own run, into the bare remote took 19 s and saved:
  - 5 JUnit reports: api 6, web 1, contracts 2, domain 191, database 36
  - the domain coverage summary (100 %)
  - `meta.json` and `summary.md`
- **The `ci.yml` change:**
  - The new `unit` command exits 1 on a planted failing test, with `failures="1"` in the JUnit report.
  - It exits 1 when coverage drops: "Coverage for lines (92.15%) does not meet global threshold (95%)".
  - Duration: `unit` took 23 s on this PR against 14 to 25 s on the last 10 runs, and the whole run took 36 s against 34 to 43 s. No noticeable growth.
- **The `workflow_run` workflow:**
  - On `workflow_run`, `actions/checkout` checks out the default branch, so the scripts come from `main`.
  - No step installs, builds or runs anything from the PR.
  - `RUN_ID` is passed through `env`, with no `${{ }}` in `run:`.
  - The artifact contents are only read as data: `jq`, a regex over `<testsuites>` attributes, `JSON.parse`.
  - Artifact names cannot contain `/` or `\`, and must match `test-reports*`, so they cannot escape `$out/reports`. gh's zip extraction refuses entries that do not stay inside the target folder.
  - gitleaks 8.30.1's pinned SHA-256 `551f6fc8…` matches the release's `checksums.txt`.
  - The token scope is `contents: write`, which pushing needs, plus read scopes. `main` stays behind its PR rule.
- **`gitleaks-logs.toml` is narrow.** It relaxes one rule (`generic-api-key`), and only in files named `run-<n>.log` or `failed-jobs.log`. A `ghp_` token in `run-123.log` is still refused (exit 1).
- **`qa-logs` today:**
  - 19 commits: 9 CI runs, 8 reviews, plus evaluation runs from #16 and #20.
  - `gitleaks git` over the whole branch history with the logs config finds no leaks. With the default rules it finds 1, a `generic-api-key` match on a Postgres `INSERT … ("idempotency_key","request_hash", …)` column list in `pr/14/…/run-46259910155.log`, which is a false positive.
  - Every link in `qa-log.md` resolves: 14 tree links, each to a commit that is on `qa-logs` and contains the path, 10 reviews and 6 runs.
- **Rows compared with the real reviews:**
  - #12 matches: pass with conditions at `be061c4`, fail at `e7593b7`, links correct.
  - #13 matches: pass at `a0f379c`, pass with conditions at `980b31c`.
  - #14 does not match (S6).

## What I could not verify

- `test-logs.yml` running on GitHub, because `workflow_run` only runs from `main`.
- The concurrency cancellation in B1, which comes from GitHub's docs rather than a live run.
- Fork-PR behaviour of `commits/{sha}/pulls`.

