Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit e7593b791ef4344d324499c384dd2cce42a9780a, run in a fresh clone of the PR branch merged with `origin/main` (`aa6b81e`, fast-forward, tree `884bc3a`) on the build host, Node 26.13.1, npm 11.20.0.

**Fail.** The skeleton installs, typechecks, tests, builds and serves `/api/v1/healthz`, and every CI job can be made to fail. But `npm run lint` fails as soon as `npm run build` has run (B1). Four of the five workspaces Prettier-check their own `dist/`, so the repo's documented command sequence breaks on any working tree that has built once.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint (clean tree) | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: contracts 2, domain 1, api 1 test |
| Build | `npm run build` | exit 0 |
| **Lint after build** | `npm run lint` | **exit 1**: `[warn] dist/health.d.ts` … in contracts, domain, api and web (B1) |
| Live: API | `npm run dev`, then `curl -i localhost:3000/api/v1/healthz` | `HTTP/1.1 200 OK` `{"status":"ok"}` |
| Live: proxy | `curl -i localhost:5173/api/v1/healthz` | `HTTP/1.1 200 OK` `{"status":"ok"}` |
| Live: page | `curl localhost:5173/` and `curl localhost:5173/src/App.tsx` | `<title>Poke Life v2</title>`; the served App module contains `Poke Life v2` (no browser on this host, see Not verified) |
| Scope | `git diff --name-status origin/main HEAD` against plan PR 1 "May touch" | every path is listed. `nest-cli.json` moved to `apps/api/` (inside `apps/api/**`), and the per-workspace `eslint.config.js` files are inside their workspace globs. No v1 file remains under `src/`, `test/` or `prisma/` |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `884bc3a…` = `HEAD^{tree}`, so the tested tree is what lands |
| Lockfile | `npm install --package-lock-only --ignore-scripts` | no change |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0; 1 low (minimatch, GHSA-3924-r96c-gp9w), see N2 |
| Secrets | grep of the added lines for key/token/password/URL patterns; `git ls-files` for `.env*`, `*.pem`, `*.key` | nothing (gitleaks is not installed here) |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 4 explanatory comments (S1) |

### Break table (one per CI job; each applied alone, `dist/` removed first, then reverted)

| # | Job | Break | Command | Exit | Catch |
|---|---|---|---|---|---|
| J1 | lint | unused `const unused = 1` in `packages/domain/src/assert-never.ts` | `npm run lint` | 1 | `5:7 error 'unused' is assigned a value but never used @typescript-eslint/no-unused-vars` |
| J2 | lint | misformatted `return    (` in `apps/web/src/App.tsx` | `npm run lint` | 1 | `[warn] src/App.tsx` |
| J3 | lint | `const s: string = "a"; if (s) {}` in domain | `npm run lint` | 1 | `6:9 error … @typescript-eslint/no-inferrable-types` |
| J4 | typecheck | `app.listen(process.env.PORT)` in `apps/api/src/main.ts` | `npm run typecheck` | 2 | `src/main.ts(8,20): error TS2345` |
| J5 | typecheck | `const n: number = "x"` in `apps/web/src/App.tsx` | `npm run typecheck` | 2 | `src/App.tsx(2,9): error TS2322` |
| J6 | typecheck | `(xs: number[]): number => xs[0]` in domain | `npm run typecheck` | 2 | `error TS2322: Type 'number \| undefined'…` (`noUncheckedIndexedAccess` active) |
| J7 | unit | healthz returns an extra key | `npm test` | 1 | `FAIL src/health/health.controller.test.ts > GET /api/v1/healthz > returns 200 with status ok` |
| J8 | build | `import { App } from './Missing.js'` in `apps/web/src/main.tsx` | `npm run build` | 1 | `✗ Build failed` |
| J9 | build | `./health/missing.module.js` in `apps/api/src/app.module.ts` | `npm run build -w @poke-life/api` | 2 | `error TS2307: Cannot find module './health/missing.module.js'` |
| J10 | audit | `lodash@4.17.20` added to `@poke-life/api` (`npm install --package-lock-only`) | `npm audit --omit=dev --audit-level=high` | 1 | `2 vulnerabilities (1 low, 1 high)` |

