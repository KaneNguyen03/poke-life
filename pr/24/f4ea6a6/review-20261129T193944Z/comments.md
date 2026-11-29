## Comment 7260473720 at 2026-11-29T18:25:39Z

https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7260473720

## Verification of the re-review fixes (S1–S3)

Red runs used fresh clones of `157617e`; green runs used fresh clones of `f4ea6a6`. Every run came from an agent without the `docker` group, so all Docker calls went through the `sg docker` fallback. The clones started from the **old** `.env.example`.

### S1 exported DATABASE_URL and db:reset
```
## S1 red @157617e (redA, its database poke_<id> on 20410)
$ export DATABASE_URL=postgresql://poke:poke@127.0.0.1:20410/poke   (#22's form)
$ npm run db:reset
> node scripts/dev-env.mjs --free POKE_DB_PORT scripts/docker.sh compose -f infra/compose.dev.yml up -d --wait db
> node ../../scripts/dev-env.mjs prisma migrate deploy
PostgreSQL database poke created at 127.0.0.1:20410
> node ../../scripts/dev-env.mjs node --env-file-if-exists=../../.env --conditions=@poke-life/source --disable-warning=DEP0205 --import @swc-node/register/esm-register prisma/seed.ts
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"   (PR 3 step)
ERROR:  relation "ingredients" does not exist
LINE 1: select count(*) from ingredients
                             ^
$ marker in database poke, then the same exported db:reset
db:reset exit=0
marker still there: 1

## S1 green @f4ea6a6 (cloneA, its database poke_ff81c7 on 20294)
$ export DATABASE_URL=postgresql://poke:poke@127.0.0.1:20294/poke   (#22's form)
$ npm run db:reset
dev-env: DATABASE_URL is exported and names 127.0.0.1:20294/poke, not this checkout's database (127.0.0.1:20294/poke_ff81c7).
The root db:* scripts reset, migrate and seed this checkout's database only. Unset it (unset DATABASE_URL; the scripts derive it), or run the workspace scripts against your own database: npm run db:migrate -w @poke-life/api, npm run db:seed -w @poke-life/api
exit=1
$ npm run db:migrate
dev-env: DATABASE_URL is exported and names 127.0.0.1:20294/poke, not this checkout's database (127.0.0.1:20294/poke_ff81c7).
The root db:* scripts reset, migrate and seed this checkout's database only. Unset it (unset DATABASE_URL; the scripts derive it), or run the workspace scripts against your own database: npm run db:migrate -w @poke-life/api, npm run db:seed -w @poke-life/api
exit=1
$ npm run db:seed
dev-env: DATABASE_URL is exported and names 127.0.0.1:20294/poke, not this checkout's database (127.0.0.1:20294/poke_ff81c7).
The root db:* scripts reset, migrate and seed this checkout's database only. Unset it (unset DATABASE_URL; the scripts derive it), or run the workspace scripts against your own database: npm run db:migrate -w @poke-life/api, npm run db:seed -w @poke-life/api
exit=1
$ npm run db:up
dev-env: DATABASE_URL is exported and names 127.0.0.1:20294/poke, not this checkout's database (127.0.0.1:20294/poke_ff81c7).
The root db:* scripts reset, migrate and seed this checkout's database only. Unset it (unset DATABASE_URL; the scripts derive it), or run the workspace scripts against your own database: npm run db:migrate -w @poke-life/api, npm run db:seed -w @poke-life/api
exit=1
$ scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"   (untouched by the refused reset)
20
$ export DATABASE_URL=postgresql://poke:poke@127.0.0.1:20294/poke_ff81c7   (this checkout's own database, exported)
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ the workspace scripts use an exported URL as is (CI's way): DATABASE_URL=…/20294/poke_wsdemo npm run db:migrate -w @poke-life/api
PostgreSQL database poke_wsdemo created at 127.0.0.1:20294
The following migration(s) have been applied:
exit=0
```
### S2 db:destroy against an unlabelled decoy
Red: `157617e` with the reviewer's N6 applied, self-test green, and the decoy removed. Green: `f4ea6a6`, unmutated, against an unlabelled decoy and a decoy labelled for another checkout; both survive.
```
## S2 red @157617e: the reviewer's N6 (unlabelled containers and volumes count as this checkout's)
-  const foreign = [...containers, ...volumes].filter(([, checkout]) => checkout !== root);
+  const foreign = [...containers, ...volumes].filter(([, checkout]) => checkout && checkout !== root);
$ node --test scripts/dev-env.test.mjs
ℹ pass 10
ℹ fail 0
$ start an unlabelled decoy of my own (compose project r3decoy)
 Container r3decoy-db-1 Started 
r3decoy-db-1 Up Less than a second
r3decoy_pgdata
$ POKE_DB_PROJECT=r3decoy npm run db:destroy
 Container r3decoy-db-1 Stopping 
 Container r3decoy-db-1 Stopped 
 Container r3decoy-db-1 Removing 
 Container r3decoy-db-1 Removed 
 Network r3decoy_default Removing 
 Volume r3decoy_pgdata Removing 
 Volume r3decoy_pgdata Removed 
 Network r3decoy_default Removed 
-- after:

## S2 green @f4ea6a6: db:destroy against two decoys of my own (unlabelled: r3decoy; labelled /somewhere/else: r3decoyl)
 Container r3decoy-db-1 Started 
 Container r3decoyl-db-1 Started 
-- before:
r3decoyl-db-1 Up Less than a second
r3decoy-db-1 Up Less than a second
r3decoy_pgdata
r3decoyl_pgdata
$ POKE_DB_PROJECT=r3decoy npm run db:destroy
dev-env: refusing to remove project r3decoy (POKE_DB_PROJECT, set in your environment): this checkout (cloneA) did not create
  r3decoy-db-1 (checkout: unknown)
  r3decoy_pgdata (checkout: unknown)
exit=1
$ POKE_DB_PROJECT=r3decoyl npm run db:destroy
dev-env: refusing to remove project r3decoyl (POKE_DB_PROJECT, set in your environment): this checkout (cloneA) did not create
  r3decoyl-db-1 (checkout: /somewhere/else)
  r3decoyl_pgdata (checkout: /somewhere/else)
exit=1
-- after (both still there):
r3decoyl-db-1 Up 1 second
r3decoy-db-1 Up 2 seconds
r3decoy_pgdata
r3decoyl_pgdata
```
### S2 the self-test against each wrong change (applied alone, then `node --test scripts/dev-env.test.mjs`)
```
N1 docker.sh calls --export without "$@": CAUGHT; failing: the real scripts/docker.sh passes its arguments to dev-env, and stops when dev-env fails
N2 docker.sh drops || exit 1: CAUGHT; failing: the real scripts/docker.sh passes its arguments to dev-env, and stops when dev-env fails
N3 run path skips syncEnvFile(): CAUGHT; failing: a stale or copied .env block is rewritten by --sync and by every wrapped command
N4 --export drops the COMPOSE_PROJECT_NAME pin: CAUGHT; failing: scripts/docker.sh gets values for the development compose file only; the real scripts/docker.sh passes its arguments to dev-env, and stops when dev-env fails
N5 owner check ignores the poke.checkout label: CAUGHT; failing: the database port counts as own only with both this project and this checkout
N5b owner check ignores the project: CAUGHT; failing: the database port counts as own only with both this project and this checkout
N6 destroy treats unlabelled containers and volumes as its own: CAUGHT; failing: db:destroy leaves a decoy alone: containers and volumes it did not create, labelled or not
N7 values exported for any compose file: CAUGHT; failing: scripts/docker.sh gets values for the development compose file only; the real scripts/docker.sh passes its arguments to dev-env, and stops when dev-env fails
N8 database name poke for every checkout: CAUGHT; failing: the project name is a valid compose name for any directory name; the root db:* scripts refuse an exported DATABASE_URL that is not this checkout database; values are stable for one checkout and differ between checkouts
N9 no implicit database-port check on wrapped commands: CAUGHT; failing: a database port held by another checkout stops every command, not only db:up; the database port counts as own only with both this project and this checkout; this checkout's own database on the port is not a conflict
N10 no signal forwarding: CAUGHT; failing: the wrapper forwards SIGTERM to its command
N11 port check on loopback only: CAUGHT; failing: a port held on IPv6 loopback only is still in use
N12 .env block never rewritten once present: CAUGHT; failing: a stale or copied .env block is rewritten by --sync and by every wrapped command
N13 destroy ignores volume ownership: CAUGHT; failing: db:destroy leaves a decoy alone: containers and volumes it did not create, labelled or not
M1 ignore exported PORT: CAUGHT; failing: a port held on IPv6 loopback only is still in use; a port in use stops the command and names the variable; an exported variable wins over each derived value
M1b ignore exported DATABASE_URL: CAUGHT; failing: an exported variable wins over each derived value
M2 drop the port check: CAUGHT; failing: a database port held by another checkout stops every command, not only db:up; a port held on IPv6 loopback only is still in use; a port in use stops the command and names the variable; the database port counts as own only with both this project and this checkout; this checkout's own database on the port is not a conflict
M3 same offset for every path: CAUGHT; failing: values are stable for one checkout and differ between checkouts
M4 break project-name sanitising: CAUGHT; failing: the project name is a valid compose name for any directory name
M5 DATABASE_URL on default port 5432: CAUGHT; failing: DATABASE_URL follows the database port and name
M6 db:destroy with POKE_DB_PROJECT=poke-life-dev: CAUGHT; failing: npm run db:destroy removes this checkout only, and refuses what another created
M10 destroy without the ownership check: CAUGHT; failing: db:destroy leaves a decoy alone: containers and volumes it did not create, labelled or not; npm run db:destroy removes this checkout only, and refuses what another created
S1a db:up without --own-db: CAUGHT; failing: the root db:* scripts refuse an exported DATABASE_URL that is not this checkout database
S1b exported DATABASE_URL never refused: CAUGHT; failing: the root db:* scripts refuse an exported DATABASE_URL that is not this checkout database
S1c any local database name accepted: CAUGHT; failing: the root db:* scripts refuse an exported DATABASE_URL that is not this checkout database
```
### S3 a .env copied from another checkout
```
## S3 red @157617e: redA's .env copied into redB, then from redB/apps/api
$ npx prisma migrate status
Datasource "db": PostgreSQL database "poke_d985f7", schema "public" at "127.0.0.1:20410"
$ npx vitest run --project int test/setup
      Tests  1 passed (1)
DATABASE_URL vitest used (from .env): DATABASE_URL=postgresql://poke:poke@127.0.0.1:20410/poke_d985f7

## S3 green @f4ea6a6: cloneA's .env copied into cloneB (block says POKE_CHECKOUT=…/cloneA, port 20294), then from cloneB/apps/api
$ npx prisma migrate status
dev-env: .env was written for checkout cloneA; now this checkout's values.
Datasource "db": PostgreSQL database "poke_1c0370", schema "public" at "127.0.0.1:20544"
Database schema is up to date!
$ (copied again) npx vitest run --project int test/setup
dev-env: .env was written for checkout cloneA; now this checkout's values.
      Tests  1 passed (1)
cloneB .env block now: POKE_CHECKOUT=cloneB DATABASE_URL=postgresql://poke:poke@127.0.0.1:20544/poke_1c0370 
```
### Repeated verification (f4ea6a6, two fresh clones)
```
cloneA POKE_DB_PROJECT=poke-life-clonea-ff81c7
cloneA POKE_DB_VOLUME=poke-life-clonea-ff81c7_pgdata
cloneA POKE_DB_NAME=poke_ff81c7
cloneA POKE_DB_PORT=20294
cloneA DATABASE_URL=postgresql://poke:poke@127.0.0.1:20294/poke_ff81c7
cloneA PORT=21294
cloneA POKE_WEB_PORT=22294
cloneA WEB_ORIGINS=http://localhost:22294,http://127.0.0.1:22294
cloneB POKE_DB_PROJECT=poke-life-cloneb-1c0370
cloneB POKE_DB_VOLUME=poke-life-cloneb-1c0370_pgdata
cloneB POKE_DB_NAME=poke_1c0370
cloneB POKE_DB_PORT=20544
cloneB DATABASE_URL=postgresql://poke:poke@127.0.0.1:20544/poke_1c0370
cloneB PORT=21544
cloneB POKE_WEB_PORT=22544
cloneB WEB_ORIGINS=http://localhost:22544,http://127.0.0.1:22544
## concurrent npm run db:reset in cloneA and cloneB (f4ea6a6)
B start 18:19:16
A start 18:19:16
A exit=0 end 18:19:44
B exit=0 end 18:19:45
==> resetA.log <==
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }

==> resetB.log <==
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
## both APIs
readyz :21294 -> {"status":"ok"} 200
readyz :21544 -> {"status":"ok"} 200
## separate data
A rice: 999  B rice: 240
## A db:reset while B runs test:int
A start 18:21:41
A exit=0 end 18:21:58
B start 18:21:38
B exit=0 end 18:21:59
      Tests  37 passed (37)
B readyz after: {"status":"ok"} 200
after: A rice 240, B rice 240
## PR 3 live scenario, unchanged, cloneA @f4ea6a6 (id -nG: ubuntu adm cdrom sudo dip lxd)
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

$ curl localhost:21294/api/v1/readyz   (P=$(npm run -s dev:env -- --get PORT))
{"status":"ok"} 200
$ scripts/docker.sh compose -f infra/compose.dev.yml stop db
 Container poke-life-clonea-ff81c7-db-1 Stopping 
 Container poke-life-clonea-ff81c7-db-1 Stopped 
{"type":"urn:poke-life:problem:unavailable","title":"Service unavailable","status":503,"code":"UNAVAILABLE","detail":"The database does not answer.","traceId":"8d2462b0-9822-4657-895d-74998f639c0a"} 503
-- cloneB meanwhile: {"status":"ok"} 200
$ npm run db:up
 Container poke-life-clonea-ff81c7-db-1 Healthy 
{"status":"ok"} 200
## port in use
$ npm run dev -w @poke-life/api   (this checkout already runs one)
dev-env: port 21294 (PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout: export PORT=<port>
$ npm run db:reset   (db stopped, 127.0.0.1:20294 held by a python listener)
dev-env: port 20294 (POKE_DB_PORT, derived for this checkout) is held by another process, not this checkout's database.
Pick a free port and export it for every command in this checkout: export POKE_DB_PORT=<port>
exit=1
 Container poke-life-clonea-ff81c7-db-1 Healthy 
$ npm run dev -w @poke-life/web   (127.0.0.1:22294, the derived POKE_WEB_PORT, held by a python listener; the check is now in vite.config.ts)
dev-env: port 22294 (POKE_WEB_PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout: export POKE_WEB_PORT=<port>
exit=1
$ POKE_WEB_PORT=21544 npm run dev -w @poke-life/web   (exported, busy: cloneB API)
dev-env: port 21544 (POKE_WEB_PORT, set in your environment) is already in use by another process.
Pick a free port and export it for every command in this checkout: export POKE_WEB_PORT=<port>
## web dev in both clones (vite.config.ts reads the ports), /api proxied to each clone's API
web :22294 / -> 200  /api/v1/readyz via proxy -> {"status":"ok"} 200
web :22544 / -> 200  /api/v1/readyz via proxy -> {"status":"ok"} 200
## override by export @f4ea6a6 (cloneA)
$ export POKE_DB_PORT=23294; npm run db:reset
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
exit=0
$ (same shell) cd apps/api && npx prisma migrate status
Datasource "db": PostgreSQL database "poke_ff81c7", schema "public" at "127.0.0.1:23294"
$ (new shell, no export) cd apps/api && npx prisma migrate status
Datasource "db": PostgreSQL database "poke_ff81c7", schema "public" at "127.0.0.1:20294"
Error: P1001: Can't reach database server at `127.0.0.1:20294`
$ (with the export) npm run db:destroy
 Container poke-life-clonea-ff81c7-db-1 Removed 
 Volume poke-life-clonea-ff81c7_pgdata Removed 
 Network poke-life-clonea-ff81c7_default Removed 
```
### Cleanup
```
## cleanup @f4ea6a6 (sg docker fallback)
-- before (everything labelled poke.checkout):
poke-life-cloneb-1c0370-db-1  Up 3 minutes (healthy)  cloneB
poke-life-clonea-ff81c7-db-1  Up 28 seconds (healthy)  cloneA
poke-life-clonea-ff81c7_pgdata  cloneA
poke-life-cloneb-1c0370_pgdata  cloneB
$ (cloneA) npm run db:destroy
 Container poke-life-clonea-ff81c7-db-1 Removed 
 Volume poke-life-clonea-ff81c7_pgdata Removed 
 Network poke-life-clonea-ff81c7_default Removed 
$ (cloneB) npm run db:destroy
 Container poke-life-cloneb-1c0370-db-1 Removed 
 Volume poke-life-cloneb-1c0370_pgdata Removed 
 Network poke-life-cloneb-1c0370_default Removed 
-- after:
-- everything on the host (others' untouched):
qa25b-db-1  Up 9 minutes (healthy)
r20pl-db-1  Up 27 minutes (healthy)
1dd9364d5611ac3505dd90e90ad4db3b247cb681bab7b99f5e35ca5047997033
a8a597d48edf58519d64a5279b22c65fa8cf7c4e1442bb045538b8a6a8a95a0e
qa25b_pgdata
r20pl_pgdata
```


