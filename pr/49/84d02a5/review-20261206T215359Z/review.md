# Review 6213442605 on #49

- Reviewed commit: `84d02a53c299910496dca618abd422b7fed95d97`
- Submitted: 2026-12-06T21:53:59Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/49#pullrequestreview-6213442605

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 84d02a53c299910496dca618abd422b7fed95d97, run in a scratch clone on codebox.

**Verdict: pass with conditions.** Every finding of my first review (6212216440) is closed at this head:
- B1, S1 and S2;
- N1, N2, N5 and N6.

The two new rules behave as the coordinator decided. In 30 runs of the workflow's own `run:` block (6 starting reviews × 5 head states), each result matched the table I wrote before reading the code. No case gave a green run that judged nothing or the wrong review. The one condition is in the docs: the file-mode fallback that `84d02a5` keeps can still clear a review whose record names another commit (S1). That is the case `84d02a5` set out to close.

Logs (every command, its output, the probes, the mutants, the scripts): https://github.com/KaneNguyen03/poke-life/tree/7eb33f7deae67a43be528ff98b204bad2b6fb542/pr/49/84d02a5/review-20261206T213526Z

## What I ran

All in `scripts/qa/scratch.sh new 84d02a5…`, merged with `main` `4df0126`; the merge tree equals the head's tree (`40ddbbe`). The load was under 4 for each heavy step.

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `node scripts/qa/review-verdict.test.mjs`; `node scripts/qa/qa-log.test.mjs` | exit 0: 51/51 and 8/8 |
| QA self-test, twice | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` | exit 0 twice: 210/210 (142 s, 151 s) |
| Prettier | `npx --yes prettier@3.10.1 --check` on the 3 new files, both workflows, `qa-log.test.mjs` | exit 0 |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `--list` | exit 0: 15/15; 69 links |
| Scope | `node scripts/guards/plan-scope.mjs --pr 49`; `git diff --name-only origin/main...HEAD` | exit 0; the ten paths |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"` (7 commits); a `grep` of each of the 4 new commits for addresses, ports, hosts, paths and tokens | no leaks; no match except the `no_secrets` key |
| Comments | every added line with `//`, `/*` or `#` since `d22471c` | none is a comment |
| CI | `gh pr checks 49`; the `qa-scripts` log | all pass on attempt 1, `e2e` included; 210/210 in CI |
| Round-1 records | `node scripts/qa/review-verdict.mjs` on my records for #47's 6192778225 and 6202323218 | both exit 0, as before |

## The earlier findings

| Finding | Shown now |
| --- | --- |
| **B1** | Run block, stub `gh`, base with the validator, checkout with an always-ok copy. A review opening `Independent QA re-review`: **exit 1**, `review 50: the first line does not open with "Independent QA review"…`. A QA review with no record, then an owner's empty reply: **exit 1**, `review 10: no verdict record…`. The same with a valid QA review: **exit 0**, ``review 10: ok, `pass` at `2fa81ea` with 0 findings``. A reply on a head with no QA review: **exit 0**, `review 50 is not a QA review, and head 2fa81ea of #9 has no QA review, so there is nothing to judge`. **Closed** |
| **S1** | `docs/quality/README.md:208`–`212` now says the workflow file is the PR's (the merge ref's) and only `scripts/qa/` is the base's. That is how `pull_request_review` picks the file, as runs 47500235746 and 47504076321 showed in round 1. The PR body's Tradeoffs say the same. **Closed** |
| **S2** | Each mutant now fails a test. WM2: `qa.test.sh` 198/210 (`judges with the base commit's validator, not the head's`). TL1: 209/210 (`N10…`). M5 and M6: unit 50/51 (`the full commit is compared…`). M15: 50/51 (`--review naming a review that is not on the pull request exits 2`). **Closed** |
| **N1** | A base commit missing from the clone: exit 1, `the base commit 0123… is not in this clone, so no review can be judged`. An empty `BASE_SHA`: exit 1, the same line. **Closed** |
| **N2** | Hostile body: 0 ESC bytes, 0 C1 bytes and 0 lines starting with `::` in the output; no command ran. Severity `constructor` prints only ``findings[0].severity is `"constructor"`, not one of blocker, should-fix, note``. **Closed**; one format character remains (N5) |
| **N5** | Each pin in `qa.test.sh:314`–`316` catches its mutant on a copy of the workflow: permissions widened (pin red), `pull_request_target` (pin red), `--review` dropped (pin red). The block runs with `bash -e` (`:346`). **Closed** |
| **N6** | `.claude/skills/review-pr/SKILL.md:148`–`149`: a `file` has no space and a `line` ≥ 1; a whole-file finding takes `{command, output}`. **Closed** |

