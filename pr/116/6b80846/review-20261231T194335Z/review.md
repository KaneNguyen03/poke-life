# Review 6578118339 on #116

- Reviewed commit: `6b80846e4b1bdaf23557248f36440927408f30b2`
- Submitted: 2026-12-31T19:43:35Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/116#pullrequestreview-6578118339

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 6b80846e4b1bdaf23557248f36440927408f30b2, run in a scratch clone on codebox.

**Pass.** The six checks bite, each pinned save has one possible outcome whatever the clock's start or the load, the five scripts are `main`'s, and nothing of the old 451 checks is lost. Five Notes; none asks for a change here.

Logs: [`pr/116/6b80846/review-20261231T194133Z`](https://github.com/KaneNguyen03/poke-life/tree/b69e3447708d512579beb6698af0e07ae30ed9d1/pr/116/6b80846/review-20261231T194133Z). The head equals its merge with `main` `1c722d81` (tree `2ddbfd57`). Every save under test went to a scratch bare repository with a stub `gh`.

### What I ran

| Check | How | Result |
| --- | --- | --- |
| Scope | `git diff 1c722d81...6b80846e` | `scripts/qa/qa.test.sh` (+19 −4) and `evals/planted/README.md` (+2 −2) only |
| The five scripts | blob hashes at `main` and head | equal, all five |
| Older checks | the `ok` lines of `qa-scripts` on `main` ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/52989212633), `451/451 passed`) and the head ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/53002265937), `457/457 passed`) | all 451 present word for word; the only difference is six added lines, the six checks |
| `racing`'s new argument | `:215`, `${2:-4000 100 400}` | `racing 1`, `2` and `3` pass one argument, so they run as before |
| Guards | `plan-scope --pr 116`, `pr-title`, `harness-change`, `guards.test.mjs`, `doc-links` | exit 0 each; `Route: none needed`; self-test 132/132 |
| Steady | the changed and new checks alone (whole line ranges cut out of the file, 21 checks) | **30 of 30**, loads 3.0 to 7.9, 24 to 119 s. One more run at a load of 30: 21 of 21 |
| Whole file, twice | `qa.test.sh` at the head | **457/457** in 600 s (load 4.9 at the start) and 1,662 s (2.4 at the start, 18.2 at the end) |
| CI on the head | `gh pr checks 116` | 25 jobs pass, `publish` skipped as on every pull request |

No run failed on the correct scripts, and none was repeated.

### Where the rules stood on `main`

The reviews' own wrong changes, under `main`'s checks of the block:

| Change | Result on `main` |
| --- | --- |
| X1, X4, m13, m16, m17 | all green (12/12, 23/23, 43/43, 43/43, 43/43): open |
| Range (twice the window) | red this time, by the sample check; it passes 1 time in 61.8: open to chance |
| X2 | closed, 4 red: the saves that lose a race to the same bytes, to part of a folder, to a replaced page, and the fill. Each needs the save to retry after a refusal git prints as `(non-fast-forward)`, so they test the rule |
| m09 | closed, 1 red: "a fill that loses a race to a save in the same folder still fills its empty run log…". It tests that a fill's retry keeps the folder |

The author is right on all eight.

### The checks bite

"range", "cap", "410", "m13", "m16" and "m17" are the new checks. Every change was made in a copy of the scripts.

| Wrong change | Whose | Red |
| --- | --- | --- |
| Twice the window | review | range, cap, the older sample |
| One millisecond wider; the top included (`window + 1`); the window before | mine | range, cap |
| The next window; twice the window once it is at its largest | mine | range, cap, the older sample (by chance) |
| The whole window, undrawn, once it is at its largest | mine | range, cap |
| Always the first window | mine | range, cap, and two of `main`'s |
| X1, no cap | review | cap |
| Cut to 1 ms too much; to 1 ms too little; first wait only; cut in the sleep but not in the print | mine | cap |
| Slept 1 ms longer than printed; slept twice | mine | cap; range and cap (both green on `main`) |
| Cut only while the window is at its largest | mine | **none** (N2) |
| X4 | review | 410 |
| Only the end left open; only the start left open; any line that ends `(HTTP 410)`; the last line ends so; the lines joined into one | mine | 410 |
| m13 | review | m13 |
| Compared without the last newline; refused when it ends in a newline; "nothing changed" ends with exit 1 | mine | m13 |
| Same size is enough; same first line is enough | mine | **none** (N2) |
| m16 | review | m16 |
| A list lowers the count by one; counts as a failure; resets only from three | mine | m16 |
| A list resets only when it has runs; a failed list resets too | mine | **none** (N2) |
| m17 | review | m17 |
| Rules counted, not files; the record not counted; half is enough | mine | m17 |
| A second save when only the record is flagged; m17 with the "saving again" line dropped | mine | **none** (N2) |