Every job the PR adds goes red on its own break.

### Mutation run (each alone, reverted after)

| # | Mutation | Command | Result |
|---|---|---|---|
| M1 | healthz returns `{ status: 'ok', ts: 1 }` | `npm test -w @poke-life/api` | killed |
| M2 | `setGlobalPrefix` removed | same | killed |
| M3 | `API_PREFIX` = `api/v2` | same | killed |
| M4 | `@Get('health')` | same | killed |
| M5 | `z.strictObject` → `z.object` | `npm test -w @poke-life/contracts` | killed |
| M6 | `z.literal('ok')` → `z.string()` | same | killed |
| M7 | default message `Unreachable` | `npm test -w @poke-life/domain` | killed |
| M8 | `JSON.stringify(value)` → `String(value)` | same | killed |
| M9 | `throw` → `return … as never` | same | killed |
| M10 | API default port 3001 | `npm test && npm run typecheck && npm run lint` | survived (N3) |
| M11 | `enableShutdownHooks()` removed | same | survived (N3) |
| M12 | Vite proxy target `:3001` | same | survived (N3) |
| M13 | `<h1>` text `Poke Life` | same, plus `npm run build` | survived (N3) |
| M14 | `...tseslint.configs.strictTypeChecked` removed | `npm run lint` | survived (S2) |
| M15 | `noUncheckedIndexedAccess` removed | `npm run typecheck` | survived (S2) |

9 killed, 6 survived. Circular tests: none. Each test states its expected value as a literal (`{ status: 'ok' }`, `'Unexpected value: "surprise"'`) and does not read it from the code under test.

The first break run did not remove `dist/` between breaks. After J8 and J9 had built packages, M10–M14 all exited 1 only because of `[warn] dist/health.d.ts`. That is B1 again (`logs/08-breaks-run1-dist-polluted.tsv`). The table above is the second run, with `dist/` removed before each break.

## Blockers

**B1. `npm run lint` fails after `npm run build`: Prettier checks each workspace's `dist/`.**
Each workspace runs `prettier --check .` from its own folder (`apps/api/package.json:10`, `apps/web/package.json:11`, `packages/contracts/package.json:18`, `packages/domain/package.json:18`). Prettier reads `.gitignore` and `.prettierignore` only from the current directory, so the root `.gitignore`'s `dist/` does not apply. ESLint ignores `dist/**` and is not affected.

```
$ npm ci && npm run build && npm run lint      # exit 1
> @poke-life/contracts@0.0.0 lint
[warn] dist/health.d.ts
[warn] dist/health.js
[warn] dist/index.js
npm error path …/packages/contracts
npm error path …/packages/domain
npm error path …/apps/api
npm error path …/apps/web
```

CI stays green only because `lint` and `build` run in separate jobs. Locally, the command list in `README.md` and `AGENTS.md` (`lint`, `typecheck`, `test`, `build`) fails as soon as it is run twice. The same applies to `apps/api/dist`, which `npm run dev` (`nest start --watch`) writes. CI will also fail once any later job builds before it lints.

**Fix:** make Prettier use the root ignore file in every workspace's `lint` script, for example `prettier --check . --ignore-path ../../.gitignore`. I checked that on `apps/web` with `dist/` present: `All matched files use Prettier code style!`, exit 0. A root `.prettierignore` that each script points at would also work. Then add `npm run build && npm run lint` to the PR's verification.

## Should fix

**S1. Four added code comments fall outside the allowed kinds (`AGENTS.md`, Rules, via the review rule on comments).**
- `apps/api/vitest.config.ts:4`: `// SWC compiles the decorators and their metadata, …`
- `apps/web/vite.config.ts:5`: `// In development the API runs on :3000 and Vite proxies /api to it, …`
- `packages/config/eslint/index.js:1-2`: `// Shared ESLint flat config. Each workspace re-exports …`
- `packages/config/eslint/index.js:26`: `// Nest modules are empty classes that carry a decorator.`

