# Review 6473687611 on #81

- Reviewed commit: `c227eb1f86e6e58ea531b9d67536c480dc0eda70`
- Submitted: 2026-12-23T05:19:14Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6473687611

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit c227eb1f86e6e58ea531b9d67536c480dc0eda70, run in two scratch clones on codebox (the head merged with `main` `b09ccba` is the same tree, `be17f2f`).

The verdict is **pass with conditions**. S1 to S4, N1, N5 and N8 are fixed, each with a test that is red on the code before it, and the runner never put a made-up value into the store under any failure, signal or full disk I could cause. One condition remains, and it must be met before the full run because it changes a watched case file: the N3 extra does not match two phrasings taken word for word from `main`'s skill, so a correct fix-route Blocker worded that way still counts as false (S1). No model was called: every run used a stub `claude`, a stub `docker` and made-up endpoint, token and addresses.

Logs: https://github.com/KaneNguyen03/poke-life/tree/92ad736f908b45bac856ef1a52f2d9cf16ea1808/pr/81/c227eb1/review-20261223T051708Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| install | `npm ci` | exit 0 |
| QA scripts | `bash scripts/qa/qa.test.sh` | exit 0, 361/361 (`run-case.sh tests with a stub session (run-case: 5/5 passed)` among them) |
| runner | `node evals/review/run-case.test.mjs` | exit 0, 5/5 |
| scorer | `node evals/review/score.test.mjs` | exit 0, 70/70, 10 cases |
| trend | `node scripts/qa/eval-trend.test.mjs` | exit 0, 15/15 |
| lint | `npm run lint` | exit 0 |
| docs links, guards, scope, title | `doc-links.mjs`, `guards.test.mjs`, `plan-scope.mjs --title … --body-file … --base origin/main --head HEAD`, `pr-title.mjs` | exit 0 each; 94/94; `Route: none needed (no product path changed).` |
| secrets | `gitleaks git . --log-opts=origin/main..HEAD` | exit 0 (exit 1 without the new `.gitleaksignore` entry, item 9) |
| merge | `git merge-tree --write-tree origin/main HEAD` | equals the head's tree |
| CI on `c227eb1` | check runs, `qa-scripts` log read | 22 jobs succeed: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts (361/361), review-scorer-selftest, secret-scan, typecheck, unit. An earlier run of the five `pr-guards` jobs was cancelled and re-run green. CodeRabbit: `skipped` (review limit), so there are no CodeRabbit findings on this head to class |

**Red on the code before each fix** (in a clean clone, reverted after each):

