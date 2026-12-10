# Review 6289388506 on #55

- Reviewed commit: `f03f7435338ee733c809a8baf44eef4640f9bdc5`
- Submitted: 2026-12-10T22:22:55Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/55#pullrequestreview-6289388506

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit f03f7435338ee733c809a8baf44eef4640f9bdc5, run in a scratch clone of that head merged with `main` (`ad4f252`, a fast-forward) on the shared development host.

**Verdict: pass with conditions.** Every check passes at this head, five of my six earlier Should-fix items are closed, and the sixth is closed for the four mutants I named. One new mutant of the same kind survives both CI steps: the guard can stop checking which modules `src/common` may import, and nothing notices (S7). The rest are Notes. The most useful: CodeRabbit paused itself on this PR and did not review the last two commits, and one of those commits briefly made `.coderabbit.yaml` unparseable.

The head did not move while I worked (`f03f743` at the start and the end), and `f269b3d` is its ancestor (`git merge-base --is-ancestor` exit 0), so nothing was force-pushed. Logs: [pr/55/f03f743/review-20261210T221923Z](https://github.com/KaneNguyen03/poke-life/tree/c407e75a979aae167bdcdd8d6e77c5f4e3d76601/pr/55/f03f743/review-20261210T221923Z). I worked alone this round, with no helper agents.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: config 22, contracts 11, domain 191 (lines 100 %), `dev-env` 18, API 116, web 238 |
| Build, then lint again | `npm run build && npm run lint` | exit 0, exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Doc links self-test, doc links | `node scripts/guards/doc-links.test.mjs`, `node scripts/guards/doc-links.mjs --list` | exit 0 (15/15), exit 0 (34 files, 185 links) |
| Module table self-test, guard | `node scripts/guards/module-table.test.mjs`, `node scripts/guards/module-table.mjs` | exit 0 (9/9), exit 0 (15 rows) |
| Scope, title, harness files | `plan-scope.mjs --pr 55`, `pr-title.mjs --pr 55`, `harness-change.mjs --pr 55` | exit 0 ("Route: none needed"), exit 0, exit 0 (the same 5 files) |
| Prettier on the changed files | `npx --no-install prettier --check $(git diff --name-only origin/main...HEAD)` | exit 0 |
| Secrets | `gitleaks git . --redact --log-opts=origin/main..HEAD`, with and without `-c .gitleaks.toml` | exit 0, 23 commits scanned, no leaks |
| Private details | my scan of every added line of the 11 new commits, the body, the answer comment and the 51 files of `qa-logs` `pr/55/6c0fb66/` | one match, already public on `main` (N16) |
| CodeRabbit schema | `schema.v2.json` (sha256 `6e5cbfff…85a0c0`, unchanged), `jsonschema` `Draft202012Validator`, script outside the repository | `.coderabbit.yaml` VALID; `allow_author_approval: "no"`, `allow_author_aproval:` and `mode: block` refused, exit 1 each |
| The config at each fix commit | the same script on `947f41c`, `6c0fb66`, `2e7e9d5`, `f03f743` | VALID, VALID, **does not parse**, VALID (N13) |
| Scope against `main` | `git diff --name-only origin/main...HEAD` | the same 20 files; no product path, plan, scope file or `module-boundaries.js` |
| Decisions log | `git diff --numstat origin/main...HEAD -- docs/decisions.md`; `cmp` of lines 1-29 with `main` | 6 added, 0 deleted; identical |
| CI on the head | `gh pr checks 55` | 20 pass; `review-verdict` and `CodeRabbit` skipping (N12) |

### Earlier findings, each with its own failing sequence

| # | Then | Now | Evidence |
| --- | --- | --- | --- |
| S1 | migration SQL filtered out | **closed** | `.coderabbit.yaml` has no migration filter; the instruction at `:33-35` matches the 2 migrations (`20261129114534_init`, `20261129194343_sandboxes`), cites design §5.3 "SQL `CHECK` constraints", whose list includes the future `chat_messages` rule, and asks only for what is in the repository. One side effect: N11 |
| S2 | ownership on controllers | **closed** | the bullet is now under `apps/api/src/modules/**` (`:21`) with `scopeFor(actor, 'read')` or `'write'`, the real signature (`demo/scope.ts:9`); the controller instruction says "It holds no query of its own" (`:32`), true of all 11 controllers |
| S3 | comment glob missed CSS | **closed** | `:50` matches 325 files, among them `apps/web/src/app/theme.css`, `apps/api/prisma/schema.prisma`, `apps/web/index.html`, `.gitleaks.toml` and both migrations |
| S4 | 0009 without its source | **closed** | `0009:4-6` says "Kane's decision of 4 December 2026, as relayed by the coordinator", written nowhere else, no log row, design still says Vercel; the index row says the same. Its still-to-change list matches `git grep -i vercel` exactly: design `:677`, `:679`, `:697`, `:707`, plan `:634`, `:639`, `plan-scope.json:346`; the two it leaves (design `:693`, `:755`) are about other sites, and `docs/v1-inventory.md:13` is v1's history |
| S5 | five holes missing | **closed**, with small inaccuracies left in the new text (N14) | gaps 15-19 and the widened gap 5 are rows; my own reproductions below |
| S6 | self-test unpinned | **closed for G2, G6, G10, G12**; a sibling survives (S7) | log `41`: all four now `KILLED` |

### Mutants of `module-table.mjs` against the new self-test (9 tests)

| # | Mutant | Self-test | Guard on the real page |
| --- | --- | --- | --- |
| G2 | extra-row check removed | killed | 0 |
| G6 | `Built on main` always `yes` | killed | 1 |
| G10 | only the first four cells compared | killed | 0 |
| G12 | `src/common`'s domain cell hard-coded `no` | killed | 0 |
| H1 | `src/common`'s edge cell hard-coded `none` | **survived** | **0** |
| H2 | `Kind` always `product` | **survived** | 1 |
| H3 | infrastructure rows listed after the product rows | killed | 1 |
| H4 | `src/common`'s `Built on main` hard-coded `yes` | **survived** | 0 (no effect while `src/common` exists) |
| H5 | module edges probed with an import of the module's root | killed | 1 |
| H6 | the header compared by length only | killed | 0 |

H2 is caught by CI's second step; H4 changes nothing on this repository; H1 is S7.

### Breaking the table (the guard on a copy of the head)

| Break | Guard | Self-test |
| --- | --- | --- |
| `stats: ['demo', 'orders']` in `EDGES` only | exit 1, ``FAIL `stats`: … the lint rule says … `demo`, `orders` `` | 0 |
| the same edge on the page only | exit 1, ``FAIL `stats`: …`` | 0 |
| `chat` added to `DOMAIN_USERS` only | exit 1, ``FAIL `chat`: …`` | 1 (the literal rows pin `chat`) |
| the rule stops refusing `src/common` imports of modules | exit 1, ``FAIL `src/common`: … the lint rule says … `config`, `prisma`, … `ai` `` | 1 |

### The new gaps, reproduced in forms of my own

Each change on `f03f743` in the scratch clone, never pushed, one at a time.

| Gap | My change | Command | Exit |
| --- | --- | --- | --- |
| 15 | a `.cts` file in `modules/catalog` imports `OrdersService` | `npm run lint -w @poke-life/api && npm run typecheck -w @poke-life/api` | 0 |
| 15 | the same in a `.tsx` file | same | 0 |
| control | the same import in a `.ts` file | same | 1, `Module "catalog" may not import module "orders" (design §6.6)  poke/module-boundaries` |
| 17 | `payments.service.ts` exports ``() => import(`../demo/scope.js`)`` (payments to demo is not an edge) | same | 0 |
| control | the same `import()` with a quoted path | same | 1, `Module "payments" may not import module "demo" (design §6.6)  poke/module-boundaries` |
| 19 | `packages/contracts/src/common.ts` imports `type { Stats } from 'node:fs'` | lint, typecheck, test and build of `@poke-life/contracts` | 0 (each of the four) |
| 18, from `src/common` | `apps/api/src/common/docs-bridge.ts` imports `UNPREFIXED_ROUTES` from `'../openapi/openapi.routes.js'` | lint and typecheck of the API | 0 |

Each new row (`docs/architecture.md:240-244`) names the change that slips through and why, and no more. Gap 15 says `.mts`, `.cts` or `.tsx`, and I showed the other two forms. The two narrowed layer rows match the rule's code: the boundary block covers `src/modules/**/*.ts` and `src/common/**/*.ts` only (`packages/config/eslint/index.js:34`), and the rule judges a string specifier that starts with `.` or names `@poke-life/domain` (`module-boundaries.js:90-100`). One form is not on the list: `src/common` importing `openapi` passes too (the last row), and the `src/common` layer row does not name gap 18 (N14).

### What the fixes added, read as new

I read every changed line of the 11 files.

- **`.coderabbit.yaml`:** each new or changed instruction is true on `main`.
  - The table-ownership bullet (`:20`) holds: a search for create, update, upsert and delete calls finds every module writing only its own models, except `orders` writing `Payment`, which the bullet names. `demo` creates its guests through `UsersService.createSandboxGuests` (`demo.service.ts:66`, `users.service.ts:59`).
  - The `apps/api/src/**` instruction (`:22-24`) holds too. `app.setup.ts` imports only `config` and `openapi`, `health` only `prisma` and `common`, `openapi` only `http` and `common`.
  - The domain glob (`:36`) now leaves out `tsconfig*.json` and `vitest.config.ts`, and lets test files import vitest and fast-check.
  - The test instruction cites §12 and the guards README's `harness-change` row, which records "tests that read their limits from the code under test".
  - `allow_author_approval: false` (`:4-5`) is a key the schema knows. Its documentation: "Allow pull request authors to use top-level `@coderabbitai approve` and `@coderabbitai resolve` commands … The pull request's branch configuration cannot re-enable this permission." No key approves, dismisses, resolves or blocks: `auto_approvals.enabled` stays false, the custom check is `warning`, and no status key is set.
- **Records and the index:**
  - 0001 now credits decision 1 with the rebuild and decision 7 with the layout. 0007 and 0008 point decisions 11 and 12 at open #16, whose `docs/decisions.md` drafts exactly those two rows.
  - 0008's "Kane asked that the log of every test be kept" is `docs/process/agent-pipeline.md:118`.
  - "Adding a record" no longer asks for a log edit, and forbids inventing a number. The PR 22 section says these items are not in the plan.
  - Nothing is presented as Kane's that he did not decide.
- **`docs/decisions.md`:** 6 lines added after line 29, entries 1 to 17 and "Open" byte for byte as on `main`. The note now claims only what the index shows.
- **Architecture page:** the flow, rule and debt corrections match the code I checked: `Clock` re-exported by `auth/clock.ts` and bound in `access-tokens.module.ts:16,22`, register's `X-Poke-Slot`, refresh-only expiry, `order.watch` unused by the web, the rule name, the Vite build. What is left is in N14.

## Blockers

None.

## Should fix

**S7. The guard can stop checking `src/common`'s imports, and neither CI step notices.** `scripts/guards/module-table.test.mjs:53-84` pins the `src/common` row as the literal `['`src/common`', 'shared ports', 'yes', 'none', 'no']` and adds a behavioural test for its domain cell (`commonMayUseDomain`), but none for its edge cell. Mutant H1 replaces `list(names.filter((to) => probe(rule, common, `../modules/${to}/x.js`)))` (`module-table.mjs:51`) with `'none'`. The self-test then exits 0 and so does the guard on the real page. A rule change that lets `src/common` import modules (my last break: the guard as it is fails it, exit 1) would then pass unseen. This is the same gap S6 named, in the next cell. Fix: a test like `commonMayUseDomain` that makes the rule `return` instead of reporting `messageId: 'common'`, and expects exactly one problem, on the `src/common` row, whose rule side lists the modules.

## Notes

**N10. Earlier Notes.** N1 is left as the author says: the head is clean, and a squash merge keeps `fbebe39b` out of `main`. N2's other half, adding `.coderabbit.yaml` to `HARNESS`, is queued for the next harness PR. N3 to N8 are closed, and I checked each against the files they name. N9 is left, as agreed.

**N11. The comment rule now flags the comments Prisma writes in every migration.** S1 made CodeRabbit read `migration.sql`, and S3, on my suggestion, put `sql` in the comment glob (`.coderabbit.yaml:50`). Prisma writes `-- CreateTable`, `-- CreateIndex` and `-- AddForeignKey` headers into every migration it generates: the two on `main` have 49 such lines (`grep -cE '^-- (Create|AddForeignKey|AlterTable)'`: 41 and 8). `6c0fb66` added the sentence "A comment a generator writes (Prisma's `-- CreateTable` in migration SQL) is not the author's". `2e7e9d5` removed it on purpose ("The comment rule keeps only the owner's keep list, with no generator exception"). So plan PR 17's migration will draw a comment on each header. Whether generated SQL comments count under `AGENTS.md`'s rule is Kane's to say. If they do not, restore that sentence. If they do, the builder of PR 17 strips them.

**N12. CodeRabbit paused itself on this PR, so its last two commits were not reviewed.** Its comment 7598526617 (19:53) says: "CodeRabbit paused automatic reviews for this PR after reaching the reviewed commit limit. Later commits may go unreviewed". Its last review is 6287168547 on `6c0fb66`, and its check on `f03f743` is `skipping`. The answer's "CodeRabbit on the new heads loaded the file, its debt check passed" holds for `6c0fb66`. Every later PR inherits the default `reviews.auto_review.auto_pause_after_reviewed_commits: 5`, and this PR reached the limit in its second fix round. Then only `@coderabbitai resume`, a GitHub write no agent may make unasked, brings CodeRabbit back. Fix, here or in the next harness PR: `auto_pause_after_reviewed_commits: 0`, or say in the review skill that a paused CodeRabbit is not a review.

**N13. One commit of this PR left `.coderabbit.yaml` unparseable, and no check would have said so.** At `2e7e9d5`, line 52 ends "…in the pull request or the docs.  pre_merge_checks:": the key was joined to the comment rule. PyYAML stops with "expected <block end>, but found '?'" at line 53. `f03f743` restores it. CodeRabbit drops a file that fails to parse and falls back to its defaults, with only a warning in its summary (its documentation, "Configuration file"). Nothing in CI reads the file. Suggest that the harness PR that adds it to `HARNESS` also validates it against the published schema.

**N14. Small inaccuracies in the new text.**
- `:200`: "Module edges … Does not see: Gaps 1 to 4 below" should now read 1 to 4 and 15 to 18.
- `:73`: the `src/common` row lists gaps 3, 15, 16 and 17 as its limits. `src/common` importing `../openapi/openapi.routes.js` passes lint and typecheck too (my reproduction, exit 0), so gap 18 belongs in that list.
- `:180-183`: "On login, refresh and logout the server … refuses a role that does not match it". Logout checks no role (`auth.service.ts:137-143`); login and refresh do (`:114`, `:218`).
- `:230`: gap 5's rule "A module writes only the tables it owns (§6.6)" leaves out the exception the page itself describes at `:268-270`: `orders` writes `Payment`, which §6.6 gives to `payments`.
- `.coderabbit.yaml:18`: the list of forms lint misses names gaps 2, 3, 15 and 17, but not 16 (a nested `src`) or 18 (a target outside `modules/`).

**N15. The author's claim about S6 was true as written, and S7 is beyond it.** The answer listed G10, G12, G6 and G2 as killed, and they are. The body's "S1–S6 … fixed" is fair for the findings as I stated them.

**N16. One saved log echoes the host name that `main` already shows.** `qa-logs` `pr/55/6c0fb66/fix-20261210T195303Z/final/w-doc-links.log:238` prints the link checker's `ok` line for the `docs/quality/README.md` anchor that names the development host. That is the heading on `main` (`docs/quality/README.md:165`, debt row "A heading and a link in the quality README name the private development host"). Nothing new is disclosed. My logs redact it. No address, port, private link or credential appears in the 11 commits, the body, the answer or the saved logs.

### Scope and gates

- **Diff against `main`:** the same 20 files as before, 1,204 insertions, 0 deletions: documents, the configuration, the guard and its test, the `docs.yml` steps, the guards README and the two `AGENTS.md` rows.
- **Label:** `harness` still applies.
- **Body:** 34 lines with the six fixed headings in order. Its figures match: ten path instructions, 19 gaps, nine self-tests, decisions 14 to 17.
- **CI on `f03f743`:** every job passed, `e2e` included. The `e2e` failure on `6c0fb66` was a dependency install on the runner image, before any test.

## Not verified

- **How CodeRabbit applies the new instructions:** it is paused here (N12), and I may not run its CLI.
- **The integration and end-to-end suites on this head:** I did not run them locally. The 11 commits change no product path, CI's `api` and `e2e` jobs passed on `f03f743`, and I ran both last round on `f269b3d`, whose code is the same.
- **Planted cases over my reproductions:** none of the 92 cases patches a file I changed.

```json
{
  "verdict": "pass with conditions",
  "commit": "f03f7435338ee733c809a8baf44eef4640f9bdc5",
  "findings": [
    {
      "id": "S7",
      "severity": "should-fix",
      "title": "The guard's self-test does not catch a guard that stops checking src/common's imports (mutant H1 passes both CI steps)",
      "evidence": [
        {
          "file": "scripts/guards/module-table.test.mjs",
          "line": 53
        },
        {
          "file": "scripts/guards/module-table.mjs",
          "line": 51
        },
        {
          "command": "node scripts/guards/module-table.test.mjs; node scripts/guards/module-table.mjs (module-table.mjs:51 replaced by 'none')",
          "output": "self-test exit 0, guard exit 0"
        }
      ]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "Earlier Notes: N1 and N9 left as agreed, N2 half queued, N3 to N8 closed",
      "evidence": []
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "The comment rule now covers migration SQL, so Prisma's generated headers will be flagged; the generator exception was removed in 2e7e9d5",
      "evidence": [
        {
          "file": ".coderabbit.yaml",
          "line": 50
        }
      ]
    },
    {
      "id": "N12",
      "severity": "note",
      "title": "CodeRabbit paused on this PR after its reviewed-commit limit; the last two commits were not reviewed, and later PRs inherit the default",
      "evidence": [
        {
          "link": "https://github.com/KaneNguyen03/poke-life/pull/55#issuecomment-7598526617"
        }
      ]
    },
    {
      "id": "N13",
      "severity": "note",
      "title": "Commit 2e7e9d5 left .coderabbit.yaml unparseable; no CI step parses the file",
      "evidence": [
        {
          "command": "git show 2e7e9d5b:.coderabbit.yaml | python3 validate (yaml.safe_load)",
          "output": "expected <block end>, but found '?' at line 53"
        }
      ]
    },
    {
      "id": "N14",
      "severity": "note",
      "title": "Small inaccuracies in the new text: stale gap range, the src/common row, logout and roles, gap 5 exception, the bot list of lint misses",
      "evidence": [
        {
          "file": "docs/architecture.md",
          "line": 200
        }
      ]
    },
    {
      "id": "N15",
      "severity": "note",
      "title": "The author's S6 claim holds for the mutants named; S7 is beyond it",
      "evidence": []
    },
    {
      "id": "N16",
      "severity": "note",
      "title": "One saved log echoes the development host's name that main already shows; nothing new disclosed",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 165
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "The same 20 files against main: documents, the configuration, the guard and its test, the docs workflow steps, the guards README and the two AGENTS.md rows; no product path, plan, scope file or module-boundaries.js; f269b3d is an ancestor."
    },
    "tests_added": {
      "result": "pass",
      "reason": "module-table.test.mjs (9 tests) fails when the table and the rule disagree, now also for DOMAIN_USERS and for src/common domain use; the edge cell of src/common is S7."
    },
    "failing_first": {
      "result": "pass",
      "reason": "The author's answer shows G10, G12, G6 and G2 surviving before and killed after; I killed all four myself and made the guard fail on four table breaks."
    },
    "no_comments": {
      "result": "pass",
      "reason": "No added comment in .coderabbit.yaml, module-table.mjs, its test or docs.yml; the only # lines are a shebang, YAML globs and strings."
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: no leaks; no address, port, private link or credential in the 11 new commits, the body, the answer or the saved logs; one saved log echoes a host name main already shows (N16)."
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "No product path changes: documents, the CodeRabbit configuration and a docs guard; plan-scope takes no route."
    }
  }
}
```

Verdict: pass with conditions