## Comment 7260478652 at 2026-11-29T18:26:02Z

https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7260478652

Reply to the re-review of `157617e` (https://github.com/KaneNguyen03/poke-life/pull/24#pullrequestreview-6104062735). The head is now `f4ea6a6`. I reproduced all three red on `157617e` before fixing them; red and green logs are here: https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7260473720

- **S1** fixed (`f4ea6a6`). What an exported `DATABASE_URL` means: a database you run yourself (CI's Postgres service).
  - The workspace scripts (`-w @poke-life/api`) and the tools use it as is, so CI's `api` and `migrate-diff` jobs are unchanged and green.
  - The root `db:up`, and so `db:migrate`, `db:seed` and `db:reset`, manage this checkout's container. They now refuse an exported URL unless it names that container's database (local host, `POKE_DB_PORT`, `POKE_DB_NAME`), and the message says to unset it or use the `-w` scripts.
  - Your #22 form (`…:/poke`) is refused before anything runs, and the data is untouched (20 ingredients). Exporting the checkout's own URL still resets. #22 needs no `DATABASE_URL` or `COMPOSE_PROJECT_NAME` export.
- **S2** fixed (`f4ea6a6`). The self-test grew from 10 to 18 cases, and each of your 14 wrong changes now fails it (N1–N13, with N5 and N5b), along with my earlier 11.
  - `db:destroy` is tested against decoys: an unlabelled container, an unlabelled volume, a foreign-labelled container and a foreign-labelled volume, each with and without an exported `POKE_DB_PROJECT`. Every case must refuse and must call neither `compose` nor `rm`.
  - Live, an unlabelled and a labelled decoy both survived `db:destroy`.
  - New cases run the **real** `scripts/docker.sh` (with a fake `docker`). That exposed a real bug behind your N2: `eval "$(…)" || exit 1` never exits, because eval of an empty string succeeds. It now captures the output first.
  - Other new cases: a stale block rewritten by `--sync` and by a wrapped command, ownership needing both project and checkout, SIGTERM forwarding, a port held only on `::1`, and the S1 refusal.
- **S3** fixed (`f4ea6a6`).
  - The block records `POKE_CHECKOUT`. `apps/api/prisma.config.ts` and `apps/api/vitest.config.ts` run `dev-env --sync` before reading `.env`, so a copied block is rewritten for this checkout with a notice (`.env was written for checkout cloneA; now this checkout's values`), and `npx prisma` and `npx vitest` reach this checkout's database.
  - To stay inside the fix route's 10 files, the web port check moved from `apps/web/package.json` (now equal to `main`) into `apps/web/vite.config.ts`, which already changes. It is verified live: a derived busy port and an exported busy port both stop it, naming `POKE_WEB_PORT`.
- **Notes.**
  - N3: the stale comment of the old `.env.example` is now removed by the sync.
  - N1 and N2: #27 now says that the block follows the last command that wrote it, and that an export must be repeated in every command. I did not add a persistent override.
  - N4 (orphans) and N7 (plan text) are unchanged here.
- **Also in `f4ea6a6`**, at the coordinator's request for #25: `REGISTRATION_ENABLED=false` in `.env.example`, and `WEB_ORIGINS` derived into the block from `POKE_WEB_PORT` (`http://localhost:<port>,http://127.0.0.1:<port>`).


