# Review 6493003148 on #91

- Reviewed commit: `4f37dc38f4f29b096784e6429d69ac0eb34c19ff`
- Submitted: 2026-12-24T07:51:56Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/91#pullrequestreview-6493003148

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 4f37dc38f4f29b096784e6429d69ac0eb34c19ff, run in a scratch clone (head merged with `main` `ff162132`, same tree) and a local 21a rehearsal on the project's host.

**Verdict: pass with conditions.** S1 to S6 of review 6491080138 are fixed as claimed, and I reran my own sequences to check. A file that is not a dump, a truncated dump and an interrupt each leave `poke` exactly as it was. The copy has a deadline. A rehearsal never touches production's folder, credentials or prefix. The plan's two live conditions pass again.

Three things in the new live-restore procedure should still change before Kane follows it. All three are runbook lines:
- **SF1.** Its own step 2 can rotate away the dump that step 4 then restores.
- **SF2.** A restored dump brings back an admin password that section 6 replaced.
- **SF3.** A full disk, or a session left on `poke`, ends with a leftover `poke_incoming` that the script does not mention. On a full disk the live database could no longer write.

Logs: https://github.com/KaneNguyen03/poke-life/tree/3944f451a72f28bc2c2f93c5269e941b33b32c93/pr/91/4f37dc3/review-20261224T074852Z. Each `NN` below is a file there; my scripts are under `scripts/`.

Every command ran with no `ANTHROPIC_*`, `CLOUDFLARE_*`, `AWS_*`, `R2_*` or `SENTRY_*` variable in its environment. Nothing was deployed, tagged or pushed to a registry. No outside address was queried, no unit or timer was installed, and the clock was not touched. When the load stayed above 6 for over 8 minutes, I started `npm ci` and the image build at 7.9 and 7.2.

## What I ran

