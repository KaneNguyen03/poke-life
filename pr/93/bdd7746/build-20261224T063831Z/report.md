# PR 93: report

- Pull request: https://github.com/KaneNguyen03/poke-life/pull/93, ready for review, label `harness`.
- Head: `bdd7746f4929e95258a27f4e95b5e9309f4ba7f1`. Base: `main` at `ff162132`, which had not moved at the last check. No merge commit.
- Verification comment: https://github.com/KaneNguyen03/poke-life/pull/93#issuecomment-8023589234

## CI on the head, every job by name

| Workflow (run) | Jobs | Result |
| --- | --- | --- |
| CI ([51527052006](https://github.com/KaneNguyen03/poke-life/actions/runs/51527052006)) | api, audit, build, e2e, lint, migrate-diff, typecheck, unit | pass |
| pr-guards ([51527051917](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051917)) | guards-selftest, harness-change, plan-scope, pr-title, secret-scan | pass |
| planted-defects ([51527051916](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051916)) | planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest | pass |
| docs ([51527051967](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051967)) | docs-links | pass |
| defect-register ([51527051935](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051935)) | defect-register | pass |
| agent-guard ([51527051980](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051980)) | agent-guard | pass |
| qa-scripts ([51527051756](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051756)) | qa-scripts | pass |
| Release ([51527051890](https://github.com/KaneNguyen03/poke-life/actions/runs/51527051890)) | deploy-script, image | pass; publish skipped (it runs only on a tag) |
| CodeRabbit | | skipped, no automatic review on this repository; nothing was asked of it |

## The section's number

21c, under the rule PRs 13a to 13d set in the revision of 2026-12-09: a PR added later takes the number of the PR it lands after, plus the next free letter. 21c lands after 21b and before 22. The plan's revision note of 2026-12-24 states the rule.

## "May touch", word for word

- `apps/web/src/shared/ui/{Icon.tsx,Icon.test.tsx}`;
- `apps/web/src/app/{Header.tsx,Header.test.tsx,theme.test.ts}`;
- `apps/web/index.html`, `apps/web/public/{favicon-16.png,favicon-32.png,favicon-48.png,apple-touch-icon.png}`;
- `e2e/header.spec.ts`;
- `docs/design/logo/{mark.svg,mark-dark.svg,mark-mono.svg,mark-mono-dark.svg,favicon.svg,favicon-16.svg,lockup.svg,lockup-dark.svg,lockup.png,lockup-dark.png}`;
- `README.md`.

`docs/process/plan-scope.json` section `21c` lists the same 22 paths, one per line.

## Kane's words as quoted (decision 24, design §7.4.11 and §13)

- "mà sao cái poke life v2 không thấy logo v bro"
- Asked "Logo cho poke-life v2 làm theo cách nào?", he picked "Làm ba mẫu cho tôi chọn".
- Asked "Chọn mẫu logo nào cho poke-life v2?", he picked "Mẫu 2, chữ p có cái tô".

The English glosses in decision 24 are in parentheses, as the rows above it have them. Everything else (the name "A p with a bowl" and the description) is marked as the builders' reading.

## Icon decisions, one line each

- PNG icons at 16, 32 and 48 px: in. Every browser of the floor reads a PNG icon by its `sizes`. 16 px is a tab at 1× and has its own drawing, 32 px is a tab at 2×, and 48 px covers larger site icons, which Google asks to be a multiple of 48 px.
- Home-screen icon (`apple-touch-icon`, 180 px, opaque on `canvas`): in. iOS and iPadOS Safari take the home-screen icon from this link and fill transparency black. No web app manifest: installing the demo as an app is not asked.
- SVG icon: out. A browser that takes it draws the 40-grid letter at 16 px in place of the 16 px drawing.
- `.ico`: out. No browser of the floor needs one when PNG icons are linked.

These rest on my knowledge of browsers. I re-read no browser documentation today, because the run allows no outside requests.

## The scope guard's two runs (scratch branch of this head, never pushed, title of 21c, empty body)

1. One change to each of the 22 listed paths: `Route: plan PR 21c (...)`, `22 changed, 0 outside the section.`, exit 0.
2. The same plus `apps/web/src/shared/ui/ProductPhoto.tsx`: `NOT EXPLAINED: apps/web/src/shared/ui/ProductPhoto.tsx`, exit 1.

## Self-test count, and what a new plan row touches

`node scripts/guards/guards.test.mjs` gave 93/94 with row 21c before line 41 changed, failing only on `31 !== 30`. It gives 94/94 after. On `main` it is 94/94 with 30 rows.

Line 41 is the only thing in `scripts/guards/` that a new plan row moves. The other readers pass unchanged: the headings check in the same file, `defect-register.mjs` (plan sections by heading) and `plan-scope.mjs` (through `plan-scope.json`). The other 30 and 31 in that folder are a test-file floor and the v1 inventory's 31 defects.

## What the brief got wrong

- "Not in this pull request: any file under ... `scripts/`" could not hold: a new plan row needs `scripts/guards/guards.test.mjs:41` raised from 30 to 31, as #54 did. The coordinator allowed it on 2026-12-24.
- "Where the design records his decisions": the design cites them by number from `docs/decisions.md`. Decision 24 went there, with a bullet in design §13. The PR therefore changes five files, not two.
- Builders' change to what Kane saw: the dark mark leaves out the food's outline. It measures 1.76:1 on dark `canvas` and 1.58:1 on dark `surface`, and §7.4.3 allows no failing pair. The fills are the edge instead (6.02 to 8.85:1). The difference is nearly invisible, but it differs from `sample-2/mark-dark.svg`.

## Not verified

- Whether GitHub shows an SVG lockup's embedded font (the reason the section asks for PNG lockups in the README).
- Whether `Xvfb -fbdir` gives a usable tab capture on codebox (the section names it as one way; no screenshot tool is installed).
- The favicon in a real tab, on a high-density screen, or against browser themes (left to 21c's captures, and named under Leaves).
- Whether Kane's two answers were option labels or typed text: the brief's word "picked" is what decision 24 uses.

## The changed passages, word for word (`git diff origin/main...HEAD` of the documents)

```diff
diff --git a/docs/decisions.md b/docs/decisions.md
index 3a36dfb0..c7e448e1 100644
--- a/docs/decisions.md
+++ b/docs/decisions.md
@@ -28,6 +28,7 @@ what was decided.
 | 21 | 2026-12-11 | Asked "Gộp PR vào main có tự đưa web lên bản chạy thật không?" (does merging a pull request into `main` put the web on the live site by itself?), Kane picked "Có, tự động theo mỗi lần gộp" (yes, automatically on every merge). The coordinator had recommended the other option, "Không, chỉ bạn triển khai" (no, only you deploy). The description beside his pick was the coordinator's, not Kane's: faster, but a merge by the bot changes the live site and the web can go live before the API. For the web, this replaces decision 10: a merge to `main` by the coordinator now deploys it. For the API and the database, decision 10 stands unchanged. | [v2 design](v2-design.md) §11.3, [plan](v2-plan.md) "Rules for every PR" and PR 21a, [ADR 0012](adr/0012-web-deploys-on-every-merge.md) |
 | 22 | 2026-11-30 | Asked "PR #16 (chặn agent) qua 4 vòng vẫn lách được. Đi hướng nào?" (PR #16, the agent guard, could still be got around after four rounds of review: which way now?), Kane picked "Bản chặn nhỏ, chỉ chống nhầm" (a small guard, against mistakes only). The description beside that option was the coordinator's, not Kane's: drop the shell reader; keep a short hook that refuses the plainly written forms of a merge, a push to `main`, a force-push, a deploy, a change of repository settings, setting `qa-review` oneself, and reading a key file; the measure is that the real commands of earlier pull requests are not refused by mistake; the documents say plainly that this is a seatbelt, and that the real barrier is GitHub's own rules. He declined a separate operating-system user with a restricted token, and declined having no hook at all. This replaces the guard of #16, which never merged. | [agent guard](../.claude/hooks/README.md), [agent pipeline](process/agent-pipeline.md), harness item 2 |
 | 23 | 2026-12-20 | Answering design §13's open question 1 (which Anthropic account pays for the AI suggestions, and the monthly cap), Kane chose his own Anthropic key and a cap of 5 USD a month. The design's §13 still lists the question as open. | [v2 design](v2-design.md) §9.4, §13 (question 1), [plan](v2-plan.md) PR 19, `.env.example` (`AI_MONTHLY_BUDGET_USD=5`) |
+| 24 | 2026-12-24 | Kane wrote "mà sao cái poke life v2 không thấy logo v bro" (why does poke life v2 have no logo). Asked "Logo cho poke-life v2 làm theo cách nào?" (how is the poke-life v2 logo made?), he picked "Làm ba mẫu cho tôi chọn" (make three samples for me to choose from). Shown the three samples, each as a page with its mark, lockup, favicons and a mock of the header, and asked "Chọn mẫu logo nào cho poke-life v2?" (which logo sample for poke-life v2?), he picked "Mẫu 2, chữ p có cái tô" (sample 2, the letter p with the bowl). Sample 2 is the one the builders named "A p with a bowl": a lowercase p whose round part is a poke bowl seen from above. The samples and their names were the builders', not Kane's. | [v2 design](v2-design.md) §7.4.11, §7.4.6 (Header), §7.4.3, [plan](v2-plan.md) PR 21c |
 
 ## Open
 
diff --git a/docs/v2-design.md b/docs/v2-design.md
index 7fa6b177..5b66a05f 100644
--- a/docs/v2-design.md
+++ b/docs/v2-design.md
@@ -313,7 +313,7 @@ Server state uses TanStack Query. The cart is a Zustand store persisted to `loca
 
 ### 7.4 Visual design
 
-The web app's look is **Direction 1, "Market Table"**: warm, photo-led and friendly. Kane picked the direction (decision 17), the timing right after plan PR 13 (decision 14), AI-generated dish photos (decision 15) and their style, shot from above on a light stone surface (decision 16). Everything else in this section comes from the design brief and the reference, among them the speckled off-white bowl and the grey of the table, the fonts, a photo for every product, and the statement that the photos are AI-generated. This section is the specification that plan PRs 13a to 13d build and that their reviewers check; every later screen (PRs 14 to 18 and 20) is built from it. The reference a reviewer compares against is in [`docs/design/market-table/`](design/market-table/README.md): its `tokens.css`, the direction's notes and the screenshots. Where the reference and this section differ, this section wins.
+The web app's look is **Direction 1, "Market Table"**: warm, photo-led and friendly. Kane picked the direction (decision 17), the timing right after plan PR 13 (decision 14), AI-generated dish photos (decision 15) and their style, shot from above on a light stone surface (decision 16). He also chose the mark beside the wordmark, the letter p whose bowl is a poke bowl (decision 24, §7.4.11). Everything else in this section comes from the design brief and the reference, among them the speckled off-white bowl and the grey of the table, the fonts, a photo for every product, and the statement that the photos are AI-generated. This section is the specification that plan PRs 13a to 13d build and that their reviewers check; every later screen (PRs 14 to 18 and 20) is built from it. The reference a reviewer compares against is in [`docs/design/market-table/`](design/market-table/README.md): its `tokens.css`, the direction's notes and the screenshots. Where the reference and this section differ, this section wins.
 
 #### 7.4.1 Principles
 
@@ -371,7 +371,7 @@ The `--color-food-*` tokens of the reference `tokens.css` colour the ingredient
 
 Every pair below meets WCAG 2.2 AA: 4.5:1 for text (SC 1.4.3; no text here relies on the large-text 3:1), 3:1 for control boundaries, selected borders and the focus ring (SC 1.4.11). A disabled control is exempt, as SC 1.4.3 allows. A foreground and background that are not in this table are not used together until the pair is added here with its ratio.
 
-The ratios are computed with the WCAG 2.2 relative-luminance formula from the hex values in [`tokens.css`](design/market-table/tokens.css), and truncated (never rounded up) to two decimals. Plan PR 13a turns this table into a unit test over `theme.css`, so a pair that drops below its minimum fails CI.
+The ratios are computed with the WCAG 2.2 relative-luminance formula from the hex values in [`tokens.css`](design/market-table/tokens.css), and truncated (never rounded up) to two decimals. Plan PR 13a turns this table into a unit test over `theme.css`, so a pair that drops below its minimum fails CI; plan PR 21c adds the mark's rows (§7.4.11) to it. A dash marks a scheme in which the pair is not used. A food colour has the same value in both schemes (§7.4.2), and the favicon is one file on every ground, in the light `brand`, because a browser tab does not follow the app's theme.
 
 | Pair | Use | AA minimum | Light | Dark |
 |---|---|---|---|---|
@@ -403,8 +403,8 @@ The ratios are computed with the WCAG 2.2 relative-luminance formula from the he
 | `line-strong` on `surface` | control border on cards | 3:1 | 3.81 | 4.08 |
 | `line-strong` on `surface-muted` | control border on oat panels | 3:1 | 3.20 | 3.67 |
 | `line-strong` on `brand-soft` | stepper border in a selected card | 3:1 | 3.13 | 3.24 |
-| `brand` on `canvas` | main action shape, selected border | 3:1 | 4.53 | 6.83 |
-| `brand` on `surface` | main action shape on cards | 3:1 | 4.92 | 6.15 |
+| `brand` on `canvas` | main action shape, selected border, the mark's letter (§7.4.11) | 3:1 | 4.53 | 6.83 |
+| `brand` on `surface` | main action shape on cards, the mark's letter in the header | 3:1 | 4.92 | 6.15 |
 | `brand` on `brand-soft` | selected card border, brand-quiet border on the banner, the check badge against its ring | 3:1 | 4.04 | 4.88 |
 | `brand` on `surface-muted` | main action on an oat panel, the pressed language on its track | 3:1 | 4.13 | 5.53 |
 | `brand` on `highlight` | main action on the `CART_STALE` panel, the arrived event's marker | 3:1 | 4.37 | 4.11 |
@@ -415,11 +415,20 @@ The ratios are computed with the WCAG 2.2 relative-luminance formula from the he
 | `focus` on `surface-muted` | focus ring on oat panels | 3:1 | 5.74 | 7.18 |
 | `focus` on `brand-soft` | focus ring in a selected card | 3:1 | 5.62 | 6.34 |
 | `focus` on `highlight` | focus ring on the `CART_STALE` panel | 3:1 | 6.08 | 5.34 |
+| light `brand` on dark `canvas` | the favicon's letter in a dark browser (§7.4.11) | 3:1 | — | 3.63 |
+| light `brand` on dark `surface` | the favicon's letter in a dark browser | 3:1 | — | 3.27 |
+| `food-outline` on `canvas` | the edge of the mark's salmon and leaf, light mode | 3:1 | 9.35 | — |
+| `food-outline` on `surface` | the edge of the mark's salmon and leaf in the header, light mode | 3:1 | 10.14 | — |
+| `food-salmon` on `canvas` | the edge of the mark's salmon, dark mode | 3:1 | — | 6.69 |
+| `food-salmon` on `surface` | the edge of the mark's salmon in the header, dark mode | 3:1 | — | 6.02 |
+| `food-greens-light` on `canvas` | the edge of the mark's leaf, dark mode | 3:1 | — | 8.85 |
+| `food-greens-light` on `surface` | the edge of the mark's leaf in the header, dark mode | 3:1 | — | 7.97 |
 
-Two limits follow from pairs that fail, so they are not used:
+Three limits follow from pairs that fail, so they are not used:
 
 - **Nothing but text, links, the main action and the timeline marker on `highlight`.** A quiet button's, stepper's or input's `line-strong` border measures 2.73:1 on dark `highlight`.
 - **The check badge keeps its ring.** A bare `brand` badge on the drawing's plate measures 2.19:1 in dark mode (`brand` on `--color-food-plate`), so the badge is always drawn with its 2 px `brand-soft` ring (§7.4.6), and is judged against that ring.
+- **The mark's food is outlined in light mode only.** On light `canvas` the salmon measures 2.46:1 and the leaf 1.86:1, so in light mode their edge is the `food-outline` line; that line measures 1.76:1 on dark `canvas` and 1.58:1 on dark `surface`, so in dark mode it is left out and the fills are the edge (§7.4.11).
 
 #### 7.4.4 Type
 
@@ -496,7 +505,7 @@ Rules for every interactive element:
 | **Form field** | Label above (`--text-sm`, 500, `ink`); input `surface`, 1.5 px `line-strong`, radius sm, at least 44 px tall, `--text-base` (so a phone does not zoom); hint below in `--text-xs` `muted`, linked with `aria-describedby` | none | `surface-muted` fill, 60 % opacity | Error: 2 px `danger` border, `aria-invalid="true"`, and the message below with an icon, linked with `aria-describedby` |
 | **Choice card** (payment method) | A `<label>` card holding a radio, the method name and a one-line note | `line-strong` edge | 60 % opacity | Checked: `brand-soft` fill, 2 px `brand` border, the radio's own dot |
 | **Status timeline** | Ordered list. 32 px `brand` markers: a check for a past event, a ring for the event that just arrived, an x on `danger` for Cancelled; a `brand` line joins them. Each event: the status word (700), who did it, and the time in `muted` `--text-sm`. | none | none | The event that just arrived sits on `highlight`, radius md, for `--duration-highlight-hold`, then fades over `--duration-highlight`. Under reduced motion it stays until the next update. |
-| **Header** | `surface`, 1 px `line` bottom edge. The wordmark (a drawn bowl mark and "Poke Life" in Fraunces 650; the link's accessible name stays "Poke Life"), the slot badge, nav links (600), the cart pill, the language switch and the session. Phones: row 1 holds the wordmark with the badge under it and the cart on the right; row 2 the nav, the language switch and the session. One row from 1200 px, in English and Vietnamese, signed out and signed in; from 1024 to 1199 px a signed-in session takes its own row. | Nav links: `brand-strong` | none | Current page: `aria-current="page"` and a 2 px `brand` bar under the link |
+| **Header** | `surface`, 1 px `line` bottom edge. The wordmark (the mark of §7.4.11, the letter p whose bowl is a poke bowl, and "Poke Life" in Fraunces 650 as live text; the mark is hidden from assistive technology, and the link's accessible name stays "Poke Life"), the slot badge, nav links (600), the cart pill, the language switch and the session. Phones: row 1 holds the wordmark with the badge under it and the cart on the right; row 2 the nav, the language switch and the session. One row from 1200 px, in English and Vietnamese, signed out and signed in; from 1024 to 1199 px a signed-in session takes its own row. | Nav links: `brand-strong` | none | Current page: `aria-current="page"` and a 2 px `brand` bar under the link |
 | **Cart pill** | Quiet pill: bag icon, the word "Cart", a count bubble (`brand` with `on-brand` above 0, `surface-muted` at 0). The link's accessible name starts with "Cart", and the link itself keeps `aria-live="polite"` and `aria-atomic="true"`, as today, so a screen reader hears "Cart (3)", not a bare number. | `surface-muted` fill | none | none |
 | **Language switch** | EN and VI buttons in a `surface-muted` track, each with its `lang`; a group named "Language" | `ink` text | none | Pressed: `brand` fill, `on-brand` text, 700, `aria-pressed="true"` |
 | **Session** | Signed out: "Sign in" quiet pill. Signed in: the name alone (600), on one line, cut with an ellipsis when it does not fit, then "Sign out" quiet pill (decision 19). "Signed in as" is not shown but stays in the accessible text, and the header shows no email. | as its button | none | none |
@@ -570,6 +579,22 @@ Each page follows its reference screenshot where one exists (menu, builder, orde
 
 The design adds **no runtime dependency**: no UI kit, icon set, font package, animation library or image library. It is Tailwind 4 (already installed), CSS, inline SVG and the files in `apps/web/public/`. PRs 13a to 13d add no package at all, runtime or development, and no image or font tooling. A PR that finds it needs a package stops and asks Kane, through the coordinator, before adding it.
 
+#### 7.4.11 The mark
+
+Kane chose the mark on 2026-12-24 (decision 24). He had written "mà sao cái poke life v2 không thấy logo v bro". Asked "Logo cho poke-life v2 làm theo cách nào?", he picked "Làm ba mẫu cho tôi chọn"; shown the three samples and asked "Chọn mẫu logo nào cho poke-life v2?", he picked "Mẫu 2, chữ p có cái tô". The builders' reading, not Kane's words: sample 2 is the one they named "A p with a bowl", described below. Plan PR 21c builds it.
+
+- **What it is:** the p of Poke, drawn so that the letter's round part, which type designers call its bowl, is a poke bowl seen from above, with a cube of salmon and a leaf inside it. The ring is the bowl's rim seen from above, as the photos are shot (§7.4.7).
+- **Drawn after Fraunces.** The letter is drawn by hand, not set from the font file, in the manner of Fraunces at weight 650 with `SOFT` 100 and `WONK` 0: a flag at the top of the stem, a bracketed foot, a full round bowl. The mark's letter and the wordmark share Fraunces: the words beside it stay live Fraunces text (§7.4.4), and a change to the wordmark's weight or axes redraws the letter to match.
+- **Forms**, each on the 40 grid of `BowlMark` and the ingredient drawings, with their sources in `docs/design/logo/` (plan PR 21c):
+  - colour, light: the letter in `brand`; the salmon in `food-salmon` with `food-salmon-fat` lines, and the leaf in `food-greens-light`, both outlined 1.2 in `food-outline` with round joins;
+  - colour, dark: the letter in the dark `brand`; the food's fills as in light, without the outline (§7.4.3, the third limit);
+  - one ink: the letter and the food in `ink` (the dark `ink` in dark mode), the salmon's lines cut out;
+  - the favicon: the letter alone, in the light `brand` on every ground. It has a 16 px drawing on a 16 grid, so that the stem, the ring and the counter fall on whole pixels, and the 40-grid letter serves 32 and 48 px and the 180 px home-screen icon, which sits on an opaque `canvas` square.
+- **Smallest sizes:** the full mark from 32 px; the header draws it at 32 px below 1024 px and at 36 px from 1024 px. Below 32 px the food no longer holds and only the letter is used, and at 16 px only the 16 px drawing.
+- **The lockup:** the mark, an 8 px gap, and "Poke Life" in Fraunces 650 with `--tracking-snug`, as the header sets them (§7.4.6). The words are never drawn into the mark, and the mark is hidden from assistive technology.
+- **Contrast:** the letter is held to 3:1 against its ground, as the main action's shape is. The food's edge is its outline in light mode and its fill in dark mode (§7.4.3). Pairs inside the drawing, such as the outline on the salmon (3.79:1) and the fat lines on the salmon (2.15:1), are the ingredient drawings' kind of use and have no minimum.
+- The drawn bowl, `BowlMark` (`mark-bowl` in the reference's `drawings.svg`, §7.4.8), stays the drawing of a product without a photo (§7.4.7). It is no longer the header's mark.
+
 ## 8. Realtime
 
 - Socket.IO on the API server, namespace `/rt`, using the same CORS allowlist.
@@ -780,6 +805,10 @@ It costs nothing, it does not sleep, and it uses what exists. Hostnames are `pok
 
 - The web is served by a Cloudflare Worker with static assets, not Vercel or Cloudflare Pages, and every merge to `main` deploys it. The API stays behind the Cloudflare Tunnel, and Kane deploys it (§11.3).
 
+**Decided by Kane on 2026-12-24** (decision 24)
+
+- The mark is the letter p whose bowl is a poke bowl (§7.4.11). Asked "Chọn mẫu logo nào cho poke-life v2?", Kane picked "Mẫu 2, chữ p có cái tô".
+
 **Still open**
 
 1. **AI key and budget** (to be asked when the AI phase is near). Which Anthropic account pays, and what is the monthly cap? *Recommended:* Kane's key, `claude-opus-5-5` at low effort, a $5 cap (about 140 typical calls; at least 31 even if every call hit the absolute worst case), and a workspace spend limit. If the cap is reached in practice, Claude Haiku 5.5 costs about 40× less per token, and the server-side checks in §9.2 keep results correct.
diff --git a/docs/v2-plan.md b/docs/v2-plan.md
index cfe2ef5f..515eab48 100644
--- a/docs/v2-plan.md
+++ b/docs/v2-plan.md
@@ -56,7 +56,8 @@ says what they enforce and where. Do not repeat their steps in a brief.
 | 20 | `feat(web): AI suggestions in the builder` | 10, 19 |
 | 21a | `chore(deploy): release image, production compose with tunnel, deploy with rollback` | 18 |
 | 21b | `chore(ops): backups, housekeeping jobs, monitoring and runbook` | 21a |
-| 22 | `docs: v2 README with before and after numbers` | 21b and Kane's first deploy (which needs the DNS move in design §11.3) |
+| 21c | `feat(web): the Poke Life mark in the header, its favicon and the README lockup` | 13b; lands after 21b and before 22 |
+| 22 | `docs: v2 README with before and after numbers` | 21b, 21c and Kane's first deploy (which needs the DNS move in design §11.3) |
 
 The dependencies are transitive. For example, 7 needs 2 through 6.
 
@@ -68,8 +69,14 @@ The dependencies are transitive. For example, 7 needs 2 through 6.
                                                                               │             └─ 13d ─┘
                                                                               └─ 17 ─ 18 (also needs 13c and 13d) ─ 19 ─ 20
                                                                      18 ─ 21a ─ 21b ─ [Kane deploys] ─ 22
+                                                               13b ─ 21c (alongside 21b) ─────────────── 22
 ```
 
+**Changed in the revision of 2026-12-24:**
+
+- PR 21c builds the Poke Life mark Kane chose (decision 24, design §7.4.11): the mark in the header, the favicon and the lockup in `README.md`. A PR added later takes the number of the PR it lands after and the next free letter, as 13a to 13d took 13's in the revision of 2026-12-09; 21c lands after 21b and before 22. That makes 30 PRs.
+- 22 now waits for 21c too, and keeps its lockup.
+
 **Changed in the revision of 2026-12-09:**
 
 - The visual design track, PRs 13a to 13d (design §7.4), lands after 13 and before 14, as Kane decided (decision 14). That makes 29 PRs.
@@ -92,6 +99,7 @@ The dependencies are transitive. For example, 7 needs 2 through 6.
 - 14, 15 and 16 once their inputs merge.
 - 19 can be written while 14–18 are in review, but it merges last.
 - 21a can be written alongside 19 and 20.
+- 21c with 21b.
 
 ---
 
@@ -701,11 +709,57 @@ The dependencies are transitive. For example, 7 needs 2 through 6.
     - Run the nightly job with the clock set 40 days ahead. The seed sandbox must again hold orders in the last 30 days.
     - Pass when both hold. Tear everything down.
 
+## PR 21c — `feat(web): the Poke Life mark in the header, its favicon and the README lockup`
+
+- **Depends on:** 13b, which keeps `BowlMark` as the drawing of a product without a photo. It lands after 21b and before 22, and can be built alongside 21b. Kane chose the mark (decision 24); design §7.4.11 describes it, and §7.4.3 holds its contrast pairs.
+- **May touch:**
+  - `apps/web/src/shared/ui/{Icon.tsx,Icon.test.tsx}`;
+  - `apps/web/src/app/{Header.tsx,Header.test.tsx,theme.test.ts}`;
+  - `apps/web/index.html`, `apps/web/public/{favicon-16.png,favicon-32.png,favicon-48.png,apple-touch-icon.png}`;
+  - `e2e/header.spec.ts`;
+  - `docs/design/logo/{mark.svg,mark-dark.svg,mark-mono.svg,mark-mono-dark.svg,favicon.svg,favicon-16.svg,lockup.svg,lockup-dark.svg,lockup.png,lockup-dark.png}`;
+  - `README.md`.
+- **Change:**
+  - **The mark.** `LetterMark` in `Icon.tsx`: the letter p of design §7.4.11, drawn on the 40 grid from `docs/design/logo/mark.svg` with the token class of each colour it uses (`fill-brand`, `fill-food-salmon`, `stroke-food-salmon-fat`, `fill-food-greens-light`, `stroke-food-outline`), and the food's outline left out under the `dark:` variant (§7.4.3). Its `<svg>` opens as `BowlMark`'s does: `viewBox="0 0 40 40" aria-hidden="true" focusable="false"`. `theme.css` does not change: every colour of the mark is a token already.
+  - **The header.** `LetterMark` replaces `BowlMark` beside the words, at the same `size-8 lg:size-9`. "Poke Life" stays live text in the link, and the link's accessible name stays "Poke Life".
+  - **The empty photo.** `BowlMark` stays in `Icon.tsx` and in `ProductPhoto.tsx`, where a product without a photo shows it (§7.4.7). `ProductPhoto.tsx` and its test do not change.
+  - **The favicon** is the letter alone: the food does not hold below about 32 px (§7.4.11). `index.html` gains one link per file, and each choice has its reason:
+    - PNG icons at 16, 32 and 48 px (`<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">`, and the same for 32 and 48): in. Every browser of the floor reads a PNG icon by its `sizes`; 16 px is a tab at 1× and has its own drawing, 32 px is a tab at 2×, and 48 px serves the larger site icons, such as a search result's, which Google asks to be a multiple of 48 px.
+    - An icon for a phone's home screen (`<link rel="apple-touch-icon" href="/apple-touch-icon.png">`, 180 × 180): in. iOS and iPadOS Safari take the home-screen icon from this link, and fill a transparent icon's background black, so it is opaque on `canvas`. No web app manifest: installing the demo as an app is not asked, and a manifest brings a name, colours and a start page to decide.
+    - An SVG icon: out. A browser that takes an SVG icon draws the 40-grid letter at 16 px in place of the 16 px drawing, and the three PNG sizes already cover a tab and a site icon.
+    - A `.ico`: out. No browser of the floor (`docs/design/market-table/README.md`, "What the CSS relies on (browser floor)") needs one when the page links PNG icons; only a client that ignores the links and asks for `/favicon.ico` would.
+  - The 16, 32 and 48 px files are those Kane saw beside the samples, which the coordinator supplies. The home-screen icon is `favicon.svg` on an opaque `canvas` square, rendered once at 180 px with the repository's Playwright Chromium. No package and no image tooling are added, and no render script is committed (§7.4.10).
+  - **The sources** in `docs/design/logo/`: the SVGs of §7.4.11 as Kane saw them, but `mark-dark.svg` and `lockup-dark.svg` without the food's outline (§7.4.3); and the two lockup PNGs, rendered from `lockup.svg` and `lockup-dark.svg` at three times their size (486 × 120 px).
+  - **The README.** `README.md` opens with the lockup in a `<picture>`: a `<source media="(prefers-color-scheme: dark)">` names `lockup-dark.png`, and the `<img alt="Poke Life">` names `lockup.png` at 243 × 60. GitHub shows the source that matches the reader's GitHub theme. PNG and not the SVG lockup: the SVG's words come from a Fraunces font embedded in the file, and whether GitHub's file server lets an image load that font was not checked, while a PNG shows the same pixels everywhere.
+- **Leaves:**
+  - a share image for link previews (`og:image`): it is what the public sees of the product in a chat or a feed, so its picture is asked of Kane on its own;
+  - a trademark search for the mark;
+  - the favicon on a high-density screen and against the tab colours of browser themes: the samples were checked only at a device pixel ratio of 1, on the identity's grounds.
+- **Visible result:** the header shows the terracotta p with its bowl beside "Poke Life", in light and in dark; the browser tab shows the p; the README opens with the lockup in the reader's theme.
+- **Verification:**
+  - Unit:
+    - `Icon.test.tsx`: `LetterMark` renders `<svg viewBox="0 0 40 40" aria-hidden="true"`, and its shapes are those of `docs/design/logo/mark.svg`, one by one: the element, its geometry, and the token class of its colour (`#c4471f` `fill-brand`, `#f07f4f` `fill-food-salmon`, `#ffe1cf` `stroke-food-salmon-fat`, `#93c55e` `fill-food-greens-light`, `#5a3a28` `stroke-food-outline`), with the food's outline dropped under `dark:`. Each of these must fail it: the letter's class changed to `fill-ink`, one food shape removed, the dark rule removed.
+    - `Header.test.tsx`: the header renders `LetterMark`, not `BowlMark`, right before the "Poke Life" link, and the case "keeps the wordmark link text only" passes unchanged. Putting `BowlMark` back must fail it.
+    - `theme.test.ts`: the rows §7.4.3 gains for the mark, each against its minimum, among them the two that cross schemes (the light `brand` on the dark `canvas` and `surface`) and the food colours, which keep their light value in dark mode. Setting light `--color-brand` to `#a93e1b` must fail the new case (2.89 on dark `canvas` and 2.60 on dark `surface`, while every other pair of the light `brand` still passes), and so must light `--color-food-outline` at `#b39a88` (2.45 on `canvas`).
+    - `ProductPhoto.test.tsx` passes unchanged (line 177 reads `BowlMark`'s opening tag).
+  - E2E, in `e2e/header.spec.ts`, at 1440 and at 390 px, with the colour scheme light and dark:
+    - the mark sits right before the "Poke Life" link, 36 px square at 1440 and 32 px at 390, its letter filled with that scheme's `brand` (`rgb(196, 71, 31)` light, `rgb(242, 128, 92)` dark), and the link's accessible name is still "Poke Life";
+    - the page's `<head>` holds `link[rel="icon"]` with the sizes `16x16`, `32x32` and `48x48`, and `link[rel="apple-touch-icon"]`, and a request to each `href` answers 200 with `content-type: image/png`;
+    - putting `BowlMark` back in the header, or pointing one icon link at a missing file, turns it red.
+  - Planted: none. No rule of the repository asks a planted case of this change: it adds no folder under `apps/api/src/modules/` (`evals/planted/README.md`, "Every module folder has a lint case"), closes no v1 defect (`scripts/guards/README.md`, "Who adds what"), and fixes no bug found after merge (`docs/quality/README.md`, "A fix adds the case for its bug"). A break its review makes becomes a case afterwards, in a harness PR (`evals/planted/README.md`, "Adding a case").
+  - Docs: `node scripts/guards/doc-links.mjs` passes, and the two files the README's `<picture>` names exist.
+  - Live: `npm run db:reset`, then `npm run dev`.
+    - Open `/` at 1440 and at 390 px, in light and in dark: the header shows the mark beside "Poke Life", as §7.4.11 draws it in each scheme.
+    - `curl -sI` each icon address on this checkout's web port: 200, and `content-type: image/png`.
+    - Pass when both hold.
+  - **Captures for Kane.** The build ends with captures of the real running app, not a mock: the header at 1440 and at 390 px, in light and in dark (four), and the favicon in a browser tab. A tab strip needs a headed browser: the repository's Playwright Chromium with `headless: false` on the host's virtual display (`xvfb-run`). The host has no screenshot tool, so the tab is captured from the display itself (for example `Xvfb -fbdir`, which writes the screen to a file) and converted without adding a package; installing a tool waits for the coordinator. The captures are not committed: their paths and sha256 go in the PR comment and the report, and the coordinator shows them to Kane.
+
 ## PR 22 — `docs: v2 README with before and after numbers`
 
-- **Depends on:** 21b, **and Kane's first public deploy**. The "public demo p95" figure can only be measured against the live site.
+- **Depends on:** 21b and 21c, **and Kane's first public deploy**. The "public demo p95" figure can only be measured against the live site.
 - **May touch:** `README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`.
 - **Change:** the portfolio README:
+  - the Poke Life lockup at the top, kept as 21c placed it (design §7.4.11);
   - what the project is, with a live demo link, how sandboxes and "Open admin view" work, and a privacy note;
   - an architecture diagram;
   - the design §12 before and after table, with every "after" value measured on `main` and on the live site;
diff --git a/scripts/guards/guards.test.mjs b/scripts/guards/guards.test.mjs
index a9b0010a..efd67167 100644
--- a/scripts/guards/guards.test.mjs
+++ b/scripts/guards/guards.test.mjs
@@ -38,7 +38,7 @@ const S = (n) => scope.sections[n].title;
 test('every PR in the plan table has a section with the same title, and no extra ones', () => {
   const plan = readFileSync(join(root, 'docs/v2-plan.md'), 'utf8');
   const rows = [...plan.matchAll(/^\| (\w+) \| `([^`]+)`/gm)].map((m) => [m[1], m[2]]);
-  assert.equal(rows.length, 30);
+  assert.equal(rows.length, 31);
   for (const [id, title] of rows) assert.equal(scope.sections[id]?.title, title, `section ${id}`);
   assert.deepEqual(Object.keys(scope.sections).sort(), rows.map(([id]) => id).sort());
 });
```
