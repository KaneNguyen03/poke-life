# Live scenario: plan PR 3 (`feat(api): core schema, migrations, seed and test harness`)

- Checkout: `/tmp/s2live/clone-b`, HEAD `adc1ee15d64d471ddfa1c0758d9ce3c8b3a9b034`
- Procedure: skill `run-live-scenario`, script from `docs/v2-plan.md` § PR 3 › Verification › Live
- Run: 2026-11-30, ~05:03–05:05 UTC
- **Overall result: PASS** (all 5 conditions hold)

## Database and ports used (this checkout's derived values, `npm run dev:env`; nothing exported)

| Item              | Value                                                |
| ----------------- | ---------------------------------------------------- |
| Compose project   | `poke-life-clone-b-12e26b`                           |
| Container         | `poke-life-clone-b-12e26b-db-1` (`postgres:17`)      |
| Volume            | `poke-life-clone-b-12e26b_pgdata`                    |
| Database name     | `poke_12e26b` (confirmed with `current_database()`)  |
| `POKE_DB_PORT`    | 20670 (`127.0.0.1:20670->5432/tcp`)                  |
| API `PORT`        | 21670                                                |
| `POKE_WEB_PORT`   | 22670 (web not started; PR 3 has no web step)        |

## Comparison

| # | Condition (plan)                                                                                 | Expected                     | Actual (from log)                                                                                     | Result |
| - | ------------------------------------------------------------------------------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------- | ------ |
| 0 | Run from an agent whose `id -nG` lacks `docker`, so the script fallback is exercised             | no `docker` in `id -nG`; `sg` path used | `id -nG` = `ubuntu adm cdrom sudo dip lxd`; `getent group docker` = `docker:x:988:ubuntu` → `scripts/docker.sh` runs `sg docker` (13-docker-fallback.txt) | pass |
| 1 | `npm run db:reset`, then `scripts/docker.sh compose … exec db psql -U poke -c "select count(*) from ingredients"` shows 20 | 20                           | `db:reset` exit=0; `count` = `20` (01-reset.txt, 02-count.txt)                                     | pass   |
| 2 | `npm run db:seed` a second time exits 0                                                          | exit 0                       | `exit=0` (05-seed-again.txt)                                                                          | pass   |
| 3 | …with the counts unchanged                                                                       | same counts before and after | before: ingredients 20, products 10, users 2; after: ingredients 20, products 10, users 2; product_ingredients 41 after (seed reported recipeRows 41 both times) (04-, 06-counts-after.txt) | pass   |
| 4 | `curl /api/v1/readyz` returns 200                                                                | 200                          | `HTTP/1.1 200 OK` `{"status":"ok"}` on :21670 (08-readyz-up.txt)                                      | pass   |
| 5 | After stopping the db container, `/readyz` returns 503                                           | 503                          | `HTTP/1.1 503 Service Unavailable`, problem+json `"detail":"The database does not answer."` (10-readyz-down.txt) | pass   |

Extra (not a plan condition): after `compose start db`, `/readyz` returned 200 again (12-readyz-recovered.txt).

Notes:
- Row 0: this agent was not started by Orca, but the condition the plan cares about (no `docker` in `id -nG`, so the `sg docker` fallback runs) held for this process.
- The API was started with `npm run dev -w @poke-life/api` (the PR's dev route). The scenario's `curl` ran on port 21670, not 3000.
- Row 3 checks ingredients, products and users before and after. `product_ingredients` was queried only after the second seed (41); for the before value, the seed's own report says 41 both times.

## Teardown

- API dev process killed; `ss -ltnp | grep -E ":21670|:22670"` printed nothing (14-ports-free.txt).
- `npm run db:destroy` removed this checkout's container, network and volume only (15-db-destroy.txt).

## Logs

- Local directory: `/tmp/live-hpXiKI/` (one file per step, with the command on its first line; `00-env.txt` has node v26.13.1, npm 11.20.0, Docker 29.10.1, Compose v5.8.1, Prisma 7.10.1).
- **Not saved to `qa-logs`** (test run, as instructed); `scripts/qa/save-log.sh` was not run, so there is no permanent URL.
