# Review 6492542138 on #93

- Reviewed commit: `bdd7746f4929e95258a27f4e95b5e9309f4ba7f1`
- Submitted: 2026-12-24T07:08:35Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/93#pullrequestreview-6492542138

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit bdd7746f4929e95258a27f4e95b5e9309f4ba7f1, run in a fresh scratch clone of that commit (on `main` ff162132, not behind) on the build host.

**Pass with conditions.** Every sentence that names Kane quotes him exactly, or marks the words as the builders'. The plan section can be built and verified on the build host as written. Every figure checks out. One reason in the section gives a Google rule that Google's current documentation does not state (S1).

Logs: [qa-logs pr/93/bdd7746/review-20261224T070526Z](https://github.com/KaneNguyen03/poke-life/tree/b05f13cda81a7938a3f95c2d726feda6334bd159/pr/93/bdd7746/review-20261224T070526Z). No command made a model call: every `ANTHROPIC_*` variable was removed from each command's environment.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 94/94 |
| Failing first | the same, with line 41 put back to 30 | exit 1, 93/94, `FAIL every PR in the plan table has a section…`, `31 !== 30` |
| Other self-tests | `defect-register.test.mjs`, `doc-links.test.mjs`, `module-table.test.mjs` | 17/17, 15/15, 11/11 |
| Guards | `doc-links.mjs`, `pr-title.mjs --title "<title>"`, `module-table.mjs`, `defect-register.mjs`, `v1-checks.mjs`, `no-exists-only-tests.mjs` | all exit 0: 39 files and 237 links; title ok; 15 rows; 31 entries with 0 problems; 8/8; 120 checked |
| Route | `node scripts/guards/plan-scope.mjs --pr 93` | exit 0, `Route: none needed (no product path changed).`, harness: `docs/process/plan-scope.json`, `scripts/guards/guards.test.mjs` |
| Harness list | `harness-change.mjs --base origin/main` | the same two files; the PR has the `harness` label |
| Theme test | `npx vitest run src/app/theme.test.ts` (file unchanged from `main`) | 109/109 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | 4 commits, no leaks |
| Merge | `git merge-tree --write-tree origin/main bdd7746f` | `2659d9f3`, the same as the tested tree |
| CI on the head | `gh pr checks 93`, check runs of `bdd7746f` | 24 pass. `CodeRabbit` and `publish` skipped. All 26 runs are on `bdd7746f`. The logs of `guards-selftest`, `plan-scope`, `harness-change`, `docs-links` and `pr-title` match the local runs. |
| Contrast | `probes/contrast.py` over `docs/design/market-table/tokens.css`, WCAG 2.2, truncated | all 8 new rows, the 2 changed rows and the 9 figures in sentences reproduced exactly (table below) |
| Body | 35 lines of the author's text, `## Why` … `## Verification` in order | within the 40-line rule; its figures match mine |
| Hygiene | added lines grepped for code comments, paths, hosts, IPs and keys | none (the only hits are the word "token") |
| CodeRabbit | PR comments | the review limit was reached and no review was posted, so there are no findings to class |

**Breaks of the harness change** (each made in the clone, run, then reverted; all caught):

| # | Break | Command | Exit, catch |
| --- | --- | --- | --- |
| B1 | drop section `21c` from `plan-scope.json` | `guards.test.mjs` | 1, `FAIL every PR in the plan table has a section with the same title` |
| B2 | drop the `## PR 21c` heading | `guards.test.mjs` | 1, `FAIL #54 N7: every ## PR heading…` |
| B3 | drop the 21c table row | `guards.test.mjs` | 1, both tests above fail |
| B4 | change 21c's title in `plan-scope.json` | `guards.test.mjs` | 1, section-title test |
| B5 | drop the row, the heading and the section together | `guards.test.mjs` | 1, `31` pinned vs 30 rows |
| B6 | add a complete extra row 21d (row, heading, section) | `guards.test.mjs` | 1, 32 rows vs 31 |
| B7 | break decision 24's `v2-design.md` link | `doc-links.mjs` | 1, `docs/decisions.md: v2-desgn.md (no such file)` |

**The scope guard as 21c will meet it.** I used a scratch branch that was never pushed, with the base set to this head (`main` after the merge). The title was 21c's and the body was empty.

| # | Change | Result |
| --- | --- | --- |
| S1 | one file of each kind the section lists (10) | exit 0, `10 changed, 0 outside the section.` |
| S2 | all 22 listed paths | exit 0, `22 changed, 0 outside the section.` |
| S3–S8 | the same plus `apps/web/src/app/theme.css`; `apps/api/src/main.ts`; `apps/web/public/favicon.ico`; `apps/web/public/favicon.svg`; `apps/web/src/shared/ui/ProductPhoto.tsx`; `apps/web/public/site.webmanifest` | each exit 1, `1 outside the section`, `NOT EXPLAINED: <that path>` |

`plan-scope.json`'s `21c` equals the section's "May touch" list path by path, in both directions: 22 paths after brace expansion.

**Contrast**, from `tokens.css` (exact value in brackets):

| Pair | Light | Dark |
| --- | --- | --- |
| `brand` on `canvas` / `surface` | 4.53 / 4.92 | 6.83 / 6.15 |
| light `brand` on dark `canvas` / `surface` | — | 3.63 (3.6371) / 3.27 (3.2756) |
| `food-outline` on `canvas` / `surface` | 9.35 / 10.14 | (1.76 / 1.58) |
| `food-salmon` on `canvas` / `surface` | (2.46 / 2.67) | 6.69 / 6.02 |
| `food-greens-light` on `canvas` / `surface` | (1.86 / 2.02) | 8.85 / 7.97 |

In the sentences: outline on salmon 3.79; fat lines on salmon 2.15. The mutants: `#a93e1b` gives 2.89 and 2.60 on the dark grounds, and 5.09 or more on every light ground (white on it is 6.19); `#b39a88` gives 2.45 on `canvas`. All match the PR.

## Checks against the brief

1. **Verification repeated.** The results are in the table above. Every CI job passed on the head.
2. **Kane's words.** 13 added lines name Kane. His five quotes match his words byte for byte (NFC), each against the question he answered: decision 24, §7.4.11, §13 and the body. Each description of sample 2 is marked as the builders' ("The builders' reading, not Kane's words"; "The samples and their names were the builders', not Kane's"). §13 says only that the mark is sample 2's p, with his pick. None of the coordinator's choices (two pull requests, the share image asked later, `BowlMark` kept for the empty photo) is given to Kane. Form of decision 24: see N5.
3. **The section as built.** Every path is used by the build, and none is missing.
   - `Header.test.tsx` and `e2e/header.spec.ts` exist already. `Icon.test.tsx` does not.
   - `playwright.config.ts` runs `e2e/*.spec.ts` against `vite preview`, which serves `public/`. The e2e job picks the spec up as it is.
   - `Header.tsx:122` holds `size-8 lg:size-9`, and `BowlMark` opens with `viewBox="0 0 40 40" aria-hidden="true" focusable="false"`. `ProductPhoto.test.tsx:177` pins that opening tag.
   - `theme.test.ts` already reads the reference `tokens.css`, so `Icon.test.tsx` reading `docs/design/logo/mark.svg` has a precedent.
   - Nothing 21c touches overlaps the 31 files of #91 (21b) or 21b's scope. 22 shares `README.md` and waits for 21c.
   - "That makes 30 PRs" is right. The plan counts every row but row 0 (the plan PR itself): 26 rows gave "25 PRs" in the revision of 2026-11-29, 30 rows gave "29" on 2026-12-09, and 31 rows give 30.
4. **Verification on the build host.** Every line can run with what is installed.
   - `xvfb-run` and `Xvfb` are present, and so is Playwright's headed `chromium-1255`.
   - The capture route works. On a blank page of my own, headed Chromium under `xvfb-run -s "… -fbdir <dir>"` showed the tab strip with the favicon. The XWD screen file was converted to PNG by a 40-line script using `node:zlib` only (`probes/capture.mjs`).
   - `curl -sI` against Vite dev answers `200` with the file's type for files in `public/`. A missing `.png` gets `200 text/html`, so the section's content-type test tells the two apart.
5. **Icon choices.**
   - The HTML standard says the user agent picks the most appropriate icon "according to the type, media, and sizes attributes".
   - Google: see S1.
   - Apple's guide confirms `apple-touch-icon` and lists `180x180` for an iPhone at retina density, but says nothing about transparency (N3).
   - SVG icon: the section's reason is conditional and true by construction.
   - `/favicon.ico`: the HTML standard fetches it only "in the absence of a link with the icon keyword". This site answers it with `index.html` and status 200 (N4).
   - GitHub's docs say a `<picture>` with `prefers-color-scheme` "changes depending on whether a visitor is using light or dark mode", and link to GitHub's theme settings. GitHub's renderer wraps the element in `<themed-picture>`. Relative `srcset` paths: see Not verified.
6. **The mark against what Kane saw.** The idea, the forms, the sizes (36 px in the desktop mock and 32 px in the phone mock), the lockup's 8 px gap and 26 px words, and the favicon as the letter alone all match the sample-2 page and files. The differences are the dark mark and dark lockup without the outline, which the plan states; N1 covers how the design describes that removal. The one difference the documents do not state is the new 180 px home-screen icon (N8). Of the source SVGs, only `mark-dark.svg` and `lockup-dark.svg` differ, and `lockup-dark.png` follows from the second.
7. **Contrast.** All figures are right. The favicon clears 3:1 by 0.64 on dark `canvas` and 0.28 on dark `surface` (N2).
8. **The harness line.** Line 41 is the only change in the file, and the only number under `scripts/guards/` that a new plan row moves. The other plan readers (`defect-register.mjs`, the heading test) pass unchanged. No guard is weaker: a row without a section, or a section without a row, still fails whatever the count is (B1–B5).
9. **Scope and hygiene.** Five files, no product path, route none. The `harness` label is right. The body is within the rules, and `doc-links` passes. Nothing internal is in an added line.

## Blockers

None.

## Should fix

**S1. The 48 px icon's reason names a Google rule that Google's current page does not state.** `docs/v2-plan.md:727` says the 48 px file serves "a search result's, which Google asks to be a multiple of 48 px". Google Search Central, "Define a favicon to show in search results", was last updated 2026-10-27 UTC. It says: "Your favicon must be a square (1:1 aspect ratio) that's at least 8x8px. While the minimum size requirement is 8x8px, we recommend using a favicon that's larger than 48x48px". "Multiple of 48" appears 0 times on the page. The same page lists `apple-touch-icon` among the `rel` values Google reads, so the 180 px icon is the one a search result can use. The plan is the record the build obeys, and this is a claim about a vendor that is not so. Fix: quote Google's current wording, and say that Google also reads `apple-touch-icon`. Or give the 48 px file a reason that does not rest on Google. Whether to keep the file is the builders' call.

## Notes

**N1. The third limit is the builders' choice, not a consequence of §7.4.3.** `docs/v2-design.md:431` says the outline "is left out" in dark mode because it measures 1.76 and 1.58:1 on the dark grounds.
- With the outline kept, the food's edge against its neighbour is outline on salmon, 3.79, and outline on greens, 5.01, both at or above 3:1. The outline itself merges into the ground. §7.4.11 already treats outline on salmon as an inner pair with no minimum.
- The page Kane saw labelled `food-outline` in dark mode "not relied on". He saw the outline in the dark mark and in the dark header mocks at 36 and 32 px.
- I rendered the dark mark as shown and without the outline, on dark `surface` at device pixel ratio 1. At 36 px, 52 of 1296 pixels differ and 12 of them by more than 48 levels.
- The difference is in the leaf. With the outline it is a brown smudge with one or two green pixels; without it, a clear green fleck. The salmon looks the same.
- The outline does not keep the salmon and the leaf apart: they never touch, and the outline only narrows the dark gap between them.
- The plan (line 732) and the body state the difference. Suggest saying in §7.4.3 that this is the builders' reading and that Kane saw the outline, so he can be shown the two renders.

**N2. The favicon rows say "in a dark browser" but measure the app's dark grounds.** `docs/v2-design.md:418` and `docs/v2-design.md:419` label the rows "the favicon's letter in a dark browser", yet line 374 says "a browser tab does not follow the app's theme". The light `brand` stays above 3:1 only on grounds darker than neutral grey `#272727` (relative luminance 0.0211 or less). 21c's Leaves says browser tab colours were not checked. Suggest naming the use "the favicon's letter on the app's dark grounds".

**N3. The black fill behind a transparent home-screen icon is not in Apple's documentation.** `docs/v2-plan.md:728` states it as Apple's behaviour. Apple's Safari Web Content Guide, "Configuring Web Applications", confirms the link and the 180 × 180 size, but "black" and "transparen…" appear 0 times. The opaque `canvas` square stands without the claim. Mark it as observed behaviour, or drop it.

**N4. What this site answers for `/favicon.ico` is left out.** `docs/v2-plan.md:730` is right that no browser on the floor asks for it when the page links icons. But `wrangler.jsonc:6` sets `"not_found_handling": "single-page-application"` and there is no `main`. Cloudflare's page says that when a request "does not match a file in the `assets.directory`, Workers will serve the contents of the `/index.html` file with a `200 OK` status". So a client that asks anyway gets the app's HTML as its icon, with 200. Locally, Vite dev answers 404. This is harmless, and worth one clause.

**N5. Decision 24 leaves out what rows 21 and 22 record.** `docs/decisions.md:31` does not name the option Kane declined: using the bowl the header already draws. It also does not say that the words beside the option he picked (that sample 2 is the clearest at tab size, goes with the wordmark's typeface, and shows the food only from header size up) were the coordinator's. Nothing is misattributed; a later reader just cannot see the alternative.

**N6. The class list leaves out `stroke-brand`.** `docs/v2-plan.md:723` maps `#c4471f` to `fill-brand` only. In the `mark.svg` Kane was shown (line 5), the stem, flag and foot are filled and also stroked in `brand` at 0.8. A `LetterMark` built from the list draws them 0.8 thinner than he saw, and an `Icon.test.tsx` written from the list cannot pin the stroke. Add `stroke-brand`.

**N7. `doc-links` does not check the files a `<picture>` names.** `docs/v2-plan.md:750` pairs "`doc-links.mjs` passes" with "the two files the README's `<picture>` names exist". I added a `<picture>` that names two missing PNGs to `README.md`, and `doc-links.mjs` exited 0. The second half of that line is a check by hand for 21c's reviewer, and the plan could say so.

**N8. The 180 px home-screen icon is new, and the plan does not say Kane has not seen it.** `docs/v2-design.md:592` lists it among the favicon forms, "on an opaque `canvas` square". Kane saw the letter at 16, 32 and 48 px on a transparent background. The plan's list of differences (line 732) names only `mark-dark.svg` and `lockup-dark.svg`. Add it to that list, or to the captures for Kane.

**N9. §7.4.2 still says the food colours are for the ingredient drawings only.** `docs/v2-design.md:368` says the `--color-food-*` tokens "colour the ingredient drawings only (§7.4.8)". §7.4.11 now colours the mark's salmon and leaf with them. One-line fix: "the ingredient drawings (§7.4.8) and the mark's food (§7.4.11)". Line 374's "A food colour has the same value in both schemes" holds for the mark's three colours, but not for `food-plate`.

## Not verified

- Which icon each browser on the floor picks when offered PNG sizes, an SVG, or both: the HTML standard leaves the choice to the user agent. Whether iOS Safari 16 reads `rel="icon"` at all.
- That iOS fills a transparent `apple-touch-icon` black (N3). No Apple device is on this host.
- That GitHub rewrites a relative `srcset` in a repository README. GitHub's documentation shows absolute URLs only. The Markdown render API, which has no file context, left the relative paths as written.
- The favicon against a real browser's dark tab colours (N2).
- The e2e suite and the live scenario: this PR changes no product path, and both belong to 21c.

```json
{
  "verdict": "pass with conditions",
  "commit": "bdd7746f4929e95258a27f4e95b5e9309f4ba7f1",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The 48 px icon's reason says Google asks for a multiple of 48 px; Google's page (updated 2026-10-27) recommends larger than 48x48 and reads apple-touch-icon",
      "evidence": [
        { "file": "docs/v2-plan.md", "line": 727 },
        { "link": "https://developers.google.com/search/docs/appearance/favicon-in-search" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The third limit is the builders' choice: with the outline kept, outline on salmon 3.79 and on greens 5.01 carry the edge; at 36 px the leaf is what changes",
      "evidence": [{ "file": "docs/v2-design.md", "line": 431 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Favicon rows say 'in a dark browser' but measure the app's dark grounds; margin 0.64 and 0.28, below 3:1 on any grey lighter than #272727",
      "evidence": [{ "file": "docs/v2-design.md", "line": 418 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The black fill behind a transparent apple-touch-icon is not in Apple's documentation",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 728 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "/favicon.ico is answered with index.html and 200 by the SPA fallback; the section does not say so",
      "evidence": [{ "file": "wrangler.jsonc", "line": 6 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Decision 24 omits the declined option and that the words beside the picked option were the coordinator's",
      "evidence": [{ "file": "docs/decisions.md", "line": 31 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "The class list lacks stroke-brand for the stem's 0.8 brand stroke in mark.svg",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 723 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "doc-links does not check files named in a README picture element",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 750 }]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "The 180 px home-screen icon was not among what Kane saw and is not listed as new",
      "evidence": [{ "file": "docs/v2-design.md", "line": 592 }]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "Design 7.4.2 still says food tokens colour the ingredient drawings only",
      "evidence": [{ "file": "docs/v2-design.md", "line": 368 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "Five files, no product path: plan-scope prints 'Route: none needed (no product path changed).'; the two harness files are explained under ## Scope" },
    "tests_added": { "result": "pass", "reason": "The guards self-test pins the new row by count, title and heading; dropping the row, the heading or the section fails it (B1-B5)" },
    "failing_first": { "result": "pass", "reason": "With line 41 at 30 and row 21c present the self-test is red, 93/94 with '31 !== 30' (author's log and mine); the scope guard refuses theme.css, apps/api, favicon.ico, favicon.svg, a manifest and ProductPhoto.tsx under 21c's title (S3-S8)" },
    "no_comments": { "result": "pass", "reason": "The diff adds Markdown, JSON and one changed assertion; no code comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git over origin/main..HEAD: 4 commits, no leaks; no .env tracked" },
    "live_scenario": { "result": "n/a", "reason": "Documents and one self-test line; the section's live scenario belongs to the build, 21c" },
    "regression_case": { "result": "n/a", "reason": "Not a fix pull request: route none" }
  }
}
```

Verdict: pass with conditions

