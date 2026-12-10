# Review 6277494898 on #54

- Reviewed commit: `48492b7a332e04d720ffe1ea0db63623993500ee`
- Submitted: 2026-12-10T09:55:04Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/54#pullrequestreview-6277494898

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 48492b7a332e04d720ffe1ea0db63623993500ee, run in a scratch clone of that head merged with `main` fb72dab (a fast-forward, so the tested tree is the head's own) on the shared build host.

**Verdict: pass with conditions.** All nine Should-fix items from my review of `90f46fc` are closed: I repeated each one's check at this head and it now passes. Every check and every CI job passes. One new Should-fix remains: §7.4.4 drops the mockup's desktop type steps without saying so. The 13a and 13c builders and reviewers would hit it at 1440 px, and it is a small text change.

Logs, redacted, with the scripts that produced them: https://github.com/KaneNguyen03/poke-life/tree/e5a10f0dcefcc1c6a4e46e555ff590f513fc8d9c/pr/54/48492b7/review-20261210T093835Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Docs link self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 15/15 |
| Docs links | `node scripts/guards/doc-links.mjs --list` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Plan scope | `node scripts/guards/plan-scope.mjs --pr 54` | exit 0, `Route: none needed (no product path changed).` |
| Title | `node scripts/guards/pr-title.mjs --title "docs(plan): add the visual design track"` | exit 0 |
| Defect register | `defect-register.test.mjs`, `defect-register.mjs`, `v1-checks.mjs` | 0 (17/17), 0 (31 entries, 0 problems), 0 (8/8) |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | exit 0, 17 commits, no leaks |
| Formatting | `npx --no-install prettier --check` on the changed text files | exit 0 |
| Install | `npm ci` | exit 0 |
| CI on the head | `gh pr checks 54` | every job passes on `48492b7` (CI, docs, pr-guards, defect-register, planted-defects, qa-scripts); `review-verdict` skipped, as it does for a bot review |
| History | `git merge-base --is-ancestor 90f46fc 48492b7a` | exit 0: no force-push |
| Scope | `git diff origin/main...HEAD --stat` | 19 files: 18 under `docs/`, plus the one line of `scripts/guards/guards.test.mjs`; `tokens.css`, `plan-scope.json` and the test line are unchanged since `90f46fc`, and no "May touch" or "Depends on" line changed |
| Body | `gh pr view 54 --json body` | 37 lines, the six fixed headings; its figures (40 pairs, 39 symbols, 18 icons, entries 14 to 17) match the diff |

Breaking the changed check again, in my clone, then reverting: dropping the 13c row, dropping section 13c from `plan-scope.json`, changing either title, setting the count back to 26 and adding a 31st row each make `guards.test.mjs` exit 1. Changing only a `## PR` heading still exits 0 (N7 from the first review, older than this PR) (`11-breaks.log`).

## The earlier findings, checked again

| # | My check at this head | Result |
| --- | --- | --- |
| S1 | Cropped all ten shipping originals at the ratios now in §7.4.7, and at ±0.02 (`scripts/crops.mjs`). The teriyaki-chicken original is md5 `89ee4e16a7b3…`. | Closed. None of the ten circles shows grey table, and every rim is kept, teriyaki-chicken at 0.59 included. The nine ratios the authors did not re-measure hold as they are. |
| S2 | The live bowls against `BOWL_RULES` (a sauce is required) | Closed. 13a uses rice + salmon + edamame + shoyu (525 kcal = 240 + 180 + 60 + 45). PR 10 adds shoyu (705 kcal), PR 11 orders 525 kcal, 13c's bowl has spicy mayo, and 13d's order holds that bowl. |
| S3 | My own WCAG script over `tokens.css`, run before I read the table (`03-contrast-table.txt`). Then every pair I derive from §7.4.6, plans 13a to 13d and the mockups. | Closed. 19/19 tokens and 40/40 rows are identical, light and dark, and none is below its minimum. Every pair the components use is listed: `brand` and `brand-strong` on `surface-muted`, `brand`, `brand-strong`, `focus` and `danger` on `highlight`, `on-brand` on `danger`. The two remaining failures are banned in writing: nothing with a `line-strong` border on dark `highlight` (2.73), and the check badge always keeps its `brand-soft` ring (bare `brand` on the dark plate is 2.19). |
| S4 | §7.4.6 Card and Ingredient card | Closed. Only the photo or drawing dims, and the name, price and "Unavailable" stay at full strength. An unavailable ingredient keeps a disabled "Add", which matches `BowlBuilderPage.test.tsx:132`. |
| S5 | Each assertion I listed, against "Markup the tests read" (§7.4.6) and the 13a, 13c and 13d lists | Closed. Icons are drawn by CSS on the element, so `'>Try the demo</button>'` (`CheckoutPage.test.tsx:96`, `OrdersPage.test.tsx:169`), the text-only button readers (`DemoPanel.test.tsx:36`, `OrderPage.test.tsx:87`) and the `data-field` readers (`ProductCard.test.tsx:29`, `OrderPage.test.tsx:83`) pass unchanged. The pinned `class="text-muted"` lines are listed (`CartPage.test.tsx:256`). All 51 test lines the sections cite exist and say what the plan says (`20-cited-test-lines.txt`). Four smaller pins are not cited (N11). |
| S6 | §7.4.1's table, state by state, against the code | Closed. A reviewer can count the solid `brand` buttons and links in every state. The pressed language button is excluded and the header's "Sign in" is quiet. The coordinator's choice holds in both §7.4.1 and 13d: signed out, "Try the demo" stays solid and the sign-in form's "Sign in" goes quiet. `DemoActions` has one button whose label switches, so 13c sets its variant in one place for every page. |
| S7 | Every attribute, role and name the e2e and unit tests read on these pages | Closed. "Add to cart: {name}" is now correct. 13d holds `data-status`, `data-order-id`, `data-state`, "Keep it", "Try the demo" and "Open admin view". 13c holds `data-available`, `data-category`, `data-violation` and the roles. 13a and 13b hold the `main` landmark. Small gaps remain in N11 and N12. |
| S8 | Entries 14 to 17 against Kane's words, word for word; `git diff origin/main HEAD -- docs/decisions.md` | Closed. Each entry quotes his pick exactly: "Ngay sau PR theo dõi đơn" (8 December), "Ảnh do AI tạo" (8 December), "A: chụp từ trên, nền đá sáng" (8 December), "Hướng 1: Market Table" (9 December). Entry 17 says the description beside the option was the coordinator's. The diff removes 0 lines, so entries 1 to 13 and "Open" are unchanged. §7.4's intro, §7.4.7 and the reference README now credit the bowl colour, the grey table, the fonts, "every product has one" and the AI statement to the design brief. |
| S9 | `Header.tsx:79`, `en.json:33-37` | Closed. The cart link keeps `aria-live` and `aria-atomic`, as built. A selected ingredient is announced by "One more portion of {name}", "One less portion of {name}" and "Remove {name}" replacing "Add {name}", which all exist. |

What the fixes added:
- **`drawings.svg`** is well-formed XML (Python's ElementTree) with 39 symbols:
  - 20 ingredients on a 40 grid, covering all 20 seed slugs through the 7 short ids §7.4.8 maps;
  - 18 icons on a 24 grid;
  - `mark-bowl`.
  
  It holds only `circle`, `ellipse`, `path`, `rect`, `style`, `svg` and `symbol`. It has no script, `use`, link, `url()`, hex colour, comment or metadata; its colours are `var(--color-food-*)`, `brand` and `accent`. 38 symbols are identical to the mockup's sprites, and `mark-bowl` is the mockup's wordmark mark (`22-drawings-vs-mockup.txt`). See N9 for two missing icons.
- **The seven aligned values** match the mockup's stylesheet: "Remove" in `ink` with an underline on hover, brand-quiet hover `canvas`, panels `xl`, side and ingredient cards `lg`, kcal pill and status badge `--text-sm`, stepper count 650.
- **The new sentences for N2 to N6 are true and checkable:**
  - `@font-face` goes right after `@import`.
  - The licence files are `OFL-Fraunces.txt` and `OFL-BeVietnamPro.txt`.
  - `font-[650]` gives the 650 weight.
  - The widths 640, 768, 1024 and 1200 are the mockup's `@media` steps, with two columns at 640 and the wider gutter at 768.
  - The highlight holds 1 s, then fades over 2 s.
  - The diet-tag rule is stated.
  - The footer is described as inside the app shell.
  - The order page has no item photos, as in the reference.

## Blockers

None.

## Should fix

**S10. §7.4.4 drops the mockup's desktop type steps, and nothing lists them as a departure.** From 1024 px the mockup steps up several sizes, measured in Chromium at 390 and 1440 (`23-type-sizes.txt`):

| Element | Mockup at 390 → 1440 | §7.4.4 |
| --- | --- | --- |
| Menu section titles and the build-your-own banner title (`.section-title`, `.byo h2`) | 28 → 36 px | `--text-2xl`, 28 px, at every width (`docs/v2-design.md:440`) |
| Builder summary price (`.sum-price`) | 28 → 48 px | `--text-2xl` (`docs/v2-design.md:440` and `:493`) |
| Nav links and the cart pill | 14 → 16 px | `--text-sm` (`docs/v2-design.md:436`) |
| Lede | 16 → 18 px | not covered |
| Wordmark | 24 → 26 px | not covered |

The page titles, the hero title and the order title do follow the mockup's steps.

Built to §7.4, the 13a header and 13c's menu and builder at 1440 come out smaller than `menu-1440.png`, `builder-1440.png` and the contact sheet, which show the look Kane picked. 13a's comparison classes a difference as *spec* only "as the reference README lists", and the README's departures (`docs/design/market-table/README.md:17`) do not include these, so reviewers may call the same capture *spec* or *defect*.

Fix: add the from-1024 sizes to the type table: section and banner titles `--text-3xl`, summary price `--text-4xl`, nav links and the cart pill `--text-base`, lede `--text-lg`, wordmark 1.625rem. Or list them as deliberate departures in the README.

## Notes

**N9. `drawings.svg` has no `bike` or `card` icon.** §7.4.6 names both, for the Out-for-delivery and Awaiting-payment badges, and 13a is told "the icons … come from the reference's `drawings.svg`" (`docs/v2-plan.md:387`). Its "arrow-right" is `i-arrow`, and `bag-plus`, `camera` and `ring` are extra. §7.4.6's "A new icon is drawn the same way" lets 13a draw the two, so this costs a sentence, not a blocker.

**N10. Say where the icon masks live.** §7.4.6 now draws icons with `mask-image`, which needs a `url()`. 13a's own test fails on any `url(` in `theme.css` outside `/fonts/` (`docs/v2-plan.md:398`), and 13a may add public files only under `fonts/`. A builder who puts the icon utilities in `theme.css`, the natural place in Tailwind 4, fails their own test. Name the file (for example `data:` URIs in a stylesheet under `shared/ui/`), or let the test allow `url("data:image/svg+xml…`.

**N11. A few markup pins are not cited, although §7.4.6 says the lists name them "file and line".**
- `BowlBuilderPage.test.tsx:118`, `:128`, `:145` and `:168` match an ingredient row as `<li data-slug="…"`, with `data-slug` as the first attribute, and slice it to its first `</li>`.
- `ProductCard.test.tsx:59` needs `aria-label` after `data-action`.
- `OrderPlacedPage.test.tsx:55` reads the "Pay now" link as text-only.

Today's markup already fits all of them (`BowlBuilderPage.tsx:69-72`), so a builder who only changes classes is safe (`21-markup-assertions.txt`).

**N12. 13d's list does not protect the English strings that the e2e asserts on its pages, as 13c's list does** (`docs/v2-plan.md:487`). For example: "Placing your order…" (`e2e/ordering.spec.ts:294`), "Cancelling…" (`e2e/orders.spec.ts:61`, `e2e/tracking.spec.ts:160`), "We cannot find this order." (`e2e/tracking.spec.ts:113`), "Loading your orders…" and "You have no orders yet." (`e2e/orders.spec.ts:125`, `:128`). The e2e gate catches a change.

**N13. One size limit, two units.** 13b's check says "none is over 200 KB" (`docs/v2-plan.md:431`); §7.4.7 now says 200,000 bytes (`docs/v2-design.md:534`).

**N14. The items the authors left, ranked.**
- *Heading versus table:* no check compares a `## PR` heading with its table row (N7). This is older than this PR, and no 13x builder hits it.
- *Border widths:* Chromium computes the 1.5 px borders as 1 px at a pixel ratio of 1, and every capture the plan asks for is at 1x. A 13a to 13d reviewer who measures computed borders will read 1 px for a correct build; "1.5 px in CSS" or a 2x measurement would settle it.
- *Admin screens:* the admin layout, dialog, table and drawer are missing from §7.4.6 and have no owner. PRs 14, 15, 16 and 18 hit this, not 13a to 13d.
- *Badge test placement:* 13a's status badge is tested by 13d. 13d can place that test under `features/orders/`.
- *The 1024 to 1199 header row:* it is specified but still never captured, since captures are at 390 and 1440 only.
- *Folder size:* the reference folder is now 6,244,633 bytes (5.96 MiB), at the edge of the "about 6 MB" budget.

## Not verified

- `npm run lint`, `typecheck`, `test` and `build` were not run locally. The host was under load from other agents, and this PR changes no code. CI ran them green on this head, and prettier passes on the changed files.
- Entry 16's "in three styles": the coordinator's account says only that Kane picked from sample photos.
- The forty WebP files are not in this PR.
- The bowl ratios are checked by eye on 300 px crops. The other sizes are measured at a device pixel ratio of 1 only.

```json
{
  "verdict": "pass with conditions",
  "commit": "48492b7a332e04d720ffe1ea0db63623993500ee",
  "findings": [
    {
      "id": "S10",
      "severity": "should-fix",
      "title": "7.4.4 drops the mockup's from-1024 type steps (section and banner titles 36 px, summary price 48 px, nav and cart 16 px) and the README does not list them as departures",
      "evidence": [
        { "file": "docs/v2-design.md", "line": 440 },
        { "file": "docs/v2-design.md", "line": 436 },
        { "file": "docs/design/market-table/README.md", "line": 17 },
        { "command": "Playwright computed font-size on the reference mockup pages at 390 and 1440", "output": ".section-title 28px -> 36px; .byo h2 28px -> 36px; .sum-price 28px -> 48px; .nav-link 14px -> 16px; .cart 14px -> 16px; .lede 16px -> 18px; .wordmark 24px -> 26px" }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "drawings.svg has no bike or card icon, which 7.4.6 names for two status badges",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 387 }]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "Icon masks need url(); 13a's test bans url( in theme.css outside /fonts/, so say where the icon CSS lives",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 398 }]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "Uncited markup pins: ingredient rows as li with data-slug first, aria-label after data-action, the Pay now link",
      "evidence": [{ "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx", "line": 118 }]
    },
    {
      "id": "N12",
      "severity": "note",
      "title": "13d does not protect the English strings the e2e asserts on its pages",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 487 }]
    },
    {
      "id": "N13",
      "severity": "note",
      "title": "13b says 200 KB while 7.4.7 says 200,000 bytes",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 431 }]
    },
    {
      "id": "N14",
      "severity": "note",
      "title": "Left items ranked: heading check, 1.5 px at 1x, admin components, badge test placement, the 1024-1199 header row, folder size",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "18 of 19 files are under docs/; scripts/guards/guards.test.mjs is named under ## Scope with a true reason (30 plan rows); no May touch line changed, so plan-scope.json still mirrors the plan"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no behaviour changes; the one test line (26 to 30) is unchanged since 90f46fc and still fails on a missing row, a missing section or a different title"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the first round showed its breaks failing; I broke the changed check seven ways again at this head, and six exit 1"
    },
    "no_comments": {
      "result": "pass",
      "reason": "tokens.css is unchanged since 90f46fc and has no comment; drawings.svg has no <!-- and no other comment form; the only other code line is the unchanged count"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD exit 0 on 17 commits; no machine path, private address or token in any commit, in drawings.svg or in the authors' saved fix logs"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no product path changes (plan-scope route none), so there is no product behaviour to run live"
    }
  }
}
```

Verdict: pass with conditions

