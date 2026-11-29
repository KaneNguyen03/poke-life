# Review 6103674627 on #18

- Reviewed commit: `67536c74d09cfe3b252cdd7ea4136d9a7736bb59`
- Submitted: 2026-11-29T16:07:44Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/18#pullrequestreview-6103674627

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit: `67536c74d09cfe3b252cdd7ea4136d9a7736bb59` (second pass, after my **fail** on `4d4e8a4`; the head did not move while I worked).

I tested the scripts in a fresh clone of the head, pushing to a local bare repository (`QA_LOGS_REMOTE`). `qa-log.mjs` I ran read-only against GitHub, and also against a stub `gh` that returns crafted data. Nothing was pushed to this repository and no status was set.

## Verdict: **pass with conditions**

The coordinator can merge `67536c7`.

- The Blocker is closed in the code.
- S1, S2, S3 and S7 are closed with evidence.
- S4 and S6 are closed, but the fixes bring new gaps, listed below.
- S5 is only half closed: the 25 checks guard the old mistakes, and nothing guards the new code.

None of the new findings loses a test result or leaks a secret today: `qa-logs` holds no `.png` or `.zip`, and `qa-log.yml` is not on `main` yet. So none of them holds the merge. The conditions:
- SF1 must be fixed before plan PR 11 uploads browser traces.
- SF2 to SF4 must be fixed before anyone treats the generated QA log as the record.
- SF5 and SF6 can follow.

## My first-round findings, re-run on `67536c7`

| # | Status | Evidence |
| --- | --- | --- |
| B1 pending archives cancelled | **Closed in code** | `test-logs.yml` has no `concurrency` (`qa.test.sh` checks this). 8 saves at once against the bare remote all exit 0 and all 8 folders land (rejections per save: 1, 0, 3, 1, 1, 1, 1, 2; at most 3 of the 5 allowed attempts). `qa-log.yml` keeps a group with the default `queue: single`. That is acceptable there: every run re-archives every merged PR and rebuilds the whole table, and the last pending run always runs. Only provable on GitHub, so see "What to watch". |
| S1 no gitleaks means no scan | **Closed** | With a PATH lacking gitleaks: "gitleaks is not installed … nothing was saved", exit 1. |
| S2 only `CI` archived | **Closed** | `workflows: [CI, docs, agent-guard, pr-guards, planted-defects, defect-register, qa-scripts]` matches every test workflow's `name:` on `main` and on #16, #20 and #21 (#22 to #24 add none). I archived the head's 4 runs: `ci-46279926288-1-67536c7` (5 JUnit reports, 236 tests, coverage summary, `dropped.txt`), and `docs-…`, `pr-guards-…`, `qa-scripts-…` (conclusions, `artifacts-none.txt`). `qa-logs` holds one backfilled run of each of the 6 existing workflows. |
| S3 re-run lost | **Closed** | The folder is `<workflow>-<run>-<attempt>-<sha7>`. Archiving attempt 1 again is refused; attempt 2 of that run gets a 404 from the API because it does not exist. No real re-run exists to archive. |
| S4 unbounded PR-controlled input | **Closed, with SF1** | 2 MB at exactly 2 097 152 bytes is kept; one byte more is dropped. A 10 MB trace exactly at its limit is kept; one byte more is dropped. A third 10 MB trace past the 25 MB total is dropped, and each drop is named in `dropped.txt`. A download error now exits 1 instead of recording "missing". |
| S5 nothing tests the scripts | **Half closed** | `qa.test.sh` passes 25/25 in 22 s. A control mutation (layout refusal disabled) turns it red. But it misses all 11 new mutations (SF5). |
| S6 QA log stale, reviews missing | **Closed by automation, with SF2 to SF4** | Every review on #11 to #15, #18 and #19 is on `qa-logs` (2/2, 2/2, 2/2, 2/2, 2/2, 1/1, 1/1). The 3rd reviews of #16 and #17 are not; `qa-log.yml` will add #17's on the first merge and #16's when #16 merges. |
| S7 `qa-logs` protection | **Closed** | `branches/qa-logs/protection`: force pushes off, deletions off, enforced for admins, no required PR and no required checks. `docs/quality/README.md` states it. |

