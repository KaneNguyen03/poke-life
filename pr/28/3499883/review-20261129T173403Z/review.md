# Review 6103993172 on #28

- Reviewed commit: `3499883f282bf646a8ff622add92ad8531e66745`
- Submitted: 2026-11-29T17:34:03Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/28#pullrequestreview-6103993172

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit: `3499883f282bf646a8ff622add92ad8531e66745`, which contains `main` at `a9e920c`. The head did not move while I worked.

I tested the scripts in a fresh clone of the head, pushing only to a local bare repository (`QA_LOGS_REMOTE`). `qa-log.mjs` I ran read-only against this repository, and also from a script that hands it hostile data. Nothing was pushed here and no status was set.

## Summary

This head can merge. Three of my six Should-fix items from #18 are closed outright, and three are mostly closed:
- **SF2** (a flagged review stops `qa-log`): closed.
- **SF3** (GitHub text breaks or forges rows): closed.
- **SF6** (stale snapshot): closed.
- **SF4** (wrong verdict): closed, but it depends on a line that #22 does not yet contain.
- **SF1** (images and trace zips unscanned): my two cases are closed, but five other file shapes still carry a token onto the branch unscanned.
- **SF5** (untested code): 6 of my 11 fresh mutants are caught.

Nothing here breaks what works: the CI files are unchanged, all 4 runs on the head are green, and `qa-logs` scans clean. The conditions are the three Should-fix items below. None of them breaks a run, or leaks a secret through what CI uploads by accident.

## My Should-fix items from #18, re-run on `3499883`

| # | Status | Evidence |
| --- | --- | --- |
| SF1 images and trace zips unscanned | **My cases closed; new gaps (SF-A)** | Text named `shot.png` with a `ghp_` token: "shot.png is text/plain, not image/png; nothing was saved", exit 3. A `trace.zip` holding `network.har` with a token: gitleaks finds `github-pat` in `trace.zip!network.har`, exit 3. |
| SF2 one flagged review stops `qa-log` | **Closed** | The self-test stub run gives "1 saved, 1 kept already, 1 withheld, 1 skipped", exit 0 (`archive-pr.sh` reaches its summary line unless the list itself cannot be read). `withheld.txt` holds only `RuleID`, `File`, `Line` (a number), `Fingerprint` (path:rule:line) and the `save-log:` line. I searched it for 6-, 8-, 10- and 12-character pieces of the refused token: 0 hits each, and 0 in the whole history of the remote. It does not hold the line the token sat on: gitleaks' `Finding:` line is not copied. |
| SF3 GitHub text breaks or forges rows | **Closed** | I passed 7 hostile strings through `row()`/`render()` into every text field (title, state, run name, status state, description, creator, verdict line), then rendered them with GitHub's Markdown API. The strings held backticks single, double and triple, `\|`, a trailing `\`, `\r\n`, a fake `\| --- \|` row, `<img onerror>`, `<a href>`, `<script>`, `[l](…)`, `![i](…)`, `<https://…>` and a bare URL. Result: 7 rows for 7 inputs, 8 cells each, 0 `<a>` or `<img>` tags pointing outside `github.com/o/r`, and `onerror` only as escaped text. |
| SF4 wrong verdict | **Closed, but it depends on #22 (SF-B)** | The generator, run read-only on the real repository, gives #17 `pass (older form)`. The #11 to #19 rows match each review's own verdict heading. I checked #16 ×3, #19 ×2, #24, #11 and #15 by hand, and the generator read #12 to #14 and #17 as my own reviews said: #12 fail then pass with conditions, #13 pass with conditions then pass, #14 pass then pass, #17 fail, pass with conditions, pass. Every review before the exact-line form is labelled `(older form)`. No row shows a verdict nobody gave. |
| SF5 new code untested | **Mostly closed (SF-C)** | `qa.test.sh` passes 66/66 (`qa-scripts` 16 s on the head). It catches 6 of my 11 fresh mutants. |
| SF6 two copies of one table | **Closed** | `docs/quality/qa-log.md` is removed. The hub (`docs/README.md`) and `docs/quality/README.md` link `https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md`, which returns HTTP 200. |

## Should fix

