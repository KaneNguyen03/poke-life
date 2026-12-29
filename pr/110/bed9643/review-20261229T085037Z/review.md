# Review 6542337899 on #110

- Reviewed commit: `bed96433a3f5109e1f487f4c26d268dc546662aa`
- Submitted: 2026-12-29T08:50:37Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/110#pullrequestreview-6542337899

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit bed96433a3f5109e1f487f4c26d268dc546662aa, run in a fresh scratch clone on codebox.

**Pass with conditions.** All four changes do what they say, and I found none of the six costly errors. The one condition is a comment line that Kane's rule on comments does not allow (S1); deleting it changes no behaviour.

`main` is `01d86b60`, the pull request's base, so the head is the merge result. [Logs](https://github.com/KaneNguyen03/poke-life/tree/55d443e362aa24866620ad4d85a27fce6b1339c7/pr/110/bed9643/review-20261229T084754Z).

## What I ran

| Check | Result |
| --- | --- |
| Scope: `git log`, `git diff origin/main HEAD` | five single-parent commits, five files; in the three workflows only the lines the body names; no trigger, permission, schedule, variable or other limit |
| `plan-scope --pr 110`, `pr-title`, `harness-change`, `doc-links` and its self-test | all exit 0; "Route: none needed (no product path changed)"; 5 harness files; 243 relative links |
| Guards' self-test, three runs | 132 of 132, exit 0, each time |
| `gitleaks git` over the five commits, tracked `.env` | no leaks; only `.env.example` |
| The real `gh` 2.45.0, three `gh issue list` calls on `github/gh-aw` | below |
| 25 changes to the two workflows, the self-test after each | below |
| 27 tags of the author and 14 of mine, both patterns | below |
| CI on this head | 25 jobs pass; `publish` and CodeRabbit skipped |

### 1. The uptime rule

**What the step does**, on `main` and at the head alike. First failure: it prints an error, fails the run, opens nothing. Second failure in a row: with an open issue of its own it prints the number and fails; otherwise it opens one and fails. Recovery: exit 0 before any call to GitHub. It never comments on an issue and never closes one. **The author is right**: that sentence of the coordinator's brief was mistaken, and it is no finding here.

**The real `gh`** (line 40 of the workflow, taken from the file and run as written):

| `ISSUE_TITLE` | That issue's author | Result |
| --- | --- | --- |
| not used: the plain list of 200 | 187 with `is_bot` true, each `app/github-actions`; 13 with `is_bot` false | |
| the title of #94295 | `app/github-actions`, `is_bot` true | `94295`, exit 0 |
| the title of #94159 | a person, `is_bot` false | empty, exit 0 |

So `IN(…)`, `env.ISSUE_TITLE` and `.author.is_bot` work in `gh`'s own `--jq`.

**The runner's `gh`.** `guards-selftest` ran on `ubuntu-26.04`, image `20261214.36.1`; its software list says GitHub CLI 2.107.0. There, `api/queries_issue.go:294-307` prints an author without a user id as `is_bot: true` with the login `"app/" + login`, and a user as `is_bot: false` with the bare login. The query asks for the id only `...on User`.

| Login form | Can it appear with `is_bot` true? |
| --- | --- |
| `app/github-actions` | yes, and it is the only one of the three that can |
| `github-actions[bot]`, `github-actions` | no: `is_bot` true always brings the prefix `app/` |

A person always has `is_bot` false. Another app prints `app/<its own name>`. Neither can satisfy the rule.

**Who else can be that author.** `uptime.yml` is the only workflow that creates an issue. `pr-guards.yml` (`harness-change`) also has `issues: write`, but only makes a label and labels the pull request. No workflow retitles an issue, so no stranger controls such a title. An old alert that nobody closed keeps the next outage from opening a new one; the run still fails and names it. That is as on `main`, and the issue's own text asks for it to be closed.

**The body's sentence on 200** is true and as on `main`: `gh` lists by creation date, newest first, and the limit did not change.

### 2. The rules undone, one at a time

| Change | Red | Cases |
| --- | --- | --- |
| `main`'s line back | 5 | a stranger's; a person called `github-actions`; another app's; its own beside a stranger's older one, and newer one |
| `is_bot` dropped | 1 | a person called `github-actions` |
| title test dropped | 1 | its own under another title |
| login test dropped | 1 | another app's |
| `is_bot` *or* login | 3 | the person, another app's, another title |
| `app/github-actions` removed | 3 | that form; its own beside a stranger's older one, and newer one |
| `github-actions[bot]` removed | 1 | that form |
| `github-actions` removed | 1 | that form |
| `--app github-actions` added, or used instead | 5 each | the three forms; its own beside a stranger's older one, and newer one |
| `--state all` | 5 | the same five, because the stand-in does not know `all` |
| `--limit 200` dropped | **0** | not one of the rules (N3) |
| `main`'s tag pattern back | 6 | `v01.2.3` `v1.02.3` `v1.2.03` `v00.1.2` `v1.00.2` `v1.2.00` |
| `^` dropped | 2 | a space before; two lines |
| `$` dropped | 7 | `v1.2.03` `v1.2.00` `v1.2.3.4` `v1.2.3-rc.1` `v1.2.3+1`; a space after; two lines |
| `0\|` dropped from the first number | 2 | `v0.0.1` `v0.0.0` |
| from the second | 3 | `v0.0.1` `v0.0.0` `v1.0.10` |
| from the third | 1 | `v0.0.0` |
| rule on the first number only | 4 | `v1.02.3` `v1.2.03` `v1.00.2` `v1.2.00` |
| rule on the first two only | 2 | `v1.2.03` `v1.2.00` |

