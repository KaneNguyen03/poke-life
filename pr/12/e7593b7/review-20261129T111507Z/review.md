# Review 6102622980 on #12

- Reviewed commit: `e7593b791ef4344d324499c384dd2cce42a9780a`
- Submitted: 2026-11-29T11:15:07Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/12#pullrequestreview-6102622980

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `e7593b791ef4344d324499c384dd2cce42a9780a` (`e7593b7`), in a fresh clone in `/tmp/qa12` on the codebox host, not the author's checkout. Node v26.13.1, npm 11.20.0. Only the last commit is under review. The three `docs(v2)` commits belong to #11.

## What I repeated

| Check | Result |
|---|---|
| `npm ci` | exit 0, 387 packages, 0 vulnerabilities (the `@swc/core` allowScripts warning appears, as the body says) |
| `npm run lint` / `typecheck` / `test` / `build` on a clean tree | all exit 0. Tests: contracts 2, domain 1, api 1 |
| `npm run dev` → `curl -si localhost:3000/api/v1/healthz` | `HTTP/1.1 200 OK` `{"status":"ok"}`. Also through the Vite proxy on :5173 |
| Headless Chromium on `localhost:5173` (screenshot viewed) | renders `<h1 class="text-4xl font-semibold tracking-tight">Poke Life v2</h1>` with the subtitle, centred |
| `npm run build -w @poke-life/api` → `PORT=3999 node dist/main.js` | `{"status":"ok"}`. The built ESM API starts |
| `git show v1-2024:src/main.ts` | prints the 78-line v1 file. The tag `0b09c94` points to `fcd7c0a` |
| CI run 46255165615 | ran on `e7593b7`, all 5 jobs green, Node 26.13.1 from `.nvmrc` |

**Can each CI job fail?** Yes. I broke one thing at a time in a scratch worktree and ran the command that CI runs. None of these changes were pushed.

| Break | Command | Exit |
|---|---|---|
| unused variable in `packages/domain` | `npm run lint` | 1 |
| Prettier violation in `packages/domain/src/index.ts` | `npm run lint` | 1 |
| `any` in `apps/web/src/App.tsx` | `npm run lint` | 1 |
| `const n: number = 'x'` in the api controller | `npm run typecheck` | 2 (TS2322) |
| the same in `apps/web/src/main.tsx` | `npm run typecheck` | 2 |
| failing assertion in the domain test (a workspace earlier in the run) | `npm test` | 1 |
| failing assertion in the api test | `npm test` | 1 |
| missing CSS import in the web app | `npm run build` | 1 |
| type error in `apps/api/src/main.ts` | `npm run build` | 2 |
| `lodash@4.17.20` added as a prod dependency | `npm audit --omit=dev --audit-level=high` | 1 (1 high) |

A failure in an earlier workspace is not masked by later ones that pass.

## Blockers

**B1. `npm run lint` fails as soon as `npm run dev` or `npm run build` has run.**
Each workspace runs `prettier --check .` from its own directory (for example `apps/api/package.json:10`). Prettier 3 reads `.gitignore` and `.prettierignore` from the working directory only. No workspace has either file, so the root `.gitignore` line `dist/` does not apply, and Prettier checks the build output.
- Repro on a clean clone: `npm ci && npm run build && npm run lint` exits 1, with `[warn] dist/health.js`, `dist/assert-never.js`, `apps/web` `dist/assets/index-*.js`, and so on in four workspaces.
- `npm run dev` alone is enough. `nest start --watch` writes `apps/api/dist`, and then `npm run lint -w @poke-life/api` fails with `[warn] dist/app.module.js`.
- CI is green only because every job starts from a fresh checkout. Anyone who follows the README (`npm ci`, `npm run dev`) and then runs `npm run lint` before pushing gets a red result, as will every build agent that runs the plan's verification twice in one checkout.
- Fix: add a root `.prettierignore` (`dist/`, `coverage/`), point each workspace at it with `--ignore-path`, or run Prettier once from the root.

