# Review 6104062735 on #24

- Reviewed commit: `157617e701bf7e60fba4cb778164c1e6ab8b23a6`
- Submitted: 2026-11-29T17:51:56Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/24#pullrequestreview-6104062735

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `157617e` (re-review after my fail on `1b39b19`; the head did not move while I worked).

The first review's Blocker and all five Should-fix items are closed: I ran each failing sequence again in fresh clones of `157617e`. The core two-clone check also passes on `157617e` itself.

Three new issues remain, one of them found through #22:
1. An exported `DATABASE_URL` makes `npm run db:reset` exit 0 without resetting the database the app uses.
2. The new self-test misses most of my fresh wrong changes, including one that lets `db:destroy` delete another agent's database.
3. A `.env` copied from another checkout silently points the direct tools at that checkout's data.

## The head (item 6)

`7797dd0..157617e` is a clean merge of `main` (`a9e920c`) plus `157617e`:
- **Merge:** `git diff ef5a932^1 ef5a932` touches none of the PR's 9 files.
- **Non-PR files:** `git diff a9e920c 157617e -- . ':(exclude)<the 9 PR files>'` is empty, so every file outside the PR equals `main`.
- **`157617e`:** changes only where the self-test runs (`apps/api/package.json` `test`, root `package.json` `test`) and the header comment of `scripts/dev-env.test.mjs`.
- **CI:** the self-test really runs in CI. The `unit` job log on `157617e` shows `node --test ../../scripts/dev-env.test.mjs` and its 10 tests passing before Vitest.

All checks on `157617e` are green, including `plan-scope` and `pr-title`.

## The first review, re-run on `157617e`

| Item | Status | Evidence |
|---|---|---|
| B1 route | closed | `AGENTS.md` moved to #27; `plan-scope` passes on this head |
| S1 dev values in every compose call | closed | Production-style file through `scripts/docker.sh`: `DATABASE_URL: postgresql://poke:secret@db:5432/poke`, `published: "3000"`; the values come from its own `.env` |
| S2 direct tools read `.env` | closed (new design, see below) | `npx prisma migrate status` → `database "poke_d1571c" … at "127.0.0.1:20029"`, the database `db:reset` prepared |
| S3 same offset shares a database | closed | Colliding pair `/tmp/qa24r/col/c4` and `c25`, both on 20698 (details below) |
| S4 `COMPOSE_PROJECT_NAME` | closed | `dev-env: ignoring COMPOSE_PROJECT_NAME=poke-life-c25-d3c59a; this checkout's project is poke-life-dz-609b1f`; only the checkout's own container is removed |
| S5 no test | partly | The self-test exists and runs in `unit`, but see S2 below |

S3 in detail: c4 ran `db:reset`. In c25, `db:up`, `test:int`, `db:seed -w`, `db:migrate -w` and `dev -w api` all stop with `port 20698 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-c4-98f54c-db-1 of checkout /tmp/qa24r/col/c4`. An unwrapped `npx prisma` in c25 stops with `P1003: Database poke_d3c59a does not exist`.

**Core check on `157617e`** (clone B started from an old `.env` with 5432 and 3000):
- **Install:** `npm ci` rewrote it, printing `.env had its own PORT, DATABASE_URL; now this checkout's values`.
- **Concurrent resets:** `db:reset` in both at once exited 0 in both (16:58:17 to 16:59:17). Both APIs returned `readyz` 200.
- **Separate data:** rice set to 999 in A still read 240 in B.
- **Reset during tests:** B's `test:int` (17:00:07 to 17:01:24, 37/37) overlapped A's `db:reset` (17:00:09 to 17:01:06). B's `readyz` stayed 200 the whole time.

## Should fix

**S1. An exported `DATABASE_URL` naming another database makes `db:reset` exit 0 without resetting it. #22's `run-live-scenario` skill does exactly this.**
- **Cause:** `db:reset`'s drop step is `exec db psql -U poke`, which runs in the container's `PGDATABASE` (`poke_<id>`, `infra/compose.dev.yml`). Migrate and seed follow the exported URL (`scripts/dev-env.mjs:46-48`).
- **Trigger:** #22's skill exports `DATABASE_URL=postgresql://poke:poke@127.0.0.1:$POKE_DB_PORT/poke`. Run on this head:

