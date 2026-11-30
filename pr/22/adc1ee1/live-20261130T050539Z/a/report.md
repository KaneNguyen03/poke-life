# Live scenario: plan PR 3 (core schema, migrations, seed, test harness)

- Checkout: /tmp/s2live/clone-a at adc1ee15d64d471ddfa1c0758d9ce3c8b3a9b034
- Run: 2026-11-30, about 05:03–05:05 UTC
- **Overall result: PASS**. Every row of the comparison below passes.

## Isolation (from `npm run dev:env`, nothing exported)

| Item | Value |
| --- | --- |
| Database name | `poke_a36f34` |
| Postgres port (`POKE_DB_PORT`) | 20161 |
| API port (`PORT`) | 21161 |
| Web port (`POKE_WEB_PORT`) | 22161 |
| Compose project | `poke-life-clone-a-a36f34` (volume `poke-life-clone-a-a36f34_pgdata`) |

## Comparison

| # | Condition (plan PR 3, Live) | Expected | Actual (from log) | Result |
| --- | --- | --- | --- | --- |
| 0 | Agent's `id -nG` lacks `docker`, so the `scripts/docker.sh` fallback (`sg docker`) is used | no `docker` group | `ubuntu adm cdrom sudo dip lxd` (00-env.txt); every docker call still succeeded through `scripts/docker.sh` | pass |
| 1 | `npm run db:reset`, then `scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"` | 20 | reset `exit=0`, `Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }` (01-reset.txt); count `20`, `exit=0` (02-count.txt, the command exactly as the plan writes it, without `-T`) | pass |
| 2a | A second `npm run db:seed` exits 0 | exit 0 | `exit=0` (03b-seed-again.txt) | pass |
| 2b | Counts unchanged after the second seed | same counts | before: ingredients 20, products 10, recipe_rows 41, users 2 (03a); after: ingredients 20, products 10, recipe_rows 41, users 2 (03c) | pass |
| 3a | `curl /api/v1/readyz` (on this checkout's API port, 21161) | 200 | `HTTP/1.1 200 OK`, `{"status":"ok"}` (05-readyz-up.txt) | pass |
| 3b | After stopping the db container, `/readyz` | 503 | `scripts/docker.sh compose ... stop db` exit=0 (06); then `HTTP/1.1 503 Service Unavailable`, `"code":"UNAVAILABLE","detail":"The database does not answer."` (07-readyz-db-stopped.txt) | pass |

Extra observation, not a pass condition: `/healthz` still returned 200 with the database stopped (08-healthz-db-stopped.txt), so liveness and readiness are separate.

## Notes

- The API was started with `npm run dev` (API and web); readyz answered after about 13 s.
- The plan's `exec db psql` (without `-T`) worked from a non-TTY shell; I also ran it with `-T` (02b-count-T.txt), and it also gave 20.
- Versions: node v26.13.1, npm 11.20.0, Docker 29.10.1, prisma / @prisma/client 7.10.1. No tools were fetched on the fly.
- Teardown: the dev process group was killed; `ss -ltnp` shows nothing on 20161/21161/22161 (09-ports-free.txt); `npm run db:destroy` removed this checkout's container, volume and network (10-db-destroy.txt).

## Logs

- Local directory: `/tmp/live-byyNyo` (one file per step, the command on its first line; 00-env.txt holds the versions).
- **Not saved to qa-logs**: this is a test run, as instructed, so there is no qa-logs URL. Skill step 6 (`scripts/qa/save-log.sh`) was skipped on purpose.
