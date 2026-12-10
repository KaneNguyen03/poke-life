# Review 6284644280 on #55

- Reviewed commit: `f269b3d4dfd063a86198ccbea5a16a46d6b75c4a`
- Submitted: 2026-12-10T17:17:41Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/55#pullrequestreview-6284644280

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit f269b3d4dfd063a86198ccbea5a16a46d6b75c4a, run in a scratch clone of that head merged with `main` (`ad4f252`, a fast-forward: the head already holds it) on the shared development host.

**Verdict: pass with conditions.** Every check passes at this head and the new module-table guard fails on every break of the table or the rule I made. Six things should change on this PR, because later pull requests inherit them: the migration filter hides the only hand-written SQL, two path instructions miss the files their rule is about, record 0009 does not say where its decision comes from, the list of unenforced rules misses five holes I showed, and the guard's self-test does not pin two of its five columns.

The head did not move while I worked (`gh pr view 55 --json headRefOid` gave `f269b3d` at the start and the end). My logs are on `qa-logs`: [pr/55/f269b3d/review-20261210T170408Z](https://github.com/KaneNguyen03/poke-life/tree/3b4be42217afe27cdd95711a3354ce580e82ef67/pr/55/f269b3d/review-20261210T170408Z). I used six read-only helper agents for reading and tracing under the same rules as this review (no edits, no installs, no writes to GitHub). I ran or re-read myself everything behind the Should-fix items; Notes N3, N7 and N8 rest partly on their reading, which I spot-checked.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` (lockfile only) | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: config 22, contracts 11, domain 191 (lines 100 %), `dev-env` 18, API 116, web 238 |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 (entry chunk 569.51 kB, 173.59 kB gzip, as the page says) |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 (1 low) |
| Integration, clean head | `npm run test:int` | exit 0 |
| End to end, clean head | `npm run test:e2e` | exit 0, 12 passed |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Doc links self-test, doc links | `node scripts/guards/doc-links.test.mjs`, `node scripts/guards/doc-links.mjs --list` | exit 0 (15/15), exit 0 (34 files, 186 links) |
| Module table self-test, guard | `node scripts/guards/module-table.test.mjs`, `node scripts/guards/module-table.mjs` | exit 0 (6/6), exit 0 (15 rows) |
| Scope | `node scripts/guards/plan-scope.mjs --pr 55` | exit 0, "Route: none needed (no product path changed)" |
| Title | `node scripts/guards/pr-title.mjs --pr 55` | exit 0 |
| Harness files | `node scripts/guards/harness-change.mjs --pr 55` | exit 0: `docs.yml`, `AGENTS.md`, the guards README, `module-table.mjs` and its test |
| Prettier on the changed files | part of `npm run lint` (`prettier --check .`) | exit 0 |
| Secrets, every commit | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 12 commits, no leaks |
| Private details | my own scan of every added line of the 12 commits, the body, all PR comments and reviews, and the 47 files under `qa-logs` `pr/55/` (IPv4, host:port, private host names, report-server paths, tokens, home paths) | one match, N1 |
| CodeRabbit schema | `schema.v2.json` from coderabbit.ai, `jsonschema` `Draft202012Validator`, script kept outside the repository (in the logs) | `.coderabbit.yaml` VALID; three broken copies (`mode: nonsense`, `path_instruction:`, `language: xx-ZZ`) refused, exit 1 each |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `a3537e4`, the head's own tree: what I tested is what would land |
| Lockfile | `git diff origin/main...HEAD -- package.json package-lock.json apps/*/package.json packages/*/package.json` | empty: no package change, so no lockfile check is needed |
| CI on the head | `gh pr checks 55` | 21 pass, `review-verdict` skipping; the `docs-links` job log shows the two new steps: `ℹ pass 6`, then `OK … (15 rows)` |

### Breaking the module table and its guard (`node scripts/guards/module-table.mjs`, in a copy of the head)

| # | Break | Exit | Line that shows it |
| --- | --- | --- | --- |
| B1 | `stats: ['demo', 'orders']` in `EDGES` only | 1 | ``FAIL `stats`: docs/architecture.md says … the lint rule says … `demo`, `orders` `` |
| B2 | the same edge on the page only | 1 | ``FAIL `stats`: …`` |
| B3 | `realtime` renamed `live` in `EDGES` only | 1 | ``FAIL `live`: in the lint rule, missing from docs/architecture.md`` (and `chat`, `realtime`) |
| B4 | the same rename on the page only | 1 | ``FAIL `realtime`: in the lint rule, missing …`` |
| B5 | the `chat` row deleted | 1 | ``FAIL `chat`: in the lint rule, missing from docs/architecture.md`` |
| B6 | heading renamed; heading made `##` | 1, 1 | `FAIL docs/architecture.md has no "### API module edges" section with a table` |
| B7 | rule file moved | 1 | `ENOENT` from `readFileSync` (fails closed, with a stack rather than a message); the self-test also exits 1 |
| B8 | a header cell renamed | 1 | `FAIL header is [...]` |
| B9 | `stats` added to `DOMAIN_USERS` only | 1 | ``FAIL `stats` ``: the page says `no`, the lint rule says `yes` in the domain column |
| B10 | `allowed()` lets anything import `users`, `EDGES` untouched | 1 | `FAIL` on `config`, `prisma`, `logger` |
| B11 | new infrastructure module `mail` in `INFRA` only | 1 | ``FAIL `mail`: in the lint rule, missing …`` |
| B12 | an extra row `ops` on the page | 1 | ``FAIL `ops`: in docs/architecture.md, not in the lint rule`` |
| B13 | same edges, other order in the cell | 1 | ``FAIL `orders`: …`` |
| B14 | `Built on main` of `orders` set to `no` | 1 | ``FAIL `orders`: …`` |
| B15 | the rule skips any specifier containing `orders` | 1 | `FAIL` on three rows |
| B16 | a second, wrong table under a duplicate heading at the end | 0 | the guard reads the first heading only; harmless |

CI runs the same two commands as the last two steps of `docs / docs-links` (`.github/workflows/docs.yml:29-30`); the workflow has no path filter and `docs-links` is a required check on `main` (branch protection GET), so each break above fails CI too. The guard loads the rule's own source (`module-table.mjs:19-22` appends `export { EDGES, INFRA, DOMAIN_USERS }` and imports it as a `data:` URL) and asks `rule.create()` about every pair (`:24-55`); it keeps no copy of the rule's logic, which is why B10 and B15 fail.

### Mutants of `scripts/guards/module-table.mjs`, one at a time (`node scripts/guards/module-table.test.mjs`)

| # | Mutant | Self-test | Guard on the real page |
| --- | --- | --- | --- |
| G1 | header check removed | killed | 0 |
| G2 | extra-row check removed | **survived** (the test's regex `/not in the lint rule/` also matches the order message) | still fails an extra row, through the order message |
| G3 | row-order check removed | killed | 0 |
| G4 | `probe` always allows | killed | 1 |
| G5 | domain column always `no` | killed | 1 |
| G6 | `Built on main` always `yes` | **survived** | 1 |
| G7 | CLI exits 0 on a mismatch | killed | 0 |
| G8 | a module's own name counted as an edge | killed | 1 |
| G9 | `src/common` probed at the wrong path | killed | 1 |
| G10 | only the first four cells compared (domain column unchecked) | **survived** | **0** |
| G11 | table reading does not stop at prose | **survived** | 0 (no effect on this page) |
| G12 | `src/common`'s domain cell hard-coded `no` | **survived** | **0** |
| G13 | missing-row check removed | killed | 0 |
| G14 | `probe` ignores the file name | killed | 1 |

9 killed, 5 survived. G10 and G12 pass both CI steps: S6.

### Breaking what the page says is enforced (each must fail; it did)

| # | Break | Command | Exit and the line |
| --- | --- | --- | --- |
| E1 | `catalog.service.ts` imports `../orders/orders.service.js` | `npm run lint -w @poke-life/api` | 1, `Module "catalog" may not import module "orders" (design §6.6)  poke/module-boundaries` |
| E2 | `routes.tsx` imports `features/admin` statically | `npm run lint -w @poke-life/web` | 1, `… import is restricted from being used by a pattern … @typescript-eslint/no-restricted-imports` |
| E3 | one catalog route loses `@Policy.public()` | `npm test -w @poke-life/api` | 1, `RoutePolicyError: Every route must declare exactly one policy (design §6.3)` |
| E4 | 40 untested functions in `packages/domain/src` | `npm test -w @poke-life/domain` | 1, `ERROR: Coverage for lines (37%) does not meet global threshold (95%)` |
| E5 | a dead link on the architecture page | `node scripts/guards/doc-links.mjs` | 1, `docs/architecture.md: no-such-page.md (no such file)` |

### The rules enforced by nothing: my own reproductions

Each change made on `f269b3d` in the scratch clone, committed there, never pushed. Diffs are in the logs.

| Gap | My change (different from the author's) | Result |
| --- | --- | --- |
| 3 | `users.service.ts` imports `type { PlacedOrder }` from `'@poke-life/api/src/modules/orders/order-placement.js'` (users to orders is not an edge) | every check passes |
| 8 | `order-live.ts` writes the event's status into the **history** cache with `setQueriesData` before it refetches | every check passes |
| 12 | `// eslint-disable-next-line @typescript-eslint/no-non-null-assertion` over `notices[0]!` in `order-cancel.ts` (web) | every check passes |
| 13 | a web test file whose only check is `expect(followOrder).toBeTypeOf('function')` | every check passes; `no-exists-only-tests: 82 checked, 0 refused` |
| 1 | a new `apps/api/src/stats/stats.ts` that imports `OrdersService` | passes `npm run lint`, `npm run typecheck`, `npm test` (with the domain gate), `npm run build` and the fix-route guards (round 2) |
| 6 | `packages/domain/src/bowl.ts` imports `type { Stats } from 'node:fs'` | passes `npm run lint`, `npm run typecheck`, `npm test` (with the domain gate), `npm run build` and the fix-route guards (round 2) |
| 11 | `// FIXME: keep prices here once the menu is cached` in `cart-store.ts` | passes `npm run lint`, `npm run typecheck`, `npm test` (with the domain gate), `npm run build` and the fix-route guards (round 2) |
| 5 | `payment-expiry.ts` writes `Order` (`updateMany`) before its loop; then `payments.service.ts` writes it after `applyEvent` | **caught, incidentally**: 2 tests of `payments.expiry.int.test.ts` (error isolation, cancel count), then `orders.idempotency.int.test.ts` (the replayed order's `updatedAt`). Only a write that `applyEvent` overwrites at once, the author's form (their round 1 log shows it passing; I did not repeat it), slips through. The gap holds; its example is the one form no test sees. |

"Every check" for the first four: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:int` (265 of 267, the 2 failures being the rule-5 change in the same commit), `prisma migrate diff --exit-code`, `npm run test:e2e` (12 passed), and the PR guards on the fix route: `pr-title`, `plan-scope` ("Route: fix between plan PRs. 5 changed."), `no-exists-only-tests`, `v1-checks` (8/8), gitleaks. Round 2 (gaps 1, 6, 11) ran `npm run lint`, `npm run typecheck`, `npm test` (the domain coverage gate included), `npm run build`, `pr-title`, `plan-scope` ("Route: fix between plan PRs. 3 changed."), `no-exists-only-tests` (81 checked, 0 refused) and `v1-checks` (8/8), all exit 0. Its changes are type-only or a comment, so I did not run the database and browser tests on it. That makes seven of the ten shown gaps reproduced in a form of my own, and gap 5 tried twice: it holds only in the author's form.

The four reasoned and not shown hold. Gap 9: `OrdersController.cancel` calls only `cancelAsOwner` (`orders.controller.ts:64-66`); calling `ownerOrder` first throws the same 404, so no matrix row changes. Gap 10: `ownerOrder` scopes with `where: { id, userId }` (`orders.service.ts:63-64`); reading by id and comparing in code gives the same 404 and `matrix.ts` compares statuses and codes only. Gap 14: `plan-scope.mjs:48-52` reads only `## Scope`, and no guard looks for `.skip`. Gap 7 (web): `Parser<T>` is structural (`client.ts:30-32`), and the web tests replace `request()`. No gap on the list is in fact enforced by something the author missed, with one near miss the page gets right: a type query `import('../demo/scope.js').SandboxScope` is refused, but by `@typescript-eslint/consistent-type-imports`, not by the boundary rule (my L1: exit 1, `` `import()` type annotations are forbidden ``). Five holes are missing from the list: S5.

## Blockers

None.

## Should fix

**S1. The migration filter hides the only SQL a person wrote, and nothing else reads it.** `.coderabbit.yaml:9` (`'!apps/api/prisma/migrations/**/migration.sql'`) skips both migrations. `apps/api/prisma/migrations/20261129114534_init/migration.sql:250` is headed "Row rules Prisma cannot express (design §5.3). Hand-written; `prisma migrate diff` ignores …", and lines 251-284 hold **21** `ADD CONSTRAINT … CHECK` constraints (22 lines contain `CHECK`, the header included); the sandboxes migration has 0. The brief asked to skip *generated* migration SQL; a path filter removes the whole file, so the hand-written block goes with it. `migrate-diff` does not see a `CHECK` (`docs/architecture.md:204` says so), no planted case drops one, and plan PR 17 adds the next one ("`ChatMessage` with its CHECK", `docs/v2-plan.md:559`). The author's question, should CodeRabbit read migration SQL or should QA record it checked changed constraints: both, and the first is the one that costs nothing. The two files are 314 lines and change rarely. Fix: delete line 9, and add a path instruction for `apps/api/prisma/migrations/**/migration.sql`: "The generated part is checked by CI `migrate-diff`. Check the hand-written block at the end: every row rule of design §5.3 for the tables this migration creates has its `CHECK`, and none is widened." The QA reviewer's mutation run (the skill already lists "a widened CHECK") stays as it is.

**S2. The ownership rule is attached to controllers, but ownership is checked in services.** `.coderabbit.yaml:30`, under `apps/api/src/**/*.controller.ts`: "An owner route scopes its query by the caller (`where: { id, userId }`) … admin reads go through `scopeFor(actor)`". No controller holds a query: `grep -l "where" apps/api/src/modules/*/*.controller.ts` prints nothing. The scoping is in `orders.service.ts:59-69` and `payments.service.ts:28-31`, and `scopeFor` is called in `orders.service.ts` and `order-watch-scope.ts`. Gap 10's own example (`ownerOrder`, `docs/architecture.md:230`) is a service change, which gets the `modules/**` instruction, and that one says nothing about ownership. The same instruction also says a controller "calls one service method" (`:32`), so a controller never sees the query. Fix: move the bullet to the `apps/api/src/modules/**` instruction, as "An owner read or write scopes its Prisma query by the caller (`where: { id, userId }`), so another user's resource is a 404 (design §6.3); admin reads and writes go through `scopeFor(actor, 'read' | 'write')` (§6.5)", the real signature (`demo/scope.ts:9`).

**S3. The no-comments instruction misses CSS, and the next pull request is CSS.** `.coderabbit.yaml:47` matches `**/*.{ts,tsx,js,mjs,cjs,sh,yml,yaml}`. The repository applies the rule to CSS (`docs/design/market-table/README.md:29`: "The comment at the top of `tokens.css` was removed (the repository's no-comments rule)"), and plan PR 13a, right after PR 13 (decision 14), grows `apps/web/src/app/theme.css` into the token file. `apps/api/prisma/schema.prisma`, `apps/web/index.html`, `*.toml` and `*.sql` are outside the glob too. Fix: `'**/*.{ts,tsx,js,mjs,cjs,sh,yml,yaml,css,prisma,html,toml,sql}'`.

**S4. Record 0009 does not say where its decision comes from.** `docs/adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md:3` says "Accepted, 2026-12-04, by Kane" and that the design still says Vercel and the log has no row (good: the brief asked for both). It does not say that the only source is the coordinator's account of what Kane decided on 4 December, written nowhere in the repository, and its Links (`:29-30`) name only design §11.3, which says the opposite, and plan PR 21a. A reader cannot check "by Kane", and the index's Source column (`docs/adr/README.md:29`) names what it replaces, not where it was decided. Fix, in Status and in the index row: "Source: Kane's decision of 2026-12-04, as relayed by the coordinator; not yet written in the repository (no row in the decisions log; design §11.2 and §11.3 still say Vercel)." Its "Still to change" list (`:24-25`) should also name `docs/process/plan-scope.json` (section 21a lists `apps/web/vercel.json`).

**S5. The list of rules enforced by nothing misses five holes, and it is the next pull request's brief.** `docs/architecture.md:219-234`. Each of these passed `npm run lint -w @poke-life/api` and `npm run typecheck -w @poke-life/api` (exit 0) in my clone, while the same import from a plain `.ts` file in the module fails E1:

- L2, an `.mts` (or `.cts`, `.tsx`) file in a module: `apps/api/src/modules/catalog/bridge.mts` imports `OrdersService`. The boundary block matches `src/modules/**/*.ts` only (`packages/config/eslint/index.js:34`), so the rule never sees the file.
- L3, a folder named `src` inside a module: `modules/catalog/src/bridge.ts` imports `../../orders/orders.service.js`. `locate()` takes the last `src` segment (`module-boundaries.js:39`), so the file is "other" and unread (`:74`).
- L4, `import()` with a template literal: `` export const loadOrders = () => import(`../orders/orders.service.js`); `` in `catalog.service.ts`. The rule returns on any source that is not a `Literal` (`:90`); TypeScript resolves and types it.
- L5, a module writing another module's table: `order-placement.ts` adds `tx.user.update(...)` in the order transaction (orders writing `User`, which `users` owns): lint, typecheck, unit and `npm run test:int` all exit 0. Gap 5 names only `Order`, while ADR 0002 (`:15-16`, added here) and design §6.6's Owns column make it every table.
- L6, a module importing API code outside `modules/` and `common/`: `catalog.service.ts` imports `type { OpenApiModule }` from `'../../openapi/openapi.module.js'` (exit 0). The rule returns on any target that is not a module (`:100`), so rows 71-72 of the layer table, which credit `poke/module-boundaries`, overstate it.

And one by reading: `packages/contracts` "depends on `zod` only" (`:21`, `:75`), with the same hoisted-`node_modules` hole as gap 6 and no row. Fix: add a row for each (L5 by widening gap 5), so the tightening PR fixes `files`, `locate()`, the template-literal case, and the target side.

**S6. The guard's self-test reads its expected table from the code under test, so two columns are unpinned.** `scripts/guards/module-table.test.mjs:23` builds each document with `render(rows)` from `expectedRows()`, the function under test; only test 1 pins literal cells, and only for `orders` and `src/common`'s edge cell (`:30-33`). Mutants G10 (compare only the first four cells, so the domain column is never checked) and G12 (`src/common`'s domain cell hard-coded) survive the self-test **and** the guard on the real page, both exit 0; G6 (`Built on main` always `yes`) survives the self-test. So the check of `DOMAIN_USERS` against the page rests on one line nothing pins. Fix: add the counterpart of test 2 for `DOMAIN_USERS` (`stats` added in the rule only must fail on that row, which kills G10), assert `src/common`'s full row and one `Built on main: no` row with literals (kills G12 and G6), and make the extra-row test match `/^`mystery`: in /` so G2 cannot pass on the order message.

## Notes

**N1. One commit names the private development host.** Commit `fbebe39b`, `docs/adr/0008-test-evidence-on-qa-logs-and-the-report-server.md:32`: a link anchor that spells the host's name. The same heading is already public on `main` (`docs/quality/README.md:165`, which the debt register's row 348 records), and commit `17bbffdf` removed it, so the head is clean and nothing new is disclosed. A squash merge keeps it out of `main`'s history. Nothing else matched: no address, port, report-server path or credential in any commit, the body, the comments or the 47 saved files. The architecture page names the report server and this host by role only (`:26`, ADR 0008 `:18-19`, `:27-28`).

**N2. `.coderabbit.yaml` is neither a harness path nor a product path.** `harness-change.mjs` `HARNESS` (`:12-28`) does not list it and `plan-scope.json` `productPaths` does not either, so a later pull request that only edits it needs no route and gets no `harness` label, and CodeRabbit reviews a trusted pull request with that pull request's own copy (CodeRabbit "Choose the configuration branch": *Auto* reads the head for a trusted author; every agent pushes as the owner). Nothing in the file approves, dismisses or blocks: it sets no `auto_approvals`, `request_changes_workflow`, `commit_status` or `fail_commit_status` key, the custom check is `warning` (documented as never blocking), required reviews are 0 and `CodeRabbit` is not a required check. One default is worth turning off: `reviews.auto_approvals.allow_author_approval` defaults to true, so an agent posting as the owner can tell CodeRabbit to approve or resolve its threads. Fix, next harness PR: add `.coderabbit.yaml` to `HARNESS`; here, optionally `allow_author_approval: false`.

**N3. Smaller precision points in the path instructions.** `:33` `packages/domain/**` also matches its tests and configs, which rightly import `vitest`, `fast-check` and `@poke-life/config` (use `packages/domain/src/**`, tests allowed vitest and fast-check). `:21` `{health,openapi}` misses the root files and a new `src/<x>/` that gap 1 names. `:20` the `EDGES` bullet sits on `modules/**`, which never contains `module-boundaries.js` (and CI already enforces it). `:19` "Flag create … on `prisma.order` anywhere else" would flag `apps/api/src/modules/prisma/schema.int.test.ts`, which writes orders to test the CHECKs. `:46` cites §10 for "assert behaviour", which is §12 (`docs/v2-design.md:733`), and "a mock was called" and "private state" are in no document. `:8`, `:10` and the SVG half of `:11` repeat CodeRabbit's default exclusions: harmless.

**N4. Decisions 11 and 12 have a source: open PR #16.** `docs/architecture.md:346` says the source of "decision 11" "cannot be found", but `main`'s own commit `633d79f8` is titled "Kane's M1 decision is number 13; #16 holds 11 and 12", and #16 (open) drafts row 11 (the `qa-review` status) and row 12 (the protection of `qa-logs`). Record 0007 (`:3-4`) and 0008 (`:3`) should say so and link #16; 0008 also names no decider and, unlike the index's own rule (`docs/adr/README.md:12-13`), does not say it has no row. `scripts/qa/qa-log.mjs:7` and `:112` cite decision 11 too and belong in row 346's Where. Record 0001 (`:4`) credits the workspaces layout to decision 1, which says only "rebuilt inside this repository" (the layout is design §4, approved by decision 7).

**N5. `docs/decisions.md` keeps Kane's entries; its new note claims a little too much.** `git diff --numstat` gives 11 added, 0 deleted, and lines 1-29 are byte-identical to `main` (`cmp`): entries 1 to 17 and "Open" are unchanged, and the added section is a navigation note, not worded as Kane's. Its first sentence ("The architectural decisions in this log are explained one per record", `:33`) is not true for decisions 2 and 6, which have no record yet, and the per-decision mapping repeats the index's column. Fix: "Records in `adr/` explain architectural decisions of this log and link back to their rows; the index lists which."

**N6. The index's "What plan PR 22 still owes" is not in plan PR 22.** `docs/adr/README.md:38-50`: the plan's PR 22 section names the diagram and the AI-photo statement only, not records for 13a to 21b or 0009's status, and PR 22's paths (`plan-scope.json`: `README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`) do not include `docs/decisions.md`, which "Adding a record" (`:34-36`) asks it to edit. Declining CodeRabbit's suggestion to edit the plan was right (the plan is out of bounds here). Say in the index that these items are not in the plan yet, so whoever briefs PR 22 adds them.

**N7. Flow and table details.** All three flows match the code I traced (order placement through `order-placement.ts`, `orders.service.ts` `applyEvent`, `payment-step.ts`, the expiry job; the gateway's admission, rooms and emits; the sandbox, both slot cookies, rotation and cleanup). Details: `:159` the history is marked stale, not fetched, while the order page shows (`invalidateQueries` with the default `refetchType: 'active'`, and only `OrdersPage` mounts it). `:176-178` the client also sends `X-Poke-Slot` on `/auth/register` (`client.ts:227`); CodeRabbit's reply 4873063350 on this head did not accept the fix, so the body's "its 2 comments on the merged head are fixed in `f269b3d`" holds for one. `:183` only refresh tokens of an expired sandbox are refused; an issued access token lives out its 15 minutes. `:153` no web code sends `order.watch` yet. `:197` the rule is `@typescript-eslint/no-restricted-imports`, and `:68`, `:70` say "nothing" where that admin-chunk rule also covers `app/` and `shared/`. `:201` `CI / build` type-checks contracts, domain and API only (the web builds with Vite). `:107` the run-time ports leave out `Clock`, bound by auth's global module.

**N8. Debt register details.** I checked rows 292, 293, 295, 303, 311, 315, 328, 329 and 346 against `main` and their links; all hold except row 346 (N4). Also: row 334 ("never reproduced … Not verified") and line 352 ("the Allure self-test flake was fixed (#51)") contradict each other. Row 326's "Not verified" can be settled by reading `e2e/orders.spec.ts`. Open items missing: #48 re-review N1 (the writer rules omit that `ref` is non-empty), #49 final N1 (the by-hand check's `ok` line is not tied to the review being read), #50 N4's M11 (the per-order remount key on `OrderFlow` is unpinned), #51 N8's second half (`stopStub`'s kill can throw `ESRCH`). Rows 299, 302, 331 and 336 link a review that records only part of their text. Lines 7 and 286 say #54 changed only documents and no code; it also changed `scripts/guards/guards.test.mjs` and `docs/process/plan-scope.json` (no row is affected).

**N9. The link checker cannot express two anchors; the author's reason is true.** `scripts/guards/doc-links.mjs:33-44` strips code spans before it slugs a heading, so "6.6 Module boundaries (`apps/api/src/modules`)" gets `66-module-boundaries-` in the checker and `66-module-boundaries-appsapisrcmodules` on GitHub, and no anchor satisfies both. Pre-existing; a later harness PR should keep code-span text when slugging.

### The author's departures

| Departure | Reason true? | Safe? | Cost to a later PR |
| --- | --- | --- | --- |
| Debt rule as a warning-only pre-merge check | Yes: path instructions see files, a custom check reads the body | Yes: `warning` never blocks; it ran on this head and passed (walkthrough, "Technical Debt Is Declared") | None; custom checks depend on CodeRabbit's plan (the run shows Advanced) |
| Schema v2, not v3 | Yes: v3 has no `reviews.path_instructions` (CodeRabbit docs; 0 occurrences in `schema.v3.json`) | Yes | None |
| No `base_branches`, no filter for saved logs | Yes: `base_branches` is for branches other than the default (`main`); `*.log` is a default exclusion and gitignored, and saved logs live on `qa-logs` | Yes | None |
| Migration SQL excluded | The tradeoff is stated, but "skipped as asked" overreads the brief | No | S1 |
| Module table checked by a script in `docs-links`, not a test in `packages/config` | Yes: the script plus its self-test run in a required job on every PR, and `scripts/guards/**` is a harness path | Yes | Gap 4 stays, as documented; S6 |
| 0009 with no log row and no source | The facts are right | Partly | S4 |
| Two links with no anchor | Yes | Yes | N9 |
| Read-only helper agents | Their corrections are `9fee318`, `a1f4398`, `e21788f` | Yes | None |
| Two pointer rows in `AGENTS.md` | Meets "one line each" for a builder and a reviewer; both targets exist | Yes | None |
| One CodeRabbit comment declined (plan edit) | Yes: the plan is out of bounds | Yes | N6 |
| e2e and integration not re-run after merging `main` | `main` brought no product code; CI's `api` and `e2e` passed on this head | Yes | None: I ran both, clean, above |

### Scope and hygiene

`git diff origin/main...HEAD --stat` holds the 20 files, 1,109 insertions, 0 deletions: 14 documents, `.coderabbit.yaml`, the guard and its test, one workflow step pair, the guards README section and the two `AGENTS.md` rows. No product path, no `packages/config/eslint/module-boundaries.js`, no `docs/v2-plan.md`, no `docs/process/plan-scope.json`. The `harness` label is right (`.github/`, `scripts/guards/`, `AGENTS.md`) and "no route" is right (no product path). The body is 40 lines with the six fixed headings in order, and its figures match (9 instructions, 14 gaps with 10 shown and gap 7's API half, 75/75, 6/6, 20 files), except the X-Poke-Slot claim in N7.

## Not verified

- What CodeRabbit does with a path instruction: this PR touches no file under an instruction glob except the config itself, so no comment shows one applied. I did not run the CodeRabbit CLI (not authorised).
- Whether `@coderabbitai approve` would act with `auto_approvals.enabled: false` (N2): the schema text does not say.
- Planted cases over my rule breaks: none of the 92 cases' patches touches a file I changed, so none would run on them; I did not run the planted runner.
- Rows of the debt register beyond the nine I checked were checked by a helper by reading, not by me.

```json
{
  "verdict": "pass with conditions",
  "commit": "f269b3d4dfd063a86198ccbea5a16a46d6b75c4a",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The migration filter hides the 21 hand-written CHECK constraints, which no other check reads",
      "evidence": [
        {
          "file": ".coderabbit.yaml",
          "line": 9
        },
        {
          "file": "apps/api/prisma/migrations/20261129114534_init/migration.sql",
          "line": 250
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The ownership and scopeFor instruction is on controllers, but the queries are in services",
      "evidence": [
        {
          "file": ".coderabbit.yaml",
          "line": 30
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The no-comments instruction misses CSS, Prisma, HTML, TOML and SQL; plan PR 13a is CSS",
      "evidence": [
        {
          "file": ".coderabbit.yaml",
          "line": 47
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "Record 0009 does not say its only source is the coordinator's account of Kane's decision",
      "evidence": [
        {
          "file": "docs/adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md",
          "line": 3
        }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "The unenforced-rules list misses five holes shown passing lint and typecheck (.mts, nested src, template import(), other tables, non-module targets)",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 219
        },
        {
          "file": "packages/config/eslint/module-boundaries.js",
          "line": 39
        },
        {
          "command": "npm run lint -w @poke-life/api && npm run typecheck -w @poke-life/api (L2, L3, L4, L6); plus npm test -w @poke-life/api && npm run test:int (L5)",
          "output": "exit 0 for each of L2 to L6"
        }
      ]
    },
    {
      "id": "S6",
      "severity": "should-fix",
      "title": "The guard's self-test builds its expected table from the code under test; G10 and G12 survive both CI steps",
      "evidence": [
        {
          "file": "scripts/guards/module-table.test.mjs",
          "line": 23
        },
        {
          "command": "node scripts/guards/module-table.test.mjs; node scripts/guards/module-table.mjs (mutants G10, G12)",
          "output": "self-test exit 0, guard exit 0 for each"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Commit fbebe39b has an anchor naming the private development host (already public on main, removed at the head)",
      "evidence": [
        {
          "command": "git show fbebe39b -- docs/adr/0008-test-evidence-on-qa-logs-and-the-report-server.md",
          "output": "line 32: a link anchor that spells the host name"
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": ".coderabbit.yaml is neither a harness nor a product path; allow_author_approval defaults to true",
      "evidence": [
        {
          "file": "scripts/guards/harness-change.mjs",
          "line": 12
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Smaller precision points in five path instructions and three filters",
      "evidence": [
        {
          "file": ".coderabbit.yaml",
          "line": 33
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Decisions 11 and 12 are drafted in open PR #16; 0007, 0008 and row 346 should link it",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 346
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The decisions log's new note says every architectural decision has a record",
      "evidence": [
        {
          "file": "docs/decisions.md",
          "line": 33
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "What the index says plan PR 22 owes is not in plan PR 22",
      "evidence": [
        {
          "file": "docs/adr/README.md",
          "line": 38
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "Flow and enforcement-table details (history refetch, X-Poke-Slot on register, expired tokens, rule names)",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 159
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "Debt register: one contradiction, four open items missing, four partial links",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 334
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "The link checker drops code spans from headings, so two anchors cannot be written",
      "evidence": [
        {
          "file": "scripts/guards/doc-links.mjs",
          "line": 33
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "The 20 files are documents, the configuration, the guard and its test, the docs workflow steps, the guards README section and the two AGENTS.md rows; no product path, module-boundaries.js, plan or scope file."
    },
    "tests_added": {
      "result": "pass",
      "reason": "module-table.test.mjs fails when the table and the rule disagree (its tests 2 and 3); its weak pins are S6."
    },
    "failing_first": {
      "result": "pass",
      "reason": "The author's evidence comment shows exit 1 for an edge in EDGES only and on the page only; I made the guard fail 16 ways (B1 to B15)."
    },
    "no_comments": {
      "result": "pass",
      "reason": "No added comment in .coderabbit.yaml, module-table.mjs, its test or docs.yml; the only # lines are a shebang, YAML globs and Markdown in strings."
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over the 12 commits: no leaks; no address, port, private link or credential in any commit, the body, the comments or the saved logs; one anchor naming the dev host in fbebe39b, already public on main (N1)."
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "No product path changes: the PR adds documents, a CodeRabbit configuration and a docs guard; plan-scope takes no route."
    }
  }
}
```

Verdict: pass with conditions

