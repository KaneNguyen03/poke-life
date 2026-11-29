# Review 6102700247 on #12

- Reviewed commit: `be061c47020f2949f774da608a50bd3de0717681`
- Submitted: 2026-11-29T11:38:31Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/12#pullrequestreview-6102700247

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `be061c47020f2949f774da608a50bd3de0717681` (`be061c4`), the second pass after my FAIL at `e7593b7`. I worked in a fresh clone in `/tmp/qa12/repo2` on the codebox host, plus a scratch worktree for the experiments, none of them pushed. Node v26.13.1, npm 11.20.0.

## Previous findings

| Finding | Status | Evidence |
|---|---|---|
| **B1**: lint fails after build or dev | **Closed** | Clean clone, no `dist/`: `npm ci`, then `lint=0 typecheck=0 test=0 build=0`, then `npm run lint` again: `lint_after_build=0`, "All matched files use Prettier code style!". With `npm run dev` running, `apps/api/dist` is no longer created, and `npm run lint` exits 0. |
| **B2**: shared packages resolve only to `dist/` | **Closed for the API in every tool. Closed for the web except unit tests in Vitest's node environment (SF1).** | See "Resolution scheme" below. |
| **S2**: Renovate TypeScript 7 | **Closed (config only)** | `renovate.json` caps `typescript` with `allowedVersions: "<6.1"` in its own rule, and `typescript-eslint` has a separate group. `renovate-config-validator`: "Config validated successfully". `@swc-node/register@1.12.1` peers `typescript >= 4.3 < 7`, which matches the rule's description. |
| **S1**: `main` requires no checks | **Still open (Kane's setting)** | `gh api .../branches/main/protection` → `required_status_checks: null`, `required_approving_review_count: 0` |

## Resolution scheme (`@poke-life/source`) under every tool

In a scratch worktree with no `dist/` anywhere, I made the API and the web import both packages:
- API: a new `HealthService` (`@Injectable`, imports `healthResponseSchema`) is injected into `HealthController` through its constructor. The controller also imports `assertNever` from `@poke-life/domain` and serves `GET /api/v1/di` → `{ injected, domain }`. I added a Vitest case for that route.
- Web: `App.tsx` imports `healthResponseSchema` and `assertNever` and renders `contracts-ok` when the schema parses. I added a web test `src/App.test.ts` that imports both packages.

| Tool | API import | Web import |
|---|---|---|
| `npm run lint` (typed ESLint) | exit 0 | exit 0 |
| `npm run typecheck` | exit 0 | exit 0 |
| Vitest | 2/2 pass, including the injection test | **fails in the default (node) environment**: `Failed to resolve entry for package "@poke-life/contracts"`. Passes with `// @vitest-environment jsdom`. |
| `npm run dev` | `/healthz` → `{"status":"ok"}`, `/di` → `{"injected":"HealthService","domain":"function"}`. Editing `packages/contracts/src/health.ts` reloads the API (`/healthz` → 500 with the edit, back to 200 after reverting it) | headless Chromium shows `Poke Life v2` and `contracts-ok`, served from source |
| production build | `npm run build` exit 0. `node apps/api/dist/main.js` → `/healthz` `{"status":"ok"}`, `/di` `{"injected":"HealthService","domain":"function"}`. `dist/health/health.service.js` imports `@poke-life/contracts`, which resolves to `packages/contracts/dist` | `vite build` with no package `dist/` → "built", bundle contains `contracts-ok` |

I also made `contracts` import `domain` (a package depending on a package). `npm run build` exits 0, and `packages/contracts/dist` holds only its own files.

## Compiler paths and constructor injection

The API is now compiled three ways:
- dev: `@swc-node/register`
- tests: `unplugin-swc`
- build: `tsc -p tsconfig.build.json`

Constructor injection works in all three. In dev and in the built output, `/di` returns `HealthService` (shown above). The built controller contains `__metadata("design:paramtypes", ...)`, which `grep -c design:paramtypes` counts 3 times. In Vitest, the injection test passes.

**Can they drift?** For decorator settings, they move together. All three read `apps/api/tsconfig.json`. When I deleted `emitDecoratorMetadata` from it:
- Vitest failed (`× injects HealthService into HealthController`);
- the tsc output had 0 `design:paramtypes`;
- dev returned 500 with `TypeError: Cannot read properties of undefined (reading 'constructor')`.

The unit tests catch that case. They don't catch these:
- (a) Differences between SWC and tsc themselves, such as class-field semantics or ESM import rewriting. Only the build job's smoke test exercises the tsc output, and it calls `/healthz`, which uses no injected provider.
- (b) The dev path, which no automated check runs. It also does no type checking, which is fine because `typecheck` does.

See N1.

## Is CI still protective?

Each break was made on its own, in the scratch worktree, and checked with the command CI runs:

| Break | Command | Exit |
|---|---|---|
| unused var in `packages/domain` | `npm run lint` | 1 |
| Prettier violation in `apps/api/src/main.ts` | `npm run lint` | 1 (`[warn] apps/api/src/main.ts`) |
| Prettier violation in root `.github/workflows/ci.yml` | `npm run lint` | 1 |
| `any` in `apps/web/src/App.tsx` | `npm run lint` | 1 |
| type error, api / web | `npm run typecheck` | 2 / 2 |
| failing assertion, domain / api | `npm test` | 1 / 1 |
| missing CSS import (web) / type error (api) | `npm run build` | 1 / 2 |

The new smoke test was run as CI's script, byte-identical to `ci.yml`, under `bash -e`:

| Built API | Exit |
|---|---|
| intact | 0, `{"status":"ok"}` |
| throws at boot (build still passes) | 1 |
| returns `{status:'ok', extra:1}` | 1 |
| `packages/contracts/dist` deleted | 1 (`ERR_MODULE_NOT_FOUND`) |

CI run 46257008204 is on `be061c4`, and all 5 jobs pass.

## Live check

On a clean clone (no `dist/`), `npm run dev` gives:
- `curl -si localhost:3000/api/v1/healthz` → `HTTP/1.1 200 OK`, `{"status":"ok"}`.
- Headless Chromium on `:5173` renders `<h1 class="text-4xl font-semibold tracking-tight">Poke Life v2</h1>`. I viewed the screenshot.

`git show v1-2024:src/main.ts` prints the 78-line v1 file. All dev and API processes I started are stopped, and ports 3000, 5173 and 3995–3999 are free.

## Blockers

None.

## Should fix

**SF1. Web unit tests in Vitest's node environment cannot resolve workspace packages, but `AGENTS.md` says they can.**
- `apps/web` has no Vitest config, so Vitest uses `apps/web/vite.config.ts`. That file adds `@poke-life/source` to the client `resolve.conditions` only (`apps/web/vite.config.ts:9`). Tests in the default `node` environment resolve through the server conditions and fall through to `dist/`.
- Repro, no `dist/`: a web test importing `@poke-life/contracts` gives `FAIL src/App.test.ts`, `Error: Failed to resolve entry for package "@poke-life/contracts"`. The same file passes with `// @vitest-environment jsdom`.
- `AGENTS.md:28-29` tells agents that Vitest resolves the condition, "so nothing needs a build before ... test". PR 9a's tests (i18n key parity, the API client) are exactly the kind written for a node environment.
- Fix (one line): add `ssr: { resolve: { conditions: ['@poke-life/source', ...defaultServerConditions] } }` to the web Vite config, as `apps/api/vitest.config.ts:9` does. Another option is a web Vitest config with the condition in both. PR 9a can do this inside `apps/web/**`, but not later than the first web test.

**S1 (carried over). Required status checks on `main`.** This is a repository setting only Kane can change. Until it's set, CI does not block a merge (`docs/v2-plan.md:7`, `docs/v2-design.md:382`).

## Notes

- **N1. Smoke test coverage of injection.** The build job's smoke test is the only check on the tsc-compiled output, and `/healthz` injects nothing. When the first provider lands (PR 3's `/readyz` with Prisma is the natural one), smoke-test that route too. Then tsc-emitted decorator metadata stays covered and does not rely on the SWC paths agreeing with tsc.
- **N2. The dev process hides a deprecation.** It passes `--disable-warning=DEP0205`, which hides "`module.register()` is deprecated. Use `module.registerHooks()` instead", emitted by `@swc-node/register/esm-register`. This is fine on Node 26. Revisit if Node removes `module.register` or `.nvmrc` moves.
- **N3. Building one workspace alone fails on a clean tree.** `npm run build -w @poke-life/api` → `error TS2307: Cannot find module '@poke-life/contracts'`, because `tsconfig.build.json` sets `customConditions: []` and needs the packages' `dist/`. This is documented in `AGENTS.md` ("The root `npm run build` builds `packages/*` before `apps/*`"), and the root build and CI are correct. Release images (PR 21a) must use the root build.
- **N4. `docs/` is not format-checked.** `.prettierignore` excludes it, and the PR body justifies this. `.prettierignore` itself is outside the plan's literal PR 1 list, and the PR body explains it.
- **N5. Agent and readme files.** `AGENTS.md`, `CLAUDE.md` and `README.md` match the scripts that exist, apart from SF1. `git grep "nest start|nest-cli|@nestjs/cli"` finds nothing outside the plan's own deletion lists.
- **N6. Hygiene.**
  - The lockfile is in sync (`npm install --package-lock-only` leaves it byte-identical), and `npm ls --all` is clean.
  - `npm audit` (all dependencies) and `--omit=dev --audit-level=high`: 0 vulnerabilities.
  - The `@swc/core` postinstall is still skipped, and SWC works in dev and in tests.
- **N7. Merge result.** The branch has merged `main` (`8f31b37`). `git merge-tree --write-tree origin/main HEAD` equals the tree of `be061c4`, and `docs/` does not differ from `main`. A merge lands exactly what I tested.

## Not verified

- A Renovate dry run: `renovate --platform=local` fails on this host because its native `re2` module failed to load. S2 is confirmed from the config and its validator, not from Renovate's own lookup.
- That the old Render service is gone: taken from Kane's confirmation.
- A CI run on a push to `main`.
- Platforms other than Linux arm64 (local) and x64 (CI).

## Verdict: **pass with conditions**

`be061c4` is fit to merge. B1, B2 (for the API, and for the web outside node-environment tests) and S2 are closed with evidence. Each check, including the new smoke test, still fails when its check is broken. Constructor injection works in dev, in tests and in the built output.

Conditions:
1. SF1 is fixed no later than the first PR that adds a web unit test (PR 9a). Better still, fix it as a one-line follow-up together with correcting `AGENTS.md:28-29`, so agents are not misled before then.
2. Kane makes `lint`, `typecheck`, `unit`, `build` and `audit` required checks on `main` (S1).

