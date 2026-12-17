# Agent conventions for poke-life

This repository is poke-life v2. The design is `docs/v2-design.md` and the build plan, one section per
pull request, is `docs/v2-plan.md`. The v1 code is kept at tag `v1-2024` and described in
`docs/v1-inventory.md`.

## Layout

- `apps/api`: NestJS HTTP API, served under `/api/v1` on this checkout's `PORT` (below).
- `apps/web`: React 19 + Vite + Tailwind 4, on `POKE_WEB_PORT`. Vite proxies `/api` to the API.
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

## One database per checkout

Many agents share this host, so each checkout has its own Postgres, database name and ports, derived
from its path by `scripts/dev-env.mjs`. Nothing to set: two checkouts can run `npm run db:reset`,
the API and tests at the same time.

- `npm run dev:env` prints this checkout's values. The API is on `PORT`, not 3000:
  `curl "localhost:$(npm run -s dev:env -- --get PORT)/api/v1/readyz"`.
- The root `.env` holds them in a marked block, rewritten for this checkout (a copied `.env`
  included) by `npm ci`, `npm run dev:env`, the root `db:up`, `db:migrate`, `db:seed` and `db:reset`,
  the `dev`, `test`, `test:int`, `db:migrate` and `db:seed` scripts of `@poke-life/api`,
  `npm run dev -w @poke-life/web`, and `npx prisma` or `npx vitest` from `apps/api`. So
  `npx prisma migrate status` reaches the database `npm run db:reset` prepared. Do not edit the block.
- To override a value, export it: `export POKE_DB_PORT=23294` then `npm run db:reset`. The block
  follows the last command that wrote it, and a tool shell keeps no exports between calls, so
  repeat the export in every command.
- An exported `DATABASE_URL` is used as is by the `-w @poke-life/api` scripts and the tools (CI's
  way); the root `db:*` scripts refuse it unless it names this checkout's database.
- A command stops and names the variable when its port is taken, including a database port held by
  another checkout's container.
- Run compose as `scripts/docker.sh compose -f infra/compose.dev.yml ...`, for example
  `... exec db psql -U poke`; plain `docker compose` refuses the file. Never touch a container or
  volume that is not this checkout's, such as an old `poke-life-dev`.
- `npm run db:destroy` removes this checkout's container and volume, and refuses any it did not
  create. Run it before deleting a checkout.
- `scripts/qa/allure-run.sh` resets and then removes the database of the checkout it runs in, so it
  refuses to start while that checkout has a container, in any state, or a volume. Run it in a
  scratch clone: `scripts/qa/scratch.sh new "$(git rev-parse HEAD)"`, then `npm ci` there
  (`docs/quality/README.md`, "Private Allure reports from codebox").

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
| Build a change that fits the layers and module edges    | `docs/architecture.md`                                          |
| Review a change against the architecture                | `docs/architecture.md`, "Rules enforced by nothing today"       |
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
  repository settings, or read secrets. GitHub's branch protection on `main` (green CI and the
  `qa-review` status, enforced for admins) is the boundary.
- No code comments, except: a licence header; a dependency, platform, vendor or protocol rule with
  its link; a justified lint suppression; a doc comment on a public API; an issue or RFC link.
  The headers Prisma writes into a migration it generates under `apps/api/prisma/migrations/`
  (`-- CreateTable` and the like) are the generator's, not your comment; a comment you add there is.
