# 0001. Rebuild v2 in the same repository, as one npm-workspaces monorepo

- **Status:** Accepted, 2026-11-29
- **Decided by:** Kane: rebuilding inside this repository is [decision 1](../decisions.md); the
  npm-workspaces layout is design §4, approved with the design ([decision 7](../decisions.md))

## Context

v1 was a NestJS API in this repository and a React app in a second repository, `poke-life-fe`. It
shared no types, its two validators for one field contradicted each other (v1 inventory S4), and
its history belongs to a team. v2 replaces both and is the lead case study of Kane's portfolio, so
the reader should find the old code, the new code and the path between them in one place.

## Decision

v2 is built inside this repository, on `main`, as npm workspaces: `apps/api` (NestJS),
`apps/web` (React), and `packages/contracts`, `packages/domain` and `packages/config` shared by
both. v1 stays reachable at tag `v1-2024`, in the history, and in the
[v1 inventory](../v1-inventory.md). `poke-life-fe` is not touched (design §13, open question 2).

## Consequences

- One pull request can change a wire contract and both of its users, and CI checks them together.
- Workspace packages resolve to their sources in development through the `@poke-life/source`
  export condition, so lint, typecheck, tests and `npm run dev` need no build ([AGENTS.md](../../AGENTS.md),
  "Workspace packages"). The API build and production use each package's `dist/`.
- The first plan pull request (plan PR 1, #12) deleted the v1 tree in the same commit that added
  the skeleton.
- The lockfile is one file for every workspace; the guards check where each entry comes from
  ([CI guards](../../scripts/guards/README.md#routes-for-a-product-change)).

## Links

- [v2 design](../v2-design.md#4-repository-layout-and-tooling) §4, "From v1 to v2"
- [Architecture](../architecture.md#the-pieces)
- Pull requests #11 (design) and #12 (skeleton)
