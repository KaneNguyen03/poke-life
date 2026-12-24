# Review 6491080138 on #91

- Reviewed commit: `5ad2d97ecb79d3933b9267942dc5f8a5960d7c09`
- Submitted: 2026-12-24T04:48:43Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/91#pullrequestreview-6491080138

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5ad2d97ecb79d3933b9267942dc5f8a5960d7c09, run in a scratch clone (head merged with `main` `ff162132`, same tree) and a local 21a rehearsal on the project's host.

**Verdict: pass with conditions.** Everything the plan's Verification asks holds, and nothing below blocks the merge. A backup restores exactly: 16 of 16 tables have the same row counts, and two table checksums match. The nightly job, the cleanup, the Sentry wiring and the uptime switch all do what the body says. Six things should change on this pull request before Kane follows the runbook. A live restore drops `poke` before it knows the dump loads (S1). A stalled R2 copy stops every later backup without a word (S2). A rehearsal backup on this host lands in production's folder, its rotation and its bucket (S3). The admin password is outside Kane's no-reuse condition while Docker shows it in clear (S4). The DNS move has no DNSSEC check (S5). Three mutants survive (S6).

Logs: https://github.com/KaneNguyen03/poke-life/tree/5cbbccc33d50058047a47bfbe60cdf0129a646d3/pr/91/5ad2d97/review-20261224T044528Z (each `logs/NN` below is a file there; the scripts I used are under `scripts/`). Every command ran with no `ANTHROPIC_*`, `CLOUDFLARE_*`, `AWS_*`, `R2_*` or `SENTRY_*` variable in its environment. Nothing was deployed, tagged or pushed to a registry, no outside service was called, and no systemd unit or timer was installed. The host clock was not touched.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | 0 (`01`) |
| Lint, before and after the build | `npm run lint` | 0, 0 (`02`, `16`) |
| Typecheck | `npm run typecheck` | 0 (`03`) |
| Unit | `npm test` | 0: 11 + 204 + 148 + 636 (`04`) |
| Build | `npm run build` | 0 (`15`) |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | 0: 33 files, 343 tests, `prisma/seed.int.test.ts` among them (`18`) |
| Infra | `node --test infra/test/` | 0: 59 tests, as the body says (`05`) |
| Guards | `guards.test.mjs`, `module-table.test.mjs`, `module-table.mjs`, `doc-links.test.mjs`, `doc-links.mjs --list`, `no-exists-only-tests.mjs` | all 0; 231 `ok` lines (`06`) |
| Scope, title | `plan-scope.mjs --pr 91`, `pr-title.mjs` | 0: `Route: plan PR 21b`, 29 changed, 11 outside, each explained in `## Scope`; title ok (`07`, `08`) |
| Planted | `node evals/planted/run.test.mjs`; `run.mjs --only p72-lint-module-edge-ops` | 31/31; `CAUGHT … Module "ops" may not import module "orders" (design §6.6)` (`09`, `10`) |
| CI on the head | check runs of `5ad2d97e` | 35 success, 2 skipped (`publish`, `review-verdict`), 0 failed; `image` and `deploy-script` green; `deploy-script` ran `node --test infra/test/`, 59 pass (`11`, `12`) |
| Merge | `git merge-tree --write-tree origin/main 5ad2d97e` | `bfce0371…`, the tree I tested (`19`) |
| Secrets | `gitleaks git . --log-opts=origin/main..5ad2d97e` | 11 commits, no leaks; only `.env.example` tracked (`19`) |
| Packages | `git diff origin/main...5ad2d97e -- '*package.json' package-lock.json` | no change (`19`) |
| Comments | added `//`, `/*`, `#` lines | only doc comments on exported APIs (`OpsModule`, `sentryTarget`, `sentryEvent`, `SentryLogger`), two with their protocol links (`19`) |

### Live, on the 21a stack (`infra/deploy.sh local-qa91`, an image built from this tree, a throwaway `infra/.env` with random secrets and no key, `cloudflared` off)

Port 3000 and `10.88.0.0/24` were free before. No `poke-life-rehearsal` container, network or volume was left over.

