# Review 6212216440 on #49

- Reviewed commit: `d22471c7594284c4ced60174d0bb6168f6541db1`
- Submitted: 2026-12-06T17:57:14Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6212216440

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d22471c7594284c4ced60174d0bb6168f6541db1, run in a scratch clone on codebox. The run began on `8dc55ec`; the head then moved to `d22471c`, GitHub's merge of `main` `4df0126` (#47). `git diff 8dc55ec d22471c` on the ten paths of #49 is empty, and every check below was repeated on `d22471c`.

**Verdict: fail.** The validator, its tests and CI are green, and the record format is sound: I wrote valid records for two real reviews. But the workflow has a second way to succeed without judging anything. A run started by an owner review that is not a QA review exits 0 with "nothing is judged". That includes a review that opens `Independent QA re-review`, the form of the newest QA reviews on #45, #47 and #48. So the gate the docs give the coordinator ("`review-verdict` succeeded on that head, for the review whose verdict it reads") goes green for a record that was never checked (B1). The brief allows exactly one such path: a base with no validator.

Logs (every command, its output, the mutants, the probe scripts): https://github.com/KaneNguyen03/poke-life/tree/475d1acb5edd3c81274763c02f7de4671fad8162/pr/49/d22471c/review-20261206T174425Z

## What I ran

Everything ran in `scripts/qa/scratch.sh new d22471c…` (head merged with `origin/main`; the merge-tree equals the tested tree, `c497cb2`). The load stayed below 4.

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `node scripts/qa/review-verdict.test.mjs`; `node scripts/qa/qa-log.test.mjs` | exit 0: 40/40 and 8/8 |
| QA self-test, 3 times on `d22471c` (and 3 on `8dc55ec`) | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` | 6/6 exit 0, 192/192, 140–176 s |
| Prettier | `npx --yes prettier@3.10.1 --check` on the 3 new files, `review-verdict.yml`, `test-logs.yml` | exit 0 |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs --list` | exit 0: 15/15; 69 links ok |
| Scope | `node scripts/guards/plan-scope.mjs --pr 49`; `git diff --stat origin/main...HEAD` | exit 0; the ten paths only |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"` (4 commits), plus a `grep` of each commit's added lines for addresses, ports, hosts and tokens | no leaks, no match |
| Comments | `git diff origin/main...HEAD`, every added line with `//`, `/*` or `#` | none is a comment (`#` inside strings only) |
| CI on `d22471c` | `gh pr checks 49`; the `qa-scripts` and `plan-scope` logs | all pass on attempt 1. The `review-verdict` steps in the log: 6 `ok` |
| CI on `8dc55ec` | `qa-scripts` attempt 1 | `FAIL Allure guard and video self-test`, 191/192; green on attempt 2 (N7) |

**Mutants of `review-verdict.mjs`** (each alone, against the unit tests; `mutants.log`). Killed: M1 `pass` with a checklist `fail` · M2 `pass with conditions` without a should-fix · M3 the first `json` block taken · M4 prose between record and verdict line · M7 `no_secrets: n/a` · M8 unknown checklist key refused · M9 unknown key printed without `code()` · M10 oldest QA review taken · M11 a missing `submitted_at` counts as newest · M12 `pass with conditions` with a blocker · M13 `fail` without a blocker · M14 extra keys in a checklist item · M16 another account's QA review counts · M17 duplicate ids · M18 empty reason · M19 head with no QA review exits 0 · M20 a verdict-looking line taken as last. **Survived:** M5 and M6, `commit` compared by its first 7 characters (against the first line, and against `commit_id`). M15, a `--review` not on the PR exits 0. See S2.

**Mutants of the workflow and `test-logs.yml`** (each alone, against `qa.test.sh`; `wf-mutants.log`). Killed: WM1, the owner-only `if` removed (191/192). WM3, the base cut-off removed (190/192). **Survived, 192/192:**
- WM2: judging with the PR's own `scripts/qa`, not the base's.
- TL1: `review-verdict` removed from the `workflows:` list.
- WM4: permissions widened to `pull-requests: write` and `statuses: write`.
- WM5: `--review` dropped.
- WM6: the trigger changed to `pull_request_target`.

See S2 and N5.

