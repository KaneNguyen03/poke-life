# 0002. One API process, split into modules whose edges a lint rule enforces

- **Status:** Accepted, 2026-11-29 (design approved, [decision 7](../decisions.md)); the rule
  landed in plan PR 4a (#19) with the `http` module, after `config` and `prisma` (plan PR 3, #14)

## Context

v1's services reached into each other's tables freely; most of its authorization holes sat in
CRUD endpoints for join tables (v1 inventory S3, S4). v2 runs on one small host with one Postgres
(design §11), so separate services would add network calls and deployments without a reason, but
the code still needs walls that a reviewer can check.

## Decision

The API is one NestJS process (a modular monolith). Each folder under `apps/api/src/modules/`
owns its tables and exports services; a module may import another module only along an edge of
`EDGES` in `packages/config/eslint/module-boundaries.js`, which follows design §6.6. Infrastructure
modules (`config`, `prisma`, `logger`, `http`) are open to every module and import only `config`.
What has to cross a missing edge goes through `apps/api/src/common/` (an injection token and its
interface, such as `ORDER_WATCH_POLICY` or `SESSION_ISSUER`) or the in-process order event bus.
`src/common/` imports no module. Only `catalog`, `orders` and `ai` may import `@poke-life/domain`.

## Consequences

- `npm run lint` fails on a forbidden import, and a new module folder fails lint until it has a
  row in `EDGES`.
- The rule reads every file under `apps/api/src/` and every import whose path is a string, and
  refuses one whose path is computed. The rest of `src/` may import only infrastructure modules,
  but for the composition root `app.module.ts`. What it does not see is listed in
  [Architecture: what is enforced](../architecture.md#what-is-enforced-automatically-today).
- The module table in [Architecture](../architecture.md#api-module-edges) is checked against the
  rule in CI (`scripts/guards/module-table.mjs`), so the two cannot disagree.
- Splitting a module into a service later means replacing its `common/` port with a client; the
  ports are already the seams.

## Links

- [v2 design](../v2-design.md) §6.6, "Module boundaries"
- [Architecture](../architecture.md#layers-and-allowed-directions)
- Pull request #19 (plan PR 4a)
