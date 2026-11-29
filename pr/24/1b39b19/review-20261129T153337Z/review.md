# Review 6103546948 on #24

- Reviewed commit: `1b39b191602534e957303777608fe990f2d25713`
- Submitted: 2026-11-29T15:33:37Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/24#pullrequestreview-6103546948

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `1b39b19` (head unchanged for the whole review).

`f08b25c..1b39b19` changes only `AGENTS.md` (`git diff --stat f08b25c 1b39b19` → `AGENTS.md | 18 ++++++++++++++++--`), so the author's runs on `f08b25c` cover the code.

The isolation itself works: I repeated every step of the author's verification and it held. What holds this head is the route guard from #17, which merged while I was reviewing. Four gaps remain where a session still lands on the wrong database or a later PR breaks.

## Blocker

**B1. The `plan-scope` guard from #17 (merged to `main` during this review) fails this PR: a fix may not touch `AGENTS.md`.**
#17's fix route forbids harness files (`scripts/guards/plan-scope.mjs:175-190` on `main`), and `AGENTS.md` is on the harness list (`scripts/guards/harness-change.mjs:12-25`). I ran `main`'s guard on this PR:
```
$ node scripts/guards/plan-scope.mjs --title "fix(dev): one development database and port set per checkout" --body-file body24.md --base 6521a2e --head 1b39b19
Route: fix between plan PRs. 9 changed.
  HARNESS FILE: AGENTS.md (harness changes go in their own PR)
A fix names every file it changes, exactly, under `## Scope`, and touches no harness file.
exit 1
```
Branch protection on `main` is `strict: true`, so this PR has to merge `main` before it can merge. That update runs `pr-guards.yml` (on `synchronize`), and `plan-scope` goes red. `plan-scope` is not a required context yet, but it would be a failing run at the head.
- **Passes:** the title (`pr-title.mjs` → `PR title ok`), 9 files, all 9 named by full path under `## Scope`, and a clean merge with `main` (`git merge-tree`).
- **Way out, for Kane to choose:** move the `AGENTS.md` section into its own harness PR, or add an exemption. The requirement "`AGENTS.md` says how it works" and #17's route conflict, so this is not the author's to resolve alone.

## Should fix

**S1. `scripts/docker.sh` now pushes the dev `DATABASE_URL` and `PORT` into every compose call, including PR 21a's `compose.prod.yml` and `deploy.sh`.**
- `scripts/docker.sh:6` evaluates every value from `dev-env.mjs --export`.
- Design §11.1 says every repo script calls Docker through `scripts/docker.sh`, so PR 21a's `deploy.sh` and its `scripts/docker.sh compose -f infra/compose.prod.yml config` will too.
- For interpolation, compose lets the shell beat the `.env` file.

I ran a minimal prod-style file with `infra/.env` holding `DATABASE_URL=postgresql://poke:secret@db:5432/poke` and `PORT=3000`:
```
== via scripts/docker.sh
      DATABASE_URL: postgresql://poke:poke@127.0.0.1:20840/poke
        published: "21840"
== plain docker, same file
      DATABASE_URL: postgresql://poke:secret@db:5432/poke
        published: "3000"
```
Nothing reports it. `compose.dev.yml` only needs `POKE_DB_PROJECT`, `POKE_DB_VOLUME` and `POKE_DB_PORT`, so `docker.sh` should export only those.

**S2. Any command that skips `dev-env` still reads `DATABASE_URL` and `PORT` from `.env`. With an old `.env` it reaches the old shared database; with a new one it fails. Nothing tells agents to wrap such commands.**
Run in a clone at the head, from `apps/api`:
```
old .env  npx prisma migrate status   → Datasource "db" ... at "127.0.0.1:5432"
old .env  npx vitest run --project int → Error: connect ECONNREFUSED 127.0.0.1:5432
old .env  node --env-file=.env apps/api/dist/main.js → listens on :3000, readyz 503 (aimed at 5432)
new .env  npx prisma migrate status   → Error: Connection url is empty
new .env  npx vitest run --project int → DATABASE_URL is not set: database tests need a Postgres (npm run db:up)
new .env  node --env-file-if-exists=../../.env ... src/main.ts → Invalid environment: DATABASE_URL is not set
```
- `apps/api/prisma.config.ts:5-8` and `apps/api/vitest.config.ts:7-9` load `.env` and still say that this is where the URL comes from locally.
- **#19 depends on this route.** Its PR 4a live-scenario command is `node --env-file-if-exists=../../.env ... test/fixtures/main.ts` (#19, `apps/api/test/fixtures/main.ts:8-10`). Once #19 merges `main`, that scenario fails on a fresh `.env` and reaches 5432 and 3000 on an old one.
- **Later PRs that add a migration will hit it.** They will reach for `npx prisma migrate dev`, which has no npm script.
- `dev-env.mjs` already runs any command (`node scripts/dev-env.mjs <cmd>`). One line in `AGENTS.md` naming it closes the gap; the `vitest.config.ts` and `prisma.config.ts` comments should change with it.

