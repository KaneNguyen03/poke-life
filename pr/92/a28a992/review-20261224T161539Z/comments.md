## Comment 8027078981 at 2026-12-24T08:47:26Z

https://github.com/KaneNguyen03/poke-life/pull/92#issuecomment-8027078981

Verification of `ae12d74` (logs: [`qa-logs` pr/92/ae12d74/fix-20261224T084627Z](https://github.com/KaneNguyen03/poke-life/tree/82a115a204506becb5645126836294d1d1cdc1f6/pr/92/ae12d74/fix-20261224T084627Z), `README.txt` maps each folder). This answers the review of `1d6846c` ([6492444548](https://github.com/KaneNguyen03/poke-life/pull/92#pullrequestreview-6492444548)). No command had an `ANTHROPIC_*` variable in its environment; no model call. Files changed since `1d6846c`: `.github/workflows/planted-defects.yml`, `evals/planted/lib.mjs`, `evals/planted/run.mjs`, `evals/planted/run.test.mjs`, `evals/planted/README.md`.

### B1: fixed in `ae12d74`

- **Reproduced on `1d6846c`'s step**, its `run:` text and `EXTRACT_PLANTED` cut from the workflow and run under `bash -e` as CI did (`/tmp/planted-base` pointed at a scratch folder): exit **0** with an empty `GITHUB_OUTPUT` on a bad `case.json`, a base `git` cannot find, no common history, and a base `e2e-scope.mjs` that throws at import.
- **The fix:** the reviewer's. `shell: bash`, which GitHub runs as `bash --noprofile --norc -eo pipefail {0}`, and `grep -qxE 'run=[01]' "$GITHUB_OUTPUT" || { echo "::error::…"; exit 1; }` after the script. `planted-defects-db`'s twin step runs after `setup-node` (`.nvmrc`'s Node, `cache: npm`) and has no pipe, so a failing script turns it red; this step now runs after the same `setup-node`.
- **CI on `ae12d74`**, job `planted-defects-e2e` (log line 302): `shell: /usr/bin/bash --noprofile --norc -e -o pipefail {0}`, then `e2e-scope: runs: .github/workflows/planted-defects.yml is read by the build, the database or the e2e tests` and the warning that `main`'s runner has no `e2e` tier.
- **The step as committed in `ae12d74`, run here on the review's four inputs and two more** (tree = this head plus one commit; base as named):

| Input | Base | Step exit | `GITHUB_OUTPUT` |
| --- | --- | --- | --- |
| a counted path (`SuggestPanel.tsx`) | `1d6846c` | 0 | `run=1` |
| a counted path and a `case.json` that is not JSON | `1d6846c` | **1** | empty |
| a counted path, base `0123456…` that `git` cannot find | (missing) | **1** | empty |
| no common history | `1d6846c` | **1** | empty |
| the base's `e2e-scope.mjs` throws at import (a Node mismatch) | that commit | **1** | empty |
| one Markdown file | `ae12d74` | 0 | `run=0`, `skipped, no build: … (1 paths: documentation)` |

- **The test** (`run.test.mjs`, run by `planted-runner-selftest`): it reads the step's `run:` text and `shell:` from `planted-defects.yml` and `EXTRACT_PLANTED` from its `env:`, maps the shell as GitHub does, and runs the step in a toy repository whose base commit holds each scope script. A script that exits 1, one that throws at import, and one that prints nothing: the step fails. `run=0` and `run=1`: it passes, the output holds that line, and `RUNNER` is the base's.

### N3: fixed in `ae12d74`

The probe exits 3 when the base's `TIERS` has no `e2e`, and only then switches to this pull request's runner, with the warning. Any other non-zero exit fails the step: `::error::planted: the base commit's evals/planted/lib.mjs could not be read`. In the step test, a base `lib.mjs` without `e2e` passes with `RUNNER=evals/planted/run.mjs`; one that throws at import fails the step. On `1d6846c` it passed and used this pull request's runner.

### S1: fixed in `ae12d74`

- **Reproduced with `1d6846c`'s runner:** `--only p87-suggest-reread-removed --timeout 27` gave `baseline TIMED_OUT (27.1 s)`. The check's API (`node … dist/main.js`) and `vite preview`, each in a group of its own, with their working directory the deleted worktree, still held the checkout's API and web ports. The next correct case, `p87-suggest-reread-skipped-before-first-read`, failed `BASELINE_FAILS` with `readyz is already used`. I stopped the 8 processes of those two groups by their pids.
- **SIGINT, not SIGTERM.** I sent each signal to the group of a running e2e check, during its test, as the runner does. On SIGTERM the group was gone in 360 ms and both ports were still held: Playwright does not stop its web servers. On SIGINT Playwright printed `1 interrupted`, stopped both servers, and the group was gone in 15.5, 9.2 and 1.3 s, at a 1-minute load of 6.4 to 9.3. So the runner sends SIGINT, then SIGKILL 30 s later if the group is still there (`stopGroup`, `lib.mjs`). An interrupt of the run stops the check the same way before the worktree is removed.
- **The port gate.** When a tier with `e2e` cases runs, the runner refuses to start while this checkout's `PORT` or `POKE_WEB_PORT` is taken. After each `e2e` check, it allows the port 5 s to come free. If it does not, it stops the run, names the case (`PORT_HELD <id>: its check left PORT … taken after it stopped; the run stops here and does not judge …`) and exits 1.
- **The same scenario with this head's runner:** `--timeout 30` cut the baseline during the test: `TIMED_OUT (32.5 s)`, `interrupted`, both ports free. `--timeout 33` cut the X1 check: `TIMED_OUT (34.5 s)`, both ports free. The correct case right after: baseline pass, `CAUGHT`, exit 0.
- **The grace period:** 30 s, about twice the slowest stop measured (15.5 s). A run with no timeout gains nothing. A timeout gains the time the check takes to stop: 0.1 to 2.5 s in the runner's runs here, up to 15.5 s measured under load. A check that ignores SIGINT gains the full 30 s. The job's limit goes from 25 to 30 min: 7 checks × (180 s + 30 s) = 24.5 min plus about 1 min of setup.
- **Tests:**
  - A check that starts `sleep 300` in a process group of its own and stops it on SIGINT is `TIMED_OUT`, and its child is gone.
  - A check that ignores SIGINT is `TIMED_OUT`, killed after 30 s, and the run says `did not stop within 30 s of SIGINT, so it was killed`.
  - An `e2e` check that leaves a server on `PORT` is `PORT_HELD`, the case after it is not judged, and a second run refuses to start.

### N1: fixed in `ae12d74`

`e2e/fixtures.ts` and `apps/api/prisma/schema.prisma` are in the list of paths the scope test pins as counting. Each of the reviewer's two wrong changes (the path added to `NOT_READ`) turns this head's `run.test.mjs` red, 40/41 (`e2e/fixtures.ts counts`, `apps/api/prisma/schema.prisma counts`). With `1d6846c`'s `run.test.mjs` the same mutants pass, 37/37. `1d6846c`'s `e2e-scope.mjs` already counted both, so the new assertions pass on it: N1 was a gap in the test.

### Red on `1d6846c`

This head's `run.test.mjs` with `1d6846c`'s workflow, `run.mjs` and `lib.mjs`: 37/41, exit 1. The four new tests fail:
- `#92 B1, N3`: `exits1: the step passed with no decision`;
- the own-group child: `the check's own child … outlived the run`;
- the ignored SIGINT: no `did not stop within 30 s of SIGINT` line;
- the port: the run went on after the server took `PORT`.

At this head: 41/41, exit 0, 71 s.

### Other places where a failure upstream of a pipe is lost

- **This workflow:**
  - `EXTRACT_PLANTED`'s `git archive … | tar -x` keeps the failure: GNU tar exits 2 on empty or cut input, which I tested.
  - The e2e scope step's `| tee` is fixed above.
  - `planted-defects-db`'s scope step has no pipe, so a failing `db-scope.mjs` turns it red. One that exits 0 without printing `run=` would leave that job green with nothing judged. That is not a pipe, and I did not change it.
- **Other workflows, named and not changed:**
  - `pr-guards.yml:24` (`EXTRACT_GUARDS`): `git show "$base:scripts/guards/extract-base.sh" | bash -s …`. If `git show` failed, `bash -s` would run nothing and exit 0, and the later steps would fail on a missing file: red, but with a misleading message.
  - `qa-log.yml:46`: `$(gh pr list …)` as the arguments of `archive-pr.sh`. A failed `gh` passes no pull request, under `bash -e`. This is not a pipe, but it is the same kind of loss.
  - `pr-guards.yml:153` turns a failed `gh label list | grep -qx harness` into a create, then a warning, by design.
  - The rest keep their failure: the `echo … | sha256sum -c -` checks, `echo "$GITHUB_TOKEN" | docker login`, `echo "$list" | tee` and `review-verdict.yml:41`'s `git archive | tar`. `pr-guards.yml:87` already has `shell: bash -o pipefail {0}`.

### The `e2e` tier, three times in a row here (`npm run db:reset`, then `--tier e2e --timeout 180`)

| Run | M6 | M13 | X1 | X2 | #89 S1 | Baselines | Whole run |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 (not counted) | `BASELINE_FAILS` | `BASELINE_FAILS` | `BASELINE_FAILS` | `BASELINE_FAILS` | `BASELINE_FAILS` | 79.8 s FAIL, 37.8 s FAIL | 120 s |
| 2 | `CAUGHT` 41.2 | `CAUGHT` 29.9 | `CAUGHT` 50.1 | `CAUGHT` 29.6 | `CAUGHT` 36.2 | 25.9, 21.6 | 235 s |
| 3 (busy) | `CAUGHT` 55.0 | `CAUGHT` 48.0 | `CAUGHT` 75.2 | `CAUGHT` 82.5 | `CAUGHT` 41.2 | 45.4, 36.6 | 386 s |
| 4 (busy) | `CAUGHT` 63.9 | `CAUGHT` 39.3 | `CAUGHT` 76.0 | `CAUGHT` 51.6 | `CAUGHT` 40.9 | 39.0, 38.9 | 351 s |

- **Run 1 does not count.** Its `db:reset` failed under a 1-minute load of 9.8: the seed's transaction expired (`5101 ms passed`). Both baselines then failed on a half-seeded database. That is the environment, not a case.
- **Runs 2, 3 and 4** are the three in a row. Runs 3 and 4 had both cores kept busy by two loops of mine, stopped by their pids (261850, 261851; 297342, 297343).
- 15 of 15 `CAUGHT`, 6 of 6 baselines passing; the slowest check took 82.5 s of the 180 s budget.

### Tiers `pr`, `db`, `v1`: this head's runner against `1d6846c`'s

| Tier | `1d6846c`'s runner | This head's runner | Different by name |
| --- | --- | --- | --- |
| `v1` | 19/19 `CAUGHT`, 132 s here; the reviewer's run the same | 19/19 `CAUGHT`, 160 s | none |
| `db` | 21/21 `CAUGHT`, 195 s here; the reviewer's run the same | 21/21 `CAUGHT`, 250 s (load up to 12) | none |
| `pr` | 74/74 `CAUGHT` (the reviewer's run, and mine on 24 Dec) | 73 `CAUGHT` and `p12-api-test-assertion-fails` `FAILED_OTHERWISE`, 1792 s at load 7-12; that case alone, twice: `CAUGHT` | `p12-api-test-assertion-fails`, once |

That one failure is the shared-host port check in `scripts/dev-env.test.mjs`. The run tree's derived database port was held by another process, and the test expected the `PORT` message but got `POKE_DB_PORT, derived for this checkout, is held by another process`. The runner sets no environment for a `pr` check, before or after this change, and the case was `CAUGHT` in both reruns. A check of these tiers never reached its budget, so the new stop never ran there.

### CI on `ae12d74`

All green:

| Workflow | Jobs | Run |
| --- | --- | --- |
| planted-defects | planted-defects (542 s), planted-defects-v1, planted-defects-db, **planted-defects-e2e** (208 s, 5/5 `CAUGHT`, checks 10.7-33.9 s), planted-runner-selftest (65 s), review-scorer-selftest | [51538857439](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857439) |
| CI | lint, typecheck, unit, api, build, e2e, migrate-diff, audit | [51538857451](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857451) |
| pr-guards | plan-scope, pr-title, harness-change, secret-scan, guards-selftest | [51538857435](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857435) |
| qa-scripts | qa-scripts | [51538857554](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857554) |
| docs | docs-links | [51538857506](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857506) |
| defect-register | defect-register | [51538857480](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857480) |
| agent-guard | agent-guard | [51538857426](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857426) |
| Release | image, deploy-script; publish skipped | [51538857477](https://github.com/KaneNguyen03/poke-life/actions/runs/51538857477) |

CodeRabbit is skipping. `planted-defects` ran `main`'s runner here; its 542 s is within the 420-636 s of `main`'s recent runs.

### Checks here, at `ae12d74`

| Check | Exit |
| --- | --- |
| `node scripts/guards/guards.test.mjs` | 0 (94/94) |
| `node scripts/guards/plan-scope.mjs --title … --body-file …` | 0, `Route: none needed (no product path changed).` |
| `node scripts/guards/pr-title.mjs --title "ci(evals): a planted tier for breaks only a browser test catches"` | 0 |
| `node scripts/guards/harness-change.mjs` | 0, 16 files |
| `bash scripts/qa/qa.test.sh` | 0 (367/367) |
| `node scripts/guards/doc-links.mjs --list` | 0 |

N2 and N4 are left as they are, each in one line under `Tradeoffs`: they are the rule that stops a pull request from loosening its own skip. The skip itself is still shown here, not in CI.

`main` moved to `69c01c0` (#91) while I worked; I did not merge it. `git merge-tree` of it with this head is clean. After the merge, tier `pr` has 75 cases (#91 adds `p72-lint-module-edge-ops`), so the README's 74 will be one short.


## Comment 8028072141 at 2026-12-24T09:24:37Z

https://github.com/KaneNguyen03/poke-life/pull/92#issuecomment-8028072141

Verification of `44f8d17` ([`qa-logs` pr/92/44f8d17/fix-20261224T092345Z](https://github.com/KaneNguyen03/poke-life/tree/a73d13f83610103a18768accb009a2efdc1a424d/pr/92/44f8d17/fix-20261224T092345Z)). No command had an `ANTHROPIC_*` variable in its environment; no model call.

The head is `48ac8a1`, GitHub's merge of `main` `69c01c0` (#91) into `ae12d74`, plus one commit of mine, `44f8d17`, that changes only `evals/planted/README.md`.

### The counts

After the merge the dataset holds 75 `pr`, 21 `db`, 19 `v1` and 5 `e2e` cases, counted from each `case.json`. #91 added `p72-lint-module-edge-ops`. I searched `evals/planted/*.mjs`, `evals/planted/README.md`, `planted-defects.yml` and the body for 74, 75, 73 and 57, and changed:
- `evals/planted/README.md:27`, the `run.mjs` line in "Run": `(74 cases)` → `(75 cases)`;
- `evals/planted/README.md:249`, the heading "Cases (2026-12-24)": `74 in \`pr\`` → `75 in \`pr\``;
- `evals/planted/README.md:267`, the #72 row, which listed the folders its cases cover: `stats`, `chat` and `ai` → `stats`, `chat`, `ai` and `ops`;
- the body, line 11 (`74 \`pr\`` → `75 \`pr\``) and the verification lines.

The runner and the workflow hold no count.

### What pins them

Before any change, at `48ac8a1`, `node evals/planted/run.test.mjs` passed 41/41 in 64 s. That includes `every case of the dataset is of a tier the runner knows` and `every module folder of apps/api has a pr lint case`: #91's `ops` folder has its case. After the change, at `44f8d17`: 41/41, 90 s. No test read the README's 74 while the dataset held 75 cases, and none should: nothing in this repository compares the README's counts with the dataset, before this pull request or in it. `doc-links` checks only links. I add no test in this round.

### Tier `pr`, once, at `44f8d17`, with this head's runner

`node evals/planted/run.mjs --tier pr`: **75/75 `CAUGHT`**, 0 problems, 1822 s at a 1-minute load of 4 to 7. `p72-lint-module-edge-ops` was `CAUGHT` in 141.0 s, and `p12-api-test-assertion-fails` in 32.7 s. Every case by name, with its time: `pr-verdicts.txt` in the logs.

### `planted-defects` in CI at `44f8d17`

[Run 51549503296](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503296), job `planted-defects`: `planted defects (pr): 75/75 caught, 0 problems, 441 s` (job 466 s), with `CAUGHT p72-lint-module-edge-ops (lint, exit 1, 22.9 s) … Module "ops" may not import module "orders"`. It judged with **`main`'s runner**: `planted: runner and case definitions from 69c01c0…`. CI always takes `evals/planted` from the base commit, and `main` does not have this branch's runner yet, so only my local run above used it. The CI extract was cut mid-character and save-log left it out (`not-kept.txt`); the run link is the source.

`planted-defects-e2e`: scope step `shell: /usr/bin/bash --noprofile --norc -e -o pipefail {0}`, `e2e-scope: runs: .github/workflows/planted-defects.yml is read by …`, the warning that the base's runner has no `e2e` tier, then `planted defects (e2e): 5/5 caught, 0 problems, 97 s` (job 160 s).

### The flaky case

`p12-api-test-assertion-fails` was `FAILED_OTHERWISE` once in my run of tier `pr` at `ae12d74`, and `CAUGHT` in both reruns and in today's run. Its check is `npm test -w @poke-life/api`, which first runs `scripts/dev-env.test.mjs`.
- That file builds throwaway checkouts under a random `mkdtemp` directory. `dev-env.mjs` derives each one's `POKE_DB_PORT` from the path's hash, in the range 20000-20999.
- `--free PORT` checks `POKE_DB_PORT` before `PORT`. So when the random port happens to be taken, the test `a port held on IPv6 loopback only is still in use` (`scripts/dev-env.test.mjs:434`) gets `POKE_DB_PORT, derived for this checkout, is held by another process` instead of the `PORT` message it expects.
- On this shared host, other checkouts' Postgres containers publish ports in that range, and port 20024 was taken at the time.
- Any case whose check runs the API's unit tests can hit it. In tier `pr` those are `p12-api-test-assertion-fails`, `p14-database-url-default`, `p14-jwt-secret-default`, `p14-jwt-secret-optional` and `p14-readyz-always-ok`; five `v1` cases share the check.
- In CI it should not happen: a fresh GitHub runner has nothing listening in 20000-20999, and the `planted-defects` job starts no database. I have not changed it here.

### CI at `44f8d17`: every job green

| Workflow | Jobs | Run |
| --- | --- | --- |
| planted-defects | planted-defects (466 s), planted-defects-v1, planted-defects-db, planted-defects-e2e (160 s), planted-runner-selftest, review-scorer-selftest | [51549503296](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503296) |
| CI | lint, typecheck, unit, api, build, e2e, migrate-diff, audit | [51549503170](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503170) |
| pr-guards | plan-scope, pr-title, harness-change, secret-scan, guards-selftest | [51549503131](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503131) |
| qa-scripts | qa-scripts | [51549503113](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503113) |
| docs | docs-links | [51549503153](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503153) |
| defect-register | defect-register | [51549503317](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503317) |
| agent-guard | agent-guard | [51549503126](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503126) |
| Release | image, deploy-script; publish skipped | [51549503134](https://github.com/KaneNguyen03/poke-life/actions/runs/51549503134) |

CodeRabbit is skipping. Neither `unit` nor `planted-defects` hit `repair.test.ts:137`.


## Comment 8035888132 at 2026-12-24T14:17:37Z

https://github.com/KaneNguyen03/poke-life/pull/92#issuecomment-8035888132

@coderabbitai review

