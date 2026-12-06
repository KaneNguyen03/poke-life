# Review 6213775627 on #49

- Reviewed commit: `6e53c3c5fd17329296298704ccdb0169ad1ab695`
- Submitted: 2026-12-06T23:05:34Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6213775627

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 6e53c3c5fd17329296298704ccdb0169ad1ab695, run in a scratch clone on codebox.

**Verdict: pass.** `6e53c3c` closes S1 and N1–N7 of my review of `84d02a5` (6213442605), and nothing else moved. The coordinator's by-hand path is now `--pr <n> --head <sha>` only. Following it exactly, I could not get an `ok` for:
- a review whose record names another commit;
- a head the review did not see;
- a head with nothing judged.

All checks pass at this head, and CI is green on attempt 1, `e2e` included. What is left is three Notes, none of which a user or a later PR would hit.

Logs (every command and its output, the probes, the mutants, the scripts): https://github.com/KaneNguyen03/poke-life/tree/90a7999f813fd44a4f1f378e8df1a1e7e7a8fa65/pr/49/6e53c3c/review-20261206T225557Z

## What I ran

Clone: `scripts/qa/scratch.sh new 6e53c3c…`, merged with `main` `4df0126`; the merge tree equals the head's tree (`ae0d101`).

| Check | Command | Result |
| --- | --- | --- |
| Only the three files moved | `git diff 84d02a5 6e53c3c --stat` | `docs/quality/README.md`, `scripts/qa/review-verdict.mjs`, `scripts/qa/review-verdict.test.mjs` (+36 −14) |
| Unit tests | `node scripts/qa/review-verdict.test.mjs`; `node scripts/qa/qa-log.test.mjs` | exit 0: 54/54 and 8/8 |
| QA self-test | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` | exit 0, 210/210 (148 s, load 0.54 at start) |
| Prettier | `npx --yes prettier@3.10.1 --check` on the two changed `.mjs` files | exit 0 |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `--list` | exit 0: 15/15; 69 links |
| Scope | `node scripts/guards/plan-scope.mjs --pr 49`; `git diff --name-only origin/main...HEAD` | exit 0; the ten paths |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"`; a `grep` of `6e53c3c` for addresses, ports, hosts, paths and tokens | 8 commits, no leaks; no match |
| Comments | every added line of `6e53c3c` with `//`, `/*` or `#` | none |
| CI | `gh pr checks 49`; the `qa-scripts` log | all pass on attempt 1, `e2e` included; 54/54 and 210/210 in CI |
| Body | `gh api …/pulls/49 --jq .body` | 33 lines; says 54 cases, which is right |

## The earlier findings

| Finding | Shown at `6e53c3c` |
| --- | --- |
| **S1** file-mode fallback | `docs/quality/README.md:226`–`229`: the coordinator's check by hand is always `--pr <n> --head <sha>`, with `<sha>` the head it sets `qa-review` on; file mode is "never the coordinator's". My fixtures through that command (`probe-byhand.log`): a record naming another commit, posted on the head, **exit 1**. A review on an older commit only, **exit 1** `no QA review on head`. An owner reply only, **exit 1**. A valid review then a newer invalid one, **exit 1** on the newer one. A newer claimed re-review, **exit 1**. A BOM-prefixed review only, **exit 1**. A valid review on the head, **exit 0** `review 50: ok`. This mode has no "nothing to judge" path. **Closed** |
| **N1** | `:202`–`:204`: "A QA review that starts the run is judged itself; a run started by any other review … judges the newest claimed QA review on the head." This matches `:218`–`:221` and `scripts/qa/review-verdict.mjs:318`–`:334`. I found no contradiction left in the section. **Closed** |
| **N2** | `:224`–`:225` "the newest `review-verdict` run on that head whose job ran (… a skipped run, which does not count)"; `:227` `<sha>` is the head it sets `qa-review` on. **Closed** |
| **N3** | `:204`–`:206` define a claimed QA review, matching `review-verdict.mjs:297` (`startsWith('Independent QA')`, owner only), including the reply case and what does not count. **Closed** |
| **N4** | R4 (no hex check) is killed, unit 53/54, by `--review: a QA review whose commit_id is not 40 hex characters exits 2`. R5 (newest by id) is killed, 53/54, by `--pr: a lower review id submitted later is the newest`. **Closed** |
| **N5** | Through the workflow's `run:` block, a key and a last line full of U+202E, U+2066/7/9, U+200B/E/F, U+061C, U+FEFF and U+2060: **no bidi control reaches the output** (`probe-bidi.log`), and the hostile body leaves 0 ESC, 0 C1, 0 lines starting with `::` and 0 U+202E. **Closed**; see N2 below for the non-bidi rest |
| **N6** | I ran the author's commands from comment 7466104134 against #49 (`after-merge-commands.log`). `grep -E 'Z review-verdict: '` keeps the output line and drops the echoed source: 1 line instead of 3 on run 47706721356. The reviews query is paginated. Before the merge, the base check says the path is not in `4df0126`, and `qa-logs` holds no `review-verdict` archive, since `main`'s `test-logs.yml` does not list it yet. Both are as expected. **Closed** |
| **N7** | The body says 54 cases; there are 54. 33 lines. **Closed** |

