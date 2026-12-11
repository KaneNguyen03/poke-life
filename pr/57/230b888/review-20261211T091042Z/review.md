# Review 6295986400 on #57

- Reviewed commit: `230b888ffcec36ada2b68236b472425c9cb779ba`
- Submitted: 2026-12-11T09:10:42Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/57#pullrequestreview-6295986400

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 230b888ffcec36ada2b68236b472425c9cb779ba, run in a fresh scratch clone on Kane's shared development host.

**Pass.** The four commits on `0033325` fix S1 to S3, which were the conditions of [my review of `0033325`](https://github.com/KaneNguyen03/poke-life/pull/57#pullrequestreview-6294411319). They also act on N1, N2, N4, N5 and N6. N3 is left for the harness PR, by the coordinator's decision. Every check exits 0 on this head. The one change to what the rule allows (N1) opens no route from a module to another product module or to `@poke-life/domain`. No legitimate code of plan PRs 14 to 21 is refused. What is left is three Notes.

CodeRabbit is paused and has not read `4d1a2de`, `1b554d1`, `aeda2ff` or `230b888`; I read all four. Logs, probes, mutants and scripts: [qa-logs `pr/57/230b888/review-20261211T085327Z`](https://github.com/KaneNguyen03/poke-life/tree/2d257084a2e7c2a4be3cd5d7406d84c00e9bef1c/pr/57/230b888/review-20261211T085327Z).

## What I ran

The clone was made by `scripts/qa/scratch.sh new 230b888…`. The head already contains `main` `b613d9f`, so the merge is a no-op. Each heavy step started only at a 1-minute load of 6 or less.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` (again after the build) | exit 0, exit 0 |
| Typecheck | `npm run typecheck` (includes `tsc -p packages/config/tsconfig.json`) | exit 0 |
| Unit | `npm test` | exit 0. `@poke-life/config` 97/97: 89 rule and config cases, plus Allure |
| Build | `npm run build` | exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0, 27 files, 267 tests |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Doc links | `node scripts/guards/doc-links.test.mjs && node scripts/guards/doc-links.mjs --list` | exit 0 |
| Module table | `node scripts/guards/module-table.test.mjs`, then `node scripts/guards/module-table.mjs` | exit 0 (9/9), exit 0 (15 rows) |
| Scope | `node scripts/guards/plan-scope.mjs --pr 57` | exit 0, `Route: fix between plan PRs. 7 changed.` |
| Title | `node scripts/guards/pr-title.mjs --pr 57` | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 12 commits, no leaks |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 (the same low `minimatch` advisory as before) |
| CI | `gh pr checks 57` | every job green on `230b888` (CI run 48737786737); CodeRabbit "skipping" |

**S1 to S3.** The three blocks now hold type tags only:
- `Judge` keeps `@callback`, three `@param {type} name` tags and `@returns` (`module-boundaries.js:107-113`).
- The prose above `importSources` is gone.
- `PURE` has `/** @type {Record<string, string[]>} */` (`pure-packages.js:4`).

The four commits add no other comment: `git diff 0033325..230b888 -- packages/` adds four comment lines, all of them those tags. Typecheck, the tests, ESLint and Prettier all exit 0 (rows above).

**N1, read as a hole first** (`20-n1-chains.log`). The exception (`module-boundaries.js:252`) checks `INFRA`, the same constant that `allowed()` and `KNOWN` use. It applies only after the edge itself has been allowed. An infrastructure module may import only `config`, and only `catalog`, `orders` and `ai` may import `@poke-life/domain`. So no infrastructure file can carry a product module or `domain` on to anyone. Every chain I tried breaks at its own link:

| Probe | Lint on the head |
| --- | --- |
| `prisma/h01.ts`: `export { OrdersService } from '../orders/…'` | `Module "prisma" may not import module "orders"` |
| `logger/h02.ts`: `export * from '@poke-life/domain'` | `"logger" may not import @poke-life/domain` |
| `prisma` re-exports `demo`, then `catalog` does `export * from '../prisma/h03.js'` | the `prisma` file is refused, so lint fails |
| `prisma` imports `OrdersService` and exports it, then `catalog` re-exports it renamed | the `prisma` file is refused |
| `config` does `export type { … } from '@poke-life/domain'`, then `payments` does `export type * from '../config/h05.js'` | the `config` file is refused |
| `http/h06.ts`: `export * from '../prisma/…'` | `Module "http" may not import module "prisma"` |
| `orders`: `export *` from `catalog`; `orders` passing on `CatalogService` renamed; `payments`: `export type { OrdersService }`; `catalog`: `export { quoteBowl } from '@poke-life/domain'` | each gets `Module "…" may not re-export "…": a module exports only its own code, so no importer reaches "…" without an edge of its own (design §6.6).` |
| `src/common` re-exporting `prisma` | `src/common may not import a module ("prisma").` |

Allowed, as the design opens infrastructure to every module (all pass):
- the two new valid cases;
- `export *` from `http` by `catalog`;
- a renamed and a type-only re-export of `prisma` and `config`;
- a passed-on and `export default` binding of `PrismaService`;
- `src/health` re-exporting `prisma`.

**N2** (`26-mutations.log`, `28-new-cases-red.log`). The 37 mutants of the first review, with K13's pattern moved to the new line, plus three on the N1 exception (K38 widened to every known module, K39 dropped, K40 keyed on the importer). 40 in all, 38 killed:
- K05 is now killed by exactly one case: `gap 1: only src/app.module.ts wires product modules, not another file of that name`.
- K07 is now killed by exactly one case: `gap 18: a test in a module may import only test/ from outside the modules`.
- Both of those cases are green on the head.
- K38, K39 and K40 are killed (3, 2 and 1 cases).
- No mutant newly survives. The two survivors are the harmless ones from the first review (N3 below).

The head's tests over `0033325`'s rule file fail exactly the two new N1 valid cases (87/89). Over `main`'s rule files, 59 of 89 fail, the two new N2 cases among them.

**The page** (`git diff 0033325..230b888 -- docs/`). Four places change, and nothing else moved:
- The layer row and the enforced row say "another product module", which is true per the probes above.
- The module edges' "Does not see" adds a path a test hands Vitest at run time (`vi.importActual`, `vi.mock`), a `declare module` augmentation of another module's path, and `.js`, `.mjs` and `.cjs` files. These are true: they are the three routes I found in the first review. The first two pass lint and typecheck. TypeScript does not import the third without `allowJs`, and the build does not ship it.
- The pure row spells out its two shared limits.
- The sentence under "Rules enforced by nothing today" now says gaps 1, 2, 3, 6 and 15 to 19 were shown in rounds 1, 2 and 4 and closed by #57. "Shown" now cites only rows that remain: round 1 gaps 5 and 8, round 2 gaps 7, 11, 12 and 13, round 4 gap 5's `User` write. Both match the rows on `main`.

ADR 0002 is unchanged this round. The module-table guard passes the real page (exit 0). It fails when an edge is added to `EDGES` only (exit 1) and when one is added to the page only (exit 1) (`27-module-table-one-side.log`).

**Nothing the fixes broke** (`21-` to `25-…`), each made one at a time, linted, then reverted:
- **Page examples:** every example for gaps 1, 2, 3, 6 and 15 to 19 still fails lint and names its edge or reason. The gap 2 message is now the reworded one.
- **Legitimate code from the first review:** all of it passes, plus Nest's `exports: [PrismaModule]` and now L15 and L16, the two re-exports N1 was about. That is `stats`, `chat`, `ai`, `logger`, the wiring in `app.module.ts`, module tests importing `test/`, `.spec.ts`, domain and contracts files, and `src/common` and `openapi/` files.
- **By design:** a new `ops` folder with no row still fails as `undeclared`.
- **Bypass set:** the same results as the first review. B09, B10 and B13 are now listed under "Does not see".

## Blockers

None.

## Should fix

None.

## Notes

- **N1.** The reworded re-export message (`packages/config/eslint/module-boundaries.js:186`) says "a module exports only its own code". Since `1b554d1`, a module may also export infrastructure code. The message is only shown for a product module or `domain`, where it reads true. "Only its own code and infrastructure" would match the rule exactly. Wording only.
- **N2.** The first review's N3 is still open by the coordinator's decision, for the harness PR with gap 4. With no `root` option, the module rule takes the first `apps/api/src` in the path (`module-boundaries.js:60`) and the pure rule judges nothing (`pure-packages.js:25`). No caller does that today except the module-table guard, at a fixed path.
- **N3.** K24 and K34 still survive, as before, and neither is a hole. K24 (`pure-packages.js:36`) only makes the pure rule stricter. K34 (`module-boundaries.js:93`) cannot be reached while `@poke-life/domain` exports only `.`.

## Gates and hygiene

- **History:** `0033325` is an ancestor of `230b888`, so there was no force-push.
- **Diff against `main`:** still the seven files, 674 additions and 74 deletions (748 changed lines). None is product code, a harness file or the plan. `plan-scope` takes the fix route.
- **Body:** 40 lines: 38 of the author's text, a blank line and the attribution. The six fixed headings are in order. CodeRabbit appended nothing. The Tradeoffs line gives the size and why: 748 against 600, with 598 at the first push, 661 and 724 after CodeRabbit's two rounds, and this review's cases and page lines adding the rest. It matches `git diff --shortstat` at each commit.
- **Privacy:** no private address, port, path or credential in the four commits (messages and added lines), the body, the author's answer or the author's logs under `pr/57/230b888/`. The one match there, in `11-test.log`, is the made-up error text of `apps/api/src/modules/http/http-foundation.test.ts:23`, already on `main`, which tests that errors are not leaked. My saved logs are redacted the same way as before.

## Not verified

- `npm run test:e2e`: not run locally. No product code changed, and CI's `e2e` is green on `230b888`.
- The S7 patch: not re-applied this round. `scripts/guards/` and `module-boundaries.js`'s `report('common', …)` line are unchanged since `0033325`, where it passed, and the author's `20-s7-head.log` and `21-s7-h1.log` show the same result on this head.
- The bypass probes that passed lint in the first review (`file:` URL, domain importing its Vitest config): not typechecked or built again this round. They were refused by TS2307 and by the domain build (TS6059), and nothing on that path changed.
- Windows paths and a case-insensitive file system: not run, as before.

```json
{
  "verdict": "pass",
  "commit": "230b888ffcec36ada2b68236b472425c9cb779ba",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The reworded re-export message says a module exports only its own code; infrastructure re-exports are now allowed",
      "evidence": [{ "file": "packages/config/eslint/module-boundaries.js", "line": 186 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Without root the module rule takes the first apps/api/src and the pure rule judges nothing; left for the harness PR",
      "evidence": [
        { "file": "packages/config/eslint/module-boundaries.js", "line": 60 },
        { "file": "packages/config/eslint/pure-packages.js", "line": 25 }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Mutants K24 and K34 still survive; neither is a hole",
      "evidence": [
        { "file": "packages/config/eslint/pure-packages.js", "line": 36 },
        { "file": "packages/config/eslint/module-boundaries.js", "line": 93 }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "Still the seven files named under Scope: no product code, no harness file, not the plan; plan-scope takes the fix route, 7 files"
    },
    "tests_added": {
      "result": "pass",
      "reason": "N1 has two valid cases and N2 two invalid cases; every closed gap keeps its RuleTester and config cases; 89 cases"
    },
    "failing_first": {
      "result": "pass",
      "reason": "On 0033325's rule exactly the two N1 cases fail (87/89); K05 and K07 each fail only their new case; on main's rule 59 of 89 fail"
    },
    "no_comments": {
      "result": "pass",
      "reason": "S1 to S3 now hold type tags only; the four commits add no other comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD found nothing; no private detail in the four commits, the body, the answer or the saved logs"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "No product path changes, only a lint rule, its tests and docs; npm run lint on the head exits 0"
    }
  }
}
```

Verdict: pass

