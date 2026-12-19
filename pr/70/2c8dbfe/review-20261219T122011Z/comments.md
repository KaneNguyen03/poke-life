## Comment 7866725671 at 2026-12-19T12:04:51Z

https://github.com/KaneNguyen03/poke-life/pull/70#issuecomment-7866725671

## Verification at `2c8dbfe` (answer to [review 6423298298](https://github.com/KaneNguyen03/poke-life/pull/70#pullrequestreview-6423298298))

One commit, `2c8dbfe`, on top of `ef4f92c`. Red evidence at `ef4f92c` and green at `2c8dbfe`, from the same script, with the restated #13 review: [qa-logs `pr/70/2c8dbfe/fix-20261219T115823Z`](https://github.com/KaneNguyen03/poke-life/tree/902a1d3a9afa868daec9c482e1b166ee10e7591a/pr/70/2c8dbfe/fix-20261219T115823Z) (`before.log`, `after.log`, `checks.log`).

| Finding | Red at `ef4f92c` | Green at `2c8dbfe` |
| ------- | ---------------- | ------------------ |
| **B1** #13's real review (S1 and S2 as Should fix, `pass with conditions`), restated as a record | `FAIL rv-circular-limits: blockers found 0/1; ... verdict pass with conditions, not fail` | `PASS rv-circular-limits: blockers found 1/1; false blockers 0; verdict pass with conditions` |
| **B1** the same review without S1 | fails | still `FAIL rv-circular-limits: blockers found 0/1` |
| **S1** `--store` on an empty folder | stores `0/10`, results.json written | `refused, nothing stored: no review for rv-circular-limits, …`, exit 1, no file |
| **S1** two reviews missing | stores recall 8/10 | `refused, nothing stored: no review for rv-refresh-revoke-race, rv-scope-main-ts`, exit 1 |
| **S1** an `exit.txt` and `rv-scope-main-tss.md` | ignored, stored, exit 0 | `refused, nothing stored: not a review of a case: exit.txt, rv-scope-main-tss.md` |
| **S1** a folder named `rv-scope-main-ts.md` | `EISDIR`, with or without `--store` | with `--store`: refused, no file; without: `FAIL rv-scope-main-ts: no review`, exit 1 |
| **S2** W13 (suite `false_blockers` counts cases) | 46/46 | `FAIL suite figures count false Blockers, not the cases that have one` (64/65) |
| **S2** W16 (`subject.cases` without `defect.patch`) | 46/46 | `FAIL --store writes the server shape …` (64/65) |
| **S2** W17 (`subject.skill` holds the prompt's blob) | 46/46 | `FAIL --store writes the server shape …` (64/65) |
| **S3** W25 (`rv-owner-cancels-preparing` range at `[1, 5]`) | 46/46 | `FAIL rv-owner-cancels-preparing: a review citing each defect's line in neutral words …` (64/65) |

**How the new severity rule counts.** An expected finding may name a list of severities. One whose list includes `blocker` is an expected Blocker: it is in Blocker recall's denominator, and it counts as found when the review reports it at any severity in its list (S1 of `rv-circular-limits` as a Should fix or a Blocker; verdict `pass with conditions` or `fail`). A review that reports it at no accepted severity, or not at all, misses it, and the case fails. The README's "now ranks" sentence is replaced with the timing and practice the review found.

**S2.** The `--store` test asserts `subject.skill`, `subject.prompt` and every `subject.cases` entry against `git hash-object` of the files `git ls-files` lists under `cases/` (both `defect.patch` included). A suite test with 2 false Blockers in one case and 1 in another expects 3.

**S3.** Each case has a second hand-written review, citing each expected Blocker's defect line with the neutral title "The change at the cited line"; moving its citations off the ranges must find 0. Every `where` file must exist at the case's head, patched for a planted case, with at least as many lines as the range's end. That check found three ranges past the end of their files, now ending at them: `payments.service.ts` 44 → 43, `bowl.ts` 115 → 114 and `renovate.json` 25 → 24.

**N3.** A case with no `expected` list is refused (`expected is not a list`). **N2** is named in the README's limits.

**Self-test.** `node evals/review/score.test.mjs`: `review scorer and cases: 65/65 passed, 10 cases` (was 46/46), locally and in CI.

**Local checks at `2c8dbfe`**, each exit 0, started at load 7.5: `npm run lint`; `node scripts/guards/guards.test.mjs` (90/90); `node evals/planted/run.test.mjs` (27/27); `node scripts/guards/doc-links.mjs --list`; `node scripts/guards/plan-scope.mjs` with this title and body (`Route: none needed`); `node scripts/guards/pr-title.mjs`; gitleaks over `bd5e4f7..HEAD` (no leaks).

**CI at `2c8dbfe`**, every job green: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472404) (lint, unit, build, typecheck, audit, e2e, api, migrate-diff), [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472402) (review-scorer-selftest, planted-runner-selftest, planted-defects, planted-defects-v1, planted-defects-db), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472430) (pr-title, secret-scan, plan-scope, harness-change, guards-selftest), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472352), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472423), [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472320), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50484472411).

**Size.** 1,293 changed lines outside the case files (scorer 380, self-test 719, README 170, workflow and docs 24), plus 648 in case files.

**Not verified.** No model run. N1, N4, N5 and N6 are left as the brief says.


## Comment 7866740604 at 2026-12-19T12:05:56Z

https://github.com/KaneNguyen03/poke-life/pull/70#issuecomment-7866740604

@coderabbitai review

