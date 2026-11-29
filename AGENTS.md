# Agent conventions for poke-life

This repository is poke-life v2. The design is `docs/v2-design.md` and the build plan, one section per
pull request, is `docs/v2-plan.md`. The v1 code is kept at tag `v1-2024` and described in
`docs/v1-inventory.md`.

## Layout

- `apps/api`: NestJS HTTP API, served under `/api/v1` on port 3000.
- `apps/web`: React 19 + Vite + Tailwind 4, on port 5173. Vite proxies `/api` to the API.
- `packages/contracts`: Zod schemas shared by the API and the web app.
- `packages/domain`: pure TypeScript business rules. No I/O.
- `packages/config`: shared tsconfig files and the ESLint flat config.

## Commands (run from the repository root)

- `npm ci`: install. Node 26 (`.nvmrc`), npm 11.
- `npm run dev`: API and web in watch mode. Edits to `packages/*/src` reload both.
- `npm run lint`: ESLint in each workspace with `--max-warnings 0`, then one `prettier --check .` from the
  root (ignores in `.prettierignore`). It never fixes.
- `npm run typecheck`, `npm test`, `npm run build`.
- Run one workspace with `-w`, for example `npm test -w @poke-life/domain`.

## Workspace packages

- A package's `exports` map has the `@poke-life/source` condition first (`./src/index.ts`), then `types`
  and `default` for `dist/`. New packages copy that shape.
- TypeScript (`customConditions`), ESLint, Vite, Vitest and the API dev process (`node --conditions`)
  resolve that condition, so nothing needs a build before lint, typecheck, test or dev.
- The API build (`apps/api/tsconfig.build.json`) and `node apps/api/dist/main.js` use the packages'
  `dist/`. The root `npm run build` builds `packages/*` before `apps/*`.
- The API runs in dev under `@swc-node/register`, which compiles decorator metadata for Nest.

## Procedures and checks

| Task                                                    | Follow                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------- |
| Build one plan PR                                       | skill `build-plan-pr` (`.claude/skills/build-plan-pr/SKILL.md`) |
| Review or QA a PR                                       | skill `review-pr`                                               |
| Answer a review on your PR                              | skill `fix-review-findings`                                     |
| Run a plan PR's live scenario                           | skill `run-live-scenario`                                       |
| What CI checks, and the routes for PRs outside the plan | `scripts/guards/README.md`                                      |
| Where test, review and live logs are kept               | `docs/quality/README.md` (the `qa-logs` branch)                 |
| Every document                                          | `docs/README.md`                                                |

## Rules

- Do one plan PR at a time and touch only the paths its section lists. Explain anything else in the PR body.
- PR titles are `type(scope): subject`. A PR merges after green CI and an independent QA pass.
- Every live scenario in the plan starts with `npm run db:reset` (from PR 3 on).
- TypeScript is strict with `noUncheckedIndexedAccess`. Do not disable lint rules to get green; fix the code.
- Tests use Vitest. The API's Vitest config compiles decorators with SWC.
- Never commit secrets. Configuration comes from the environment and is validated at boot.
- Agents never deploy, merge, approve or request changes, set a commit status, force-push, change
  repository settings, or read secrets. Each agent keeps these rules itself: no hook on this host
  enforces them yet (an agent guard is under decision), and GitHub's rules on `main` (green CI and
  the `qa-review` status, enforced for admins) are the boundary.