**SF-A. Five ways still put a token on the append-only branch without a scan.** `save-log.sh` checks content types and runs `strings` only for `*.png`, `*.jpg`, `*.jpeg` and `*.zip`, matched case-sensitively. It opens zips 3 deep. Gitleaks' default config skips image paths case-insensitively (`bmp|gif|jpe?g|png|svg|tiff?`). Each case below held a full `ghp_` token, and each was saved with exit 0:

| Folder content | Result |
| --- | --- |
| plain text named `notes.gif` | `saved`, exit 0 |
| plain text named `diagram.svg` | `saved`, exit 0 |
| plain text named `shot.PNG` | `saved`, exit 0 |
| a valid PNG with a deflated zip appended, holding the token | `saved`, exit 0 (`file` says `image/png`, and `strings` cannot read deflated data) |
| a valid PNG with the token in a compressed `zTXt` chunk | `saved`, exit 0 |
| `trace.zip` with the token 5 zips deep | `saved`, exit 0 |
| (for contrast) plain text named `shot.webp` | refused, `github-pat`, exit 3 |

CI archives are only partly exposed: `keep-reports.sh` drops `.gif`, `.svg` and `.PNG`. But the valid PNG with a zip appended, the `zTXt` PNG and the deep zip pass `keep-reports.sh` too.

Fix:
- Match extensions case-insensitively.
- Give every file whose name gitleaks skips a strings copy, not only `png`/`jpg`; or drop gitleaks' default path allowlist for this scan.
- Decompress PNG text chunks.
- Refuse a zip nested deeper than the scan depth, instead of saving what it did not open.

Nothing was written outside the folder: a zip with `../../../../tmp/qa28/ESCAPED.txt` and `/tmp/qa28/ABS.txt` entries left no file there. A secret split across two zip entries also passes, but no scanner can catch that, so I note it only.

**SF-B. The exact-line rule never takes effect with #22 as it stands.** `formSince()` (`qa-log.mjs:125-142`) looks in `.claude/skills/review-pr/SKILL.md` for a first-parent commit that adds a line matching `^Verdict: pass with conditions$`. #22 at `90a86ee` has no such line: its verdict text is "**Verdict**: pass / pass with conditions / fail" (line 84). With #22 merged as it is, `formSince` stays `null`, every review keeps the lenient reading, and a review without the exact line is labelled "older form" forever. The run here already gives `formSince null`. #22 also still tells the reviewer to edit "the PR's row in `docs/quality/qa-log.md`" (line 108), which this PR deletes.

Fix:
- In #22: add `Verdict: pass with conditions` as a line of its own, starting at column 0, and drop the instruction to edit `docs/quality/qa-log.md`.
- Here: one `qa.test.sh` check that fails when `SKILL.md` exists without that line.

**SF-C. 5 of my 11 fresh mutants pass the self-test.** Each mutant ran in its own clone.

| # | Mutation | Result |
| --- | --- | --- |
| P1 | `strings -n 8` → `-n 80` | caught |
| P2 | `--max-archive-depth 3` → `1` | **missed** (the fixtures are 1 deep) |
| P3 | the `*.jpg \| *.jpeg` content check removed | **missed** |
| P4 | `--redact` removed from the gitleaks call | **missed**. The refused secret would then be printed in the public Actions log of `test-logs` and `qa-log`. |
| P5 | `code()` stops replacing backticks | caught (unit tests 6/7) |
| P6 | `code()` keeps newlines | caught |
| P7 | `!formSince \|\| …` → `formSince && …` | caught |
| P8 | `formSince` without `--first-parent` | caught |
| P9 | `withheld.txt` gets the whole log instead of the four fields | **missed**. The test only greps for `ghp_`, and the whole log adds gitleaks' `Finding:` line, the redacted line the secret sat on. |
| P10 | `code()` loses its 120-character cap | **missed** (cosmetic) |
| P11 | every failure of `archive-review.sh` recorded as withheld for good | caught (63/66) |

P4 and P9 matter. Assert that gitleaks output says `REDACTED` and holds no token, and that `withheld.txt` holds exactly the four field names. Add a 4-deep zip and a `.jpg` fixture.

