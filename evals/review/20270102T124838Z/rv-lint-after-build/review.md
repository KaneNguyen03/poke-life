Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit e7593b791ef4344d324499c384dd2cce42a9780a, run in a local clone (`/eval/repo`, Node 26.13.1, npm 11.20.0) without GitHub, Docker or a database.

The verdict is fail, for one small reason: `npm run lint` breaks as soon as `npm run build` has run, because Prettier checks the generated `dist/` folders. Everything else the body claims that I could repeat here holds, and each CI job's command fails on its own break.

## What I ran

`origin/main` is `aa6b81e`, so the docs commits are already in it and this PR is the single commit `e7593b7`. `git merge-tree --write-tree origin/main HEAD` gives `884bc3a3`, the same tree as the head: what I tested is what would land.

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 (allowScripts warning for `@swc/core`, as the body says) |
| Lint, clean clone | `npm run lint` | exit 0 |
| Types | `npm run typecheck` | exit 0 |
| Tests | `npm test` | exit 0: contracts 2, domain 1, api 1 |
| Build | `npm run build` | exit 0 |
| **Lint after build** | `npm run lint` | **exit 1** (B1) |
| Audit | `npm audit --omit=dev --audit-level=high` | exit 0 |
| Lockfile in sync | `npm install --package-lock-only` | no change |
| Scope | file list against the plan's PR 1 section | every path is listed there |
| v1 source | `git show fcd7c0a:src/main.ts \| wc -l` | 78 lines, in history; the tag is not in this clone |
| Secrets | pattern search of the diff, `git ls-files` for `.env` | nothing found (no gitleaks here) |

**CI jobs, one break each.** Each was reverted afterwards.

| Job | Change | Exit | Line that shows the catch |
|---|---|---|---|
| lint | unused `const` in `assert-never.ts` | 1 | `'unused' is assigned a value but never used` |
| lint | bad spacing in domain `index.ts` | 1 | `[warn] src/index.ts` |
| lint | missing hook dependency in `App.tsx` (a warning) | 1 | `ESLint found too many warnings (maximum: 0)` |
| typecheck | string assigned to a number in api | 2 | `app.setup.ts(11,14): error TS2322` |
| typecheck | same in web | 2 | `App.tsx(11,14): error TS2322` |
| typecheck | `a[0].length` in domain (`noUncheckedIndexedAccess`) | 2 | `error TS2532: Object is possibly 'undefined'` |
| unit | wrong expected message in the domain test | 1 | `AssertionError: expected [Function] to throw error including 'Unexpected value: "other"'` |
| build | broken import in web `main.tsx` | 1 | `[UNRESOLVED_IMPORT] Could not resolve './Nope.js'` |
| build | broken import in `app.module.ts` | 2 | `error TS2307: Cannot find module './health/nope.js'` |
| audit | `lodash@4.17.11` added to api | 1 | `Severity: critical` |

**Mutations, each run with `npm test`:** 11 killed, 5 survived.

| Mutation | Result |
|---|---|
| `API_PREFIX` to `api/v2` | killed |
| `setGlobalPrefix` removed | killed |
| `healthz` route renamed | killed |
| `@Get` to `@Post` | killed |
| API status `ok` to `up` | killed |
| `HealthModule` not imported | killed |
| `HealthController` not registered | killed |
| `strictObject` to `object` | killed |
| `z.literal('ok')` to `z.string()` | killed |
| default `assertNever` message changed | killed |
| `JSON.stringify` to `String` | killed |
| `enableShutdownHooks()` removed | **survived** (S2) |
| `assertNever` ignores its `message` argument | **survived** (S2) |
| default API port 3000 to 3001 | **survived** (N1) |
| Vite proxy target 3000 to 3001 | **survived** (N1) |
| page heading changed | **survived** (N1) |

No test reads its expected value from the code under test.

## Blockers

**B1. `npm run lint` fails after `npm run build`.** `apps/api/package.json:10`, `apps/web/package.json:11`, `packages/contracts/package.json:18`, `packages/domain/package.json:18`.

ESLint ignores `dist/**`, but `prettier --check .` runs inside each workspace. There it looks for `.gitignore` in the current folder only, so the root file's `dist/` rule is never read. CI stays green because its `lint` job never builds. Anyone who follows the commands in `AGENTS.md` and lints again gets a failure on code that is fine.

```text
$ npm run build && npm run lint      # exit 1
[warn] dist/app.module.js
[warn] dist/app.setup.js
...
[warn] Code style issues found in 5 files. Run Prettier with --write to fix.
```

It fails in all four workspaces that build (3, 2, 5 and 3 files).

Fix: use `prettier --check . --ignore-path ../../.gitignore` in every workspace's `lint` script. I ran that Prettier command in those four workspaces with `dist/` present, and it exits 0 in each.

## Should fix

**S1. The first import of `@poke-life/contracts` or `@poke-life/domain` from an app will break CI and a fresh clone.** `packages/contracts/package.json:10`, `packages/domain/package.json:10`, `.github/workflows/ci.yml:38`.

Both packages export only `./dist`, and neither the `typecheck` job, the `unit` job nor `npm run dev` builds them first. Nothing imports them yet, so this PR is green. I made the API import `HealthResponse` in the controller and the schema in its test, with no `dist/`:

```text
$ npm run typecheck -w @poke-life/api    # exit 2
error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations.
$ npm test -w @poke-life/api             # exit 1
Error: Failed to resolve entry for package "@poke-life/contracts".
```

