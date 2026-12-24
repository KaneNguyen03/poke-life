# Review 6489306496 on #90

- Reviewed commit: `cb994f94ffde5d626f4ea445257a9e1bea6e8145`
- Submitted: 2026-12-24T01:08:48Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/90#pullrequestreview-6489306496

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit cb994f94ffde5d626f4ea445257a9e1bea6e8145, run in a fresh scratch clone of that head merged with `main` 20148396 (the merge's tree is the head's own tree, `186068c`), with every `ANTHROPIC_*` variable removed from each command and no model call.

**Verdict: pass.** Each of the twelve patches is the exact break its review made, each fails only the test its `catches` names and at the assertion the finding's fix added, each `catches` matches that one test line out of 27, and each case I weakened turns `SURVIVED`; the job grows by about 13 s of 900. Four Notes, none a condition.

Logs: [review logs](https://github.com/KaneNguyen03/poke-life/tree/4a04da65b5cf397ef9a18d658c7ba8013643e035/pr/90/cb994f9/review-20261224T010619Z) (`README.txt` names each file).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Runner self-test | `node evals/planted/run.test.mjs` | exit 0, 31/31 |
| The twelve cases | `node evals/planted/run.mjs --only <12 ids>` | exit 0, 12/12 `CAUGHT`, 38 s |
| The twelve, three more times in a row | the same, ×3 | 12/12 each time (27, 30, 21 s): 48 of 48 over four runs |
| Whole tier `pr` | `node evals/planted/run.mjs --tier pr` | exit 0, **74/74 `CAUGHT`, 1846 s** (load 4 to 9); the twelve new cases 2.0 to 3.1 s each |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 94/94 |
| Scope, title, harness | `plan-scope.mjs --pr 90`; `pr-title.mjs --title …`; `harness-change.mjs` | `Route: none needed (no product path changed).`; `PR title ok`; "This PR changes the harness (24 files)" and the 24 paths |
| Web unit baseline | `npm test -w @poke-life/web` | exit 0, 636 passed |
| Secrets | `gitleaks git . --log-opts=origin/main..cb994f94`; `git ls-files` | 12 commits, no leaks; no `.env` tracked |
| Merge result | `git merge-tree --write-tree origin/main cb994f94` | `186068c`, the head's tree |
| CI on `cb994f94` | check runs of the head | all pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; `publish` and CodeRabbit skipped. The five pr-guards jobs ran twice on the head (23:43 and 00:14), green both times |
| CI `planted-defects` | job 159043231783, its log | "planted defects (pr): 74/74 caught, 0 problems, 603 s"; each new case "new in this change", 1.0 to 1.1 s; job 633 s of its 15-minute limit |

### Item 2 and 3: each case

The defect lines of each patch equal the `from`/`to` that #87's author recorded for that mutant (`n4-mutants.json`, `s2-mutants.json` on `qa-logs` at `pr/87/83f4b38/fix-20261223T161819Z/`). M9 equals the #87 reviewer's own probe (N1). `git apply --stat`: one file, `SuggestPanel.tsx`, 1 line in and 1 out (Q28 2 in, M9 0 in); each applies clean to the head. I rendered the panel with each patch applied (`patched-panel.jsonl`, two cards, one out of id order, with ×2 and ×3, on all four page/asked pairs, and closed before and after an answer): each does what its review says and nothing else changes.

| Case | Break (review, finding) | Patch is the break | Patched panel | Tests that fail (of 27) | Fails at | `catches` matches |
| --- | --- | --- | --- | --- | --- | --- |
| `p85-suggest-row-drops-portions` | Q19, #85 6478353872 S1 | yes | no "×n" anywhere | row: 4 pairs | `:360` | en/en only, 1 of 27 |
| `p85-suggest-row-first-card-items` | Q20, #85 6478353872 S1 | yes | every card shows card 1's row | row: 4 | `:360` | en/en only |
| `p85-suggest-row-next-card-items` | Q27, #85 6479217517 table under "1. S1" | yes | card 1 shows card 2's row, card 2 card 1's | row: 4 | `:360` | en/en only |
| `p85-suggest-row-portions-on-next-item` | Q28, same table | yes | "Salmon, Edamame ×3" | row: 4 | `:360` | en/en only |
| `p85-suggest-row-shows-times-one` | Q29, same table | yes | "Shoyu ×1" | row: 4 | `:360` | en/en only |
| `p85-suggest-row-reversed` | Q30, same table | yes | both rows reversed | row: 4 | `:360` | en/en only |
| `p85-suggest-row-always-english` | Q31, #85 6479217517 S1 | yes | vi page: "Shoyu, Sushi rice ×2" | row: vi/en, vi/vi | `:360` | vi/vi only |
| `p87-suggest-row-asked-language` | Q32, #87 6482249406 row table | yes | en page asked vi: Vietnamese names; vi asked en: English | row: en/vi, vi/en | `:360` | en/vi only |
| `p87-suggest-row-sorted-by-id` | R1, #87 6482249406 N4 | yes | the out-of-order card sorted, the other unchanged | row: 4 | `:360` | en/en only |
| `p87-suggest-status-look-when-closed` | M7, #87 6482249406 S2 | yes | closed status `class=""`, then `font-semibold` with "Suggestions for 700 kcal: 2" | "shows nothing of its body…" | `:305` (`sr-only`) | that test only |
| `p87-suggest-body-layout-when-closed` | M10, #87 6482249406 S2 | yes | closed body `flex flex-col gap-5` | "shows nothing of its body…" | `:304` (`contents`) | that test only |
| `p87-suggest-form-shown-when-closed` | M9, #87 6482249406 N2/N9 table | yes (N1) | closed form has no `hidden` | "says each answer in one status region…" | `:292` (`<form hidden="">`) | that test only |

`catches` compiled as the runner does (`new RegExp(c, 'im')`, `run.mjs:226`) against the 27 FAIL lines `vitest list` gives (with `it.each` expanded): each of the twelve, and the two `p85-*` cases on `main`, matches exactly one (`catches-exact.txt`).

**The en/en choice for the seven row breaks** is the right one: Q31 and Q32 name vi/vi and en/vi, and en/en is the pair no language break needs. With the en/en pair alone skipped, Q19 is `FAILED_OTHERWISE` (red), not `SURVIVED` as `## Tradeoffs` says. What it leaves unseen is the vi/en pair (N2).

### Item 4: a weakened test turns its case `SURVIVED`

Each change made alone in `SuggestPanel.test.tsx`, then `node evals/planted/run.mjs --only <case>`; baseline passed each time; reverted after each (`weaken.jsonl` holds each diff).

| Kind | Case | What I took out of the named test | Result |
| --- | --- | --- | --- |
| row content | `p85-suggest-row-first-card-items` | every card compared: only card 1 (`.slice(0, 1)` on both sides), as before #85 6478353872 S1's fix | `SURVIVED` |
| row content | `p85-suggest-row-drops-portions` | the ×2/×3 items: the row test renders the same cards with 1 portion each | `SURVIVED` |
| row language | `p85-suggest-row-always-english` | the page languages: every pair rendered and expected on an English page, as before #85 6479217517 S1's fix | `SURVIVED` |
| row language | `p87-suggest-row-asked-language` | the asked language: cards always asked in the page's language | `SURVIVED` |
| R1 | `p87-suggest-row-sorted-by-id` | `83f4b3850` reverted: the Tuna bowl back in id order | `SURVIVED` |
| closed look | `p87-suggest-status-look-when-closed` | the `class="sr-only"` assertion (`:305`) | `SURVIVED` |
| closed look | `p87-suggest-body-layout-when-closed` | the `class="contents"` assertion (`:304`) | `SURVIVED` |
| form shown while closed | `p87-suggest-form-shown-when-closed` | `expect(closed).toMatch(/<form hidden=""/)` (`:292`) | `SURVIVED` |
| probe P1 | `p85-suggest-row-drops-portions` | the en/en pair alone skipped | `FAILED_OTHERWISE`, exit 1 |
| probe P2 | all twelve | the vi/en pair alone skipped | 12/12 `CAUGHT`, exit 0 (N2) |

### Item 5: no two cases are one

The fourteen suggestion cases have fourteen different sets of defect lines. Q19 and Q29 change the same line in different ways (drop "×n" against "×1" shown). Q30 and R1 differ: R1 leaves a card already in id order unchanged (rendered above). M7 and M10 fail one test at two assertions. M9 and `p85-suggest-status-hidden-when-closed` fail one test at two assertions (`:292` against `:290`). M10 and `p85-suggest-status-hidden-when-closed` remove the same line but add different ones: the existing case hides the body, M10 keeps it visible.

### Item 6: sources

Each `case.json` against `evals/planted/README.md` ("A case"): the id is `p<pr of the review>-…`, the tier is absent (`pr`), `job` is `unit` and `command` is `npm test -w @poke-life/web -- src/features/ai-suggest`, as on the two `p85-*` cases; `source` is `{pr, review, finding}`. I read each finding in its review:
- 6478353872 S1 names Q19 and Q20, both survivors.
- 6479217517: Q27 to Q30 are rows of its table "1. S1: the row's tests", each red then. Its own S1 is Q31.
- 6482249406: Q32 is in "S1, the row's test". R1 is its N4. M7 and M10 are its S2. M9 is in "The new N2 and N9 logic", "killed".

None names a wrong review or finding.

### Item 7: what the body leaves out

Each made in `SuggestPanel.tsx`, then `npm test -w @poke-life/web` (636 tests; `leftout.jsonl`):
- **R2** (English when asked in English, else the page's language): exit 1, 1 failed, the row test on page vi, asked en, as the body says.
- **M8** (cards drawn while closed, the #87 reviewer's code): exit 1, 1 failed, "says each answer in one status region…", as the body says.
- **M6, M13, X1, X2 and the wrong `madeOf`** (`ingredients.length === 0 ||`): each exit 0, 636 passed. No unit test catches them.

No planted job can run a browser test: `planted-defects`, `-v1` and `-db` run `npm ci` and the runner, with no Playwright install, no build and no server, and `-db` adds only Postgres (`.github/workflows/planted-defects.yml:61-161`; the file has no `playwright`). See N3 for which test does catch each.

### Item 8: the job

CI's `planted-defects` on this head took 633 s (runner 603 s) of the job's `timeout-minutes: 15` (900 s). On `main`, the same job took 636 s on the push of `20148396` (runner 604 s), 430 s on the scheduled run of that same commit at the same hour, and 427 to 557 s on recent pushes. The twelve cases add 12.9 s of runner time, about 2 %. The worst run seen plus 13 s is about 650 s, 72 % of the limit. The eight lint cases take 33 s each in CI and 125 s each here; they dominate.

### Item 9: scope and hygiene

- `git diff --name-status origin/main...cb994f94`: 24 files, all `A`, in 12 folders none of which exists on `main`. No test, product code, runner, workflow or existing case changed. 12 commits, no merge commit.
- Label `harness`. CI's `harness-change` printed "This PR changes the harness (24 files)" and listed the 24 paths.
- The body: 36 lines of the author's text and the attribution line, with the six headings in order. Its figures match mine: 74/74 in CI, runner 603 s, job 633 s, 12.9 s for the new cases, 31/31, 94/94. Here I got 74/74; the author's local miss on `p14-readyz-always-ok` did not happen.
- Comments: `git diff origin/main...cb994f94 | grep -E '^\+.*(//|/\*|#)'`: the review URLs and `#85` inside `case.json` strings only. No comment in a patch.
- CodeRabbit: the owner's `@coderabbitai review` got "Review limit reached" on `cb994f94`, and its check is skipped. There is nothing to class.

## Blockers

None.

## Should fix

None.

## Notes

**N1. M9's code is kept in a log, and the patch equals it.** The body says M9 is "rebuilt from the reviews' words, as no log keeps their code"; the verification comment says the same. The #87 reviewer's probe on `qa-logs`, `pr/87/eb15c73/review-20261223T153419Z/probes/mutate2.py:20` ([at f5f116c](https://github.com/KaneNguyen03/poke-life/blob/f5f116c1e45fc0ecb97915c00d3781b244666372/pr/87/eb15c73/review-20261223T153419Z/probes/mutate2.py#L20)), keeps M9 as `("            hidden={!open}\n", "")`, refusing anything but one match. The only `hidden={!open}` in `SuggestPanel.tsx` is the form's (`:184`), so `evals/planted/cases/p87-suggest-form-shown-when-closed/defect.patch:9` is that exact change. This confirms the case. The same file keeps M1 (`:12`), M8 (`:19`) and M12 (`:23`) for the later harness PR. Fix: none needed on this PR; cite it there.

**N2. The vi/en pair of the row test is named by no case, and `## Tradeoffs` misstates the en/en one.**
- With the vi/en pair alone skipped, all twelve stay `CAUGHT` (P2), so the pair can be weakened with `planted-defects` green.
- The one break that only that pair catches is R2, left out by the cap (it fails page vi, asked en, alone).
- With en/en alone skipped, the seven cases go `FAILED_OTHERWISE`, red, not `SURVIVED` as the body says (P1).

Fix: when R2 becomes a case, name page vi, asked en. Reword the bullet then.

**N3. "Only a browser test catches them" holds for three of the five.**
- M6, M13 and X1 are red in e2e test 4, by #87 review 6485577025 and #89 review 6487801473.
- X2 is caught by no test on `main` today. #87 review 6485577025 had it green in e2e. The e2e change that catches it is in #89, still open.
- The wrong `madeOf` (`SuggestPanel.tsx:72` on #89's head) stayed green in e2e there (#89 review 6487801473, S1).

All five pass the 636 web unit tests, so leaving them out is right. Fix: none on this PR.

**N4. The README's case counts are behind.** `evals/planted/README.md:26` says "(57 cases)" and `:187` "57 in `pr`, 21 in `db`, 19 in `v1`". `main` has 62 in `pr`, and this PR makes 74. The `db` (21) and `v1` (19) counts are right. The body says it leaves them, as they were already behind. Fix: one Markdown change in a later harness PR.

## Not verified

- **Browser tests.** I ran no e2e test. Which browser test catches M6, M13, X1, X2 and the wrong `madeOf` (N3) is taken from the #87 and #89 reviews.
- **Q19 to Q32, R1, M7 and M10 against the reviewers' own code.** The #85 reviewers' logs keep descriptions only (`mutants.jsonl`). I compared these patches with #87's author's recorded code and with the reviews' words, and the rendered panels match those words.
- **The job time.** CI's figures come from the GitHub API. The 1846 s is this shared, loaded host's time.
- **CodeRabbit.** It hit its review limit, so there was no review to class.

```json
{
  "verdict": "pass",
  "commit": "cb994f94ffde5d626f4ea445257a9e1bea6e8145",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "M9's code is kept in the #87 reviewer's probe (mutate2.py:20), and the patch equals it; the body says no log keeps it",
      "evidence": [{ "file": "evals/planted/cases/p87-suggest-form-shown-when-closed/defect.patch", "line": 9 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the row test's vi/en pair is named by no case (all twelve stay CAUGHT with it skipped); en/en skipped gives FAILED_OTHERWISE, not SURVIVED",
      "evidence": [{ "file": "evals/planted/cases/p85-suggest-row-drops-portions/case.json", "line": 12 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "of the five browser-only breaks, X2 is caught by no test on main until #89 merges, and the wrong madeOf by none at all",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 368 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the README says 57 cases in pr; main has 62 and this PR makes 74",
      "evidence": [{ "file": "evals/planted/README.md", "line": 187 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "24 added files in 12 new folders under evals/planted/cases/, nothing else; plan-scope: Route: none needed; label harness" },
    "tests_added": { "result": "pass", "reason": "12 new planted cases, each CAUGHT, each turning SURVIVED when the assertion its finding added is taken out (8 weakenings)" },
    "failing_first": { "result": "pass", "reason": "each patch makes only its named test fail, at the finding's assertion (:360, :305, :304, :292); 12/12 CAUGHT here four times and in CI's planted-defects on cb994f94" },
    "no_comments": { "result": "pass", "reason": "no comment in any patch or case.json; the grep hits are review URLs and #85 inside JSON strings" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..cb994f94: 12 commits, no leaks; no .env tracked" },
    "live_scenario": { "result": "pass", "reason": "the runner's own run: tier pr 74/74 CAUGHT, exit 0, 1846 s here; CI planted-defects 74/74, runner 603 s, job 633 s of 900" },
    "regression_case": { "result": "n/a", "reason": "a harness pull request, not a fix: plan-scope prints Route: none needed" }
  }
}
```

Verdict: pass

