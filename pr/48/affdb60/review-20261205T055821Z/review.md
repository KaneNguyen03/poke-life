# Review 6200939625 on #48

- Reviewed commit: `affdb6026b02ab3de3f5099d3f7960daacf983f3`
- Submitted: 2026-12-05T05:58:21Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200939625

Independent QA re-review by a Claude Opus 5.5 agent working for Kane, of commit affdb6026b02ab3de3f5099d3f7960daacf983f3, run in a fresh `scripts/qa/scratch.sh` clone on codebox (the head already contains `main` 3385500).

**Pass.** S1 is fixed, and so are the four N1 pins (M1, M2, M16, M17), the N2 paragraph and N4. I checked each one again at this head. The new key lists refuse nothing that a real run or a PR 5 server file carries. Over all 86 archived planted runs, the stored files are byte-identical to `2fa81ea`'s. Every gate still bites. What is left is Notes only.

Logs (redacted, with the replay scripts): https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/48/affdb60/review-20261205T054836Z

## Earlier findings, at `affdb60`

| Finding | Check | Result |
| --- | --- | --- |
| S1 keys outside the shapes | my `tools/shape-b.mjs` from the first review, unchanged | `REJECTED an unknown top-level key (model)`, `REJECTED an unknown top-level key holding a link (allure_url, an example link)`, `REJECTED allure_report misspelt as allureReport holding a link`, `REJECTED an unknown key in an outcome (trial: 1)` (`shape-b.txt`) |
| N1 M1 `manual` keeping `source` | the same mutant applied again | killed: `FAIL check rejects a file with event manual that has source` (64/65) |
| N1 M2 `metrics: null` | same | killed: `FAIL check rejects a metrics that is null` |
| N1 M16 `event` pattern | same | killed: `FAIL check rejects an event outside [a-z_]+` |
| N1 M17 shape A without `pull_requests` | same | killed: `FAIL check rejects an Actions-shape file with no pull_requests` (`mutants-n1.txt`) |
| N2 the writer's rules | read line by line against the code, below | true |
| N4 lone surrogate | my crafted case 27 again | `jq -c .outcomes` exits 0: `[{"id":"a","outcome":"passed","detail":"CAUGHT �x"}]`, and no `\ud800` is left in the file (`case27.txt`). The other 29 crafted cases end as before: 24 refused, 6 stored (`crafted-raw.txt`) |

## The new work

**The key lists refuse nothing a real run or a server file must carry.**

- **Real runs.** I ran the scorer at `affdb60` over every `ci/*/planted-defects-*` folder on `qa-logs` (at `32c57ff`): 86 runs, the 84 from the first review plus this PR's `dae300b` and `affdb60` runs. None was refused. `commit` equals `meta.json` `sha` in all 86, and the counts match the independent jq recount in all 86 (`real-input-affdb60.txt`).
- **Byte-identical to `2fa81ea`.** I ran the `2fa81ea` scorer over the same 86 runs (`real-input-2fa81ea.txt`). `diff -r` of the two outputs exits 0: all 206 stored files are byte-identical. The counts of the 84 earlier runs are the first review's, and the two new runs give 52/52, 18/18 and 21/21 (`real-input-compare.txt`).
- **PR 5 review file.** It is accepted with all of `metrics`, `subject` and `allure_report`, with none of them, empty (0, 0, 0), and with `{}` for both objects (`shape-b.txt`). An Actions file carrying all 17 top-level keys is accepted, and any key inside `metrics` or `subject` is accepted (`docs-rules.txt`).

**One place for the lists.** `FILE_KEYS` (`scripts/qa/eval-results.mjs:30-45`) spreads `ACTIONS_ONLY` (`:29`), which the shape-B rule also uses (`:136`), so the four Actions keys are named once. `OUTCOME_KEYS` is `:46`; both are used only at `:114` and `:125`. `scorePlanted` names the keys again when it builds a file, but the test `check accepts every file scored in these tests` ties the two together: a key `scorePlanted` wrote and the list lacked would fail it. Adding an optional field is one entry in `FILE_KEYS`, plus its own form check if it has one, plus the docs list. Files already kept stay valid. The docs do not say how to add one (N1).