The fixes broke nothing I checked:
- The `unit` command from `ci.yml` exits 1 on a planted failing test.
- It exits 1 on a coverage drop ("Coverage for lines (92.15%) does not meet global threshold (95%)").
- It exits 0 when clean, and its output is now `verbose` (my old N6 is fixed).
- `gitleaks git` over all 35 commits of `qa-logs` with the logs config finds no leaks, including with `--max-archive-depth 3`.
- The 7 test workflows on `main` and the open PRs keep `permissions: contents: read`. Only `test-logs` and `qa-log` get `contents: write`.

## Should fix

**SF1. Two file types the allowlist keeps are never scanned for secrets: `*.png`, and the inside of `trace*.zip`.** `keep-reports.sh:17-18` keeps them. Gitleaks' default config skips image paths, and it does not open archives unless `--max-archive-depth` is set; `save-log.sh:48` does not set it.
- A file `shot.png` whose content is `token ghp_…` (36 random characters) is kept by `keep-reports.sh`, and `save-log.sh` saves it: `saved: ci/2026-11-29/ci-999-1-abcdef0`, exit 0.
- A `trace.zip` holding `network.har` with the same token: `gitleaks dir` exits 0. With `--max-archive-depth 2` it finds `github-pat` in `trace.zip!network.har` and exits 1.

Playwright traces record request headers and bodies, and plan PR 11's traces are exactly what this branch will keep for good.

Fix: add `--max-archive-depth` to the scan in `save-log.sh`. For files kept as images, check the content type (`file --mime-type`) and drop any file whose content does not match its name. Then add a `qa.test.sh` check for each.

**SF2. One review or PR comment that gitleaks flags stops `qa-log` on every merge from then on.** `archive-pr.sh:17` exits 1 when a review cannot be saved. `qa-log.yml` runs it for every merged PR before `qa-log.mjs`, in one `bash -e` step, so `qa-log.md` is not regenerated. The review is never kept, so the next merge fails at the same review again.

With a stub `gh` serving one merged PR whose review quotes a `ghp_…`-shaped string: `save-log: gitleaks found a secret … nothing was saved` / `archive-pr: review 7 on #90 was not saved` / exit 1. On a public repository any GitHub account can post a review or a comment, and a reviewer quoting an example token does the same.

Fix:
- Record the refusal (for example a `review-…/withheld.txt` naming the gitleaks rule) and carry on.
- Or let `archive-pr.sh` skip that review and report it, and still regenerate the log.

