# Review 6493252504 on #93

- Reviewed commit: `ac0cc7c517217d535441665683ef04b0c8072aee`
- Submitted: 2026-12-24T08:13:35Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/93#pullrequestreview-6493252504

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit ac0cc7c517217d535441665683ef04b0c8072aee, run in a fresh scratch clone of that commit (on `main` ff162132, not behind) on the build host.

**Pass.** S1 and N1 to N9 from the review of `bdd7746f` are each closed, and every source the head now quotes reads as quoted. Decision 25 gives Kane only the answer he picked. The red `planted-defects` job was not caused by this pull request: its one failure is a seedless property test in `packages/domain`, which this pull request does not touch. That test failed 3 times in 200 runs on this head and 2 times in 200 on `main`.

Logs: [qa-logs pr/93/ac0cc7c/review-20261224T081151Z](https://github.com/KaneNguyen03/poke-life/tree/bef33f2e2342ef148fc8fdbaf42441bcae48b8d3/pr/93/ac0cc7c/review-20261224T081151Z). No command made a model call.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 94/94; with line 41 at 30, exit 1, 93/94, `31 !== 30` |
| Other self-tests | `defect-register.test.mjs`, `doc-links.test.mjs`, `module-table.test.mjs` | 17/17, 15/15, 11/11 |
| Guards | `doc-links.mjs`, `pr-title.mjs --title "<title>"`, `module-table.mjs`, `defect-register.mjs`, `v1-checks.mjs`, `no-exists-only-tests.mjs` | all exit 0: 39 files and 239 relative links (+2, the two links in decision 25's row); title ok; 15 rows; 31 entries with 0 problems; 8/8; 120 checked |
| Route | `plan-scope.mjs --pr 93`; `harness-change.mjs` | `Route: none needed (no product path changed).`; harness files `docs/process/plan-scope.json`, `scripts/guards/guards.test.mjs` |
| Scope as 21c | scratch branch never pushed, base = this head, 21c's title | one listed file of each kind (10): exit 0, `10 changed, 0 outside the section.`; plus `apps/web/src/app/theme.css`: exit 1, `NOT EXPLAINED: apps/web/src/app/theme.css` |
| May touch vs JSON | brace-expanded "May touch" against `plan-scope.json` `21c` | 22 and 22, no path in only one; neither file changed since `bdd7746f` |
| Theme test | `npx vitest run src/app/theme.test.ts` (unchanged from `main`) | 109/109 |
| Secrets, merge, hygiene | `gitleaks git . --log-opts="origin/main..HEAD"`; `git merge-tree --write-tree origin/main HEAD`; added-line scan | no leaks (5 commits); tree `1c1f6705` = tested tree; no code comment, path or host added |
| Body | 34 lines of the author's text, `## Why` … `## Verification` in order | within the rule; the Tradeoffs line says the dark mark has no outline "as Kane chose (decision 25)", which is now the case |
| Sources | each page fetched with `curl` and the quoted sentence searched | all found word for word (`sources-excerpts.txt`) |
| Repair property test | `packages/domain/src/repair.test.ts`, unchanged, 200 runs on the head and 200 on `main` (item 6) | head 3/200 failed, `main` 2/200; smallest repaired count 44 |

## Each earlier finding

| # | At this head | Closed? |
| --- | --- | --- |
| S1 | `docs/v2-plan.md:727` now rests the 48 px icon on the HTML standard. The standard reads "the user agent must select the most appropriate icon according to the type, media, and sizes attributes", and a size keyword means "a bitmap icon with a width of *width* device pixels". The standard's own example ("50 CSS pixels wide … 2x … a width of 100 raw pixels") gives 16 CSS px × 3 = 48 px, so "48 px at a ratio of 3" follows. The standard also says the attribute cannot mark a file as for small high-density icons, so which file is used remains the browser's choice; the plan's "select the most appropriate" leaves it there. Google is quoted as "a favicon that's larger than 48x48px" with "last updated 2026-10-27": both found. `apple-touch-icon` is in Google's `rel` list. "Multiple of 48" no longer appears. | yes |
| N1 | Kane chose (decision 25). The third limit is gone, and `docs/v2-design.md:432` says the rule allows either form and that Kane chose the one without the outline. All ten figures in that paragraph reproduce from `tokens.css`: 2.46, 1.86, 9.35, 10.14, 1.76, 1.58, 3.79, 5.01, 6.69/6.02, 8.85/7.97. | yes |
| N2 | `docs/v2-design.md:418` and `docs/v2-design.md:419` now name "the app's dark `canvas`" and "surface", and add that a browser's own tab colours are not among these grounds. | yes |
| N3 | `docs/v2-plan.md:728` cites Apple for the link and `180x180`. `sizes="180x180" href="touch-icon-iphone-retina.png"` and "Updated: 2016-12-12" are both on the page. The black fill is no longer claimed. A correction to my first review: "black" does occur in the guide, 3 times, all in its status-bar section; none is about icons, and "transparen…" occurs 0 times. | yes |
| N4 | `docs/v2-plan.md:730` quotes the standard, "In the absence of a link with the icon keyword" (capitalised in the source, mid-sentence in the plan). It also quotes Cloudflare word for word: "serve the contents of the `/index.html` file with a `200 OK` status". Cloudflare's flowchart sends a request with no Worker script and no matching asset to `/index.html` with 200. | yes |
| N5 | `docs/decisions.md:31` now names the declined option, and marks the description beside Kane's pick as the coordinator's. | yes |
| N6 | `stroke-brand` is in Change (line 723), in the test's class list (line 741) and in its breaks. Each of the four breaks names something in the `mark.svg` Kane was shown: the letter's fill on lines 4–5; the stem's 0.8 `brand` stroke on line 5; the food on lines 8, 9 and 11; and, for the dark rule, the `food-outline` stroke on line 6, which the dark form drops. | yes |
| N7 | `docs/v2-plan.md:750`: `git ls-files` by the builder, repeated by 21c's reviewer. | yes |
| N8 | The icon is named as new in §7.4.11 (line 593), in the plan's paragraph after the icon choices (line 731), and in "Captures for Kane" (line 756). | yes |
| N9 | `docs/v2-design.md:368` names the mark's food. Line 374 now says only `food-plate` changes in dark mode. | yes |

## Checks against the brief

1. **Earlier findings:** all ten are closed (table above). For S1, N3 and N4, each quoted source was opened and each quotation found word for word, with its date.
2. **Kane's words:**
   - Every Vietnamese quote in the changed lines matches the coordinator's account byte for byte (NFC). That covers Kane's five earlier answers, the new question, his pick "B, bỏ viền", the declined "A, giữ viền", the labels "A: có viền nâu, như ảnh bạn đã chọn" and "B: bỏ viền", and the description "Lá và cá hiện rõ hơn ở cỡ header; khác ảnh bạn đã chọn ở điểm này".
   - Decision 25 has the form of rows 21 and 22: the question, his pick, the coordinator's recommendation, the description beside the pick and the labels marked as the coordinator's, and the option he declined. Nothing gives Kane a reason.
   - §7.4.3's new paragraph states only the rule's figures and "Kane chose it without the outline (decision 25)".
   - §13, §7.4.11 and the plan say "as Kane chose" or "by Kane's choice", and nothing more.
   - One quoted string is in neither brief I was given: the coordinator's Vietnamese words beside sample 2 in decision 24, "Rõ nhất ở cỡ tab trình duyệt…". It is attributed to the coordinator, not to Kane, and it matches the English account in my first brief. Only the coordinator can confirm the exact text.
3. **New work in the fix:**
   - The HTML standard's sentence is the standard's, and the 48 px figure follows from it (S1 row above).
   - The GitHub render line can be run with a read of the API and `curl`, and needs no install. But the API leaves relative addresses unresolved (N1 below).
   - The home-screen icon is in "Captures for Kane" (line 756) as well as in the sources paragraph and §7.4.11.
4. **The build can follow the section:** "May touch" and `plan-scope.json` match path by path in both directions. The scope guard accepts one listed file of each kind and refuses `theme.css`. All four unit-test breaks name something `mark.svg` holds (N6 row).
5. **Whole verification:** green (table above), and `theme.test.ts` is unchanged at 109/109. The body is within the rules.
6. **The red job:** not this pull request's.
   - Run 51535365556 (`planted-defects`) has exactly one `baseline FAIL`, `npm test -w @poke-life/domain`, at `src/repair.test.ts:137`: `AssertionError: expected 49 to be greater than 50`.
   - The job reports 36 `problem:` lines. Each is `BASELINE_FAILS its check fails on the clean tree`, for a case whose check is that same command. The 38 other cases are `CAUGHT`.
   - I ran the unchanged test file 200 times on this head and 200 times on `main` (a worktree at `ff162132`), in one Vitest instance per tree. The only addition was a setup file that logs line 137's count with the same pass rule.
   - Head: 3 runs failed, with counts 49, 44 and 50. `main`: 2 failed, with counts 50 and 49. Both average 66.4 repaired bowls. The smallest count seen was 44.
   - Nothing this pull request changes can reach the test. `packages/`, `package.json` and `package-lock.json` are byte-identical to `main`; the pull request changes three documents, `plan-scope.json` and one assertion in `scripts/guards/`. The same job passed on `bdd7746f`.
   - The `unit` job runs the same file with `--coverage`, so it can fail the same way on any pull request, at roughly 1 in 80 runs. On this head it passed (`✓ … property: a bowl it returns is valid and on target…`).
   - Every other job on this head passed, by name: `agent-guard`, `api`, `audit`, `build`, `CodeRabbit`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck` and `unit`. `publish` and `review-verdict` were skipped.

**CodeRabbit on this head** (review of 07:41 UTC, two Minor findings):
- *Favicon contrast on browser tabs* (`docs/v2-design.md:593`). Its figure is right: 2.60:1 for `#c4471f` on `#323232`. The limit it asks for is already named: the §7.4.3 rows exclude browser tab colours, and 21c's Leaves list them as unchecked. True, and already a named limit; no change before the build.
- *§7.4.2's "only" omits `BowlMark` and the menu's sesame decoration* (`docs/v2-design.md:368`). True of `MenuPage.tsx:104` (`fill-food-sesame`). `BowlMark` sits in `drawings.svg` with the drawings (§7.4.8). Both omissions predate this pull request, which added only the mark. Not this pull request's; no condition.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The GitHub render step will meet relative addresses and take its fallback.** This needs no change before the build; it is a limit the 21c builder will meet. `docs/v2-plan.md:751` reads the README through `gh api … -H "Accept: application/vnd.github.html+json"` and then `curl`s both image addresses. The API returns relative addresses as written: `chalk/chalk` and `sindresorhus/awesome` come back with `<img … src="media/logo.svg"`, and this repository's `docs/design/market-table/README.md` with `href="screenshots/contact-sheet.png"`. A relative address cannot be `curl`ed, so the build will go to the section's own fallback: absolute `raw.githubusercontent.com` addresses on `main`, checked by the coordinator after the merge. That outcome is sound.

## Not verified

- The exact Vietnamese wording of the coordinator's description beside sample 2 (decision 24): it is in neither brief I was given.
- How github.com's own README view, as opposed to the API, resolves a relative `srcset`: the section checks this after 21c's push.
- iOS's handling of a transparent `apple-touch-icon`, and which icon each browser picks; neither changed since the first review.

```json
{
  "verdict": "pass",
  "commit": "ac0cc7c517217d535441665683ef04b0c8072aee",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The README render API returns relative image addresses as written, so 21c's GitHub check will take its absolute-address fallback; no change needed",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 751 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "Five files in all, three changed since bdd7746f, no product path: plan-scope prints 'Route: none needed (no product path changed).'; the two harness files are explained under ## Scope" },
    "tests_added": { "result": "pass", "reason": "The guards self-test pins row 21c by count, title and heading; line 41 at 30 fails it" },
    "failing_first": { "result": "pass", "reason": "Line 41 at 30 with row 21c: exit 1, 93/94, '31 !== 30'; the scope guard under 21c's title refuses apps/web/src/app/theme.css and accepts one listed file of each kind" },
    "no_comments": { "result": "pass", "reason": "The fix commit changes three Markdown files; the pull request adds no code comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git over origin/main..HEAD: no leaks; no .env tracked" },
    "live_scenario": { "result": "n/a", "reason": "Documents and one self-test line; the live scenario belongs to plan PR 21c" },
    "regression_case": { "result": "n/a", "reason": "Not a fix pull request: route none" }
  }
}
```

Verdict: pass

