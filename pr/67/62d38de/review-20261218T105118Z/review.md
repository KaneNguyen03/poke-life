# Review 6409118609 on #67

- Reviewed commit: `62d38dea5ecf7f33b6eefebe0ac57d3c216a8d14`
- Submitted: 2026-12-18T10:51:18Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6409118609

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 62d38dea5ecf7f33b6eefebe0ac57d3c216a8d14, run in a fresh scratch clone on codebox (the head merged with `main` b6d8541 is the head itself: `git merge-tree --write-tree origin/main HEAD` and `HEAD^{tree}` are both `0cb28e2`).

**Pass with conditions.** Eight of the nine findings are true of `main` and of the reviews they cite, the guards and CI are green, and each section can be built with the scope guard as it is. Two things should change on this PR first: 21a's new `wrangler dev` check cannot run under the agent guard that this PR's own line specifies (S1), and the Allure debt row (item 9) describes a cause the code does not have (S2). No choice here is Kane's to make, but the photo-host question the plan leaves to him is recorded nowhere he will see it (N1).

Logs: [qa-logs `pr/67/62d38de/review-20261218T105022Z`](https://github.com/KaneNguyen03/poke-life/tree/0ae5d9203ef81c6eac129e6b17b5af5d6de6fbc2/pr/67/62d38de/review-20261218T105022Z). They hold every command below with its output, the guard runs, and the Cloudflare pages as read today (`cloudflare/`).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Scope of the diff | `git diff --numstat origin/main...HEAD` | 5 files, +31 −13: `docs/architecture.md` 2/0, `docs/process/agent-pipeline.md` 1/1, `docs/process/plan-scope.json` 1/0, `docs/v2-design.md` 4/4, `docs/v2-plan.md` 23/8. Documents and one scope-data line. |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs` | 15/15; 36 files, 213 relative links, exit 0 |
| Module table | `module-table.test.mjs`; `module-table.mjs` | exit 0; 15 rows |
| Guards self-test (the changed check's data) | `node scripts/guards/guards.test.mjs` | 90/90 |
| Title, scope, harness | `pr-title.mjs --title …`; `plan-scope.mjs --title … --body-file …`; `harness-change.mjs` | ok; "Route: none needed"; lists `docs/process/plan-scope.json` (label `harness` is set) |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | 4 commits, no leaks |
| Private details | grep of each commit's message and added lines, the body, the author's comments and the author's saved log (`qa-logs` `0c6dc19`, `pr/67/5999d75/…`) for addresses, ports, machine paths, `scope=` links | none |
| Comments | added lines with `<!--` | none (the 16 `//` hits are `https://` links) |
| Prettier | CI `lint` log, run 50272702520 | "All matched files use Prettier code style!" |
| Body | line count, headings | 32 lines; `## Why`, `## What changed`, `## Tradeoffs`, `## Blast Radius`, `## Verification` in order (`## Scope` dropped: no product path); its figures (5 files, 36/213, 15/15, 90/90) match |
| CI on `62d38de` | `gh pr checks 67` | all 21 jobs pass: api, audit, build, e2e, lint, migrate-diff, typecheck, unit; docs-links; guards-selftest, harness-change, plan-scope, pr-title, secret-scan; planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest; qa-scripts; defect-register; CodeRabbit. One earlier pr-guards run (50272702555) was cancelled by the next; review-verdict skipped (CodeRabbit's review). |
| Wrangler dates | `gh api repos/cloudflare/workers-sdk/releases/tags/wrangler@4.170.0` (and `@4.176.0`, `@4.177.0`) | 2026-12-01T12:04Z; 2026-12-17T21:14Z; none. 21a's sentence is true. |
| Cloudflare pages | the `/index.md` form of Headers, Single Page Application, Build image, Builds, GitHub integration, Builds API reference, Wrangler commands | saved in the logs; each quotation below is checked against them |

**The scope guard as 14, 15, 18 and 21a will meet it** (`tools/scope-runs.sh`: synthetic commits on the head, `GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs --title "<section title>" --body-file … --base 62d38de --head <commit>`):

| Run | Changed (besides the section's own files) | `## Scope` names | Exit, output |
| --- | --- | --- | --- |
| 14 | `shared/ui/classes.ts`, `classes.test.ts`, `features/orders/OrderPage.tsx`, `OrdersPage.tsx` | the two pages, full paths | 0, "2 outside the section", both "explained" |
| 14, **`main`'s `plan-scope.json`** | same | same | **1**: `NOT EXPLAINED: apps/web/src/shared/ui/classes.test.ts`, `… classes.ts` |
| 14 | same | `features/orders/OrdersPage.tsx`, `features/orders/OrderPage.tsx` (the plan's words) | 1, both NOT EXPLAINED |
| 15 | `features/menu/MenuPage.tsx`, `MenuPage.test.tsx` | `MenuPage.tsx`, full path | 0, both explained (the test beside it counts) |
| 15 | same | `MenuPage.tsx`, `MenuPage.test.tsx` (the plan's words) | 1, "named as `MenuPage.tsx`; write the full path" |
| 18 | `OrderPage.tsx`, `OrderPlacedPage.tsx` and their tests | the two pages, full paths | 0, four explained |
| 18 | same | `features/orders/…` (the plan's words) | 1, four NOT EXPLAINED |
| 21a | `apps/web/public/_headers` | it, full path | 0; unnamed: 1 |

So the one scope-data line is what lets 14 touch `classes.ts` (the break above is the failing-first run for it), and every file a section names outside its globs passes once its body names it in full: no builder needs another documents pull request (N5 on the partial paths).

No mutation run: the PR changes no code. The only check its data feeds is `plan-scope`, broken above by removing the line.

## The nine, one by one

| # | Cited review says it? | True on `main` today? | Section | Followable and checkable? |
| --- | --- | --- | --- | --- |
| 1 Hero | Yes: [#61 N2](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285) offers "accept it in PR 15's section, or give the hero an alt that describes the photo" | Yes: `HERO_BOWL` `MenuPage.tsx:31-36`, alt from `photo.bowl` (`en.json:27`, `vi.json:27`) via `ProductPhoto.tsx:80-84`; `MenuPage.test.tsx:162` pins "Classic Salmon poke bowl, from above" | 15 (`v2-plan.md:531`, `:535`) | Yes. "Salmon poke bowl, from above" and "Bát Cá hồi, nhìn từ trên xuống" are what the templates give (N7 on the Vietnamese capital). No "Must not change" of 13c or 13d binds 15; 13c's list protects the locale strings, which stay. |
| 2 Photo hosts | Partly: [#61 N4](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285) gives the facts and the 21a headers, but assumed "PR 15 gives real admins the form"; the "no field" is the author's (N1) | Yes: seeded `imageUrl`s, `catalog.ts:24` any `http(s)` host, `/build` and `/cart` placements; `theme.css` `url(` forms are `/fonts/` and `data:image/svg+xml` only; nothing in `apps/web/src` loads a picture from another host (no favicon link, QR, blob or external URL) | 15 (`:532`, `:535`), 21a (`:656`, `:660`), design §7.4.7 (`:537`) | Yes; N1 on the question left to Kane. The 21a part: see below and S1. |
| 3 Badge wrap | Yes: [#66 N2](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512) | Yes: `OrdersPage.tsx:89`, `OrderPage.tsx:128`; `PILL` `classes.ts:25`; no other important modifier; no test pins the wrap classes | 14 (`:511`, `:514`, `:517`), `plan-scope.json:274` | Yes (guard runs above). |
| 4 Live region | Yes: [#66 N1](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6402587512) "worth a later PR", [re-review N5](https://github.com/KaneNguyen03/poke-life/pull/66#pullrequestreview-6408030507) | Yes: no `aria-live` in `features/orders/` or `StatusTimeline` | 18 (`:591`, `:597`) | Yes; placement is N2. |
| 5 h1s | Yes: #66 N6, re-review N3 | Yes: `OrderPending` `OrderPlacedPage.tsx:43-53` (used at `OrderPage.tsx:224-229` and `OrderPlacedPage.tsx:156`), session check `OrderPage.tsx:296-301` | 18 (`:592`, `:597`) | Yes, with N6's traps. |
| 6 DemoEntry | Yes: #66 N3 | Yes: `SignInFirst.tsx:10-16`, `MenuPage.tsx:159-164` | debt row `architecture.md:308` | Yes; a debt row is what the brief allowed. |
| 7 Migration | Yes: [#62 N11](https://github.com/KaneNguyen03/poke-life/pull/62#pullrequestreview-6385853248), with its `/* Warnings */` gap | Yes: init `migration.sql:250` is the one hand-written line; `.coderabbit.yaml:52` | 17 (`:569`) | Yes. |
| 8 #58 | Yes: first review N3–N5 (dry run, 4.170.0 cost and date, Node 26), re-review N1–N4. The first review's N1–N7 are recorded closed in the re-review's table, so leaving them out is right | Yes: `.nvmrc` 26, `packageManager` npm@11.20.0; no revert route in `plan-scope.mjs`; `pr-title.mjs:24-26` passes `Revert "…"` | 21a (`:654`, `:655`), design §11.3 (`:724`, `:726`, `:734`), `agent-pipeline.md:217` | Mostly; S1, N3, N4, N8, N9, N10. |
| 9 Allure `e2e/` | The upload of 17 December | **No** (S2) | debt row `architecture.md:333` | — |

None is missing, and none is written twice in ways that disagree: item 2 appears in 15, 21a and §7.4.7, and the three agree (a host Kane names is added to 21a's `img-src`).

**21a's headers, read against Cloudflare.** "Workers applies [`_headers`] to static asset responses" is the Headers page ("its rules will be applied to static asset responses"; not to responses from Worker code, and §11.3 has no `main`). Neither the Headers page nor the Single Page Application page says whether a rule reaches the `/index.html` served for an unmatched path, so the author is right to leave it untested and to check `/orders` under `wrangler dev` (but see S1) and on Kane's first deploy. A policy of `img-src` alone restricts images only (`img`, CSS images such as the `data:` masks, favicons); scripts, fonts and the socket are untouched, which is what the page claims. `Referrer-Policy: no-referrer` breaks nothing the plan has: the API's checks read `Origin` (`auth.controller.ts:97-106`, `realtime.gateway.ts:141`), which a cross-origin CORS fetch and a WebSocket always send whatever the referrer policy; there is no payment provider or return URL.

**Design §11.3 as rewritten.** `decisions.md` is untouched and nothing Kane decided in 18 to 21 changes: the added text is the coordinator's rollback exit, one more setting kept in Cloudflare (the watch paths, already on `main` at `:720`), and a step for Kane after a disconnect. Quotations: "only projects that trigger a build will generate a check run" is on the GitHub integration page (L56); "All versions are available for override" and the two preinstalled versions are on the Build image page (L24, L39; line numbers of the saved copies in the logs). "Connecting again starts no build by itself: a build needs a push" follows the Builds page's step 5, but the Builds API reference says a production build can start without a push (N3), and the 20-commit bypass contradicts the new parenthetical at `:734` (N4).

**The author's choices, and whose they are.**
- Live region and h1s in 18: how the work is cut, the coordinator's. I would pick 14 (N2).
- 15 with no photo field, 21a's `img-src 'self' data:` and `no-referrer`: the coordinator's (the cut, and hardening #61 N4 asked for). Which hosts may serve photos is Kane's, and the plan rightly leaves it to him, but records it nowhere he will see it (N1).
- The hero's alt: an accessibility wording #61 N2 offered, the coordinator's. Right in English; one capital to fix in Vietnamese (N7). Only `MenuPage.test.tsx:162` pins the old text, and 15 names that file.
- #58's re-review N1–N3 in §11.3, its first review's N1–N7 left out: right.
- Outside files named in the sections' text rather than in `plan-scope.json`: works with the guard (runs above), once the paths are written in full (N5).
- The guard line in `agent-pipeline.md`: needed, but it leaves out 21a's other `wrangler` step (S1, N9).
- No plan text for item 9: right, no section touches `packages/config/allure`; the row itself is S2.
- Left open: the Node version and the two untested claims (N10).

## Blockers

None.

## Should fix

**S1. 21a's new `wrangler dev` check cannot run under the guard this PR specifies.** `docs/v2-plan.md:660` adds "With `npx --no-install wrangler dev` (local, no Cloudflare credentials), `curl -sI` of `/` and of `/orders` shows both headers". The guard's item that this PR rewrites, `docs/process/agent-pipeline.md:217`, and 21a's own guard sentence on `:660` name one exception, `npx --no-install wrangler deploy --dry-run`. The guard (#16, head `2780b64`) refuses every `wrangler` command, plain or through `npx` (`.claude/hooks/guard.mjs:265-274` `DEPLOY_TOOLS`, `:569`, `:570-578`). A guard updated to the item keeps refusing `wrangler dev`, so 21a's builder and its QA meet a refusal on a step their Verification requires. 21a may not touch `.claude/**`, and an agent may not switch the guard off.
- Fix: in `agent-pipeline.md:217` and 21a's guard sentence, let `npx --no-install wrangler dev` through as well, run locally (no `--remote`) with no Cloudflare credentials.
- An independent check of this finding agreed (Should-fix): the gap comes from this PR, which adds the step and the guard item together and leaves the step out of the item.

**S2. The Allure debt row is not true of the code** (item 9). `docs/architecture.md:333` says "an e2e spec gets the fallback `Other`, which `allure-run.sh` refuses as a recording's `--feature` … Every upload with a Playwright recording names a feature by hand".
- `featureFor` (`packages/config/allure/index.js:45`) is called only from the Vitest reporter (`:81`, `:109-116`), and `allure-run.sh` runs only the Vitest suites; `docs/quality/README.md` ("What is uploaded") says the same. Playwright reports through `allure-playwright` (`playwright.config.ts:21`), and every spec labels its own feature with a value the map holds: `e2e/ordering.spec.ts:47` 'Checkout and payment', `e2e/tracking.spec.ts:43` and `e2e/orders.spec.ts:22` 'Orders', `e2e/header.spec.ts:145` 'Web shell and i18n'. No e2e result gets `Other`.
- A recording names its feature by hand because `allure-run.sh` requires `--feature` before every `--video` (`scripts/qa/allure-run.sh:23-27`, `:44`), by design (`docs/quality/README.md`, "Recordings"; the `run-live-scenario` skill says the same). An `e2e/` row would change neither, and a later builder who trusts the row would add one for nothing.
- CodeRabbit's thread on this line says the same and is right. Fix: drop the row and say in the body that item 9 does not hold as stated (the brief's "leave out one that no longer holds, and say so"), or, if the real gap was something else at the 505f810 upload, write that instead.

## Notes

**N1. 15 with no photo field: the coordinator's call, but the question it leaves for Kane is recorded nowhere he will see it.** `docs/v2-plan.md:532`, `:535`. I first ranked this a Should-fix and an independent check talked me out of it:
- No plan text, design text approved by Kane, or decision ever gave the admin screens a photo field. §7.3 says "ingredients and menu items, with a recipe editor"; §7.4.7's "an admin's `https` URL" is the coordinator's text of 9 December (`8736806d`), and #61 N4's "PR 15 gives real admins the form" was that reviewer's reading.
- What a real admin loses is setting, changing or removing a photo address in the browser. The only real admin is Kane's account (the prod seed creates it from `ADMIN_EMAIL`, design §6.5), and the API still takes the field (`catalog.ts:24`, `:133`, `:165`). The only photos that ship are the ten seeded ones, so the only new value a field could hold is an address on another host, which is exactly the question the sentence leaves to Kane ("waits until Kane names that host").
- "Forms match the contracts" does not contradict "no request … holds an `imageUrl` key": both contracts accept a body without it (create fills `null`, edit leaves it). A builder who parses the body with the create schema before sending, as `PayPage.tsx:121` does, would add `imageUrl: null`; the new test catches that.
- "So every photo stays on the web's own origin" holds only for what 15's screens set; an API call can still store any `https` host, which is fetched in development and until 21a's header is live, as the new §7.4.7 sentence says correctly.
- The gap: design §13 "Still open" lists only the AI key and the old frontend. Add "Which hosts may product photos come from?" there, so the deferral reaches Kane instead of becoming permanent by default.

**N2. The live region and the h1s: I would put them in 14, not 18.** The brief's rule for an unplaced finding is the first pull request that touches the code; #66 N1 named none. 14 is that pull request: this PR already sends it into `OrderPage.tsx:128` (the badge beside the status word, where the region would sit) and `OrdersPage.tsx:89`, and its live scenario ("Click Preparing → Out for delivery → Delivered. The customer tab must show each step", `v2-plan.md:521`) is the update the region announces. 18 touches neither page by its globs, and the chat drawer belongs on every page (§7.2 step 7), not in `features/orders`. My ranking: 14, then 18, then a separate `fix(web)` pull request. I do not hold the PR for it: 21a depends on 18 and the site goes live only after 21a, so no visitor meets the gap whichever of 14 or 18 closes it, and how the work is cut is the coordinator's call.

**N3. §11.3's way back after a disconnect** (`docs/v2-design.md:726`): "a build needs a push … or retries its build afterwards". A revert merged while disconnected has no build, so there is nothing to retry; and the Builds API reference says "To start a production build without pushing a commit, create a Deploy Hook for your production branch and send a `POST` request to its URL". Suggest "or starts a production build with a Deploy Hook ([Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#start-a-production-build))". CodeRabbit's thread here is right about the retry; its fix (a push that touches a watch path) works too.

**N4. "A merge that touches none builds nothing and gets no check run"** (`docs/v2-design.md:734`) contradicts `:720`: a push of 20 or more commits, or 3,000 or more changed files, builds anyway. `main` merges with merge commits (#66 brought 9), so a large documents pull request can build. Suggest "a merge that touches none, of fewer than 20 commits, …". CodeRabbit's thread here is right.

**N5. The paths the sections tell a body to name are not the ones the guard accepts.** 14 gives the pages as `features/orders/OrdersPage.tsx:89` (`v2-plan.md:514`), 15 as `MenuPage.tsx` and `MenuPage.test.tsx` (`:531`), 18 as `features/orders/OrderPage.tsx`, … (`:593`). Copied as written, each fails `plan-scope` (runs above); the guard's message says to write the full path, so a builder recovers in one edit. Writing `apps/web/src/features/…` would save the red run. CodeRabbit's review body says the same for 15 and 18.

**N6. 18's h1 sentence reaches further than its Scope line.** `OrderPending` also renders `/pay`'s loading and error states (`PayPage.tsx:146`), so an h1 put inside it changes `/pay` too, a file 18 does not name; its text has to suit that page. `OrderPending`'s error branch shows any error, not only "not found" (`OrderPlacedPage.tsx:44-48`), and the unit line (`:597`) does not name it. The one test that renders `OrderPage` with a session mock is `SignInFirst.test.tsx:34-43`, which sits beside no file 18 names, so a session-check test added there comes out NOT EXPLAINED unless the body names it.

**N7. The hero's Vietnamese alt.** "Bát Cá hồi, nhìn từ trên xuống" is what the template gives, but "Cá hồi" is no longer a product name, and as a common noun Vietnamese writes "Bát cá hồi". With `nameVi: 'cá hồi'` the alt reads naturally; the English "Salmon" leads its sentence and keeps its capital. §7.4.7's alt rule ("from the product's name", `v2-design.md:549`) could say the hero is the one photo whose alt names the dish.

**N8. 21a's Wrangler sentence claims a quotation that is not there.** `docs/v2-plan.md:654`: "Design §11.3 and this section quote its source: the DNS record replacement in `publish-routes.ts`, the activation order in `deploy.ts`, and a dry run that skips authentication." §11.3 quotes the first two (`v2-design.md:715`, `:733`); the third is quoted only in [#58 N3](https://github.com/KaneNguyen03/poke-life/pull/58#pullrequestreview-6296700209) (`merge-config-args.ts` L71-72, `deploy.ts` L888), which 21a links to Cloudflare's page instead. And `renovate.json:10-13` puts a Wrangler bump into the weekly "minor and patch updates" group, so nothing makes that update's review re-read those lines. Suggest naming the two dry-run lines, and a Renovate rule that keeps `wrangler` in its own pull request.

**N9. Hardening the guard item:** Wrangler's commands page documents `wrangler deploy --temporary` (4.102.0 and later, so in 4.170.0), which deploys "with a temporary preview account when no Cloudflare credentials are available … intended for AI agents". The item already says the guard "still refuses a real deploy", and the safety of 21a's check rests on `--dry-run`, not on the missing credentials; naming `--temporary` among the refusals would make that explicit.

**N10. Where the Node 26 question meets Kane.** 21a (`v2-plan.md:655`) has its body tell Kane what his first build's log must show; a log with another version "goes to the coordinator before the next merge". The builder meets this. Kane follows design §11.3 (`:719` says "Kane's first build shows all three") and 21b's runbook, whose "first install" item (`v2-plan.md:678`) does not name the check. The remedy is Kane's either way: a `NODE_VERSION` build variable is a Workers Builds setting kept in Cloudflare, which no agent can change. Suggest that 21b's runbook names the check, and that 21a says who decides (the coordinator proposes, Kane sets the variable). The two untested claims cannot be settled from Cloudflare's pages: neither the Headers nor the Single Page Application page says whether a rule reaches the fallback; Wrangler's page says `wrangler dev` runs locally by default and `--local` disables remote bindings, which suggests no login but does not say so. 21a's check (once S1 is fixed) and Kane's live `curl -sI` settle both; neither says what happens if `/orders` shows no headers live.

**N11. The author's account.** The findings comment's "the only live region is the header's cart link" is not true of the app (`BowlBuilderPage.tsx:176` and `CartPage.tsx:194` are `aria-live` too); the plan's own sentence, about `/orders/:id`, is true. The verification comment says CodeRabbit's "Technical Debt Is Declared" check passes; on this head it now warns, but about a 47-file diff that is not this PR's (`git diff --numstat origin/main...HEAD` is 5 files), and its two items came with #65 (`c7f5e69`, `9cf61d0`, `653b3c3`). That warning is wrong.

## Read as each builder

What each section still leaves its builder to ask or guess (five independent read-only reads, one per section, checked against the code; my own reads agree).

- **14**: the wrap option's name and shape, and where the board shows badges: rightly left to the brief. How to name the two pages under Scope: N5. Gap: no test shows the two pages use the option and lost the `!` (`OrderPage.test.tsx:325-343` checks the word and icon only), and 14's live part captures nothing at 390 px or in Vietnamese, where the long status words are.
- **15**: "may I add a photo field?" is answered (no), with the host question left to Kane (N1). Gap, older than this PR: which product actions 15 builds. `:530` gives create, edit, availability and archive to ingredients only, while the new text speaks of an admin who renames or archives a product. How to test the Vietnamese alt, given `renderMenu` renders English only (`MenuPage.test.tsx:80`): left to the brief. Scope paths: N5.
- **17**: answered: the migration's comment lines. Gap, older than this PR and next to item 7: design §5.2 says to copy the models from `docs/v2-schema.prisma`, whose `ChatThread` and `ChatMessage` carry `//` comments (`:286`, `:305`, `:314`); copied literally they are new comments in `schema.prisma`. The plan's `/* Warnings */` rule and the build skill's "delete every comment" disagree, but not for 17, whose migration only creates tables. Which files outside the globs 17 needs (`app.module.ts`, `packages/contracts/src/index.ts`, `socket.ts`): rightly left to the brief.
- **18**: the h1 strings: left to the brief, with N6's traps. How a unit test sees the region change in this server-rendered test setup: left to the brief; `useArrivedEvent` (`StatusTimeline.tsx:34-39`) and its test show the pattern. Gap, older than this PR: where the drawer mounts and where the inbox route goes. §7.2 puts the drawer on every page (`app/Shell.tsx`), and the inbox needs `app/routes.tsx`, neither in 18's paths. The new "The drawer joins the customer's order screens" can be read as mounting it in `OrderPage`.
- **21a**: S1 (cannot run `wrangler dev`). N8 (which source lines to re-read). N10 (Node; what if `/orders` lacks the headers live). Left to the brief: the port for `wrangler dev` on a shared host, how to capture the console, and a `.gitignore` entry for `.wrangler/`.

## CodeRabbit on this head

Review 6408707171 (10:22 UTC on `62d38de`): three threads and one finding in the review body.
- `architecture.md:333`, "Correct the Allure debt entry": right (S2).
- `v2-design.md:726`, no build to retry after a disconnect: right (N3).
- `v2-design.md:734`, builds that bypass the watch paths: right (N4).
- Review body, "Write the Scope paths for PR 15 and PR 18 in full" (`v2-plan.md:531`, `:593`): right (N5). Its "Line 514 names no Scope path and needs no change" is half right: `:514` gives the pages as `features/orders/…`, which a builder may copy just as well.
- The pre-merge "Technical Debt Is Declared" warning: wrong (N11).

## Not verified

- Whether a `_headers` rule reaches the single-page fallback, and whether `wrangler dev` runs without a login: Wrangler is not installed in this repository yet (21a adds it), and the brief allows no other install. Neither Cloudflare page settles the first (N10).
- Whether Workers Builds can install Node 26: only Kane's first build shows it.
- The full lint, typecheck, test and build: the PR changes no code; CI ran all of them green on this head, and the root `prettier --check .` passed in the `lint` log.
- Statements in §11.3 that this PR did not touch.

## Checklist

- `scope`: pass. Five files, all documents but `docs/process/plan-scope.json:274`, the one line the brief allows; `plan-scope` says "Route: none needed".
- `tests_added`: n/a. No code changed. The scope line's check is `plan-scope` itself, exercised by the runs above.
- `failing_first`: pass. With `main`'s `plan-scope.json`, 14's run exits 1 (`classes.ts` and `classes.test.ts` NOT EXPLAINED); with the head's, it exits 0.
- `no_comments`: pass. No HTML comment added in the Markdown, none possible in the JSON line. The brief allows `n/a` here, but `review-verdict.mjs` requires this item to be run, so it is recorded as pass.
- `no_secrets`: pass. gitleaks found nothing in the 4 commits; no address, port, machine path or private link in any commit, the body, the author's comments, the author's saved log or my logs.
- `live_scenario`: n/a. A documents change; the guard runs above stand in for it.

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "62d38dea5ecf7f33b6eefebe0ac57d3c216a8d14",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "21a's new wrangler dev check cannot run under the guard this PR specifies: the item lets only the dry run through and #16 refuses every wrangler command",
      "evidence": [
        {
          "file": "docs/process/agent-pipeline.md",
          "line": 217
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The Allure debt row (item 9) is not true of the code: no e2e result gets Other, and recordings need --feature by design",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 333
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "15's no-photo-field choice is the coordinator's, but the host question it leaves to Kane is not in design 13 Still open",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 532
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Live region and h1s: 14 is the first PR that touches OrderPage.tsx; I would choose 14, then 18",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 591
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Design 11.3: nothing to retry after a disconnect, and a Deploy Hook starts a build without a push",
      "evidence": [
        {
          "file": "docs/v2-design.md",
          "line": 726
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Design 11.3: 'a merge that touches none builds nothing' contradicts the 20-commit bypass at :720",
      "evidence": [
        {
          "file": "docs/v2-design.md",
          "line": 734
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The partial paths the sections tell a body to name fail plan-scope if copied",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 593
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "18's h1 in OrderPending also reaches /pay, the generic error state is untested, and the session test sits in SignInFirst.test.tsx",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 592
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "Hero's Vietnamese alt capitalises 'Cá hồi'; 7.4.7's alt rule could name the hero's exception",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 531
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "21a says 11.3 and 21a quote the dry-run source; neither does, and Renovate groups a Wrangler bump",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 654
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "Guard item could name wrangler deploy --temporary among the refusals",
      "evidence": [
        {
          "file": "docs/process/agent-pipeline.md",
          "line": 217
        }
      ]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "Node 26: Kane meets it only through 21a's body; the remedy is a Cloudflare setting only Kane can change",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 655
        }
      ]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "Author's account: 'only live region is the cart link' untrue; CodeRabbit's debt warning is about another diff",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 308
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "five documents files and docs/process/plan-scope.json:274, the one allowed line; plan-scope: Route none needed"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed; the scope line's check is plan-scope itself, exercised by the guard runs"
    },
    "failing_first": {
      "result": "pass",
      "reason": "with main's plan-scope.json 14's run exits 1 (classes.ts, classes.test.ts NOT EXPLAINED); with the head's it exits 0"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no HTML comment added in the Markdown, none in the JSON line"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks: 4 commits, no leaks; no address, port, machine path or private link in the commits, body, comments or saved logs"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "documents change; the plan-scope runs for 14, 15, 18 and 21a stand in"
    }
  }
}
```

Verdict: pass with conditions