**SF3. Text PR authors control can split cells, add links, and set a row's verdict.** Nothing reaches a shell: `qa-log.mjs` uses `execFileSync('gh', [...])` with no shell, `$(id)` in a title stays literal, the output path is fixed, and the archive paths come from numbers and SHAs. But with a stub `gh`, rendered by GitHub's own Markdown API (`gh api markdown -f mode=gfm`):
- **Table broken.** A workflow run named `evil | name ](https://evil.example)` adds a cell; `qa-log.mjs:100` does not escape `r.name`. The row has 9 cells for 8 headers, and GitHub drops the last one, so the Logs column disappears. A PR's own workflow file sets that name for its `pull_request` runs.
- **Links forged.** A review whose verdict line is `Verdict: ](https://evil.example/forged)` puts a working link to `evil.example` in the Reviews column (`qa-log.mjs:41-43` strips `` *#`| `` but not `[]()`). A title with `[link](https://evil.example)` renders a link too.
- **Verdict forged.** `qa-log.mjs:67-69` and `archive-pr.sh:12` count any review whose body contains "review", from any account. A stranger's review "drive-by review … **Verdict: pass.**" becomes the row's verdict and reviewed commit, and is archived as a QA review.

The merge gate is safe: `qa-review` is a status only someone with write access can set, and the row shows it separately. But the log is meant to be the record of who passed what.

Fix:
- Escape `|`, `[`, `]` and `\` in every interpolated field (title, run name, verdict text, status description), or emit code spans.
- Count a review only if it opens with "Independent QA review" and comes from the account the agents use.

**SF4. The verdict column is wrong for #17, and the snapshot on `main` will say so.** `verdictOf` (`qa-log.mjs:31-44`) takes the first line containing "verdict". #17's 3rd review (6103501509) has, at line 38, "…The route's "dependency update" verdict makes such a change look routine…", and its real verdict is at line 121: `## Verdict` / "**Pass.** Merge `459fa65` …". `docs/quality/qa-log.md` at this head shows #17 as "CI runs npm ci with install scripts enabled (ci.yml:26 and f", in both the Verdict and the Reviews columns.

Fix: prefer a `Verdict` heading or a bold `Verdict:` lead, and take the last one. Regenerate the snapshot.

The question of a head accepted as a clean merge of `main` is answered, and the answer is right: with a stub `gh`, a merged PR reviewed at `aaaaaaa` whose head is `ccccccc` shows `` `aaaaaaa` (head `ccccccc`) `` next to the `qa-review` status of the head. On real data, #18 shows `` `4d4e8a4` (head `67536c7`) `` with `pending: Re-review in progress at 67536c7`.

**SF5. No test covers the new code. 11 of 11 new mutations pass `qa.test.sh`.** A control mutation (layout refusal disabled) turns it red, so the harness itself works.

| # | Mutation | `qa.test.sh` |
| --- | --- | --- |
| N1 | `keep-reports.sh` total cap 25 MB → 2.5 GB | passes |
| N2 | trace cap 10 MB → 100 MB | passes |
| N3 | `trace*.zip` → `*.zip` (any zip kept) | passes |
| N4 | `save-log.sh` retries on every push error (the "not a race" exit removed) | passes |
| N5 | `QA_LOGS_REPLACE` overwrites any folder (`[ -z "$replace" ]`) | passes |
| N6 | `archive-ci-run.sh` records any download error as "no artifacts" | passes |
| N7 | `failed-jobs.log` 5 MB cap removed | passes |
| N8 | `qa-log.mjs` stops escaping `\|` in titles | passes |
| N9 | `archive-pr.sh` treats every review as "kept already" | passes |
| N10 | `docs` removed from `test-logs.yml`'s `workflows:` | passes |
| N11 | `archive-ci-run.sh` ignores the attempt argument (`attempt="1"`) | passes |

`archive-ci-run.sh`, `archive-pr.sh` and `qa-log.mjs` have no test at all. A stub `gh` on `PATH`, as I used here, is enough to test all three without the network.

Also worth a check: every workflow file with `pull_request:` or `schedule:` must be listed in `test-logs.yml`, so that a later test workflow cannot be left out without anything noticing.

**SF6. Two copies of one table, and the hub links the one that goes stale.** `docs/quality/README.md` ("The QA log") says the live copy is `qa-log.md` on `qa-logs`. The hub (`docs/README.md`, "QA log") and the README's own index link `docs/quality/qa-log.md`, the snapshot. The snapshot's header says "Generated … do not edit by hand", not "snapshot; the live copy is …". Nothing checks it: on the first merge after this one it is out of date, and it already disagrees with GitHub (SF4; #16's 3rd review and #17's state).

Fix: either link the live copy, `https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md`, from the hub and the snapshot header, or drop the snapshot.

## Notes

- **N-a.** `QA_LOGS_REPLACE` (`save-log.sh:28,73`) lifts "never overwritten" for whatever path it names, not only `qa-log.md`. `QA_LOGS_REPLACE=ci/…/ci-999-1-abcdef0` merged new files into an existing CI folder, exit 0. The old content stays in history, and only a caller can set it. Restrict it to `qa-log.md` in the script.
- **N-b.** The 25 MB cap is per attempt of each workflow, and a PR can upload that on every push. That growth is bounded per run, not overall. Acceptable at this scale; worth a line in the README.
- **N-c.** Reviews on a PR closed without merging are never archived: `qa-log.yml` passes only `--state merged` PRs to `archive-pr.sh`.
- **N-d.** Passing runs of `docs`, `pr-guards` and `qa-scripts` keep conclusions only. Their check output (for example `qa.test.sh`'s 25 lines) is gone after 90 days. That matches the spec ("logs of passing jobs: 90 days").
- **N-e.** The coverage HTML's `favicon.png` and `sort-arrow-sprite.png` are kept by the `*.png` rule (583 bytes per run).
- **N-f. `.gitleaksignore` is correct.**
  - It has one line, `59fe298…:scripts/qa/qa.test.sh:generic-api-key:41`, a full commit:file:rule:line fingerprint, not a path or rule allowlist.
  - Without the file, the PR's history (`origin/main..67536c7`) has exactly that one finding; with it, none.
  - The value is a 32-character alphanumeric string after `api_key = '`, with no provider prefix, so it matches no live credential format.
  - It appears only in `59fe298` and its removal in `347105f`.
- **N-g.** Push errors are now shown and end the save: a pre-receive hook refusal gives "not a race with another push; giving up", exit 1 after 4 s (it was 37 s of silent retries).

## Is every test kept now?

| Test run | Where it lands | Kept |
| --- | --- | --- |
| CI on a PR, CI on `main` | `ci/<date>/ci-<run>-<attempt>-<sha7>/`: JUnit, coverage summary, conclusions, failed-job logs | Forever (passing job logs 90 days, as specified) |
| `docs`, `pr-guards`, `qa-scripts`, `agent-guard`, `planted-defects` (incl. nightly), `defect-register` | `ci/<date>/<workflow>-…/` | Forever: conclusions, failed logs, any allowed reports |
| A re-run | its own `-<attempt>-` folder | Forever |
| A superseded (cancelled) run | skipped | Lost after 90 days; superseded by design |
| A reviewer's review | `pr/<n>/<sha7>/review-…/`, by `qa-log.yml` at merge | Forever once the PR merges. **Lost:** reviews of PRs closed without merging (N-c), and every later review once SF2 is triggered. The reviewer's own command logs are kept only if they save them. |
| A builder's live scenario, fix and build evidence | `save-log.sh` by hand; the skills come in #22 | Forever if saved; nothing makes it happen yet |
| Harness self-tests | the `qa-scripts`, `guards-selftest` and `docs-links` workflows, archived | Conclusions forever |
| Evaluations | `evals/…` by hand; `planted-defects` and `defect-register` archived | Forever |
| Browser tests (plan PR 11) | JUnit, `*.png` and `trace*.zip` within the caps, no special artifact name | Forever, but unscanned for secrets (SF1) |

## The required list

- **Make `qa-scripts` required.** It runs on every PR with no path filter, so it always reports and never leaves a PR waiting. It takes 19 s (run 46279926313).
  - On a PR that does not touch `scripts/qa`, it runs the same 25 checks against that PR's copy of the scripts and workflows, so it only goes red if the PR changes those files.
  - The one exception: the gitleaks download fails, the same exposure `secret-scan` already has.
  - Without it, a PR that breaks `save-log.sh`, drops a workflow from `test-logs.yml` or brings back a concurrency group merges with the job red. That is exactly the silent loss this PR exists to prevent.
- **Do not make `keep-test-logs` or `qa-log` required.** They run on `workflow_run` and on `push` to `main`, never on a pull request, so a required check would leave every PR waiting forever.

## What to watch in the first runs on `main`

1. **The merge of this PR.** It should start CI, `docs`, `pr-guards` and `qa-scripts` on `main`, and then one `test-logs` run per completed workflow. Check that:
   - none of the `test-logs` runs is cancelled, and all are green;
   - `qa-logs` gains one `ci/<date>/<workflow>-<run>-1-<sha7>` folder per workflow run;
   - the logs show no "attempt 5" and no "not a race".

   This also proves that the `GITHUB_TOKEN` push is accepted under the admin-enforced protection.
2. **The `qa-log` run on that merge.** It should be green, archive #17's 3rd review (`pr/17/459fa65/review-…`) and #18's own reviews, and write `qa-logs:qa-log.md`.
3. **The first time two PRs merge within a minute.** The `test-logs` runs of both merges should all land.
4. **The first re-run of a failed job.** It should produce a second folder with `-2-` in its name, and its reports should be the attempt-2 reports.

## What I could not verify

- `test-logs.yml` and `qa-log.yml` running on GitHub: `workflow_run` and `push` to `main` need the merge.
- A real re-run attempt: none exists. In particular, whether `gh run download` on a re-run returns only that attempt's artifacts.
- Whether a job that hits `timeout-minutes` is reported as `cancelled` and so skipped by `test-logs`.
- Fork-PR behaviour.

