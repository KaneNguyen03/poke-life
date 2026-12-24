# Review 6498591297 on #92

- Reviewed commit: `a28a9922955134d3b67fa5eca7f5e0d22b8b5575`
- Submitted: 2026-12-24T16:15:39Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/92#pullrequestreview-6498591297

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit a28a9922955134d3b67fa5eca7f5e0d22b8b5575, run in a scratch clone on codebox.

**Verdict: pass.** B1, S1, N1 and N3 are fixed, each with a test that fails without its fix. N2 and N4 are named as limits. The fixes changed no verdict of the 120 cases, and I found no remaining way to make `planted-defects-e2e` green without judging the tier.

The head is `a28a9922`, on `main` `601ecc57`, not behind. It did not move while I worked. My first review was [6492444548](https://github.com/KaneNguyen03/poke-life/pull/92#pullrequestreview-6492444548), of `1d6846c2`. Logs: [`qa-logs` pr/92/a28a992/review-20261224T161301Z](https://github.com/KaneNguyen03/poke-life/tree/0a5e7fe8f87a3954d0b832708f8e64716e3e52b5/pr/92/a28a992/review-20261224T161301Z) (`README.txt` maps them).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` in a fresh clone of the head | exit 0, 40 s |
| Runner self-test | `node evals/planted/run.test.mjs` | 41/41, 81 s |
| New tests on the old code | this head's `run.test.mjs`, with `1d6846c2`'s `run.mjs`, `lib.mjs` and workflow | 37/41. Red: the B1/N3 step test (`exits1: the step passed with no decision`), the own-group child (`outlived the run`), the ignored SIGINT and `PORT_HELD` |
| Tier `e2e`, three runs in a row | `npm run db:reset`, then `node evals/planted/run.mjs --tier e2e --timeout 180` | 5/5 `CAUGHT` each time, in 292, 447 and 395 s. Run 2 ran at a 1-min load of up to 14; run 3 had two busy loops of mine on both cores, stopped by their pids afterwards. Slowest check per run: 78.0, 86.7 and 81.6 s. Baselines took 24.9-64.6 s. Nothing was left after any run |
| Tiers `pr`, `db`, `v1`, both runners, same tree | `run.mjs --root <clone> --cases <clone>/evals/planted/cases --tier <t>`, with this head's runner and with `main` `601ecc57`'s | `v1` 19/19 (127 s and 120 s), `db` 21/21 (195 s and 202 s), `pr` 75/75 (1,400 s and 1,374 s), with the same verdict for every case, by name. No check was cut off (no `exit 124`). `p12-api-test-assertion-fails` was `CAUGHT` both times. The slowest `pr` check took 86.8 s |
| Guards' self-test, title, scope, `harness-change` | `guards.test.mjs`; `pr-title.mjs --title …`; `plan-scope.mjs --pr 92`; `harness-change.mjs` | 94/94; ok; `Route: none needed (no product path changed).`; 16 files |
| Secrets | `gitleaks git . --log-opts=601ecc57..a28a9922` | no leaks; no `.env` tracked |
| Scope | `git diff --name-status origin/main...HEAD` | 16 files, all under `evals/planted/**` or `.github/workflows/planted-defects.yml`. Under `cases/` only additions |
| Comments | the PR's own new lines, `grep -E '^\+.*(//\|/\*\|#)'` | test titles, a Markdown heading and a README command line only |
| CI on the head | `gh pr checks 92` and the job logs | 25 jobs pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `publish` and CodeRabbit skip. No `repair.test.ts:137` failure |

## 1. B1: the scope step

I ran the step's `run:` text and `EXTRACT_PLANTED`, cut from the workflow with a YAML parser, under the shell GitHub maps `shell: bash` to: `bash --noprofile --norc -eo pipefail`. The base directory was a scratch copy, not the shared `/tmp/planted-base`. Unless a row says otherwise, the base is this head, standing for `main` after the merge.

| Input | Step exit | `GITHUB_OUTPUT` | What it said |
| --- | --- | --- | --- |
| a counted path (`SuggestPanel.tsx`) | 0 | `run=1` | `runs: apps/web/src/features/ai-suggest/SuggestPanel.tsx is read by …` |
| a counted path and a `case.json` that is not JSON | **1** | empty | `SyntaxError: Expected property name or '}' in JSON at position 2` |
| a counted path, with a base `git` cannot find | **1** | empty | `fatal: Invalid symmetric difference expression …` |
| no common history | **1** | empty | `fatal: …...HEAD: no merge base` |
| the base's `e2e-scope.mjs` exits 1 | **1** | empty | |
| the base's `e2e-scope.mjs` throws at import | **1** | empty | `SyntaxError: The requested module 'node:fs' does not provide an export named …` |
| the base's `e2e-scope.mjs` prints nothing and exits 0 | **1** | empty | `::error::e2e-scope decided nothing (no run=0 or run=1)` |

- **CI on this head:** the scope step's shell line is `shell: /usr/bin/bash --noprofile --norc -e -o pipefail {0}` (job 159494551691, log line 304). It decided `e2e-scope: runs: .github/workflows/planted-defects.yml is read by …`, warned that the base's runner has no `e2e` tier, and judged the five cases. The step now runs after `setup-node`, on `.nvmrc`'s Node.
- **The step test:**
  - `run.test.mjs` reads the step's `run:` text and `shell:` from the committed workflow and `EXTRACT_PLANTED` from its `env:`. It maps the shell as GitHub does and runs the step against scripts that exit 1, throw, or print nothing.
  - **The refusal is pinned:** with the refusal line deleted, the test goes red (40/41, `silent: the step passed with no decision`), and with both edits too (`exits1: …`).
  - **`shell: bash` alone is not:** with only that line deleted it stays 41/41. That is safe. Under `bash -e`, the refusal alone fails all three bad scripts, because `e2e-scope.mjs` prints its decision only as its last act. So B1 cannot come back unless the refusal goes too, and then the test is red.
- **The author's sweep of other lost pipe failures** is complete. Every pipe in every workflow's `run:` and `env:` blocks, with its shell:
  - `EXTRACT_PLANTED`'s `git archive | tar` keeps the failure, through tar.
  - `pr-guards.yml`'s `EXTRACT_GUARDS` (`git show | bash -s`) and `qa-log.yml`'s `$(gh pr list …)` are named in the comment.
  - The `| sha256sum -c -`, `| docker login`, `echo … | tee` and `review-verdict.yml`'s `git archive | tar` keep their failures.
  - The only one not in the sweep is `uptime.yml`'s `open=$(gh issue list …)`, from #91, merged after the sweep. It is an assignment, not a pipe, and `-e` still stops on it.

## 2. S1: SIGINT, then SIGKILL after 30 s, and `PORT_HELD`

- **The author's account holds.** I sent each signal to the process group of a running X1 check (no defect), 4 s into its test, as the runner does:

  | Signal | The check's group | Web servers 5 s later | Playwright |
  | --- | --- | --- | --- |
  | SIGTERM | gone in 362 ms | both still listening: `node … dist/main.js` (API) and `vite preview`, each in a process group of its own | no summary |
  | SIGINT | gone in 1,344 ms | none | `1 interrupted` |

  I stopped the two servers the SIGTERM run left behind by their pids. **SIGINT is the right signal, and my SIGTERM was wrong.**
- **The runner past a budget, on the real X1 case:**
  - With `--timeout 28` the baseline was cut while its servers started: `baseline TIMED_OUT (28.1 s)`, `BASELINE_FAILS`, exit 1.
  - With `--timeout 42` the baseline passed (28.9 s), and the defect check was cut in its test: `TIMED_OUT p87-suggest-reread-removed (e2e, exit 124, 44.0 s)`, exit 1. The check had already printed its failure header, which `main`'s runner would have counted as `CAUGHT`.
  - After each run: no process of mine in a `planted-run-*` tree, and both ports free. The next correct case right after: `baseline pass (27.0 s)`, `CAUGHT p87-suggest-reread-skipped-before-first-read`, exit 0.
- **The grace period,** with toy cases of tier `v1` and `--timeout 3`:
  - A check that ignores SIGINT: `TIMED_OUT (exit 124, 33.1 s)`, `did not stop within 30 s of SIGINT, so it was killed`, its shell's pid gone. The run went on to the next cases.
  - A check that ends 5 s after SIGINT: `TIMED_OUT (exit 1, 8.0 s)`, not killed. Its output matched `catches` and was rightly not judged.
  - A normal case after both: `CAUGHT`. The run exits 1.
- **`PORT_HELD`:**
  - A listener of mine on the API port before the run: `PORT <api-port> of this checkout is taken before any e2e check: stop what listens there (ss -ltnp) and run again`, exit 1. No case is named and no worktree is made.
  - A toy `e2e` check that leaves a listener on `PORT`: `PORT_HELD p92-e1-leaves-port: its check left PORT … taken after it stopped; the run stops here and does not judge p92-e2-correct`, exit 1. The next case is not blamed.
  - A foreign listener that appears while a correct check runs is blamed on that check (N1 below). The run is red, never green.
- **Ctrl-C:** SIGINT to the runner's pid while the X1 check was in its test made the runner exit 130 after 1.4 s: `interrupted (SIGINT); the worktree is removed, the checkout was not touched`. Both ports were free and nothing of mine was left.
- **Budgets:**
  - One timed-out check costs the time it takes to stop: 2 s and 1.3 s here, up to the full 30 s only for a check that ignores SIGINT.
  - The job's limit is now 30 minutes. Seven checks at 180 s plus 30 s grace make 1,470 s, against about 70 s of setup in CI (job 167 s, runner 98 s on this head).
  - A correct run is cut per check at 180 s long before the job's limit, so a slow correct run cannot hit the job's limit.
- **Every tier:** `stopGroup` replaces `killGroup` for all tiers. With this head's runner and with `main`'s, on the same tree, tiers `v1`, `db` and `pr` give the same verdict for all 115 cases, and no check reached its 240 s budget. A check past its budget is still `TIMED_OUT` and still fails the run, as the toy `v1` run above shows (exit 1). The required jobs pass no `--timeout`, so each check still gets 240 s.

## 3. N3 and N1

- **The probe** (`planted-defects.yml:191-202`):
  - A base whose `lib.mjs` has the tier: exit 0, `RUNNER` stays the base's.
  - A base with `TIERS` lacking `e2e`: exit 0, the warning, and `RUNNER=evals/planted/run.mjs`.
  - A base whose `lib.mjs` throws only under the probe's `node -e`: exit 1, `::error::planted: the base commit's evals/planted/lib.mjs could not be read (node exited 1)`.
  - A base whose `lib.mjs` throws at any import: the scope script fails first, exit 1.
  - The step test also goes red when I make the probe fail open again (`elif false`): `a base lib.mjs that cannot be read passed`.
- **N1:** my two wrong changes from last round now turn `run.test.mjs` red, 40/41 each: `e2e/fixtures.ts counts`, and `apps/api/prisma/schema.prisma counts`.

## 4. The five cases again

Each case is `CAUGHT` by its named test in all three runs above. With the catching assertion(s) deleted from the spec, each is `SURVIVED` and its baseline still passes:

| Case | Deleted | Weakened run |
| --- | --- | --- |
| `p87-suggest-ingredients-reread-on-mount` (M6) | `:386` | baseline pass (49.6 s); `SURVIVED`, exit 0 |
| `p87-suggest-guard-released-before-reread` (M13) | `:364-365` (both pins) | baseline pass (54.9 s); `SURVIVED`, exit 0 |
| `p87-suggest-reread-removed` (X1) | `:351` and `:357-370` (the re-read block) | baseline pass (39.9 s); `SURVIVED`, exit 0 |
| `p87-suggest-reread-skipped-before-first-read` (X2) | `:422-425` | baseline pass (53.0 s); `SURVIVED`, exit 0 |
| `p89-suggest-count-before-first-read` (#89 S1) | `:422-425` | baseline pass (34.1 s); `SURVIVED`, exit 0 |

The spec and `SuggestPanel.tsx` are unchanged since my first review, so its findings stand: each patch is one line and only the review's break, and each `catches` and `-g` match only the named test.

## 5. The counts and the two merges

- **Counts:** on the merged tree I count 75 `pr`, 21 `db`, 19 `v1` and 5 `e2e` (120 cases). The README's "Run" lines (75, 19 and 5 cases), its heading "Cases (2026-12-24): 75 in `pr`, 21 in `db`, 19 in `v1`, 5 in `e2e`", and the body say the same. The #72 row now names `ops`.
- **`48ac8a17` and `a28a9922`:**
  - Each has committer GitHub and is verified (`valid`), with two parents: `ae12d740` + `69c01c0b`, and `44f8d173` + `601ecc57`.
  - Each tree equals `git merge-tree --write-tree` of its parents, so nothing was added by hand.
  - They bring 30 and 5 files from `main`, none of the PR's 16. Against its `main` parent, each differs in exactly the 16.
  - `44f8d173` changes `evals/planted/README.md` only, 3 lines.
- **`p72-lint-module-edge-ops`:** `planted-defects` on this head judged it with the base's runner and case (`planted: runner and case definitions from 601ecc57…`): `CAUGHT … Module "ops" may not import module "orders"`, 75/75 in 438 s, job 461 s. That is right: the case came from `main`, and the base judges.

## 6. `p12-api-test-assertion-fails`

- **The account is true.** The case's check is `npm test -w @poke-life/api`, which starts with `scripts/dev-env.test.mjs`. Its test "a port held on IPv6 loopback only is still in use" (`:434`) builds a throwaway checkout under a random `mkdtemp` path. `dev-env.mjs:41-49` derives that checkout's `POKE_DB_PORT` as 20000 + hash % 1000. With no exported `DATABASE_URL`, `--free PORT` checks `POKE_DB_PORT` first (`:269`), so a held derived port gives the `POKE_DB_PORT` message instead of the `PORT` one.
- **On this host:** other checkouts' Postgres containers publish ports in that range. Two were held while I counted, one of them mine, so the chance is about 2 in 1,000 per run.
- **In CI:** a fresh runner has nothing in 20000-20999. The `planted-defects` job starts no database, and the `e2e` job's database runs no API unit tests.
- **This PR's effect:** it changes neither `dev-env.test.mjs` nor the environment the runner gives `pr` checks, so CI's odds are the same. On a shared host, a run of the new `e2e` tier keeps one more checkout database up in that range, which raises the odds slightly while it runs.

## 7. The body and CodeRabbit

- **Body:** 40 lines of the author's own text. N2 and N4 are named under Tradeoffs. Its figures match mine where we measured the same thing: 41/41, the four red tests on the old code, 75/75, CI's shell line, and the same verdicts by name.
- **CodeRabbit:** the owner asked again at 14:17 UTC. The bot answered "Review limit reached" (updated 14:17:46), and there was no review or inline comment from it on this head when I posted. Nothing to class.

## The first round's findings

| Finding | Now | Evidence |
| --- | --- | --- |
| B1, the scope step green when its script fails | fixed | item 1: seven inputs, each a red step or a decision; the refusal is pinned by the step test |
| S1, servers left behind by a stopped check | fixed, with SIGINT rather than my SIGTERM | item 2: SIGTERM leaves both servers, SIGINT stops them; `PORT_HELD` and its tests |
| N1, two paths the scope test did not pin | fixed | item 3: both of my wrong changes now red |
| N2, the tier runs on `main` only at night | a limit, named in the body | Tradeoffs, line 22 |
| N3, the tier probe fails open | fixed | item 3: a base `lib.mjs` that cannot be read now fails the step |
| N4, a fix of `NOT_READ` judged by the old list | a limit, named in the body | Tradeoffs, line 23 |

## Blockers

None.

## Should fix

None.

## Notes

**N1. `PORT_HELD` can name a case whose check did not leave the port.** This is a limit the README can name. It need not change before the job is made required.
- After an `e2e` check, `stopIfPortsLeft` (`evals/planted/run.mjs:249`) reports any listener on `PORT` or `POKE_WEB_PORT` as left by that check. It cannot tell who holds the port.
- I started a foreign listener 2 s into a correct toy check of 4 s. The run gave `CAUGHT p92-e3-slow-correct`, then `PORT_HELD p92-e3-slow-correct: its check left PORT … taken after it stopped; the run stops here`, exit 1 ([port-midrun.log](https://github.com/KaneNguyen03/poke-life/blob/0a5e7fe8f87a3954d0b832708f8e64716e3e52b5/pr/92/a28a992/review-20261224T161301Z/logs/port-midrun.log)).
- The run is red, never green. A fresh CI runner has nothing on these ports, and the ports are derived per checkout, so only a shared host can meet this.
- `README.md:164` promises that a server a check left behind is never blamed on the next case, and that holds. The README could add that `PORT_HELD` names the case after whose check the port was found taken, whoever holds it.

## What still stands, against a required check

Nothing must change before `planted-defects-e2e` can be trusted as a required check. Three limits remain, each a matter for the README or the body: N2 and N4, already named in the body, and N1 above.

## Not verified

- **The skip in CI:** a probe pull request would be a write to GitHub that this review is not allowed. The step ran here from the workflow's text, with GitHub's shell for `shell: bash`.
- **A nightly or by-hand run in CI:** the job has had neither yet.
- **SIGINT on GitHub's runner:** I measured Playwright's answer to SIGINT and SIGTERM only here. No check has reached its budget in CI.
- **`qa-scripts`:** I rely on CI's green run on this head and did not run it here.

```json
{
  "verdict": "pass",
  "commit": "a28a9922955134d3b67fa5eca7f5e0d22b8b5575",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "PORT_HELD names the case after whose check the port was found taken, even when a foreign process took it; a limit the README can name",
      "evidence": [
        { "file": "evals/planted/run.mjs", "line": 249 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/0a5e7fe8f87a3954d0b832708f8e64716e3e52b5/pr/92/a28a992/review-20261224T161301Z/logs/port-midrun.log" }
      ]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "16 files, all under evals/planted/** and .github/workflows/planted-defects.yml; the two merges bring only main's files; plan-scope: Route: none needed" },
    "tests_added": { "result": "pass", "reason": "run.test.mjs adds the scope step run from the workflow's own text and shell, the SIGINT stop of an own-group child, the SIGINT-ignoring check killed after the grace, PORT_HELD, and the two N1 paths" },
    "failing_first": { "result": "pass", "reason": "with 1d6846c2's run.mjs, lib.mjs and workflow the four new tests fail (37/41); deleting the refusal, making the probe fail open, or moving e2e/fixtures.ts or the Prisma schema into NOT_READ each turns run.test.mjs red" },
    "no_comments": { "result": "pass", "reason": "the PR's new lines with comment markers are test titles, a Markdown heading and a README command line" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over 601ecc57..a28a9922: no leaks; no tracked .env" },
    "live_scenario": { "result": "pass", "reason": "the tier's own run: --tier e2e --timeout 180 three times here, 15/15 CAUGHT, slowest check 86.7 s at load 14; CI planted-defects-e2e 5/5 on this head" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: none needed (no product path changed)" }
  }
}
```

Verdict: pass

