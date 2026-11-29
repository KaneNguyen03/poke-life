# Agent conventions for poke-life

This repository is poke-life v2. The design is `docs/v2-design.md` and the build plan, one section per
pull request, is `docs/v2-plan.md`. The v1 code is kept at tag `v1-2024` and described in
`docs/v1-inventory.md`.

## Layout

- `apps/api`: NestJS HTTP API, served under `/api/v1` on this checkout's `PORT` (see below).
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

Many agents share this host, so each checkout gets its own Postgres and ports, derived from the
checkout's path by `scripts/dev-env.mjs`. The npm scripts and `scripts/docker.sh` apply them; there is
nothing to set, and two checkouts can run `npm run db:reset`, `npm run dev` and tests at once.

- `npm run dev:env`: prints this checkout's compose project, volume, `POKE_DB_PORT`, `DATABASE_URL`,
  the API's `PORT` and `POKE_WEB_PORT`. Curl the API at `localhost:$PORT`, not 3000.
- To override one, export it in the shell, for example `POKE_DB_PORT=20110 npm run db:up`. A value in
  `.env` does not override these. A port already taken stops the command and names the variable.
- Run compose only as `scripts/docker.sh compose -f infra/compose.dev.yml ...`; plain `docker compose`
  refuses the file. Never touch a container or volume that is not this checkout's.
- `npm run db:destroy`: removes this checkout's container and volume. Run it before deleting a checkout.

## Workspace packages

- A package's `exports` map has the `@poke-life/source` condition first (`./src/index.ts`), then `types`
  and `default` for `dist/`. New packages copy that shape.
- TypeScript (`customConditions`), ESLint, Vite, Vitest and the API dev process (`node --conditions`)
  resolve that condition, so nothing needs a build before lint, typecheck, test or dev.
- The API build (`apps/api/tsconfig.build.json`) and `node apps/api/dist/main.js` use the packages'
  `dist/`. The root `npm run build` builds `packages/*` before `apps/*`.
- The API runs in dev under `@swc-node/register`, which compiles decorator metadata for Nest.

## Rules

- Do one plan PR at a time and touch only the paths its section lists. Explain anything else in the PR body.
- PR titles are `type(scope): subject`. A PR merges after green CI and an independent QA pass.
- Every live scenario in the plan starts with `npm run db:reset` (from PR 3 on).
- TypeScript is strict with `noUncheckedIndexedAccess`. Do not disable lint rules to get green; fix the code.
- Tests use Vitest. The API's Vitest config compiles decorators with SWC.
- Never commit secrets. Configuration comes from the environment and is validated at boot.
- Agents never deploy.
