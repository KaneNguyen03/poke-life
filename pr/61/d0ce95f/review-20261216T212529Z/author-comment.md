### Verification for 39fdaaa

**Clean clone** (`scripts/qa/scratch.sh new 39fdaaa`, merged with `main` fcc2d35), one step at a time:

| Command | Exit | Result |
| --- | --- | --- |
| `npm ci` | 0 | |
| `npm run lint` | 0 | |
| `npm run typecheck` | 0 | |
| `npm test` | 0 | 744 (contracts 11, domain 191, api 116, web 426) |
| `npm run build` | 0 | |
| `npm run lint` (after the build) | 0 | |
| `npm run db:reset` | 0 | |
| `npm run test:int -w @poke-life/api` | 0 | 268 passed |
| `node scripts/guards/guards.test.mjs` | 0 | 75/75 |
| `node scripts/guards/plan-scope.mjs --title "…" --body-file … --base origin/main` | 0 | plan PR 13c, 14 changed, 0 outside |
| `npm run test:e2e` | 0 | 13 passed (55.8 s) |

**Red runs** (each applied, run, then reverted; never pushed):

| Mutant | Where | Command | Exit | What it caught |
| --- | --- | --- | --- | --- |
| M38 | English cart breakpoint `@max-[17.75rem]` → `@max-[10rem]` | `npx playwright test e2e/header.spec.ts` | 1 | the cart over "Poke Life" and the slot badge in English at 390 px with 200 % text, signed out and in |
| M39 | Vietnamese cart rule removed | same | 1 | the cart over the Vietnamese slot badge at 320 and 360 px with 100 % text, signed out and in |
| M40 | the nav's `flex-wrap` removed | same | 1 | the cart past the edge at 390 px with 200 % text in both languages, and at 320 px in Vietnamese |
| U1 | `Stepper`: − disabled at `count < 1` | `npx vitest run src/shared/ui/Stepper.test.tsx` | 1 | "disables − at 1 and + at its maximum" |
| U2 | `Stepper`: + disabled at `count > max` | same | 1 | same |
| U3 | "Max" pill at `portions > max` | `npx vitest run src/features/bowl-builder` | 1 | "shows "Max 3" and disables + …" |
| U4 | diet tag order vegetarian before vegan | same | 1 | "shows one diet tag per ingredient …" |
| U5 | "Signed in as" shown (no `sr-only`) | `npx vitest run src/app/Header.test.tsx` | 1 | "shows the signed-in name alone …" |
| U6 | the email back after the name | same | 1 | same |

**Live**, from `npm run db:reset`, then `npm run dev`, one browser context, Playwright Chromium 1255:

| Plan condition | Expected | Seen | |
| --- | --- | --- | --- |
| Reference bowl | 924 kcal, 186,000 ₫ | `924 kcal`, `186,000 ₫` (the app's no-break spaces) | pass |
| Cucumber at its maximum | + disabled, "Max 3" | disabled, "Max 3" shown | pass |
| Add it, then Classic Salmon | 2 lines | "Custom bowl", "Classic Salmon", subtotal 345,000 ₫ | pass |
| Captures | 3 pages × 2 widths × 2 schemes × 2 languages | 24 full pages, 3 first screens, 8 header clips | pass |
| Tab through `/build` at 390 | nothing hidden under the bar | 40 stops, 0 covered; `scroll-padding-bottom` 104px, bar 83px | pass |
| Targets at 390 | ≥ 44 × 44 | 0 under on `/`, `/build`, `/cart` | pass |
| One solid `brand` action, light and dark, 390 and 1440 | per §7.4.1 | `/`: "Try the demo"; `/` with a demo: none ("Open admin view" `rgb(255, 255, 255)`); `/build`: "Add to cart"; `/cart`: "Checkout" | pass |
| Reduced motion | `0s` | bowl card, "Try the demo", "Add", "Add to cart": `0s` (`0.2s` without it) | pass |
| Header, signed in, 1200 and 1440, en and vi | one row, no overlap, long name cut | "Demo guest" 83 px whole; "Nguyễn Thị Minh Khai" 92 px at 1200 and 132 px at 1440 with an ellipsis; one row, 0 overlaps, no email, 8 of 8 | pass |

**From the brief:**

- Large text, no sideways scroll, signed out, `/`, `/build` (reference bowl in progress), `/cart` (2 lines) × 320, 340, 360, 375, 390 px × 100, 150, 175, 200 % × en, vi: **120 of 120**. On the way: 27 cells failed and were fixed (phone grids got `minmax(0,1fr)`, the bowl card's side padding is in px beside its px photo, start-from labels and step headings wrap, the stepper is 44 px at every text size, the cart label may wrap).
- Layout shift of `/` (3 loads each, products answered at once and after 1 s): before (`main` fcc2d35) 390: 0.186; 1440: 0.057 to 0.100. After: 390: 0.059 to 0.062; 1440: 0.016 to 0.017.
- `box-shadow` of the builder's summary card at 1440: light `rgba(92, 52, 24, 0.07) 0px 2px 6px 0px, rgba(92, 52, 24, 0.28) 0px 26px 50px -16px`; dark `rgba(8, 5, 3, 0.45) 0px 2px 6px 0px, rgba(8, 5, 3, 0.7) 0px 26px 50px -16px`. The cart's lines card reads its dark value too. The menu's bowl card (13a's `cardClass`) shows the light value in dark: the shadow PR's.
- Disc ring in light: rice and tofu `rgb(234, 220, 203) 0px 0px 0px 1px` (`line`).

Logs: [live](https://github.com/KaneNguyen03/poke-life/tree/d3d3b997727b8f0d707d4cebdb7a39c96bad67c3/pr/61/39fdaaa/live-20261212T035015Z) (live) and [build](https://github.com/KaneNguyen03/poke-life/tree/d5215c0740097176ff1db6ca4f0dd1874afa17d6/pr/61/39fdaaa/build-20261212T035015Z) (clean clone and mutants).

