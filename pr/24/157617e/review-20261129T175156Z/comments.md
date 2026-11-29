## Comment 7259228088 at 2026-11-29T16:51:17Z

https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7259228088

## Verification of the QA fixes (S1–S5)

Red runs: fresh clones of `1b39b19`. Green runs: fresh clones of `9d74a99` (S1, S3, S4) and `7797dd0` (table, repeated verification, cleanup). After that, `157617e` merges `main` (#18) and moves the self-test into `npm test -w @poke-life/api`; `dev-env.mjs` is unchanged. All runs were from an agent without the `docker` group, so every docker call went through the `sg docker` fallback. `.env` in every clone started as the **old** `.env.example` (5432, 3000).

### S1 docker.sh and a production-style compose file
```
## S1 red @1b39b19: prod-style compose file with its own .env
== via scripts/docker.sh
      DATABASE_URL: postgresql://poke:poke@127.0.0.1:20291/poke
        published: "21291"
== plain docker (sg), same file
      DATABASE_URL: postgresql://poke:secret@db:5432/poke
        published: "3000"

## S1 green @9d74a99: same prod-style file and .env
== via scripts/docker.sh
      DATABASE_URL: postgresql://poke:secret@db:5432/poke
        published: "3000"
== plain docker (sg), same file
      DATABASE_URL: postgresql://poke:secret@db:5432/poke
        published: "3000"
```
### S3 two checkouts with the same offset (col5, col43: both 20291)
```
## S3 red @1b39b19: col5 and col43 both derive POKE_DB_PORT=20291
$ (col5) npm run db:reset
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
$ (col5) mark its data: rice kcal=555
$ (col43) npm run db:up
dev-env: port 20291 (POKE_DB_PORT, derived for this checkout) is already in use by another process.
exit=1
$ (col43) npm run db:seed -w @poke-life/api
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ (col43) npm run test:int
 Test Files  4 passed (4)
      Tests  36 passed (36)
exit=0
$ (col5) rice after col43 seed (seed upserts by slug)
240

## S3 green @9d74a99: col5 and col43 both derive POKE_DB_PORT=20291/20291
$ (col5) npm run db:reset
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
$ (col5) mark its data: rice kcal=555
$ (col43) npm run db:up
dev-env: port 20291 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-col5-f4067a-db-1 of checkout col5, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
$ (col43) npm run db:seed -w @poke-life/api
dev-env: port 20291 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-col5-f4067a-db-1 of checkout col5, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
$ (col43) npm run test:int
dev-env: port 20291 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-col5-f4067a-db-1 of checkout col5, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
$ (col43) npm run dev -w @poke-life/api
dev-env: port 20291 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-col5-f4067a-db-1 of checkout col5, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
$ (col43) npm run db:reset
dev-env: port 20291 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-col5-f4067a-db-1 of checkout col5, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
$ (col43, bypassing npm) cd apps/api && npx prisma migrate status
Datasource "db": PostgreSQL database "poke_ee607a", schema "public" at "127.0.0.1:20291"
Error: P1003: Database `poke_ee607a` does not exist
$ (col5) rice is still 555
555
```
### S4 an exported COMPOSE_PROJECT_NAME, and db:destroy
```
## S4 red @1b39b19
$ start a decoy project of my own: POKE_DB_PROJECT=poke-life-r2decoy POKE_DB_PORT=23991 (from col43)
 Container poke-life-r2decoy-db-1 Healthy 
poke-life-r2decoy-db-1 Up 2 seconds (healthy)
$ (col43) COMPOSE_PROJECT_NAME=poke-life-r2decoy npm run db:destroy
 Container poke-life-r2decoy-db-1 Stopping 
 Container poke-life-r2decoy-db-1 Stopped 
 Container poke-life-r2decoy-db-1 Removing 
 Container poke-life-r2decoy-db-1 Removed 
 Network poke-life-r2decoy_default Removing 
 Network poke-life-r2decoy_default Removed 
-- after:
DRIVER    VOLUME NAME
local     poke-life-r2decoy_pgdata

## S3 remedy: (col43) export POKE_DB_PORT=23291 && npm run db:reset
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
POKE_DB_PORT=23291
DATABASE_URL=postgresql://poke:poke@127.0.0.1:23291/poke_ee607a
## S4 green @9d74a99
$ (cloneB) start a decoy of my own: POKE_DB_PROJECT=poke-life-r2decoy POKE_DB_PORT=23991 npm run db:up
 Container poke-life-r2decoy-db-1 Healthy 
-- before:
poke-life-r2decoy-db-1 Up 2 seconds (healthy)
poke-life-col43-ee607a-db-1 Up 21 seconds (healthy)
poke-life-col43-ee607a_pgdata
poke-life-r2decoy_pgdata
$ (col43) COMPOSE_PROJECT_NAME=poke-life-r2decoy npm run db:destroy   (col43 has POKE_DB_PORT=23291 exported)
dev-env: ignoring COMPOSE_PROJECT_NAME=poke-life-r2decoy; this checkout's project is poke-life-col43-ee607a (export POKE_DB_PROJECT to change it).
 Container poke-life-col43-ee607a-db-1 Stopping 
 Container poke-life-col43-ee607a-db-1 Stopped 
 Container poke-life-col43-ee607a-db-1 Removing 
 Container poke-life-col43-ee607a-db-1 Removed 
 Network poke-life-col43-ee607a_default Removing 
 Volume poke-life-col43-ee607a_pgdata Removing 
 Volume poke-life-col43-ee607a_pgdata Removed 
 Network poke-life-col43-ee607a_default Removed 
exit=0
-- after:
poke-life-r2decoy-db-1 Up 5 seconds (healthy)
poke-life-r2decoy_pgdata
$ (col43) POKE_DB_PROJECT=poke-life-r2decoy npm run db:destroy
dev-env: refusing to remove project poke-life-r2decoy (POKE_DB_PROJECT, set in your environment): this checkout (col43) did not create
  poke-life-r2decoy-db-1 (checkout: cloneB)
  poke-life-r2decoy_pgdata (checkout: cloneB)
exit=1
-- after:
poke-life-r2decoy-db-1 Up 7 seconds (healthy)
poke-life-r2decoy_pgdata
$ (cloneB, the checkout that created it) POKE_DB_PROJECT=poke-life-r2decoy npm run db:destroy
 Network poke-life-r2decoy_default Removing 
 Volume poke-life-r2decoy_pgdata Removed 
 Network poke-life-r2decoy_default Removed 
exit=0
-- after:
```
### S2 red: raw commands on 1b39b19 (col5, its own db up on 20291)
```
## S2 red @1b39b19, col5 (its own db on 20291 is up), from apps/api
### .env from the old .env.example
$ npx prisma migrate status
Datasource "db": PostgreSQL database "poke", schema "public" at "127.0.0.1:5432"
Error: P1001: Can't reach database server at `127.0.0.1:5432`
$ npx vitest run --project int test/setup
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected Error: connect ECONNREFUSED 127.0.0.1:5432 { …(5) } to be an instance of TestMigrationError
$ node --env-file-if-exists=../../.env ... src/main.ts
 000
### .env from the new .env.example
$ npx prisma migrate status
Datasource "db": PostgreSQL database
Error: Connection url is empty. See https://pris.ly/d/config-url
$ npx vitest run --project int test/setup
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected Error: DATABASE_URL is not set: database … to be an instance of TestMigrationError
$ node --env-file-if-exists=../../.env ... src/main.ts
[Nest] 3019593  - 11/29/2026, 3:42:14 PM   ERROR [ExceptionHandler] InvalidEnvironmentError: Invalid environment: DATABASE_URL is not set
 000
### old .env, retry with a longer wait
$ node --env-file-if-exists=../../.env ... src/main.ts  then curl localhost:3000/api/v1/readyz
{"status":"unavailable"} 503
```
### S2 green: every way of starting the API or a database tool, both clones at once (7797dd0)
A 200 from `/readyz` means the database answered under this checkout's own database name, which exists only on its own server. A reached server of another checkout returns `does not exist`.

| clone | command | lands on |
|---|---|---|
| cloneA | npm run dev -w @poke-life/api | listens :21084, readyz 200 |
| cloneA | npm run dev (root: api + web) | listens :21084, readyz 200 |
| cloneA | node --env-file-if-exists=../../.env … src/main.ts | listens :21084, readyz 200 |
| cloneA | node --env-file-if-exists=../../.env … test/fixtures/main.ts (#19) | listens :21084, readyz 200 |
| cloneA | node --env-file=.env apps/api/dist/main.js (built) | listens :21084, readyz 200 |
| cloneA | npm start -w @poke-life/api (built) | listens :21084, readyz 200 |
| cloneA | cd apps/api && npx prisma migrate status | PostgreSQL database "poke_13aa68", schema "public" at "127.0.0.1:20084" |
| cloneA | cd apps/api && npx vitest run --project int | Tests 37 passed (37) (DATABASE_URL from .env: port 20084, db poke_13aa68) |
| cloneA | npm run test:int | Tests 37 passed (37) |
| cloneA | npm run db:seed -w @poke-life/api | Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 } |
| cloneA | scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke | poke_13aa68 in 20 ingredients |
| cloneB | npm run dev -w @poke-life/api | listens :21025, readyz 200 |
| cloneB | npm run dev (root: api + web) | listens :21025, readyz 200 |
| cloneB | node --env-file-if-exists=../../.env … src/main.ts | listens :21025, readyz 200 |
| cloneB | node --env-file-if-exists=../../.env … test/fixtures/main.ts (#19) | listens :21025, readyz 200 |
| cloneB | node --env-file=.env apps/api/dist/main.js (built) | listens :21025, readyz 200 |
| cloneB | npm start -w @poke-life/api (built) | listens :21025, readyz 200 |
| cloneB | cd apps/api && npx prisma migrate status | PostgreSQL database "poke_bd636d", schema "public" at "127.0.0.1:20025" |
| cloneB | cd apps/api && npx vitest run --project int | Tests 37 passed (37) (DATABASE_URL from .env: port 20025, db poke_bd636d) |
| cloneB | npm run test:int | Failed Tests 1 Tests 1 failed | 36 passed (37) |
| cloneB | npm run db:seed -w @poke-life/api | Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 } |
| cloneB | scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke | poke_bd636d in 20 ingredients |

The single cloneB `test:int` failure is `src/health/readyz.int.test.ts` (503 instead of 200) under the load of both suites running together. It is pre-existing; details in the reply below.

### S5 the mutations (each applied alone, then `node --test scripts/dev-env.test.mjs`)
```
M1 ignore exported PORT: CAUGHT (exit 1); failing: an exported variable wins over each derived value; a port in use stops the command and names the variable
M1b ignore exported DATABASE_URL: CAUGHT (exit 1); failing: an exported variable wins over each derived value
M2 drop the port check: CAUGHT (exit 1); failing: a port in use stops the command and names the variable; a database port held by another checkout stops every command, not only db:up; this checkout's own database on the port is not a conflict
M3 same offset for every path: CAUGHT (exit 1); failing: values are stable for one checkout and differ between checkouts
M4 break project-name sanitising: CAUGHT (exit 1); failing: the project name is a valid compose name for any directory name
M5 DATABASE_URL on default port 5432: CAUGHT (exit 1); failing: DATABASE_URL follows the database port and name
M6 db:destroy with POKE_DB_PROJECT=poke-life-dev: CAUGHT (exit 1); failing: npm run db:destroy removes this checkout only, and refuses what another created
M7 own database never recognised: CAUGHT (exit 1); failing: this checkout's own database on the port is not a conflict
M8 (S1) export DATABASE_URL/PORT to every compose file: CAUGHT (exit 1); failing: scripts/docker.sh gets values for the development compose file only
M9 (S4) no COMPOSE_PROJECT_NAME pin: CAUGHT (exit 1); failing: scripts/docker.sh gets values for the development compose file only
M10 (S4) destroy without the ownership check: CAUGHT (exit 1); failing: npm run db:destroy removes this checkout only, and refuses what another created
M11 (S3) db port checked only with --free: CAUGHT (exit 1); failing: a database port held by another checkout stops every command, not only db:up; this checkout's own database on the port is not a conflict
```
### Repeated verification (7797dd0)
```
cloneA POKE_DB_PROJECT=poke-life-clonea-13aa68
cloneA POKE_DB_VOLUME=poke-life-clonea-13aa68_pgdata
cloneA POKE_DB_NAME=poke_13aa68
cloneA POKE_DB_PORT=20084
cloneA DATABASE_URL=postgresql://poke:poke@127.0.0.1:20084/poke_13aa68
cloneA PORT=21084
cloneA POKE_WEB_PORT=22084
cloneB POKE_DB_PROJECT=poke-life-cloneb-bd636d
cloneB POKE_DB_VOLUME=poke-life-cloneb-bd636d_pgdata
cloneB POKE_DB_NAME=poke_bd636d
cloneB POKE_DB_PORT=20025
cloneB DATABASE_URL=postgresql://poke:poke@127.0.0.1:20025/poke_bd636d
cloneB PORT=21025
cloneB POKE_WEB_PORT=22025
## concurrent npm run db:reset in cloneA and cloneB
16:12:00
B exit=0 16:12:45
A exit=0 16:12:48
==> resetA.log <==
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }

==> resetB.log <==
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
## separate data
A rice: 999  B rice: 240
## A db:reset while B runs test:int
A start 16:30:53
A exit=0 end 16:31:19
B start 16:30:50
B exit=0 end 16:31:18
      Tests  37 passed (37)
after: A rice 240, B rice 240
## PR 3 live scenario, cloneA @7797dd0 (id -nG: ubuntu adm cdrom sudo dip lxd)
$ npm run db:reset
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
$ scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"
 count 
-------
    20
(1 row)

$ npm run db:seed
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
 count 
-------
    20
(1 row)

$ curl localhost:21084/api/v1/readyz   (PORT from npm run dev:env)
{"status":"ok"} 200
$ scripts/docker.sh compose -f infra/compose.dev.yml stop db
 Container poke-life-clonea-13aa68-db-1 Stopping 
 Container poke-life-clonea-13aa68-db-1 Stopped 
{"type":"urn:poke-life:problem:unavailable","title":"Service unavailable","status":503,"code":"UNAVAILABLE","detail":"The database does not answer.","traceId":"6344786b-bafb-4228-9515-1c6080ee1fd5"} 503
-- cloneB meanwhile: {"status":"ok"} 200
$ npm run db:up
 Container poke-life-clonea-13aa68-db-1 Healthy 
{"status":"ok"} 200
## port in use
$ npm run dev -w @poke-life/api   (this checkout already runs one)
dev-env: port 21084 (PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout: export PORT=<port>
$ npm run db:reset   (db stopped, 127.0.0.1:20084 held by a python listener)
dev-env: port 20084 (POKE_DB_PORT, derived for this checkout) is held by another process, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
 Container poke-life-clonea-13aa68-db-1 Healthy 
$ npm run dev -w @poke-life/web   (db up; 127.0.0.1:22084, the derived POKE_WEB_PORT, held by a python listener)
dev-env: port 22084 (POKE_WEB_PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout: export POKE_WEB_PORT=<port>
exit=1
```
### Cleanup
```
## cleanup @7797dd0 (docker through scripts/docker.sh -> sg docker; id -nG: ubuntu adm cdrom sudo dip lxd)
-- before (everything labelled poke.checkout):
poke-life-cloneb-bd636d-db-1  Up 21 minutes (healthy)  cloneB
poke-life-clonea-13aa68-db-1  Up 21 seconds (healthy)  cloneA
poke-life-col5-f4067a-db-1  Up 23 minutes (healthy)  col5
poke-life-clonea-13aa68_pgdata  cloneA
poke-life-cloneb-bd636d_pgdata  cloneB
poke-life-col5-f4067a_pgdata  col5
$ (cloneA) npm run db:destroy
> node scripts/dev-env.mjs --destroy
 Container poke-life-clonea-13aa68-db-1 Removed 
 Network poke-life-clonea-13aa68_default Removed 
 Volume poke-life-clonea-13aa68_pgdata Removed 
$ (cloneB) npm run db:destroy
> node scripts/dev-env.mjs --destroy
 Container poke-life-cloneb-bd636d-db-1 Removed 
 Volume poke-life-cloneb-bd636d_pgdata Removed 
 Network poke-life-cloneb-bd636d_default Removed 
$ (col5) npm run db:destroy
> node scripts/dev-env.mjs --destroy
 Container poke-life-col5-f4067a-db-1 Removed 
 Volume poke-life-col5-f4067a_pgdata Removed 
 Network poke-life-col5-f4067a_default Removed 
$ (col43) npm run db:destroy
> node scripts/dev-env.mjs --destroy
-- after:
-- every container and volume on the host (others' untouched):
qa25pr25-db-1  Up 4 minutes (healthy)
1dd9364d5611ac3505dd90e90ad4db3b247cb681bab7b99f5e35ca5047997033
a8a597d48edf58519d64a5279b22c65fa8cf7c4e1442bb045538b8a6a8a95a0e
qa25pr25_pgdata
```


## Comment 7259233694 at 2026-11-29T16:51:44Z

https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7259233694

Reply to the QA review of `1b39b19` (https://github.com/KaneNguyen03/poke-life/pull/24#pullrequestreview-6103546948). Head is now `157617e`. I reproduced every finding red before fixing it. Red and green logs: https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7259228088

- **B1** fixed (`a042197`): `AGENTS.md` moved to #27 (harness label; it documents this PR and merges right after it). `plan-scope` on `157617e`: `guards: from the base commit a9e920c…` then `Route: fix between plan PRs. 9 changed.`
- **S1** fixed (`382f9c6`): `dev-env --export` prints nothing unless the arguments name `compose.dev.yml`. For that file it prints only the project, volume, database name, port and `POKE_CHECKOUT`. Your prod-style file now keeps `secret@db:5432` and `3000` through `scripts/docker.sh`.
- **S2** fixed (`382f9c6`, `7797dd0`): one source of truth, the root `.env`. `npm ci` (root postinstall) and every wrapped script rewrite a marked block of the derived values at its end, and replace a stale `DATABASE_URL` or `PORT` with a notice. Every tool already reads `.env`. `npm start` now does too. The table in the comment covers 11 start paths in two clones at once; each lands on its own port and database, including #19's fixture command and `npx prisma`/`npx vitest`.
- **S3** fixed (`382f9c6`): every wrapped command checks that `POKE_DB_PORT` is free or published by this checkout's own container (label `poke.checkout` = the checkout path). Otherwise it stops, naming the holder and `POKE_DB_PORT`. Each checkout also has its own database name (`poke_<hash>`), so a path that skips the check (`npx prisma` in col43) gets `Database poke_ee607a does not exist` instead of col5's data. col5's 555 survived every col43 command.
- **S4** fixed (`382f9c6`): `COMPOSE_PROJECT_NAME` is pinned to this checkout's project for the dev file, with a notice. `db:destroy` (now `dev-env --destroy`) lists the project's containers and volumes and refuses, listing each one, if any was created by another checkout. That also covers N4: an exported `POKE_DB_PROJECT` naming another checkout's project is refused, and works from the checkout that created it.
- **S5** fixed (`382f9c6`, `157617e`): `scripts/dev-env.test.mjs`, 10 cases against a copy of the script with a fake `docker.sh`. It runs first in `npm test -w @poke-life/api`, which is the existing `unit` job (since #18 the job calls workspace scripts, not the root `npm test`). All of your M1–M7 and four new mutants (S1, S4 ×2, S3) fail it; it shows in the `unit` log as `ℹ tests 10 / pass 10`.
- **N1** not changed here: `docs/v2-plan.md` is outside this PR's paths (and a fix may not touch it). #27's `AGENTS.md` tells agents to curl the derived `PORT`. PR 1's `curl localhost:3000` still needs `$PORT`.
- **N3** taken in #27: the example now says `export POKE_DB_PORT=…`, and the error message says export too.
- **N6** identified, not fixed: the flaky test is `src/health/readyz.int.test.ts` "returns 200" (got 503). It fails about 1 in 3 when two suites run at once on this host. The first `select 1` opens a cold connection and has `READY_TIMEOUT_MS = 1000`. Each clone failed against its own database, so isolation is not involved. It is outside this PR's scope (`apps/api/src`).