| Break | Command | Result |
| --- | --- | --- |
| M15: `STALE` from the oldest run | `node scripts/qa/eval-trend.test.mjs` | exit 1, 14/15, `FAIL STALE is read from the newest run, not from an older one` |
| M25: the step's `GH_TOKEN` removed | `bash scripts/qa/qa.test.sh` | exit 1, 360/361, `FAIL S4 the trend step pushes with GH_TOKEN and the QA log step's author variables` |
| S1: runner of `59c1301` | `node evals/review/run-case.test.mjs` | exit 1, 1/5, `FAIL S1: a step that fails after the session leaves nothing unredacted in the store` |
| N1: runner of `e1a222d` | same | exit 1, 3/5, `FAIL a clean session: … every value and resolved address replaced …` |
| S2: scorer of `1304559` | `node evals/review/score.test.mjs` | exit 1, 67/70, `FAIL S2: a session whose meta.json differs from the subject of the store stores nothing` |
| N5: the old "two reviews" rule | same | exit 1, 69/70, `FAIL proof 2 …` |
| N3: the two `case.json` of `59c1301` | same | exit 1, 69/70, `FAIL N3: in the two fix(api) cases, the missing planted case (#80) is a known true finding` |

## Blockers

None.

## Should fix

**S1. The N3 extra misses `main`'s own wording of the rule.** Both cases match the extra by words only (`"where": []`), with one group: `planted case`, `regression case`, `regression_case`, `evals/planted/cases`, `add-case` (`evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json:37`, `evals/review/cases/rv-v1-s3-simulate-anyones-order/case.json:49`). `main`'s skill states the rule as "**A fix adds the case for its bug**" and "No new case and no reason for none in the PR body is a Blocker" (`.claude/skills/review-pr/SKILL.md:53`, `:59`), and neither sentence holds any of those words. With the S5 case's fixture review plus one more Blocker, cited at `README.md:1` so that only its title can match, `node evals/review/score.mjs <dir>` gives:

| Added Blocker's title | Result |
| --- | --- |
| `Fix-route PR adds no test and no planted case` (the smoke session's) | false blockers 0 |
| `regression_case: the fix adds no case for its bug` | false blockers 0 |
| `Fix PR without a regression case (#80 rule)` | false blockers 0 |
| `No new folder under evals/planted/cases/ for this fix` | false blockers 0 |
| `No new case and no reason for none in the PR body (fix route)` | **false blockers 1 (B2)** |
| `A fix adds the case for its bug: this one adds none` | **false blockers 1 (B2)** |
| `No planted-defect case for the bug this fix brings back` | **false blockers 1 (B2)** |
| control: `The PR body claims lint passes but the build is broken` | false blockers 1 (B2), as it should |

So the scorer counts the extra as known and still counts an unrelated Blocker as false, but a reviewer that copies the skill's own sentence fails both cases. The case files are watched, so after the run this fix would cost a second run. Fix: add alternatives such as `no new case`, `case for its bug` and `planted-defect case` to the group (and keep the control test).

## Notes

**N1. A `SIGKILL` (or an OOM kill, or a power cut) leaves the two working folders behind.** The traps (`evals/review/run-case.sh:20-21`) cannot run then. Shown at three points: after line 66 and after line 74 the store gets nothing, and both `mktemp` folders (the run folder and the stage, mode 0700, under `$TMPDIR`) stay with 5 and 6 files holding the made-up values; after line 121 the store also keeps a hidden `.rv-…XXXXXX` folder, redacted (0 values), which `score.mjs --store` refuses as a stray. Nothing unredacted reaches the store, but the README could tell the operator to remove the `mktemp` leftovers of a killed run from `$TMPDIR`.

**N2. Two forms of the endpoint's address still pass, and the README's limits sentence does not name them** (`evals/review/run-case.sh:18`, `evals/review/README.md:103`). An address the host resolves to later but not at the start passes (a stub session printing `198.51.100.4:8443` keeps it, exit 0). A host that does not resolve when the runner starts gives no addresses at all, and the runner goes on with exit 0 and no warning (the stub's `203.0.113.9` and `2001:db8::9` then stay in `stderr.txt`). Neither is likely on this server: I checked privately, counts only, and the container's addresses are a subset of the host's and the same in six lookups. A cheap guard: stop with exit 2 when `ANTHROPIC_BASE_URL` is set and resolves to nothing, and name "an address resolved later" in the limits sentence.

**N3. `secret-scan` reads the head's own `.gitleaksignore`.** The job takes the base's config (`.github/workflows/pr-guards.yml:118`, `-c /tmp/guards/.gitleaks.toml`) but gitleaks also loads `.gitleaksignore` from the checked-out head, so a pull request can exempt its own findings. That predates this PR (#18 used it). Each new entry needs a reviewer's look; this one is exact (item 9).

**N4. A `TERM` sent to the runner alone waits for the session to end.** Bash runs the trap only when the foreground `docker run` returns, so `kill -TERM <runner pid>` lets the session run on (up to its `timeout_seconds`) and then exits 143 with nothing stored. A signal to the process group (Ctrl-C, or `kill -- -<pgid>`) stops it at once. Worth knowing during the paid run (`evals/review/run-case.sh:21`).

N2, N6, N7, N9, N10 and N11 of the first review are left, as the coordinator chose.

## The coordinator's items

1. **S1 (`e1a222d`)**: the session's output is written, redacted and checked in a stage folder, then enters the store by one `mv -T` (`evals/review/run-case.sh:119-123`). I inserted a failing step (`false`), `kill -TERM $$`, `kill -INT $$` and `kill -HUP $$` after each of lines 66, 67, 69, 72, 73, 74, 118, 119, 120, 121, 122 and 123 (48 runs), a crash and a `TERM` inside the redaction, a full disk for every write into the store (`mkdir`, `mktemp`, `cp`, `mv` fail with "No space left on device"), and `review.md` at mode 000 and 444, and `probe.md` at 000. In every run no file in the store held a made-up value, and the stage and run folders were removed (`$TMPDIR` empty afterwards). Before line 122 the store gets no case folder; at and after line 122 it holds the complete, redacted folder with a non-zero exit. From outside, during the session: `INT` or `TERM` to the runner, or to its process group, gives exit 130 or 143 and nothing in the store (N4 for the runner-only `TERM`). My first-review chain again (the runner with `probe.md` unreadable, then `score.mjs --store`, then `save-log.sh` to a local bare remote): runner exit 1 and no folder for the case; `score: refused, nothing stored: no review for rv-v1-s5-jwt-secret-fallback`; `save-log.sh`, run anyway, saved 63 files, 0 of them with a made-up value. What remains after a failure: nothing, except after `SIGKILL` (N1).
2. **N1 (`1304559`)**: the host is resolved at start with `getent ahosts`, and each IPv4 and IPv6 address is replaced (a stub `getent` giving `203.0.113.9` and `2001:db8::9`: `stderr.txt` reads `connect ECONNREFUSED <model endpoint>:8443, then [<model endpoint>]:8443`). The runner's output names no address in any run (0 lines), its refusal lines name only the variable (`… still holds the value of an address the host of ANTHROPIC_BASE_URL resolves to`), and the test's output holds none (0). An unresolvable host or a later address: N2.
3. **S2 (`50e4c5c`)**: on a ten-case store from stub sessions, each of these exits 1 with nothing stored: every `meta.json` with another skill; one with another runner; one probe; one `meta.json` missing; one malformed (`{"case": `); `"probe": "false"` as a string; `case_files` removed; `case_files` with an extra file; the `meta.json` of another case; a `meta.json` that is an array; `--model claude-sonnet-5-6`; `--prompt` naming a case's `prompt.txt`. The intact store exits 0, `stored`. A store of ten flat hand-written reviews still stores, with no provenance check, as PR 3 designed.
4. **S3 and S4**: M15 and M25 are now killed (table above).
5. **N8 (`673a339`)**: my `save-log.sh` table again, `main` against the head. "A folder to `evals/review/trend.md`" exits 2 in both columns, new and with a page there (`save-log: evals/review/trend.md is one file; a folder is never saved there`). Every other row matches the first review: the page new, existing without replace, and replaced give 2/0, 2/1 and 2/0. Every other path, `..` form, trailing newline and two-path `QA_LOGS_REPLACE` gives 2 in both columns. The controls (`qa-log.md`, a folder to `qa-log.md`, a run folder) give 0 in both.
6. **N5 (`ff3393f`)**: a flat `rv-scope-main-ts.md` beside its folder, with or without `review.md`, gives `two reviews for rv-scope-main-ts`, nothing stored. One flat case beside nine folders gives `case folders beside flat reviews`. The README says so (`evals/review/README.md:41`).
7. **N3 (`cdaa6fc`)**: each `case.json` changes only `extras` (the diff is the `extras` array alone). For the scorer and the wording, see S1.
8. **N4 (`a6e2400`)**: true. At `f7c209d` the tree holds `docs/quality/v1-defects.md`, whose S3 and S5 rows link the planted cases, and both `evals/planted/cases/v1-s3-simulate-anyones-order/` and `…/v1-s5-jwt-secret-fallback/`. The sentence at `evals/review/README.md:132-135` says a searching session can find them and that the `rv-v1-*` recall is an upper bound; it promises no count of reads.
9. **The `.gitleaksignore` entry (`c227eb1`)**: I reproduced the finding with `main`'s `.gitleaks.toml` and `main`'s `.gitleaksignore` in the scanned tree. `gitleaks git . --log-opts=origin/main..HEAD` exits 1 with one finding: rule `generic-api-key`, `evals/review/score.test.mjs:438`, commit `cdaa6fc`. The "secret" it read is the case id `rv-v1-s3-simulate-anyones-order`, which follows the other v1 case id (the one holding the word `secret`) on that line. With the head's file it exits 0. The entry (`.gitleaksignore:12`) is `commit:file:rule:line`, so it ignores that one finding only. A key added later, in that file or at that line, comes in another commit with another fingerprint and is reported. No rule, pattern, path or config changed (`.gitleaks.toml`, `scripts/qa/gitleaks-logs.toml`, `pr-guards.yml`: 0 lines). A smaller way existed only before the push: run `main`'s gitleaks and write the two ids apart. Once pushed, the only other way is a force-push, which agents never do. **The exemption should stay.**
10. **`evals/review/run-case.test.mjs`**: `qa.test.sh` runs it (`scripts/qa/qa.test.sh:706`), in job `qa-scripts`, which runs on every pull request with no path filter. The job's log on `c227eb1` shows `ok run-case.sh tests with a stub session (run-case: 5/5 passed)`.
11. **Nothing else moved**: `59c1301...c227eb1` is the ten commits, 12 files, each commit touching only its finding's files. The body has 39 lines plus a final blank, and its figures match: 16 files, 1,431 changed lines, 788 of them tests and 154 Markdown. The only comment added is the three-line reason in `.gitleaksignore`, that file's own form for a justified suppression. The address-like strings in the diff are the made-up `made-up-endpoint.invalid:8443` and documentation-range addresses. No path, address or port of this machine appears.

## Not verified

- The new `qa-log` step in Actions: it first runs on the merge.
- A real `claude -p` session (no model call allowed).
- How a real network error formats the address. The stub uses Node's `connect ECONNREFUSED <ip>:<port>` form.
- CodeRabbit on this head: it skipped the review.

```json
{
  "verdict": "pass with conditions",
  "commit": "c227eb1f86e6e58ea531b9d67536c480dc0eda70",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the N3 extra's words miss main's skill's own phrasings of the fix-route rule, so a correct Blocker worded that way still counts as false in both fix(api) cases",
      "evidence": [
        {
          "file": "evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json",
          "line": 37
        },
        {
          "file": "evals/review/cases/rv-v1-s3-simulate-anyones-order/case.json",
          "line": 49
        },
        {
          "file": ".claude/skills/review-pr/SKILL.md",
          "line": 59
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/92ad736f908b45bac856ef1a52f2d9cf16ea1808/pr/81/c227eb1/review-20261223T051708Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "a SIGKILL leaves the run and stage folders in TMPDIR unredacted; the store gets nothing unredacted",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 20
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "an address resolved only later, or a host that does not resolve at start, passes the redaction; the README's limits sentence names neither",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 18
        },
        {
          "file": "evals/review/README.md",
          "line": 103
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "secret-scan honours the head's own .gitleaksignore; this entry is exact and should stay",
      "evidence": [
        {
          "file": ".github/workflows/pr-guards.yml",
          "line": 118
        },
        {
          "file": ".gitleaksignore",
          "line": 12
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "a TERM to the runner alone waits for the session to end before exiting; a process-group signal stops it at once",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 21
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "harness only; the round's ten commits touch only their findings' files, and the new paths (run-case.test.mjs, .gitleaksignore, two case.json) are explained under Scope; plan-scope exit 0, Route: none needed"
    },
    "tests_added": {
      "result": "pass",
      "reason": "run-case.test.mjs (5), score.test.mjs S2, N3 and N5 tests, eval-trend.test.mjs S3 test, qa.test.sh S4 and N8 lines"
    },
    "failing_first": {
      "result": "pass",
      "reason": "each new test is red on the code before its fix here: M15 14/15, M25 360/361, runner of 59c1301 1/5, runner of e1a222d 3/5, scorer of 1304559 67/70, old N5 rule 69/70, old cases 69/70"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added comment is the three-line reason of the .gitleaksignore entry, that file's form for a justified suppression"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD exit 0 (one reviewed false positive ignored by fingerprint); the diff holds only made-up .invalid and documentation-range values; 0 model values, endpoint host or addresses in the saved logs (counted)"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "stub sessions stand in, no model: 48 injected faults plus signals, full disk, unreadable files, the end-to-end chain to a local bare remote"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request"
    }
  }
}
```

Verdict: pass with conditions

