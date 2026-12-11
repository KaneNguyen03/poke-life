## Comment 7628142117 at 2026-12-11T17:04:27Z

https://github.com/KaneNguyen03/poke-life/pull/59#issuecomment-7628142117

### QA fixes for review 6298509234

New head `cb8f0b0`. Logs: [fix](https://github.com/KaneNguyen03/poke-life/tree/dfa04f48067fecae57a9872eb76d013875260fc9/pr/59/cb8f0b0/fix-20261211T162650Z) (red and green runs, every mutant, the clean clone, the overflow tables) and [live](https://github.com/KaneNguyen03/poke-life/tree/fd4526144d70741c83815155ebdb7c74c2fa752b/pr/59/cb8f0b0/live-20261211T162650Z) (the scenario from `db:reset`, with the records of its 16 captures and 5 crops; images are not kept).

| Finding | Status | Commit |
| --- | --- | --- |
| B1 dark-mode photo ring | fixed | `255c79e` |
| S1 crop and disc unpinned | fixed (tests) | `50a6553` |
| S2 footer and placements untested | fixed (tests) | `fc69f66` |
| S3 `/build` scrolls sideways at large text | fixed | `1687150` |
| S4 no red run for part of the checks | fixed (red runs below) | n/a |
| N4 `sizes` 413 for 412 | fixed | `cb8f0b0` |
| N1, N2, N3, N5, N6, N8 | left, as recorded by the coordinator for other PRs | n/a |
| N7 `shadow-sm/md/lg` (13a) | left for a PR of its own; named in the body | n/a |

`main` is merged twice, with merge commits: `c3b6c52` (`e3f0385`, #57) and `774c264` (`7d2a946`, #58, docs only). `npm run lint` after the merge exits 0: the tightened import rule fires on nothing in this PR, the seed files included.

#### B1

What my earlier "ring checked" looked at: the dark `--shadow-photo` value in `theme.css` (pinned by `theme.test.ts`) and the downscaled dark captures, by eye. I never read the computed `box-shadow`, so I missed that the utility ignores the dark token.

- Red: `npm run build -w @poke-life/web` gives `.shadow-photo{--tw-shadow:0 4px 8px -2px var(--tw-shadow-color,#5c34182e), 0 26px 40px -18px var(--tw-shadow-color,#5c341873);…}`, the light value inlined. Live at 390 px, DPR 2, dark: `…, rgba(92, 52, 24, 0.18) 0px 4px 8px -2px, rgba(92, 52, 24, 0.45) 0px 26px 40px -18px`, no ring. The new test "shades the circle with --shadow-photo read where it is used…" fails on the old class (1 failed, exit 1).
- Fix: `shadow-(--shadow-photo)` on the circle.
- Green: 38 passed, exit 0. The build now has `.shadow-\(--shadow-photo\){--tw-shadow:var(--shadow-photo);…}` and no `.shadow-photo` rule. Live, light is unchanged (`rgba(92, 52, 24, 0.18) 0px 4px 8px -2px, rgba(92, 52, 24, 0.45) 0px 26px 40px -18px`), and dark is `rgb(63, 52, 42) 0px 0px 0px 1px, rgba(8, 5, 3, 0.5) 0px 4px 8px -2px, rgba(8, 5, 3, 0.8) 0px 26px 40px -18px`. Four DPR 2 crops of the Classic Salmon card (light and dark, before and after) show the ring only in dark, after.

#### S1 and S2

Before, on `c3b6c52` (2a0f648 with `main`), each of these survives the whole web suite (`npx vitest run --root apps/web`: 31 files, 411 tests, exit 0). After, each fails a new test (exit 1):

| Mutant | Before | After: the test that fails |
| --- | --- | --- |
| Q12 crop `1/var(--bowl)` | survived | cuts a round, clipped circle at the phone and the wide diameter, and scales the photo by 1.03 ÷ --bowl |
| Q13 crop removed | survived | same |
| Q14 `lg:size-(--size-wide)` removed | survived | same |
| Q35 `rounded-full` removed | survived | same |
| Q36 the circle's shadow removed | survived | shades the circle with --shadow-photo read where it is used, so dark mode gets its 1 px line ring |
| Q33 `text-food-outline` removed | survived | sits on a round food-plate disc and outlines its shapes at 1.5 px in food-outline, with round joins |
| Q34 plate `bg-surface` | survived | same |
| Q8 footer inside `main` | survived | says in en / in vi, right after the one main, … |
| Q21 footer `text-sm` | survived | sets the credits in muted --text-xs |
| Q22 Vietnamese footer changed | survived | says in vi, right after the one main, "Ảnh món ăn được tạo bằng AI." |
| Q23 English footer changed | survived | says in en, right after the one main, "Dish photos are AI-generated." |
| Q24 a side card in the bowl place | survived | shows a side with its photo at its card's size, named in the alt text |
| Q25 the card's photo removed | survived | shows a bowl … / shows a side … |
| Q26 drawing keyed by the English name | survived | puts one drawing in each ingredient row: its own slug's, on the tinted disc |
| Q27 drawing untinted | survived | same |

The new tests are `Shell.test.tsx` (new), plus one new `it` each in `ProductCard.test.tsx` (+28/−0) and `BowlBuilderPage.test.tsx` (+18/−0); no existing assertion changes. The scope guard accepts them: 57 changed, 1 outside (`theme.test.ts`, named under Scope), exit 0.

#### S3

`scrollWidth − clientWidth`, the root font size at 100, 150, 175 and 200 %, at 320, 340, 360, 375 and 390 px, in English and Vietnamese: 80 cells. `main` is `7d2a946`'s web against the same API. Only non-zero cells are listed:

| Page | Lang | Width | Text | `main` | before | after |
| --- | --- | --- | --- | --- | --- | --- |
| /build | en | 320 | 175% | 0 | 15 | 0 |
| /build | en | 320 | 200% | 0 | 64 | 0 |
| /build | en | 340 | 200% | 0 | 44 | 0 |
| /build | en | 360 | 200% | 0 | 24 | 0 |
| /build | en | 375 | 200% | 0 | 9 | 0 |
| /build | vi | 320 | 200% | 10 | 34 | 10 |
| /build | vi | 340 | 200% | 0 | 14 | 0 |
| / | en | 320 | 175% | 21 | 21 | 21 |
| / | en | 320 | 200% | 63 | 63 | 63 |
| / | en | 340 | 175% | 1 | 1 | 1 |
| / | en | 340 | 200% | 43 | 43 | 43 |
| / | en | 360 | 200% | 23 | 23 | 23 |
| / | en | 375 | 200% | 8 | 8 | 8 |
| / | vi | 320 | 175% | 21 | 21 | 21 |
| / | vi | 320 | 200% | 63 | 63 | 63 |
| / | vi | 340 | 175% | 1 | 1 | 1 |
| / | vi | 340 | 200% | 43 | 43 | 43 |
| / | vi | 360 | 200% | 23 | 23 | 23 |
| / | vi | 375 | 200% | 8 | 8 | 8 |

After the fix, 0 of 80 cells are worse than `main`; before it, 7 were. The cause: the disc is `size-14` (3.5 rem), so at 200 % it is 112 px, plus a 24 px gap, and the span on line 76 could not wrap. `min-w-0` on that span and the name's span changed nothing (all 7 cells as before). `flex-wrap` on the span fixes it: the name goes under the disc only when they do not fit side by side, and at 100 % nothing moves (the 16 captures). No unit test pins this: a class pin in `BowlBuilderPage.test.tsx` would fix 13c's layout of the page, so the evidence is the measurement. The menu's own cells are unchanged against `main` (13c's, #56 N3).

#### S4

Each check that had no red run, against `cb8f0b0`'s code. Each mutant was applied alone, `npx vitest run` was run on the test file, and the file was restored and checked by sha256:

| # | Mutant | First failing test | Exit |
| --- | --- | --- | --- |
| R1 | srcset drops the 768 width (Q1) | lists the four widths of a seeded photo in srcset, and sizes from the circle and the bowl ratio | exit 1 |
| R2 | sizes media query 64rem -> 48rem (Q2) | lists the four widths of a seeded photo in srcset, and sizes from the circle and the bowl ratio | exit 1 |
| R3 | sizes ignores the bowl ratio (Q3) | lists the four widths of a seeded photo in srcset, and sizes from the circle and the bowl ratio | exit 1 |
| R4 | Math.ceil -> Math.round (Q28) | lists the four widths of a seeded photo in srcset, and sizes from the circle and the bowl ratio | exit 1 |
| R5 | hero loads lazily | sizes the hero photo at (min-width: 64rem) 706px, 373px, loads it eager | exit 1 |
| R6 | hero loses fetchpriority (Q30) | sizes the hero photo at (min-width: 64rem) 706px, 373px, loads it eager | exit 1 |
| R7 | bowl card loads eagerly (Q11) | lists the four widths of a seeded photo in srcset, and sizes from the circle and the bowl ratio | exit 1 |
| R8 | side card phone diameter 104 -> 112 | sizes the side-card photo at (min-width: 64rem) 187px, 147px, loads it lazy | exit 1 |
| R9 | cart line diameter 48 -> 56 | sizes the cart-line photo at 68px, loads it lazy | exit 1 |
| R10 | start-from loads lazily | sizes the start-from photo at 40px, loads it eager | exit 1 |
| R11 | decoding async -> sync (Q10) | sizes the hero photo at (min-width: 64rem) 706px, 373px, loads it eager | exit 1 |
| R12 | img width 1024 -> 768 (Q29) | sizes the hero photo at (min-width: 64rem) 706px, 373px, loads it eager | exit 1 |
| R13 | miso soup ratio 0.5 -> 0.55 (the side sizes) | sizes a side by its own ratio | exit 1 |
| R14 | any other URL gets a srcset too | shows any other URL as its one source with a ratio of 1 | exit 1 |
| R15 | no URL renders <img src="" alt=""> instead of the bowl mark (Q5) | shows the empty circle with the hidden bowl mark, and no image, for a product without one | exit 1 |
| R16 | a bowl gets the side phrasing (bowl alt) | gives the photo its alt text in en: 0 | exit 1 |
| R17 | a side gets the bowl phrasing (Q19) | gives the photo its alt text in en: 2 | exit 1 |
| R18 | Vietnamese alt uses the English name (Q6) | gives the photo its alt text in vi: 1 | exit 1 |
| R19 | English bowl alt string changed | gives the photo its alt text in en: 0 | exit 1 |
| R20 | Vietnamese side alt string changed | gives the photo its alt text in vi: 3 | exit 1 |
| R21 | decorative ignored (Q20) | gives alt="" where the caller marks the photo decorative | exit 1 |
| R22 | tofu tinted with its own colour (Q16) | tints the disc with the food’s main colour, and near-white foods with surface-muted | exit 1 |
| R23 | tinted ignored: no tint span | tints the disc with the food’s main colour, and near-white foods with surface-muted | exit 1 |

#### N4

`232 * 1.03 / 0.58` is 412.00000000000006, so `Math.ceil` gave 413. The new test "sizes Salmon & Tuna Duo's bowl card at exactly 232 × 1.03 ÷ 0.58 = 412 px on a phone" fails (`Received: "(min-width: 64rem) 427px, 413px"`, exit 1). With `(diameter * 103) / Math.round(ratio * 100)`, 39 passed, exit 0. Every other `sizes` stays as before.

### Verification of cb8f0b0

| Step (clean clone of `cb8f0b0` merged with `main` `7d2a946`) | Result | Exit |
| --- | --- | --- |
| `npm ci` | from the lockfile | 0 |
| `npm run lint` | | 0 |
| `npm run typecheck` | | 0 |
| `npm test` | contracts 11, domain 191, API 116 (+ 97 and 18 `node --test`), web 421 | 0 |
| `npm run build`, then `npm run lint` | | 0, 0 |
| `npm run db:reset`, `npm run test:int -w @poke-life/api` | 27 files, 268 tests | 0 |
| `node scripts/guards/guards.test.mjs` | 75/75 | 0 |
| `npm run test:e2e` | 13 passed; `e2e/` unchanged | 0 |
| `plan-scope.mjs`, `pr-title.mjs` | 57 changed, 1 outside (explained); title ok | 0, 0 |

The tests of plan PRs 6 to 12 are untouched.

**Live, from `npm run db:reset`, on `cb8f0b0`:**
| Condition (plan 13b, Live) | Expected | Actual | Result |
| --- | --- | --- | --- |
| `GET /api/v1/products` | 10 products, each its own `/images/products/<slug>-1024.webp` | count 10, 10 distinct `imageUrl` (02-products.txt) | pass |
| `/` and `/build`, both widths, schemes, languages | each card its own dish in a circle, no grey table, rim kept, and in dark the 1 px `line` ring (§7.4.7); each ingredient its drawing | 16 captures (07-captures.txt, shots/), 0 px horizontal overflow each; 20 rows × 56 px disc, drawing `aria-hidden` (06-build-drawings.txt); dark circle `box-shadow` starts with `rgb(63, 52, 42) 0px 0px 0px 1px` (crops/photo-shadow-after.txt; before the fix it was the light shadow without the ring, crops/photo-shadow-before.txt) | pass |
| Network of `/` at 1440 | only `.webp`, one width per photo, the `srcset` pick, no `.png` | 10 image requests, all `.webp`, 1 per photo, each the smallest width ≥ `sizes` (8 × 384, 2 × 768), 0 `.png` (03-network-1440.txt) | pass |
| Accessibility tree | alt in the page's language | 10 in en, 10 in vi, e.g. "Salmon & Tuna Duo poke bowl, from above" / "Bát Song ngư cá hồi cá ngừ, nhìn từ trên xuống" (04-a11y-alt.txt) | pass |
| Footer | "Dish photos are AI-generated." / "Ảnh món ăn được tạo bằng AI." | one `contentinfo`, right after `main`, 13 px, `rgb(107, 90, 78)`, both strings (05-footer.txt) | pass |
| Large text (QA S3) | no cell of `/build` worse than `main` | 80 cells (/ and /build × en, vi × 320, 340, 360, 375, 390 px × 100, 150, 175, 200 %): `/build` overflows only at vi 320 px 200 %, 10 px, as on `main` (08-overflow.txt) | pass |
| `/` against `menu-390.png` and `menu-1440.png` | no difference is a defect | the same list as on 2a0f648: 13c's layout (hero, demo panel, banner, card overlap and type, side columns and rows), content (API order, cart 0, sides' own photos), spec (Teriyaki Chicken photo, footer); the dark ring now as §7.4.7 sets | pass |

**CI on `cb8f0b0`:** 19 jobs pass: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/48823149623) (lint, typecheck, unit, api, build, e2e, audit, migrate-diff), [guards](https://github.com/KaneNguyen03/poke-life/actions/runs/48823149563) (plan-scope, pr-title, guards-selftest, harness-change, secret-scan), [planted defects](https://github.com/KaneNguyen03/poke-life/actions/runs/48823149539) (4 jobs), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/48823149556) and [docs-links](https://github.com/KaneNguyen03/poke-life/actions/runs/48823149589). One did not: [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/48823149579) failed with "The job has exceeded the maximum execution time of 5m0s". Its last lines:

```
ok   a gitleaks:allow comment in the folder does not hide a token
##[error]The operation was canceled.
```

It stalled in `scripts/qa/qa.test.sh`, on the case after that one ("SF2 a folder with binaries…"), which builds its own fixtures in a temp folder. This PR touches nothing under `scripts/qa/`. The same job passed on 92c1a38 (1m47s) and 2a0f648 (2m20s). The same script on this head, here, passes: `qa scripts self-test: 269/269 passed`, exit 0. I did not re-run the job. CodeRabbit's check on `cb8f0b0` ended neutral ("Review incomplete: some file diffs could not be obtained"); it posted no new comment, and I posted nothing to it.