**`toWellFormed()` changes no real detail.** All 6691 stored details of the 86 runs at `2fa81ea` are already well-formed, and the outputs are byte-identical. It exists on Node 20: both files run 65/65 on v20.20.2.

**The docs paragraph** (`docs/quality/README.md:138-148`), line by line:

| Docs line | Code | Check |
| --- | --- | --- |
| no key outside the 17 | `:114` | the docs list and `FILE_KEYS` hold the same 17 keys, compared by script (`docs-vs-code.txt`) |
| an outcome holds only `id`, `outcome`, `detail` | `:125` | same set |
| any key inside `metrics` and `subject` | `:132`, which reads only the type | accepted (`docs-rules.txt`) |
| `started` exact to the second, with `Z`: `new Date().toISOString().replace(/\.\d+Z$/, 'Z')` | `UTC_SECOND` `:25`, `:119` | on `new Date()`, `…00.000Z`, `…59.999Z` and `new Date(0)`, the raw `toISOString()` is REJECTED and the replaced value is accepted, all four. Cutting before the `.`, the advice CodeRabbit flagged, is REJECTED |
| `commit` 40 lower-case hex | `COMMIT` `:24` | true |
| outcome ids distinct | `:126` | true |
| `detail` a string | `:128` | true |

**My mutants on the new lines** (`mutants-new.txt`, each alone, restored after; the clone's `git diff` was empty):

| # | Mutant | Result |
| --- | --- | --- |
| K1 | `allure_report` dropped from `FILE_KEYS` | killed: `check accepts a server-shape literal with allure_report …` |
| K2 | `metrics` dropped | killed: `check accepts the server-shape literal` |
| K3 | `subject` dropped | killed: the same |
| K4 | `ref` dropped | killed: 8 tests |
| K5 | `...ACTIONS_ONLY` not spread | killed: 6 tests, the CLI included |
| K6 | `OUTCOME_KEYS` allows `link` | killed: `check rejects an unknown key in an outcome` |
| K7 | `OUTCOME_KEYS` allows `trial` | **survived** |
| K8 | `FILE_KEYS` allows `report_url` | **survived** |
| K9 | no key check on outcomes | killed: `check rejects an unknown key in an outcome` |
| K10 | no key check at the top level | killed: `check rejects an unknown top-level key`, `… a misspelt allure_report key` |
| K11 | `onlyKeys` with `some` | killed: 3 tests |
| K12 | `toWellFormed()` removed | killed: `a lone surrogate in evidence is stored as well-formed text` |
| K13 | `manual` checks only `run` and `source` | killed: `… manual that has attempt`, `… manual that has pull_requests` |
| K14 | shape A without `run` | killed: `check rejects an Actions-shape file with no run` |
| K15 | shape A without `attempt` | killed: `… with no attempt` |

13 killed, 2 survived (N2).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `node scripts/qa/eval-results.test.mjs`, Node 26 and Node 20.20.2 (npm `node-linux-arm64@20.20.2`, unpacked in a temp folder) | 65/65, exit 0, both (`unit-node26.txt`, `unit-node20.txt`) |
| Red first | the `affdb60` test file beside the `2fa81ea` module | 61/65, exit 1. The four new behaviour tests fail: lone surrogate, unknown top-level key, misspelt `allure_report`, unknown outcome key (`red-against-2fa81ea.txt`). The eight N1 pins fail on their mutants, above |
| QA self-test | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` (load 2.98) | `qa scripts self-test: 185/185 passed`, with `eval-results unit tests: 65/65` (`qa-test-head.txt`) |
| Gate G1 | the archive loop never saves | 182/185, exit 1: `FAIL eval evals/planted-pr/<stamp>/results.json is saved, its commit is meta.json's sha` |
| Gate G2 | the scorer's exit swallowed | 184/185, exit 1: `FAIL eval an id holding \| makes the archive exit 1 (got 0, want 1)` (`gate-breaks.txt`) |
| Prettier | `npx --yes prettier@3.10.1 --check` on both `.mjs` files and `docs/quality/README.md` | clean |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `--list` | 15/15; exit 0 |
| Plan scope | `node scripts/guards/plan-scope.mjs --pr 48` | `Route: none needed (no product path changed).` |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"`, and with `scripts/qa/gitleaks-logs.toml` | 3 commits, no leaks, both |
| Private data | the added lines and messages of `dae300b` and `affdb60`, searched for IPv4, `:port`, `localhost`, `codebox`, URLs, `.internal`, `.local` | two matches, both in `dae300b` at `scripts/qa/eval-results.test.mjs:310` and `:314`. Both are the reserved test domain `example.invalid` in `rejects(...)` fixtures, not a private address. Nothing in `affdb60` (`private-scan.txt`) |
| Comments | `git diff 2fa81ea HEAD \| grep -nE '^\+.*(//\|/\*\|#)'` and the `.sh`/`.mjs` comment grep over the whole PR | the two fixture URLs only; no code comment (`comments.txt`) |
| CI on `affdb60` | `gh pr checks 48`; the `qa-scripts` job log | 20/20 pass. The job ran on `node: v26.13.1`: 65/65 and 185/185 |

## Notes

**N1. The docs paragraph says what a writer must keep, but not how to add a key** (`docs/quality/README.md:138`). A later optional field means one entry in `FILE_KEYS` (`scripts/qa/eval-results.mjs:30`), its own form check if it has one, and this list. Files already kept stay valid, because adding a key never refuses an older file; renaming or removing one would. One sentence would save PR 3 or PR 5 a search. `ref` must also be non-empty (`:118`); this list leaves that out, though the format paragraph calls `ref` "the branch".

**N2. The tests pin "this unknown key is refused", not the exact lists** (`scripts/qa/eval-results.test.mjs:308-319`). K7 (`trial` allowed in an outcome) and K8 (`report_url` allowed at the top level) survive. Each would be a deliberate one-word edit, so this is a Note. If you want the lists pinned, one test can compare the accepted keys with the docs list.

**N3. The PR body still says "53 cases" and "53/53"** (body lines 9 and 29). The suite is 65 at this head; the author's reply and CI show 65/65.

N3, N5 and N6 of the first review were recorded by the coordinator and are not re-raised here.

## Checklist

- `scope`: **pass**. Since `2fa81ea`, only `docs/quality/README.md`, `scripts/qa/eval-results.mjs` and `scripts/qa/eval-results.test.mjs` changed. The whole PR still holds only the six paths. `qa.test.sh` changes only after line 231 and at 312. The docs change only the `evals/` row (23) and the section at 102, above `## The QA log` (167); the Allure section (191) is untouched. `docs/README.md` changes only its Quality row (32). `plan-scope.mjs --pr 48`: no route needed.
- `tests_added`: **pass**. 12 new tests (53 → 65): three for S1, eight N1 pins and one for N4.
- `failing_first`: **pass**. The new test file against the `2fa81ea` module gives 61/65, exit 1. M1, M2, M16 and M17 each fail their new pin, and I killed 13 mutants of my own on the new lines. The author's fix log is at `pr/48/dae300b/fix-20261205T043939Z`.
- `no_comments`: **pass**. No added code comment in either new commit, or in the whole PR (`comments.txt`).
- `no_secrets`: **pass**. gitleaks found nothing in the 3 commits, with both configs. In `dae300b` and `affdb60`, no private address, port, link or token; the only URL matches are `example.invalid` at `eval-results.test.mjs:310` and `:314`.
- `live_scenario`: **n/a**. The archive step runs only after the merge. In its place: the `qa.test.sh` stub cases (185/185, both gate breaks red) and the scorer at `affdb60` over all 86 archived planted runs (0 refused, `commit` = `sha` in 86/86, counts = jq recount in 86/86, byte-identical to `2fa81ea`).

## Not verified

- The live archive step on GitHub after the merge. What the coordinator should check is in my first review, under "After merge"; it is unchanged.
- The Node version on `ubuntu-latest`. `toWellFormed()` needs Node 20 or later; I ran Node 20.20.2 locally.
- I did not re-run my seven stub-`gh` cases: `archive-ci-run.sh` has not changed since `2fa81ea`, and `qa.test.sh`'s stub cases pass.

The head was still `affdb6026b02ab3de3f5099d3f7960daacf983f3` when I finished.

Verdict: pass

