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
- `npm run dev`: API and web in watch mode.
- `npm run lint`: ESLint with `--max-warnings 0`, then `prettier --check`. It never fixes.
- `npm run typecheck`, `npm test`, `npm run build`.
- Run one workspace with `-w`, for example `npm test -w @poke-life/domain`.

## Rules

- Do one plan PR at a time and touch only the paths its section lists. Explain anything else in the PR body.
- PR titles are `type(scope): subject`. A PR merges after green CI and an independent QA pass.
- Every live scenario in the plan starts with `npm run db:reset` (from PR 3 on).
- TypeScript is strict with `noUncheckedIndexedAccess`. Do not disable lint rules to get green; fix the code.
- Tests use Vitest. The API's Vitest config compiles decorators with SWC.
- Never commit secrets. Configuration comes from the environment and is validated at boot.
- Agents never deploy.