**B2. `@poke-life/contracts` and `@poke-life/domain` resolve only to `dist/`, which no CI job other than `build` creates.**
`packages/contracts/package.json:7-12` and `packages/domain/package.json:7-12` export only `./dist/index.{js,d.ts}`. Nothing imports either package yet, so this PR is green. The design requires the API and the web to import them (§3, §6.1 "a global `ZodValidationPipe`", §5.3). The first PR that does so (PR 4a or PR 6 for the API, PR 9a for the web) breaks on a clean checkout. To check this, I made `HealthController` return `healthResponseSchema.parse(...)` and added the dependency. Without building first:
- `npm run typecheck -w @poke-life/api` → `error TS2307: Cannot find module '@poke-life/contracts'`
- `npm run lint -w @poke-life/api` → `no-unsafe-call` / `no-unsafe-member-access` (2 errors)
- `npm test -w @poke-life/api` → `Failed to resolve entry for package "@poke-life/contracts"`
- the web app importing contracts: `vite build` → `Rolldown failed to resolve import "@poke-life/contracts"`. `npm run dev` would fail the same way.

Those are exactly the `lint`, `typecheck` and `unit` jobs in `ci.yml`, which run `npm ci` and no build. With B1 in place, the obvious workaround of building first then trips Prettier on `dist/`. The two need fixing together. Options: a source export condition (for example `"development"` or a custom condition pointing at `./src/index.ts`, set in Vite, Vitest and `customConditions` in tsconfig), TS project references with `tsc -b`, or a `prepare`/pre-step that builds packages in every job and in `dev`. Whichever is chosen, `npm run dev` must also pick up changes to the packages.

## Should fix