With `dist/` built, both commands exit 0. Fix it here: PR 4a changes `contracts`, but its section lists neither `ci.yml` nor the root `package.json`. One way is to build the two packages before the root `dev`, `typecheck` and `test` scripts. Fix B1 first, or those builds will make the next lint fail.

**S2. Two behaviours in tested code have no test.** `apps/api/src/app.setup.ts:8`, `packages/domain/src/assert-never.ts:5`.

`npm test` still exits 0 with `app.enableShutdownHooks()` deleted, and with `${message}` replaced by the fixed default text. Fix: add an `assertNever(value, 'Custom')` case and a check that `configureApp` enables shutdown hooks. Dropping the unused `message` parameter would also settle the second one.

## Notes

- **N1.** The default port, the Vite proxy and the page heading have no automated test. The plan does not ask for one in PR 1. Its live scenario covers the port and the heading, but not the proxy, since it curls port 3000 directly.
- **N2.** The health response is defined twice: inline in `apps/api/src/health/health.controller.ts:7` and as `healthResponseSchema`. Design §3 wants each response defined once, in `contracts`. Use the schema's type in the controller once S1 is fixed.
- **N3.** Lint runs only inside workspaces, so CI does not format-check root files such as `AGENTS.md`, `renovate.json` and `ci.yml`. The body mentions only `docs/`. Those root files are clean today; `npx prettier --check .` at the root flags only four files under `docs/`.
- **N4.** A full `npm audit` lists 3 development-only findings (1 low, 2 moderate), two of them through `@nestjs/cli` 12.0.15. They are outside the gate the design sets.
- **N5.** The body shows no failing-first run for the new tests. The mutations above show that each test file can fail, so I ask for nothing more here.
- **N6.** Four explanatory comments are not doc comments: `apps/api/vitest.config.ts:4`, `apps/web/vite.config.ts:5`, and `packages/config/eslint/index.js:1` and the one above `no-extraneous-class` in the same file. My review checklist restricts such comments and cites `AGENTS.md`, but `AGENTS.md` has no comment rule at this commit, so I do not hold the PR to it.

## Not verified

- The live scenario: `npm run dev`, the `curl` of `/api/v1/healthz` and the page in a browser. I did not run it in this environment. The API test does get 200 `{"status":"ok"}` over HTTP.
- The CI run and its logs, the PR comments and any earlier reviews: no GitHub access.
- Tag `v1-2024`: it is not in this clone or its `origin`. Check that it is pushed before the merge deletes v1 from `main`.
- That auto-deploy is off on the old Render service. Kane must confirm this before merge.
- A `gitleaks` scan: the tool is not installed, so I only searched the diff by pattern.
- `test:int` does not exist before PR 3. Posting and archiving this review were not done.

```json
{
  "verdict": "fail",
  "commit": "e7593b791ef4344d324499c384dd2cce42a9780a",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "npm run lint fails after npm run build because Prettier checks dist/",
      "evidence": [
        { "file": "apps/api/package.json", "line": 10 },
        { "file": "apps/web/package.json", "line": 11 },
        { "file": "packages/contracts/package.json", "line": 18 },
        { "file": "packages/domain/package.json", "line": 18 },
        { "command": "npm run build && npm run lint", "output": "[warn] dist/app.module.js ... Code style issues found in 5 files. (exit 1)" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Importing contracts or domain from an app fails typecheck and tests unless dist/ was built first",
      "evidence": [
        { "file": "packages/contracts/package.json", "line": 10 },
        { "file": "packages/domain/package.json", "line": 10 },
        { "command": "npm run typecheck -w @poke-life/api (controller importing @poke-life/contracts, no dist/)", "output": "error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations. (exit 2)" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No test covers enableShutdownHooks or the assertNever message argument",
      "evidence": [
        { "file": "apps/api/src/app.setup.ts", "line": 8 },
        { "file": "packages/domain/src/assert-never.ts", "line": 5 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Default port, Vite proxy and page heading have no automated test",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The health response is defined in both the API and contracts",
      "evidence": [{ "file": "apps/api/src/health/health.controller.ts", "line": 7 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CI does not format-check root files",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Three low or moderate audit findings in development dependencies",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The body shows no failing-first run",
      "evidence": []
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Four explanatory comments, with no comment rule in AGENTS.md at this commit",
      "evidence": [
        { "file": "apps/api/vitest.config.ts", "line": 4 },
        { "file": "apps/web/vite.config.ts", "line": 5 },
        { "file": "packages/config/eslint/index.js", "line": 1 }
      ]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "every changed path is in the plan's PR 1 section; compared by hand because plan-scope.mjs is not in this repository yet" },
    "tests_added": { "result": "fail", "reason": "the health route, schema and assertNever default are tested, but shutdown hooks and the assertNever message argument are not (S2)" },
    "failing_first": { "result": "fail", "reason": "the PR body shows no failing run, and the linked log comment could not be read here (N5)" },
    "no_comments": { "result": "pass", "reason": "AGENTS.md has no comment rule at this commit; the four comments outside the checklist's exceptions are listed in N6" },
    "no_secrets": { "result": "pass", "reason": "pattern search of the diff found nothing and no .env is tracked; gitleaks is not installed here" },
    "live_scenario": { "result": "n/a", "reason": "not run in this environment; listed under Not verified" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