```
$ export POKE_DB_PORT=55324 PORT=3865 DATABASE_URL=postgresql://poke:poke@127.0.0.1:55324/poke
$ npm run db:reset           → exit 0; Prisma: "PostgreSQL database poke created at 127.0.0.1:55324", migrated, seeded
$ … exec db psql -U poke -c "select count(*) from ingredients"   (PR 3's step)
ERROR:  relation "ingredients" does not exist
$ psql -d poke: create table public.qa_marker …; npm run db:reset → exit 0
after db:reset: marker table still there: 1
control, same container, no exported DATABASE_URL: db:reset drops it (relation "public.qa_marker" does not exist)
```
- **Second effect:** an exported `DATABASE_URL` also skips the port-ownership check (by design, for CI). So migrate and seed go to whatever server it names, while the drop runs in this checkout's container.
- **Fix, either:**
  - in `dev-env`: when the exported URL points at `127.0.0.1:$POKE_DB_PORT`, require its database name to equal `POKE_DB_NAME`, or derive `POKE_DB_NAME` from it;
  - or #22 stops exporting `DATABASE_URL` and `COMPOSE_PROJECT_NAME`, which this PR makes unnecessary.

  It must be settled before #22 merges.

**S2. The self-test catches 4 of my 14 fresh wrong changes. One of the misses lets `db:destroy` delete a database another agent created by hand.**
None of these is from my first list. Each was run with `node --test scripts/dev-env.test.mjs`:

| Wrong change | Caught |
|---|---|
| N1 `docker.sh` calls `--export` without `"$@"` (compose.dev.yml gets nothing) | no |
| N2 `docker.sh` drops `\|\| exit 1` after the `eval` | no |
| N3 the run path skips `syncEnvFile()` (wrapped scripts stop updating `.env`) | no |
| N4 `--export` drops the `COMPOSE_PROJECT_NAME` pin | yes |
| N5 the owner check ignores the `poke.checkout` label | no |
| N5b the owner check ignores the project | no |
| N6 `destroy` treats unlabelled containers and volumes as its own | no |
| N7 values exported for any compose file | yes |
| N8 database name `poke` for every checkout | yes |
| N9 no implicit database-port check on wrapped commands | yes |
| N10 no signal forwarding | no |
| N11 port check on loopback only | no |
| N12 `.env` block never rewritten once present | no |
| N13 `destroy` ignores volume ownership | no |

- **N2, N5, N5b, N11 and N13** are close to equivalent in practice.
- **N1, N3, N10 and N12** each break a promise of this PR with every check green.
- **N6 is the dangerous miss.** I ran `db:destroy` under N6 against my own unlabelled decoy (`qa24r-decoy`, a hand-run compose project):

```
$ POKE_DB_PROJECT=qa24r-decoy npm run db:destroy     (N6 applied)
 Container qa24r-decoy-db-1 Removed
 Volume qa24r-decoy_pgdata Removed
```
  On the real code the same command refuses: `qa24r-decoy-db-1 (checkout: unknown)`. Only labelled foreign containers are covered by a test (`dev-env.test.mjs:208`). Under N6, an exported `POKE_DB_PROJECT=poke-life-dev`, or a typo, would delete the old shared database or any hand-run project.
- **Also uncovered:** the self-test fakes `scripts/docker.sh` (`dev-env.test.mjs:24-31`), so nothing tests the real `docker.sh` and nothing reads `infra/compose.dev.yml` (its labels).

I did not re-run the author's 12 mutations; these are additional. Suggested cases:
- unlabelled foreign containers and volumes are refused;
- a wrapped command rewrites a stale block;
- `docker.sh --export` passes its arguments through.

**S3. A `.env` copied from another checkout points the direct tools at that checkout's data, silently, until a wrapped npm script runs.**
With A's `.env` copied into B, from `apps/api` of B:
```
npx prisma migrate status → Datasource "db": PostgreSQL database "poke_298c66" … at "127.0.0.1:20249" / Database schema is up to date!   (A's)
npx vitest run --project int → Tests 1 failed | 36 passed (37)   (against A's database)
```
The next wrapped script (`npm run dev:env`) put B's values back, so the npm scripts are safe. The direct tools are not, because `apps/api/prisma.config.ts` and `apps/api/vitest.config.ts` trust the block as written.

The fix needs those two files, which would take this PR past the fix route's 10 files. Do it in a follow-up: write `POKE_CHECKOUT` into the block, and have both configs refuse a block from another path.

## Notes

