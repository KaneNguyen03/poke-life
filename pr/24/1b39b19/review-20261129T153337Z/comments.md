## Comment 7257730050 at 2026-11-29T14:59:15Z

https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7257730050

## Verification logs (two fresh clones of f08b25c, run from an agent without the docker group)

```
## derived values
-- cloneA
POKE_DB_PROJECT=poke-life-clonea-f87f19
POKE_DB_VOLUME=poke-life-clonea-f87f19_pgdata
POKE_DB_PORT=20114
DATABASE_URL=postgresql://poke:poke@127.0.0.1:20114/poke
PORT=21114
POKE_WEB_PORT=22114
-- cloneB
POKE_DB_PROJECT=poke-life-cloneb-f69562
POKE_DB_VOLUME=poke-life-cloneb-f69562_pgdata
POKE_DB_PORT=20110
DATABASE_URL=postgresql://poke:poke@127.0.0.1:20110/poke
PORT=21110
POKE_WEB_PORT=22110
## before (id -nG: ubuntu adm cdrom sudo dip lxd)
DRIVER    VOLUME NAME
## npm ci: A=0 B=0; concurrent npm run db:reset tails:
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }
readyz :21114 -> {"status":"ok"} 200
readyz :21110 -> {"status":"ok"} 200
## separation: change rice kcal in A, read A and B
UPDATE 1
-- A:
 slug | kcal_per_portion 
------+------------------
 rice |              999
(1 row)

-- B:
 slug | kcal_per_portion 
------+------------------
 rice |              240
(1 row)

## A db:reset while B runs test:int
B int: 14:51:39.647760971 -> 14:52:10.407119404
A reset: 14:51:41.664249925 A db:reset exit=0 14:52:11.389090959 
 Test Files  4 passed (4)
      Tests  36 passed (36)
B test:int exit=0
## after: B rice + readyz
rice|240
{"status":"ok"} 200
## PR 3 live scenario, cloneA (id -nG: ubuntu adm cdrom sudo dip lxd)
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

$ curl localhost:21114/api/v1/readyz
{"status":"ok"} 200
$ scripts/docker.sh compose -f infra/compose.dev.yml stop db
 Container poke-life-clonea-f87f19-db-1 Stopping 
 Container poke-life-clonea-f87f19-db-1 Stopped 
{"status":"unavailable"} 503
-- B meanwhile:
{"status":"ok"} 200
$ npm run db:up
 Container poke-life-clonea-f87f19-db-1 Waiting 
 Container poke-life-clonea-f87f19-db-1 Healthy 
{"status":"ok"} 200
## port in use: derived PORT (this checkout's API already running)
$ npm run dev -w @poke-life/api
dev-env: port 21114 (PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout, e.g. export PORT=<port>
## port in use: exported POKE_DB_PORT=20110 (cloneB's database)
dev-env: port 20110 (POKE_DB_PORT, set in your environment) is already in use by another process.
Pick a free port and export it for every command in this checkout, e.g. export POKE_DB_PORT=<port>
## restore
 Container poke-life-clonea-f87f19-db-1 Healthy 
{"status":"ok"} 200
## port in use: derived POKE_DB_PORT (db stopped, 127.0.0.1:20114 held by a python listener)
LISTEN 0      128        127.0.0.1:20114      0.0.0.0:*    users:(("python3",pid=2814362,fd=3))         
$ npm run db:up
dev-env: port 20114 (POKE_DB_PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout, e.g. export POKE_DB_PORT=<port>
exit=1
$ npm run db:reset
dev-env: port 20114 (POKE_DB_PORT, derived for this checkout) is already in use by another process.
Pick a free port and export it for every command in this checkout, e.g. export POKE_DB_PORT=<port>
exit=1
## restore
 Container poke-life-clonea-f87f19-db-1 Healthy 
{"status":"ok"} 200
## web dev in both clones, /api proxied to each clone's API
web :22114 / -> 200  /api/v1/readyz via proxy -> {"status":"ok"} 200
web :22110 / -> 200  /api/v1/readyz via proxy -> {"status":"ok"} 200
## cleanup (id -nG: ubuntu adm cdrom sudo dip lxd; docker via scripts/docker.sh -> sg docker)
-- before:
poke-life-clonea-f87f19-db-1  Up 58 seconds (healthy)  127.0.0.1:20114->5432/tcp
poke-life-cloneb-f69562-db-1  Up 4 minutes (healthy)  127.0.0.1:20110->5432/tcp
DRIVER    VOLUME NAME
local     poke-life-clonea-f87f19_pgdata
local     poke-life-cloneb-f69562_pgdata
$ (cloneA) npm run db:destroy
 Volume poke-life-clonea-f87f19_pgdata Removing 
 Network poke-life-clonea-f87f19_default Removing 
 Volume poke-life-clonea-f87f19_pgdata Removed 
 Network poke-life-clonea-f87f19_default Removed 
$ (cloneB) npm run db:destroy
 Volume poke-life-cloneb-f69562_pgdata Removing 
 Network poke-life-cloneb-f69562_default Removing 
 Volume poke-life-cloneb-f69562_pgdata Removed 
 Network poke-life-cloneb-f69562_default Removed 
-- after:
DRIVER    VOLUME NAME
-- other containers untouched:
pr4a-sf-db-1  Up 9 minutes (healthy)
```