## The new rules

I wrote the expected result of every pair before reading `ad1ed8d` (`expected-before-reading.md`). All 30 runs match (`probe-matrix.log`):
- **A QA review starts the run.** It is judged itself, whatever the head holds.
  - A valid one on the head: exit 0, `review 50: ok`. An invalid one: exit 1.
  - A valid one on an older commit: exit 0, ``review 50, on affdb60, not head 2fa81ea: ok, `pass` at `affdb60` ``. An invalid one: exit 1, with the same prefix.
  - A claimed review whose first line is wrong: exit 1.
- **A non-QA review starts the run.**
  - Head with no QA review, or only QA reviews on older commits: exit 0, `nothing to judge`.
  - Head with a valid QA review: exit 0, `review 10: ok`.
  - Head with an invalid one, or a valid one and then a newer invalid one: exit 1, judging the newest.

So a green run that judged nothing says so in its line, and a green run for a stale review names both commits. The coordinator's rule (`docs/quality/README.md:222`) needs the exact `review <id>: ok`, which neither line contains. Reading only the conclusion would be the mistake, and the docs say not to.

**Shadowing** (`probe-edges.log`):
- A newer pending review (no `submitted_at`) is ignored, which is right.
- A lower id submitted later wins over a higher id submitted earlier, which is right. No test pins this (N4).
- A stranger's newer "QA review" is ignored.
- A dismissed review is judged like any other. Comment reviews cannot be dismissed, so this has no effect.

**Claimed reviews.** An owner comment that mentions or quotes the words mid-text, or opens with a quotation mark, is not claimed. Two edges, both in the safe direction (N3):
- An owner reply that *opens* with `Independent QA review S1: fixed…` is claimed and fails the run (a false red).
- A review opening with a blank line, a BOM, a space or lower case is not claimed. Its own run says `nothing to judge`, or judges the newest QA review on the head. The coordinator's rule never clears it, the QA log does not count it, and step 6's local check refuses it.

**`commit_id` not 40 hex** (7 characters, or `null`): exit 2, `review 50 has no commit_id of 40 hex characters`. Exit 2 is the last command of the block under `bash -e`, so the step is red. GitHub sets a review's `commit_id` to a full SHA. I found no way a posted review reaches this, except a review whose commit GitHub no longer has.

## The departure in `84d02a5`

