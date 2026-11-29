# Review 6104062861 on #27

- Reviewed commit: `a23b2bcdca906503ea8765f81a9d65188efdee2c`
- Submitted: 2026-11-29T17:51:58Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/27#pullrequestreview-6104062861

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `a23b2bc` (the head did not move while I worked). I ran every command on a fresh clone of #24's head, `157617e`.

The section is accurate, short and worth loading into every session, with one overclaim and one missing caveat. It merges cleanly with #24 and, in `AGENTS.md`, with #22. #22's live-scenario skill contradicts it, though, and that contradiction breaks `db:reset` (below).

## Every command, run on `157617e`

| Command in #27 | Result |
|---|---|
| `npm run dev:env` | prints project, volume, `POKE_DB_NAME=poke_298c66`, `POKE_DB_PORT=20249`, `DATABASE_URL`, `PORT=21249`, `POKE_WEB_PORT=22249` |
| `curl "localhost:$(npm run -s dev:env -- --get PORT)/api/v1/readyz"` | `{"status":"ok"}` |
| `npx prisma` from `apps/api` | `database "poke_d1571c" … at "127.0.0.1:20029"`: the database `db:reset` prepared |
| `npx vitest run --project int` from `apps/api` | 37/37 against that database |
| `node --env-file-if-exists=../../.env …` from `apps/api` | #19's fixture and `src/main.ts` served `readyz` 200 on the derived port |
| `export POKE_DB_PORT=23291` then `npm run db:reset` | seeded; container on `127.0.0.1:23291` |
| `scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke` | opens `poke_298c66` (`select current_database()`), 20 ingredients |
| plain `docker compose -f infra/compose.dev.yml …` | `required variable POKE_DB_PROJECT is missing a value: run compose through scripts/docker.sh` |
| "stops and names the variable" | `port 20698 (POKE_DB_PORT, derived for this checkout) is held by container poke-life-c4-98f54c-db-1 of checkout /tmp/qa24r/col/c4` |
| `npm run db:destroy` (and its refusal) | removes only its own; another checkout's project → `refusing to remove project … this checkout … did not create` |

The two Layout lines (no more 3000 and 5173) match #24.

## Should fix

**S1. "a block that `npm ci` and every npm script rewrite" claims more than #24 does.**
Only the scripts wrapped by `scripts/dev-env.mjs` rewrite it: `dev:env`, the `db:*` scripts, `dev`, `test:int`, and `npm ci` through `postinstall` (#24, `package.json` and `apps/*/package.json`). `npm test`, `npm run build`, `npm run lint` and `npm start -w @poke-life/api` do not.

This matters for a stale or copied `.env`. After the copy described in #24's review (S3), `npx prisma` reached the other checkout's database until a wrapped script ran. Suggested wording: "that `npm ci`, `npm run dev:env`, the `db:*` scripts, `dev` and `test:int` rewrite".

**S2. The section should say not to export `DATABASE_URL`, until #24's S1 is fixed.**
"export a variable to override" covers `DATABASE_URL` too. On #24's head, an exported `DATABASE_URL` naming any database other than `poke_<id>` makes `npm run db:reset` exit 0 without resetting it: the drop runs in the container's own database while migrate and seed go to the URL's database. Details and output are in #24's review. One clause fixes it: "Do not export `DATABASE_URL`: it skips the port check and `db:reset` would drop a different database." Drop the clause once #24's S1 is fixed.

## Conflicts with #22 (`docs(skills)`, `90a86ee`)

- **Text:** `git merge-tree pr27 pr22` merges `AGENTS.md` cleanly. #27 inserts before "## Workspace packages" and #22 before "## Rules". The only conflict is `docs/README.md`, between #22 and `main` (from #18); #27 does not touch that file.
- **Meaning:** #22's `.claude/skills/run-live-scenario/SKILL.md` §1 and §5 predate #24 and contradict this section.
  - `export COMPOSE_PROJECT_NAME=live$RANDOM`: ignored by #24 with a warning (`dev-env: ignoring COMPOSE_PROJECT_NAME=live31190; this checkout's project is poke-life-clonea-298c66`).
  - `export DATABASE_URL=postgresql://poke:poke@127.0.0.1:$POKE_DB_PORT/poke`: database name `poke`, so `db:reset` silently does not reset. I ran §1 as written on #24's head; PR 3's own step then failed with `relation "ingredients" does not exist`.
  - `test -f .env || cp .env.example .env`: no longer needed, since `npm ci` and every wrapped script create `.env`.
  - §5 tears down with `compose down -v` instead of `npm run db:destroy`, which skips the refusal.
  - It curls `localhost:$PORT`. For PR 4a use `127.0.0.1`: `localhost` reaches the API over `::1`, outside `TRUSTED_PROXY_IPS=127.0.0.1` (see #24's review, N7).
- Whichever of #22 and #24/#27 merges second has to reconcile the skill. The simplest version: §1 runs `npm run dev:env`, and §5 runs `npm run db:destroy`.

## Notes

- **N1.** "export a variable … for every command in the shell": an agent's tool shell does not keep exports between calls, and the next plain wrapped command rewrites the block back. I saw this: after `export POKE_DB_PORT=23291` and `npm run db:reset` in one call, a plain `npm run db:reset` in the next call moved the container back to 20249. Worth saying "in the same command" for agents.
- **N2.** Worth one sentence: a one-shot override (`PORT=3000 npm run dev`) is written into the `.env` block, so direct tools follow the last wrapped command (#24's review, N1).
- **N3.** Every other line earns its place in every session: the derivation sentence, the port-check line, the compose line and the `db:destroy` line.

## Order

Merge right after #24, never before it: `npm run dev:env` and `npm run db:destroy` do not exist on `main` until #24 lands. #24 and #27 merge cleanly together (`git merge-tree pr24 pr27`, rc 0).

The conditions:
1. Fix the S1 wording.
2. Add the S2 clause, unless #24's S1 is fixed first.
3. Merge after #24.

Verdict: pass with conditions

