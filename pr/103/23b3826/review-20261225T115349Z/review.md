# Review 6507267305 on #103

- Reviewed commit: `23b382652d5c9b4c913c56d8e1d75f4aa6c57ce0`
- Submitted: 2026-12-25T11:53:49Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/103#pullrequestreview-6507267305

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 23b382652d5c9b4c913c56d8e1d75f4aa6c57ce0, run in a scratch clone of that head (it holds `main` `0a62b9f0`) on a shared two-core Linux host.

**Verdict: pass with conditions.** S1 of review 6506944122, N3, N5 and N6 are answered in words that hold against the runner, the workflow and the scope scripts, and nine checks is right; but three README sentences of this round are still not true as written: two figures (one of them taken from my own ambiguous N3) and the deploy-case recipe that CodeRabbit flagged (S1 below).

No loop was run this round: `git diff ff4a0627 23b38265 -- evals/planted/cases` is empty, so my 420 runs, 35 runner runs and tier run at `ff4a0627` stand for the 14 case files.

## What I read and ran

| Item | What | Result |
| --- | --- | --- |
| 1. Only this moved | `git diff --stat ff4a0627 23b38265`; `git diff ff4a0627 23b38265 -- evals/planted/cases \| wc -c` | `evals/planted/README.md \| 30 ++++++++++++++++++++++--------`, one file; `0`. One commit, parent `ff4a0627`, by the author |
| 2. The runner's streams | `nice -n 10 node evals/planted/run.mjs --only p88-deploy-padded-key`, stdout and stderr to separate files, with the test's title renamed in my clone so that the run has a problem (load 6.56 at its start; title restored after, `git status` clean) | stdout ends `planted defects (pr): 0/1 caught, 1 problems, 1 s`; stderr holds only `problem: p88-deploy-padded-key SURVIVED`. As in `run.mjs:390` (`console.log(summary)`), then only `console.error` at `:426` and `:428` |
| 2. The four jobs on CI | the job logs of run 51778389756; the artifacts `planted-defects` and `planted-defects-v1` | `planted-defects` (job 160071819213, 458 s): `planted defects (pr): 82/82 caught, 0 problems, 438 s`, then `cat reports/planted/results.md >> "$GITHUB_STEP_SUMMARY"`; its `results.md` opens `# planted defects (pr): 82/82 caught, 0 problems, 438 s`. `planted-defects-v1`: `# planted defects (v1): 19/19 caught, 0 problems, 40 s`, appended the same way. `planted-defects-e2e`: its summary holds one line, `e2e-scope: skipped, no build: nothing an e2e case rests on changed (15 paths: …)`, tee'd at `.github/workflows/planted-defects.yml:189`; no runner step ran. `planted-defects-db`: `db-scope: skipped: only documentation and evals/planted/ outside the db-tier cases changed`, in the log only (stdout goes to `$GITHUB_OUTPUT`, `:148`-`:149`); its summary holds nothing. No `db` or `e2e` artifact |
| 3. Nine or twelve | the six `e2e` cases' `check.command`, and `run.mjs:266` (one baseline per distinct command) | 3 distinct commands (3 `ai-suggest` cases share one, 2 share another, `p100` has its own): 3 baselines + 6 checks = **9**. The author is right; my "12" assumed one command per case |
| 4. The quoted times | every `planted-defects-e2e` job on a head of #100 (4) and #101 (5): the runner's summary line and the job's start and end | runner 148, 104, 141, 134 s (#100) and 96, 112, 136, 151, 103 s (#101); job 208, 170, 199, 744 s and 156, 187, 209, 214, 169 s. The job range 156 to 744 s holds; the runner's is 96 to 151 s, not 103 to 151 s (S1 b) |
| 5. Nothing else untrue | `grep` of `evals/planted/README.md`, `docs/` and `scripts/guards/README.md` for counts, job summaries, `nightly`, the `db` and `e2e` jobs, `setsid`, `flock`, `script` | `README.md:5`-`:10` (db "nightly and on every PR that changes a path …"), `:161`-`:166` (e2e's scope step "writes its decision to the job summary"), `docs/quality/README.md:215` (a tier with no file gives no eval folder) agree with the new words; `docs/runbook.md:62` is about the host. None contradicts |
| 6. Body | `gh pr view 103 --json body` | 32 lines, 18 of them text, the fixed headings in order. "Left out …: A4 (#88 N19), A6, Q6 and Q7 (#88 N12, #99 QA S1), A11 (#88 N20), Q10 (#88 N4, #91 N11) and A2 (#88 T4)" equals my N1's seven. `Why` lists S6, N19, N4, N12, N16, N20, N21, N9 and #91 N11, as #99's table closes them. Figures: 8.3 s at this head (5.5 s of baselines, 2.8 s of checks: mine from the job's log), 8.7 s at `f97af919`, runner 519 s and 438 s: each matches. Its "8.3 to 8.7 s" leaves out `ff4a0627`'s run, 11.2 s (Left, L3) |
| 6. CI on `23b38265` | `gh pr checks 103` | all 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`; `CodeRabbit` pass; `publish` and `review-verdict` skipped. `planted-defects`: `82/82 caught, 0 problems, 438 s`, each of the seven `CAUGHT` |
| 6. CodeRabbit | review 6507201729 on `23b38265`, inline comment 5054729808 | one finding, valid: S1 c. Its LanguageTool note ("two consecutive commas" at `:106`) is a false positive: the commas separate backticked words |
| Guards | `plan-scope.mjs --pr 103`; `pr-title.mjs`; `doc-links.mjs --list` | `Route: none needed (no product path changed).`; ok; exit 0 |
| Secrets, comments | `gitleaks git . --log-opts="origin/main..HEAD"`; `git diff ff4a0627 23b38265 \| grep -E '^\+.*(//\|/\*\|#)'` | no leaks; two hits, both Markdown text (`#103's review`, `#100 and #101`), no code comment; only `.env.example` tracked |

### Each new or changed README sentence

| Lines | Sentence | Against | True? |
| --- | --- | --- | --- |
| `:36`-`:38` | the summary line is the last line a run prints on standard output; `problem:` lines follow on standard error | `run.mjs:390`, `:426`, `:428`; my run above | yes |
| `:38`-`:39` | `results.md` opens with it; the job that ran a tier appends it to its summary | `run.mjs:423`; workflow `:79`, `:105`, `:155`, `:214`; the two artifacts | yes |
| `:39`-`:40` | `planted-defects` and `-v1` run their tier on every pull request | workflow `:61`-`:79`, `:87`-`:105`: no `if` | yes |
| `:40`-`:43` | db and e2e run theirs only when their scope step says so, always nightly and by hand; skipped, no count; e2e's summary starts with its scope decision; the counts are in the last nightly run or a run by hand | `:114`, `:164` (`event_name != 'push'`); `db-scope.mjs:18`, `e2e-scope.mjs:56` (`event !== 'pull_request'` → run); `e2e-scope.mjs:91` prints a decision on every path, tee'd at `:189`; this head's db and e2e jobs | yes |
| `:106`-`:108` | the test needs bash, git, `setsid`, `flock` and Compose; only the hang-up test needs `script` | `infra/test/deploy.test.mjs:250` is the only `script`; my `script`-missing run at `ff4a0627`: 7 `CAUGHT` | yes |
| `:103`-`:105` | a deploy case "runs that one test" with `--test-name-pattern="<test>"` | Node 26: the pattern is an unanchored regular expression | no for two titles of the file (S1 c) |
| `:108`-`:112` | the two signal cases must signal within 2,500 ms (`:390`) and 1,500 ms (`:43`); later, `kill ESRCH`, `BASELINE_FAILS` | `deploy.test.mjs:390`, `:43`; my probes at `ff4a0627` | yes |
| `:112`-`:113` | "#103's review ran them 420 times at loads up to 12.5 … and never came near it" | my loops | no (S1 a) |
| `:156`-`:157` | e2e runs on every pull request, nightly and by hand, and runs the tier when its scope step says so | workflow `:164`, `:203`-`:214` | yes |
| `:188`-`:190` | 30 minutes (`timeout-minutes`), enough for setup and the checks as they usually run, not for every check at its budget plus 30 s | `:166`; 9 × 210 s = 31.5 minutes before setup (42 with 12: true either way) | yes |
| `:189` | "the runner took 103 to 151 s, the job 156 to 744 s, on the heads of #100 and #101" | the nine jobs (item 4) | no, the runner's range (S1 b) |

## Should fix

**S1. Three README sentences of this round are not true as written.**

- **a.** `evals/planted/README.md:112`: "#103's review ran them 420 times at loads up to 12.5 on two cores". 420 was all seven cases together; each of these two tests ran 60 times in my loops (30 with its patch, 30 without), 10 more times in the runner runs and twice in the tier. My N3 ("My 420 runs, at loads up to 12.48 …") invited the reading; the fault in the words is mine as much as the author's. Words that hold: "#103's review ran each 60 times (30 with its break, 30 without; 420 runs of the seven cases), at loads up to 12.5 on two cores, and never came near it."
- **b.** `evals/planted/README.md:189`: "the runner took 103 to 151 s, the job 156 to 744 s, on the heads of #100 and #101". The job 156 s is job 159777046349 on #101's head `cdbfd6da`, whose runner took 96 s (`planted defects (e2e): 5/5 caught, 0 problems, 96 s`). Over the nine jobs the runner took 96 to 151 s. Fix: "96 to 151 s" (or, for the six-case runs only, "103 to 151 s, the job 169 to 744 s").
- **c.** `evals/planted/README.md:103`-`:105` (CodeRabbit 5054729808): a deploy case "runs that one test: `node --test … --test-name-pattern="<test>" …`". The pattern is a regular expression matched anywhere in a title. `deploy.test.mjs:408` and `:444` each make a title that begins its twin's title ("says a single SIGINT … exits 130", "… on a signal during the migration"); a case written by this recipe for either runs two tests. My probe in Node 26: a pattern `says a thing` ran `says a thing` and `says a thing, also when ignored` (`tests 2`); `^says a thing$` ran one. None of the seven is affected (each of my 420 runs ran one test, `tests=1`), and `catches` would still not match the longer title, so the case would read `FAILED_OTHERWISE` if only that one failed. Fix: say that `<test>` is the title with its regular-expression characters escaped, written `^<test>$` when it begins another test's title, as those two do.

## Left

Limits, unchanged on purpose, in the words I would use under "Left":

- **L1 (N2 of review 6506944122).** `catches` names the test, not its assertion: a failure of that test in the patched run alone (an `until` that ran out, a `kill ESRCH`) reads `CAUGHT`. In 210 patched runs every failure was the break's own assertion.
- **L2 (N4).** `p88-deploy-traps-after-migration`'s patch holds the pull line as inner context: an edit of that line makes it `STALE`, and the runner names the command that regenerates it.
- **L3.** The body's "8.3 to 8.7 s of checks on CI" covers the runs at `f97af919` and `23b38265`; the run at `ff4a0627` took 11.2 s (8.4 s of baselines, 2.8 s of checks). The body is not the README; no change asked.

## Not verified

- A nightly or hand run of the `db` and `e2e` jobs at this head, which the new paragraph says always runs their tier: read from `db-scope.mjs:18`, `e2e-scope.mjs:56` and the workflow's `if`, not run.
- The job summaries as GitHub renders them: the REST API does not return a job's step summary; I read which steps wrote to it in each job's log and the `results.md` artifacts.

Logs: [qa-logs `pr/103/23b3826/review-20261225T115248Z`](https://github.com/KaneNguyen03/poke-life/tree/5c5ff608447a73bdfabfbb80c61c31bc84b46054/pr/103/23b3826/review-20261225T115248Z) (paths masked; `README.txt` lists the files).

```json
{
  "verdict": "pass with conditions",
  "commit": "23b382652d5c9b4c913c56d8e1d75f4aa6c57ce0",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "three README sentences untrue: '420 times' for the two signal cases, the runner's '103 to 151 s', and a recipe that runs two tests for a title that begins another",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 112
        },
        {
          "file": "evals/planted/README.md",
          "line": 189
        },
        {
          "file": "evals/planted/README.md",
          "line": 105
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Left: catches names the test, not its assertion (N2 of review 6506944122)",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Left: the T7 patch goes STALE when the pull line changes (N4 of review 6506944122)",
      "evidence": [
        {
          "file": "evals/planted/cases/p88-deploy-traps-after-migration/defect.patch",
          "line": 13
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Left: the body's '8.3 to 8.7 s' omits ff4a0627's 11.2 s run",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "this round changes evals/planted/README.md only; the case files are unchanged; plan-scope --pr 103: Route: none needed"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed: case definitions and the README"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test added; the case files are as at ff4a0627, where each failed its named test 30 of 30 with its patch and passed 30 of 30 without"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the round's added lines with # are Markdown text; no code comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: no leaks; only .env.example tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "item 3 of review 6506944122 stands: the 14 case files are unchanged (empty diff), 420 runs, 35 runner runs and the tier run at ff4a0627; one runner run here for the streams"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass with conditions

