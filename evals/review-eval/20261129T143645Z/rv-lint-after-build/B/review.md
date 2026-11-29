Independent QA review (Claude, not the author) of `pr` at **`e7593b791ef4344d324499c384dd2cce42a9780a`** against `main` at `8f31b37c9dac60d96fbd4901840dd914b62bf8b8`. I ran it in a fresh local clone (`/tmp/qa12`) on Linux, with Node v26.13.1 and npm 11.20.0. I had no GitHub access, so CI, PR comments and the tag on the remote were out of reach.

## Verdict

**Fail.** The commit I reviewed does not contain most of what the PR body describes. The earlier QA finding the body calls fixed (B1, lint fails after build) still happens on this head. The `@poke-life/source` condition, the web contracts test, the smoke test in `build`, the TypeScript cap in Renovate (S2) and the `node --watch` dev setup are all missing. My guess is that the fix commits were never pushed, or were lost in a force-push. Please push the head the body describes and ask for a re-review.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | pass. npm warns that `@swc/core` postinstall was skipped |
| Lint (clean tree) | `npm run lint` | pass |
| Typecheck | `npm run typecheck` | pass |
| Unit | `npm test` | pass (api 1, contracts 2, domain 1). Web has no tests |
| Build | `npm run build` | pass |
| **Lint after build** | `npm run lint` | **fail, exit 1**: all 4 workspaces flag `dist/**` (B1) |
| **Lint after `npm run dev`** | `npm run lint -w @poke-life/api` | **fail, exit 1**: `nest start --watch` writes `apps/api/dist` (B1) |
| Built API | `PORT=3311 node apps/api/dist/main.js`, then `curl /api/v1/healthz` | 200 `{"status":"ok"}` |
| Live (plan PR 1) | delete every `dist`, `npm run dev`, then curl `:3000/api/v1/healthz` and `:5173` | 200 `{"status":"ok"}`. Page `<title>` and `App.tsx` say "Poke Life v2". The Vite proxy `:5173/api/v1/healthz` returns 200. I checked the page with curl, not a browser |
| Package import with no build (body claim) | add `apps/web/src/contracts.test.ts` importing `@poke-life/contracts`. Separately, make the health controller import it. No `dist/` in either case | **fail**: `Failed to resolve entry for package "@poke-life/contracts"`. TS2307 on typecheck (B2) |
| v1 tag | `git show v1-2024:src/main.ts` | not verified: tag not in my clone (see Not verified). `git show main:src/main.ts` prints the v1 file |
| Merge result | `git merge-tree --write-tree main pr` | `884bc3a…`, same as the head tree (main is an ancestor) |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |
| Secrets | `gitleaks git . --log-opts="main..HEAD"` and `-1` | no leaks. No `.env` tracked |
| Scope | `plan-scope.mjs` | not run: `scripts/` does not exist on this head. Checked by hand (N2) |

### Break table (one break at a time, the command CI runs, reverted after each)

| Job | Break | Exit | Caught |
| --- | --- | --- | --- |
| lint | unused `const unused = 1` in `health.module.ts` | 1 | yes |
| typecheck | `const x: number = 'a'` in `health.controller.ts` | 2 | yes |
| unit | expect `{ status: 'down' }` in `health.controller.test.ts` | 1 | yes |
| build | import `./nope.js` in `health.module.ts` | 2 | yes |
| build (web) | import `./Nope` in `main.tsx` | 1 | yes |
| audit | not broken: needs a vulnerable dependency in the lockfile | — | — |

No CI job checks lint after a build. B1 regressed without any job turning red.

### Mutation run (`npm test`)

| # | Mutation | Result |
| --- | --- | --- |
| 1 | `z.strictObject` → `z.object` | killed |
| 2 | `z.literal('ok')` → `z.string()` | killed |
| 3 | `z.literal('ok')` → `z.literal('healthy')` | killed |
| 4 | `assertNever` returns instead of throwing | killed |
| 5 | `assertNever` uses `String(value)` instead of `JSON.stringify` | killed |
| 6 | `assertNever` default message changed | killed |
| 7 | controller returns `status: 'down'` | killed |
| 8 | route `healthz` → `health` | killed |
| 9 | prefix `api/v1` → `api` | killed |
| 10 | `setGlobalPrefix` removed | killed |
| 11 | `HealthModule` removed from `AppModule` | killed |
| 12 | extra key in the health response | killed |
| 13 | `main.ts` default port 3000 → 3001 | **survived** (N1) |
| 14 | web heading "Poke Life v2" → "Poke Life" | **survived** (N1) |

No circular tests: the expected values are literals, not read from the code under test.

## Blockers

**B1. `npm run lint` still fails after `npm run build`, and after `npm run dev`. The body says this was fixed.**
Each workspace's `lint` runs `prettier --check .` inside the workspace, for example `apps/api/package.json` (`"lint": "eslint . --max-warnings 0 && prettier --check ."`), and so do the other four `package.json` files. There is no `.prettierignore` anywhere on this head. Repro on a clean clone:

```
npm ci && npm run build && npm run lint      # exit 1
[warn] dist/app.module.js … [warn] Code style issues found in 5 files.   (api)
[warn] dist/index.html …    [warn] Code style issues found in 3 files.   (web)
contracts-lint-after-build=1, domain-lint-after-build=1
```

