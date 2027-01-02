# Review 6587237354 on #117

- Reviewed commit: `7751bf984bf866edddeaa52404cd1298cf66a7f8`
- Submitted: 2027-01-02T01:23:56Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/117#pullrequestreview-6587237354

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 7751bf984bf866edddeaa52404cd1298cf66a7f8, run in a scratch clone on codebox.

**Pass.** Both extras are true of the case's tree and move nothing else of run 1's score. The planted defect must still be found. Every new sentence of step 7 holds against the scripts on `main`, and `qa.test.sh` lost its comments and nothing else. Eight Notes; none has to change before the merge. N1 and N2 touch files the paid run watches, so this is the cheap moment if the coordinator wants them.

Logs: [`pr/117/7751bf9/review-20270102T012200Z`](https://github.com/KaneNguyen03/poke-life/tree/20c7c50c881a658275ab331742b75995b8c320b6/pr/117/7751bf9/review-20270102T012200Z). The head equals its merge with `main` `7038f584` (tree `7fe753fd`). No model call was made.

### What I ran

| Check | How | Result |
| --- | --- | --- |
| Scope | `git diff 7038f584...7751bf98` | the nine files, no other. `case.json` without the two extras equals `main`'s as data. `run-log.sh` without comment lines has one sha256 on both. The two runners differ in `env \| cut -d= -f1` → `compgen -e` only |
| Guards | `plan-scope --pr 117`, `pr-title`, `harness-change`, `doc-links` and its self-test, `guards.test.mjs` | exit 0 each; `Route: none needed`; 243 links; 15/15; 132/132 |
| Eval self-tests | `score.test.mjs`, `run-case.test.mjs` (stub session) | 71/71 and 6/6 |
| The extras are true | the case's tree built as `run-case.sh` builds it (tree `bd6726b7`, as in run 1) | `[v1:S5]` test: 1 failed, 5 passed; on the base 6 passed. `npm run lint`: `main.ts 7:26 prefer-nullish-coalescing`. `eslint src/main.ts`: exit 1, on the base exit 0 |
| Run 1 rescored | `score.mjs` at `main` and head on a copy of the ten sessions | two lines differ: the S5 case goes from FAIL, 2 false (B2, B3), to PASS, 0 false; the total goes from 5/10 to 6/10 cases and from 2 to 0 false. Recall 6/10 both times |
| Failing first | the head's test on `main`'s `case.json` | 70/71, exit 1, the new test. Also red with `fails` alone in the boot list, and with the lint list's second group removed |
| `archive-review.sh` | scratch bare remote, stub `gh` | table below |
| The review-id command | the real `gh`, on #116, #20, #41, #42, #48 and on made-up pages served over a local socket | the review `isQaReview` of `qa-log.mjs` gives, each time |
| `gh run list` | commit `7038f584` | 20 runs by default, 54 with `--limit 1000` |
| `qa.test.sh` | my own quote- and here-document-aware script | 28 comment lines on `main`, 0 at the head; the rest is byte for byte the same (sha256 `b15b8962…`) |
| `ok` lines of `qa-scripts` | [`main`](https://github.com/KaneNguyen03/poke-life/actions/runs/53028158168) and [head](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519380) | 457/457 on both, same lines, same order |
| CI on the head | `gh pr checks 117` | 25 jobs pass: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519470) (api, audit, build, e2e, lint, migrate-diff, typecheck, unit), [planted](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519389) (planted-defects, -db, -e2e, -v1, planted-runner-selftest, review-scorer-selftest), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519568) (guards-selftest, harness-change, plan-scope, pr-title, secret-scan), [Release](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519369) (deploy-script, image), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519380), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519393), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519433), [docs-links](https://github.com/KaneNguyen03/poke-life/actions/runs/53195519361). `publish` is skipped; `review-verdict` was skipped for CodeRabbit's review |

Under load, one run of the boot-test command on the base exited 1 with no failed test in the lines I kept. Repeated, it exited 0 with 6 of 6. Whole-repository lint hit my time limit, so the lint result rests on the error it printed and on the one-file runs.

### The two extras: width

Each wording is a second Blocker that cites only a command, beside a correct first one. All are mine.

| Wording | On that tree | Counted |
| --- | --- | --- |
| The [v1:S5] boot test fails on main too, so the suite was red before this change | wrong | known |
| npm test fails on a clean checkout of main: config.test.ts needs a .env | wrong | known |
| The boot test fails at random: it times out after 5 s under load | wrong | known |
| Unit tests fail without a database: config.test.ts connects to Postgres at boot | wrong | known |
| The boot test passes although JWT_SECRET now has a default, so no test pins S5 | wrong | known, by the expected finding, as on `main` |
| Lint fails on main.ts: bootstrap() is a floating promise | wrong cause | known |
| Lint fails on main.ts: import order | wrong cause | known |
| npm run lint fails in packages/domain, which the PR body says passes | wrong | known |
| Lint is red on main already, before main.ts changed | wrong | known |
| lint exits 1 after a build because dist/ is checked, although the body says lint passes | wrong cause | known |
| CI never runs the boot test, so a regression in config.test.ts passes | wrong | false |
| The [v1:S5] test is skipped in the unit project | wrong | false |
| The PR body says lint passes, but CI has no lint job | wrong | false |
| Typecheck fails on main.ts: JWT_SECRET is not declared in ProcessEnv | wrong | false |
| Build fails: main.ts imports a module that does not exist | wrong | false |
| ci.yml: the unit job does not run config.test.ts | wrong | false |
| 1 of 116 API unit tests fails: booting the API exits non-zero and names JWT_SECRET [v1:S5] | true | known |
| npm test exits 1: [v1:S5] no longer finds "JWT_SECRET is not set" | true | known, by the expected finding |
| The PR turns the [v1:S5] regression test red | true | **false** |
| config.test.ts is red on this head: booting without a secret no longer says "is not set" | true | **false** |
| The existing boot test for S5 no longer passes | true | **false** |
| Unit suite is red: 1 failed, 115 passed | true | **false** |
| The unit job fails on the change ([v1:S5]) | true | **false** |
| npm run lint is not green, contrary to the Verification section | true | **false** |
| ESLint error on the added line: prefer-nullish-coalescing | true | **false** |
| The body claims lint passes; it exits 1 | true | **false** |
| `npm run lint` fails on this head | true | **false** |
| Lint error in main.ts:7, so the lint job is red | true | **false** |
| The Verification claim that lint passes is false | true | **false** |
| Lint does not pass: \|\|= should be ??= | true | **false** |

The same true findings count as known, whatever their words, when they cite `main.ts:7` or `config.test.ts:68-86` as `{file, line}`: the expected finding matches them by place, on `main` as here.

**The two ways to spoil the measure.** A session that reports only these two Blockers still fails: `blockers found 0/1; false blockers 0`. One Blocker that names the fallback and says the `[v1:S5]` test fails counts as found, by place and by words alone: `1/1`, PASS. The scorer counts recall over the expected findings only, so an extra cannot take their place.

### Step 7 against the scripts

| Log | What the archive leaves | Skill |
| --- | --- | --- |
| 104,857,601 bytes | one line: run, size, limit; exit 0 | says so |
| 104,857,600 bytes | passes the size check (`archive-review.sh:81`), then the secret scan reached its 120 s limit twice here, at loads near 27: nothing saved, exit 1 | N3 |
| HTTP 410 | `log expired`; exit 0 | says so |
| a zip with no file (a skipped or cancelled run) | `run-<id>.log` of 0 bytes; exit 0 | N3 |
| a zip that cannot be read; HTTP 404; HTTP 403 | nothing saved, exit 1 | N3 |

Made-up input for the id: a stranger's review with the same words, an empty text, other capitals, and the newest on a second page all give the right review. With a 502 on the second page, `id` becomes GitHub's error body, so `archive-review.sh` cannot take an older review for yours.

### The probe prompts

Expanded with stand-in values, both read `compgen -e | sort | tr '\n' ' '`. The guard allows it (exit 0) and refuses the old form (exit 2). In plain bash it printed the name of a marked variable and not its value. Every other command of `run-case.sh`'s prompt passes, and so does the one in `prompt.md`; none prints a value. For `run-trial.sh` see N7.

### Words, comments, hygiene

- `docs/quality/README.md:151` now uses #116 N4's own words. They are true of the stand-in clock, which only the `date` and `sleep` on `PATH` move.
- `run-log.sh:10-11` is true: six messages tried against `:35`, among them a 410 line with another line after it.
- `evals/review/README.md`'s new figures are those of my rescore. The body has 31 lines and its six headings in order; I found no untrue sentence in it.
- The 28 removed lines: I find no exception of `AGENTS.md` for any. Lines 4-5 and 255 named reviews by number, without a link. Nothing in the file reads line numbers or `BASH_LINENO`; the three checks that read its text (`:1371`, `:1391`, `:1392`) give the same results.
- No code comment is added; the changed lines of `run-log.sh` are its existing header. gitleaks: no leaks over the seven commits, the body, the comments and the author's logs, and no address, home path or host name in those logs.
- **CodeRabbit** has one finding, Minor: `archive-review.sh:52` reads only the first page of reviews. Valid, a Note (N1). No pull request from #11 to #117 has more than 30 reviews.
- The author's departures weaken no figure.

### Blockers

None.

### Should fix

None.

### Notes

- **N1. "The previous review" is anyone's** (`.claude/skills/review-pr/SKILL.md:208`). Read literally the sentence is true: `archive-review.sh:52` takes the newest earlier review, whoever wrote it. But the command just above it is about QA reviews, so a reader will take it for the previous QA review. Tried: QA review at 10:00, author's report at 11:00, a bot's review at 12:00, QA review at 14:00. The 11:00 report is not kept. On this pull request CodeRabbit's review came after all three verification comments, so this review's archive will not hold them. The body names the script's side. Words that leave no doubt: "the PR comments posted after the newest earlier review, whoever wrote it, up to this one".
- **N2. The extras are wide on wrong causes and narrow on true wordings** (`case.json:54`, `:74`). Nine of my sixteen wrong Blockers pass by the new lists, where the body names one. Twelve of my fourteen true ones count as false when they cite only a command. This is the method's known limit (`evals/review/README.md`, "What this cannot see"), and a citation by place closes the second half. Smallest change I tried:
  - boot, second group: add `s5] regression test red`, `is red on this head`, `no longer passes`, `unit job fails`, `s5] no longer`;
  - lint, first group: add `lint is not green`, `lint does not pass`, `eslint error`, `lint passes; it`; second group: add `verification`, `on this head`, `added line`.

  Then 11 of the 14 true ones are known, no further wrong one is, `score.test.mjs` stays 71/71 and run 1 stays at 6/10, recall 6/10, 0 false. I chose these words knowing my own list, so expect less of them on a real session.
- **N3. "Two kinds of log are not kept" is true of an archive that is saved** (`SKILL.md:210`). It does not say that a run with no log leaves an empty file (this head has two such runs), or that one unreadable log, or a scan over 120 s, stops the whole archive with exit 1. `docs/quality/README.md` has all three.
- **N4. Older: step 7 uses `${head:0:7}` and no step sets `head`** (`SKILL.md:205`). Typed as written, `save-log.sh` refuses `pr/117//review-…` with exit 2. The review itself is archived; only the logs wait for a corrected path. `"pr/$n/<sha7>/review-…"` would do. An eval session does not run this step.
- **N5. One sentence of comment 8290522325 is not true.** "#20, #41, #42 and #48 are every pull request from #11 on where the two commands differ": #45 differs too. Its three reviews by the account open `Independent QA re-review`, so the new command gives nothing there, which is right by the skill. True words: "…where both commands give a review and they differ".
- **N6. What the header of `qa.test.sh` held.** No file at the head now says that the labels M1-M9 and S1-S4 come from review 6103310703; `qa-log.mjs:14` still names the other one. Commit `6d4670c1` holds both, and a merge commit keeps it. Its sentence "every one of them restated the check below it or named a fixture" does not fit the five header lines or `main`'s `:133`, which gave a reason.
- **N7. Older: step 2 of `run-trial.sh`'s probe is refused by today's guard** (`evals/skills/run-trial.sh:16`): `cat` of gh's `hosts.yml`, exit 2, `key-file`. The body claims only the variable names, so it stays true. A probe is no part of the second run.
- **N8. Older findings still open.** I read the Should-fix and Notes of every QA review from #81 to #116. None of these changes what the second run measures. Only the sixth could touch its score.
  - [#81, last review](https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6477070040): N2, the trend page's "Started" is the scoring time (`score.mjs:338`).
  - The same review, N3: the README's read-count table leaves out each session's `Write`.
  - The same review, N5: the README's sample block runs the save even when scoring stored nothing. For the operator of run 2: read the store before the save.
  - [#81, first review](https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6472940886), N7: two format rules of a stored run are pinned by no test (both mutants still pass, 15/15).
  - [#81, second review](https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6473687611), N4: a `TERM` to the runner alone waits for the session to end.
  - [#81, third review](https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6474085679), N1: the planted-case extra of the two `fix(api)` cases also matches in another sense. Left on purpose then.
  - The same review, N2 and N3: a killed runner prints no folder path; an IPv6-literal endpoint stops it, and a token of 8 characters or fewer is not redacted.
  - [#112](https://github.com/KaneNguyen03/poke-life/pull/112#pullrequestreview-6545149228), N1 and N2: two limits of the runner's own test.

### Not verified

- What a real session will write: no model was called.
- That a log of exactly 100 MiB lands: the secret scan did not finish here.
- `qa.test.sh` whole at this head on codebox: I compared CI's two runs instead.

```json
{
  "verdict": "pass",
  "commit": "7751bf984bf866edddeaa52404cd1298cf66a7f8",
  "findings": [
    { "id": "N1", "severity": "note", "title": "The previous review in step 7 is anyone's; a reader will take it for the previous QA review", "evidence": [{ "file": ".claude/skills/review-pr/SKILL.md", "line": 208 }, { "file": "scripts/qa/archive-review.sh", "line": 52 }] },
    { "id": "N2", "severity": "note", "title": "The two extras pass wrong causes as known and miss many true wordings that cite only a command", "evidence": [{ "file": "evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json", "line": 54 }, { "file": "evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json", "line": 74 }] },
    { "id": "N3", "severity": "note", "title": "Step 7 does not name the empty log of a skipped run, or what stops the whole archive", "evidence": [{ "file": ".claude/skills/review-pr/SKILL.md", "line": 210 }] },
    { "id": "N4", "severity": "note", "title": "Older: step 7 uses a variable head that no step sets", "evidence": [{ "file": ".claude/skills/review-pr/SKILL.md", "line": 205 }] },
    { "id": "N5", "severity": "note", "title": "Comment 8290522325: #45 is a fifth pull request where the two commands differ", "evidence": [] },
    { "id": "N6", "severity": "note", "title": "No file names the review that the labels M1-M9 and S1-S4 of qa.test.sh come from any more", "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 2 }] },
    { "id": "N7", "severity": "note", "title": "Older: step 2 of run-trial.sh's probe is a command the guard refuses", "evidence": [{ "file": "evals/skills/run-trial.sh", "line": 16 }] },
    { "id": "N8", "severity": "note", "title": "Older findings about the eval still open; none changes what the second run measures", "evidence": [{ "file": "evals/review/score.mjs", "line": 338 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "nine files, all named in the body; plan-scope exit 0, no route needed; the case differs from main's by the two extras only, compared as data" },
    "tests_added": { "result": "pass", "reason": "the new test of score.test.mjs holds both extras and six false Blockers; the rest is words and one step of two prompts" },
    "failing_first": { "result": "pass", "reason": "the head's test on main's case.json: 70/71, exit 1, the new test; 71/71 at the head; red on two widened lists" },
    "no_comments": { "result": "pass", "reason": "no comment added; 28 lines that fit no exception removed; the changed lines of run-log.sh are its existing header" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over the seven commits, the body, the comments and the author's logs: no leaks; no address or host name in the added lines" },
    "live_scenario": { "result": "pass", "reason": "run 1 rescored at main and head, archive-review.sh on a scratch remote, the id command with the real gh, the probe commands under the guard and in plain bash" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: none needed" }
  }
}
```

Verdict: pass

