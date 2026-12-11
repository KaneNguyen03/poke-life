# Review 6298509234 on #59

- Reviewed commit: `2a0f6488b5e0c6cd44035721a576f2d20dcb1773`
- Submitted: 2026-12-11T12:21:58Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/59#pullrequestreview-6298509234

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 2a0f6488b5e0c6cd44035721a576f2d20dcb1773, run in a fresh scratch clone of that commit merged with `main` b613d9f (a fast-forward; `main` has since moved to e3f0385 with #57, which touches no file of this PR).

**Verdict: fail.** One defect against design §7.4.7, which 13c may not fix: in dark mode every photo circle lacks the 1 px `line` ring, because the `shadow-photo` utility never reads the dark `--shadow-photo`. The fix is one class. Everything else holds: the forty files are the supplied set byte for byte with no metadata, each browser fetch is the smallest file that fills the circle, the twenty drawings equal the reference, and every automated check passes. Four Should-fix items remain: three test gaps and one large-text regression on `/build`.

Logs: [review-20261211T102733Z](https://github.com/KaneNguyen03/poke-life/tree/bb25bfab3fe802d7adf9f979ac5181a7a2739b1c/pr/59/2a0f648/review-20261211T102733Z) (paths and ports redacted; captures are not kept there, and the coordinator holds them).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, nothing added |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: contracts 11, domain 191, API 116 + 22 + 18 `node --test`, web 411 |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0, 27 files, 268 tests |
| E2E | `npm run test:e2e` | exit 0, 13 passed; `git diff origin/main...HEAD -- e2e` is empty |
| Guards | `node scripts/guards/guards.test.mjs` | 75/75 |
| Scope, title | `node scripts/guards/plan-scope.mjs --pr 59`, `pr-title.mjs` | exit 0: 54 changed, 1 outside (`theme.test.ts`, named under `## Scope`); title ok |
| Secrets | `gitleaks git . --log-opts="origin/main..2a0f648" --redact` | no leaks (the first commit is binary only, so it reports 6 commits) |
| Merge result | `git merge-tree --write-tree origin/main 2a0f648` | `0065b8fd`, the tree I tested |
| CI | `gh pr checks 59`, job logs | 22/22 pass on 2a0f648; unit 11/191/116/411, api 268, e2e 13, as here |
| Files | own RIFF parser over the 40 files and the supplied set | 40 = 10 slugs × 192/384/768/1024; each sha256 equal to its supplied twin; max 166,850 bytes; each one `VP8 ` chunk of its named pixel width, no `VP8X`, `EXIF`, `XMP `, `ICCP` or other chunk, nothing after the RIFF end; no other binary, PNG or image tooling in any commit |
| Image metadata | keyword and printable-run scan of each file | nothing: the longest printable run is 15 bytes, and 3 three-letter chance matches sit inside the VP8 bitstream (`matcha-mochi-1024.webp`, `tropical-shrimp-1024.webp`) |
| Private details | each commit's message and diff; the author's `qa-logs/pr/59` | none: only the commit identity `main` already uses, stack-trace column numbers under a redacted path, and `main`'s `hunter2` test fixture |
| Comments | added lines with `//`, `/*`, `{/*`, `<!--` | none (two hits are `https://` strings in a test) |
| Motion | added `transition-*` classes in TSX | none |
| Drawings | rendered each of the 20, compared element by element (tag, geometry, paint) with `drawings.svg` | 20/20 identical; no literal colour in either component |
| Tokens | `--color-food-*` in `theme.css` against `tokens.css` | 43 light and the dark `--color-food-plate`, 0 differences |

### Break table (one break per job this PR touches)

| Job | Break | Exit |
| --- | --- | --- |
| lint | unused variable in `ProductPhoto.tsx` | 1, `@typescript-eslint/no-unused-vars` |
| typecheck | `string[]` assigned to `number[]` in `ProductPhoto.tsx` | 2, TS2322 |
| build | import of a missing module in `IngredientDrawing.tsx` | 1, build failed |
| api | seed `photoUrl` gives the 768 file (Q9), or miso soup no `imageUrl` (Q37) | 1, `seed.int.test.ts` |
| unit | the mutants below | many killed |

### Mutation run (43, one at a time, `vitest run` of the file named, reverted and checked by sha256)

Killed (26): M33 food token `#000000`, M34 `unicode-range` swapped between Be Vietnam Pro 400 latin and vietnamese, M35 `font-display: block` (so conditions S2 and N4 of #56 now hold); Q1 768 dropped from `srcset`; Q2 `sizes` at 48rem; Q3 `sizes` without the ratio; Q4 gyoza ratio 0.46; Q5 no-URL fallback as `<img alt="">`; Q6 Vietnamese alt with the English name; Q7 salmon and tuna drawings swapped; Q9 seed URL at 768; Q10 `decoding="sync"`; Q11 bowl card eager; Q15 `aria-hidden` removed; Q16 tofu tinted with its own colour; Q17 and Q18 the own-property checks reverted; Q19 a side with the bowl alt; Q20 `decorative` ignored; Q28 `Math.round`; Q29 `width` 768; Q30 hero without `fetchpriority`; Q31 dark plate removed; Q37 miso without `imageUrl`; Q39 a PNG beside the WebP files.

Survived (17, exit 0, 411 web tests passing): Q8 footer inside `main`; Q12 crop `scale(1/--bowl)`; Q13 crop removed; Q14 `lg:size-(--size-wide)` removed; Q21 footer `text-sm`; Q22 and Q23 either footer string changed; Q24 a side card with the bowl place; Q25 the card's photo removed; Q26 builder drawing keyed by the English name; Q27 builder drawing untinted; Q32 a bare `transition-transform`; Q33 the drawing's `text-food-outline` removed; Q34 the plate as `bg-surface`; Q35 the circle without `rounded-full`; Q36 the circle without `shadow-photo`; Q38 `classic-salmon-1024.webp` replaced by the 768 px file. Each change, command and output is in `mutants/` of the logs.

No test reads its expected value from the code under test: `theme.test.ts` and `IngredientDrawing.test.tsx` read the reference files, and `ProductPhoto.test.tsx` holds its own literals.

## Live scenario (plan 13b, Live), on 2a0f648 from `npm run db:reset`, `npm run dev`, Playwright Chromium 1255, no demo session

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| `GET /api/v1/products` | 10 products, each its own `/images/products/<slug>-1024.webp` | 10, 10 distinct URLs, each its own slug; prices and kcal as on `main` | pass |
| `/` and `/build`, 2 widths × 2 schemes × 2 languages | each card its own dish in a circle, no grey table, rim kept; each ingredient its drawing | 16 captures, no horizontal overflow at 100 %; the circle measured below; 20 drawings on every builder row; **dark: no 1 px `line` ring on the circle (B1)** | **fail** |
| Network of `/` at 1440 | only `.webp`, one width per photo, the `srcset` pick | 10 requests, 1 per photo, 0 `.png`, each the smallest width ≥ `sizes` | pass |
| Accessibility tree | alt in the page's language | all 10 right in English and Vietnamese | pass |
| Footer | "Dish photos are AI-generated." / "Ảnh món ăn được tạo bằng AI."; README "Credits" | both, as `contentinfo` right after `main`; README says it | pass |
| `/` against `menu-390.png`, `menu-1440.png` | no difference is a defect | B1 in dark; the rest are content, spec or 13c's (below) | **fail** |

**Fetches** (item 4). At 390 and 1440, DPR 1, 2 and 3, all 60 photo fetches are the smallest file at least `sizes` × DPR wide; one request per photo, no PNG. Total photo bytes for `/`: 390 px 341,584 / 811,308 / 1,149,482; 1440 px 381,404 / 909,156 / 1,192,512 (DPR 1 / 2 / 3). Every card photo is `loading="lazy"`, `decoding="async"`, 1024 × 1024. On the first screen that is Classic Salmon at 390 and the six bowls at 1440: lazy, as the §7.4.7 table sets for bowl cards (N3). **Layout shift:** with the photos blocked and then loaded, every card's height is the same (10/10 at both widths), so a photo arriving moves nothing. **Alt text** from the accessibility tree: "Classic Salmon poke bowl, from above" / "Bát Cá hồi truyền thống, nhìn từ trên xuống", "Miso soup, from above" / "Súp miso, nhìn từ trên xuống". Rendered with `decorative`, and with no URL, Chromium's tree holds no image node.

**My derivation against the code** (written before reading it, `01-derivation-productphoto.md` in the logs). The code matches it on every point: the four widths, `sizes` = diameter × 1.03 ÷ ratio at each of the five places, `--bowl`, the static `scale` outside the motion guard, the attributes, the loading, the alt texts, one source with ratio 1 for any other URL, and nothing announced with no URL. One quirk: Salmon & Tuna Duo's phone `sizes` is 413 px where the exact value is 412 (N4).

**The circle, measured** (item 5). For each capture (DPR 2, light), I sampled 360 points at 1 and at 2 css px inside the circle's edge. A sample counts as table when it is the table's neutral grey (L < 60, chroma ≤ 5) next to the bowl. The rim position and the visible ceramic come from a radial lightness scan of the 1024 source against the crop radius R/1.03. A zoomed tile of each worst angle and a sheet of all ten circles confirm what the numbers say.

| Photo | Circle (px) 390 / 1440 | Table samples (1 px + 2 px) 390 / 1440 | Bowl's outer edge / R (median) | Visible ceramic inside the circle (css px, median) | Result |
| --- | --- | --- | --- | --- | --- |
| classic-salmon | 232 / 240 | 0+0 / 0+0 | 1.003 | 13.0 | no table, rim kept |
| garden-tofu | 232 / 240 | 0+0 / 0+0 | 0.997 | 11.8 | no table, rim kept |
| salmon-tuna-duo | 232 / 240 | 1+0 / 3+0 | 0.987 | 18.7 | no table, rim kept |
| spicy-tuna | 232 / 240 | 0+0 / 0+1 | 0.991 | 14.2 | no table, rim kept |
| teriyaki-chicken | 232 / 240 | 1+0 / 2+0 | 1.026 | 1.1 | no table, rim kept (thinnest) |
| tropical-shrimp | 232 / 240 | 0+0 / 0+0 | 0.997 | 6.1 | no table, rim kept |
| gyoza | 104 / 132 | 0+0 / 0+0 | 0.999 | 11.8 | no table, rim kept |
| matcha-mochi | 104 / 132 | 0+0 / 0+0 | 0.991 | 9.3 | no table, rim kept |
| miso-soup | 104 / 132 | 0+0 / 0+0 | 0.984 | 8.4 | no table, rim kept |
| salted-edamame | 104 / 132 | 0+0 / 0+2 | 0.996 | 9.4 | no table, rim kept |

The 0 to 3 table samples per circle are isolated ceramic speckles (no arc wider than 1°). The crop at 0.971 R falls inside the bowl's outer edge at every angle I checked. A limit of the method is under "Not verified".

**Drawings** (item 6). 20/20 identical to their `drawings.svg` symbols (element, geometry, paint). Each is `aria-hidden`. `yuzu-kosho`, `constructor`, `__proto__`, `toString`, `hasOwnProperty`, `valueOf` and `""` all draw the fallback with the `surface-muted` tint. In dark mode all twenty stay legible: outline against disc is at least 5.37:1 (light 6.52:1), and the disc against the card is at least 8.54:1 in dark. `ProductPhoto` with `/images/products/{constructor,__proto__,toString,hasOwnProperty,}-1024.webp` gives one source with ratio 1.

**Must not change** (item 9). Against `main`'s web on the same API, `/` and `/build` have the same test ids, `data-field`s, `data-action`s, `data-category`s, button and link names, `aria-label`s and card attributes (`data-testid data-slug data-available class`, accessible name "Add to cart: {name}"). There is one `main`, and the footer is its next sibling; the only accessibility-tree difference is the new `contentinfo`. The only changes to existing test files are one test added to `seed.int.test.ts` (+17/−0) and 13a's `theme.test.ts`; the tests of PRs 6 to 12 are untouched.

**Against the reference** (item 10). The author's list holds. These are 13c's (each is in 13c's Change list): the hero, the demo panel and the banner; the photo overlapping the card top, the centred Fraunces name, the kcal pill and the bag-plus icon; four side columns at 1440 and horizontal side cards at 390; the phone summary that covers the first base rows in a full-page capture (unchanged here). Content: the API's product order, cart 0 against 2, the sides' own photos. Spec: the replacement Teriyaki Chicken photo and the footer. The circle sizes equal the reference's (232/240 and 104/132). The dark and Vietnamese first screens show no defect apart from B1. `ProductPhoto` takes no `className`, and 13c may not edit it, so 13c will place it with wrapper `<div>`s: the overlap margin, the photo-only dim and the hero shape. §7.4.6 allows that. At 100 % text nothing scrolls sideways at 320, 340, 360, 375 or 390 px. At 175 to 200 % the menu scrolls exactly as on `main` (21, 63, 1, 43, 23, 8 px); `/build` is worse (S3).

**Footer and credits** (item 11). 13 px (`--text-xs`, line height 16.25 px), `muted` (light `rgb(107, 90, 78)`, dark `rgb(201, 184, 168)`) on `canvas`, no border, after `main`, in both languages; `README.md` has "Credits".

**Seed** (item 3). `git diff origin/main...HEAD -- apps/api/prisma/` adds only `imageUrl` (and its test). A reseed sets `imageUrl` again, as it already resets name, description and price; see N6.

**The author's departures** (item 12)

| Departure | True? | Safe? | Cost to a later PR |
| --- | --- | --- | --- |
| `theme.test.ts` touched, named under Scope | yes, the guard lists it as explained | yes | none |
| 43 food tokens and the dark plate pinned against `tokens.css`, no literals | yes: §7.4.2 and §7.4.5 give `tokens.css` as the values; 0 differences | yes, and M33 and Q31 are killed | none |
| No URL: `aria-hidden` bowl mark, no `<img>` | yes | yes: the accessibility tree is the same as for `alt=""`, and Q5 is killed | none |
| `sizes` at `(min-width: 64rem)`, rounded up | yes | yes: it is the circle's own `lg` breakpoint, so both move together at a larger browser font, and rounding up never under-fetches | none (N4) |
| No demo session | yes, 13b's Live opens `/` and `/build` only | yes | none |
| Footer per §7.4.6 | yes, measured above | yes | no test pins it (S2) |
| A reseed sets `imageUrl` again | yes | yes | none (N6) |
| 1,369 lines, 857 of them drawings | yes: 1,344 + 25; 857; 512 without that file | the plan allows it when the body says so | none |
| Not verified by the author | the circle I measured (holds); dark and Vietnamese I checked (B1 found); my clean clone is of 2a0f648 itself, and the whole suite passes there | | |

**Scope and hygiene** (item 13). Every path is in 13b's "May touch" except `theme.test.ts` (allowed, named). The body is 40 lines with the six headings in order, and its figures match the diff, the run and the sha256 list (`0265ed80…`). It names what it leaves, apart from S3. No comment, no `transition-*`, no package, nothing private.

## Blockers

**B1. In dark mode the photo circle has no 1 px `line` ring (§7.4.7, §7.4.5).** `apps/web/src/shared/ui/ProductPhoto.tsx:65` uses the utility `shadow-photo`. Tailwind 4 writes the light value into that utility at build time: in `dist/assets/*.css`, `.shadow-photo{--tw-shadow:0 4px 8px -2px var(--tw-shadow-color,#5c34182e), 0 26px 40px -18px var(--tw-shadow-color,#5c341873);…}`. So the dark `--shadow-photo` at `apps/web/src/app/theme.css:267`, the one that adds `0 0 0 1px var(--color-line)`, is never read. In the live app with `colorScheme: 'dark'`, a card photo's computed `box-shadow` is `…, rgba(92, 52, 24, 0.18) 0px 4px 8px -2px, rgba(92, 52, 24, 0.45) 0px 26px 40px -18px`, the light value with no ring (`live/photo-shadow.txt`). §7.4.7 says "the circle gains its 1 px `line` ring from `--shadow-photo`", so the plan's pass condition "no difference is a defect" fails in dark mode. The PR's verification comment says this ring was checked. 13c and 13d may not touch `shared/ui/ProductPhoto*`, so every later page with a photo inherits it. **Fix**, tried in my clone and reverted: `shadow-(--shadow-photo)` at line 65. Dark then computes `rgb(63, 52, 42) 0px 0px 0px 1px, rgba(8, 5, 3, 0.5) 0px 4px 8px -2px, rgba(8, 5, 3, 0.8) 0px 26px 40px -18px`, and light is unchanged (`live/photo-shadow-fix-trial.txt`). Pin it with a test (Q36 survives today, S1).

## Should fix

**S1. No test pins the crop or the disc.** Each of these passes all 411 web tests: removing the crop `[transform:scale(calc(1.03/var(--bowl)))]` (Q13) or making it `1/var(--bowl)` (Q12), removing `rounded-full` (Q35), `lg:size-(--size-wide)` (Q14) or `shadow-photo` (Q36) at `apps/web/src/shared/ui/ProductPhoto.tsx:65` and `:85`, and removing the drawing's `bg-food-plate` (Q34) or `text-food-outline` (Q33) at `apps/web/src/shared/ui/IngredientDrawing.tsx:839` and `:851`. These are the rules §7.4.7 and §7.4.8 name, the "circle crop" of 13b's Change, and 13c builds on them without a test to stop it. **Fix:** one assertion each on the wrapper's and the `<img>`'s classes in `ProductPhoto.test.tsx` (next to line 78), and on the disc's and the `<svg>`'s classes in `IngredientDrawing.test.tsx`.

**S2. The footer and both placements have no test.** Each of these passes: the footer inside `main` (Q8, the plan's "Must not change": the single `main`, "which the footer goes after"), the footer at `text-sm` (Q21), either footer string changed (Q22, Q23; decision 15's statement), the card's photo removed (Q25) or given the bowl place on a side (Q24) at `apps/web/src/features/menu/ProductCard.tsx:21`, and the builder's drawing keyed by the English name (Q26) or untinted (Q27) at `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:77`. The e2e suite checks none of these either. **Fix:** new tests beside the listed files, with no existing assertion changed: a `Shell.test.tsx` (the footer after `main`, both strings, `text-xs`), a case in `ProductCard.test.tsx` (the photo with its place and alt), and a case in `BowlBuilderPage.test.tsx` (one drawing per row, keyed by slug, tinted).

**S3. `/build` now scrolls sideways at large text on phones.** At 175 % and 200 % text (root `font-size`), the overflow on `main` is only Vietnamese 320 px / 200 % (10 px). On 2a0f648: English 320/175 15 px, 320/200 64 px, 340/200 44 px, 360/200 24 px, 375/200 9 px; Vietnamese 320/200 34 px, 340/200 14 px (`live/overflow.json`, `live-main/overflow.json`). At 320/200 the ingredient `<li>` grows to 352 px. The cause is the new 56 px disc beside the name in the non-wrapping `flex items-center gap-3` at `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:76`. The menu is unchanged against `main`. The body leaves the menu's large-text scroll to 13c but does not name this one. **Fix:** let the text side shrink (`min-w-0` on the name's span, or `flex-wrap` at line 76), or name it under Tradeoffs as 13c's, with the file.

**S4. Failing first is shown for only part of the new checks.** The author's red runs (`mutants/00-mutations.md` of 92c1a38, and the fix commit's `inherited-*-red.txt`) cover the files, the seed, the tokens, the `@font-face` blocks, one drawing, one ratio and the inherited-property cases. None covers the `srcset`/`sizes` test, the five per-place cases, the side `sizes`, the other-URL and no-URL fallbacks, the four alt texts, `decorative`, or the tint test. My Q1 to Q6, Q10, Q11, Q16, Q19, Q20 and Q28 to Q30 turn each of them red, so they do test something. **Fix:** cite those runs, or add red runs of your own, in the verification comment.

## Notes

- **N1.** The footer adds layout shift on `/` when the menu arrives: it starts in the first viewport and is pushed down. CLS at 390 is 0.121 on `main` and 0.186 here, 0.076 of it the footer; at 1440 it is 0.064, from one entry that includes the footer. The photos add none. There is no budget in the docs. 13c's layout of `/` could reserve the menu's height.
- **N2.** The reference's ingredient disc has a 1 px `line` inset ring (`ui.css` `.ing-disc`) that `IngredientDrawing` lacks. In light mode the rice and tofu discs are 1.04:1 against the white card. §7.4.8 does not name the ring, so this is not a defect; it is for 13c's ingredient card.
- **N3.** Until 13c's eager hero arrives, the photos on `/`'s first screen are lazy, as §7.4.7's table sets for bowl cards.
- **N4.** `232 × 1.03 / 0.58` is 412 but computes to 412.00000000000006, so the phone `sizes` for Salmon & Tuna Duo is 413 px (`ProductPhoto.tsx:42`). It changes no fetch.
- **N5.** An `imageUrl` of `""` renders an `<img>` with no `src` and with the alt text. The write contract allows only `http(s)` URLs (`packages/contracts/src/catalog.ts:24`), so only a direct database edit reaches it.
- **N6.** The reseed's reset of `imageUrl`, including an admin's `null`, follows §11's nightly catalog restore (`docs/v2-design.md:724`), and the seed already resets name, description and price. PR 15 pays nothing: its live scenario starts with `db:reset` and edits availability, and its form keeps a URL by not sending the field.
- **N7, pre-existing (13a).** B1's cause also applies to `shadow-sm`, `-md` and `-lg`. Their dark values in `theme.css` are never used by the utilities (the skip link, the auth card, the builder's summary). 13c and 13d build their cards on `shadow-md`, so this wants a fix of its own route.
- **N8.** Q32 (a bare `transition-*` class) survives, as #56's N4 noted. This PR adds none. Q38 (a file of the wrong pixel width under the right name) survives too: the plan asks only for the files to exist and stay under 200,000 bytes, and all forty are right today.

## Not verified

- The lit side of the table (light grey, L 85 to 90) cannot be told from shaded ceramic by colour, so the table measurement counts the dark table beside the bowl. For the lit side I relied on the radial edge scan, the zoomed tiles at the worst angles and the sheet of all ten circles.
- `npm install --package-lock-only` and `npm audit` were not run (not in the brief's installs). No `package.json` or lockfile changes.
- One run of everything. Load was at most 6 during the heavy steps, and nothing timed out.

## Verdict record

```json
{
  "verdict": "fail",
  "commit": "2a0f6488b5e0c6cd44035721a576f2d20dcb1773",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Dark mode: the photo circle has no 1 px line ring (§7.4.7); shadow-photo is inlined with the light value, so the dark --shadow-photo is never read; fix shadow-(--shadow-photo)",
      "evidence": [
        { "file": "apps/web/src/shared/ui/ProductPhoto.tsx", "line": 65 },
        { "file": "apps/web/src/app/theme.css", "line": 267 },
        { "command": "dark colorScheme: getComputedStyle(card photo span).boxShadow", "output": "rgba(92, 52, 24, 0.18) 0px 4px 8px -2px, rgba(92, 52, 24, 0.45) 0px 26px 40px -18px (no 0 0 0 1px ring); with shadow-(--shadow-photo): rgb(63, 52, 42) 0px 0px 0px 1px, ..." }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "No test pins the crop scale, rounded-full, wide size, shadow-photo or the drawing's plate and outline (Q12-Q14, Q33-Q36 survive)",
      "evidence": [
        { "file": "apps/web/src/shared/ui/ProductPhoto.tsx", "line": 85 },
        { "file": "apps/web/src/shared/ui/IngredientDrawing.tsx", "line": 839 }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The footer (after main, strings, text-xs) and the photo and drawing placements have no test (Q8, Q21-Q27 survive)",
      "evidence": [
        { "file": "apps/web/src/app/Shell.tsx", "line": 22 },
        { "file": "apps/web/src/features/menu/ProductCard.tsx", "line": 21 },
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 77 }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "/build scrolls sideways at 175-200 % text on 320-375 px phones (up to 64 px), new against main; not named in the body",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 76 },
        { "command": "root font-size 200 %, 320 px, /build, scrollWidth - clientWidth", "output": "2a0f648: en 64, vi 34; main b613d9f: en 0, vi 10" }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "Failing first not shown for the srcset/sizes, per-place, fallback, alt, decorative and tint tests (this review's Q runs turn each red)",
      "evidence": [
        { "file": "apps/web/src/shared/ui/ProductPhoto.test.tsx", "line": 78 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/dabc172cf93ee47d4bded9ae8138a5393a54e50c/pr/59/92c1a38/build-20261211T061402Z" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "The footer adds layout shift on / when the menu arrives (390: 0.121 on main, 0.186 here)", "evidence": [{ "file": "apps/web/src/app/Shell.tsx", "line": 22 }] },
    { "id": "N2", "severity": "note", "title": "The reference disc's 1 px line ring is absent; light rice and tofu discs are 1.04:1 on the white card (13c)", "evidence": [{ "file": "apps/web/src/shared/ui/IngredientDrawing.tsx", "line": 839 }] },
    { "id": "N3", "severity": "note", "title": "First-screen photos on / are lazy until 13c's eager hero, as §7.4.7 sets for bowl cards", "evidence": [] },
    { "id": "N4", "severity": "note", "title": "Salmon & Tuna Duo phone sizes is 413 px, exact 412 (floating point before ceil); no fetch changes", "evidence": [{ "file": "apps/web/src/shared/ui/ProductPhoto.tsx", "line": 42 }] },
    { "id": "N5", "severity": "note", "title": "An imageUrl of an empty string renders an img with no src; unreachable through the write contract", "evidence": [{ "file": "apps/web/src/shared/ui/ProductPhoto.tsx", "line": 57 }] },
    { "id": "N6", "severity": "note", "title": "A reseed resets imageUrl, consistent with the nightly catalog restore; costs PR 15 nothing", "evidence": [{ "file": "docs/v2-design.md", "line": 724 }] },
    { "id": "N7", "severity": "note", "title": "Pre-existing (13a): shadow-sm/md/lg dark values are never used by the utilities, the same cause as B1", "evidence": [{ "file": "apps/web/src/app/theme.css", "line": 226 }] },
    { "id": "N8", "severity": "note", "title": "Unpinned but correct today: a bare transition-* class (Q32), a wrong-pixel-width file under the right name (Q38)", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 59 exit 0: 54 changed, the one outside (theme.test.ts) is the coordinator-allowed file named under ## Scope" },
    "tests_added": { "result": "pass", "reason": "the files and sizes (ProductPhoto.test.tsx), the seed (seed.int.test.ts), both components and the tokens and @font-face (theme.test.ts) each have tests that bite (26 mutants killed); gaps in S1 and S2" },
    "failing_first": { "result": "fail", "reason": "the author shows 9 mutants and the inherited-property tests red, not the srcset/sizes, fallback, alt, decorative or tint tests (S4); I turned each of those red myself" },
    "no_comments": { "result": "pass", "reason": "no added //, /*, {/* or <!-- comment in any changed file" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..2a0f648 with --redact: no leaks; no path, port, host or credential in any commit, the author's qa-logs or mine; the 40 WebP files hold one VP8 chunk each and no metadata" },
    "live_scenario": { "result": "fail", "reason": "run on 2a0f648 from npm run db:reset: products, network, alt text and footer pass; the dark-mode circle lacks the §7.4.7 ring, so 'no difference is a defect' fails (B1)" }
  }
}
```

Verdict: fail

