# Independent read-only checks run for this review

Five builder reads (one per plan section) and three attempts to refute the draft Should-fix findings. In the refutations, S1 is the draft photo-field finding (now N1), S2 the guard finding (now S1), S3 the Allure finding (now S2). Paths are relative to the repository or the review folder.

## PR 14 — feat(admin): orders board (docs/v2-plan.md:507-523)
1. [gap; following it literally leads to a red run or a defect; text added by #67] How do I name the two order pages under ## Scope? The section shows them only as `features/orders/OrdersPage.tsx:89` and `features/orders/OrderPage.tsx:128`. If I copy those forms, is plan-scope green?
   where: docs/v2-plan.md:514 (rule at docs/v2-plan.md:12)
   evidence: plan-scope.mjs:64-70 explainedByPlan accepts a name only if it equals the path (n === path), names the file the path is the test of, or names a directory of 2+ segments that is a prefix of the path. `features/orders/OrdersPage.tsx` is not equal to, and not a prefix of, `apps/web/src/features/orders/OrdersPage.tsx`, so the guard prints NOT EXPLAINED. basenameHint (:73-76) only helps when a bare basename is named. Rule line 12 says only 'named in backticks', not 'in full'. CodeRabbit on #67 (cr-67-review.md:34) fixed :531 and :593 but said ':514 names no Scope path and needs no change'. The text should give `apps/web/src/features/orders/OrdersPage.tsx` and `apps/web/src/features/orders/OrderPage.tsx`. Naming those also covers their tests.

2. [answered in the plan; text added by #67] Are the facts PR 67 added true? Checked: statusBadgeClass keeps whitespace-nowrap; 13d made two badges wrap with whitespace-normal!; these are the repository's only important modifiers; the cited lines are right.
   where: docs/v2-plan.md:514
   evidence: classes.ts:25 has `const PILL = 'inline-flex items-center rounded-full whitespace-nowrap'`, and statusBadgeClass at classes.ts:53-55 builds on PILL. OrdersPage.tsx:89 ends with `mt-2 whitespace-normal!`. OrderPage.tsx:128 ends with `min-h-8.5 whitespace-normal! before:size-4`. git grep across the repo for trailing-! classes, leading-! classes and !important finds only these two lines. git blame of both lines gives 091a246b 'feat(web): restyle checkout, payment, orders, tracking and sign-in', which is 13d, merged as b6d85414 (#66). The review it links (review-66-6402587512.md:134, N2) says the same. No false sentence found.

3. [answered in the plan; text added by #67] Is classes.test.ts inside my paths, and will Vitest run it?
   where: docs/process/plan-scope.json:274; docs/v2-plan.md:517
   evidence: plan-scope.json section 14 lists `apps/web/src/shared/ui/classes.ts`. inSection (plan-scope.mjs:100-104) also accepts the test beside a listed file (TEST regex at :35). No classes.test.ts exists yet, so 'a new' is right. The `test` block in apps/web/vite.config.ts:35 does not override `include`, and app/theme.test.ts already runs as a .ts test.

4. [rightly left to the brief; text added by #67] What shape does the wrap option take: a second boolean, an options object, or a separate export? What is it called?
   where: docs/v2-plan.md:514, :517
   evidence: The plan fixes only the behaviour: with the option the class has whitespace-normal and no whitespace-nowrap, and without it whitespace-nowrap stays. The signature is a local API choice.

5. [answered in the plan; text added by #67] Once 14 lands, every caller passes the wrap option: the board, OrdersPage:89 and OrderPage:128. Why keep a nowrap default that nothing calls, instead of removing whitespace-nowrap from the status badge?
   where: docs/v2-plan.md:514, :517
   evidence: git grep statusBadgeClass finds only classes.ts:53, OrdersPage.tsx:89 and OrderPage.tsx:128. The plan asks for an option and a test of both branches, so I build that. The default branch then has a test but no production caller. That is not a defect.

6. [gap; text added by #67] Does any check prove that the two order pages now use the option and have lost the `!`?
   where: docs/v2-plan.md:517
   evidence: The new unit test covers only statusBadgeClass. OrderPage.test.tsx:325-343 checks only the badge's word and icon, OrdersPage.test.tsx has no whitespace assertion, and the e2e/ suite has none either. CI stays green if `whitespace-normal!` is left in place. It also stays green if only the `!` is dropped while the nowrap default stays, which leaves both whitespace-nowrap and whitespace-normal on the element and lets Tailwind's sort order pick one. Following the text as written gives correct code; the gap is that nothing checks it.

7. [rightly left to the brief; text added by #67] Where do the board's status badges go: on each card, or on the column headings? §7.3 asks only for 'columns by status'.
   where: docs/v2-plan.md:513-514; docs/v2-design.md:309, :492
   evidence: design §7.3:309 says columns by status, live arrivals and legal next statuses only. The §7.4.6 'Badge: order status' row (design:492) gives the pill's looks and says nothing about where it goes or whether it wraps. The plan assumes the board has badges and leaves placement open.

8. [gap; text added by #67] Does any check show the board's badges and the two pages' badges wrapping at long words, at 390 px and with 200% text, and the board matching §7.4.6?
   where: docs/v2-plan.md:518-522 (compare 13d at :500-503)
   evidence: 14's live part only checks the arrival, the three transitions and a final card with no buttons. It has no capture at either width, scheme or language and no 44x44 or focus-ring step, which 13d's live part has (:500-503). Nothing renders long status words on the board or the two pages, for example vi 'Chờ thanh toán' (vi.json:153) or en 'Out for delivery' (en.json:156).

9. [rightly left to the brief] What do the other transition buttons and the reason dialog say? The unit check says 'Start preparing' but the live step says 'Click Preparing'.
   where: docs/v2-plan.md:517, :521
   evidence: Locale files are in May touch (:511). The unit check pins only the PLACED card ('Start preparing', 'Cancel'). The other labels are strings the builder picks. The live step's 'Preparing' loosely names that same button.

10. [answered in the plan] Does the API already push new orders and status changes to the admin, so that live arrivals need no API path (14 may touch none)?
   where: docs/v2-plan.md:513
   evidence: Placing an order publishes an event (order-placement.ts:73, `from: null`). roomsOf (realtime.gateway.ts:150-152) sends it to adminRoom(REAL_SCOPE) and to the sandbox's admin room. Admin sockets join those rooms (realtime.gateway.ts:102-103). `POST /admin/orders/:id/transition` exists (admin-orders.controller.ts:19), and its contract takes the OUT_FOR_DELIVERY `reason` (packages/contracts/src/orders.ts:85-88).

## PR 15 - feat(admin): catalog management (docs/v2-plan.md:524-540)
1. [gap; following it literally leads to a red run or a defect; text added by #67] What exactly goes under ## Scope for the hero change? The section says the body names `MenuPage.tsx` and `MenuPage.test.tsx`. Is a bare basename enough?
   where: docs/v2-plan.md:531
   evidence: plan:531: "Its body names `MenuPage.tsx` and `MenuPage.test.tsx` (`heroAlt`, `:162`) under `## Scope`". The section's paths in plan-scope.json are only apps/web/src/features/admin/catalog/**, @routes (apps/web/src/app/**) and @locales. scripts/guards/plan-scope.mjs:64-70 (explainedByPlan) accepts only an exact path, the tested file's path, or a directory of 2+ levels that the path starts with. So `MenuPage.tsx` gives `NOT EXPLAINED: apps/web/src/features/menu/MenuPage.tsx (named as `MenuPage.tsx`; write the full path)` (lines 73-76, 267) and ok:false (lines 271-275). The other form in the same bullet, `features/menu/MenuPage.tsx:31`, fails too. CodeRabbit on #67 (cr-67-review.md:32-34) flagged this, and the head still has it. The fix is to write `apps/web/src/features/menu/MenuPage.tsx`; the test beside it then counts on its own.

2. [answered in the plan; text added by #67] Does the new HERO_BOWL text give the exact alt strings, and does changing the two names break anything else?
   where: apps/web/src/features/menu/MenuPage.tsx:31-36
   evidence: MenuPage.tsx:31-36 holds HERO_BOWL {kind 'SIGNATURE_BOWL', nameEn 'Classic Salmon', nameVi 'Cá hồi truyền thống', imageUrl '/images/products/classic-salmon-1024.webp'}. It is used only at :88 (HeroPhoto), which takes no catalog data, so the hero renders before the menu loads (the test at MenuPage.test.tsx:153 renders it with no menu). ProductPhoto.tsx:80-84 builds the alt with photo.bowl. en.json:27 has "{name} poke bowl, from above" and vi.json:27 has "Bát {name}, nhìn từ trên xuống". With the new names that gives exactly "Salmon poke bowl, from above" and "Bát Cá hồi, nhìn từ trên xuống", so no locale edit is needed. MenuPage.test.tsx:162 is the heroAlt line, as cited. Grep finds no e2e or other test that reads the hero: ProductCard.test.tsx and ProductPhoto.test.tsx use their own fixtures.

3. [rightly left to the brief; text added by #67] How do I test the Vietnamese hero alt, when the menu test only renders in English? Should I rename the test title 'leads with the Classic Salmon hero'?
   where: apps/web/src/features/menu/MenuPage.test.tsx:78-80,152
   evidence: renderMenu always uses <I18nProvider initialLocale="en"> (:80), so the vi case needs a locale parameter or a second render. The plan says what to assert (plan:535), not how. The title at :152 still says 'Classic Salmon'; changing it is cosmetic.

4. [answered in the plan; text added by #67] Are the factual sentences in 'Photo addresses' true: seeded URLs, which pages request photos, and who can set an outside URL?
   where: docs/v2-plan.md:532
   evidence: All true. seed.ts:36-38 sets photoUrl = `/images/products/${slug}-1024.webp`. catalog.ts:24 is `z.url({ protocol: /^https?$/ }).max(2048)`, with no host limit. The menu requests photos through ProductCard.tsx:47 and the hero. /build: BowlBuilderPage.tsx:322-335 renders one ProductPhoto for every SIGNATURE_BOWL, and 'start-from' is eager (ProductPhoto.tsx:26). /cart: CartPage.tsx:98-99 renders one only for product lines. Writes need a real admin: admin-products.controller.ts:25,32,50 use Policy.admin({ real: true }). Design §7.4.7 starts at v2-design.md:515, and :537 says an edit keeps imageUrl by not sending it. 21a's header is `img-src 'self' data:` (plan:656).

5. [gap; text added by #67] Is 'so every photo stays on the web's own origin' true once 15 merges?
   where: docs/v2-plan.md:532
   evidence: Overstated. 15 adds no imageUrl field, but the API still takes one. A real admin's PATCH /admin/products/:id (admin-products.controller.ts:31-35) with patchProductBodySchema imageUrl (catalog.ts:165), or a POST create (catalog.ts:133), still stores `https://any-host/...`. ProductPhoto.tsx:57,72 then uses it as the img src on the menu, /build and /cart. That holds until 21a's _headers deploys, and it always holds in dev, where Vite does not apply _headers. The same paragraph says the contract accepts such a URL, and the new design sentence (v2-design.md:537) puts it correctly: the URL is not fetched because of 21a's img-src. The sentence is true only for photos set through 15's screens. No builder action follows from it.

6. [answered in the plan; text added by #67] With 'no request holds an imageUrl key', what does a product created by 15 show, and can the edit form send the loaded view back as the PATCH body?
   where: packages/contracts/src/catalog.ts:133,165
   evidence: createProductBodySchema defaults imageUrl to null (catalog.ts:133). A new product therefore shows the empty circle with the bowl mark (ProductPhoto.tsx:68-69; design §7.4.7 at v2-design.md:537). PATCH imageUrl is optional (catalog.ts:165). Sending the loaded AdminProductView back would send the relative seeded path, which z.url rejects with a 400. The plan's rule (plan:532, 535) prevents that.

7. [gap] Which product actions does 15 build: create, rename, edit price and description, availability, archive, or only the recipe editor?
   where: docs/v2-plan.md:530-531
   evidence: plan:530 lists create, edit, availability and archive only for ingredients. For products it says 'the product list with a recipe editor'. The new text at :531-532 assumes an admin who 'renames that product, ... makes it unavailable or archives it' and 'an edit'. Design §7.3 (v2-design.md:310) says 'ingredients and menu items'. The API has POST /admin/products, PATCH :id, PATCH :id/recipe and POST :id/archive (admin-products.controller.ts:24-52). A side's kcal (catalog.ts:149-153) has a field only if create or edit forms exist. The builder has to guess.

8. [answered in the plan] Design §7.1 says forms use react-hook-form with resolvers from the contracts. Do I add it?
   where: docs/v2-design.md:295
   evidence: apps/web/package.json has no react-hook-form or @hookform/resolvers (only @tanstack/react-query and zustand), and no file in apps/web/src imports it. plan:527 says 'It adds no package', and AGENTS/CLAUDE.md require asking before an install. So the forms validate with the contract schemas the way the existing forms do. Design §7.1 is stale on this point, but the plan wins.

9. [answered in the plan] Where do the admin routes and the banner or label strings go?
   where: docs/v2-plan.md:528
   evidence: plan-scope.json aliases: @routes = apps/web/src/app/**, @locales = apps/web/src/**/locales/** and apps/web/src/shared/i18n/**. routes.tsx:18,41-48 already lazy-loads features/admin/layout/AdminLayout under /admin with adminGuard. The banner wording is left to the builder.

10. [answered in the plan] Can the live scenario's names and codes be met as written?
   where: docs/v2-plan.md:537-539
   evidence: admin@dev.poke is seeded (apps/api/prisma/seed/catalog.ts:236). INGREDIENT_UNAVAILABLE is a 409 (packages/contracts/src/errors.ts:26,58) raised by apps/api/src/modules/orders/order-pricing.ts:45. The /admin/login route exists (routes.tsx:39).

## PR 17: feat(chat): chat API and socket events (docs/v2-plan.md:562-583)
1. [answered in the plan; text added by #67] Is the init migration's `-- Row rules Prisma cannot express …` line a hand-written comment that I must not copy as a header for my CHECK block?
   where: docs/v2-plan.md:569
   evidence: All three factual claims check out. (1) The line exists: apps/api/prisma/migrations/20261129114534_init/migration.sql:250 = `-- Row rules Prisma cannot express (design §5.3). Hand-written; ...`. (2) AGENTS.md:89-92 (## Rules at :78) says a comment you add to a migration counts as yours. .coderabbit.yaml:52 says `a hand-written comment in the same file is still flagged`. Both describe the config. I did not check whether CodeRabbit actually runs on PR 17. (3) The link id matches src/review-62-6385853248.md:319 (N11: 'The builder of PR 17 should not copy it as a header').

2. [answered in the plan; text added by #67] Which comment lines may my migration hold, and who checks them?
   where: docs/v2-plan.md:569
   evidence: The plan is clear: keep Prisma's headers unedited, and put no comment line in the hand-written CHECK block. The precedent matches: 20261129194343_sandboxes/migration.sql holds only `-- AlterTable/CreateTable/CreateIndex/AddForeignKey`, and init lines 1-247 hold only Prisma headers. Nothing automated checks a hand-written `--` line, though. build-plan-pr SKILL.md:84 and review-pr SKILL.md:87 grep for `(//|/\*|#)`, which misses `--`, and CI's migrate-diff (ci.yml:183) ignores comments. So the builder has to check the `--` lines in the diff by eye.

3. [answered in the plan; text added by #67] If Prisma writes a `/* Warnings: … */` block, which wins: the plan's 'keep it unedited' or the build skill's 'delete every comment not on the exception list'?
   where: docs/v2-plan.md:569
   evidence: This does not arise in PR 17. It creates chat_threads and chat_messages and adds no column to an existing table (the User/Sandbox back-relations are virtual, v2-schema.prisma:81-82,118), so Prisma writes no Warnings block. The conflict is still there for later PRs. build-plan-pr SKILL.md:83-84 matches `/\*` and says to delete it. .coderabbit.yaml:52 exempts only `--` forms ('and the like'). PR 67 touches neither file, so the second gap in N11 (review-62:320) stays open.

4. [gap; following it literally leads to a red run or a defect] Do I copy the `//` comments on ChatThread and ChatMessage from docs/v2-schema.prisma into apps/api/prisma/schema.prisma?
   where: docs/v2-plan.md:566 (design: docs/v2-design.md:114)
   evidence: Design §5.2 (v2-design.md:114) says to copy the models from docs/v2-schema.prisma. Those models carry comments: `// [PR 17] One support thread per customer.` (:285), `// [PR 17] CHECK (char_length(body) BETWEEN 1 AND 2000).` (:304), and a trailing `// NoAction failed sandbox cleanup (see design §5.2)` (:314). The precedent points both ways. PR 5 dropped its `// [PR 5]` comment (schema.prisma:102-113 has none), but the `// [PR 3]` comments stay (:60-61, :83, :116). build-plan-pr SKILL.md:84 says to delete them, and .coderabbit.yaml:52 covers *.prisma. PR 67's new item covers only the migration. Copying the models literally adds new comments, which review-pr scores as a Should fix (no_comments).

5. [rightly left to the brief] What is the exact CHECK expression and constraint name?
   where: docs/v2-plan.md:566
   evidence: The rule comes from design §5.3 (v2-design.md:125: body length 1-2,000), and the expression from v2-schema.prisma:304: `char_length(body) BETWEEN 1 AND 2000`. The name follows init's `<table>_<column>_<rule>` pattern (migration.sql:251-258). The CodeRabbit migration instruction (.coderabbit.yaml, migrations path) reads 'the hand-written block at the end', so the block needs no marker comment.

6. [answered in the plan] Is the sender FK Cascade, as the section says?
   where: docs/v2-plan.md:566
   evidence: Yes. v2-design.md:111 has ChatMessage → User (sender) Cascade, and v2-schema.prisma:314 has `onDelete: Cascade`. ChatThread → User and ChatThread → Sandbox are Cascade at v2-schema.prisma:296-297. The cleanup regression test at plan line 576 matches this.

7. [rightly left to the brief] Which paths outside the section must PR 17 touch, and how do I name them under ## Scope?
   where: docs/process/plan-scope.json (section 17); docs/v2-plan.md:566
   evidence: Section 17's globs are chat/**, realtime/**, schema.prisma, migrations/**, contracts/src/chat.ts and @api-tests. Four needed paths fall outside them. (1) ChatModule has to be wired in `apps/api/src/app.module.ts` (module-boundaries.js:26-28). (2) The contracts package exports only `.` → src/index.ts (packages/contracts/package.json:7-12), so `packages/contracts/src/index.ts` changes. (3) The typed socket events live in `packages/contracts/src/socket.ts`. (4) The `chat.message_created` bus (v2-design.md:282) lives under `apps/api/src/common/`. explainedByPlan (plan-scope.mjs:64-70) accepts only one of three forms: an exact path, the file a test sits beside, or a directory prefix of at least two segments. A bare `index.ts` or a partial `contracts/src/index.ts` comes out NOT EXPLAINED, and plan-scope goes red.

8. [rightly left to the brief] Where does the `chat.send` handler live, when realtime may not import chat?
   where: docs/v2-plan.md:566,568
   evidence: The section says 'realtime/** (chat events)', and design §8 (v2-design.md:579) puts `chat.send` on `/rt`. The edges forbid realtime calling chat: EDGES `realtime: []` and `chat: ['realtime','demo']` (packages/config/eslint/module-boundaries.js:17-18), and docs/architecture.md:107 says 'realtime imports no product module'. The existing pattern is a port in src/common (ORDER_WATCH_POLICY, realtime.gateway.ts:32). The other option is a chat-owned gateway on `/rt`. If the handler imports ChatService from realtime, lint fails. That is caught, not silent.

9. [rightly left to the brief] How do I 'run cleanup' in the live scenario, and does 'expires_at 20 minutes ago' qualify?
   where: docs/v2-plan.md:581
   evidence: The cleanup command exists: `demo:cleanup` in apps/api/package.json:16 runs src/modules/demo/cleanup.command.ts. SandboxCleanup.run deletes sandboxes with expiresAt < now - SANDBOX_CLEANUP_DELAY_MS, and that delay is 15 min (sandbox.constants.ts). A sandbox that expired 20 minutes ago is therefore deleted, and chat rows go with it by cascade.

## PR 18 — feat(chat): customer drawer and admin inbox (docs/v2-plan.md:584-603, clone at 62d38dea)
1. [gap; following it literally leads to a red run or a defect; text added by #67] How do I name the two order files under ## Scope? The section says to name `features/orders/OrderPage.tsx` and `features/orders/OrderPlacedPage.tsx`, which are partial paths.
   where: docs/v2-plan.md:593
   evidence: plan-scope.mjs:64-70 explainedByPlan accepts only n === path, n === testedFile(path), or a directory that is a prefix of the path. 'features/orders/OrderPage.tsx' does not equal 'apps/web/src/features/orders/OrderPage.tsx' and is not a prefix of it. basenameHint (:73-76) only fires for a bare basename, so the failure comes with no hint. I ran checkScope locally with the title 'feat(chat): customer drawer and admin inbox' and a body that copies line 593 word for word. It returned ok=false with 'NOT EXPLAINED' for OrderPage.tsx, OrderPage.test.tsx, OrderPlacedPage.tsx and OrderPlacedPage.test.tsx. With the full apps/web/src/... path, OrderPage.tsx and its test passed as 'explained in ## Scope'. Line 593 should give the full paths.

2. [gap; text added by #67] Which test file gets the session-check one-h1 test for /orders/:id? The section says 'their tests', but the existing test that renders OrderPage with a mocked session is SignInFirst.test.tsx.
   where: docs/v2-plan.md:593,597
   evidence: SignInFirst.test.tsx:10-20 imports OrderPage and mocks useSession through visitor.session. Its :34-43 holds the current one-h1 test for /orders/:id when signed out. OrderPage.test.tsx:58-79 renders only OrderScreen and has no session mock. In my guard run, SignInFirst.test.tsx came out 'NOT EXPLAINED' because it does not sit beside a named file. Adding a vi.mock to OrderPage.test.tsx works, but the plan does not say to.

3. [gap; following it literally leads to a red run or a defect] Where does the drawer mount, and where does the admin inbox route go? §7.2 step 7 puts the drawer 'on every page for signed-in customers', and the inbox needs an /admin child route. Neither place is in 18's paths.
   where: docs/v2-plan.md:588,590-593
   evidence: May touch (:588) and plan-scope.json:311-317 do not list @routes or apps/web/src/app/**. The drawer on every page needs apps/web/src/app/Shell.tsx. The inbox needs routes.tsx:40-51 (the admin children are only index and '*'), and probably a nav link in features/admin/layout/**. Sections 14 (:511) and 15 (:528) list 'admin routes'; 18 does not. Line 593, added by PR 67, names only the order files as outside paths. Line 591 says 'The drawer joins the customer's order screens', which can be read as mounting it in OrderPage. A builder who stays inside the listed paths either ships the drawer without the every-page placement of §7.2 step 7 or touches app/** without naming it, and plan-scope goes red.

4. [answered in the plan; text added by #67] Is it true that on main no live region on /orders/:id announces a status change, and that the tests query the status role?
   where: docs/v2-plan.md:591
   evidence: True. In apps/web/src, the only aria-live on that route is Header.tsx:98 (the cart count). OrderPage.tsx and StatusTimeline.tsx have none. e2e/orders.spec.ts:136 runs getByRole('main').getByRole('status') against 'Loading your order…', the <p role="status"> at OrderPlacedPage.tsx:50. A second status role in main would break strict mode there. The citations match: review-66-6402587512.md:132 (N1), and re-review review-66-6408030507.md:98 (N5, 'N1 measured again, unchanged').

5. [answered in the plan; text added by #67] Is it true that there is no h1 while loading or not found (OrderPending, OrderPlacedPage.tsx:43) and none during the session check (OrderPage.tsx:296)?
   where: docs/v2-plan.md:592
   evidence: True. OrderPlacedPage.tsx:43-53 renders only a <p role=alert> or a <p role=status>. OrderScreen (OrderPage.tsx:224-229) and OrderPlacedScreen (:156) both render it. OrderPage.tsx:296-301 delegates to SignInFirst.tsx:20, which returns only <p>session.loading</p>. DemoPanel, AuthForm (with besideDemo it renders an h2), Shell and Header add no h1. Routes match routes.tsx:34,36. Citations match review-66-6402587512.md:142 (N6) and review-66-6408030507.md:94 (N3). One detail: OrderPending's error branch also covers every non-404 error (orderErrorKey :37-39), for example a 500, or a 401 on /order-placed when signed out. The unit line at :597 lists only loading, not-found and session-check, but 'every state' at :592 covers these.

6. [rightly left to the brief; text added by #67] How can a unit test 'render again' an order and see the live region change? Web tests are SSR-only, and 18 may add no package.
   where: docs/v2-plan.md:591,597
   evidence: apps/web/package.json has no jsdom, happy-dom or testing-library, and :587 says 'It adds no package'. Tests use renderToStaticMarkup (OrderPage.test.tsx:58-79), so an implementation built on useEffect or useRef never shows the word in a test. A working pattern already exists: render-phase state like useArrivedEvent (StatusTimeline.tsx:34-39), driven by OrderUpdates with a setState during render (StatusTimeline.test.tsx:21-27). The brief should point to it.

7. [answered in the plan; text added by #67] Which text is 'the new status's word', in both locales?
   where: docs/v2-plan.md:591,597
   evidence: The badge already uses t(`order.status.${order.status}`) (OrderPage.tsx:130). All six keys exist in en.json:153-158 and vi.json:153-158. Locale files are inside 18's paths through @locales (plan-scope.json:13-16).

8. [rightly left to the brief; text added by #67] What should the region do when the change comes from the customer, not from the kitchen?
   where: docs/v2-plan.md:591
   evidence: Four cases. (1) A successful own cancel writes CANCELLED with setQueryData (OrderPage.tsx:253), so the region would say 'Cancelled'. (2) A refused cancel shows role=alert (:89) and then refetches (:259-261); if the status moved, the alert and the region both speak. (3) A locale switch re-renders the word, so it is announced again if the region stores the status. (4) Cached data on remount followed by a refetch with a newer status: is that the 'first load'? None of these breaks the stated test, but the brief should settle them.

9. [rightly left to the brief; text added by #67] Which existing string is each new h1, and where does it go? The section says 'from an existing string where one fits'.
   where: docs/v2-plan.md:592
   evidence: Candidates: orders.title 'Your orders' (en.json:131, already the signed-out h1 at OrderPage.tsx:292), order.loading (:129) and order.notFound (:130). Four traps. (1) Turning the status or alert line itself into the h1 breaks e2e/orders.spec.ts:136 (status role text) and :139 / tracking.spec.ts:113 (data-testid order-error), unless 18 updates e2e/**, which it may. (2) Putting the session-check h1 in SignInFirst.tsx:20 instead of OrderPage.tsx:296 gives /orders two h1s (OrdersPage.tsx:160 and :164) and touches a file nobody named. (3) An h1 inside OrderPending also reaches /pay's loading state (PayPage.tsx:146). That page then has exactly one h1, but its text has to suit the payment page. (4) <h1 role="status"> passes a markup count but is no heading to assistive technology.

## Refutation of draft S1 - refuted - Note
corrections: Every citation is accurate: docs/v2-plan.md:532 and :535; docs/v2-schema.prisma:159 (`imageUrl String?`); packages/contracts/src/catalog.ts:24 (http(s) only), :133 (create `.nullable().default(null)`), :165 (patch `.nullable().optional()`); docs/v2-design.md:537 on main; src/review-61-6382257285.md:117; src/cr-61-7643748290.md:209. The conclusions drawn from them go too far.
(1) "Decides what a real admin can do": the real admin can still set the photo. PR 67 leaves the API and the contract alone, and its own design text says such a URL is one "which only a real admin's API call can set" (v2-design.md:537). The real admin account is Kane's (design §6.5, v2-design.md:262).
(2) "Written as settled": the plan hands the product question to Kane in plain words: "A photo from another host waits until Kane names that host; 21a's img-src must then list it" (v2-plan.md:532). The PR body also calls it a choice made "instead of an allowlist of hosts Kane has not chosen".
(3) The approved design (decision 7) never had a photo field in the admin screens. In the 2026-11-29 design (b2ff34c1, 3f3f067c), imageUrl is only a nullable column. §7.3 (v2-design.md:310) says only "ingredients and menu items, with a recipe editor". Main's section 15 (b6d85414) lists no imageUrl field either. The text "an admin's https URL" in §7.4.7 is the coordinator's, added 2026-12-09 in 8736806d, and is not a Kane decision (§7.4 intro, v2-design.md:316). #61 N4's "PR 15 gives real admins the form" was that reviewer's guess, not plan text.
(4) "A product created through 15 shows the placeholder forever" is overstated. 15's Change gives "create" only to the ingredient table. Kane can still set the photo through the API. The placeholder is a state §7.4.7 designs for.
(5) "Forms match the contracts" next to the no-imageUrl test is not a contradiction. Leaving the key out is valid under the create contract (the default fills it) and under the patch contract (it is optional), so a builder can meet both.

reasoning: I checked every statement against the clone, main (b6d85414), the git history of the design and the saved reviews.

**What the finding gets right.** The quotes and line numbers are correct, and PR 67 does write down for the first time that 15's forms never send imageUrl.

**Why it does not reach Should-fix.**
- No admin power is taken away. The API still accepts an http(s) imageUrl from a real admin, and that admin is Kane.
- No Kane decision is undone. Neither the approved design nor main's section 15 ever specified a photo field in the admin screens; it existed only in #61 N4's guess and in CodeRabbit's reading of coordinator-written text.
- The product question is left to Kane in the PR's own sentence: a photo from another host waits until he names that host.
- The field would have nothing useful to set. Only the ten photos ship, every seeded product already has its own, and nothing lets an admin upload a photo. So the only new values a field could hold are URLs on other hosts, which is exactly the question left to Kane. Adding the field now would either decide that question for him (any host, with the cart leak that N4 and CodeRabbit described) or produce photos that 21a's `img-src 'self'` blocks.
- So leaving it out of 15 is a decision about how the work is cut, which is the coordinator's to make.
- The supposed conflict with "forms match the contracts" is not real: the contracts accept a request without the key.

**What is left, as a Note.** "Waits until Kane names that host" is not recorded anywhere Kane will see it. Design §13 "Still open" (v2-design.md:783) still lists only the AI key and the old frontend, and no decisions.md entry or question to Kane is added. The deferral could quietly become permanent. A one-line open question would close this.

Two adjacent points I did not weigh as part of S1:
- 21a's CSP blocking a URL Kane sets through the API is a change to what the live site shows. It is 21a's part of PR 67 and would be its own finding.
- Section 15's Verification gives no live check for the no-imageUrl rule. That is acceptable for a unit-level rule.

## PR 21a — chore(deploy): release image, production compose with tunnel, deploy with rollback (docs/v2-plan.md:645-666, clone at 62d38dea)
1. [gap; following it literally leads to a red run or a defect; text added by #67] Can I run the new `npx --no-install wrangler dev` check at all? The guard PR #16 refuses every `npx wrangler …`, and the guard item that PR 67 rewrote (agent-pipeline.md:217) allows only `wrangler deploy --dry-run`. 21a may not touch `.claude/**`, so who allows `wrangler dev`?
   where: docs/v2-plan.md:660; docs/process/agent-pipeline.md:217
   evidence: pr16-guard.mjs:265-274 DEPLOY_TOOLS has 'wrangler'. :569 refuses a bare wrangler. :570-578 refuse npx/bunx/pnpx when the first non-flag argument is in DEPLOY_TOOLS, so `npx --no-install wrangler dev` and the dry run are both refused (the dry run's allowance is already #16's job under agent-pipeline.md:217). agent-pipeline.md:217 names only `npx --no-install wrangler deploy --dry-run`. main has no guard yet (`.claude/` holds only skills). The 21a May-touch list (plan:648) has no `.claude/` path.

2. [gap; text added by #67] Which Wrangler source line proves that a dry run skips authentication, so a later dependency update can re-read it at the new tag?
   where: docs/v2-plan.md:654
   evidence: False sentence: "Design §11.3 and this section quote its source: … publish-routes.ts, … deploy.ts, and a dry run that skips authentication." Design §11.3 quotes only publish-routes.ts (v2-design.md:715) and deploy.ts's activation order (:733). The section's dry-run link (plan:660) points to Cloudflare's command page, which says only "Compile a project and run checks without actually uploading" (cf/workers_wrangler_commands_workers.md:1276). The source exists only in review 58 N3: `merge-config-args.ts` L71-72 skips requireAuth, and `deploy.ts` L888 has the dry-run exit (src/review-58-6296700209.md:87). Neither document names that file.

3. [answered in the plan; text added by #67] Is the pin exact, and are the dates right? Do I hold back Renovate?
   where: docs/v2-plan.md:653-654
   evidence: Published 2026-12-01: review-58-6296700209.md:92. A read-only gh api GET finds tag wrangler@4.176.0 on commit c813f68, dated 2026-12-17T20:52Z, and no tag wrangler@4.177.0. The repository writes devDependencies as exact versions (package.json:33-41). Holding back Renovate is not 21a's job: renovate.json is a harness file (harness-change.mjs:27) and not in May-touch. Note that renovate.json:10-13 puts a wrangler bump into the weekly grouped 'minor and patch updates' PR, so nothing in the repository makes that review re-read the source lines.

4. [answered in the plan; text added by #67] Where do Node and npm come from in Workers Builds, and what must the first build log show?
   where: docs/v2-plan.md:655
   evidence: Every fact is true. .nvmrc:1 = 26. package.json:11 packageManager npm@11.20.0. On cf/workers_ci-cd_builds_build-image.md: Node is read from .nvmrc (:35), only 22.23.4 and 24.22.1 are preinstalled (:39), 'All versions are available for override' (:24), and packageManager is the only way to set npm (:47, :77). v2-design.md:733 says a failed install or build never runs the deploy command.

5. [answered in the plan; text added by #67] Where does `_headers` go, does it reach dist, does Workers apply it, and does naming it under ## Scope pass plan-scope?
   where: docs/v2-plan.md:656
   evidence: apps/web/vite.config.ts sets no root, publicDir or outDir, and the build is `vite build` (apps/web/package.json:9), so public/ is copied to dist/. assets.directory is ./apps/web/dist (v2-design.md:713). The headers page says the file is 'not itself served … applied to static asset responses' (cf/workers_static-assets_headers.md:52-56), and there is no Worker script (design :712). explainedByPlan accepts n === path (plan-scope.mjs:64-70), so the full `apps/web/public/_headers` passes. The path is not in HARNESS (harness-change.mjs:12-33). ProductPhoto.test.tsx:22,70 lists only images/products/. Prettier skips a file with no extension.

6. [answered in the plan; text added by #67] Does "'self' covers every photo … PR 15 sets no other address" hold?
   where: docs/v2-plan.md:656
   evidence: True. The hero is hard-coded to /images/products/classic-salmon-1024.webp (MenuPage.tsx:31-36). ProductPhoto builds srcSet only from /images/products/ (ProductPhoto.tsx:33-38, 57). apps/web/src has no other <img>, no blob: and no createObjectURL. index.html preloads only fonts. Plan :532 says 15 adds no field that sets imageUrl. A real admin's API call can still set an https host (contracts/src/catalog.ts:24). The header then blocks it, as design §7.4.7 now says.

7. [answered in the plan; text added by #67] Are all of theme.css's images data: masks? Does the header's cart link use one?
   where: docs/v2-plan.md:656, :660
   evidence: True. The icons are drawn with `mask: var(--icon)` (theme.css:352), and every --icon at :354-409 is url("data:image/svg+xml,…"). The only other url( are the @font-face sources under /fonts/ (:8-98). img-src does not cover fonts, and the header sets no default-src. theme.test.ts:283 already pins this. The cart link uses iconClass('bag') (Header.tsx:96-100).

8. [rightly left to the brief; text added by #67] Does `Referrer-Policy: no-referrer` break the API's CSRF check, which is based on Origin?
   where: docs/v2-plan.md:656
   evidence: It does not. The cookie routes need an allowlisted Origin (auth.controller.ts:97-106), and so does the socket (realtime.gateway.ts:141). The web calls the API cross-origin with a custom header (CORS) and connects with transports ['websocket'] (realtime.ts:52). Browsers send Origin on CORS and WebSocket requests whatever the referrer policy is. No code reads Referer: grep over apps/api/src and apps/web/src finds nothing.

9. [rightly left to the brief; text added by #67] Is the claim about the /orders fallback right? What do I do if the fallback lacks the headers? Will `/` render under wrangler dev with no API?
   where: docs/v2-plan.md:660
   evidence: The claim is true: the headers page never mentions not_found_handling. The SPA page serves index.html with 200 for any unmatched request when there is no Worker script (cf/…single-page-application.md:49), so `curl -sI` without Sec-Fetch-Mode still gets the fallback. Under wrangler dev the menu query fails, but Hero/HeroPhoto (MenuPage.tsx:140-167) and the cart link (Header.tsx:96-100) render on their own, so the check can pass. The plan names no fallback if the fallback lacks the headers: there is no main, and index.html is not in scope.

10. [rightly left to the brief; text added by #67] How do I run and record the wrangler dev and _headers checks: which port on a shared host, how to capture the console, whether 'dist/_headers holds both rules' needs a test, and where wrangler's `.wrangler/` state goes?
   where: docs/v2-plan.md:660; .gitignore
   evidence: The plan gives no port (wrangler's default is 8787, and AGENTS.md's per-checkout ports do not cover it), no way to capture the console, and no test file for the _headers check, which sits under 'Unit' (infra/test/** is in scope). .gitignore has no `.wrangler/` entry, and Prettier reads .gitignore and includes dot folders. A wrangler dev run may therefore leave `.wrangler/` files that `npm run lint` checks locally, and adding the entry means naming `.gitignore` in full under ## Scope. I did not run Wrangler, so this is not verified.

## Refutation of draft S2 - holds - Should-fix
corrections: Part 1 is slightly overstated. The guard item (docs/process/agent-pipeline.md:217) never asks for `wrangler dev` to be refused. It says the guard refuses deploys and lets `npx --no-install wrangler deploy --dry-run` through, and `wrangler dev` is not a deploy. What refuses it is the code of the guard PR #16 (src/pr16-guard.mjs:265-274 DEPLOY_TOOLS includes 'wrangler'; :569 bare form; :570-578 npx/npm exec form; :809-816 and :972 RULED catches a `.../wrangler` path anywhere in the words). The item adds only the dry-run exception, so a #16 updated to match it keeps refusing `wrangler dev`. A more accurate wording: "the item names one wrangler exception and omits 21a's new `wrangler dev` step, so the guard as #16 builds it still refuses that step". Part 2 (--temporary) is true of Cloudflare's page (cf/workers_wrangler_commands_workers.md:171, :258-259), but it is not a defect in PR 67. The item allows the exact command `wrangler deploy --dry-run` and says the guard "still refuses a real deploy". A --temporary deploy is a real deploy. The words "no credentials" describe how the check runs. They are not given as the reason it is safe: the plan's "nothing is deployed" comes from --dry-run (v2-plan.md:660). The "credential-free" wording in 21a was already on main (diff line 155, the removed line, has the same text). Naming --temporary would harden the item. That is a Note.

reasoning: I checked each statement.
(1) PR 67 adds the `wrangler dev` step to 21a's Unit verification. Confirmed at docs/v2-plan.md:660: it is new in the diff (pr67.diff:156 vs :155) and reads "With `npx --no-install wrangler dev` (local, no Cloudflare credentials), `curl -sI` of `/` and of `/orders` shows both headers".
(2) PR 67 adds the dry-run allowance to guard item 2. Confirmed at agent-pipeline.md:217 (pr67.diff:30). That sentence names only `npx --no-install wrangler deploy --dry-run`. Neither it nor 21a's guard sentence names `wrangler dev`.
(3) PR #16 refuses every wrangler command. Confirmed in src/pr16-guard.mjs. DEPLOY_TOOLS has 'wrangler', and `DEPLOY_TOOLS.has(cmd)` returns deploy whatever the arguments. For npx, npm exec, pnpm dlx and yarn dlx, the first word that is not a flag ('wrangler' in `npx --no-install wrangler dev`) is looked up in DEPLOY_TOOLS. RULED and the basename check at :972 also catch `node_modules/.bin/wrangler dev`. I found no dry-run or dev exception anywhere in the file. A read-only GET shows PR 16 still open, head 2780b64, last updated 2026-11-29, before this text, so the saved file is current. The guard is not on main (no .claude/hooks in the clone). Harness PR 2 lands before 21a in the landing order.
Result: 21a's builder and its QA run hit a guard refusal on a verification step the plan requires. Agents cannot edit the guard (its guard-off rule), so the builder is stuck until a harness PR changes the guard. That is "a plan a builder could not follow". The gap comes from this PR, which adds the step and the guard item together and leaves the step out of the item.
Nothing in decisions.md, the design or the reviews 67 cites (#58 N3/N4, #61 N4) covers this. #58 N4 asked only for the dry-run condition to be moved into the guard's own item.
The fix is one clause, in agent-pipeline.md:217 and in 21a's guard sentence: let `npx --no-install wrangler dev` through when run locally, without `--remote`, and with no credentials. So it is Should-fix, not Blocker.
The --temporary half is a true fact about Wrangler (4.102.0 or later, so it is in the 4.170.0 pin). The item already covers it with "still refuses a real deploy" and with the exact `--dry-run` command. The safety rests on --dry-run, not on the missing credentials. Naming --temporary, and refusing `deploy --dry-run --temporary`, is a hardening Note. It does not hold the PR.

## Refutation of draft S3 - holds - Should-fix
corrections: All of the finding's citations check out at head 62d38dea. Only small refinements are needed:
- docs/architecture.md:333 is right in parts. The map has no `e2e/` row (packages/config/allure/index.js:8-37). `Other` is FALLBACK (:38), not a FEATURES value, so scripts/qa/allure/features.mjs:25-32 refuses it when allure-run.sh:45 checks it. The false part is the causal clause "so an e2e spec gets the fallback `Other`", and the Cost column, which blames a by-design requirement on the missing row.
- The README lines are 384-406. "What is uploaded" (:384-391) covers Vitest cases only. The Recordings bullet (:402-406) says `--feature` must be a FEATURES value. The finding's "~387-405" is close enough.
- allure-run.sh never runs Playwright at all. It runs only the Vitest suites (api unit, the workspaces, test:int; around :192-196). So no Playwright result reaches its upload, which makes the row's premise weaker still.
- All four specs wrap every test in one top-level describe that sets the label: header.spec.ts:143-145 'Web shell and i18n', ordering.spec.ts:45-47 'Checkout and payment', orders.spec.ts:20-22 'Orders', tracking.spec.ts:41-43 'Orders'. All of these values are in FEATURES. These annotations have been there since 197be310 (2026-12-04), before the cited 505f810 upload.
- The run-live-scenario skill (.claude/skills/run-live-scenario/SKILL.md:76-77) also tells the operator to pass `--feature "<feature>"` by hand. Naming the feature by hand is the intended workflow, not a cost of this debt.
- One more point the finding leaves out: CodeRabbit raised the same defect on #67 (src/cr-67-inline.md:6-10, "Correct the Allure debt entry"), and the row is unchanged at head.
- The row's "Recorded" cell names an upload, not a review link, so nothing on file shows what was refused at 505f810.

reasoning: I tried to refute the finding and could not.

1. featureFor (index.js:45) is called only from addLabels (:81). addLabels is wired only into PokeAllureReporter, which extends AllureVitestReporter (:109-116). No Vitest config collects e2e/: the includes are src/prisma/test globs, and e2e/ holds no *.test.* files.

2. Playwright results go through allure-playwright (playwright.config.ts:14-22; package.json:36). Each e2e spec sets its own allure.label.feature on a top-level describe, and every value is a valid FEATURES entry. No code path gives an e2e spec `Other`.

3. allure-run.sh does not run Playwright. It requires `--feature` before every `--video` whatever the map holds (:23-27, :44). video.mjs:38-42 takes the recording's feature label straight from that argument. Adding an `e2e/` row would therefore change nothing about naming a feature by hand. That cost is the design written in docs/quality/README.md:402-406 and the run-live-scenario skill, not debt.

The row's true parts (no `e2e/` row; `Other` is refused as a `--feature`) are joined by a false "so", and the false part is what makes it a debt. A builder who trusts it could add an `e2e/` map row expecting it to help, and it would not. CodeRabbit flagged the same thing on #67 and it is still unfixed.

Under the bar, a sentence in the PR that is not true of the code is a hold, so Should-fix. It is not a Blocker: the sentence is a docs-only debt row with no effect on the product or on what is published. The fix is to drop the row, or to rewrite it as a real cost if one exists. For example, a recording has to borrow an existing feature name because there is no feature for cross-feature live scenarios, but nothing on file shows that this was the problem at 505f810.

Not checked: what actually happened in the 505f810 upload (no log of it is on file), and whether the PR thread answered CodeRabbit outside the saved files.