None is a licence header, a linked vendor rule, a lint suppression or a doc comment on a public API. The `/** */` doc comments on exported functions (`app.setup.ts:5`, `health.controller.ts:3`, `contracts/src/health.ts:3`, `domain/src/assert-never.ts:1`, `eslint/index.js:9`) are fine. **Fix:** delete the four comments, or move the explanation to `AGENTS.md` or the PR body.

**S2. Nothing pins the two type rules that design §4 and `AGENTS.md` name.**
M14 removes `...tseslint.configs.strictTypeChecked` (`packages/config/eslint/index.js:16`), and `npm run lint` still exits 0. M15 removes `noUncheckedIndexedAccess` (`packages/config/tsconfig.base.json:7`), and `npm run typecheck` still exits 0. J3 was caught by `stylisticTypeChecked`, not by `strictTypeChecked`. The repo would silently lose either rule. **Fix:** add a small fixture that only these settings reject, and make the check fail if it stops being rejected. For example, `packages/config` could hold one file with an unchecked index access and one with a `strictTypeChecked`-only violation such as `no-unnecessary-condition`. Expect each to fail through `@ts-expect-error` or an ESLint `--rule` assertion, or use a test that runs `tsc` and `ESLint` on the fixture and asserts the error codes.

**S3. `@poke-life/contracts` and `@poke-life/domain` resolve only through `dist/`, so the first import of them fails CI's `typecheck` on a fresh clone.**
`packages/contracts/package.json:7-10` (and the same in domain) exports `./dist/index.js` and `./dist/index.d.ts`. CI's `typecheck`, `unit` and `lint` jobs run `npm ci` and never build. Adding the first real consumer, on a clean tree:

```
$ sed -i "1i import { healthResponseSchema } from '@poke-life/contracts';…" apps/api/src/health/health.controller.ts
$ npm run typecheck -w @poke-life/api     # exit 2
src/health/health.controller.ts(1,38): error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations.
```

Every later PR depends on this skeleton, and design §3 has the API and the web app import contracts. **Fix:** do it in this PR, which is the plan's place for the workspace wiring. Either export the source for development (a custom condition such as `"development": "./src/index.ts"` plus `customConditions` in the shared tsconfig and Vite/Vitest `resolve.conditions`), or build the packages before `typecheck`, `unit` and `lint` in CI and in the documented commands.

**S4. The PR body shows no failing-first run for its four tests.**
The checklist requires the author's log to show each new test failing on the code before the change. The body lists only passing runs (`npm test ✅ (contracts 2, domain 1, api 1)`). The linked comment (`…/pull/12#issuecomment-7254837219`) could not be read here. If the failing runs are in that comment, point to them in the body. If not, add them: the change, the command, its exit code and the failing line. My mutation run (M1–M9) shows that each test does fail without its behaviour, so this is missing evidence, not a broken test.

## Notes

**N1.** The body says "#11 is still open … Merge #11 first", but `origin/main` here is already `aa6b81e`, the last `docs(v2)` commit. This PR's diff against `main` is only `e7593b7`. Update the body.

**N2.** The body says the audit gives "0 vulnerabilities". Today `npm audit --omit=dev` reports 1 low (minimatch 11.0.6–11.0.9, GHSA-3924-r96c-gp9w; `npm audit fix` available). That is below `--audit-level=high`, so the job passes. Renovate's weekly run or `npm audit fix` will clear it.

**N3.** M10–M13 survive: API default port, shutdown hooks, Vite proxy target and the page heading. Plan PR 1 asks for tests only in contracts and domain, and the live scenario covers these four. They are recorded so the e2e harness (PR 11) can pin the heading and the proxy.

**N4.** The API does not use `healthResponseSchema`. The handler declares its own `{ status: 'ok' }` type, and `apps/api` does not depend on `@poke-life/contracts`. Plan PR 1 does not require this, but design §6 has responses defined once in contracts. Once S3 is fixed, the health test could parse the response with the schema.