| Plan condition / brief item | Seen |
| --- | --- |
| Back up, restore into a scratch database, order counts | `poke` 3,387 orders, restored copy 3,387. All 16 tables have equal counts, `order_events` 401,448 included. `md5` of `orders` and of `users` are equal (`30`) |
| Nightly job, `SEED_NOW` 40 days ahead (clock untouched) | seed-sandbox orders in that date's last 30 days: 0 before, 185 after; 373 in all; newest 2027-02-01 (`25`) |
| Dump taken while 3,000 order+payment transactions commit | the restored copy holds 370 writer orders, numbered 1 to 370 with no gap, 370 payments, 0 orders without a payment (`28`, `29`) |
| File and folder | dump `600`, folder `700`, outside the checkout (`27`) |
| `argv` of every process, read from `/proc` while dumping, copying and restoring (996 and 897 samples) | 0 lines with the database password, the R2 key, the secret, the endpoint or the admin password. The lines seen were `pg_dump -U poke -d poke --format=custom`, `curl --silent --show-error --fail --config -` and `pg_restore -U poke -d poke_restore --no-owner --exit-on-error` (`44-argv-*.json`) |
| Copy to an HTTPS stand-in on `127.0.0.1` | `PUT /<bucket>/poke-life/<file>` over TLS 1.3. The SigV4 signature checks with the secret. The scope is `auto/s3`, the signed headers are `host;x-amz-content-sha256;x-amz-date`, and the payload hash equals the body (`27`) |
| Failed copy | missing file, `http://` endpoint, 500, refused, untrusted certificate: each exits 1 and keeps the dump, with no `.partial` left. A stand-in that never answers: still running after 90 s, when my `timeout` killed it (`37`, S2) |
| Rotation, with my own dated files | 40 nightly files plus a new dump: 9 kept, which is 7 days (17 to 24 Dec) and 4 ISO weeks (W49 to W52), the oldest 6 Dec. An empty folder keeps 1. `notes.txt` and `poke-manual.dump` are left alone. Of three dumps on one day, the newest is kept. A file named `poke-2026-02-30T…Z.dump` makes the run exit 1 with `date: invalid date` before the copy (`36`) |
| Cleanup | a sandbox expired 16.0 min ago is deleted with its 2 users and 1 order. One expired 14.0 min ago, a live one and the seed sandbox stay (`24`). M22 below makes 15 min into 0: red |
| Reset keeps / restores | A visitor's live sandbox keeps its 2 orders. Another visitor placed 12 orders during the reset: 12 kept. The real admin signs in with the password set at the first seed (200). An admin-added product is kept. A seed product's price comes back, but its `is_available=false` stays (N4) (`25`) |
| Two jobs at once; jobs during a deploy | cleanup and reset together: both exit 0. Both during `deploy.sh` of the same tag: all exit 0, then `/readyz` 200 (`26`) |
| `restore.sh` | It says `about to write <dump> into database poke_restore of compose project …` first. It refuses `poke_restore` again (16 tables), `poke` while the API runs (with `--force` too), `Poke`, and `--database` with no value. A non-dump, a truncated dump and an empty file each fail with only `pg_restore`'s line (`31`). On `poke`, see S1 (`32`, `34`). The runbook's live restore, steps 1 to 3: 3,387 orders, admin 200, `/readyz` 200 (`35`) |
| Bad `SEED_NOW` (`tomorrow`, `2027-13-01T00:00:00Z`, `2027-02-01`) | each exits 1 with `SEED_NOW is not an ISO datetime …` and writes nothing: a sentinel price I set stayed (`39`) |
| Runbook 4, "A migration that failed" | with a failed row the running image does not contain, `deploy` stops at `P3009`. Item 2 as written prints `Migration … marked as rolled back.`, and item 3 gives `ready` (`41`) |
| `latency.sh` | `requests=50 failed=0 p50_ms=2 p95_ms=4 max_ms=5` against `127.0.0.1:3000`. `0` gives the usage line and exit 2; a closed port gives `failed=3`, exit 1 (`40`) |
| Units | `systemd-analyze --user verify`: as committed, only the three missing `~/poke-life-prod` `ExecStart` paths. On copies pointed at the clone: 0. Calendars: 02:30 and 03:00 `Asia/Ho_Chi_Minh` are 19:30 and 20:00 UTC; `hourly` also fires at 20:00. `Linger=yes` here (`38`) |
| Teardown | containers, network, volume, image `…:local-qa91` and my stand-ins removed; 0 left on port 3000 or `10.88.0.0/24` (`42`) |

### Sentry, through the real app (`ProblemFilter`), against a stand-in on `127.0.0.1` (`43`; probe file `scripts/qa-probe.test.ts.txt`, run in the clone, then removed)

Each request carried a cookie, a Bearer header and `CF-Connecting-IP`.

| Error | HTTP | Reports | Probe values in the request |
| --- | --- | --- | --- |
| `Error` whose message holds an email, a token-shaped value and an `INSERT … VALUES ('<visitor address>' …)` | 500 | 1 | none |
| `Error` with an object `cause` holding an email, a token, an address and an inner `Error` | 500 | 1 | none |
| `PrismaClientKnownRequestError` whose message quotes the email and the SQL, with values in `meta` | 500 | 1 | none (type `PrismaClientKnownRequestError`) |
| Validation error (a `zodDto` body with an email in an extra field) | 400 | 0 | none |
| Thrown plain object | 500 | 1 | none (no `exception`) |
| `Error` whose message has a line shaped like a frame | 500 | 1 | **the email and the token, as a frame's `function` and file name** (N2) |

