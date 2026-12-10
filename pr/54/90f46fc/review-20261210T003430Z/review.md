# Review 6271772702 on #54

- Reviewed commit: `90f46fc86162307b2dd49dbef4c84f43148eab25`
- Submitted: 2026-12-10T00:34:30Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/54#pullrequestreview-6271772702

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 90f46fc86162307b2dd49dbef4c84f43148eab25, run in a scratch clone of that head merged with `main` fb72dab (a fast-forward, so the tested tree is the head's own) on the shared build host.

**Verdict: pass with conditions.** Every check at this head passes. The numbers in §7.4 are right: all 19 tokens and all 33 ratios match my own calculation, both font families render every Vietnamese test string, and the `--color-line-strong` change is justified. The documents still hold nine defects that the builders of 13a to 13d, their reviewers or the app's users would hit. Each one is a small text change on this PR.

Logs, redacted, with the scripts that produced them: https://github.com/KaneNguyen03/poke-life/tree/34809a6e259f1dee76a1ead8fc1c77dec20e6b74/pr/54/90f46fc/review-20261209T235336Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Docs link self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 15/15 |
| Docs links | `node scripts/guards/doc-links.mjs --list` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Plan scope | `node scripts/guards/plan-scope.mjs --pr 54` | exit 0, `Route: none needed (no product path changed).` |
| Title | `node scripts/guards/pr-title.mjs --title "docs(plan): add the visual design track"` | exit 0 |
| Defect register | `defect-register.test.mjs`, `defect-register.mjs`, `v1-checks.mjs` | 0 (17/17), 0 (31 entries, 0 problems), 0 (8/8) |
| Harness list | `harness-change.mjs --base origin/main --head HEAD` | lists `docs/process/plan-scope.json` and `scripts/guards/guards.test.mjs` |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` (8.30.1) | exit 0, 2 commits, no leaks |
| Formatting | `npx --no-install prettier --check` on the 8 changed text files | exit 0 |
| CI on the head | `gh pr checks 54` | 22 of 22 pass (CI, docs, pr-guards twice on this head, defect-register, planted-defects, qa-scripts, review-verdict) |
| Tokens and contrast | my own WCAG 2.2 relative-luminance script over `tokens.css`, written before I read §7.4.3 | 19/19 tokens and 33/33 ratios identical, light and dark; none below its minimum (`03-contrast-vs-doc.txt`) |
| Pairs the pages use | Playwright: each text node and control border of the four mockup pages, 390 and 1440, light and dark | one pair used but not in the table, `brand` on `surface-muted` (`06-mockup-pairs.txt`); more from §7.4.6 in S3 |
| `line-strong` | old and new value on every surface | old `#9a8571`: 2.95 on `surface-muted`, 2.89 on `brand-soft` (the stated reason is true); new `#947f6c`: at least 3.11 on every light surface (`04-line-strong-and-opacity.txt`) |
| Bowl ratios | the ten originals cropped at the §7.4.7 ratios, plus a 5 % grid | nine hold; teriyaki-chicken does not (S1) |
| `srcset` and `sizes` | test page with the §7.4.7 sizes, Chromium request log | 1440 at 1x: one width per photo (Chromium reuses the hero's 768 for the Classic Salmon card); 390 at 3x: six bowls at 1024w, four sides at 768w (`08-sizes.txt`) |
| Fonts | the ten reference WOFF2 with `tokens.css`'s `@font-face`, `CSS.getPlatformFontsForNode` | every Vietnamese test string and `₫` in Fraunces 600/650 and Be Vietnam Pro 400 to 700, no fallback; only `→` falls back, as §7.4.4 says (`09-fonts.txt`) |
| Licence | name table inside each WOFF2 | all ten carry the OFL URL and "The Fraunces / Be Vietnam Pro Project Authors" (`10-font-licence.txt`) |
| Scenario figures | `apps/api/prisma/seed/catalog.ts`, `packages/domain/src/bowl.ts`, `packages/contracts/src/orders.ts` | 13c's bowl is 924 kcal and 186,000 ₫; 13d's order is 410,000 ₫ with 15,000 ₫ delivery: both right |
| Mockup components | computed style of 30 components on the three pages | sizes, colours and states match §7.4.6 with the small differences in N1; no control under 44 × 44 at 390 |
| Hygiene | PNG chunks and types, text scan of both commits and of the author's saved logs | ten real PNGs, 6,190,370 bytes as the body says, no text or EXIF chunks, no machine path, private address or token; the screenshots show demo data only |

### Breaking the one changed check

Each break made in my clone, run, then reverted. The count change from 26 to 30 is the smallest possible: a single literal, and the key comparison two lines below it still catches a missing row.

| # | Change | Command | Exit | Line that catches it |
| --- | --- | --- | --- | --- |
| B1 | delete the 13c row of the plan table | `node scripts/guards/guards.test.mjs` | 1 | `Expected values to be strictly equal` |
| B2 | delete section `13c` from `plan-scope.json` | same | 1 | `section 13c` |
| B3 | change 13c's title in `plan-scope.json` | same | 1 | `section 13c` |
| B4 | change 13d's title in the table only | same | 1 | `section 13d` |
| B5 | change only the `## PR 13c` heading's title | same | 0 | none (N7) |
| B6 | set the count back to 26 | same | 1 | `Expected values to be strictly equal` |
| B7 | add a 31st row to the table and to `plan-scope.json` | same | 1 | `Expected values to be strictly equal` |

`plan-scope.mjs --title <section title> --base <head> --head <one-file commit>`, one path inside and one outside each new section: 13a `app/theme.css` 0, `shared/ui/Button.tsx` 0, `features/menu/MenuPage.tsx` 1; 13b `public/images/products/classic-salmon-192.webp` 0, `prisma/seed.ts` 0, `MenuPage.tsx` 1; 13c `shared/ui/Stepper.tsx` 0, `features/checkout/CheckoutPage.tsx` 1; 13d `shared/ui/StatusTimeline.tsx` 0, `features/cart/CartPage.tsx` 1 (`12-plan-scope-in-out.log`).

## Blockers

None.

## Should fix

**S1. The teriyaki-chicken ratio is that of a photo that will not ship.** `docs/v2-design.md:489` gives 0.71, which the mockup used. The teriyaki-chicken original that 13b is to be built from is a different file from the mockup's copy (md5 `89ee4e16a7b3…` against `27d8cd64eced…`; it was replaced on 8 December with the four side photos). On a 5 % grid its rim runs from 0.20 to 0.80 of the frame, a ratio of about 0.59 to 0.60. Cropped at 0.71, the circle shows the grey table and a shadow ring all round. The other nine crops at their §7.4.7 values show no table and keep the rim. 13b's live check ("no grey table shows inside a circle") would fail, and 13b may not edit §7.4.7. The reference screenshots also show the old teriyaki photo, not the one that will ship. Fix: measure on the file 13b ships (about 0.59) and say in §7.4.7 that every ratio was confirmed on those files.

**S2. 13a's live order cannot be placed.** `docs/v2-plan.md:404`, new in this PR, says "build rice + salmon + edamame, check out". The rules require a sauce (`packages/domain/src/bowl.ts:43`, `SAUCE: { min: 1, max: 2 }`, and edamame is a topping), so "Add to cart" stays disabled. The e2e suite adds shoyu for this reason (`e2e/ordering.spec.ts:4`, `SAUCE_BOWL`). PR 11's older line 342 has the same flaw. Fix: "rice + salmon + edamame + shoyu" (705 kcal, the plan's own seed figure).

**S3. The contrast table misses pairs that §7.4.6 and the mockups use, and its own rule (`docs/v2-design.md:354`) forbids using them until they are listed.** 13a's test checks only the table, and 13a to 13d may not edit it. One of these pairs fails in dark mode. Light and dark, truncated:
- `brand` on `surface-muted`: 4.13 and 5.53. The pressed EN/VI on its track, and "Try the demo" in the demo panel (both rendered so in the mockup).
- `brand-strong` on `surface-muted`: 5.58 and 7.42. The demo panel's status link (`DemoPanel.tsx:102`).
- `brand` and `focus` on `highlight`: 4.37 and 4.11, 6.08 and 5.34. Plan 13d makes the `CART_STALE` confirmation a `highlight` panel holding the main action (`docs/v2-plan.md:474`), but §7.4.2 gives `highlight` only the timeline role (`docs/v2-design.md:345`).
- `on-brand` on `danger`: 6.53 and 8.57. The x on the Cancelled timeline marker.
- `brand` on `--color-food-plate`: 4.92 and **2.19**. The selected ingredient's check badge on its plate. The mockup draws a 2 px `brand-soft` ring that carries it (10.74), but §7.4.6 does not mention the ring, so a builder following the text gets 2.19:1 in dark mode on the one non-colour cue for "selected".
- Also dark `line-strong` on `highlight` is 2.73, so a quiet button must never sit on the `highlight` panel.

Fix: add these rows, the ring and that limit; give `highlight` its second role.

**S4. The "Unavailable" state puts its own word below AA.** §7.4.6 dims an unavailable product card and ingredient card to 60 % opacity, with the word "Unavailable" (`docs/v2-design.md:453`, `:455`). The app renders that word in `text-muted` (`apps/web/src/features/menu/ProductCard.tsx:45`, `apps/web/src/features/bowl-builder/BowlBuilderPage.tsx:84`). At 60 % group opacity over `canvas`, `muted` on the card is 2.71:1 light and 3.87:1 dark, and even `ink` is 4.36:1 light (`04-line-strong-and-opacity.txt`). §7.4.3 exempts only a disabled control, and this word is the information itself. Fix: dim the photo, drawing and controls, and keep the word, name and price at full strength.

**S5. "The existing tests pass with no change to their assertions" (13a, 13c, 13d) conflicts with §7.4.6 in at least four places.** No sanctioned build can satisfy both.
- §7.4.6 says an unavailable ingredient has "no Add" (`docs/v2-design.md:455`). `BowlBuilderPage.test.tsx:132` requires a disabled Add button.
- The reference puts an arrow icon inside "Try the demo" and an x icon inside "Cancel order" (§7.4.6 "optional icon", "an x icon").
  - `CheckoutPage.test.tsx:96` and `OrdersPage.test.tsx:169` assert `'>Try the demo</button>'`. Both files are 13d's, while the panel is 13c's.
  - `DemoPanel.test.tsx:35-36` and `OrderPage.test.tsx:87` match buttons with `([^<]*)`, so any child element drops the button from the list.
- The kcal pill's flame and the status badge's icon break `data-field="…"[^>]*>([^<]*)<` in `ProductCard.test.tsx:29` and `OrderPage.test.tsx:83` if they sit inside the field element.
- `CartPage.test.tsx:256` pins `role="alert" class="text-muted"`.

Fix: say in §7.4.6 where an icon goes (outside the element that carries the text or the `data-field`), and either drop "no Add" or let the PR that restyles a page update these named assertions.

**S6. "Exactly one solid brand button per view" cannot be checked as written** (`docs/v2-design.md:321`, `docs/v2-plan.md:463`).
- The pressed EN/VI button is a solid `brand` button on every page (§7.4.6 Language switch, `Header.tsx` renders `<button>`). 13c's check "each page has exactly one solid `brand` button" therefore fails even on the reference (menu-390: EN and "Try the demo").
- Signed out, `/checkout` and `/orders` show "Try the demo" and the sign-in form's submit, both solid (`CheckoutPage.tsx:284`, `SignInFirst.tsx:15`, `AuthForm.tsx:47`). The fix needs 13c's `DemoPanel` and 13d's pages, and neither section owns it.
- `/orders` shows a solid "Pay now" for each order awaiting payment (`OrdersPage.tsx:86`).
- §7.4.1 names no main action for `/orders`, `/orders/:id` or `/order-placed`, though §7.4.6 says such pages have one.

Fix:
- Exclude the language switch from the rule.
- Name the main action, or "none", for each remaining page.
- Say which of the two buttons goes quiet on the signed-out screens, and in which PR.

**S7. The "Must not change" lists hold a wrong name and miss attributes and names the tests use.**
- 13b protects "Add … to cart" names (`docs/v2-plan.md:425`), but the name is "Add to cart: {name}" (`en.json:62`, `ProductCard.tsx:36`).
- 13d protects only `data-testid`, `data-field` and `data-action` (`docs/v2-plan.md:478`). The e2e suite reads `data-status`, `data-order-id` and `data-state` (`e2e/fixtures.ts:202`, `e2e/orders.spec.ts:43-49`, `e2e/ordering.spec.ts:146`), and clicks "Open admin view" and "Try the demo" on 13d's own pages (`e2e/fixtures.ts:217` on `/order-placed`, `e2e/ordering.spec.ts:132` on `/checkout`). The unit tests use "Keep it" (`OrderPage.test.tsx:127`).
- 13c's list leaves out `data-available`, `data-category` and `data-violation` (`MenuPage.test.tsx:117`, `BowlBuilderPage.test.tsx:49-50`), and the `status` and `alert` roles its tests query. No list names the `main` landmark that the e2e queries and that 13a and 13b edit in `Shell.tsx`.

The e2e gate would catch a removal, but the lists read as complete. Fix: correct the name and add these items.

**S8. Decisions 15 and 16 do not record Kane's words faithfully, and the log says every entry is Kane's and is never edited** (`docs/decisions.md:3-4`).
- Entry 16 (`docs/decisions.md:23`) adds "grey", "speckled off-white bowl", "every product has one" and "the repository says plainly that they are AI-generated". Kane decided "Ảnh do AI tạo" in style "A: chụp từ trên, nền đá sáng" (overhead, light stone table).
- Entry 15 (`:22`) drops "friendly" and "over the card tops", both part of his Market Table choice.
- Entry 14 (`:21`) adds "on 8 and 9 December", which I cannot check.

Fix: record Kane's words (quoted, with a translation), and keep the brief's additions in §7.4, attributed to the design brief.

**S9. Two accessibility rules describe markup that does not exist.**
- §7.4.6 says the cart count "keeps `aria-live="polite"`" (`docs/v2-design.md:467`). Today `aria-live` and `aria-atomic` sit on the cart link (`apps/web/src/app/Header.tsx:79`), which announces "Cart (3)". Following the text moves the live region to the bubble, and a screen reader then hears a bare "3".
- §7.4.9 requires `aria-pressed` on a selected ingredient (`docs/v2-design.md:526`). No element carries it in the app or in the mockup, because the stepper and Remove replace "Add" once an ingredient is chosen.

Fix: "the cart link keeps `aria-live` and `aria-atomic`", and name the element that exposes "selected" (or drop the `aria-pressed` clause and rely on the check badge plus the stepper's labels).

## Notes

**N1. The reference and §7.4 differ in small ways, and 13a's comparison has no class for them** (measured, `14-components.txt`).
- Ingredient card radius: `lg` in the reference, `md` in §7.4.
- Demo and details panels: `xl` in the reference, panel `lg` in §7.4.
- Side card: `lg` in the reference, card `xl` in §7.4.
- Kcal pill and status badge: 14 px in the reference, `--text-xs` in §7.4.
- "Remove": `ink` in the reference, `muted` in §7.4.
- Stepper count: Fraunces 650 in the reference, 600 in §7.4.
- Brand-quiet hover: `canvas` in the reference, `brand-soft` in §7.4.

§7.4 wins, but 13a's comparison (`docs/v2-plan.md:392`) offers only *content*, *later* and *defect*, with no class for "follows §7.4 where the reference differs". "Put each beside its reference in `docs/design/market-table/screenshots/`" can also be read as committing the captures there, which no 13x glob allows.

**N2. The reference README is stale in places** (`docs/design/market-table/README.md`).
- §6's contrast table still has the old `line-strong` (3.25, 3.52) beside the new `tokens.css`.
- §3 keeps the placeholder contrast.
- §4 says symbols are `ing-<slug>`, but 7 of the mockup's 20 ids are not seed slugs (`greens`, `chicken`, `seaweed`, `ginger`, `mayo`, `onion`, `tempura`).
- It names `IngredientSprite`, while 13b names `IngredientDrawing`.
- Its "0.55 to 0.75 all work" excludes miso soup's 0.50.

**N3. Size.** Only 13b says it may pass 600 lines.
- 13a: theme.css alone grows to about 240 lines, plus components, 17 icons, the header and a 66-case test.
- 13c restyles 851 lines (78 with `className`).
- 13d restyles 1,428 lines (122 with `className`) and adds the timeline.

Earlier web PRs went past 600 (PR 12 added 1,129 lines), so this is a heads-up, not a rule break (`15-sizing.txt`).

**N4. Rules a reviewer cannot score as written.**
- "Warm, not loud", "no grey chrome", "larger than any text around it".
- "On wide screens" and "on phones" give no width, so 640 to 1023 px is unspecified, and the 1024 to 1199 header row is never captured.
- "Fades after about 3 s": it holds 1 s, then fades for 2 s.
- The order title gets `--text-3xl` and, as an h1, `--text-4xl` / `--text-h1-mobile`.
- "200 KB": 1,000 or 1,024 bytes?
- Which diet pill a vegan ingredient shows: every vegan seed ingredient also carries `vegetarian` (`catalog.ts:35`).
- What "a card that is a whole target" is.

**N5. Tooling details.**
- `@font-face` cannot sit "at the top of `theme.css`": `@import 'tailwindcss'` must stay first.
- Two `OFL.txt` files cannot share the flat `public/fonts/` folder.
- `font-display` resolves to the Fraunces family in Tailwind 4, so `--font-weight-display` (650) has no `font-display` utility (checked with Tailwind's `compile`).
- Chromium computes the 1.5 px borders as 1 px at a pixel ratio of 1.
- `CSS.getPlatformFontsForNode` reports the 500 and 600 files as "Be Vietnam Pro Medium" and "Be Vietnam Pro SemiBold", so 13a's "no other family" holds only for 400 body text.

**N6. Some work has no owner.**
- Nobody is named to supply the drawings', icons' and bowl mark's sources, which are not in the repository. Only fonts and photos are named.
- The bowl mark is needed by both 13a (header) and 13b (empty photo).
- Order lines carry no `imageUrl` or slug (`packages/contracts/src/orders.ts:113`), so 13d must join with the catalogue, and the custom-bowl line's look is unstated.
- The status badge, field error and choice card are 13a's but tested by 13d.
- The admin layout and the route error page (outside `Shell`, so without the footer credit) are in no section.
- PRs 14, 15 and 18 need a dialog, a table and a drawer that §7.4.6 does not define.

**N7. No check compares a `## PR` heading with its table row** (B5 exits 0). This gap is older than this PR; the four new headings match.

**N8. "Try the demo" is limited to 5 per hour per IP in memory** (`apps/api/src/modules/http/rate-limiter.ts:13`). A capture run that opens a fresh browser context for each of the eight scheme, width and language combinations gets a 429. The scenarios should say to reuse one demo session.

## The author's departures

- **Stepper in 13c, timeline in 13d.**
  - True: their first users are the builder and cart, and the order page.
  - Safe: 13a's `shared/ui/**` and the `Stepper*` and `StatusTimeline*` globs do not collide.
  - Cost: none beyond N6's badge, field and choice card.
- **Fonts and photos supplied by the coordinator.**
  - True to §7.4.10: no package, and no WebP tool is installed here.
  - Safe.
  - Cost: 13a and 13b wait for the files, and the drawing and icon sources have no supplier (N6).
- **Full-page dark and Vietnamese screenshots left out.**
  - True: they are 2.4 MB, and the folder's PNGs are 6,190,370 bytes.
  - Safe: 13a says captures without a reference are checked against §7.4.
- **The design line in PR 20, and "adds no screen" in PR 17.**
  - True: 17 touches only the API, the contracts and the realtime module.
  - 20 adds a builder panel and lands after 19, which merges after 18.
- **13b past 600 because of the drawings.**
  - Plausible: the mockup's 20 drawings are 147 SVG elements, and the plan allows a stated reason.
  - 13a and 13d are likely past 600 too and say nothing (N3).

The plan as a whole is consistent:
- The table rows, each section's "Depends on" line, the graph and the parallel notes agree, and there is no cycle.
- 14 (its routes overlap `app/**`, and its scenario watches the 13d order page), 15 (the recipe editor uses the stepper, drawings and photos), 16 and 18 are right to wait for 13c and 13d.
- 17 (API, contracts and realtime only) is right not to wait.
- `plan-scope.json` mirrors the four sections' "May touch" lists exactly, in plan order.

## Not verified

- `npm run lint`, `typecheck`, `test`, `build` and e2e were not run locally. The host has 2 cores and was under load from other agents, and this PR changes no code. CI ran them green on this head, and prettier passes on the changed files.
- The dates "8 and 9 December" in decision 14 and §7.4.
- Whether the brief to the author asked for "every product has one" and the disclosure wording. S8 holds the entries to Kane's words as they were given to me.
- Bowl ratios are judged by eye on crops and a 5 % grid; my automatic rim fit was too noisy to use (`07-bowl-ratios.txt`). The teriyaki figure is about ±0.01.
- The forty WebP files (sizes, sRGB, no metadata) do not exist yet.
- Mockup measurements were taken at a device pixel ratio of 1 only.

```json
{
  "verdict": "pass with conditions",
  "commit": "90f46fc86162307b2dd49dbef4c84f43148eab25",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "teriyaki-chicken bowl ratio 0.71 belongs to the mockup's old photo; the shipping original measures about 0.59 and shows the table at 0.71",
      "evidence": [
        { "file": "docs/v2-design.md", "line": 489 },
        { "command": "crop the ten originals at the 7.4.7 ratios and grid the teriyaki original at 5 %", "output": "teriyaki-chicken original md5 89ee4e16a7b3 differs from the mockup copy 27d8cd64eced; rim spans 0.20-0.80 of the frame; at --bowl 0.71 the circle shows grey table and a shadow ring; the other nine hold" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "13a live scenario orders rice + salmon + edamame, which has no sauce and cannot be added to the cart",
      "evidence": [
        { "file": "docs/v2-plan.md", "line": 404 },
        { "file": "packages/domain/src/bowl.ts", "line": 43 },
        { "file": "e2e/ordering.spec.ts", "line": 4 }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "7.4.3 misses pairs that 7.4.6 and the mockups use, against its own rule; dark brand check badge on the food plate is 2.19:1",
      "evidence": [
        { "file": "docs/v2-design.md", "line": 354 },
        { "file": "docs/v2-design.md", "line": 455 },
        { "file": "docs/v2-plan.md", "line": 474 },
        { "command": "node contrast-mine.mjs tokens.css and the rendered mockup pairs", "output": "brand/surface-muted 4.13 5.53; brand-strong/surface-muted 5.58 7.42; brand/highlight 4.37 4.11; focus/highlight 6.08 5.34; on-brand/danger 6.53 8.57; brand/food-plate 4.92 2.19; dark line-strong/highlight 2.73" }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "Unavailable cards at 60 % opacity put the word Unavailable below AA (muted 2.71:1 light, 3.87:1 dark)",
      "evidence": [
        { "file": "docs/v2-design.md", "line": 453 },
        { "file": "apps/web/src/features/menu/ProductCard.tsx", "line": 45 },
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 84 }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "Frozen test assertions conflict with 7.4.6: no Add when unavailable, icons inside buttons and data-field elements, pinned classes",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx", "line": 132 },
        { "file": "apps/web/src/features/checkout/CheckoutPage.test.tsx", "line": 96 },
        { "file": "apps/web/src/features/orders/OrdersPage.test.tsx", "line": 169 },
        { "file": "apps/web/src/features/orders/OrderPage.test.tsx", "line": 87 },
        { "file": "apps/web/src/features/cart/CartPage.test.tsx", "line": 256 }
      ]
    },
    {
      "id": "S6",
      "severity": "should-fix",
      "title": "One solid brand button per view cannot be checked: the pressed language button, signed-out demo plus sign-in, Pay now per order, pages with no named main action",
      "evidence": [
        { "file": "docs/v2-design.md", "line": 321 },
        { "file": "docs/v2-plan.md", "line": 463 },
        { "file": "apps/web/src/features/orders/OrdersPage.tsx", "line": 86 },
        { "file": "apps/web/src/features/auth/AuthForm.tsx", "line": 47 }
      ]
    },
    {
      "id": "S7",
      "severity": "should-fix",
      "title": "Must-not-change lists name a wrong label and miss attributes, roles and names the e2e and unit tests use",
      "evidence": [
        { "file": "docs/v2-plan.md", "line": 425 },
        { "file": "docs/v2-plan.md", "line": 478 },
        { "file": "apps/web/src/shared/i18n/locales/en.json", "line": 62 },
        { "file": "e2e/fixtures.ts", "line": 202 },
        { "file": "e2e/fixtures.ts", "line": 217 }
      ]
    },
    {
      "id": "S8",
      "severity": "should-fix",
      "title": "Decisions 15 and 16 do not record Kane's words: 16 adds a bowl style, every product has one and a disclosure promise; 15 drops friendly and over the card tops",
      "evidence": [
        { "file": "docs/decisions.md", "line": 23 },
        { "file": "docs/decisions.md", "line": 22 },
        { "file": "docs/decisions.md", "line": 3 }
      ]
    },
    {
      "id": "S9",
      "severity": "should-fix",
      "title": "Two accessibility rules describe markup that does not exist: aria-live is on the cart link, and no element can carry aria-pressed for a selected ingredient",
      "evidence": [
        { "file": "docs/v2-design.md", "line": 467 },
        { "file": "apps/web/src/app/Header.tsx", "line": 79 },
        { "file": "docs/v2-design.md", "line": 526 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Reference and 7.4 differ on radii, pill size, Remove colour, stepper weight and brand-quiet hover; the comparison has no class for it",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 392 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Reference README is stale: old contrast table, placeholder text, symbol ids that are not seed slugs, IngredientSprite",
      "evidence": [{ "file": "docs/design/market-table/README.md", "line": 190 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "13a, 13c and 13d will likely pass 600 lines and only 13b says so",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Rules a reviewer cannot score as written: vague words, missing widths, timing, order title size, KB, diet pills",
      "evidence": [{ "file": "docs/v2-design.md", "line": 322 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Tooling details: @font-face after @import, two OFL.txt in one folder, font-display utility, 1.5 px borders, font family names",
      "evidence": [{ "file": "docs/v2-design.md", "line": 399 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Work with no owner: drawing and icon sources, bowl mark, order line photos, 13a components tested by 13d, admin layout, error page footer",
      "evidence": [{ "file": "packages/contracts/src/orders.ts", "line": 113 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "No check compares a plan section heading with its table row (pre-existing)",
      "evidence": []
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "Try the demo is limited to 5 per hour per IP, so a capture run per combination hits 429",
      "evidence": [{ "file": "apps/api/src/modules/http/rate-limiter.ts", "line": 13 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "17 of 18 files are under docs/; scripts/guards/guards.test.mjs is named under ## Scope with a true reason (the table now has 30 rows; B1-B7)"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no behaviour changes; the one changed test line (26 to 30) proves the plan table has exactly 30 rows, and with the key comparison it fails on a missing row, a missing section or a different title (B1-B4, B6, B7)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author showed a wrong 13c title failing the self-test (exit 1) and a broken link failing doc-links (exit 1); I made six breaks fail the self-test and four out-of-section paths fail plan-scope"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the added-line scan matches only hex colours and globs; tokens.css drops the reference's header comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD exit 0; no machine path, private address or token in either commit; the PNGs have no text or EXIF chunks; the author's saved logs are clean"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no product path changes (plan-scope route none), so there is no product behaviour to run live"
    }
  }
}
```

Verdict: pass with conditions

