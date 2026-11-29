# Review 6104461486 on #27

- Reviewed commit: `6a76aa3f9c60d2cb40dcb403ed40670be53f1a83`
- Submitted: 2026-11-29T19:39:45Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/27#pullrequestreview-6104461486

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `6a76aa3` (re-review; the head did not move while I worked). I ran every command in it on a fresh clone of #24's head, `f4ea6a6`.

Both of my Should-fix items from `a23b2bc` are closed. The section now matches what #24 does, line by line.

## My items on `a23b2bc`

- **S1 (the "every npm script" overclaim): closed.** The section now lists the writers. I checked the two that are least obvious, each with clone A's `.env` copied into clone B:
  - `npm test -w @poke-life/api` → `dev-env: .env was written for checkout /tmp/qa24t/cloneA; now this checkout's values.` (33 tests passed). `.env` then names `cloneB`.
  - `npm run dev -w @poke-life/web` → the same notice, then Vite on `http://localhost:22598/`, with `POKE_CHECKOUT=/tmp/qa24t/cloneB` in the block.

  `npm start -w @poke-life/api` and `node --env-file` are rightly absent from the list: they do not rewrite.
- **S2 (exported `DATABASE_URL`): closed.** The new line matches #24. Root `npm run db:reset` with another checkout's URL exported → `dev-env: DATABASE_URL is exported and names 127.0.0.1:20765/poke_388f03, not this checkout's database …`. The `-w @poke-life/api` scripts and `npx prisma` use the exported URL as is (the full table is in my #24 review).

## Every command, run on `f4ea6a6`

| Line | Result |
|---|---|
| `npm run dev:env` | project, volume, `POKE_DB_NAME=poke_5949eb`, `POKE_DB_PORT=20598`, `DATABASE_URL`, `PORT=21598`, `POKE_WEB_PORT=22598`, `WEB_ORIGINS=http://localhost:22598,http://127.0.0.1:22598` |
| `curl "localhost:$(npm run -s dev:env -- --get PORT)/api/v1/readyz"` | `{"status":"ok"}` |
| `npx prisma migrate status` reaches what `db:reset` prepared | `database "poke_5949eb" at 127.0.0.1:20598`, also after a copied `.env` |
| `export POKE_DB_PORT=23294` then `npm run db:reset` | seeded, container on `127.0.0.1:23294`. The next plain `npm run db:up` moved it back to 20598, which is what "repeat the export in every command" warns about. |
| "stops and names the variable" | re-checked in #24's review (`npm run dev -w @poke-life/web` on a taken port, the database-port cases) |
| `… exec db psql -U poke` | opens `poke_5949eb` |
| plain `docker compose` | `required variable POKE_DB_PROJECT is missing a value: run compose through scripts/docker.sh` |
| `npm run db:destroy` "refuses any it did not create" | another checkout's project and an unlabelled decoy were both refused; only its own was removed |

Nothing in the section claims more than #24 does. Each line is a command an agent needs, or a trap it would otherwise fall into, so it earns its place in every session.

## Notes

- **N1.** "The block follows the last command that wrote it" is accurate for `f4ea6a6`. My #24 review (S1) asks #24 to write the derived values, not the exports. If that lands, this sentence and the override line change with it. Today the sentence would also deserve: "`node --env-file` and `npm start` read the block as last written; run `npm run dev:env` first."
- **N2.** #22 (`46a19df`) merges cleanly with this PR (`git merge-tree`, no conflict). But its `run-live-scenario` skill still exports `DATABASE_URL=…/poke` and `COMPOSE_PROJECT_NAME`, and tears down with `compose down -v`. With #24, that skill's `npm run db:reset` stops with the refusal above, and the project export is ignored with a warning. #22 has to follow this section before it merges.
- **N3.** #24 and #27 merge cleanly together (`git merge-tree`, rc 0). Merge this right after #24: `npm run dev:env` and `npm run db:destroy` do not exist on `main` before it.

Verdict: pass

