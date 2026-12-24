Verification at head `cb994f94ffde5d626f4ea445257a9e1bea6e8145`.

## Cases

Each break made alone on `20148396`, saved by `node evals/planted/add-case.mjs` (`CAUGHT` on its own run), then committed. Command for every case: `npm test -w @poke-life/web -- src/features/ai-suggest` (one file, 27 tests). "Row test" is the `it.each` "on a page in %s, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, for cards asked in %s".

| Case | Mutant: break | Review, finding | Test in `catches` | Fails by hand (27 tests) | Runner |
| --- | --- | --- | --- | --- | --- |
| `p85-suggest-row-drops-portions` | Q19: a card drops “×n” | #85 6478353872, S1 | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-first-card-items` | Q20: every card draws the first card’s items | #85 6478353872, S1 | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-next-card-items` | Q27: each card draws the next card’s items | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-portions-on-next-item` | Q28: “×n” on the item after the one with the portions | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-shows-times-one` | Q29: “×1” shown for a single portion | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-reversed` | Q30: the row in reverse order | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-always-english` | Q31: the row always in English | #85 6479217517, S1 | row test, page vi / asked vi | row: vi/en, vi/vi | `CAUGHT` |
| `p87-suggest-row-asked-language` | Q32: the row in the language the cards were asked in | #87 6482249406, row test table (#85 S1) | row test, page en / asked vi | row: en/vi, vi/en | `CAUGHT` |
| `p87-suggest-row-sorted-by-id` | R1: the row sorted by ingredient id | #87 6482249406, N4 | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p87-suggest-status-look-when-closed` | M7: the closed panel’s status keeps its open look | #87 6482249406, S2 | “shows nothing of its body in a closed panel…” | the named test only | `CAUGHT` |
| `p87-suggest-body-layout-when-closed` | M10: the closed body keeps `flex flex-col gap-5` | #87 6482249406, S2 | “shows nothing of its body in a closed panel…” | the named test only | `CAUGHT` |
| `p87-suggest-form-shown-when-closed` | M9: the closed panel shows its form | #87 6482249406, N2/N9 table | “says each answer in one status region…” | the named test only | `CAUGHT` |

**Why the named test.** By hand, with each `defect.patch` applied, the suite fails nothing but the row test's pairs or the one named closed-panel test.
- Seven row breaks fail all four language pairs; each names page en / asked en, the plainest pair, which no correct row fails.
- Q31 names vi/vi, which Q32 passes; Q32 names en/vi, which Q31 passes. A test weakened for one of them is seen.
- M7 and M10 fail the same test on different assertions (`sr-only` status, `contents` body), and the review named them apart, so they are two cases.
- M9 fails "says each answer…" on `<form hidden="">`. `p85-suggest-status-hidden-when-closed` names that test too, but fails it on the status region, not the form.

**Each patch is its break only** (`git apply --stat`): one file, `SuggestPanel.tsx`, 1 line in and 1 out; Q28 2 in, 1 out; M9 1 out. No added comment. Q19-Q32, R1, M7 and M10 use the exact change in #87's fix logs (`n4-mutants.json`, `s2-mutants.json` on `qa-logs`); M9 is rebuilt from the review's words (`hidden={!open}` dropped from the form).

## Planted runs

| Where | Before (62 cases) | After (74 cases) |
| --- | --- | --- |
| CI `planted-defects` | 62/62, runner 604 s, job 636 s on `main`'s push ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51457931879)); 62/62, 399 s, job 427 s on #88's last head ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51446926149)) | 74/74, runner 603 s, job 633 s ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082458)); the 12 new cases take 12.9 s together |
| Here, tier `pr`, load 5 to 10 | 62/62, 2127 s, exit 0 | 73/74, 1691 s, exit 1; then `--only p14-readyz-always-ok`: `CAUGHT`, exit 0 |

The one local miss: `p14-readyz-always-ok` was `FAILED_OTHERWISE` because `scripts/dev-env.test.mjs` (run first by the api's `test` script) found the check's derived database port held by another process on this shared machine. Neither the case nor that test is touched here; alone it is `CAUGHT`, and CI's run is 74/74.

## Checks (exit codes)

`node evals/planted/run.test.mjs` 0 (31/31) · `node scripts/guards/guards.test.mjs` 0 (94/94) · `pr-title.mjs` 0 · `plan-scope.mjs` with this body 0 ("Route: none needed") · `harness-change.mjs` 0 · `doc-links.test.mjs` 0 · `doc-links.mjs --list` 0 · `npm run lint` 0 · gitleaks on `origin/main..HEAD` 0.

## CI on `cb994f94`

All pass: agent-guard ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082450)); api, audit, build, e2e, lint, migrate-diff, typecheck, unit ([CI](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082614)); defect-register ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082372)); deploy-script, image ([Release](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082428)); docs-links ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082383)); guards-selftest, harness-change, plan-scope, pr-title, secret-scan ([pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082430)); planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest ([planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082458)); qa-scripts ([run](https://github.com/KaneNguyen03/poke-life/actions/runs/51466082415)). Skipped: `publish` (Release, runs on a tag only) and CodeRabbit (no automatic review on this repository).