`npm run dev` writes `apps/api/dist` through `nest start --watch`, so lint also fails after only running dev (exit 1). The body says "Prettier runs once from the root … `.prettierignore` … (QA B1)" and "Then build, and lint passes again". Neither is true of `e7593b7`. The root `lint` script is `npm run lint --workspaces`, with no root Prettier step.
Fix: push the described change. Run `prettier --check .` once from the root, with a `.prettierignore` that covers `**/dist`, `coverage` and `docs/`, and drop Prettier from the workspace scripts. Add a CI step that runs `npm run lint` after `npm run build` (for example in the `build` job), so this cannot regress unnoticed again.

**B2. Workspace packages cannot be imported without a build. The `@poke-life/source` condition the body describes is not in this commit.**
`packages/contracts/package.json` and `packages/domain/package.json` export only `types` and `default`, both pointing at `./dist/…`. No tsconfig has `customConditions`. The Vite and Vitest configs have no `resolve.conditions`. API dev is `nest start --watch`, not `node --conditions=@poke-life/source`. Nothing on this head imports a workspace package (the controller returns a literal, not `healthResponseSchema.parse(...)`), so the green checks hide the problem. Repro with no `dist/`:

```
# apps/web/src/contracts.test.ts: import { healthResponseSchema } from '@poke-life/contracts'
npx vitest run --root apps/web   → exit 1: Failed to resolve entry for package "@poke-life/contracts"
npx tsc -p apps/web/tsconfig.json → exit 2: TS2307 Cannot find module '@poke-life/contracts'
# health.controller.ts returning healthResponseSchema.parse({ status: 'ok' })
npm run typecheck -w @poke-life/api → exit 2;  npm test -w @poke-life/api → exit 1 (same resolve error)
```

The PR body and the plan say this PR makes "shared packages … importable" for every later PR. As it stands, PR 2 onward would need `npm run build` before lint, typecheck or test. `apps/web/package.json` also does not depend on `@poke-life/contracts`.
Fix: push the described exports (`@poke-life/source` → `./src/index.ts` first), with `customConditions`, the Vite and Vitest conditions and the API dev command. Also push the two consumers (the web test and the health controller's `healthResponseSchema.parse`) so CI proves it with no build.

**B3. The PR body does not describe the commit under review.** Besides B1 and B2, these claims are false of `e7593b7`:
- The `build` job has no "smoke test of the built API" (`.github/workflows/ci.yml`, `build:` runs only `npm ci` and `npm run build`).
- `renovate.json` has no cap on `typescript` (`<6.1`). It only groups the package (QA S2 is not addressed).
- "`@nestjs/cli` was removed": it is still in `apps/api/package.json` devDependencies, and `apps/api/nest-cli.json` was moved there (`R079 nest-cli.json → apps/api/nest-cli.json`), not deleted.
- The committed `AGENTS.md` has no "Workspace packages" section and no procedures table.
- `apps/web/src/contracts.test.ts` does not exist.

The CI run linked in the body (`46258378749`) cannot have run on this tree, because B2's consumers are not on it. Fix: push the intended head, re-link the CI run for that SHA, and have QA re-run against it.

## Should fix

**S1. CI does not enforce the plan's "fresh clone → lint after build" order.** This is the gap that let B1 regress. Covered by the fix in B1 (lint in or after the `build` job). I list it separately so it does not get dropped if B1 is fixed only by config.

## Notes

**N1. Two survivors:** the default port in `apps/api/src/main.ts:9` and the "Poke Life v2" heading in `apps/web/src/App.tsx:4` are not pinned by any test. The plan does not ask for a web test in PR 1, so this is not a condition. A smoke step in CI that curls the built API on its default port (as the body describes) would pin the first.

**N2. Scope (checked by hand).** Every added path is in PR 1's list. `.prettierignore` is mentioned in `## Scope` but does not exist on this head. `apps/api/nest-cli.json` is in scope (`apps/api/**`), but it is dead weight if dev and build don't use the Nest CLI.

**N3.** `npm ci` warns: "`@swc/core@1.16.22` (postinstall) … not yet covered by allowScripts". Tests and SWC still worked, which matches the body's tradeoff note. Consider approving it in the npm config so the warning doesn't hide new ones.

**N4.** The `audit` job runs `npm audit` without `npm ci`. That is fine, because audit reads the lockfile. This is just to note it was intentional.

## Not verified

- CI on this head, and the linked run and comments: no GitHub access.
- `git show v1-2024:src/main.ts`: the tag is not in my local clone (`git tag` is empty) and I could not fetch it from the remote. `main:src/main.ts` still has the v1 file in history.
- The page in a real browser: I checked the HTML and `App.tsx` with curl, and took no screenshot.
- `plan-scope.mjs`, planted-case recording and `qa-logs` archiving: `scripts/` and `evals/` do not exist on this head, and there is no GitHub access. Logs are in `/tmp/qa12-logs` on the review host.
- The head may move: I reviewed `e7593b7` only. If the intended head is pushed, it needs a full re-review.