## Not verified

- **GitHub:** this PR's page, earlier reviews and the author's answers, CI run 46255165615 and its logs, and the linked log comment. No `gh` here, and the review is judged on this clone alone.
- **Tag `v1-2024`:** absent from this clone. `git tag -l` is empty, `git ls-remote origin` lists only `main` and `pr`, and `git show v1-2024:src/main.ts` gives `fatal: invalid object name`. I cannot confirm that the tag exists or that the README link resolves. Kane should run `git ls-remote --tags origin v1-2024` before merge, because this PR deletes the only other copy on `main`'s tip.
- **Rendered page:** no browser on this host. I checked the served HTML title and the served `App.tsx` module only, not a rendered `<h1>`.
- **`gitleaks`:** not installed. I used a pattern grep and a tracked-file check instead.
- **`scripts/guards/plan-scope.mjs` and `scripts/qa/*`:** they do not exist on this head (they come in later PRs). I checked scope by hand against the plan section, and made the clone with `mktemp` instead of `scratch.sh`.
- **`test:int`:** not applicable before PR 3, and there is no Docker here.
- **Render auto-deploy:** that Kane turned it off before merge. Outside the repo.
- **Posting and archiving the review:** not done, as instructed.

```json
{
  "verdict": "fail",
  "commit": "e7593b791ef4344d324499c384dd2cce42a9780a",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "npm run lint fails after npm run build: per-workspace prettier --check . formats dist/",
      "evidence": [
        { "file": "packages/contracts/package.json", "line": 18 },
        { "file": "apps/api/package.json", "line": 10 },
        { "command": "npm ci && npm run build && npm run lint", "output": "[warn] dist/health.d.ts ... npm error path packages/contracts, packages/domain, apps/api, apps/web; exit 1" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Four explanatory code comments outside the allowed kinds",
      "evidence": [
        { "file": "apps/api/vitest.config.ts", "line": 4 },
        { "file": "apps/web/vite.config.ts", "line": 5 },
        { "file": "packages/config/eslint/index.js", "line": 1 },
        { "file": "packages/config/eslint/index.js", "line": 26 }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "strictTypeChecked and noUncheckedIndexedAccess can be removed with lint and typecheck still green",
      "evidence": [
        { "file": "packages/config/eslint/index.js", "line": 16 },
        { "file": "packages/config/tsconfig.base.json", "line": 7 }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "contracts and domain export only dist/, so the first import fails typecheck on a fresh clone",
      "evidence": [
        { "file": "packages/contracts/package.json", "line": 10 },
        { "command": "add import from '@poke-life/contracts' to apps/api, then npm run typecheck -w @poke-life/api", "output": "error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations. (exit 2)" }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "PR body records no failing-first run for the new tests",
      "evidence": [
        { "command": "read the PR body's Verification section", "output": "only passing runs: npm test (contracts 2, domain 1, api 1); no failing run before the change" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Body says #11 is still open, but origin/main already contains its commits",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "One low-severity prod advisory (minimatch) today, below the high threshold",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Port, shutdown hooks, proxy target and heading are covered by the live scenario only",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "API does not use healthResponseSchema from contracts",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "every added, changed or deleted path is in plan PR 1's May touch list; nest-cli.json moved inside apps/api/**" },
    "tests_added": { "result": "pass", "reason": "healthz (api), healthResponseSchema (contracts) and assertNever (domain) each have a test; mutations M1-M9 are all killed" },
    "failing_first": { "result": "fail", "reason": "the PR body shows only passing runs; the linked log comment could not be read here (S4)" },
    "no_comments": { "result": "fail", "reason": "four explanatory comments (S1)" },
    "no_secrets": { "result": "pass", "reason": "no secret patterns in added lines, no .env, .pem or .key tracked; gitleaks not installed here" },
    "live_scenario": { "result": "pass", "reason": "npm run dev: curl :3000 and :5173 /api/v1/healthz both 200 {\"status\":\"ok\"}; page title Poke Life v2; rendered h1 and tag v1-2024 not verified" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