**S3. Two checkouts that derive the same offset silently share one database for every command that does not start it.**
I built a colliding pair, `/tmp/qa24/col/c26` and `/tmp/qa24/col/c44`, both on `POKE_DB_PORT=20531`, and ran `npm run db:reset` in `c26`. Then, in `c44`:
```
npm run db:up       → dev-env: port 20531 (POKE_DB_PORT, derived for this checkout) is already in use   (correct)
npm run test:int    → Tests 36 passed (36)   ← against c26's database
npm run db:seed -w @poke-life/api → Seeded profile dev: {...}   ← wrote into c26's database
```
The API dev server and `test:int` take the same path. This is the failure the PR exists to prevent: a review run against another checkout's data.
- With 1000 offsets, any two of 10 checkouts share one with 4.4% probability; for 30 checkouts it is 36%. This host has 24 poke-life workspaces today, and none of them share an offset (checked).
- **Fix:** when `DATABASE_URL` is derived, have `dev-env` refuse to run if `POKE_DB_PORT` is held by something other than this checkout's own project. `ownDatabaseHolds` (`scripts/dev-env.mjs:51-58`) already exists.

**S4. An exported `COMPOSE_PROJECT_NAME` beats the file's `name:`, so `db:destroy` removes another project's container.**
I started a decoy project of my own (`poke-life-with-space-04cb18`), then in clone A:
```
$ COMPOSE_PROJECT_NAME=poke-life-with-space-04cb18 npm run db:destroy
 Container poke-life-with-space-04cb18-db-1 Removed
 Volume poke-life-clonea-eb96cb_pgdata Skipped Volume belongs to project "poke-life-clonea-eb96cb"
```
Compose's label check protected the volume; the other project's container was removed. The PR 3 scenario's `scripts/docker.sh compose ... exec db psql` would also run in the other project.

`db:reset` stopped only by chance: the port check failed first. The fix is one line: have `dev-env` set `COMPOSE_PROJECT_NAME` to `POKE_DB_PROJECT`, or have `docker.sh` unset it.

**S5. No check covers `scripts/dev-env.mjs`.**
No ESLint, no `tsc`, no test: nothing imports it (`grep`), and `npm run lint` only runs Prettier over it. I made one wrong change at a time. For each I ran Prettier and a copy of the CI `api` job (`db:migrate`, then `db:seed` twice, then `test:int`, all `-w` with `DATABASE_URL` exported). The unit tests pass on M3 too (`191 passed` and so on).