No way of undoing either rule itself stays green.

### 3. The tag rule

The author's 27 tags come out as the comment says: 5 pass, 6 are newly refused, 16 are refused by both. Mine: `v100.0.0`, `v2.0.0`, `v0.10.0` and `v99999999999999999999.0.0` pass both. `v000.0.0` and `v0.0.00` pass on `main` and are refused here. `v1.2.3a`, `vv1.2.3`, `v1,2,3`, a trailing newline, `v1.2.3/x`, `v0x1.2.3`, an Arabic digit and a superscript digit are refused by both (in `C.UTF-8`; under `en_US.UTF-8` both patterns let the last two through, as on `main`, and an image tag cannot hold them). No tag refused by `main` passes.

**The shell.** No `shell` is set for the steps, the jobs or the workflows. GitHub then runs `/usr/bin/bash -e {0}`, as the `deploy-script` log shows. The tests run `bash --noprofile --norc -eo pipefail -c`. Neither step has a pipeline, so `pipefail` changes nothing, and a non-interactive `bash` reads no profile. The difference cannot change either result.

**Other statements of the form.** `docs/runbook.md:124` says `v<major>.<minor>.<patch>`, with `v2.0.0`: it agrees. `infra/test/release.test.mjs` runs the workflow's own step and holds no copy of the pattern; its `v1.2.3` and `v10.0.12` still pass. `infra/deploy.sh` takes any tag. Nothing holds a second pattern.

### 4. The pins

Read with `gh api repos/<action>/git/matching-refs/tags/v5`, the tag references of each action's own repository. All are of type `commit`.

| Lines of `release.yml` | Id | References that point at it |
| --- | --- | --- |
| 21, 35, 50 | `fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09` | `actions/checkout` `refs/tags/v5` and `refs/tags/v5.1.0` |
| 24 | `a0853c24544627f65ddf259abe73b1d18a591444` | `actions/setup-node` `refs/tags/v5` and `refs/tags/v5.0.0` |

These four are every `uses:` of the file. [`deploy-script`](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542920/job/162340559504) downloaded both ids and [`image`](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542920/job/162340559820) the first. `typecheck`, still on `@v5`, got the same two, so no version changes.

### 5. The limit

`timeout-minutes: 45` is on `planted-defects-e2e` alone. The runner makes one baseline per distinct command (`evals/planted/run.mjs:266`) and one check per case: three and six. The job passes `--timeout 180`; `GRACE_MS` is 30 s (`evals/planted/lib.mjs:370`). 9 × 210 s = 31.5 minutes, 13.5 left. The slowest job in the README, 744 s, fits its setup in that. No other sentence still gives this job 30 minutes. One clause can be read two ways (N1).

### 6. The checks themselves

`runWorkflowStep` runs the workflow's own lines: each change above was made in the workflow alone. With the step renamed, every case of that file is red with `has no step "…"`. With the named step given a one-line `run:`, it takes the next `run: |` it finds, even another step's (N3).

Where the test world is kinder, and whether that can hide a wrong alert or release:

| Stand-in | Can a real difference turn a green case wrong? |
| --- | --- |
| `jq` for `gh --jq` | no: the real `gh` gave the expected answers above, and 2.107.0 uses the same `gojq` with the environment loaded |
| the author's login and `is_bot` | no: the runner's source prints the first form |
| `gh run list` always one failure | not for this rule; `infra/test/uptime.test.mjs` covers success, skipped, cancelled and none |
| order and limit of the list | no: the real query is newest first, open only |
| `curl` always 503 | no: `infra/test` covers 200, 000 and a curl that fails |
| `git` always succeeds | no: `infra/test/release.test.mjs` uses a real repository, with a commit not on `main` |

The author's list names the same ones except `gh run list` and `curl`, which `infra/test` covers.

### 7. The sentences

