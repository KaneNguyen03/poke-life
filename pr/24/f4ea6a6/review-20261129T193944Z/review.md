# Review 6104461401 on #24

- Reviewed commit: `f4ea6a6585ca5bf20826f2a65e5d8c4d4038d507`
- Submitted: 2026-11-29T19:39:44Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/24#pullrequestreview-6104461401

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `f4ea6a6` (third review of #24; the head did not move while I worked). I used fresh clones of `f4ea6a6` and a local merge of `f4ea6a6` with `main` at `07b77b8` (#25). Load stayed low this time (load average 2–5), and nothing failed on a timeout.

My three Should-fix items from `157617e` are closed. #25's `WEB_ORIGINS` and `REGISTRATION_ENABLED` work end to end on the merge with `main`. The `eval` resists hostile paths and variables, and `db:destroy` refused every decoy.

Three gaps remain:
1. An exported value is written into the `.env` block, and the readers that do not resync (`node --env-file`, `npm start`) then silently use it in later commands.
2. `prisma.config.ts` now cannot load without `scripts/dev-env.mjs` and a writable checkout.
3. The self-test misses 8 of 14 fresh wrong changes. One of the misses restores a command injection, and two others undo this round's S3 fix.

## Core check on `f4ea6a6`

Clone B started from the pre-#24 `.env.example` (5432, 3000). After `npm ci`, the old comment lines about 5432 were gone too.
- **Concurrent resets:** `db:reset` in both at once (19:02:22 to 19:02:46) exited 0 in both. Both APIs returned `readyz` 200, A on 21765 and B on 21598.
- **Separate data:** rice set to 999 in A still read 240 in B.
- **Reset during tests:** B's `test:int` (19:03:01 to 19:03:20, 37/37) overlapped A's `db:reset` (19:03:03 to 19:03:19). B's `readyz` was 200 in every sample.

## My Should-fix items on `157617e`, re-run

- **S1 (exported `DATABASE_URL` splits `db:reset`): closed.** Running #22's skill exports (`DATABASE_URL=…:20765/poke`) gives `npm run db:reset` → exit 1, `dev-env: DATABASE_URL is exported and names 127.0.0.1:20765/poke, not this checkout's database (127.0.0.1:20765/poke_388f03)`. The full map is below.
- **S2 (self-test gaps): closed for my old list.** I re-ran old N1, N3, N6, N12 and N13: each fails the self-test now. Old N10 (no signal forwarding) does not fail; it makes the self-test hang (killed after more than 5 minutes). CI's `timeout-minutes: 10` would still turn it red. The hang also leaves the test's child process running: one from a run at 18:05 today, before my review, is still alive as pid 3863518 waiting on `/tmp/dev-env-test-EgqDn4/c13` (not mine; I left it alone).
- **S3 (copied `.env`): closed for the tools.** With A's `.env` copied into B:
  - `npx prisma migrate status` → `dev-env: .env was written for checkout /tmp/qa24t/cloneA; now this checkout's values.` / `database "poke_5949eb" … at "127.0.0.1:20598"`;
  - `npx vitest run --project int` → the same notice, then 37/37 on B's database.

  The readers that do not resync still trust the copied block (S1 below).

## Exported `DATABASE_URL` (item 2)

Run from clone A (own database `127.0.0.1:20765/poke_388f03`); B's database is `127.0.0.1:20598/poke_5949eb`:

| `DATABASE_URL` exported | root `db:reset`, `db:migrate`, `db:seed` | `db:migrate -w` / `db:seed -w` | `npx prisma migrate status` |
|---|---|---|---|
| this checkout's | run, all on `poke_388f03` | `poke_388f03` | `poke_388f03` |
| another checkout's | exit 1, names `127.0.0.1:20598/poke_5949eb` | **migrate and seed B's database** (by design: "used as is") | B's |
| off host `10.255.255.1:5432/poke` | exit 1 | P1001 (seed timed out at 60 s) | P1001 |
| `not-a-url` | exit 1, `DATABASE_URL is exported but is not a URL` | P1013; seed `EAI_AGAIN base` | P1013 |
| #22's skill (`…:20765/poke`) | exit 1 | migrate and seed database `poke` | `poke` |

- **One command, one database:** `db:reset` either acts on one database or refuses. The workspace scripts and the tools follow the exported URL, as documented.
- **CI is unchanged.** I ran the jobs on the merge with `main`, against a throwaway Postgres with CI's variables and `.env` deleted first, as on a fresh runner:
  - `api`: migrate (applied), seed twice, `test:int` 52/52;
  - `migrate-diff`: `migrate deploy` (no pending), `migrate diff --exit-code` → 0;
  - `unit`: the workspace tests, the dev-env self-test 18/18, and the API tests 39/39.

  The `build` smoke test starts `dist/main.js` with its own environment and reads no `.env`. All checks on the PR are green.

## Resync on config load (item 3)

- **Concurrency:** 40 concurrent `dev-env.mjs --sync` runs with 4 different exported `PORT` values left one block, one `PORT` line, `JWT_SECRET` kept, no `.env.*.tmp` behind, and a file `process.loadEnvFile` parses. Four `npx prisma migrate status` and two `npx vitest list` runs at once left `.env` byte-identical. The write is a temporary file plus `rename`, so it is atomic.
- **Missing `.env`:** recreated from `.env.example`, and `npx prisma` reached this checkout's database.
- **In CI:** it runs (`npm ci` creates `.env`, and `prisma generate` loads the config). The block then holds CI's exported URL, and every job behaves as before (above).
- **Read-only `.env` and read-only directory:** see S2 and the notes.

## #25 variables on the merge with `main` (item 4)

- **No overlap, clean merge:** #24 and #25 change no file in common, and the merge is clean: the merge's diff against `main` is exactly the PR's 10 files.
- **Names and formats match** `config.schema.ts`:
  - `REGISTRATION_ENABLED=false` is in the `z.enum(['true','false'])` set.
  - `WEB_ORIGINS=http://localhost:22498,http://127.0.0.1:22498` is a comma list of exact origins.
- **Live run:** `npm run db:reset`, then `npm run dev` in the merge. Vite prints `Local: http://localhost:22498/`, and `readyz` through the web proxy is 200.
  - Login through the proxy as `customer@dev.poke` → 200, cookie `poke_rt_customer`.
  - `POST /api/v1/auth/refresh` through the proxy with `X-Requested-With: poke-web` and `Origin: http://localhost:22498` → **200**, so the proxy keeps the browser's Origin.
  - `Origin: http://127.0.0.1:22498` passes the origin check (its 401 is `refresh-reused`, the token having just rotated).
  - `http://localhost:5173` and `http://localhost:22499` → 403 `FORBIDDEN`.

## `eval` in `scripts/docker.sh` (item 5)

- **What is evaluated:** only the stdout of `dev-env.mjs --export`, which is `export KEY='value'` lines. The keys are fixed. Every value, including `POKE_CHECKOUT` (the path) and any exported variable, goes through `quote()`, which closes, escapes and reopens on `'` (`scripts/dev-env.mjs:61`). Warnings go to stderr. Branch names never enter.
- **Hostile path:** a checkout at `/tmp/qa24t/evil/a b'c"$(touch /tmp/qa24t/PWNED1);d\`touch /tmp/qa24t/PWNED2\`` and one at `/tmp/qa24t/evil2/q'$(touch PWNED9)'q`. `scripts/docker.sh compose … config` shows the path verbatim in the label, `npm run db:up` started the container, `psql` opened `poke_54404b`, and `db:destroy` removed it.
- **Hostile variables and arguments:** `POKE_DB_PROJECT='x$(touch …)'` (compose rejects the name), `POKE_DB_NAME="n';touch …;'"`, `POKE_DB_PORT='1;touch …'`, `POKE_DB_VOLUME='$(touch …)'`, and an argument `';touch …'`.
- **Result:** **no payload file was created.**

## `db:destroy` against decoys (item 6)

Run from a throwaway checkout `dz`, with these exports:

| Export | Result |
|---|---|
| `POKE_DB_PROJECT` = clone B's project | refused, names B's container and volume |
| `POKE_DB_PROJECT` = my unlabelled compose decoy `qa24t-decoy` | refused, `(checkout: unknown)` |
| `POKE_DB_PROJECT=qa24t-decoy POKE_CHECKOUT=` | refused |
| `POKE_DB_PROJECT=poke-life-dev` | exit 0, nothing to remove |
| `POKE_DB_VOLUME` = B's or the decoy's volume | compose `Skipped Volume belongs to project …`; dz's own volume is left behind (small leak, as before) |
| `COMPOSE_PROJECT_NAME` (×2), `POKE_CHECKOUT=/tmp/qa24t/cloneB`, `POKE_DB_NAME=poke`, a foreign `DATABASE_URL` | dz's own project only |
| `DOCKER_CONTEXT=nonexistent` | `cannot list Docker containers and volumes; nothing removed.` |

B and the decoy survived every run.

## Should fix

**S1. An exported override is written into the `.env` block, and the readers that do not resync then silently use it, or a copied block, in later commands.** This includes PR 4a's fixture command.
`syncEnvFile` writes `values`, which prefer the environment (`scripts/dev-env.mjs:41-58`). So one command with B's URL exported leaves it in A's `.env`, and the next command, with nothing exported, reads it:
```
$ DATABASE_URL=<B's URL> npx prisma migrate status      → database "poke_5949eb" at 127.0.0.1:20598
$ grep ^DATABASE_URL= .env                              → DATABASE_URL=postgresql://poke:poke@127.0.0.1:20598/poke_5949eb
$ node --env-file-if-exists=../../.env … test/fixtures/main.ts   (PR 4a's command, nothing exported)
$ curl 127.0.0.1:21765/api/v1/readyz                    → 200
$ stop B's database                                     → A's fixture: 503 "The database does not answer." (A's own database is up)
```
- **Copied `.env`:** the same happens. `node --env-file` and `npm start -w @poke-life/api` (`node --env-file-if-exists=../../.env dist/main.js`) do not resync, so they read the other checkout's `DATABASE_URL`.
- **Fix:**
  - write the derived values, not the exports, into the block. An export already reaches every wrapped process through the environment, and `node --env-file` and Prisma both keep the environment's value.
  - run `npm start` through `dev-env` (it is in this PR's `apps/api/package.json`).

  #27's sentence "The block follows the last command that wrote it" would change with that fix.

**S2. `prisma.config.ts` now cannot load without `scripts/dev-env.mjs` and a writable checkout, even when `DATABASE_URL` is exported.**
```
scripts/dev-env.mjs absent, DATABASE_URL exported → Error: Cannot find module '…/scripts/dev-env.mjs' … Failed to load config file "…/apps/api"
checkout directory read-only                     → Error: EACCES: permission denied, open '…/.env.4126873.tmp' … Failed to load config file
```
PR 21a's `deploy.sh` runs migrations in the production image (design: "pull, migrate, restart"). An image that ships `apps/api` without `scripts/` fails to migrate. The same applies to `vitest.config.ts`.

**Fix:** sync only when `scripts/dev-env.mjs` exists, and ignore a failed sync when `DATABASE_URL` is already set.

**S3. The self-test catches 6 of 14 fresh wrong changes. Two of the misses matter most: one restores command injection through a checkout path, and two others remove this round's S3 fix.**
None of these is from my earlier lists. Each was run with `node --test scripts/dev-env.test.mjs` (18 cases, 18/18 on the head):

| Wrong change | Caught |
|---|---|
| F1 the URL check ignores the database name | yes |
| F2 the URL check ignores the host (a remote host on the same port and name passes) | no |
| F3 root `db:up` without `--own-db` | yes |
| F4 block without `POKE_CHECKOUT` | yes |
| F5 the pre-#24 comment lines are kept | no |
| F6 `WEB_ORIGINS` lists localhost only | yes |
| F7 `prisma.config.ts` without the resync | **no** |
| F8 `vitest.config.ts` without the resync | **no** |
| F9 `docker.sh` runs `eval $exports` unquoted | no |
| F10 `docker.sh` back to `eval "$(…)" \|\| exit 1` | yes |
| F11 `vite.config.ts` syncs without the web port check | no |
| F12 `quote()` no longer escapes `'` | **no** |
| F13 the `--own-db` check removed | yes |
| F14 a `DATABASE_URL` that is not a URL is accepted by the root scripts | no |

F12, run against a real checkout at `/tmp/qa24t/evil2/q'$(touch PWNED9)'q` with the mutated `dev-env.mjs`:
```
$ scripts/docker.sh compose -f infra/compose.dev.yml config
$ find … -name 'PWNED*'  → /tmp/qa24t/evil2/q'$(touch PWNED9)'q/PWNED9      (real code: 0 files)
```
- **F7 and F8:** each is the whole of this round's S3 fix, and it can be lost with every check green.
- **F14:** lets `db:reset` drop the schema and then fail on the URL.
- **Suggested cases:** a path containing `'$(…)'` through the real `docker.sh`, and running a tool's config (`npx prisma` or the config module) against a stale block.
- **Also:** the signal test could carry a timeout and kill its child when it fails.

## Notes

- **N1.** A read-only `.env` (0444) holding a stale block is replaced without a word, and its mode becomes 0664 (`rename` over the file).
- **N2.** `node --watch --env-file` restarts the API whenever the block changes, for example when a tool resyncs a copied `.env`. Through the web proxy, during that restart: `http proxy error: /api/v1/readyz … ECONNREFUSED 127.0.0.1:21598`. A few seconds later it answered 200.
- **N3.** `npm run dev -w @poke-life/web` now also checks the database port: `vite.config.ts` calls `dev-env --free POKE_WEB_PORT`, which adds `POKE_DB_PORT` when `DATABASE_URL` is not exported. So the web dev server alone stops when another checkout's container holds this checkout's database port (code read, not run).
- **N4.** `.env.example` still says "Until #25 merges the API does not read these". #25 has merged.
- **N5.** #22's `run-live-scenario` skill still exports `DATABASE_URL=…/$POKE_DB_PORT/poke` and `COMPOSE_PROJECT_NAME`. On this head, its `npm run db:reset` now **stops loudly** (above) instead of silently not resetting. #22 must drop both exports and tear down with `npm run db:destroy`.
- **N6. Plan scenarios on `f4ea6a6`, as written:**
  - **PR 1** fails: the page shows "Poke Life v2" and `git show v1-2024:src/main.ts` prints, but `curl localhost:3000/api/v1/healthz` → 000. The API answers on `$PORT`.
  - **PR 3** passes: the count is 20, a second seed exits 0, and `readyz` went 200 → 503 after `stop db` → 200 after `db:up`.
  - **PR 4a** passes through `127.0.0.1` (`.1` ×11 → 10×200 then 429, `.2` → 200; empty list, alternating → 429 on the 11th). Through `localhost`, `.2` gets 429, because curl connects over `::1`, outside `TRUSTED_PROXY_IPS`.
  - My proposed plan line still stands, for the PR that owns `docs/v2-plan.md`. After line 10: *"Ports are per checkout: `npm run dev:env` prints them. Curl the API at `127.0.0.1:$PORT`, not `localhost:3000`. PR 1's scenario runs with `PORT=3000` exported."*
- **N7.** N4 and N7 from my last review (orphaned containers of deleted checkouts, the plan line) remain open by the author's choice. So does the persistent override.

## Not verified

- I did not re-run the author's 11 additional mutations.
- I tested the web origin with curl through the Vite proxy, not a browser: there is no login page yet.

All my containers, volumes, networks, clones and test directories are removed. The volumes left are the two that were there before (`1dd9364d…`, `a8a597d4…`).

This head may merge. Conditions:
1. A follow-up fix PR closes S1 (derived values in the block, `npm start` through `dev-env`) and S3 (tests for F7, F8, F12, F14).
2. S2 is fixed before PR 21a starts.
3. #27 merges right after this.

Verdict: pass with conditions