- **N1. A one-shot export is written into `.env`.**
  - `PORT=3000 npm run dev` (PR 1's way) left `PORT=3000` in `.env`, so `node --env-file` and `npm start` then use 3000.
  - `POKE_DB_PORT=20555 npm run test:int` left 20555, and the next `npx prisma` went to `127.0.0.1:20555` until a plain wrapped run reverted it.

  The file follows the last wrapped command, not the checkout. This is consistent with the design but worth one sentence in #27.
- **N2.** The collision fix tells agents to export a port "for every command in this checkout". An agent's tool shell does not keep exports between calls, and any plain wrapped command rewrites the block back to the colliding port. With 24 checkouts on this host, the chance that some pair shares an offset is about 24%. A persistent per-checkout override (for example, keeping `POKE_DB_PORT` when it is set outside the block) would help.
- **N3. Sessions in flight.**
  - After merging `main` and before any wrapped script runs, the old `.env` still rules: `npx prisma migrate status` → `database "poke" … at "127.0.0.1:5432"`. Then `npm run dev:env` fixed it.
  - The old comment lines survive the rewrite: "publishes Postgres on 127.0.0.1:5432 … change the port here to match". That now contradicts the block.
- **N4. Orphaned containers.** The container of a deleted checkout keeps its port. The error names the deleted path (`of checkout /tmp/qa24r/col/c4`), and `db:destroy` from another checkout refuses it, correctly. Nothing says how to remove it: only `scripts/docker.sh rm -f …` by hand.
- **N5. Labels and worktrees hold.**
  - A container started by hand on the port is refused: `held by container qa24r-handmade, not this checkout's database`.
  - A `git worktree add` checkout gets its own project (`poke-life-wta-adb640`, 20383, label `checkout=/tmp/qa24r/wtA`), and its `db:destroy` removes only its own.
- **N6. `db:destroy` with unexpected exports.** All checked from `/tmp/qa24r/col/dz`:
  - `POKE_DB_PROJECT` naming another checkout's project, or my unlabelled decoy → refused, nothing removed.
  - `POKE_DB_PROJECT=poke-life-dev` → exit 0, nothing to remove.
  - `POKE_DB_VOLUME` naming another checkout's volume or the decoy's → compose skipped the foreign volume. It removed only dz's container and left dz's own volume behind (a small leak).
  - `COMPOSE_PROJECT_NAME` (two values), `COMPOSE_FILE`, `POKE_CHECKOUT=<another path>`, and an empty `POKE_DB_PROJECT` → dz's own project only.
- **N7. Plan scenarios as written on `main`.**
  - **PR 1:** fails as written (`curl localhost:3000` → no answer; the API is on 21249). It passes with `PORT=3000 npm run dev`.
  - **PR 3:** passes. The count is 20, a second seed exits 0, and `readyz` went 200 → `stop db` 503 → `db:up` 200. Its `curl /api/v1/readyz` needs `127.0.0.1:$PORT`.
  - **PR 4a:** run with #19's fixture command. Trusted list with `198.51.100.1` gave 200 ×10 then 429, and the empty list with alternating headers gave 429 on the 11th. But `198.51.100.2` got **429 through `localhost`** and **200 through `127.0.0.1`**: curl connects to `localhost` over `::1` (`Connected to localhost (::1)`), which is not in `TRUSTED_PROXY_IPS=127.0.0.1`. That comes from #19 and the plan's wording, not from this PR.
  - **Proposed plan line,** for the PR that owns `docs/v2-plan.md`: under "Rules for every PR", right after the `npm run db:reset` rule (line 10), add: *"Ports are per checkout: `npm run dev:env` prints them. Curl the API at `127.0.0.1:$PORT`, not `localhost:3000` (`localhost` can resolve to `::1`). PR 1's scenario runs with `PORT=3000` exported."*
- **N8.** Under the host's load (load average 42 on 2 cores, other agents' work), `db:seed` failed once with `P2028 … The timeout for this transaction was 5000 ms, however 5065 ms passed`. It passed once load dropped. `seed.ts` predates this PR.
- **N9. The readiness test** (not a finding against this PR). 20 runs of `readyz.int.test.ts` in A, while B looped its integration suite: **5 of 20 failed** with `expected 503 to be 200`, and B's own suite failed the same test twice in 13 runs.
  - **Probe:** a throwaway test timed three calls to `/readyz` on one fresh app. The first, cold call took **584–1980 ms**, and every 503 was a cold call over 1 s (1183–1980 ms). Both warm calls were 200 in every run, at most 256 ms.
  - **Cause:** the test, which asserts the very first query of a new app, where the connection and Prisma's first query must fit inside `READY_TIMEOUT_MS = 1000` (`apps/api/src/health/health.controller.ts:8`). Production polls readiness, so a warm pool answers well inside 1 s.
  - **Fix for the test:** warm up or retry before asserting, or open the connection at boot.

## Not verified

- I did not re-run the author's own 12 mutations.
- The web server's port check with an exported `POKE_WEB_PORT`.
- Behaviour with Docker unreachable.

All my containers, volumes, worktrees and clones are removed. That includes the anonymous volume my hand-run container created (created 17:12:02, no users, only the default databases). The volumes left on the host are the two that were there before (`1dd9364d…`, `a8a597d4…`) and `pr4b-auth-db_pgdata`.

This head may merge. Conditions:
1. S1 is settled before #22 merges, in a fix to `dev-env` or by removing #22's `DATABASE_URL` and `COMPOSE_PROJECT_NAME` exports.
2. A follow-up fix PR adds the S2 self-test cases (at least N6, N3 and N12) and the S3 checkout check.
3. #27 merges right after this.

Verdict: pass with conditions