**Every field that leaves the host**:

- The envelope header `{event_id, sent_at}` and the item header `{type: "event"}`.
- The event: `event_id`, `timestamp`, `platform: "node"`, `level: "error"` and `logger` (the Nest context, e.g. `ProblemFilter`).
- `message.formatted`: the log line, only when our code wrote it as a string. These are `traceId=<uuid>`, `payment_expiry_failed`, `chat_send_failed code=… error=…`, `order.status_changed handler failed for order <order id>`, `ai_cost_over_reservation …`, `ai_cache_write_failed error=…`, and Nest's own string lines (`Failed to resolve … on client connection`, a listen error's `toString()`).
- `exception.values[0].type`, and `stacktrace.frames[]` with `function`, `filename`, `lineno`, `colno` and `in_app`. `filename` is relative to the API folder, a `node_modules/…` path, a base name or `node:internal/…`, never an absolute host path.
- HTTP: `POST <DSN origin>/api/<project>/envelope/` with `content-type: application/x-sentry-envelope` and `x-sentry-auth: Sentry sentry_version=7, sentry_key=<DSN public key>, sentry_client=poke-life-api/2.0.0`.
- Fetch's own `accept`, `accept-language`, `accept-encoding`, `sec-fetch-mode`, `user-agent: node`, `content-length`, `host` and `connection`, and the host's address.

No cookie, header, body, client address, error message or environment value is sent, the one case in N2 aside.