| Check | Result |
| --- | --- |
| `npm ci`, `npm run lint` (before and after the build), `typecheck`, `npm test`, `build` | all 0; unit 11 + 204 + 150 + 636 (`01`–`06`) |
| `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0; 33 files, 343 tests (`07`, `08`) |
| `node --test infra/test/` | 0; 71 tests (`09`). 50 runs in a row: 0 failed (`14`) |
| Guards, `plan-scope --pr 91`, `pr-title` | all 0. `Route: plan PR 21b`, 30 changed, 12 outside, each explained, `infra/test/job.test.mjs` among them (`10`) |
| `run.test.mjs`; `run.mjs --only p72-lint-module-edge-ops` | 31/31; `CAUGHT … Module "ops" may not import module "orders"` (`12`, `13`) |
| CI on `4f37dc38` | 25 success, 2 skipped (`publish`, `review-verdict`), 0 failed. `image` and `deploy-script` green, `deploy-script` 71/71 (`11`) |
| Since `5ad2d97e` | the 11 files named, no others; merge tree equals the tested tree; no package file changed; gitleaks clean; no new comment (`17`) |
| `systemd-analyze --user verify` on copies of the six units | as committed, only the three missing `~/poke-life-prod` paths. Pointed at the clone: 0. `35min`, `15min` and `5min` parse (`23`) |

### Live, 21a stack (`local-qa91b` built from this tree, throwaway `infra/.env`, no key, `cloudflared` off)

Port 3000 and `10.88.0.0/24` were free first. I added a 1.5-million-row table so that a load lasts long enough to interrupt; the dump is 61 MB.

**Plan conditions.**
- Backup with every default into a scratch `HOME`, then restore into `poke_restore`: 375 = 375 orders, 17 of 17 tables equal, `md5` of `orders` and `users` equal (`31`).
- `SEED_NOW` 40 days ahead: 0 orders in that date's last 30 days before, 183 after (`32`).

**S1, my sequence again**, API stopped, `poke` before: 17 tables, 375 orders, `orders` md5 `76e9963f…` (`33`):

| Form | Last line | `poke` after |
| --- | --- | --- |
| a file that is not a dump | `… is unchanged: it holds what it held before`, exit 1 | same tables, counts and md5 |
| a dump cut in half | the same | the same |
| SIGINT to its group 3 s into the load | the same, exit 130 | the same; no session left on the scratch database |

After each, `infra/deploy.sh` reported `ready`, and `GET /products` returned 10. No psql `NOTICE` line appears at the head; the author's live log predates `821d8c9c`.

**What the fix added:**
- **Leftovers.** A `poke_incoming` holding a table from an earlier run is dropped first and the restore works. Earlier `poke_before_*` are left alone (`43`).
- **A dump that loads but holds no tables:** `… holds no tables`, `… is unchanged`, `poke` the same.
- **A dump older than the image's migrations** (the `ai` migration removed): swapped in with 3 migrations. `deploy.sh` then printed ``Applying migration `20261220151712_ai` `` and `ready`, and `ai_usage` exists.
- **SIGINT during the swap.** I held a session on `poke` so the rename waited, and released it 0.3 s after the signal (`40`). The report ran while the rename waited and said `unchanged`. The rename then failed (`database "poke_incoming" does not exist`), so `poke` is unchanged, and the line is true.
- **SIGINT just after the swap committed:** the swap stands, which is right. But the script printed no last line at all and exited 0 (`42`; N3).
- **A second SIGINT during the cleanup,** 0.05, 0.15, 0.3, 0.5 and 0.8 s after the first: 5 of 5 printed `unchanged`, dropped the scratch database and left `poke` the same (`41`).
- **A session still connected to `poke` at the swap** (a `psql` named `qa_blocker`). The rename waits its 5 s, and in 4 of 4 runs Postgres restarted during that wait: `server process (PID …) exited with exit code 2`. That child logged no connection with `log_connections` on, so it is not a client session; it looks like an autovacuum worker (`34`–`38b`).
  - `poke` survived each time.
  - The last line was `unchanged`, exit 2.
  - `poke_incoming` was left, because the cleanup's DROP ran during recovery and `restore.sh:84` discards its error (SF3).
  - With no extra session, the same restore swapped cleanly and dropped the leftover first (`39`).
- **A full disk mid-load** (`49`). I put Postgres's data on a 400 MB tmpfs in my clone's compose file, then reverted the change.
  - The first restore fit and left 27 MB free.
  - A second one, before step 8 dropped the kept copy, ran out of space: `pg_restore: error: COPY failed for table "qa_ballast": … No space left on device`, last line `unchanged`, `poke` intact.
  - `poke_incoming` was left, and the disk had 0 MB free.
  - Then `deploy.sh` said `ready` and `/readyz` 200, but creating a sandbox gave 500.
  - Dropping `poke_incoming` crashed Postgres, and its recovery failed with `could not write blocks … No space left on device` (SF3). The container's restart then wiped the tmpfs, which is a probe artefact; a real volume would keep its data and stay down until space is freed.
- **Default target `poke_restore`:** loads into `poke_restore_incoming` and swaps; a run with no `--force` on a database with tables is refused as before.

**S2.**
- A stand-in that accepts and never answers, with `R2_COPY_DEADLINE_SECONDS=5`: `curl: (28) Operation timed out after 5002 milliseconds`, then `… failed or passed its deadline of 5 s`. Exit 1 after 11.6 s; dump kept; no `.partial` (`47`).
- `R2_COPY_DEADLINE_SECONDS` is the test's lever, but runbook 2.11 documents it as a setting, so it is not an option for the test alone.
- A start timeout makes systemd SIGTERM the unit's processes; I sent SIGTERM to each job's process group instead (`48`). The backup, mid-dump: its `.partial` was removed, no dump was left, and the `pg_dump` inside the container ended about 30 s later. The reset, 6 s in: the seed's transactions left 373 seed orders, 20 ingredients and 10 products, and no run container stayed.

**S3**, stand-in `docker.sh`, scratch `HOME` holding production's dump of today and production's `r2.env` (`20`–`22`).
- A `local-*` run with every default, under `strace -e openat,stat,access…`: 0 calls named `.config/poke-life/` or `.local/state/poke-life/`. Production's folder kept its one file, byte for byte.
- With rehearsal credentials present, the upload went to `/<bucket>/poke-life-rehearsal/…`.
- What decides the project: the tag in `infra/.current`.
  - **One variable:** `POKE_R2_CREDENTIALS` pointed at production's file makes a rehearsal upload with production's key into production's bucket, under `poke-life-rehearsal/`. `POKE_BACKUP_DIR` pointed at production's folder writes `poke-life-rehearsal-*.dump` there, which production's rotation does not touch.
  - **One file:** `infra/.current` with a non-`local-*` tag makes any checkout of this host act as the production project. It backs up production's own database into production's slots, so the newest of the day replaces the older one.
- Rotation with the new names (R1 to R3): 9 kept (7 days, 4 ISO weeks, oldest 6 Dec); 1 on an empty folder. `notes.txt`, a hand-named dump and production-named files in the same folder are all untouched.

**S4.**
- The author's account is true. As migrated, `chat_messages.sender_id` is `ON DELETE CASCADE`, `order_events.actor_id` and `ai_usage.user_id` are `SET NULL`, and `refresh_tokens` is `CASCADE`.
- Section 6's block, run exactly as written (`-p poke-life-rehearsal`, the email filled in): `UPDATE 1`, `DELETE 4`. The old password gives 401, the new one 200, and the old session's refresh cookie 401 (`44`).
- The stored hash is `argon2id$v=19$m=65536,t=3,p=4`, the API's `ARGON2_OPTIONS`.
- Exposure while it runs: 145 `/proc` samples held the new password on no argv of the block and the hash on none. But `docker inspect` of the hashing container shows `NEW=<new password>` for its run, about 1.5 s (`45`; N2).
- 2.7's new opening applies Kane's "không dùng lại secret ở nơi khác" to the admin password, in the runbook's own words, and quotes nothing new as his.

**S6 and mutations** (`60`, `61`). M7, M23 and M24 are each red now.

| Mine | Killed by |
| --- | --- |
| R1 swap as two transactions | the `--force` swap test |
| R2 no table check | "… holds no tables" |
| R3 report says "now holds" whenever the target existed | 8 tests |
| R4 no drop of a leftover `_incoming` | the `--force` test |
| R5 no cleanup drop | 4 tests |
| R8 no time stamp | the `--force` test |
| B1 no `max-time` | the hang test |
| B4, B5, B6 project removed from the credentials file, the folder, the file name | the rehearsal-defaults test |
| B8 deadline 18000 | the 500 test |
| J3 a fixed fallback password | the reset test |
| S1 frames of missing files kept, S2 any function text, S3 any DSN key | the ops tests |

**Survived:**
- R6: no INT trap. bash still runs the EXIT trap, so this mutant is equivalent.
- R7: names up to 63 characters.
- B2: no `connect-timeout`.
- B3: object key always `poke-life/`.
- B7: deadline not validated.
- U1: no `TimeoutStartSec`.

None is a plan rule. B3 is the only one tied to a fix; see N4.

**Sentry, N1, N2** (`51`), through the real app against a stand-in on `127.0.0.1`.
- A `%` in the DSN's key: the API starts and logs `error_reports_off reason=SENTRY_DSN_not_a_dsn`.
- Each of these sends 0 probe values: a message holding an email, a token-shaped value and an `INSERT` with a visitor address; an object `cause`; a Prisma error quoting values; a thrown object; and last round's frame-shaped line naming a missing file. A validation error sends no report.
- **A frame-shaped line naming a file that exists** (`    at 77 Probe Visitor Street tok_… (<api folder>/package.json:1:1)`) leaves as `{"function":"77 Probe Visitor Street tok_…","filename":"package.json"}`. `FUNCTION_NAME` (`sentry-logger.ts:13`) admits letters, digits and spaces; an email's line becomes `<anonymous>` (N1).
- Storm against a fast stand-in: 500 errors gave 86 reports, at most 3 open. A slow stand-in got 4 reports for 300 errors, and a hanging one 4 for 2,000. Request p95 stayed between 140 and 399 ms under a load near 8.
- Building one event costs 55 µs, `existsSync` per frame included, and only for errors that are sent.

**Fields that leave the host:**
- Envelope `{event_id, sent_at}` and `{type: "event"}`.
- `event_id`, `timestamp`, `platform: "node"`, `level: "error"`, `logger`.
- `message.formatted`, only when our code or Nest wrote the log line as a string: `traceId=<uuid>`, `payment_expiry_failed`, `chat_send_failed code=… error=…`, `order.status_changed handler failed for order <order id>`, `ai_cost_over_reservation …`, `ai_cache_write_failed error=…`, Nest's `Failed to resolve …`, and a listen error.
- `exception.values[0].type`.
- `stacktrace.frames[]` with `function` (a name of `[\w$.<>[\] ]`, else `<anonymous>`), `filename` (relative to the API folder, `node_modules/…`, a base name or `node:internal/…`; only files that exist on the host, or `node:`), `lineno`, `colno` and `in_app`.
- HTTP: `POST <DSN origin>/api/<project>/envelope/` with `content-type` and `x-sentry-auth` (public key, version 7, `poke-life-api/2.0.0`).
- Fetch's own `accept`, `accept-language`, `accept-encoding`, `sec-fetch-mode`, `user-agent: node`, `content-length`, `host` and `connection`, and the host's address.

### The two departures

1. **S4, hash in place instead of deleting the row: sound.** The cascade is real, and the replacement works with the API's own parameters. The runbook leaves out that the hashing container shows the new password (N2).
2. **N2, keep frames whose file exists: better than what I proposed.** My rule, read frames after the first `    at ` line, would not have dropped my own probe's line, because that line is the first. The author is right about that.
   - Cost: 55 µs per sent report.
   - It keeps `node:internal` frames, which are checked first.
   - It drops frames whose path is not on disk. That covers a vitest virtual path here (1 of 3 frames in my cost probe), and every app frame if source maps were ever turned on.
   - The author's sentence "it carries no value of the message" is not right: a line naming a real file still carries words and digits (N1).

## Blockers

None.

## Should fix

All three are runbook lines and must change before Kane follows the live restore.

**SF1. Step 2's backup can delete the dump that step 4 restores.** Runbook 5 step 2 (`docs/runbook.md:470`) runs `infra/backup.sh`, whose rotation keeps only the newest dump of each UTC day.
- Live (`46`): the folder held only `…-2026-12-24T071638Z.dump`, the dump to restore. After step 2 it held only `…T073046Z.dump`. Step 4 then stopped at `restore: cannot read …T071638Z.dump`, with the API already stopped at step 3.
- In production, the nightly 02:30 dump is named with the UTC day before. So a live restore between 02:30 and 06:59 ICT deletes last night's local copy, and any restore deletes an earlier dump taken the same UTC day. The R2 copy remains if it was made.
- Fix: copy the dump to restore out of the backups folder before step 2, or run step 2 as `POKE_BACKUP_DIR=<another folder> infra/backup.sh`.

**SF2. A restored dump brings back the admin password of its day.**
- Live (`46`): after section 6 replaced the admin password, restoring a dump taken earlier left the new password refused (401) and the old one accepted (200).
- A password replaced because it may have been read then works again with no warning.
- Step 5 handles refresh tokens only, and access tokens live 15 minutes after their refresh tokens go (`ACCESS_TOKEN_TTL_SECONDS`).
- Fix: in step 5 or 6, "if you replaced the admin password after the dump's day, run section 6's admin step again before step 6". CodeRabbit's second architecture finding on this head says the same, and it is valid.

**SF3. A restore that stops on a full disk, or on a session left on `poke`, leaves `poke_incoming` and says nothing of it.** `infra/restore.sh:84` sends the cleanup DROP's error to `/dev/null`.
- After the Postgres restart (4 of 4 runs with a session at the swap) and after a full disk, the scratch database stayed, about the database's size. The last line said only `unchanged`.
- On the full disk, the live database had 0 MB free and the site's writes failed (500). Dropping the leftover crashed Postgres, and its recovery could not write.
- The runbook keeps the old data beside the new until step 8, and nothing checks the free space.
- Fix (runbook):
  - Before step 4, check that `df -h /` shows more than twice the size of `poke` free, with `SELECT pg_size_pretty(pg_database_size('poke'))`, and close every session on `poke`.
  - After an `unchanged`, list the databases and drop a leftover `poke_incoming`.
  - Optional for the script: say when its own cleanup failed.

## Notes

- **N1.** A frame-shaped line inside a message that names a real file still leaves as a frame, with text of letters, digits and spaces (`sentry-logger.ts:13`, `:64`). I found no route where a visitor's text reaches an `INTERNAL` message. The body's "not the error message" and the author's "it carries no value of the message" say more than this. A limit the body can name.
- **N2.** Section 6's admin step puts the new password in the hashing container's environment for about 1.5 s (`docker inspect`), just as 2.7 says of the seed. The runbook's admin paragraph does not say so. One sentence.
- **N3.** An interrupt in the last second, after the swap committed, ends with no last line and exit 0, while `poke` holds the new data. An interrupt that lands during the swap can, in the ~0.1 s between the script's check and its cleanup, print `unchanged` after the swap committed. The runbook could add: with no last line, list the databases.
- **N4.** No test pins the object key to the project (B3), because the rehearsal-defaults test fails before any upload. The key is right live: `poke-life-rehearsal/`.
- **N5.** CodeRabbit on this head, the rest:
  - `redirect: 'follow'`: valid, minor.
  - 2.5's `git checkout <tag>` is not chained to `infra/deploy.sh` (`docs/runbook.md:137`): valid, minor.
  - A `R2_COPY_DEADLINE_SECONDS` above about 30 min runs into the unit's 35 min: valid, minor.
  - The admin SQL matches the email case-sensitively, while the seed lowercases it; you would see `UPDATE 0`. Valid, minor.
  - `restore.sh` drops a pre-existing `<db>_incoming` without `--force` (`infra/restore.sh:95`): valid, but only for a database you named that way.
  - Access tokens live 15 min after the refresh tokens go: valid, in SF2.
  - The undeclared items in its pre-merge check: valid, body wording.
- **N6.** Runbook figures:
  - 2.11's "one under heavy demo use about 20 MB" came from my 400,000 synthetic order events, not from demo use.
  - 2.9 still says "185 after"; it is now 183.
- **N7.** The bucket lock step (2.11, optional, not rehearsed) cites Cloudflare's page by link only. The author's logs quote nothing from it, and I did not open it. Its words match the feature as I know it, but they cannot be checked from what is cited.

Not held, as you decided: N5, N6, N7 and N11 of the last round, and the DNSSEC step missing from design §11.3. None got worse. 2.9 now says how to see a failed or stuck job, and runbook 5 now warns that a restore of more than 15 minutes opens the uptime issue.

## Notes taken last round

- N3 (2.10, at most four): closed.
- N4 (2.9, the fields the reset restores): closed. It matches what I saw last round: price back, `is_available` kept.
- N8 (optional step 5): closed, but see SF2.
- N9: added as optional; see N7.
- N10:
  - 2.3 names the secrets: closed.
  - 373 is constant: closed.
  - The checkout goes to the tag (2.5 and 3.4, not rehearsed): closed; chaining in N5.
  - Node is listed: closed.
  - The `ALTER ROLE` chain uses `ON_ERROR_STOP`: closed. I could not run it, because the guard refuses `set_value`'s read of `infra/.env`.
  - `umask` before `mkdir`: closed; the folder is now `700`.

## Runbook as Kane would follow it

- **Ran, as written** (with the rehearsal's project):
  - 2.3's snippet (last round);
  - 2.5's deploy;
  - 2.7;
  - 2.9's jobs by hand and `systemd-analyze`;
  - 2.11's snippet with defaults, from a scratch `HOME`;
  - section 5 "Check a backup";
  - section 5 "Restore the live database", steps 2, 3, 4, 5, 6 and 8;
  - section 6's admin password step.
- **Not run:**
  - 1, the DNS move, including the new DNSSEC check (not rehearsed, as it says).
  - 2.2, 2.4, 2.6 and 2.8.
  - 2.5 and 3.4's `git fetch --tags && git checkout <tag>` (not rehearsed, as it says).
  - 5's steps 1 and 7, the timers (not rehearsed, as it says).
  - 2.11's bucket lock (not rehearsed, as it says).
  - 6's other replacements: the guard refuses `set_value`, as intended, and the rest needs the consoles.
- **Wrong or not doable as written:** 5's step 2 (SF1), steps 5 and 6 (SF2), and step 4 with no free-space check (SF3). The wording points are in N2, N5 and N6.

## Eight places outside "May touch"

As I judged them last round. Since `5ad2d97e`, only `infra/test/backup.test.mjs` and `infra/test/restore.test.mjs` changed among them. The new `infra/test/job.test.mjs` is named under `## Scope`, and `plan-scope` explains it. The body has 36 lines, with the fixed headings in order. Its figures match mine: 2,517 changed lines, 71 infra tests, 183. The two figures I called stale in the verification comment are corrected there (25 jobs; CodeRabbit reviewed after the owner asked).