**S1. CI does not gate merges to `main` (repository setting, Kane's action).** `gh api repos/KaneNguyen03/poke-life/branches/main/protection` shows no `required_status_checks`, and `required_approving_review_count: 0`, `enforce_admins: false`. The plan says "Merge needs a green CI" (`docs/v2-plan.md:7`), and the design says "All are required for merge" (`docs/v2-design.md:382`). Until `lint`, `typecheck`, `unit`, `build` and `audit` are required checks, the workflow reports results but does not block a merge. The PR cannot fix this, but it should be done before or right after this merge.

**S2. Renovate will open a TypeScript 7 update that cannot install.** `renovate.json:19-22` groups `typescript` with `typescript-eslint`, with no version cap. npm `latest` for `typescript` is `7.0.2`. `typescript-eslint@8.74.0` peers `typescript >=4.8.4 <6.1.0`, and `@nestjs/cli@12.0.15` depends on `typescript ~6.0.2`. The weekly "typescript" PR will fail npm's peer resolution until both move. Add `"allowedVersions": "<6.1"` (or disable majors) on that rule, with a comment naming the two blockers. The config itself passes `renovate-config-validator`.

## Notes

- **Departures in the PR body. The reasons are true, and none costs a later PR anything I could find.**
  - TypeScript 6.0.3: neither `docs/v2-plan.md` nor `docs/v2-design.md` names TS 7. The design only asks for strict mode with `noUncheckedIndexedAccess`, so this is a departure from npm `latest`, not from the plan. Verified peers: typescript-eslint `<6.1.0`, `@nestjs/cli` `~6.0.2`. `prisma@7.10.1` and `@prisma/client@7.10.1` need TS `>=5.4.0`, and `@nestjs/swagger` peers `^5.5.0 || ^6.0.0`. Zod 4.6.7 has no TS peer and typechecks here.
  - ESM API: true. Deleting `"type"` from `apps/api/package.json` gives `TS1295 ECMAScript imports and exports cannot be written in a CommonJS file under 'verbatimModuleSyntax'`. `nest start --watch` and `node dist/main.js` both work in ESM. Prisma 7's `prisma-client` generator emits ESM. Watch for circular imports between Nest modules: with ESM and `emitDecoratorMetadata`, they fail with a TDZ error rather than `undefined`, so `forwardRef` alone may not save them.
  - Per-workspace ESLint and tsconfig with no root config: fine for `npm run lint`. Running `npx eslint .` at the root errors out ("Oops! Something went wrong"). Future root-level code (the design's `e2e/`, `infra/` scripts) is not a workspace and will not be linted unless it becomes one.
  - `apps/api/nest-cli.json` is inside the plan's `apps/api/**`.
- **Nest 12 and the Zod ecosystem.** `nestjs-zod@5.6.0` (latest) peers `@nestjs/common ^10 || ^11`. PR 4a should plan to write its own `ZodValidationPipe` and generate OpenAPI from Zod 4's `z.toJSONSchema`, rather than add that library with `--legacy-peer-deps`.
- **`contracts` is not used yet.** `HealthController.healthz()` (`apps/api/src/health/health.controller.ts:7`) declares its own `{ status: 'ok' }` instead of `HealthResponse` from `packages/contracts`. That is acceptable for a skeleton, but it is also why B2 does not show up.
- **CI workflow:** triggers (`pull_request`, `push` to `main`), `permissions: contents: read`, Node from `.nvmrc`, and the npm cache are all sound. Actions are pinned by major tag (`actions/checkout@v5`, `actions/setup-node@v5`), not by commit SHA, and `config:recommended` does not add `helpers:pinGitHubActionDigests`. `concurrency: ci-${{ github.ref }}` with `cancel-in-progress: true` also applies to pushes to `main`, so two quick merges cancel the first commit's run. Use `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`.
- **Prettier coverage:** root files (`package.json`, `ci.yml`, `renovate.json`, `AGENTS.md`, `README.md`) and `docs/` are not format-checked. They pass today (`npx prettier --check` on them is clean).
- **`@swc/core` postinstall** is skipped by npm 11. Tests pass on arm64 (this host) and x64 (CI). An `allowScripts` entry would make that decision explicit and silence the warning.
- **README.md:18** says lint, typecheck, test and build "are what CI runs". CI also runs `audit`.
- **Hygiene:**
  - `git grep` for key, secret and token patterns and PEM headers in the tree finds nothing, and no `.env*` file was ever added in history.
  - `.gitignore` is sane.
  - The lockfile is v3 and in sync (`npm install --package-lock-only` leaves it byte-identical). All 430 entries resolve to `registry.npmjs.org` and have an integrity hash. `npm ls --all` is clean.
  - `npm audit` (including dev dependencies): 0 vulnerabilities.
  - Nothing appears to be copied from a third party.
  - The repository is public with no `LICENSE`, and the root `package.json` says `UNLICENSED`. Fine if intended, but worth a deliberate choice for a portfolio piece.
- **Scope:** the PR's own commit touches only the PR 1 paths (`git diff --name-status aa6b81e e7593b7`): the listed deletions, the root files, `packages/{config,contracts,domain}/**`, `apps/{api,web}/**`, `ci.yml`, `AGENTS.md`, `CLAUDE.md` and `README.md`. Nothing from later PRs.
- **AGENTS.md, CLAUDE.md and README.md:** every command they give works on a clean tree (`npm ci`, `dev`, `lint`, `typecheck`, `test`, `build`, `npm test -w @poke-life/domain`), except that `lint` fails after `dev` or `build` (B1). The `v1-2024` link returns 200. I found nothing that contradicts the plan.

## `main` after merge

#11 was merged during this review (`8f31b37`, 2026-11-29 11:08 UTC), and its tree equals `aa6b81e`. `git merge-tree --write-tree origin/main e7593b7` gives tree `884bc3a`, identical to the tree of `e7593b7` that I verified above. So a merge now lands exactly the reviewed repo. Had #12 merged first, it would have carried #11's three commits to `main` with the same tree. The repo would still have worked, and #11 would have shown as merged. Kane still needs to turn off auto-deploy on the old Render service before merging. I cannot see that setting.

## Not verified

- Render auto-deploy status.
- Whether the Renovate GitHub App is installed on the repo.
- A CI run on a `push` to `main`.
- Platforms other than Linux arm64 (local) and x64 (CI logs).

## Verdict: **fail** at `e7593b7`

The skeleton runs, the CI jobs fail when they should, and the scope is clean. But B1 breaks the documented workflow today (`npm run dev` followed by `npm run lint`), and B2 breaks lint, typecheck, unit and dev for the first PR that imports a shared package. Both are small changes to `package.json`, ignore and tsconfig files. A re-review would cover them plus S2. S1 is a settings change for Kane.