| DSN | API |
| --- | --- |
| unset, empty, spaces | starts, no logger swap, `fetch` called only by the test (author's tests) |
| `https://k:s@…/1`, `http://k@203.0.113.5/1` | starts, logs `error_reports_off reason=SENTRY_DSN_not_a_dsn`, sends nothing |
| `https://k@10.1.2.3/1`, `http://k@localhost:1/1`, a path prefix | accepted: posts to `https://10.1.2.3/api/1/envelope/` etc. (only Kane sets this value) |
| `https://%@sentry.example.com/1` | **the API does not start: `URIError: URI malformed`** (N1) |

| Storm | Errors | Requests to the stand-in | Max open there | Request p50 / p95 |
| --- | --- | --- | --- | --- |
| fast stand-in | 500 in 1.1 s, 25 at a time | 87 | 4 | 40 / 135 ms |
| answers after 2 s | 300 | 4 | 4 | 23 / 114 ms |
| never answers | 2,000, 50 at a time | 4, still 4 after 6 s | 4 | 46 / 115 ms |

A hanging Sentry does not slow a request. At most 4 reports are in flight; the rest are dropped, not queued.

### Breaks (the brief's six first), each reverted (`50`, `51`, `52`, `53`)

| # | Change | Command | Exit | Caught by |
| --- | --- | --- | --- | --- |
| M1 | `restore.sh`: the refusal of a database with tables removed | `node --test infra/test/` | 1 | "refuses a database that holds data unless --force is passed, and writes nothing" |
| M2 | rotation keeps one day fewer (`DAILY=6`) | same | 1 | "keeps the newest copy of each of 7 days and of each of 4 weeks, by the dates in the file names" |
| M3 | backup file mode loosened (`umask 022`) | same | 1 | "dumps the whole database to a file only its owner can read, outside the checkout, …" |
| M15 | the error's message added to the report (`value: <first stack line>`) | `vitest --project unit src/modules/ops` | 1 | "holds no request body, cookie, Authorization, email, client address or environment value" |
| M4 | `uptime.yml`: `!= 'true'` | `node --test infra/test/` | 1 | "has one job, which runs only when the repository variable UPTIME_ENABLED is true" |
| M22 | `SANDBOX_CLEANUP_DELAY_MS = 0` | `vitest --project int test/demo/sandbox-cleanup.int.test.ts` | 1 | "removes a sandbox expired 20 minutes ago … and keeps one expired 10 minutes ago" |
| M5 | `WEEKLY=3` | infra | 1 | killed |
| M6 | endpoint regex accepts `http://` | infra | 1 | killed |
| M7 | a failed `curl` copy no longer fails the job | infra | **0** | **survived** (S6) |
| M8 | `proto = "=https"` removed | infra | 0 | survived: the endpoint regex still refuses `http://` (defence in depth) |
| M9 | a folder inside the checkout allowed | infra | 1 | killed |
| M10 | `restore.sh` writes `poke` by default | infra | 1 | killed (4 tests) |
| M11 | `poke` no longer refused while the API runs | infra | 1 | killed |
| M12 | the "about to write" line removed | infra | 1 | killed |
| M13 | an issue on the first failure | infra | 1 | killed |
| M14 | a second issue while one is open | infra | 1 | killed |
| M16 | no cap in flight | unit ops | 1 | killed |
| M17 | no timeout on a report | unit ops | 1 | killed |
| M18 | plain `http` to any host | unit ops | 1 | killed |
| M19 | absolute frame paths | unit ops | 1 | killed |
| M20 | an unset DSN parsed and warned about | unit ops | 1 | killed |
| M21 | `SEED_NOW` ignored | `vitest --project int prisma/seed.int.test.ts` | 1 | killed |
| M23 | `poke-life-job.sh` drops `-e SEED_NOW` | infra | **0** | **survived**: no test runs the job script (S6) |
| M24 | the reset runs `SEED_PROFILE=dev` | infra | **0** | **survived** (S6) |
| G1 | `module-table.test.mjs` literal without `ops` | `node scripts/guards/module-table.test.mjs` | 1 | "src/common allowed every module in the rule only fails on its row" |
| G2 | `ops: ['orders']` | `node scripts/guards/module-table.mjs` | 1 | `FAIL ops: docs/architecture.md says … the lint rule says …, orders` |
| G3 | no `ops` row | `eslint` on `ops.module.ts` | 1 | `Module "ops" has no row in packages/config/eslint/module-boundaries.js` |

24 mutants: 20 killed, 4 survived. 3 guard breaks: 3 caught.

## Blockers

None.

## Should fix

**S1. A live restore drops `poke` before it knows the dump loads, and does not say what is left.** `infra/restore.sh:62` runs `DROP DATABASE … WITH (FORCE)` before `pg_restore` at `:67`, which runs without `--single-transaction`. The script checks only that the file is readable. Live, with the API stopped as runbook 5 says (`32`, `34`):
- `--force --database poke` with a file that is not a dump: `pg_restore: error: input file does not appear to be a valid archive`, exit 1. `poke` then has 0 tables.
- A truncated dump: 16 tables, 0 orders, 0 users.
- Ctrl-C 3 s into a good restore: 16 tables, 0 rows. The script printed nothing after `about to write`.
- Then step 3, `infra/deploy.sh`: `deploy: local-qa91 is ready`, `/readyz` 200, `GET /products` → `[]`. The site is up and its data is gone.

Runbook 5, "Restore the live database" (`docs/runbook.md:400-409`), has no step to back up the current database or to load the dump into `poke_restore` first. It also does not pause the timers: the cleanup and the reset start their own containers against `poke` while the API is stopped. CodeRabbit's inline comment on `docs/runbook.md:405` and its second architecture finding say the same, and both are valid.

Fix: load into a scratch database, then swap with `ALTER DATABASE … RENAME`. At the least, run `pg_restore --list` before the drop and say `database poke is now empty/partial` on failure. In the runbook, `systemctl --user stop poke-life-{cleanup,backup,reset}.timer` (and wait for running jobs), then `infra/backup.sh`, before step 2; then start the timers again after step 3.

**S2. A stalled off-host copy never ends, and every later backup then stops silently.** `infra/backup.sh:61` runs `curl` with no `max-time`. The units are `Type=oneshot` with no `TimeoutStartSec` (`infra/systemd/poke-life-backup.service:5`), and for `oneshot` systemd sets no start timeout. A stand-in that accepts and never answers kept `backup.sh` running until my `timeout 90` killed it (`37`: `[hangs] rc=124 after 90 s`). Under systemd, the unit stays `activating`, so later firings do not start it, and nothing fails, so nothing shows. CodeRabbit's comment on that line is valid. Fix: `max-time = 1800` (or a speed limit) in the `curl` config, and a `TimeoutStartSec` on the three services. The runbook should also say how to see a failed or stuck job, e.g. `systemctl --user list-units 'poke-life-*'`.

**S3. A rehearsal backup on this host writes into production's backups.** `infra/backup.sh:11-12` choose the folder and the credentials from the user's home whatever the project. `:62` uploads to `poke-life/<file>` whatever the project. Agents run as the same user as production, and plan Verification asks them to rehearse backups here. Once Kane has installed production, a rehearsal run with the defaults (as runbook 2.11 documents them) does three things:
- it lands its dump in `~/.local/state/poke-life/backups`;
- rotation then keeps only the newest dump of each day, so that day's production dump is deleted (`36`, R3: of three dumps on one day only the newest stays);
- the throwaway dump goes to Kane's bucket, where runbook 5 tells him to take the newest object when the host's copies are gone.

CodeRabbit's third architecture finding is valid. Fix: refuse the default folder and the default credentials for a `local-*` tag, or put the project in the folder, the file name and the object key.

**S4. The admin password is a secret of this demo that Docker shows in clear, and Kane's condition does not reach it.** Runbook 2.7 (`docs/runbook.md:159`) says "The password goes through the environment only, never a command line". That is true of `ps`, but `poke-life-job.sh` passes it to `compose run -e ADMIN_PASSWORD`. While the seed ran, `docker inspect` of the run container held the line `ADMIN_PASSWORD=<the password>` in 5 of 5 samples (`22`; the sampler counted, it did not print). Kane's decision is "không dùng lại secret ở nơi khác". Step 2.3 applies it to `infra/.env` only, and section 6 has no way to replace this password. Fix: in 2.7, say that the container's environment shows it to every Docker session, so it must be a new password used nowhere else. Add the replacement to section 6 (delete the admin row and run 2.7 again, as 2.7 already says for a deleted row).

**S5. The DNS move has no DNSSEC step, which is the usual way such a move takes a whole domain down.** Step 4 (`docs/runbook.md:42`) changes the name servers. If DNSSEC is on at Hostinger (a DS record at the registry), validating resolvers fail the whole of `kanenguyen.com`, portfolio and mail, until the DS record is removed and its TTL passes. Design §11.3 does not have the step either. Fix, before step 4: "at Hostinger, turn DNSSEC off and wait until `dig DS kanenguyen.com +short` prints nothing; after Active, enable it in Cloudflare". Add to step 2 that every A/CNAME record the mail uses (an MX target, `autodiscover`) stays DNS only. I did not query the domain (no outside call), so whether DNSSEC is on is not known.

**S6. Three mutants survive.**
- M7: `infra/test/backup.test.mjs:242` covers only failures that happen before `curl` runs (no file, `http`, a missing key). Replacing `fail "… the off-host copy failed"` with `true` stays green, so whether a failed copy fails the job, which the brief asks, has no test. Live it does: a 500, a refused connection and an untrusted certificate each exit 1 (`37`).
- M23 and M24: `infra/systemd/poke-life-job.sh` has no test at all. Dropping `-e SEED_NOW` or running `SEED_PROFILE=dev` stays green.

Fix: a stand-in that answers 500 in `backup.test.mjs`, and a test of `poke-life-job.sh` with the stand-in `docker.sh` the other infra tests use.

## Notes

- **N1.** A `%` in the DSN's key stops the API: `sentryTarget` calls `decodeURIComponent` unguarded (`apps/api/src/modules/ops/sentry-logger.ts:40`), and `https://%@sentry.example.com/1` gives `URIError: URI malformed` at boot (`43`). The body and runbook 2.10 (`docs/runbook.md:251`) say an invalid value only logs `error_reports_off` and sends nothing. With `deploy.sh`, the rollback reads the same `infra/.env`, so the site would stay down. CodeRabbit is valid. A real DSN's key is hex, so this needs a typo.
- **N2.** A line inside an error's message shaped like a frame (`    at <name> (/<path>:1:1)`) goes out as a frame. `FRAME` (`sentry-logger.ts:10`) matches every line of `stack`, the message's included, and my probe sent an email and a token-shaped value this way (`43`). I found no route where a visitor's text reaches an `INTERNAL` error's message: every body is parsed by Zod first, and the gateway logs only `chat_send_failed code=… error=…`. Reading frames only after the first line that starts with `    at ` would close it.
- **N3.** Sentry, smaller points:
  - Reports past 4 in flight are dropped with no log line. Runbook 2.10 says "Each error … is then sent" (`docs/runbook.md:246`), and CodeRabbit's pre-merge check wants this named in the body.
  - `fetch` follows redirects (CodeRabbit).
  - Any `https` host is accepted, private ranges included; only Kane sets this value.
  - The `order.status_changed` line sends an order id, an opaque UUID.
- **N4.** The nightly reset puts back the name, price, description and recipe of each seed item, but not `is_available` or `archived_at`: the seed's `update` has neither (`apps/api/prisma/seed/seed.ts:87`). A seed product Kane makes unavailable stays so, while a price he changes comes back. Design §11.3 says only "restores the catalog". The runbook should say which fields.
- **N5.** Timers:
  - Nothing tells Kane when a job fails. There is no `OnFailure=`, and the uptime check watches the site only.
  - `Persistent=true` catches up at boot, possibly before Docker and `db` are up. Such a run fails, and nothing retries it until the next night.
  - After a night with the host off, `After=poke-life-backup.service` (`infra/systemd/poke-life-reset.service:3`) orders the two jobs only if both are queued together. Harmless: the reset only rewrites seed rows and the catalog.
  - The hourly cleanup and the reset both fire at 20:00 UTC. Run together they pass (`26`).
- **N6.** Rotation keeps the newest dump of each of the last 7 days that have one, and of each of the last 4 ISO weeks (Monday to Sunday, by the UTC date in the name; a 02:30 ICT run is named the day before). The current week counts among the 4. So 9 files reach back 18 days (`36`). That matches restic's `--keep-daily 7 --keep-weekly 4`, and the runbook says it right. A file named like a backup with an impossible date makes every run exit 1 with `date:`'s message, before the copy (`infra/backup.sh:32`).
- **N7.** `uptime.yml` finds the open issue by title among the first 200 (`.github/workflows/uptime.yml:40`, CodeRabbit). Anyone can open an issue with that title in this public repository and so silence the alerts; filtering on `author:app/github-actions` closes it. A live restore longer than 15 minutes opens an issue; runbook 5 could say so. Off, I confirmed the chain: a run whose only job is skipped ends `skipped`, and `test-logs` then skips its own job. Example: `review-verdict` run 51453190205 has 1 job, `skipped`, 0 steps. `test-logs` shows 4 skipped runs among its last 100.
- **N8.** After a live restore, refresh tokens revoked after the dump work again until they expire (CodeRabbit's first architecture finding, valid). `DELETE FROM refresh_tokens` after step 2 signs everyone out instead.
- **N9.** The R2 token is Object Read & Write. A session that reads `r2.env`, and Kane's decision accepts that agents can, can also delete or overwrite the bucket's history (CodeRabbit's fourth finding, valid). An R2 bucket lock rule on `poke-life/` would keep 35 days that no token can erase.
- **N10.** Runbook wording:
  - 2.3, condition 2: "No value of this file is used anywhere else" (`docs/runbook.md:80`) is wider than Kane's "secret", and `ADMIN_EMAIL` cannot meet it.
  - 2.7: "the order count depends on the day" (`:167`). It is always 373: 60 days of `ORDERS_PER_DAY` by day index.
  - 3, Deploy: no step brings `~/poke-life-prod` to the tag being deployed (`git fetch --tags && git checkout <tag>`). A later `compose.prod.yml` change would otherwise not reach the host.
  - 2.1: Node is not named, but `scripts/docker.sh:7` runs `node` (CodeRabbit). On this host `node` is on the user manager's PATH.
  - 6, `POSTGRES_PASSWORD`: the four lines are not chained, so a failed `ALTER ROLE` still changes the file and deploys (CodeRabbit).
  - 2.11: `mkdir -p ~/.config/poke-life` runs before `umask 077`, so the folder is `775`; the file is `600`.
- **N11.** `infra/.current` is still not ignored (`?? infra/.current` after my deploy; #88 N4). It is not in this section's paths.

## Runbook, as Kane would follow it

- **Kane's decision** (`docs/runbook.md:18-30`) quotes him faithfully, with one bracket in place of the host's name. The English gloss matches his words, and nothing more is put in his mouth. 2.3 turns his condition into steps. The gaps are S4 (the admin password) and N10 (the wording of 2.3).
- **Ran, in the rehearsal:**
  - 2.3's `.env` snippet, exactly, with `read -rs` fed on stdin: `600`, `compose config` valid.
  - 2.5 with a local tag: `is ready`, `200`, `.current`.
  - 2.7 through `poke-life-job.sh reset`: 373 orders, sign-in 200 with the password, 401 with another.
  - 2.9's three jobs by hand, `systemd-analyze` on copies of the units, and `Linger=yes`.
  - 2.11's credentials snippet, exactly, with `HOME` in my scratch folder, then `backup.sh` on its defaults: `600`/`700`, copied.
  - 2.13 on loopback.
  - 4's failed migration, items 2 and 3.
  - 5's check of a backup, its refusal, the counts, `DROP DATABASE poke_restore`, and the live restore, steps 1 to 3.
- **Not run:**
  - 1, the DNS move.
  - 2.2, 2.6, 2.8: Cloudflare, the tunnel, the Worker and the header check.
  - 2.4: the tag and GHCR.
  - 2.9: installing the timers.
  - 2.10 and 2.12 for real.
  - 3's `compose cannot resolve` and 4's interrupt paths: 21a's, not repeated.
  - All of 6: the agent guard refuses `set_value`, because its `awk` reads `infra/.env` (`key-file`). That is the guard working as meant, not a weakness. The Cloudflare, Anthropic, Sentry and R2 sides need their consoles.
- **Wrong or not doable as written:**
  - 5's live restore (S1).
  - 2.7's secret claim (S4).
  - 1 (S5).
  - 2.10's invalid-DSN line (N1).
  - 2.9: nothing to notice a later failure or a stuck backup (S2, N5).
  - The wording items in N10.

## The eight places outside "May touch"

1. **`apps/api/prisma/seed.ts` and its test.** Needed and minimal (+7 −1).
   - Only the seed script reads `SEED_NOW`. Neither `compose.prod.yml` nor the API source names it.
   - A bad value exits 1 before any write (`39`, and `seed.int.test.ts`).
   - Production could set it only through the shell that runs `poke-life-job.sh` (`${SEED_NOW:+-e SEED_NOW}`). A unit carries no shell variable, and `infra/.env` cannot pass it, because the service does not list it.
   - A valid wrong date would misdate the seed orders until the next night. The runbook says no step sets it.
   - Not weaker.
2. **`infra/test/{backup,restore,uptime}.test.mjs`.** Run by `deploy-script` (59 pass in CI on the head). Needed, and not weaker.
3. **`app.module.ts` (+2).** Needed: nothing else loads `OpsModule`.
4. **`compose.prod.yml` (+1).** Needed. `${SENTRY_DSN:-}` is empty when unset, so reporting stays off.
5. **`docs/architecture.md`.** The generated `ops` row matches `EDGES`, and removing it fails `module-table.mjs`. The removed bullet said the row was missing, which is now false. Not weaker.
6. **`docs/README.md`.** The hub link `doc-links` needs. Minimal.
7. **`scripts/guards/module-table.test.mjs`.** `ops` is appended inside the anchored literal, so the test still pins the whole list. Without `ops` it goes red (G1).
   - The body's history is right: the line came in with `2de64ca7` (#55 S7) and is untouched since.
   - The `ai: ['catalog']` row dates from `2e346d1b`.
   - Not weaker.
8. **`.github/workflows/test-logs.yml` (+1).** The body's account is right while the workflow is off: skipped `Uptime` runs leave `test-logs` skipped. It cannot hurt before then.
   - Once on, `test-logs` runs 96 times a day, each run committing to `qa-logs`.
   - The rule belongs in the harness pull request it names.

## Scope and hygiene

- Every path outside the section is named under `## Scope`, and the reasons hold. No `package.json` or lockfile changes. The `harness` label is right.
- The body has 36 lines, with the fixed headings in order. Its figures match mine: 59 infra tests, 31/31, `CAUGHT`, 373 = 373, 0 → 185, and +1,933 −5.
- Two figures are now stale:
  - The verification comment says CodeRabbit gave no review. It reviewed this head at 03:57 UTC, after the owner's request.
  - It counts 24 jobs. I count 25 distinct passing names, CodeRabbit included, plus 2 skipped.
- **CodeRabbit on this head, classed:**
  - Architecture findings: sign-outs undone, valid (N8); destroy before load, valid (S1); rehearsal and production backups share storage, valid (S3); the R2 token's write authority, valid (N9).
  - Inline: the `%` DSN, valid (N1); redirects, valid and minor (N3); Node not listed, valid as a Note (N10); reports dropped, valid (N3); timers during a restore, valid (S1); `ALTER ROLE` not chained, valid as a Note (N10); no backup deadline, valid (S2).
  - Additional: `--limit 200`, valid and minor (N7). A `200` counted after a `curl` timeout, unverified by CodeRabbit too, minor: a status line is enough for an uptime probe.
  - Pre-merge: the undeclared silent drop, valid (N3).

## Not verified

- Anything on Cloudflare, R2, Sentry or GitHub Actions for real: the DNS move, the tunnel, the Worker and its headers, GHCR, the uptime workflow switched on, and an issue opened.
- Whether DNSSEC is on for the domain (S5).
- How Cloudflare's tunnel-token rotation treats a running connector.
- The timers installed and firing, and catch-up after a reboot. I verified the units only offline.
- Section 6's replacements: refused for agents by the guard, as meant, and the rest needs consoles.
- The second-interrupt and hang-up paths of `deploy.sh`: 21a's, not repeated.
- `npm audit` and `npm install --package-lock-only`: no package file changed, and CI's `audit` passed on the head.
- I did not query the domain or any outside address.

```json
{
  "verdict": "pass with conditions",
  "commit": "5ad2d97ecb79d3933b9267942dc5f8a5960d7c09",
  "findings": [
    { "id": "S1", "severity": "should-fix", "title": "A live restore drops poke before it knows the dump loads; a bad, truncated or interrupted restore leaves it empty and says nothing; the runbook neither backs up first nor pauses the timers", "evidence": [{ "file": "infra/restore.sh", "line": 62 }, { "file": "docs/runbook.md", "line": 404 }, { "link": "https://github.com/KaneNguyen03/poke-life/blob/5cbbccc33d50058047a47bfbe60cdf0129a646d3/pr/91/5ad2d97/review-20261224T044528Z/32-restore-live.txt" }] },
    { "id": "S2", "severity": "should-fix", "title": "A stalled off-host copy never ends (curl without max-time, oneshot without timeout), so later nightly backups stop silently", "evidence": [{ "file": "infra/backup.sh", "line": 61 }, { "file": "infra/systemd/poke-life-backup.service", "line": 5 }, { "link": "https://github.com/KaneNguyen03/poke-life/blob/5cbbccc33d50058047a47bfbe60cdf0129a646d3/pr/91/5ad2d97/review-20261224T044528Z/37-failed-copy.txt" }] },
    { "id": "S3", "severity": "should-fix", "title": "A rehearsal backup on this host uses production's folder, rotation slots and R2 key prefix, displacing that day's production dump", "evidence": [{ "file": "infra/backup.sh", "line": 11 }, { "file": "infra/backup.sh", "line": 62 }] },
    { "id": "S4", "severity": "should-fix", "title": "The admin password is in clear in the seed container's environment (docker inspect), and neither Kane's no-reuse condition nor section 6 covers it", "evidence": [{ "file": "docs/runbook.md", "line": 159 }, { "file": "infra/systemd/poke-life-job.sh", "line": 30 }] },
    { "id": "S5", "severity": "should-fix", "title": "The DNS move changes name servers with no DNSSEC check, which can take the portfolio and mail down", "evidence": [{ "file": "docs/runbook.md", "line": 42 }] },
    { "id": "S6", "severity": "should-fix", "title": "Survivors: a failed curl copy that no longer fails the job (M7), and poke-life-job.sh, which no test runs (M23, M24)", "evidence": [{ "file": "infra/test/backup.test.mjs", "line": 242 }, { "file": "infra/systemd/poke-life-job.sh", "line": 29 }] },
    { "id": "N1", "severity": "note", "title": "A percent sign in the DSN key stops the API at boot (URIError), not error_reports_off", "evidence": [{ "file": "apps/api/src/modules/ops/sentry-logger.ts", "line": 40 }] },
    { "id": "N2", "severity": "note", "title": "A frame-shaped line inside an error message is sent as a frame; no visitor route to it found", "evidence": [{ "file": "apps/api/src/modules/ops/sentry-logger.ts", "line": 10 }] },
    { "id": "N3", "severity": "note", "title": "Reports past four in flight are dropped silently; redirects followed; any https host accepted", "evidence": [{ "file": "apps/api/src/modules/ops/sentry-logger.ts", "line": 121 }] },
    { "id": "N4", "severity": "note", "title": "The nightly reset restores names, prices and recipes but not is_available or archived_at", "evidence": [{ "file": "apps/api/prisma/seed/seed.ts", "line": 87 }] },
    { "id": "N5", "severity": "note", "title": "Timers: no alert on failure, boot catch-up before Docker, backup-before-reset not ordered after downtime", "evidence": [{ "file": "infra/systemd/poke-life-reset.service", "line": 3 }] },
    { "id": "N6", "severity": "note", "title": "Rotation keeps 9 files back 18 days; an impossible date in a file name fails every backup", "evidence": [{ "file": "infra/backup.sh", "line": 32 }] },
    { "id": "N7", "severity": "note", "title": "uptime.yml matches the open issue by title among 200, so anyone can silence it", "evidence": [{ "file": ".github/workflows/uptime.yml", "line": 40 }] },
    { "id": "N8", "severity": "note", "title": "A live restore revives refresh tokens revoked after the dump", "evidence": [] },
    { "id": "N9", "severity": "note", "title": "The R2 token can erase the bucket's history; a bucket lock rule would keep it", "evidence": [] },
    { "id": "N10", "severity": "note", "title": "Runbook wording: 2.3 condition, 373 is constant, no checkout update on deploy, Node, unchained ALTER ROLE, folder mode", "evidence": [{ "file": "docs/runbook.md", "line": 80 }] },
    { "id": "N11", "severity": "note", "title": "infra/.current is still not ignored (#88 N4)", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route plan PR 21b, 29 changed, 11 outside, each explained in ## Scope; the eight places judged one by one; no package.json or lockfile change" },
    "tests_added": { "result": "fail", "reason": "backup 5, restore 8, uptime 8, ops 13 and seed.int 2 tests are added, but poke-life-job.sh has none and the failed-curl path has none (S6: M7, M23, M24 survive)" },
    "failing_first": { "result": "pass", "reason": "my six required breaks each go red under CI's command: M1 restore refusal, M2 DAILY=6, M3 umask 022, M15 message in the report, M4 switch reversed, M22 cleanup delay 0; 20 of 24 mutants killed" },
    "no_comments": { "result": "pass", "reason": "the only added comments are doc comments on exported APIs in ops, two with their protocol links; none in shell, YAML or unit files" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on origin/main..5ad2d97e: 11 commits, no leaks; only .env.example tracked; the runbook names no real token, account id, bucket or DSN" },
    "live_scenario": { "result": "pass", "reason": "21a stack, throwaway .env: 3,387 = 3,387 orders, all 16 tables equal, two checksums equal; SEED_NOW 40 days ahead: 0 before, 185 after; torn down" },
    "regression_case": { "result": "n/a", "reason": "route plan PR 21b, not a fix pull request" }
  }
}
```

Verdict: pass with conditions