**The workflow's own `run:` block** (extracted as `qa.test.sh` does). It ran against a stub `gh` in a scratch repository. The base commit holds the validator; the checked-out tree holds an always-`ok` copy. Results (`probe-workflow.log`):

| Case | Exit | Printed |
| --- | --- | --- |
| a valid QA review on the head | 0 | `review 1: ok` (the base copy judged; the PR's always-ok copy did not run) |
| a QA review on an older commit only | 1 | `no QA review on head` |
| two QA reviews on the head, older valid, newer bad, started by either | 1 | `review 2: no verdict record` |
| the record's `commit` is the first line's but not the `commit_id` | 1 | `…is not …, the commit the review was posted on` |
| a dismissed QA review newer than a bad one | 0 | judged as any other (state is not read). Comment reviews cannot be dismissed, so no impact |
| **a bad QA review on the head, the run started by the owner's empty thread reply** | **0** | **`review 2 is not a QA review, so nothing is judged`** |
| **a valid-looking review opening `Independent QA re-review`** | **0** | **`review 1 is not a QA review, so nothing is judged`** |
| base without the validator | 0 | `the base commit … has no validator` |
| base commit not in the clone at all | 0 | the same line (N1) |
| `--review` not on the PR | 2 | `review 77 is not on #9` |
| body with backticks, `$(…)`, `::set-output`, `::error::` in a key, ANSI escapes | 1 | no command ran (marker file absent); no output line starts with `::`; newlines collapsed; ESC bytes pass through (N2) |
| 1 MB body; a 1 MB line of backticks | 0 / 1 | 0.11 s each |

**Real reviews** (GET only; `real-reviews-validator.txt`). There are 8 owner reviews opening with `Independent QA` on #45, #47 and #48. Each fails only with `no verdict record`; the 5 that open with `re-review` also get `the first line does not open with "Independent QA review"`. I wrote records from the Markdown of #47's 6192778225 (`pass with conditions`, S1, S2, N1–N13, `tests_added: fail`) and 6202323218 (`pass`, three notes). Both exit 0, and `verdictOf` still reads `pass with conditions` and `pass`. An honest reviewer can always write a valid record (`honest-cases.txt`). Accepted:
- a `pass` with a should-fix kept for a later PR;
- a `{link}` to `qa-logs`;
- `live_scenario`, `tests_added` and `failing_first` set to `n/a`;
- a "merge main first" `fail` with a `{command, output}`.

The costs are small (N6): a whole-file finding needs `{command, output}`, since `{file}` without a line is refused.

**Contract, derived from the brief before reading the code** (`head-8dc55ec/contract-derived.md`). Each rule of the brief is enforced: keys, enums, full SHA, closed top level and finding, ignored checklist extras, `n/a` limits, last `json` block with only blank lines before the verdict line, first-line and `commit_id` SHA, verdict against the last line and the findings, evidence for blockers and should-fixes, prefix by severity, `code()` on printed text, exit codes. One rule is extra (distinct ids), and it is documented. The schema and the code split the contract: N4.

**Departures.**
1. *Refusing a first line the QA log would not count.* True and safe in file mode. But in CI, the same review is "not a QA review", and the run passes: B1.
2. *The `workflows:` reader across lines.* True: the one-line list is 112 characters, and Prettier wraps it. The new reader returns all 8 names; the old one returns none. Safe. But N10 matches only `pull_request:` and `schedule:` triggers, so it never checks `review-verdict` (TL1, S2).
3. *`--review` naming a non-QA review exits 0.* The reason is true: the owner's account posts empty thread replies (11 on #47), and run 47500235746 was one of them. It is not safe: B1. "A `--review` not on the PR exits 2" is true but unpinned (M15).
4. *`--pr` drops reviews with no `submitted_at` and takes the latest by `submitted_at`.* True and safe; pinned (M10, M11 killed). No cost for PR 3 or PR 4.
5. *44 lines against 40.* The author's text is 30 lines (`pr-body.md` on `qa-logs`); CodeRabbit appended the other 14. Fine.

**The skill (steps 2, 5, 6).** The order is right: write the record, run `node scripts/qa/review-verdict.mjs <scratch>/review.md`, post only on one `ok` line. Every path it names exists in this tree. There is no `$0`–`$9` or `$ARGUMENTS`. The headings stay `Blockers`, `Should fix`, `Notes`. A review written to it keeps its first line and its last line, so `qa-log.mjs` and `archive-pr.sh` read it as before (shown above on two real reviews). The re-review sentence (step 6.1) is right. What the skill tells the reviewer about the CI run ("If it fails, post a corrected review") is incomplete while B1 stands: a mis-worded review does not fail.

**After merge.** On the first QA review after the merge, the coordinator should check four things:
1. The `review-verdict` run started by that review prints `review-verdict: review <that id>: ok, …`. A green conclusion alone is not enough, and neither is `has no validator` or `is not a QA review`. Use `gh run list --workflow review-verdict.yml --commit <head>`, then `gh run view <id> --log | grep 'review-verdict:'`.
2. The PR's `base.sha` holds `scripts/qa/review-verdict.mjs`.
3. The PR does not change `.github/workflows/review-verdict.yml` (S1).
4. `node scripts/qa/review-verdict.mjs --pr <n> --head <sha>` from `main` exits 0 at gate time, because edits are not re-judged (N3).

I found no after-merge commands from the author: none in the PR body, in the two evidence folders, or in the PR's comments. So I could not judge them. This review will start a `review-verdict` run from this PR's own workflow file, since `main` has none. #49's `base.sha` is `4df0126`, which has no validator. So that run should print `review-verdict: the base commit 4df01263ce5840539ca1ee94543342b986495091 has no validator, so no review is judged` and succeed, as run 47500235746 did on `b45d24e`. It judges nothing.

## Blockers

**B1. A run started by an owner review that is not a QA review succeeds without judging anything, so a mis-worded QA review, or any reply after a bad one, leaves a green `review-verdict` run.**
- Where: `scripts/qa/review-verdict.mjs:313` (exit 0 when `--review` is not a QA review); described at `docs/quality/README.md:205`.
- Shown:
  - With the run block, the stub `gh` and a base holding the validator, a review opening `Independent QA re-review` gives exit 0 and `review 1 is not a QA review, so nothing is judged`.
  - With a QA review with no record on the head and the run started by the owner's empty reply, the output is exit 0 and `review 2 is not a QA review, so nothing is judged`. The run of the QA review itself gives exit 1.
  - The newest QA reviews of #45, #47 and #48 all opened `Independent QA re-review` (6193649557, 6201013239, 6200939625), and #47 has 11 empty owner replies.
- Why it blocks: the brief allows one pass without judging, a base with no validator. Under the docs' gate ("succeeded on that head, for the review whose verdict it reads"), a re-review is green with its record unchecked. After a reply, the newest run on the head is green while the newest QA review is invalid.
- Fix:
  - When the review that started the run is not a QA review, still judge the newest QA review on the head, and exit 0 only when the head has none.
  - Fail an owner review whose first line opens with `Independent QA` but not with the QA line, as file mode already does.
  - Add a unit test for each, and have the docs tell the coordinator to require the `review <id>: ok` line.

## Should fix

**S1. The docs say a pull request "cannot change the check of its own review", but the workflow file itself comes from the pull request.**
- Where: `docs/quality/README.md:202`.
- Shown: `pull_request_review` runs the workflow at the PR's merge ref. `main` has no `review-verdict.yml`, yet runs 47500235746 (owner, `b45d24e`) and 47504076321 (CodeRabbit, `8dc55ec`) ran this PR's copy. A later PR that edits `review-verdict.yml` (for example, to `exit 0`) judges its own review with that edit. Only `scripts/qa/` comes from the base.
- Fix: correct the sentence. Add to the coordinator's line that a PR changing `.github/workflows/review-verdict.yml` is checked by hand with `main`'s validator.

**S2. Four rules the brief names are pinned by no test.**
- The base copy: WM2 passes 192/192. In `scripts/qa/qa.test.sh:319`, the scratch repository's checkout and its base hold the same validator, so either copy gives the same answer. Fix: commit a different validator on top of the base (always `ok`, or broken), and expect the base's result.
- `review-verdict` in `test-logs.yml`: TL1 passes 192/192. `scripts/qa/qa.test.sh:305` matches only `pull_request:` and `schedule:`, not `pull_request_review:`. Fix: add `pull_request_review` to that pattern.
- The full SHA: M5 and M6 pass 40/40 (`scripts/qa/review-verdict.mjs:246`, `:250`). Every test uses SHAs that already differ in their first 7 characters. Fix: one case with the same 7-character prefix.
- `--review` not on the PR exits 2: M15 passes 40/40 (`scripts/qa/review-verdict.mjs:312`). Fix: one `ghRun` case.

## Notes

**N1. A base commit missing from the clone is reported as "has no validator" and passes.** `.github/workflows/review-verdict.yml:32` treats any `git cat-file` failure as "no validator" (probe: a made-up SHA gives exit 0 with that line). `fetch-depth: 0` makes it unlikely on `main`. A check of `"$BASE_SHA^{commit}"` first would fail closed.

**N2. ANSI escapes reach the job log.** `code()` (`scripts/qa/qa-log.mjs:25`) collapses newlines and backticks, but it keeps ESC bytes. The hostile probe printed 4 lines with raw `ESC[8m` (conceal) and `ESC[31m`. No line can start a workflow command, and the exit code is unchanged. Separately, `scripts/qa/review-verdict.mjs:195` prints `f.severity` raw, and `PREFIX_OF_SEVERITY` is read through the prototype: severity `constructor` prints `its id starts with function Object() { [native code] }` (`severity-prototype.txt`). The schema already refuses that severity.

**N3. An edited review is not re-judged** (`.github/workflows/review-verdict.yml:5`, `types: [submitted]`). This is disclosed in the body. The coordinator should re-run the validator at gate time (After merge, item 4).

**N4. The schema and the code each hold part of the contract.** `scripts/qa/review-verdict.schema.json:12` says only `"checklist": { "type": "object" }`. The six keys and their results live in `CHECKLIST` (`scripts/qa/review-verdict.mjs:14`). The severities, the prefixes and which severities need evidence are hard-coded at `:23`–`:24`. Today they agree. A severity added to the schema's enum would pass with no prefix or evidence rule. PR 4 must edit `CHECKLIST` and the docs, not the schema. JSON Schema can state the six checklist keys while keeping extra keys allowed, if one source is wanted.

**N5. Only the `if` line of the workflow is pinned.** WM4 (wider permissions), WM5 (`--review` dropped) and WM6 (`pull_request_target`) pass `qa.test.sh`. Also, `qa.test.sh` runs the block with `-eo pipefail`, but Actions' default `run` shell is `bash -e`. I ran the probes with `bash -e`, and they fail closed either way.

**N6. Evidence shapes.** `{file}` with no line, `line: null`, a path with a space and an `http:` link are refused (`scripts/qa/review-verdict.schema.json:30`). A whole-file finding needs `{command, output}`. Worth one line in step 6 for PR 3's golden cases.

**N7. The `Allure guard and video self-test` flake** (`scripts/qa/qa.test.sh:456`, a #45 file) failed attempt 1 of `qa-scripts` on `8dc55ec`. It did not recur in CI on `d22471c` or in 6 local runs.

## Checklist

- **scope: pass.** The ten paths only. The skill changed in steps 2, 5 and 6; `test-logs.yml` only in its `workflows:` list; `qa.test.sh` at the reader (`:302`) and beside the `qa-log.test.mjs` line (`:312`–`:331`); `qa-log.test.mjs` by one case. `docs/quality/README.md` changed at the `pr/<n>/<sha7>/review-<UTC>/` row and in a new section between `## Scored eval results` and `## The QA log`; `docs/README.md` in the skill's row only. `plan-scope` exit 0.
- **tests_added: fail.** 40 unit cases, 6 `qa.test.sh` cases and 1 `qa-log` case were added, but four rules have no test (S2).
- **failing_first: pass.** The author's logs show red runs: proof 6 at 32/36, proof 14, proof 15 at 191/192, `red-on-b45d24e.txt` for the `--review` case, and 36/38 for the CodeRabbit cases. I made 17 unit mutants and WM1, WM3 fail.
- **no_comments: pass.** No added comment, `#` in YAML and shell included.
- **no_secrets: pass.** gitleaks found no leaks in the 4 commits, and the per-commit `grep` found no private address, port, host or token.
- **live_scenario: n/a.** A real review judged by a base that holds the validator exists only after the merge. Standing in: the workflow's own `run:` block against a stub `gh` (16 cases above), and the real runs 47500235746 (owner, `has no validator`, success) and 47504076321 (CodeRabbit, `skipped`).

## Not verified

- A real `review-verdict` run with a base that holds the validator (after merge only).
- How GitHub updates `pull_request.base.sha` for a PR whose base moved without a push. A stale base before #49's merge would print `has no validator` (After merge, item 2).
- The GitHub log viewer's rendering of the ESC bytes (N2).
- The author's after-merge commands, which I did not find.
- I started no agents. The machine has two shared cores, and the dispatch asked for no helpers.

```json
{
  "verdict": "fail",
  "commit": "d22471c7594284c4ced60174d0bb6168f6541db1",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "A run started by an owner review that is not a QA review succeeds without judging anything",
      "evidence": [
        { "file": "scripts/qa/review-verdict.mjs", "line": 313 },
        { "file": "docs/quality/README.md", "line": 205 },
        {
          "command": "bash probe-scripts/rvrun.sh rereview_words <base> 1 <prhead>; bash probe-scripts/rvrun.sh nonqa_started_bad_on_head <base> 2 <prhead>",
          "output": "exit 0: review 1 is not a QA review, so nothing is judged; exit 0: review 2 is not a QA review, so nothing is judged"
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The docs say a PR cannot change the check of its own review, but the workflow file comes from the PR",
      "evidence": [
        { "file": "docs/quality/README.md", "line": 202 },
        { "link": "https://github.com/KaneNguyen03/poke-life/actions/runs/47500235746" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Base copy, test-logs entry, full-SHA compare and --review exit 2 are pinned by no test",
      "evidence": [
        { "file": "scripts/qa/qa.test.sh", "line": 319 },
        { "file": "scripts/qa/qa.test.sh", "line": 305 },
        { "file": "scripts/qa/review-verdict.mjs", "line": 246 },
        { "file": "scripts/qa/review-verdict.mjs", "line": 312 },
        {
          "command": "bash probe-scripts/wf-mutants.sh 2; node probe-scripts/mutants.mjs",
          "output": "SURVIVED WM2 192/192; SURVIVED TL1 192/192; SURVIVED M5, M6, M15 40/40"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A base commit missing from the clone is reported as having no validator and passes",
      "evidence": [{ "file": ".github/workflows/review-verdict.yml", "line": 32 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "ANSI escapes reach the job log through code(); severity printed raw via a prototype lookup",
      "evidence": [
        { "file": "scripts/qa/qa-log.mjs", "line": 25 },
        { "file": "scripts/qa/review-verdict.mjs", "line": 195 }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "An edited review is not re-judged",
      "evidence": [{ "file": ".github/workflows/review-verdict.yml", "line": 5 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The schema and the code each hold part of the contract",
      "evidence": [
        { "file": "scripts/qa/review-verdict.schema.json", "line": 12 },
        { "file": "scripts/qa/review-verdict.mjs", "line": 14 }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Only the if line of the workflow is pinned",
      "evidence": [{ "file": ".github/workflows/review-verdict.yml", "line": 7 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "A whole-file finding needs command and output evidence",
      "evidence": [{ "file": "scripts/qa/review-verdict.schema.json", "line": 30 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The Allure guard self-test flaked once on 8dc55ec",
      "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 456 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "the ten paths only, each at the allowed places; plan-scope exit 0" },
    "tests_added": { "result": "fail", "reason": "four rules the brief names have no test (S2)" },
    "failing_first": { "result": "pass", "reason": "the author's red runs for each proof; 17 unit mutants and WM1, WM3 killed by me" },
    "no_comments": { "result": "pass", "reason": "no added comment, # in YAML and shell included" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on 4 commits and a per-commit grep: nothing" },
    "live_scenario": { "result": "n/a", "reason": "exists only after merge; the run block against a stub gh and runs 47500235746, 47504076321 stand in" }
  }
}
```

Verdict: fail