| Mutation | Caught by |
|---|---|
| M1 ignore exported `PORT` | nothing |
| M1b ignore exported `DATABASE_URL` | CI `api` job (FAIL) |
| M2 drop the port check | nothing |
| M3 same offset for every path (`offset = 0`, every checkout → 20000) | nothing (unit 191 passed) |
| M4 break project-name sanitising | nothing* |
| M5 `DATABASE_URL` → default port 5432 | nothing* (CI's own URL is 5432 anyway) |
| M6 `db:destroy` → `POKE_DB_PROJECT=poke-life-dev` | nothing |
| M7 own database never recognised | nothing |

\*Prettier failed on M4 and M5 only because my edits changed the line layout; a formatted mutation passes. So one of eight mutations is caught.

M3 and M6 bring back the exact failure the PR fixes, with every check green. A `scripts/dev-env.test.mjs` run by `npm test` would close this. The PR has 9 of the 10 files the fix route allows (8 if `AGENTS.md` moves out).

## Notes

- **N1. Plan scenarios on `main`:**
  - **PR 1** (`curl localhost:3000`) fails as written unless `PORT=3000` is exported, and 3000 must then be free on a shared host. PR 1 has already merged.
  - **PR 3** ran as written in clone A: `exec db psql` → 20; a second seed → exit 0 and counts unchanged; `readyz` 200; `stop db` → 503 while B stayed 200; `db:up` → 200. Its `curl /api/v1/readyz` names no host, so the agent needs `$PORT`.
  - **PR 4a** names no port and works with `TRUSTED_PROXY_IPS=127.0.0.1 npm run dev -w @poke-life/api` plus curl to `$PORT`. #19's fixture command does not (S2).
  - **PR 21a**'s `127.0.0.1:3000` is the prod stack, which is fine once S1 is fixed.
  - **Recommendation:** "Rules for every PR" should say: ports are per checkout; `npm run dev:env` prints them; curl `localhost:$PORT`. Agents read the plan, and the description's claim that only PR 1 names a port does not stop them reaching for 3000.
- **N2. Sessions in flight.** An old `.env` is ignored by the npm scripts, as claimed: with the old `.env.example` (5432, 3000) in place, the API process had `PORT=21840` and `DATABASE_URL=…:20840`. No `poke-life-dev` container or volume exists on this host right now (`docker ps -a` and `volume ls` show only `pr4a-sf`). If a session recreates one before it merges `main`, only the PR body says to remove it; `AGENTS.md` does not mention `poke-life-dev`. While it runs, the S2 routes can still reach it.
- **N3.** The `AGENTS.md` example `POKE_DB_PORT=20110 npm run db:up` is a one-shot prefix. The next plain `npm run db:up` recreated the container back on 20840, and the API started in between returned 503. The error message says `export`, so the example should too.
- **N4.** An exported `POKE_DB_PROJECT` naming another project makes `db:destroy` remove that project's container and volume (tested on my decoy). That is consistent with "an export overrides", but there is no guard. An exported `POKE_DB_VOLUME` naming another project's volume is refused by compose (`Skipped Volume belongs to project`), so the volume path is safe.
- **N5. Derivation checked.** Space, capitals, `café-ñandú`, `日本語`, `___`, a 200-character name, a name truncated to a trailing `-`, a leading `-`, and `it's $HOME \`x\``: every one gives a valid compose name (`docker compose config` accepted each, for example `poke-life--60d345`). A symlink to clone A derives the same values as clone A. A `git worktree add` checkout derives its own (`poke-life-wt-clonea-573a14`, 20099). Signal forwarding works: `kill -TERM` on the `dev-env` wrapper stopped the `--watch` parent and the API.
- **N6.** In the colliding pair (S3), one `test:int` run had 1 of 36 failing; the rerun passed 36/36. I did not capture which test failed.
- **N7.** #17 is merged (at 15:22 UTC, during this review), not open.

## Repeated verification (two fresh clones of `1b39b19`, `/tmp/qa24/cloneA` and `/tmp/qa24/cloneB`, `.env` from `.env.example`)

- Derived values: A got `poke-life-clonea-eb96cb`, 20299/21299/22299; B got `poke-life-cloneb-f04a1c`, 20840/21840/22840.
- `npm run db:reset` in both at once (15:08:33 to 15:08:56): both exited 0. Both APIs returned `readyz` 200, A on 21299 and B on 21840.
- Rice set to 999 in A still read 240 in B.
- B's `test:int` (15:09:31 to :50) overlapped A's `db:reset` (15:09:33 to :53). B passed 36/36, and B's `readyz` stayed 200 throughout. A's 999 went back to 240; B was unchanged.
- **Port in use:**
  - An exported `POKE_DB_PORT` held by A: `db:up` and `db:reset` exit 1 with `port 20299 (POKE_DB_PORT, set in your environment) is already in use`.
  - `PORT=21299` for the API: exit 1, naming `PORT`.
  - A listener on B's derived 22840: `dev -w web` exits 1 with `(POKE_WEB_PORT, derived for this checkout)`.
  - `db:up` while B's own database is running: exit 0.
- Root `npm run dev` in B: the web on 22840 showed "Poke Life v2" and proxied `/api/v1/readyz` to B's API (200).
- `npm run db:destroy` in every checkout I created removed its container, volume and network. Afterwards only `pr4a-sf-db-1`, its volume and the two pre-existing anonymous volumes remain, exactly as before I started.
- `npm run lint`, `npm run typecheck` and `npm test` pass in a clone. The 8 CI checks on `1b39b19` are green.

## CI (item 6)

None of the jobs depends on the derived values:
- `lint`, `typecheck`, `unit` and `audit` never run `dev-env`. The unit project pins `DATABASE_URL` to port 1 (`apps/api/vitest.config.ts`).
- `build`: `npm run build` is unchanged, and the smoke test runs `node apps/api/dist/main.js` directly with its own `DATABASE_URL` and `PORT=3000`.
- `api`: `db:migrate`, `db:seed` and `test:int` (all `-w`) now pass through `dev-env`, which keeps the job's exported `DATABASE_URL` (`scripts/dev-env.mjs:32-33`). The derived `PORT` and the rest go unused. The job is green, and mutation M1b shows it really uses the exported URL.
- `migrate-diff` runs `npx prisma` directly with `DATABASE_URL` set.

## Not verified

- The full PR 4a and PR 21a scenarios: their code is not on this branch. I demonstrated the mechanisms instead (S1, S2).
- I did not run the PR guards in GitHub Actions; I ran them locally from `main`.
- I did not test the web dev server's port check against an exported variable (only the derived case).

## Verdict: **fail** at `1b39b19`

The per-checkout mechanism is sound, and the author's verification reproduces. It cannot merge as routed: B1 needs Kane's call (split `AGENTS.md` out, or add an exemption). After that:
- S1, S2 and S4 are small, and each closes a way a session or a later PR still reaches the wrong database or project.
- S3 and S5 keep the isolation from failing silently.

A re-review needs only the new diff, the `plan-scope` result and the S3 check.