The author's three that still pass are as harmless as it says. A least wait of 10 ms stays inside every window. A fill that loses a race and does not reset has committed its files, so the next `checkout -B` removes them (24/24). m14 needs a `review.md` with two commits (46/46).

### No chance: the two pinned saves

- **Who reads `RANDOM`.** One place, `save-log.sh:257`. Two bashes source the `BASH_ENV` file in each save: `save-log.sh` and `is-text.sh`, which does not read it. The stand-in `date` and `sleep` and the hook are `sh` scripts, and git runs under `env -i`. The bash manual: "If RANDOM is unset, it loses its special properties, even if it is subsequently reset." So the draw is a plain constant.
- **Clock readings.** One for the deadline, then one before and one after each wait: 9 for the save at 32767, 15 at 16384.
- **The start does not matter.** I wrote each outcome down from the formula first, then ran starts ending in 000, 500, 999 and 700, one that gains a digit inside the save, 1 and 0. All 14 saves gave `0.099 0.199 0.399 0.296` or `0.050 0.100 0.200 0.200 0.200 0.200 0.037`, last reading +1001. The script only subtracts readings, and only those two commands move the clock, so load cannot enter.
- **Other draws**, also as predicted: 16383 gives `0.049 0.099 0.199` four times, then `0.043`; 32766 the same as 32767; 0 and 1 give 50 waits of `0.000`, then the stand-in `date` stops at its 100 readings. The checks use neither.
- **Left behind.** No later line reads `racing.tries`, `racing.out32767`, `racing.out16384`, their clock logs or `draw`. The one later user of the clock (`raced`, `:773`) sets it again. The hook's limit of 300 tries is out of reach: the stand-in's 100 readings bound the two older full saves at 50 tries each, and the new ones add 4 and 7.

### No chance: the other four

- **410** rests on its own two lines and on run 305's list and stub from the check above. Left behind: that fixture, which nothing reads later.
- **m13** rests on the 32 bytes the rebuild filled into `run-11.log`, which an older check compares literally. If the fill ever pushed, the later fill checks that compare `$tip` would turn red with it; on a correct script it cannot.
- **m16 and m17** rest on the order of folders and runs: `sort -u`, then `git ls-tree`, which lists by name. Neither comes from the file system. Their pauses go to a stand-in `sleep`.
- The one real clock near any of the six is `save-log.sh`'s 120 s limit on gitleaks, as in every other save of the file. The body's "no result of the other four rests on a clock" is true apart from that.
- A red run prints exit codes, counts, waits, commit hashes or a fixture's own words. m17's made-up token cannot reach the log: the check prints two `grep -c` counts, not the output.

### Figures

- 1 in 61.8, not 64: the sample refuses only a wait *above* its window, so of 200, 400 and 800 equal steps 101, 201 and 401 pass, a little over half. (0.505 × 0.5025 × 0.50125)² is 1 in 61.8.
- 1 in 7,999,856 for the older sample check: right.
- Added time: 3.5 s in CI by the log's own timestamps (the body says about 4). The job took 6 min 4 s on `main` and 4 min 50 s on the head, so the runner's own spread is far larger. Here one timed run at a load of 30 gave 107 s, against the author's 21 s at 8.5.
- Refusals: the rebuild of 29 December holds 6 `push rejected` lines, all `(fetch first)`, none `non-fast-forward`. Git prints `(non-fast-forward)` when the pushing repository knows the other commit, as the stand-in racer's does, and `(fetch first)` when it does not. I reproduced both.

### Documents, comment, hygiene

- The README sentence is true: `ops.test.ts:271` is `}, 10_000);` and `:91` is `until(check, ms = 3_000)`.
- The body has 40 lines and the six headings in order; the title's six is right. I found no untrue sentence in the body or the comment. The author's departures weaken no figure: I ran the survivors on whole blocks, and no overlapped run is counted.
- The stub's comment fits none of the exceptions in `AGENTS.md`, so taking it out was right. No comment is added.
- `gitleaks git` over the two commits: no leaks. The author's saved logs: no address, home or temporary path, token or host name.
- CodeRabbit reviewed this head: "No actionable comments", merge risk minimal. Nothing to class.

### Blockers

None.

### Should fix

None.

### Notes

