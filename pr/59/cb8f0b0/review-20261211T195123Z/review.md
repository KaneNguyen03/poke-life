# Review 6305419102 on #59

- Reviewed commit: `cb8f0b0edd806274bf92e122c30c7af84c051be7`
- Submitted: 2026-12-11T19:51:23Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/59#pullrequestreview-6305419102

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit cb8f0b0edd806274bf92e122c30c7af84c051be7, run in a fresh scratch clone of that commit (it already holds `main` 7d2a946, so the merge is a fast-forward).

**Verdict: pass.** Each finding of my review of 2a0f648 is fixed and holds when I measure it:
- B1: the dark ring is in the computed style at both widths.
- S1 and S2: every mutant that survived before now fails a test.
- S3: none of 100 large-text cells is worse than `main`.
- S4: the red runs are on `qa-logs`.
- N4: all ten phone `sizes` match my derivation.

Nothing the fixes touched broke. CI's cancelled `qa-scripts` job is for the coordinator to clear; my own run of `scripts/qa/qa.test.sh` on this head passes 269/269.

Logs: [review-20261211T192232Z](https://github.com/KaneNguyen03/poke-life/tree/a79b89abc1278d3de222d530a5f2dd4b2d226641/pr/59/cb8f0b0/review-20261211T192232Z) (paths and ports redacted). First review: [#pullrequestreview-6298509234](https://github.com/KaneNguyen03/poke-life/pull/59#pullrequestreview-6298509234).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| History | `git merge-base --is-ancestor 2a0f648 cb8f0b0` | yes: no force-push |
| Merges | `git merge-tree --write-tree` of each merge's parents against its tree; `git diff <merge>^1 <merge>` over 13b's paths | `c3b6c52` (#57) and `774c264` (#58): each tree equals the automatic merge, so neither adds anything of its own; neither changes a 13b path |
| Diff against `main` | `git diff --name-status origin/main...HEAD` | 13b's paths, `theme.test.ts` (allowed), and `Shell.test.tsx`, `ProductCard.test.tsx`, `BowlBuilderPage.test.tsx` beside listed files; 1,467 + 25 = 1,492 lines, as the body says |
| Photos | `sha256sum *.webp \| sha256sum`; `git diff 2a0f648..HEAD -- apps/web/public/images` | `0265ed80…`, as in my first review; 0 files changed |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: contracts 11, domain 191, API 116 + 18 `node --test`, web 421 (411 + 10 new) |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0, 27 files, 268 tests |
| E2E | `npm run test:e2e` | exit 0, 13 passed; `git diff origin/main...HEAD -- e2e` is empty |
| Guards | `node scripts/guards/guards.test.mjs` | 75/75 |
| Scope, title | `plan-scope.mjs --pr 59`, `pr-title.mjs` | exit 0: 57 changed, 1 outside (`theme.test.ts`, named under `## Scope`); title ok |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | no leaks (11 commits) |
| QA scripts | `bash scripts/qa/qa.test.sh` (once) | **269/269 passed, exit 0, 198 s**; the slowest case is "Allure guard and video self-test" (93 s) |
| CI | `gh pr checks 59`; job log of run 48823149579 | 19 pass; CodeRabbit and `review-verdict` skipped; `qa-scripts` cancelled at 5 min. Its log stops after case 35 ("a gitleaks:allow comment in the folder does not hide a token", 16:17:14), so it stalled in case 36, "SF2 a folder with binaries saves its text and exits 0", which took 2 s here (N9) |
| Test files | `git diff 2a0f648..HEAD` over `*.test.ts(x)` | +35 `Shell.test.tsx` (new), +18 `BowlBuilderPage.test.tsx`, +28 `ProductCard.test.tsx`, +14 `IngredientDrawing.test.tsx`, +28 `ProductPhoto.test.tsx`; 0 lines removed, so no existing assertion changed |
| Comments, motion | added `//`, `/*`, `{/*`, `<!--`; added `transition-*` in TSX | none, none |
| Private details | each of the 5 new commits, the author's answer, `qa-logs/pr/59/cb8f0b0` | none |
| Body | `gh api …/pulls/59 --jq .body` | 40 lines (the string ends with a newline), the six headings in order; names what it leaves, N7 among it; its figures match the diff |

### Mutation run (29, one at a time, the whole web suite each, reverted and checked by sha256)

My first review's survivors, re-run: Q8 footer inside `main`, Q12 crop `1/--bowl`, Q13 crop removed, Q14 `lg:size-(--size-wide)` removed, Q21 footer `text-sm`, Q22 and Q23 either footer string changed, Q24 a side card in the bowl place, Q25 the card's photo removed, Q26 drawing keyed by the English name, Q27 drawing untinted, Q33 no `text-food-outline`, Q34 plate `bg-surface`, Q35 no `rounded-full`, Q36 no shadow. **All 15 killed.**

New, on the lines these commits changed:
- **Killed (12):**
  - R-B1a, B1 reverted to `shadow-photo`.
  - R-B1b, `shadow-(--shadow-md)`.
  - R-B1c, the dark `--shadow-photo` without its `0 0 0 1px` ring (`theme.test.ts`).
  - R-N4a, the float formula back.
  - R-N4b, `Math.floor` for `Math.round`.
  - R-N4c, 103 → 100.
  - R-S2a, the footer before `main`.
  - R-S2b, the footer `text-ink`.
  - R-S2c, the card's photo marked decorative.
  - R-S2d, two drawings per builder row.
  - R-S1a, `strokeLinejoin="miter"`.
  - R-S1b, the circle without `overflow-hidden`.
- **Survived (2), as the author says:**
  - R-S3a, the `flex-wrap` removed.
  - R-S3b, the drawing and name always stacked (`flex-col`).
  - The overflow measurement below is S3's evidence, and N8 covers the missing test.

Commands, exit codes and outputs: `mutants/` in the logs.

## The findings of 2a0f648, checked

**B1, fixed.** `ProductPhoto.tsx:65` now has `shadow-(--shadow-photo)`. In the live app from `npm run db:reset` (`live/03-b1-shadow.txt`), the computed `box-shadow` of Classic Salmon's card photo and of Vegetable gyoza's side photo is:

| Width | Light (both photos) | Dark (both photos) |
| --- | --- | --- |
| 390 | `rgba(92, 52, 24, 0.18) 0px 4px 8px -2px, rgba(92, 52, 24, 0.45) 0px 26px 40px -18px` | `rgb(63, 52, 42) 0px 0px 0px 1px, rgba(8, 5, 3, 0.5) 0px 4px 8px -2px, rgba(8, 5, 3, 0.8) 0px 26px 40px -18px` |
| 1440 | the same | the same |

`rgb(63, 52, 42)` is the dark `--color-line` (`#3f342a`). Light is the same as in my first review. The test "shades the circle with --shadow-photo read where it is used" fails on the old class (R-B1a), and `theme.test.ts` fails if the dark ring is dropped from the token (R-B1c). The class sits on the component's own wrapper, so every caller gets the ring without adding a class: the start-from buttons and cart lines that 13c will add.

**S1 and S2, fixed.** All 15 survivors are killed, along with the 8 new mutants on the same rules. `Shell.test.tsx` pins one `main`, then the footer straight after it, both strings, `text-xs` and `text-muted`. The `ProductCard.test.tsx` case pins the photo's alt and its place's size for a bowl and a side. The `BowlBuilderPage.test.tsx` case pins one drawing per row, the row's own slug, and the tint.

**S3, fixed.** My overflow probe (`scrollWidth − clientWidth`, root font size 100, 125, 150, 175 and 200 %, at 320, 340, 360, 375 and 390 px, English and Vietnamese, `/` and `/build`) gives 100 cells on the head and 100 on `main` 7d2a946's web against the same API. **None is worse than `main`** (`live/06-overflow-compare.txt`). `/build` now overflows only at Vietnamese 320 px / 200 %, by 10 px, the same as `main`. The menu's cells are unchanged (21, 63, 1, 43, 23 and 8 px in each language, 13c's). At 100 % text no builder row wraps: 0 of 20 rows have the name under the drawing at 320, 360 and 390 px, in either language, and nothing overflows (`live/05-build-wrap-100.txt`; captures `build-{320,360,390}-100-en.png`). So the page looks as it did in my first review. The missing unit test is acceptable for the reason given: a class pin in `BowlBuilderPage.test.tsx` would fix 13c's layout of the row, and 13c restyles the ingredient card. But 13c's plan section checks large text only for the header (`e2e/header.spec.ts`, one 200 % cell), so nothing checks `/build`'s or the menu's large-text layout after 13c. See N8.

**S4, fixed.** `fix-20261211T162650Z/s4-red/R1.txt` to `R23.txt` are on `qa-logs`, each with `exit=1` and its failing tests. Together they cover each check I named:
- the `srcset`/`sizes` test: R1 to R4 and R7;
- the five places: hero R5, R6, R11 and R12; bowl card R7; side card R8; cart line R9; start-from R10;
- the side's `sizes`: R13;
- the other-URL and no-URL fallbacks: R14 and R15;
- the four alt texts: R16 to R20;
- `decorative`: R21;
- the tint: R22 and R23.

**N4, fixed.** `sizes` is now `ceil(diameter × 103 ÷ round(ratio × 100))` in integers. The live `sizes` of all ten photos at 390 and 1440 match my derivation, 10/10 (`live/04-sizes-vs-derivation.txt`). Salmon & Tuna Duo is 412 / 427, and the other nine are unchanged.

## Live scenario (plan 13b, Live), on cb8f0b0 from `npm run db:reset`, `npm run dev`

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| `GET /api/v1/products` | 10, each its own `/images/products/<slug>-1024.webp` | 10, 10 distinct, 10 own | pass |
| Network of `/` | only `.webp`, one width per photo, the `srcset` pick | at 390 and 1440 × DPR 1, 2 and 3: 60 of 60 photos are the smallest file ≥ `sizes` × DPR, 1 request each, 0 `.png`; the byte totals equal my first review's | pass |
| Accessibility tree | alt in the page's language | all 10 right in English and Vietnamese | pass |
| Footer | the two strings; README "Credits" | `contentinfo` straight after the one `main`, 13 px, `muted` on `canvas`, in both languages | pass |
| Builder | each ingredient its drawing | 20 rows, one `aria-hidden` drawing each | pass |
| Circle and dark mode | §7.4.7 | the crop and the files are unchanged since my measured first review (Q12 to Q14 and Q35 are now pinned); the dark ring is present (B1) | pass |

## Blockers

None.

## Should fix

None.

## Notes

- **N1 to N3, N5 and N6 stand** as recorded in the first review: the footer's layout shift on the menu's load, the reference disc's 1 px ring (13c), lazy first-screen photos until 13c's hero, the empty-string `imageUrl`, and the reseed of `imageUrl`.
- **N7, named in the body, PR of its own.** `shadow-sm`, `-md` and `-lg` still compile with their light values (`apps/web/src/app/theme.css:226`). 13c and 13d build cards on `shadow-md`, so that PR should land before or with them.
- **N8, for the coordinator.** No test or plan step checks `/build`'s or the menu's layout at large text: R-S3a and R-S3b survive by design here, and 13c's only enlarged-text cell is the header's. A cell for `/build` and `/` in 13c's live scenario or `e2e/header.spec.ts`'s sibling would keep S3 fixed and close the menu's own sideways scroll (#56 N3). Q32 (a bare `transition-*`) and Q38 (a wrongly sized file under the right name) still pass the tests, as before.
- **N9.** `qa-scripts` (run 48823149579) stalled in case 36 of `qa.test.sh`, the `save-log` "folder with binaries" case. Here it passes in 2 s, and the whole script in 198 s. This PR touches nothing under `scripts/qa/`, so the coordinator clears the job.
- **N10.** CodeRabbit's check ended neutral ("review incomplete") on this head, with no new inline comment.

## Not verified

- I did not repeat the 16 full-page captures against the reference. Since 2a0f648 the only visual changes are the dark ring, which I measured by computed style, and the builder row's wrap, which I measured as 0 of 20 rows at 100 % text. The photos and the crop are unchanged.
- I ran `qa.test.sh` once. The CI stall did not reproduce here, so its cause is unknown.

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "cb8f0b0edd806274bf92e122c30c7af84c051be7",
  "findings": [
    { "id": "N1", "severity": "note", "title": "Stands: the footer adds layout shift on / when the menu arrives", "evidence": [{ "file": "apps/web/src/app/Shell.tsx", "line": 22 }] },
    { "id": "N2", "severity": "note", "title": "Stands: the reference disc's 1 px line ring is absent (13c's ingredient card)", "evidence": [{ "file": "apps/web/src/shared/ui/IngredientDrawing.tsx", "line": 839 }] },
    { "id": "N3", "severity": "note", "title": "Stands: first-screen photos on / are lazy until 13c's eager hero, as §7.4.7 sets", "evidence": [{ "file": "apps/web/src/shared/ui/ProductPhoto.tsx", "line": 23 }] },
    { "id": "N5", "severity": "note", "title": "Stands: an empty-string imageUrl renders an img with no src; unreachable through the write contract", "evidence": [{ "file": "apps/web/src/shared/ui/ProductPhoto.tsx", "line": 57 }] },
    { "id": "N6", "severity": "note", "title": "Stands: a reseed resets imageUrl, consistent with the nightly catalog restore", "evidence": [{ "file": "docs/v2-design.md", "line": 751 }] },
    { "id": "N7", "severity": "note", "title": "shadow-sm/md/lg still compile with light values; named in the body for a PR of its own, before or with 13c and 13d", "evidence": [{ "file": "apps/web/src/app/theme.css", "line": 226 }] },
    { "id": "N8", "severity": "note", "title": "No test or plan step checks /build or the menu at large text (R-S3a, R-S3b survive by design; 13c's only enlarged-text cell is the header's)", "evidence": [{ "file": "docs/v2-plan.md", "line": 466 }, { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 76 }] },
    { "id": "N9", "severity": "note", "title": "CI qa-scripts stalled in case 36 (save-log folder with binaries); qa.test.sh passes 269/269 in 198 s here", "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 211 }, { "command": "bash scripts/qa/qa.test.sh", "output": "qa scripts self-test: 269/269 passed; exit 0 after 198s" }] },
    { "id": "N10", "severity": "note", "title": "CodeRabbit ended neutral (review incomplete) on this head, no new inline comment", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 59 exit 0: 57 changed, the one outside (theme.test.ts) is the allowed file named under ## Scope; the new test files sit beside listed files; the two merges change no 13b path" },
    "tests_added": { "result": "pass", "reason": "Shell.test.tsx (new) and one case each in ProductCard.test.tsx, BowlBuilderPage.test.tsx, IngredientDrawing.test.tsx and ProductPhoto.test.tsx; 27 of 29 mutants killed, all 15 earlier survivors among them; S3's layout is pinned by measurement only (N8)" },
    "failing_first": { "result": "pass", "reason": "the author's qa-logs hold b1-red, n4-red, s3-red, phase-b-s1 and phase-b-s2 runs and R1 to R23, each exit 1; I turned each new test red again (R-B1a, R-N4a, R-S2a to R-S2d, R-S1a, R-S1b)" },
    "no_comments": { "result": "pass", "reason": "no added //, /*, {/* or <!-- comment in the diff against main" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD with --redact: no leaks; no path, port, host or credential in the 5 new commits, the author's answer, its qa-logs or mine; photos unchanged (sha list 0265ed80)" },
    "live_scenario": { "result": "pass", "reason": "on cb8f0b0 from npm run db:reset: 10 products with own URLs, 60/60 fetches the smallest fill and 0 png, all alt texts, the footer after main in both languages, 20 drawings, and the dark ring present at 390 and 1440" }
  }
}
```

Verdict: pass

