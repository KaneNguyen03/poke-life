# Review 6497728769 on #95

- Reviewed commit: `f00f1a7e989a46cc2b0147708de1a71a6ead97aa`
- Submitted: 2026-12-24T14:50:17Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/95#pullrequestreview-6497728769

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit f00f1a7e989a46cc2b0147708de1a71a6ead97aa, run in a fresh scratch clone of the head on the owner's shared build host. The clone is a fast-forward of `main` 601ecc57: 4 commits ahead, 0 behind, no merge commit.

**Verdict: pass.** The mark, the favicons and the sources are the files Kane saw. The only differences are the two the plan names: the food's outline attribute is gone from `mark-dark.svg` and `lockup-dark.svg`. The new 180 px icon is the one the plan describes. The header is unchanged for screen readers, keyboards and layout. Every break the section names turns a test red. All 22 paths are in the section. Nothing I saw deploys on a merge. Two test gaps outside the section's named breaks are Notes.

Logs: [qa-logs pr/95/f00f1a7/review-20261224T144721Z](https://github.com/KaneNguyen03/poke-life/tree/00e8e0774122ad78923186dc30af8c4962fae8ca/pr/95/f00f1a7/review-20261224T144721Z). It holds every command's output, the break logs, and the comparison scripts. PNG captures are not kept there, but their measurements are.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Types | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 648, api 150 (+ dev-env 18), domain 204, contracts 11, config 99 |
| New unit cases | `vitest run Icon.test.tsx Header.test.tsx theme.test.ts ProductPhoto.test.tsx` | 168/168: Icon 3, Header 9, theme 117 (8 new mark pairs), ProductPhoto 39 (unchanged file) |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| E2E, whole suite | `npm run db:reset`, `npx playwright test` | 31 passed (2.6 min); new case `e2e/header.spec.ts:183` passes |
| Guards | `guards.test.mjs`; `plan-scope.mjs --pr 95`; `pr-title.mjs`; `doc-links.test.mjs` + `doc-links.mjs`; `no-exists-only-tests.mjs` | 94/94; `Route: plan PR 21c`, `22 changed, 0 outside the section.`; title ok; 15/15 and exit 0; 0 refused |
| CI on the head | `gh pr checks 95` | 25 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `secret-scan`, `qa-scripts`, `review-scorer-selftest`, `typecheck`, `unit`, CodeRabbit; `publish` skipped (tag only) |
| Merge result | `git merge-tree --write-tree origin/main f00f1a7e` | `a4eb89d2…`, the tree I tested |
| Live scenario | the section's "Live" lines (below) | pass |

### 1. The files against what Kane saw

| Committed file | Against | Result |
| --- | --- | --- |
| `apps/web/public/favicon-16.png`, `-32.png`, `-48.png` | the sample-2 file of the same name | sha256 equal: `1f7e0e5c…`, `cf331eaf…`, `f0f36fed…` |
| `docs/design/logo/mark.svg`, `mark-mono.svg`, `mark-mono-dark.svg`, `favicon.svg`, `favicon-16.svg`, `lockup.svg` | sample-2 | byte for byte |
| `docs/design/logo/mark-dark.svg` (875 B), `lockup-dark.svg` (162,670 B) | sample-2 (892 B, 162,687 B) | Each is sample-2 with one attribute removed: ` stroke="#5a3a28"` on the food's `<g>`. `cmp` shows nothing else differs. The food group keeps `stroke-width="1.2"`, round caps and joins. The salmon keeps its fill and its `#ffe1cf` fat lines, the leaf its fill. The letter keeps its fill and its 0.8 `#f2805c` stem stroke. |
| Committed `mark-dark.svg` on dark `surface` `#262019`, DPR 1 | render B (the render Kane picked) | 36 px: **0 of 1,296 pixels differ**. 32 px: 0 of 1,024. 288 px: 314 of 82,944 differ, max Δ 74. That 288 px residue comes from how the image was rendered, not from the file: sample-2's own `mark-dark.svg` against render A differs by 329 at 288 px and by 0 at 36 px. As a control, the committed file against render A differs by 52 at 36 px and 2,212 at 288 px. |
| `LetterMark`, by reading | `mark.svg` | Five shapes, each with the same element, geometry, transforms and paint, through token classes. Letter: `fill-brand`, even-odd. Stem, flag and foot: `fill-brand stroke-brand`, `strokeWidth="0.8"`, round join. Food group: `stroke-food-outline dark:stroke-none`, 1.2, round. Salmon: `rotate(20 21.3 15.4)`, `fill-food-salmon`, with `stroke-food-salmon-fat` lines. Leaf: `fill-food-greens-light`. The `<svg>` opens `viewBox="0 0 40 40" aria-hidden="true" focusable="false"`. `BowlMark` is unchanged: 0 lines of `Icon.tsx` are removed. |
| `LetterMark` in my build of the header, 1440 px, cropped at its box (132, 18, 36 × 36) | `mark.svg` / `mark-dark.svg` as `<img>` at 36 px on light `surface` / dark `surface` | **0 of 1,296 differ** in light and in dark |
| The author's four header captures | my head build's header, signed out, 1440 / 390, light / dark | **0 pixels differ** in all four |
| `apps/web/public/apple-touch-icon.png` | `favicon.svg` at 132 px, centred on a `#fbf5ec` square (my render) | 0 of 32,400 differ. 180 × 180, PNG colour type 2 (no alpha), every pixel opaque, all four corners `#fbf5ec`. It contains the letter and nothing else: 226 colours, all `#c4471f` and its anti-aliasing. **The margin:** the 40-grid image is inset 24 px on each side. The letter's own ink spans x 42–136 and y 40–149, so it is 95 × 110 px with margins of 42 left, 43 right, 40 top and 30 bottom. The ink sits 5 px below the square's centre because the letter is placed that way in its own 40 grid. |
| `docs/design/logo/lockup.png`, `lockup-dark.png` | the two lockup SVGs as `<img>` at 486 × 120, transparent | 0 pixels differ in each (alpha included). Both are 486 × 120. |
| The lockup SVGs' font | `apps/web/public/fonts/fraunces-latin-100_900.woff2` | Each SVG embeds one `data:font/woff2`, and its decoded sha256 is that file's: `7e744849…`. `apps/web/public/fonts/OFL-Fraunces.txt` is in the repository (since `f8c92cc0`). |

### 2. Breaks the section names (each made alone in the clone, run, reverted)

| Break | Command | Exit | Red test |
| --- | --- | --- | --- |
| letter `fill-brand` changed to `fill-ink` | `vitest run src/shared/ui/Icon.test.tsx` | 1 | `Icon.test.tsx:99` "draws the shapes of docs/design/logo/mark.svg…", `:105` "drops the food's outline under dark:…" |
| stem's `stroke-brand` removed | same | 1 | `:99`, `:105` |
| the leaf removed | same | 1 | `:99`, `:105` (4 shapes received, 5 expected) |
| `dark:stroke-none` removed | same | 1 | `:105` |
| `BowlMark` back in the header, import swapped (unit) | `vitest run src/app/Header.test.tsx` | 1 | `Header.test.tsx:156` "draws the letter mark, not the bowl mark…"; 8 others pass, `:146` "keeps the wordmark link text only…" among them |
| `BowlMark` back in the header (e2e) | `npm run build -w @poke-life/web && playwright test e2e/header.spec.ts -g "the Poke Life mark"` | 1 | `header.spec.ts:183`: `"letter": "rgb(240, 127, 79)"` received for `rgb(196, 71, 31)` / `rgb(242, 128, 92)`, `"salmonOutline": null` |
| `favicon-32` link at `/favicon-missing.png` | same | 1 | `header.spec.ts:183`: `- "image/png"` `+ "text/html"`. The preview answers 200 with the app's HTML. |
| light `--color-brand: #a93e1b` | `vitest run src/app/theme.test.ts` | 1 | `theme.test.ts:296` "light brand on dark canvas" and "… on dark surface", and the token-value test. Every older pair still passes. |
| light `--color-food-outline: #b39a88` | same | 1 | `theme.test.ts:296` "light food-outline on light canvas" and "… on light surface", and the token-value test |

### 3. Breaks of my own

| Break | Caught? |
| --- | --- |
| X1: `LetterMark` given `tabIndex={0}` in place of `focusable="false"`, so the mark becomes an empty tab stop | **No.** Unit 12/12 pass. The whole `e2e/header.spec.ts` passes, 3/3 (N1). |
| X6: `focusable="false"` removed | No: unit 12/12 pass. It does nothing in the browsers of the floor, where an SVG with no `tabindex` is not focusable. |
| X2: `viewBox` changed to `0 0 40 44` | Yes: `Icon.test.tsx:95` |
| X5: the stem's `strokeWidth` changed from 0.8 to 0.4 (a thinner stem) | Yes: `Icon.test.tsx:99`, `:105` |
| X3: the 32 px link's `sizes` changed to `16x16` | Yes: `header.spec.ts:183` (`- "icon 32x32"` `+ "icon 16x16"`) |
| X4: `apple-touch-icon` pointed at `/favicon-48.png` | **No.** The case passes, because the file answers 200 `image/png` (N2) |

Circular tests: none that matter. `Icon.test.tsx` reads its expected shapes from `docs/design/logo/mark.svg` and `mark-dark.svg`, not from the code. `Header.test.tsx:156` renders `LetterMark` to find it in the header, so it does not pin the drawing; `Icon.test.tsx` does.

### 4. What a merge changes outside the repository

- Workflows on `main` that run on a push to `main`: `agent-guard`, `ci`, `defect-register`, `docs`, `planted-defects`, `pr-guards` and `qa-scripts` run checks. `qa-log` writes to `qa-logs` through `save-log.sh`. `test-logs` (on `workflow_run`) also writes to `qa-logs`. `release.yml` publishes an image only for a `v*` tag. `uptime.yml` is scheduled and gated on `vars.UPTIME_ENABLED`, and it has no runs. No workflow names wrangler, Cloudflare or a deploy step. The only "deploy" is `prisma migrate deploy` against CI's own database.
- `wrangler.jsonc`: the assets in `./apps/web/dist`, `not_found_handling: single-page-application`, the custom domain route `poke.kanenguyen.com`, `workers_dev: false`, `preview_urls: false`. Only a Workers Builds connection inside Cloudflare would act on it.
- GitHub's API: 0 deployments and 0 environments. Combined status on the last six merges is `pending` with 0 statuses. No Cloudflare check run or check suite exists on the head or on the last five merges. Five other GitHub Apps with checks access open an empty suite on every push, the head included: Netlify, Vercel, Render, Checkly and Adaptable. Each suite stays `queued` with 0 runs, and none of these apps posted a deployment or a status.
- `poke.kanenguyen.com` does not resolve today: `curl` exits 6 and `getent` finds nothing.
- So the author's account holds as far as GitHub shows: a merge today deploys nothing. **What I could not see:** Cloudflare's side, that is whether Workers Builds is connected to this repository, and what the five apps above are configured to do. If a build were connected, a merge would publish the new header mark and the four icons to every visitor of the custom domain. Because `workers_dev` and `preview_urls` are off, nothing else would get a public address, and the domain does not resolve yet.

### 5. The header for every reader

I compared `main`'s build and the head's build (each built outside the clone and served by `vite preview` with the clone's own API). The 8 cells were 1440 and 390 px, light and dark, signed out and signed in through "Try the demo":

- The banner holds exactly one link named "Poke Life". The mark is an `<svg>` with `aria-hidden="true"` and `focusable="false"`, no `tabindex` (`tabIndex` −1), no role and no `<title>`. Playwright's ARIA snapshot of the banner is **identical** on `main` and the head in all 8 cells.
- The tab order is **identical** in all 8 cells. Signed out: Poke Life, Build a bowl, Cart, en, vi, Sign in. Signed in: Poke Life, Build a bowl, Orders, Cart, en, vi, Sign out.
- The mark is 36 × 36 at 1024, 1199, 1200 and 1440 px, and 32 × 32 at 1023 and 390 px. The header is 1440 × 73 at 1440 px. At 390 px it is 390 × 145 signed out and 390 × 206 signed in. The mark's box and every control's box are **the same to 0.01 px** on `main` and the head, so nothing moved. Pixels differ only inside the mark's box, apart from at most 82 pixels of text anti-aliasing at Δ ≤ 5/255.
- The theme: the app has no theme setting of its own. `dark:` and the dark tokens both follow `prefers-color-scheme` (`theme.css:240`), so the browser setting and the app's theme cannot disagree. The mark follows the same media query as the rest of the header: the letter is `rgb(196, 71, 31)` in light and `rgb(242, 128, 92)` in dark, and the food outline is `rgb(90, 58, 40)` in light and `none` in dark.

### 6. The icons in the page

- The built `apps/web/dist/index.html` has exactly four icon links and no others: `icon` 16x16, 32x32 and 48x48, and `apple-touch-icon`.
- Under `wrangler dev --local` (the Worker's static assets, with `dist/_headers` applied: "Parsed 1 valid header rule"), each of `/favicon-16.png`, `/favicon-32.png`, `/favicon-48.png` and `/apple-touch-icon.png` answers `200`, `Content-Type: image/png`. Each carries `content-security-policy: img-src 'self' data:` and `referrer-policy: no-referrer`, and its bytes equal the committed file.
- `/favicon.ico` (and `/favicon.svg`) answer `200 text/html`: the app's `index.html`, as the plan says.

### 7. The README

- At the head, `README.md` opens with `<picture>`. A `<source media="(prefers-color-scheme: dark)">` names `https://raw.githubusercontent.com/KaneNguyen03/poke-life/main/docs/design/logo/lockup-dark.png`. The `<img alt="Poke Life" width="243" height="60">` names `…/main/docs/design/logo/lockup.png`.
- `git ls-files` lists both PNGs.
- GitHub's contents API (`application/vnd.github.html+json`) at the head returns `<themed-picture>` with both addresses as written. Both `main` addresses answer `404` today. The same paths at the head's commit answer `200 image/png`, with the committed sha256.
- So a visitor of the repository's front page today sees the README as it was: no picture, and the README opens at "# Poke Life". After the merge, both addresses exist on `main`, and the front page should open with the lockup at 243 × 60 in the visitor's GitHub theme. That last step can only be checked after the merge.

### 8. The section followed

- `plan-scope.json`'s 21c list and the 22 changed paths are the same set.
- None of these changed: a `package.json`, the lockfile, `theme.css`, `ProductPhoto.tsx`, `ProductPhoto.test.tsx` or anything under `scripts/`. No render script, image tool or package is committed.

### 9. Hygiene

- No added comment: no `//`, `/*`, `<!--` or `#` comment in any added line.
- `gitleaks git` over `origin/main..f00f1a7e`: no leaks. It scanned 3 commits; the fourth, `7aac1c4b`, adds only PNGs.
- No `.env` is tracked.
- The six PNGs hold only `IHDR`, `IDAT` and `IEND` chunks: no text, time or EXIF chunk.
- No machine path, address or port is in any added line, outside the base64 or inside it as text, or in the body, the author's comment or the author's 19 saved files.
- The body has 33 lines of the author's own text, with the six headings in order. Its figures match mine: the test counts, 31/31, 94/94, the sizes and the hashes.

### CodeRabbit (review 6497358328 on f00f1a7e, two nitpicks)

- "Assert each icon's size and pixel dimensions": **valid as a test gap**, and the same gap as my X4, which I ran. It is a Note (N2), not a defect: every committed file matches its declared size.
- "Add a browser assertion for the leaf and chopsticks paint": **not valid as written.** The mark has no chopsticks: `Icon.tsx:50-55` is the stem. A change to `--color-food-greens-light` is caught by `theme.test.ts`'s token-value test, which turned red in both of my token breaks. The dark leaf is covered by `Icon.test.tsx:105`, as the comment itself concedes. No action.

## Blockers

None.

## Should fix

None.

## Notes

**N1. No test pins "the mark is not focusable".** `apps/web/src/shared/ui/Icon.test.tsx:96` matches only `^<svg viewBox="0 0 40 40" aria-hidden="true"`. I gave `LetterMark` `tabIndex={0}` in place of `focusable="false"` (X1). That made an empty, hidden tab stop before the "Poke Life" link, and it passed `Icon.test.tsx`, `Header.test.tsx` and the whole `e2e/header.spec.ts` (`06-mutants/X1-*.log`). The plan's Change names `focusable="false"`. Its Verification names only the prefix the test checks, so this is not one of the section's named breaks, and the head itself is correct: `Icon.tsx:43`. Suggested fix: extend the regex to `aria-hidden="true" focusable="false"`, and have the e2e case assert that the mark has no `tabindex`.

**N2. The icon links are not tied to their files.** `e2e/header.spec.ts:233` checks the `rel sizes` strings, and `:244` checks that each `href` answers 200 `image/png`. Pointing `apple-touch-icon` at `/favicon-48.png` passes (X4), and so would swapping the 16 and 32 `href`s (CodeRabbit's first nitpick). The committed links and files are right today: `apps/web/index.html:20-23`, and the PNGs' `IHDR` sizes are 16, 32, 48 and 180. Suggested fix: pair each `href` with its `sizes` and read the PNG's width and height.

## Not verified

- Cloudflare's side: whether Workers Builds or any of the five apps above would build on a merge.
- The README's lockup on GitHub's front page after the merge. Until then, the `main` addresses answer 404.
- The favicon in a real browser tab. The author's tab captures are on the build host. I compared their header captures (0 pixels differ), not their tab strips. I did not run a headed browser.
- The home-screen icon on an iPhone. iOS masks the corners itself.
- Render B's 288 px image differs from my 288 px render of the same file by 314 pixels. The same residue appears for sample-2's own file against render A, so I attribute it to the rendering, not the file.

## Checklist

- `scope`: pass. `plan-scope.mjs --pr 95` prints `Route: plan PR 21c` and `22 changed, 0 outside the section.`. The 21c list equals the changed paths.
- `tests_added`: pass. The PR adds `Icon.test.tsx` (3 cases), `Header.test.tsx:156`, 8 `theme.test.ts:296` pairs and `header.spec.ts:183`.
- `failing_first`: pass. The author's `breaks-unit.log` and `breaks-e2e.log` show each new case red under the section's breaks, with the command, exit 1 and the failing line. I reproduced every one. The `<svg>` case (`:95`) goes red under my X2.
- `no_comments`: pass. No added comment.
- `no_secrets`: pass. gitleaks found no leaks, no `.env` is tracked, and the PNGs have no text chunks.
- `live_scenario`: pass. After `npm run db:reset` and `npm run dev`, `/` shows the mark beside "Poke Life" in each scheme at 1440 and 390 px: 36 / 32 px, letter `rgb(196, 71, 31)` / `rgb(242, 128, 92)`, food outline `rgb(90, 58, 40)` / `none`. `curl -sI` of each icon gives `200` and `Content-Type: image/png`.
- `regression_case`: n/a. This is the plan route, not a fix.

```json
{
  "verdict": "pass",
  "commit": "f00f1a7e989a46cc2b0147708de1a71a6ead97aa",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "No test pins that the mark is not focusable: tabIndex={0} on LetterMark passes unit and the whole header e2e spec",
      "evidence": [{ "file": "apps/web/src/shared/ui/Icon.test.tsx", "line": 96 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The e2e case does not tie each icon link to its file and size: apple-touch-icon pointed at favicon-48.png passes",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 244 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route: plan PR 21c, 22 changed, 0 outside the section; plan-scope.json 21c equals the 22 changed paths" },
    "tests_added": { "result": "pass", "reason": "Icon.test.tsx (3), Header.test.tsx:156, eight theme.test.ts:296 pairs, e2e/header.spec.ts:183" },
    "failing_first": { "result": "pass", "reason": "the author's breaks-unit.log and breaks-e2e.log show each new case red (exit 1, failing line) under the section's breaks; reproduced here, and the svg case red under X2" },
    "no_comments": { "result": "pass", "reason": "no //, /*, <!-- or # comment in any added line" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..f00f1a7e: no leaks; no .env tracked; PNGs hold only IHDR, IDAT, IEND" },
    "live_scenario": { "result": "pass", "reason": "db:reset and npm run dev: the mark beside Poke Life in light and dark at 1440 and 390 px; each icon answers 200 image/png" },
    "regression_case": { "result": "n/a", "reason": "plan route (plan PR 21c), not a fix pull request" }
  }
}
```

Verdict: pass