- **N1. The cap check also pins how often the save reads the clock** (`scripts/qa/qa.test.sh:228`). One more reading before each wait, in a script that is still correct, turns it red: `got 0.292 0.030 1001 1001, want 0.296 0.037 1001 1001`. The range check stays green. The body names only the pinned formula. True words, if the body is edited: "The cap check also pins the number of clock readings before a wait: one more turns it red."
- **N2. Limits: seven wrong changes near the six rules pass.** None is the rule undone as its review undid it: each is a narrower change, and every one of those the reviews and the author made is red.
  - *A run log of the same size, or with the same first line, taken as the same bytes* (`save-log.sh:281`). This one matters most: a held log is then replaced by other bytes. The older check `:935` misses it, since its other bytes differ in both. Tried: a second fill of `==> 0_job.txt <==\nlog of run 12\n` that must give `1 $tip`. Red under both changes, green on the script.
  - *The cap applied only at the largest window* (`save-log.sh:258`). With 2 s doubling to 8 s and a deadline of 240 s, the last wait is at the largest window unless tries are very slow. Tried: `1000 100 1600` in `drawing`, expecting `0.050 0.100 0.200 0.400`, then `0.296 0.241`. Red under it and under X1, green on the script.
  - *A list resets the count only when it has runs, or also when it fails* (`rebuild-run-logs.sh:181`, `:176`). The first stops a rebuild sooner; the second lets it ask on after three failed lists.
  - *A second save when only the record is flagged, or one made without its line* (`rebuild-run-logs.sh:229`). The scan refuses that save too, so nothing flagged is kept.
- **N3. Limit: `run-log.sh:10` says gh's *last* line, the code (`:35`) takes *any* whole line.** Reading only the last line passes all 24 checks. It was so before this pull request, and gh prints one such line.
- **N4. `docs/quality/README.md:151` can now be misread.** It says real time spent outside the stand-in `date` and `sleep` is seen by no check, "(… or a wait longer than the one it prints)". That holds for a wait made some other way (my `/bin/sleep 0.2` passes). A longer wait made through `sleep` passed on `main` and is now red. So the author's sentence, that no line there says one of these rules is not held, stands. Clearer: "or a longer wait than it prints, made without `sleep`".
- **N5. Other comments of `qa.test.sh` fit no exception of `AGENTS.md` either**, all older: `:2-6`, `:105`, `:108`, `:111`, `:116`, `:121`, `:132-133`, `:152`, `:231`, `:240`, `:243`, `:255`, `:257`, `:531`, `:547`, `:553`, `:608`, `:665-667`, `:1017`, `:1028`, `:1037`. For a pull request of their own.

### Not verified

- The checks under a bash other than 5.2.21, or a `/bin/sh` other than dash.
- A disk that is nearly full, and gitleaks slower than 120 s: reasoned from the scripts, not run.
- That no `gh` prints a line like the two `(HTTP 410)` fixtures: I did not read gh's source again.

```json
{
  "verdict": "pass",
  "commit": "6b80846e4b1bdaf23557248f36440927408f30b2",
  "findings": [
    { "id": "N1", "severity": "note", "title": "The cap check also pins how often the save reads the clock; the body does not name it", "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 228 }] },
    { "id": "N2", "severity": "note", "title": "Limits: seven wrong changes near the six rules leave every check green", "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 935 }] },
    { "id": "N3", "severity": "note", "title": "Limit: run-log.sh's header says gh's last line, the code takes any whole line, and no check tells them apart", "evidence": [{ "file": "scripts/qa/run-log.sh", "line": 10 }] },
    { "id": "N4", "severity": "note", "title": "The README's words on a wait longer than the one it prints can now be misread", "evidence": [{ "file": "docs/quality/README.md", "line": 151 }] },
    { "id": "N5", "severity": "note", "title": "Older comments of qa.test.sh fit no exception of AGENTS.md either", "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 105 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "two files, both named in Scope; plan-scope exit 0, no route needed; the five scripts are main's byte for byte" },
    "tests_added": { "result": "pass", "reason": "the change is six checks; each turns red with its rule undone, by the review's wrong change and at least three of mine" },
    "failing_first": { "result": "pass", "reason": "X1, X4, m13, m16 and m17 are all green under main's checks and red at the head; twice the window passes main 1 time in 61.8 and is always red at the head" },
    "no_comments": { "result": "pass", "reason": "no comment added; one that fits no exception removed" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD: no leaks found; nothing internal in the added lines, the body, the comment or the author's logs" },
    "live_scenario": { "result": "pass", "reason": "on scratch remotes: 14 pinned saves from seven clock starts as predicted, 30 of 30 runs of the changed and new checks, two whole runs at 457/457" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: none needed" }
  }
}
```

Verdict: pass