The body has 39 lines, the six headings in order, and says which two changes are Kane's choice and which two the coordinator's. The four review references (#91 N7, #88 N14, #88 N7, #103 N5) say what the body says. No pull request by Renovate exists. 132, 5, 6, 11 lists, 27 tags, 2 min 44 s and 106 s all match my reading.

### 8. CI

All green on `bed96433`: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542866) (`api`, `audit`, `build`, `e2e`, `lint`, `migrate-diff`, `typecheck`, `unit`); [Release](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542920) (`deploy-script`, `image`); [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542835) (`planted-defects`, `planted-defects-db`, `planted-defects-e2e` in 2 min 44 s, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`); [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/52476567722) (`guards-selftest`, `harness-change`, `plan-scope`, `pr-title`, `secret-scan`); [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542860); [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542882) (`docs-links`); [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542813); [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542822).

The [first `pr-guards` run](https://github.com/KaneNguyen03/poke-life/actions/runs/52476542823) was cancelled by the author's edit of the body, as the comment says: edited 07:53:08Z, second run started 07:53:11Z, and the workflow cancels itself on a pull request.

CodeRabbit reviewed nothing: its limit was reached. Its one pre-merge warning, that this pull request also carries the commits of #107 and #108, is false: both are on `main`, and the difference is five files.

## Blockers

None.

## Should fix

**S1. The added divider line is a code comment that the owner's rule does not allow** (`scripts/guards/guards.test.mjs:1808`): `// --- the shell of release.yml and uptime.yml ---…`. It is none of the exceptions in `AGENTS.md`, and the review skill makes each such line a Should fix. The file does have 11 of them, but `git blame` dates all 11 to 29 November 2026, before the rule (`adc1ee15`, 30 November). Since the rule, the dividers that pull requests brought to this file were taken out before merge: two in `b178af01` (#26) and one in `a83fcda0` (#37, "QA SF4: the added separator comment is gone"). It is not one of the brief's six errors; I hold it because the rule is Kane's and written down. **Fix:** delete the line. The two version notes beside the pins are a dependency's note and stay.

## Notes

**N1. "a stuck job holds a runner that much longer" can be read two ways** (`evals/planted/README.md:208`). The nearest figure is the 13.5 minutes left for setup; the true one is 15, as the body says. True words: "a stuck job can hold a runner for all 45 minutes, 15 more than before". Tried against `timeout-minutes` on `main` (30) and at the head (45).

**N2. The login form on the runner is now known** (PR body, Tradeoffs). True words for "is not verified": "The runner's `gh`, 2.107.0 on 29 December 2026, prints `app/github-actions`; the other two forms cannot appear with `is_bot` true and let nobody in." Tried against `gh`'s source at that version and the runner image's software list. No change to the workflow is needed.

**N3. Limits of the new checks**, named only. The self-test stays green (132 of 132) when `--limit 200` is dropped, which could open a second alert, loud and not silent. It also stays green when the tag step gets `continue-on-error: true`, or gets a one-line `run:` with the shell moved to a later step. `infra/test/release.test.mjs` is red on both (9 fail), and CI runs it in `deploy-script`, so neither can land unseen.

**N4. The guards' self-test now needs `jq`** (`scripts/guards/guards.test.mjs:1854`), and nothing says so. It needed `bash` before (line 971) but not `jq`. The runner image has `jq` 1.8.1. By reading, not tried: without `jq` the uptime cases fail rather than pass.

## Not verified

- That an issue this workflow opens is found by its next run, with the job's own token: unproven until the first real alert. My three calls ran on `gh` 2.45.0; for 2.107.0 I read the source.
- A real tag through `publish`, with its login and push: unproven until the first release.
- I did not run `npm ci`, lint, typecheck, the unit tests, the build, a browser or the planted runner, as the brief asked: CI's runs on this head stand for them.
- My three self-test runs started at a load of 22 to 27 without the wait the brief asks for. All three passed.

```json
{
  "verdict": "pass with conditions",
  "commit": "bed96433a3f5109e1f487f4c26d268dc546662aa",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The added divider line is a code comment the owner's rule does not allow",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 1808 }]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "\"that much longer\" can be read as 13.5 minutes; the true figure is 15",
      "evidence": [{ "file": "evals/planted/README.md", "line": 208 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The runner's gh 2.107.0 prints app/github-actions; the other two login forms cannot appear and let nobody in",
      "evidence": [{ "file": ".github/workflows/uptime.yml", "line": 40 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Limits: the self-test stays green on a dropped --limit, continue-on-error, or the shell moved to a later step",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 1811 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The guards' self-test now needs jq, and nothing says so",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 1854 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "five files, all named in the body; plan-scope exits 0, no product path; the workflows change only on the lines the body names" },
    "tests_added": { "result": "pass", "reason": "38 cases, 27 tags and 11 issue lists; each way of undoing either rule turns at least one red; the pins and the limit are configuration, read directly" },
    "failing_first": { "result": "pass", "reason": "the author's rules-undone.txt shows 5 and 6 failures with main's files back; reproduced with the same cases" },
    "no_comments": { "result": "fail", "reason": "scripts/guards/guards.test.mjs:1808 adds a divider comment outside the exceptions of AGENTS.md (S1); the two version notes are allowed" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over the five commits finds no leaks; no .env tracked; no private address or machine path in an added line" },
    "live_scenario": { "result": "pass", "reason": "the workflow's own list call on the real gh took an issue of GitHub Actions and not a person's; both pins equal the tag references of the actions' own repositories; a real alert and a real release stay unproven" },
    "regression_case": { "result": "n/a", "reason": "not the fix route: plan-scope prints 'Route: none needed (no product path changed)'" }
  }
}
```

Verdict: pass with conditions