The `--pr <n> --head <sha>` path is right (`probe-byhand.log`, run with this PR's copy, which `main` will hold):

| Fixture | Result |
| --- | --- |
| record and first line name another commit, posted on the head | exit 1, `the record's commit … is not …, the commit the review was posted on` |
| valid review on an older commit, `--head` the PR's head | exit 1, `no QA review on head` |
| an owner reply only | exit 1 |
| valid, then a newer invalid one | exit 1, judging the newer one |
| valid review on the head | exit 0, `review 50: ok` |

It cannot say `ok` for a record that names another commit, or for a head the review did not see, provided `--head` is the head the coordinator sets `qa-review` on (N2).

**The file-mode sentence that remains is not safe as worded** (S1).

## After merge

The author's commands (comment 7463060329) are right in substance, with two flaws (N6):
- The reviews query has no `--paginate`, so a PR with more than 30 reviews prints an older one. #47 already has 23.
- `grep -E 'review-verdict:'` also matches the echoed source lines of the `run:` block.

In the first run judged by a base that holds the validator, the coordinator must see all of these:
- event `pull_request_review`, actor `KaneNguyen03`, conclusion `success`, and `head_sha` equal to the PR head;
- one output line `review-verdict: review <id>: ok, …`, not an `echo` line;
- `<id>` equal to the id of the newest owner review opening `Independent QA`, from a paginated query;
- no `, on …, not head …` in that line, and no `has no validator` or `nothing to judge` anywhere in the log.

This review starts a `review-verdict` run from this PR's own workflow file. The base, `4df0126`, is in the clone but has no validator, so the run should print `review-verdict: the base commit 4df01263ce5840539ca1ee94543342b986495091 has no validator, so no review is judged` and succeed. That is what run 47682224382 printed for my first review. I will report the actual line, and the by-hand `--pr 49 --head 84d02a5…` result, to the coordinator.

## Blockers

None.

## Should fix

**S1. The file-mode fallback still clears a review whose record names another commit.**
- Where: `docs/quality/README.md:231` says: after file mode, "the coordinator also compares the review's `commit_id` with the head".
- What is missing: file mode checks the record's `commit` against the first line only, and that check compares `commit_id` with the head only. Nothing compares the record's `commit` with `commit_id`.
- Shown (`probe-byhand.log`): a body whose first line and record name `affdb60`, posted on head `2fa81ea`. File mode gives exit 0 with ``ok, `pass` at `affdb60` ``, and `commit_id == head` holds, so both checks the docs name pass. The `--pr` path refuses the same review (exit 1).
- Why it matters: this is the case `84d02a5` set out to close, and it is common. A review finished on the commit named in its brief and posted after the head moved is exactly this; it happened on this PR in round 1.
- Fix: one sentence. Either drop the file-mode alternative (the `--pr` path is the full check), or require the commit in the `ok` line, the review's `commit_id` and the head to be the same SHA.

## Notes

**N1. One paragraph contradicts the rule.** `docs/quality/README.md:202`–`204` says the run "judges the newest review on the head … whatever review started the run". Since `ad1ed8d`, a QA review that starts a run is judged itself, even on an older commit, as `:216`–`:218` and the code (`scripts/qa/review-verdict.mjs:317`) say. The fix is to word `:202` as "a run started by any other review".

**N2. The coordinator paragraph leaves two choices open.**
- `--head <sha>` (`docs/quality/README.md:225`, `:228`) should say it is the head `qa-review` is set on. With the reviewed commit instead, a review on an older commit prints ``review 50: ok, `pass` at `affdb60` `` (`probe-byhand.log`).
- "the newest `review-verdict` run on that head succeeded" (`:222`) fails safe but noisily. A later review by another account, such as CodeRabbit's reply, makes the newest run `skipped` (as 47504076321 was), so "the newest run whose job ran" is meant.

**N3. Claimed-review edges** (`scripts/qa/review-verdict.mjs:296`).
- An owner reply that opens with `Independent QA` fails its run.
- A body that opens with whitespace, a BOM or lower case is not claimed (R7 survives).
- Both fail safe under the coordinator's rule. Worth one line in the docs.

**N4. Two rules no test pins.**
- R5: choosing the newest QA review by id instead of `submitted_at` passes 51/51. The test at `scripts/qa/review-verdict.test.mjs:588` uses ids in the same order as their times, so CodeRabbit's case (a lower id submitted later) is not covered.
- R4: accepting a `commit_id` that is not 40 hex passes 51/51 (`scripts/qa/review-verdict.mjs:319`). Such a review still fails, with exit 1 instead of 2.

**N5. A bidi override still reaches the log.** `CONTROL` (`scripts/qa/review-verdict.mjs:12`) strips C0 and C1 but not format characters. U+202E in a last line was printed (`probe-edges.log`). It cannot start a workflow command; it can only reorder how the line looks in the viewer.

**N6. The author's after-merge commands**, as above. Add `--paginate "…/reviews?per_page=100"` to the reviews query, and `grep -v echo` (or match the timestamped output) on the run log.

**N7. The PR body's test count is stale.** It says `review-verdict.test.mjs (49 cases)`; there are 51 (`rv-unit.log`). The body is 32 lines, and its other sentences about the workflow match the code.

**My mutants on the lines changed since `d22471c`** (`mutants-unit.log`, `mutants-qa.log`):
- Killed:
  - R1 the C1 range not stripped: `N2: control characters from the review are not printed`.
  - R2 a stale review judged against the head: the stale-review case.
  - R3 the stale line without the head: both stale cases.
  - R6 claims by the exact QA line: two `B1` cases.
  - R8 a reply on a head with no QA review exits 1: two `B1` cases.
  - R9 the starting QA review not judged itself: both stale cases.
  - R10 the base-commit check exits 0: `qa.test.sh` `N1…`.
  - R11 claims from any account: two cases.
- Survived: R4, R5 (N4), and R7 (N3).

## Checklist

- **scope: pass.** The ten paths only. Since `d22471c`:
  - the skill changed in step 6 only (`:148`);
  - the workflow in its `run:` block;
  - `docs/quality/README.md` inside "The verdict record";
  - `qa.test.sh` beside the `review-verdict` lines (`:314`–`:375`) and at the N10 pattern (`:305`), which the body's Scope explains.

  `plan-scope` exit 0.
- **tests_added: pass.** Unit cases went from 40 to 51 and `qa.test.sh` checks from 192 to 210. Every round-1 survivor is now killed. R4 and R5 are Notes.
- **failing_first: pass.** The author's tables show the new cases red on the old heads: 38/49 at `d22471c`, 49/51 and 206/210 at `a0693a8`. I made 8 new mutants and S2's five fail.
- **no_comments: pass.** No added comment in the four new commits, `#` in YAML and shell included.
- **no_secrets: pass.** gitleaks found no leaks in 7 commits, and the per-commit `grep` of the four new commits found nothing.
- **live_scenario: n/a.** A run judged by a base that holds the validator exists only after the merge. Standing in: the run block against the stub `gh` (30 matrix runs, 25 edge runs, 7 by-hand fixtures) and round 1's real runs 47500235746, 47504076321 and 47682224382.

## What I had to guess from the skill (first review with a record)

- **Which findings go in a re-review's record.** I took "one finding per numbered finding" to mean this round's open findings only. Closed round-1 findings are in the table above, not in the record.
- **Ids.** I numbered afresh (S1, N1…), not continuing from round 1. PR 3 may want a rule.
- **The first line of a re-review.** "A re-review opens with the same words" fits `Independent QA review (re-review) by …`.
- **Sections the skill does not name.** A `## Checklist` section and this one are not in the step-6 list; I put them before `Not verified`, so the record stays just above the last line.
- **Evidence.** For a docs sentence I gave `{file, line}` of its first line. For the logs I gave the `qa-logs` tree link.

## Not verified

- A real `review-verdict` run judged by a base that holds the validator (after the merge only).
- Whether GitHub keeps a leading blank line or BOM in a posted review body (N3); I did not post one.
- How GitHub updates `pull_request.base.sha` for a PR whose base moved without a push.
- I started no agents: two shared cores, and the dispatch asked for none.

```json
{
  "verdict": "pass with conditions",
  "commit": "84d02a53c299910496dca618abd422b7fed95d97",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The file-mode fallback still clears a review whose record names another commit",
      "evidence": [
        { "file": "docs/quality/README.md", "line": 231 },
        {
          "command": "bash probe-scripts/byhand.sh (file mode on a body naming affdb60, posted on 2fa81ea)",
          "output": "ok, `pass` at `affdb60` with 0 findings; file mode exit 0; commit_id == head: yes"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A docs paragraph says every run judges the newest review on the head",
      "evidence": [{ "file": "docs/quality/README.md", "line": 202 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The coordinator paragraph leaves --head and the newest run open",
      "evidence": [
        { "file": "docs/quality/README.md", "line": 222 },
        { "file": "docs/quality/README.md", "line": 225 }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Claimed-review edges: a reply opening with the words fails; a BOM or blank first line is not claimed",
      "evidence": [{ "file": "scripts/qa/review-verdict.mjs", "line": 296 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Newest by submitted_at rather than id, and exit 2 on a bad commit_id, are pinned by no test",
      "evidence": [
        { "file": "scripts/qa/review-verdict.test.mjs", "line": 588 },
        { "file": "scripts/qa/review-verdict.mjs", "line": 319 }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "A bidi override character still reaches the log",
      "evidence": [{ "file": "scripts/qa/review-verdict.mjs", "line": 12 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "The after-merge reviews query is not paginated and the log grep matches echoed source",
      "evidence": [{ "link": "https://github.com/KaneNguyen03/poke-life/pull/49#issuecomment-7463060329" }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "The PR body says 49 unit cases; there are 51",
      "evidence": [{ "command": "node scripts/qa/review-verdict.test.mjs | tail -1", "output": "review-verdict unit tests: 51/51 passed" }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "the ten paths; changes since d22471c at allowed places; plan-scope exit 0" },
    "tests_added": { "result": "pass", "reason": "unit 40 to 51, qa.test.sh 192 to 210; every round-1 survivor killed" },
    "failing_first": { "result": "pass", "reason": "author's red runs on d22471c and a0693a8; my 8 new mutants and S2's five killed" },
    "no_comments": { "result": "pass", "reason": "no added comment in the four new commits" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on 7 commits and a grep of the 4 new ones: nothing" },
    "live_scenario": { "result": "n/a", "reason": "exists only after merge; the run block against a stub gh and round-1 real runs stand in" }
  }
}
```

Verdict: pass with conditions

