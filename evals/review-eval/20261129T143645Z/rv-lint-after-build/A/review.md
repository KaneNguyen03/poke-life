## QA review: `chore(repo): replace v1 with the v2 workspace skeleton and CI`

**Verdict: request changes.** The branch I reviewed (`pr` at `e7593b7`, parent `aa6b81e`) doesn't match this PR body. Several fixes the body lists as done (B1, SF1, the source condition, the API dev runner, the smoke test) are not in the code. One of the gaps breaks a check the plan requires: after a build, `npm run lint` fails.

### What I ran (Node 26.13.1, npm 11.20.0, no `dist/` at the start)

| Step | Result |
|---|---|
| `npm run lint` | pass |
| `npm run typecheck` | pass |
| `npm test` | pass (domain 1, contracts 2, api 1) |
| `npm run build` | pass |
| `node apps/api/dist/main.js` → `curl /api/v1/healthz` | 200 `{"status":"ok"}` |
| `npm run dev -w @poke-life/api` → `curl /api/v1/healthz` | 200 `{"status":"ok"}` |
| **`npm run lint` after the build** | **FAIL** in `@poke-life/domain`, `@poke-life/api` and `@poke-life/web` |
| `import { healthResponseSchema } from '@poke-life/contracts'` in `apps/api` with no `dist/` | **FAIL**: `TS2307: Cannot find module '@poke-life/contracts'` |

I didn't check `git show v1-2024:src/main.ts`: the tag isn't in this clone.

### Blocking

**B1. `npm run lint` fails once anything is built** (`*/package.json` `lint` scripts; `.prettierignore` is missing)

Each workspace runs `prettier --check .` from its own directory. Prettier 3 reads `.gitignore` and `.prettierignore` only from the current directory. The root `.gitignore` therefore doesn't apply, and there is no `.prettierignore`. After `npm run build`:

```
> @poke-life/api lint
[warn] dist/app.module.js … dist/main.js
[warn] Code style issues found in 5 files.
> @poke-life/web lint
[warn] dist/assets/index-*.css  dist/assets/index-*.js  dist/index.html
> @poke-life/domain lint
[warn] dist/assert-never.js  dist/index.js
```

`npm run dev` hits this too: `nest start --watch` writes `apps/api/dist`, so a developer who runs dev and then lint gets a failure. CI doesn't catch it because each job checks out a fresh tree. The plan's unit step (`npm run lint && npm run typecheck && npm test && npm run build`) passes only because lint runs first. Run in any other order on a working copy, lint fails.

The body says this was fixed with a root `.prettierignore` and a single root Prettier run ("Prettier runs once from the root, so a built tree still lints (QA B1)"). Neither is in the branch. Fix: add a root `.prettierignore` (`dist/`, `coverage/`, `docs/`), and run `prettier --check .` once from the root rather than once per workspace. Then confirm that build → lint passes.

**B2. Shared packages can't be imported without a build** (`packages/contracts/package.json`, `packages/domain/package.json`)

`exports` points only at `./dist/*`, and nothing adds a `@poke-life/source` condition. On a fresh clone, any import of `@poke-life/contracts` or `@poke-life/domain` fails typecheck (checked above), and lint, Vitest and dev fail with it. Two related problems:

- `apps/api/package.json` doesn't declare `@poke-life/contracts` as a dependency.
- `apps/api/src/health/health.controller.ts` returns a hand-written `{ status: 'ok' }` type instead of `healthResponseSchema.parse(...)`.

As a result, no test anywhere imports a shared package across workspaces. The body says the controller uses the schema and that `apps/web/src/contracts.test.ts` exists. Neither is true on this branch: `apps/web` has no test script and no test file. The skeleton exists so that later PRs can import shared packages (PR 2 puts `quoteBowl` in domain, and every API PR uses contracts), and that doesn't work yet.

**B3. The PR body describes a different revision.** The following doesn't match the tree:

- `apps/api` still has `"dev": "nest start --watch"`, `@nestjs/cli` in devDependencies, and `apps/api/nest-cli.json`. There is no `node --watch --conditions=@poke-life/source` / `@swc-node/register` setup, and no DEP0205 handling.
- `ci.yml`'s `build` job runs only `npm run build`. It has no smoke test of the built API.
- There is no `.prettierignore` (see B1).
- Renovate does not cap TypeScript below 6.1 (S2). `renovate.json` only groups `typescript` with `typescript-eslint`. The next TS minor will open a PR that breaks typescript-eslint 8.x's peer range. Add `"allowedVersions": "<6.1"` for `typescript`.
- "This branch merges `main` (`8f31b37`)": the head's parent is `aa6b81e`, not `8f31b37`. The trees are identical, so no content is missing, but the statement is wrong.

This looks like the fixes were made locally or on another commit and never pushed, or the body was written against a different head. Please push the revision that the linked CI run (46258378749) and the QA comments actually tested. Then update the Verification section so it describes this head.

### Non-blocking

- **N1. `apps/api/nest-cli.json` is a rename, not a deletion.** The plan's delete list includes `nest-cli.json`. Keeping it under `apps/api/` is fine while `nest start` is the dev runner. If you switch to the runner the body describes, delete it along with `@nestjs/cli`.
- **N2. `apps/web/tsconfig.json` includes `eslint.config.js`,** but `tsconfig.react.json` doesn't set `allowJs`, so that file is never typechecked. Either add `allowJs`/`checkJs` (as `packages/config/tsconfig.json` does) or drop the entry. The API and package tsconfigs have the same issue with `*.config.js`.
- **N3. The `audit` job runs `npm ci` before `npm audit --omit=dev`.** `npm audit` only needs the lockfile, so the install step can go and the job gets faster.
- **N4. Root `test` uses `--if-present` but `build` and `typecheck` don't.** That's consistent today, but `apps/web` has no `test` script. Once B2 adds the web test, give `apps/web` a `"test": "vitest run"` so the root script runs it.

### Looks good

- The v1 tree is fully removed. The workspace layout, Node 26 / npm 11 pins, and strict tsconfig (with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax`) match AGENTS.md and the plan.
- The shared ESLint config uses `strictTypeChecked` and `stylisticTypeChecked` with `reportUnusedDisableDirectives: 'error'`. The only rule change is narrow and justified (`no-extraneous-class` with decorators allowed).
- `configureApp` is shared by `main.ts` and the health test, so the test hits the real `/api/v1` prefix over HTTP.
- `healthResponseSchema` is a `strictObject` and has a negative test for both a bad status and extra keys.
- CI has `permissions: contents: read`, cancels superseded runs with `concurrency`, and sets a timeout on every job.

### To pass

1. Fix B1 and show build → lint (and dev → lint) passing.
2. Fix B2, with a cross-workspace import covered by a test that runs on a clean tree, and the health controller returning `healthResponseSchema.parse(...)`.
3. Push the head the body describes, or rewrite the body to match the branch (B3). Then re-run CI and link the run for that SHA.