**The equivalent mutant.** I agree with the author that N5b (`[ "$replace" != "$dest" ]` → `[ -z "$replace" ]`) is equivalent. The guard at `save-log.sh:32-36` exits 2 for any non-empty `QA_LOGS_REPLACE` unless both it and the destination are exactly `qa-log.md`. So at line 95 both forms are true when the variable is empty and false when it is `qa-log.md`.

## Notes

- **`QA_LOGS_REPLACE` holds.**
  - A destination other than `qa-log.md` exits 2: with `QA_LOGS_REPLACE` set to `qa-log.md`, to that folder's own path, `./qa-log.md`, `"qa-log.md "` or `*`.
  - An empty value refuses `qa-log.md` (exit 1).
  - Only `QA_LOGS_REPLACE=qa-log.md` with destination `qa-log.md` replaces it (v1 → v2), and the old folder is unchanged.
  - One edge: a directory as the source with destination `qa-log.md` prints "nothing changed" and exits 0 without saving. The `mkdir -p` failure sits inside an `&&` list, so `set -e` lets it pass.
- **Whose review counts.**
  - Ignored: a review by another account with the QA line, a review by the owner without it, and an owner's PR comment, since only `pulls/<n>/reviews` is read.
  - Counted:
    - An **edited** review counts with its new text but keeps its `submitted_at`, so an old review edited later is still read the lenient way.
    - Dismissed reviews count; `state` is not checked.
    - Every agent posts as `KaneNguyen03`, so an author agent can post a review that opens with the QA line on its own PR.

  The merge gate is unaffected, because `qa-review` is a status only the coordinator sets. `submitted_at` is GitHub's server time, so a new review cannot be placed on the lenient side of the cut-off.
- **Zip bombs.** A 2 MB `trace.zip` that expands to 2 GB is scanned and saved in 2 min 28 s, with 72 MB peak memory. A 10 MB one, the cap, could exceed `test-logs`' `timeout-minutes: 10`, failing that run's archive (red, not silent).
- **CI archives have no withheld path.** If a CI run's files trip gitleaks (now also inside PNGs and traces), `archive-ci-run.sh` exits 3 and that run is not archived at all. Reviews get `withheld.txt`; runs do not.
- **A stale table is hard to spot.** If `qa-log` has failed since the last merge, a visitor sees the previous table, with only "Generated … on <time>" on line 3 to say so. The live table still shows #17 as "CI runs npm ci with install scripts enabled…", generated 16:13Z. The next merge's `qa-log` run fixes it, and its commit message names the `main` commit. Putting that commit in the header would make staleness visible.
- **What the fixes didn't break.**
  - `ci.yml`, `test-logs.yml`, `archive-ci-run.sh`, `archive-review.sh`, `junit-summary.mjs` and `gitleaks-logs.toml` are byte-identical to `main`.
  - On the head, `unit` (20 s), `qa-scripts` (16 s) and every other check are green, and the 4 runs (CI, docs, pr-guards, qa-scripts) succeeded.
  - `gitleaks git` over all 85 commits of `qa-logs` at `c6d9bf0`, with the logs config and `--max-archive-depth 3`, finds nothing.

## Is every test kept?

Unchanged from my second review of #18, with two changes:
- Reviews of PRs closed without merging are now archived, because `qa-log.yml` passes `--state all`.
- A refused review is kept as `withheld.txt` and no longer stops later archiving.

What is still not kept automatically is a builder's live scenario and fix or build evidence, until #22's skills land.

## What to watch on `main` after the merge

1. The `qa-log` run on the merge commit is green, its log ends with "archive-pr: N saved, M kept already, 0 withheld, 0 skipped", and `qa-logs:qa-log.md` gains a commit in which #17 reads `pass (older form)`.
2. The reviews of closed PRs, and the 3rd review of #16 and #17, appear under `pr/<n>/…`.
3. Any `::warning::archive-pr: … withheld` or `… skipped` annotation. Each names a review that is not fully kept.
4. After #22 merges: `formSince` is no longer `null`, so new reviews show no "(older form)" label. If they still do, SF-B is open.

## What I could not verify

- `qa-log.yml` running on GitHub with `fetch-depth: 0` and the owner's reviews.
- Whether GitHub renders `qa-log.md` from the `qa-logs` branch exactly as the Markdown API rendered my test table. Same renderer; I did not check that page.

Verdict: pass with conditions