## Not verified

- Anything real on Cloudflare, R2, Sentry, GitHub Actions or the domain.
- Whether DNSSEC is on for the domain.
- The timers installed, and a real systemd start timeout firing. I sent SIGTERM to the process group instead.
- A full disk on a real volume. My tmpfs probe lost its data on restart.
- Which child process exits with code 2 during a waiting rename. I saw no client connection, so it is likely an autovacuum worker.
- Section 6's `set_value` steps.
- `npm audit`: CI's `audit` is green, and no package changed.

```json
{
  "verdict": "pass with conditions",
  "commit": "4f37dc38f4f29b096784e6429d69ac0eb34c19ff",
  "findings": [
    { "id": "SF1", "severity": "should-fix", "title": "Runbook 5 step 2's backup rotates away the dump step 4 restores when both share a UTC day", "evidence": [{ "file": "docs/runbook.md", "line": 470 }, { "link": "https://github.com/KaneNguyen03/poke-life/blob/3944f451a72f28bc2c2f93c5269e941b33b32c93/pr/91/4f37dc3/review-20261224T074852Z/46-runbook-5-live-restore.txt" }] },
    { "id": "SF2", "severity": "should-fix", "title": "A restored dump brings back the admin password of its day, undoing section 6's replacement", "evidence": [{ "file": "docs/runbook.md", "line": 476 }, { "link": "https://github.com/KaneNguyen03/poke-life/blob/3944f451a72f28bc2c2f93c5269e941b33b32c93/pr/91/4f37dc3/review-20261224T074852Z/46-runbook-5-live-restore.txt" }] },
    { "id": "SF3", "severity": "should-fix", "title": "A full disk or a session on poke leaves poke_incoming unmentioned; no free-space check before step 4", "evidence": [{ "file": "infra/restore.sh", "line": 84 }, { "file": "docs/runbook.md", "line": 473 }, { "link": "https://github.com/KaneNguyen03/poke-life/blob/3944f451a72f28bc2c2f93c5269e941b33b32c93/pr/91/4f37dc3/review-20261224T074852Z/49-S1-disk-full.txt" }] },
    { "id": "N1", "severity": "note", "title": "A frame-shaped message line naming a real file still sends its words as a frame's function", "evidence": [{ "file": "apps/api/src/modules/ops/sentry-logger.ts", "line": 13 }] },
    { "id": "N2", "severity": "note", "title": "Section 6's hashing container shows the new admin password for about 1.5 s; the runbook does not say so", "evidence": [{ "file": "docs/runbook.md", "line": 566 }] },
    { "id": "N3", "severity": "note", "title": "An interrupt after the swap ends with no last line and exit 0", "evidence": [] },
    { "id": "N4", "severity": "note", "title": "No test pins the object key to the project (B3 survives)", "evidence": [{ "file": "infra/backup.sh", "line": 66 }] },
    { "id": "N5", "severity": "note", "title": "CodeRabbit minors: redirect, unchained checkout, deadline vs unit limit, email case, _incoming drop, pre-merge debt", "evidence": [] },
    { "id": "N6", "severity": "note", "title": "Runbook figures: 20 MB from synthetic events; 185 is now 183", "evidence": [{ "file": "docs/runbook.md", "line": 326 }] },
    { "id": "N7", "severity": "note", "title": "The bucket lock step cannot be checked from what it cites", "evidence": [{ "file": "docs/runbook.md", "line": 302 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route plan PR 21b, 30 changed, 12 outside, each explained, infra/test/job.test.mjs named; only the 11 announced files changed since 5ad2d97e; no package change" },
    "tests_added": { "result": "pass", "reason": "restore 12, backup 8, job 5 and ops 15 tests cover the swap, the deadline, the project names, the job script, N1 and N2; survivors B2, B3, B7, U1, R6, R7 pin no plan rule" },
    "failing_first": { "result": "pass", "reason": "M7, M23, M24 each red under node --test infra/test/; 19 of 25 of my mutants on the new code killed; the author's red logs on 5ad2d97e exist" },
    "no_comments": { "result": "pass", "reason": "no comment added since 5ad2d97e outside tests and docs" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..4f37dc38: no leaks; no .env tracked; the runbook names no real token, bucket or DSN" },
    "live_scenario": { "result": "pass", "reason": "21a stack, throwaway .env: 375 = 375 orders, 17 of 17 tables and two checksums equal; SEED_NOW 40 days ahead: 0 before, 183 after; torn down" },
    "regression_case": { "result": "n/a", "reason": "route plan PR 21b, not a fix pull request" }
  }
}
```

Verdict: pass with conditions