**Mutants on the two changed lines** (the `CONTROL` regex, `scripts/qa/review-verdict.mjs:12`–`13`; `mutants-unit.log`):
- Killed by `N5: Unicode format characters from the review are not printed` (Q5 also by `N2: control characters…`):
  - Q3: the new ranges dropped;
  - Q4: `‪-‮` narrowed to `‪-‬`;
  - Q5: the `g` flag dropped.
- Survived (see N2):
  - Q1: `​-‏` narrowed to `‍-‏`;
  - Q2: `⁠-⁩` narrowed to `⁦-⁩`.

## After merge

The author's commands are right. On the first run judged by a base that holds the validator, the coordinator should see:
- event `pull_request_review`, conclusion `success`;
- one line `… Z review-verdict: review <id>: ok, …`, where `<id>` is the review it reads and the line has no `, on …, not head …`.

This review starts a run from this PR's workflow file while the base `4df0126` has no validator. It will print `the base commit 4df01263ce5840539ca1ee94543342b986495091 has no validator, so no review is judged`, as runs 47682224382 and 47706721356 did. The coordinator's by-hand check, `node scripts/qa/review-verdict.mjs --pr 49 --head 6e53c3c…`, is the one that judges this review; I report its line to the coordinator.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The by-hand sentence does not repeat the run rule about the id.**
- `docs/quality/README.md:226`–`229` gives the by-hand command but does not say its `ok` line must name the review whose verdict the coordinator reads, as `:226` says for a run.
- With two valid QA reviews on the head, it prints `review 51: ok`, the newer one (`probe-byhand.log`).
- It cannot clear an invalid review, so this is wording only.

**N2. Invisible format characters other than bidi controls are still printed.**
- U+00AD, U+180E, U+FFF9 and tag characters (U+E0041) reach the output (`probe-bidi.log`).
- Q1 and Q2 survive, because the test samples one character per range.
- None can reorder a line or start a workflow command. `/\p{Cf}/gu` would cover the whole class in one term.

**N3. The after-merge comment omits one caveat.** It lists `review <id>, on <sha7>, not head <sha7>: ok, …` among the expected lines without saying that this line does not clear `qa-review`. The docs (`:218`–`:220`, `:226`) are right; the comment is not in the repository.

## Checklist

- **scope: pass.** The ten paths. `6e53c3c` touches three of them: the docs inside "The verdict record", the `CONTROL` line, and three test cases. `plan-scope` exit 0.
- **tests_added: pass.** Three new cases (51 → 54), one per changed behaviour. Each kills its mutant: R4, R5, Q3–Q5.
- **failing_first: pass.** The author shows the N5 test red on `84d02a5` (53/54), and the R4 and R5 mutants passing the old tests (51/51) but failing the new ones (53/54). I made R4, R5, Q3, Q4 and Q5 fail.
- **no_comments: pass.** No comment added in `6e53c3c`.
- **no_secrets: pass.** gitleaks over 8 commits; `grep` of `6e53c3c`: nothing.
- **live_scenario: n/a.** A run judged by a base that holds the validator exists only after the merge. Standing in: the workflow's `run:` block against the stub `gh`, the by-hand fixtures, and the real runs 47682224382 and 47706721356 on this PR.

## Not verified

- A real `review-verdict` run judged by a base that holds the validator (after the merge only).
- The by-hand check on this review, which I run after posting and report to the coordinator.

```json
{
  "verdict": "pass",
  "commit": "6e53c3c5fd17329296298704ccdb0169ad1ab695",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The by-hand sentence does not say its ok line must name the review the coordinator reads",
      "evidence": [{ "file": "docs/quality/README.md", "line": 226 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Non-bidi invisible format characters are still printed; Q1 and Q2 survive",
      "evidence": [
        { "file": "scripts/qa/review-verdict.mjs", "line": 13 },
        {
          "command": "node probe-scripts/mutants.mjs Q1,Q2",
          "output": "SURVIVED Q1 54/54; SURVIVED Q2 54/54"
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The after-merge comment lists the stale ok line without saying it does not clear qa-review",
      "evidence": [{ "link": "https://github.com/KaneNguyen03/poke-life/pull/49#issuecomment-7466104134" }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "the ten paths; 6e53c3c touches three at allowed places; plan-scope exit 0" },
    "tests_added": { "result": "pass", "reason": "three new cases, 51 to 54, each killing its mutant" },
    "failing_first": { "result": "pass", "reason": "author's red runs on 84d02a5; R4, R5, Q3, Q4, Q5 killed by me" },
    "no_comments": { "result": "pass", "reason": "no comment added in 6e53c3c" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over 8 commits and a grep of 6e53c3c: nothing" },
    "live_scenario": { "result": "n/a", "reason": "exists only after merge; the run block against a stub gh and real runs 47682224382, 47706721356 stand in" }
  }
}
```

Verdict: pass

