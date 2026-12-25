# Review 6502902081 on #101

- Reviewed commit: `cdbfd6da31cf1f02783c9f3e357791dd1345b54e`
- Submitted: 2026-12-25T01:32:54Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/101#pullrequestreview-6502902081

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit cdbfd6da31cf1f02783c9f3e357791dd1345b54e, run in a scratch clone of that head (merged with `main` `1ef51ea5`: the same tree) and a local rehearsal stack (`local-qa101`, project `poke-life-rehearsal`) on the project's host.

**Verdict: pass with conditions.** The alert does what the body says in every failure I could reach: one report, the job's status and lines unchanged, no value of `infra/.env`, of the job's environment or of the database in any request, and the backup through the job script writes the same files and lines as `main`'s. Four things should change on this pull request: a restore whose first existence query fails once ends `now holds` with exit 0 while `poke` still holds the old data (S1); the runbook says step 5 refuses a leftover `poke_incoming` when its `--force` drops it (S2); the report's `curl` obeys a `~/.curlrc`, which can follow a redirect with the key or write the key to a file (S3); and no test pins the 3-minute wait, the 5-second limit or the session check before the swap (S4).

Logs: https://github.com/KaneNguyen03/poke-life/tree/ba03e79f5bddbc42cb07745cfdeb176b6734a9fb/pr/101/cdbfd6d/review-20261225T013125Z (each `NN` below is a file there; captured requests are kept with the key masked).

The jobs and most restores ran under `env -i` with only the variables named in the logs; the deploy and a few restore probes ran in my session's environment, whose `ANTHROPIC_*` variables no compose file passes on and no command printed. The API's AI budget was left unset and no AI route was called. Nothing reached Sentry, Cloudflare, R2 or a registry: every report went to a listener of mine on `127.0.0.1`, the R2 stand-in was a loopback HTTPS server, and the rehearsal's `infra/.env`, credentials file and job environment held marker strings only. No unit, timer or transient unit was installed, and the clock was not touched.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| infra tests | `node --test infra/test/` | 115/115 (`01`) |
| `ops` tests | `npx vitest run src/modules/ops/ops.test.ts` | 16/16 |
| lint, typecheck, test, build, lint | `npm run lint` … `npm run build`, `npm run lint` | all exit 0; `npm test` 11, 206, 151, 648 (and node suites 99, 18) |
| guards | `node scripts/guards/guards.test.mjs` | 94/94 (`02`) |
| scope | `node scripts/guards/plan-scope.mjs --pr 101` | `Route: fix between plan PRs. 10 changed.`; `harness-change`: none |
| title, links | `pr-title.mjs`, `doc-links.mjs` | ok; 242 relative links |
| CI on `cdbfd6da` | `gh pr checks 101` | 26 pass (the 25 jobs the author lists, and `CodeRabbit`), `publish` and `review-verdict` skipped (`03`) |
| red first | head's tests against `main`'s scripts | restore 6 of 19 red, backup 2 of 12, `ops` 1 of 16 (the redirect test); job tests against the job script before the alert (`d40f6149^`) 16 of 24; against `main`'s job script 18 of 24 (`04`) |
| unit file | `systemd-analyze --user verify infra/systemd/poke-life-backup.service` | only "…/poke-life-prod/infra/systemd/poke-life-job.sh is not executable: No such file or directory" (no checkout there) |
| test loop | the three `infra/test` files of this pull request, 30 runs, runs 16 to 30 with two busy loops of mine on both cores | 30 of 30 green, 55 of 55 tests each, 38–69 s a run at loads 6.8–16.7 (`70`) |
| image, rehearsal | `docker build … --tag …:local-qa101`, `infra/deploy.sh local-qa101`, reset job to seed | built in 4 min 47 s; `deploy: local-qa101 is ready`; 373 orders |

### Item 2: what leaves in a report (live, rehearsal)

`infra/.env` held a marker for every value (`POSTGRES_PASSWORD`, `JWT_SECRET`, `TUNNEL_TOKEN`, `ANTHROPIC_API_KEY`, `ADMIN_EMAIL`, the DSN's key), the job's environment two more (`MRKJOBENV`, `ADMIN_PASSWORD`), and the credentials file four (`R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_COPY_DEADLINE_SECONDS=1777`). Each request was captured whole and searched, case-insensitive, for every marker, the scratch path, `/home/`, the user name and the host name (`31`–`36`).

| Job, failure | Exit | Requests | `last_line` | Markers in the body |
| --- | --- | --- | --- | --- |
| backup, credentials file missing | 1 | 1 | `backup: wrote poke-life-rehearsal-<time>.dump, but made no off-host copy: r2.env is missing` | none |
| backup, copy fails (endpoint refuses) | 1 | 1 | `… but the off-host copy failed or passed its deadline of 1777 s` | `R2_COPY_DEADLINE_SECONDS` only (N6) |
| backup, dump folder inside the checkout (2.9's command) | 1 | 1 | `backup: infra is inside the checkout; …` | none |
| cleanup, reset, backup, `db` stopped for the whole wait | 1 each | 1 each | the job's own "did not answer for 3 minutes" line | none |
| all three, no `infra/.current` | 1 each | 1 each | `poke-life-job: infra/.current names no deployed tag, …` | none |
| reset, seed fails (`SEED_NOW=not-a-date`) | 1 | 1 | none (last line `Node.js v26.13.1`) | none |
| reset, no `ADMIN_EMAIL` | 1 | 1 | `poke-life-job: infra/.env sets no ADMIN_EMAIL` | none |
| cleanup fails (wrong database password) | 1 | 1 | none (Prisma's JSON line) | none |
| cleanup and reset, TERM to the group (the stop at the limit) | 143 | 1 | none (`Terminated`) | none |
| reset and cleanup that succeed, DSN set | 0 | 0 | | |

The header carries the key once, in `x-sentry-auth`, as it must. Every line the job's own code can end on (`infra/backup.sh:14`–`:91`, `poke-life-job.sh:10`–`:50`) is fixed text plus, at most, the dump's file name, the credentials file's path, the backup folder's path and the copy deadline. With the defaults the paths are absolute and are cut to their last part. The cutter's limits (`20`, stand-in): a path with a space keeps everything after the space (`/home/John Smith/r2.env` gives `John Smith/r2.env`), a relative or `~/` path is not cut, a path in quotes or after `:` is not cut, and a line another program prints starting `backup: ` would be sent whole (no program the jobs run prints one; I grepped the API and scripts). JSON: quotes and backslashes are escaped, control bytes and non-ASCII are dropped, a 10,000-character line stays valid JSON and is sent whole.

### Item 3: where the DSN can be read

- `ps -eo args`, sampled every 40 ms through a report to a listener that never answers: no line holds the key; `curl`'s command line is `curl --silent --config -`, its environment holds no key, its standard input is a pipe (bash 5.2 here-document), so no file holds the config (`24`).
- No child gets `SENTRY_DSN` in its environment: the value only passes through `sed`'s standard input.
- The journal (the job's stderr) holds no key in any run; the lines name only the `curl` exit status or the HTTP code; `--silent` keeps `curl`'s own error text out.
- The two temporary files are mode 600 and hold the body (no key) and the job's stderr. They are removed on every ending but two: a TERM during the report, and `kill -9` (N2).
- DSN shapes (`26`): a quote, a backslash, a space, `key:secret@`, a query, plain `http` to `10.1.2.3` or to `127.0.0.1.example.com`: each refused with `SENTRY_DSN in infra/.env is not a DSN, …`, which quotes no value; a path prefix (`/prefix/sub/42`) is sent to `/prefix/sub/api/42/envelope/`.
- **`~/.curlrc`: read** (S3, `25`).

### Item 4: a report never changes a job (stand-in `docker.sh`, the real job script and `backup.sh`; `21`, `22`)

| Receiver or host | Exit (without DSN: 1) | Time | Line added |
| --- | --- | --- | --- |
| refuses the connection | 1 | 0.6 s | `… did not reach Sentry (curl exit 7)` |
| accepts, never answers | 1 | 5.3 s (load 11.8) | `… (curl exit 28)` |
| answers after 10 s | 1 | 5.1 s | `… (curl exit 28)` |
| 301 to a second listener | 1 | 0.3 s | `Sentry did not take the report … (HTTP 301)`; the second listener got nothing |
| 500, 429 | 1 | 0.2 s, 0.4 s | `(HTTP 500)`, `(HTTP 429)` |
| `curl` missing from `PATH` | 1 | 0.4 s | bash's "curl: command not found", then `(curl exit 127)` |
| `openssl` missing | 1 | 0.2 s | "openssl: command not found"; the report is sent with `"event_id":""` (N7) |
| temporary folder not writable | 1, **no backup at all** | 0.0 s | only `mktemp`'s message (N4) |
| Docker accepts but never answers | `compose config --environment` returned in 0.25 s (it does not ask the daemon); `compose exec` hung until my 40 s limit (`23`) | | |

Statuses 1, 3, 129, 130 and 143 from the job pass through unchanged, with one request each. A job that succeeds with the DSN set sends nothing.

Signals (`22`, stand-in; `33`, `36` live):

| TERM | During the wait | During the work | During the report |
| --- | --- | --- | --- |
| to the group (systemd at the limit) | 143, ends in 0.2–0.9 s, 1 request | 143, 0.2–0.6 s, 1 request, no partial dump | 143, 0.0 s, the 1 request already sent, **no last line, both temporary files left** (N2) |
| to the script's pid alone | waits out the full 179 s, then 143 and 1 request | **the work runs to its end** (a full backup: dump and copy made), then 143 and a report `backup failed with exit status 143` (N3) | 143 after `curl` ends (3.5 s), files left |

Never two requests for one failure.

### Item 5: the backup through the job script (live, same inputs, `40`–`42`)

| Inputs | `main`'s `infra/backup.sh` | `poke-life-job.sh backup` at the head |
| --- | --- | --- |
| R2 stand-in takes the copy | 0; `wrote …`, `copied … off the host` on stdout; one dump | the same, the same order |
| no credentials file | 1; one stdout and one stderr line | the same, then `poke-life-job: sent a report …` |
| copy refused | 1; `curl: (7) …`, then the `deadline` line | the same, then the report line |
| TERM to the group during the dump | 143, no `.partial`, no line | 143, no `.partial`, `Terminated` and the report line |
| TERM to the pid alone during the dump | 143 at once, the dump abandoned | the backup finishes (dump and copy), then 143 (N3) |
| temporary folder not writable | dumps, then fails on the missing credentials | exits 1 before anything (N4) |

Streams and order through `tee` were identical in every run. `main`'s backup also refused an empty `infra/.current`, so no host on which it ran now stops, apart from N4. Rotation with `poke-life-2026-02-30T…dump` among 21 dated files: that file is left and the other kept set equals `main`'s without it; `main` dies on `date: invalid date '2026-02-30'`.

The wait, measured: `db` stopped, 195–200 s at load 7–10 (36 × 5 s plus each `compose exec`); `db` started 12 s in, the dump began 5 s later; Docker accepting but never answering, no end (N5). A TERM to the group ends it in under 1 s. Time limits: the backup now spends up to about 200 s waiting before a dump and a copy of up to 1,800 s; it passes 35 minutes only if the database answers at the last try and the dump then takes more than about 100 s, against 300 s on `main`. Then systemd stops the copy and the report says 143. The cleanup's 5 minutes hold a full failed wait (200 s) with room; the reset's 15 easily.

### Item 6: the restore (live, `50`–`55`)

A 1.5-million-row table made the dump 61 MB and the load about 5 s. `poke` was made to differ from the dump (`live` vs `dump` in a marker table, one order's note), and each run was checked by an orders checksum. Signals were sent through a real pseudo-terminal: Ctrl-C written to the terminal, TERM to the job's group, the terminal closed for the hang-up.

| Phase | INT | INT, INT | INT, TERM | TERM | terminal closed |
| --- | --- | --- | --- | --- | --- |
| first checks (before the trap) | 130, last line `about to write …`, unchanged | 130, same | 130, same | 143, `Terminated`, unchanged | killed by HUP, unchanged |
| load | 130, `is unchanged`, unchanged | 130, same | 130, same | 143, `is unchanged` | 1, unchanged, no leftover |
| swap (signal as the rename's `compose` starts) | 130, `is unchanged`, unchanged | same | same | 143, same | 1, unchanged |
| report (after a good swap) | 0, `now holds`, the dump in | same | same | same | 1, the dump in, `poke_before_…` kept |

In none of the 20 did a printed line contradict the data, and no run left `poke_incoming`; before the trap and after a hang-up there is no concluding line at all (N8). The whole dump: `now holds`, exit 0. Sessions:

- open before the run: refused before any write, checksum unchanged;
- opened during the load: the second check refused it, `is unchanged`, exit 1;
- opened as the rename starts (after the second check): Postgres restarted 4 of 4 (`server process (PID …) exited with exit code 2`); the script ended `cannot tell whether … changed`, exit 1, `poke` unchanged, `poke_incoming` left (N1);
- `main`'s script, session open before: Postgres restarted, `is unchanged`, exit 2, `poke_incoming` left without a word (the fault this closes).

The leftover: without `--force` (`--database poke_scratch`) refused, and the command it prints, pasted as is, dropped it (`DROP DATABASE`, exit 0); with step 5's `--force --database poke` it was dropped without a word and the restore went on (S2). A first existence query that fails once (`55`): S1.

### Item 7: the runbook as Kane reads it

2.9's on-purpose failure, run on the rehearsal from the checkout's root: 0.7 s with `db` up and with `db` stopped (it stops before the wait), one report, `last_line` exactly as the runbook quotes, nothing left in `infra/`. Its script path is relative, so it runs only from the checkout's root. The `$P` line of step 4 and the commands inside the refusals paste as printed (`'\l'` included). Every sentence about what Sentry shows is marked not rehearsed. Against Sentry's developer documentation (`getsentry/sentry-docs`, `develop-docs/sdk/foundations/…` at `e4a23562`): the endpoint is `POST /api/<project_id>/envelope/` (a DSN path prefix kept before `/api`); `X-Sentry-Auth: Sentry sentry_version=7, sentry_client=…, sentry_key=<public key>`; content type `application/x-sentry-envelope`; the envelope header must carry `event_id` (32 lowercase hex) matching the event; the item header `{"type":"event"}` may omit `length` when the payload is one line; an event needs `event_id`, `timestamp` (RFC 3339) and `platform` (`other` is listed); `message` with `formatted` is the message interface (legacy name of `logentry`, the same shape the API's reports use). The request matches, apart from N7. Wording: S2, N5, N8, N9.

### Item 8: the API's reports

`redirect: 'error'` (`sentry-logger.ts:148`): the test is red on `main`'s logger, green at the head. The report is not awaited (`void this.send(…)`), so a redirect neither slows nor fails the request (the test's request still answers 500, as its route throws); the API logs `error_report_failed error=TypeError` (context `OpsModule`) and the second address gets nothing.

### Item 9: the tests

30 runs of `job`, `backup` and `restore` together, 15 of them with both cores held by two `while :; do :; done` loops of mine (stopped by their pids afterwards; none left): 30 of 30 green. The slowest timed tests against their limits (`70-loop-slowest.txt`): the receiver that never answers 5.64 s of 9 s (busy, load about 15); the stop at the limit 2.30 s of 10 s; the database waits 5.4–6.4 s (a lower bound of 5 s); the late interrupt on the restore 3.34 s (no limit, a 10 s guard on the report starting).

How the shortcuts test the real numbers: the waits are covered by one failed try (the test waits the real 5 s sleep once), so the 36 tries are not pinned (M1, M7 survive); the 5-second report limit is covered by a receiver that never answers and a bound of 9 s, so a limit of 8 s passes (M2).

Mutants, each applied alone to a copy of the head, then `node --test` of the file `deploy-script` runs for it (`71`):

| Mutant | Result | Red test |
| --- | --- | --- |
| A1 restore: no session check (the author's) | killed | refuses, before it writes, while a session is open … |
| A2 restore: leftover replaced without `--force` (the author's) | killed | refuses a scratch database left from an earlier run … |
| A3 restore: report can be interrupted (the author's) | killed | ends on the line that says the dump is in … SIGINT / SIGTERM |
| A4 restore: probe failure reads as unchanged (the author's) | killed | says it cannot tell, and drops nothing … |
| A5 backup: impossible date stops the rotation (the author's) | killed | leaves alone a file whose name holds an impossible date … |
| A6 backup: no wait for the database (the author's) | killed | waits for the database to answer before it dumps … |
| A7 job: no TERM trap (the author's) | killed | reports a job that systemd stops at its time limit … |
| A8 job: paths not shortened (the author's) | killed | a failed backup sends one report … |
| A9 job: redirects followed (the author's) | killed | … when the receiver redirects |
| A10 job: plain http to any host (the author's) | killed | … plain http to a host other than this one … |
| M1 job: the wait is 2 tries, not 36 | **survived** | |
| M2 job: the report limit is 8 s, not 5 | **survived** | |
| M3 job: the report's body file is never removed | **survived** | |
| M4 job: control bytes and non-ASCII kept in `last_line` | **survived** | |
| M5 job: the first `SENTRY_DSN` line wins, not the last | **survived** | |
| M6 restore: no session check before the swap (`:125`) | **survived** | |
| M7 backup: the wait is 2 tries, not 36 | **survived** | |

The tree was clean after each. I made no break per CI job: this pull request changes no job, and the replayed mutants turn the files `deploy-script` runs red, and the `ops` redirect test is red on `main`'s logger.

The author's survivor, the `backend_type` filter (`restore.sh:63`): it keeps an autovacuum worker on `poke` from being counted, and the rename itself ends such a worker (`FATAL: terminating autovacuum process due to administrator command` in one of my late-session runs). Without the filter, a worker present at a check would make the script refuse with `1 session(s) are open`; a rerun would pass. It matters for spurious refusals, not for safety, and item 6 cannot pin it reliably.

### Item 10: the table

Every row #99's table gives to this pull request ("B") is in this one's first comment, with the same status. Two rows read wider than the head: the Postgres-restart row says "cause read from the server's log", but the server's log names only a server process that exited with code 2 (here the rename's process, not the session's), and a session in the last second before the rename still causes it (N1); the N5 row is fixed for a scratch database but not for step 5, which always passes `--force` (S2). Nothing put in "Left" in either table needs fixing before a first deploy.

### Item 11: the route and the planted cases

One title, `## Scope` naming the ten files, no harness file (`harness-change`: none). The answer #99's review gave holds: `docs/quality/README.md` asks a case in the fixing pull request for "a bug found after merge"; these were found by the reviews of #88 and #91, so their cases go to a harness pull request. `regression_case`: n/a, with the body's reason.

### Item 12: hygiene

No added code comment (`60`). The body is 36 lines of the author's text plus the attribution, the six headings in order, and its figures match mine. No path, address or port of a machine in any added line, the runbook and the two comments included (the verification comment uses `/home/someone/…`). `gitleaks git` over the ten commits: no leaks. `git merge-tree --write-tree origin/main HEAD` equals the tested tree. No package file changes. CodeRabbit reviewed this head (review 6502207403): its six inline and four architecture findings are classed under Notes (N11).

## Blockers

None.

## Should fix

**S1. A restore whose first existence query fails once ends `now holds` with exit 0 while `poke` keeps its old data.** `exists()` (`infra/restore.sh:54`) reads a failed query as "absent", so `had_database` stays empty (`:80`) and both session checks are skipped. The load goes into `poke_incoming`, the rename `poke_incoming` → `poke` fails (`database "poke" already exists`), and the report probes `poke` (`:96`), finds it, prints `now holds` and exits 0 (`:101`–`:105`), leaving the dump in `poke_incoming`. Shown live with a `docker.sh` that fails only the first `… datname = 'poke'` query with Postgres's recovery message, then passes every call to the real one (`55`):

```
head: exit=0; before poke=[live md5=54f8735a835a]; after poke=[live md5=54f8735a835a] dbs=[poke poke_incoming]
  ERROR:  database "poke" already exists
  restore: database poke of compose project poke-life-rehearsal now holds <dump>
main: exit=1; the same databases and the same last line
```

`main` printed the same false line but exited 1; the head exits 0, and runbook step 5 (`docs/runbook.md:587`) now says "It exits 0 only when `poke` holds the dump". The trigger is a Postgres that just restarted, which N1 can cause, with Kane running step 5 again at once. Fix: make the discovery fatal before the trap (capture the count under `set -e` and compare), and in `report` accept `now holds` only when `$incoming` is gone as well. CodeRabbit found the same (valid).

**S2. Runbook step 5 says a leftover `poke_incoming` makes the next run refuse; step 5's own command drops it.** `docs/runbook.md:595`–`596`: "the next run refuses to start while it is there". The refusal (`infra/restore.sh:86`–`:89`) applies only without `--force`, and step 5 always passes `--force`, so `:119` drops the leftover `WITH (FORCE)` without a word. Live (`54`, case 3): `poke` and `poke_incoming` before, exit 0 and `now holds` after, no refusal. The same paragraph warns that dropping it on a full disk can crash Postgres, so the sentence removes the safety net Kane would count on. Fix: say the refusal holds only without `--force`, or refuse a leftover whatever `--force` says (a flag of its own). CodeRabbit found the same (valid).

**S3. The report's `curl` reads `~/.curlrc`, which can follow a redirect with the key or write the key to a file.** `infra/systemd/poke-life-job.sh:94` starts `curl --silent --config -`; without `-q` (`--disable`) as its first argument, `curl` first reads `$CURL_HOME/.curlrc`, `$XDG_CONFIG_HOME/curlrc` or `~/.curlrc`. With a `~/.curlrc` of `location` and `trace-ascii = <file>` (`25`):

```
second listener requests during this run: 1
second listener got: method=GET x-sentry-auth key occurrences=1
trace file left: yes mode=664 key occurrences=2
job: poke-life-job: sent a report of this failure to Sentry
```

The body promises "no redirect followed" and "the key on standard input"; both depend on a file the script does not control. No `~/.curlrc` exists on this host. Fix: `curl -q --silent --config -`. `infra/backup.sh:74`'s copy has the same exposure on `main` (with SigV4 its trace would show the access key id and a signature, not the secret). CodeRabbit raised it (architecture finding, valid).

**S4. The tests do not pin the 3-minute wait, the 5-second report limit, or the session check before the swap.** Each of these mutants leaves all 55 tests green (`71`): the job's and the backup's 36 tries cut to 2 (`poke-life-job.sh:30`, `backup.sh:49`: a 10-second wait), the report's limit raised from 5 to 8 seconds (`poke-life-job.sh:4`; the only bound is the 9-second test at `infra/test/job.test.mjs:415`), and the second `refuse_open_sessions` removed (`restore.sh:125`). The body and runbook name the first two numbers, and item 6 shows the third doing its work live (a session opened during the load was refused, `52`). Fix: a test that counts the tries with a stand-in `sleep` on `PATH` (or reads the constant), a hang test bounded at about 6 s, and a restore test whose stand-in reports a session only from the second count on.

## Notes

- **N1.** A session that connects in the second between the second check and the rename still makes Postgres restart: 4 of 4 at the head (`52`). The process that exits with code 2 is the rename's server process (the late session's pid differs), after the rename's 5-second wait for other sessions. The script ends `cannot tell`, `poke` unchanged, `poke_incoming` left, which step 5 covers. Closing it needs connections stopped before the second check (`ALTER DATABASE … ALLOW_CONNECTIONS false`, then end the sessions, then the rename). With timers and the API stopped, only Kane can open such a session.
- **N2.** A TERM during the report (`poke-life-job.sh:126` runs `exit 143` inside `finish`) leaves both temporary files in `/tmp` (the body, and the job's whole stderr), prints no line about the report, and turns the job's status (say 1) into 143 (`22`, `sig-report-*`). `kill -9` leaves them too. Both are mode 600 and hold no key.
- **N3.** A TERM to the script's pid alone waits for the current step: the whole wait (179 s measured), or the whole backup, dump and copy included, after which the job exits 143 and reports `backup failed with exit status 143` for a backup that succeeded (`41`, `T2-head-pid`). `main`'s `backup.sh` died at once. systemd sends TERM to the whole group, where the head stops in under a second.
- **N4.** `log=$(mktemp)` (`poke-life-job.sh:123`) runs before the trap under `set -e`: with a temporary folder that cannot be written (a full `tmpfs` `/tmp`, a wrong `TMPDIR`) every job exits 1 at once, makes no dump and sends no report; `main`'s `backup.sh` dumped in the same condition (`21`). Running the job without the log when `mktemp` fails would keep the backup.
- **N5.** The wait is 36 tries of `compose exec … pg_isready` and `sleep 5` (`poke-life-job.sh:30`, `backup.sh:49`), not a deadline: 195–200 s measured with `db` stopped, unbounded when Docker accepts and never answers. The runbook's "waits up to 3 minutes" (`docs/runbook.md:258`) is near enough; the tests pin neither 36 nor 5 s (M1, M7 survive). CodeRabbit's probe-timeout point is valid in the same sense.
- **N6.** What a report can carry beyond the body's list: the copy deadline, a value of the credentials file (`… deadline of 1777 s`); with a `POKE_BACKUP_DIR`, `POKE_R2_CREDENTIALS` or `XDG_CONFIG_HOME` that holds a space or is relative, path fragments that can include a user name (`20`); a line another program prints starting `backup: ` (none does). CodeRabbit's path finding is valid.
- **N7.** Without `openssl`, `event_id` is empty and the report still goes (`21`). Sentry requires a 32-hex `event_id` in the envelope header, so it would be refused and the line would read `HTTP 4xx`. Runbook 2.1 lists `openssl`, so this needs a broken host.
- **N8.** An interrupt during the first checks, before the trap (`restore.sh:72`–`:114`), ends on `restore: about to write …` with exit 130 or 143, or with the script killed by a hang-up; nothing was written. Step 5 no longer says what to do when there is no last line; the listing it gives answers it.
- **N9.** Wording: 2.9 says the journal "ends with `poke-life-job: sent a report …`, or with a line that says why it was not sent" (`docs/runbook.md:279`); not after a TERM during the report (N2). For the backup, a missing tag now says "so there is no API to run the job with" (`poke-life-job.sh:38`); the backup needs no API.
- **N10.** Three more survivors (`71`), rules the body does not name: the report's body file is never removed (M3: no test looks at the temporary folder), control bytes and non-ASCII are kept in `last_line` (M4: no test sends one; a raw control byte, a tab included, would then make the event invalid JSON), and the first `SENTRY_DSN` line wins (M5).
- **N11.** CodeRabbit on this head (review 6502207403), classed: runbook `--force` (valid, S2); probe time in the wait (valid, N5); no deadline on the restore's report (valid: if Docker hangs during the report, INT and TERM are ignored and only Ctrl-\ or `kill -9` end it; not reproduced); second-resolution kept name (valid only for two restores started in the same second; not reachable by the runbook); discovery failure read as absence (valid, S1); paths with spaces (valid, N6); architecture: paths (N6), probe ownership (as the kept-name point), `curl` defaults (valid, S3), "the `compose config` lookup is unbounded" (not shown: it returned in 0.25 s with Docker not answering, `23`).

## Not verified

- Sentry itself: no request left the host; item 7 is a reading of Sentry's developer documentation.
- A real systemd stop at a time limit and an installed unit: none installed; the stop was a TERM to the job's process group.
- The Postgres crash's root cause inside the server: I identified the process, not the reason.
- The restore's report hanging on a hung Docker (CodeRabbit's point): not reproduced.
- Timings ran at 1-minute loads of 6 to 17 on a shared host. Several steps started above the brief's load of 7 by my mistake (the deploy at 10.9, the backup TERM runs at 14.7, the red-first runs at 14.6); the 30-run loop and the mutants waited for it. No timeout was seen, so none needed a re-run.

```json
{
  "verdict": "pass with conditions",
  "commit": "cdbfd6da31cf1f02783c9f3e357791dd1345b54e",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A restore whose first existence query fails once ends `now holds` with exit 0 while poke keeps its old data",
      "evidence": [
        {
          "file": "infra/restore.sh",
          "line": 54
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "Runbook step 5 says a leftover poke_incoming makes the next run refuse; step 5's --force drops it silently",
      "evidence": [
        {
          "file": "docs/runbook.md",
          "line": 595
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The report's curl reads ~/.curlrc: a `location` line sends the DSN key to a redirect target, a `trace-ascii` line writes it to a file",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 94
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "No test pins the 3-minute wait (36 tries), the 5-second report limit or the session check before the swap",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 30
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A session connecting in the second before the rename still makes Postgres restart (4 of 4); the script ends `cannot tell`, poke unchanged, poke_incoming left",
      "evidence": [
        {
          "file": "infra/restore.sh",
          "line": 126
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A TERM during the report leaves both temporary files, prints no report line and turns the job's status into 143",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 126
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "A TERM to the script's pid alone is deferred: the whole wait or the whole backup runs, then 143 and a failure report for a backup that succeeded",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 127
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "With a temporary folder that cannot be written every job exits 1 before anything: no dump, no report; main's backup.sh dumped",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 123
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The wait is 36 tries, not a deadline: 195-200 s with db stopped, unbounded when Docker accepts and never answers",
      "evidence": [
        {
          "file": "infra/backup.sh",
          "line": 49
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "A report can carry the copy deadline from the credentials file, and path fragments when a POKE_* path holds a space or is relative",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 63
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "Without openssl the report goes with an empty event_id, which Sentry requires",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 82
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "An interrupt before the trap ends on `about to write` with no concluding line; nothing was written",
      "evidence": [
        {
          "file": "infra/restore.sh",
          "line": 72
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "Wording: the journal does not always end with a report line; the backup's missing-tag message names an API",
      "evidence": [
        {
          "file": "docs/runbook.md",
          "line": 279
        }
      ]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "Three more survivors: the body file never removed, control bytes kept in last_line, the first SENTRY_DSN line winning",
      "evidence": [
        {
          "file": "infra/systemd/poke-life-job.sh",
          "line": 105
        }
      ]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "CodeRabbit on this head classed: four valid and taken as S1, S2, S3, N5, N6; report deadline valid, not reproduced; kept-name race not reachable; compose config lookup not unbounded",
      "evidence": [
        {
          "file": "infra/restore.sh",
          "line": 93
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 101: Route fix between plan PRs, 10 changed, each named under ## Scope; harness-change: none"
    },
    "tests_added": {
      "result": "fail",
      "reason": "the session check before the swap (restore.sh:125) has no test that fails without it (M6 survives); every other new behaviour has one"
    },
    "failing_first": {
      "result": "pass",
      "reason": "reproduced: head tests on main scripts restore 6 red, backup 2, ops redirect 1; job tests on the pre-alert script 16 of 24"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added code comment in the ten files"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD: 10 commits, no leaks; no env file tracked; no internal path, address or port in added lines or the comments"
    },
    "live_scenario": {
      "result": "fail",
      "reason": "items 2, 5, 6 on a local-qa101 rehearsal: reports clean, backup equal to main, 20 signal endings true; but a restore with one failed existence query ends now holds with exit 0 (S1), and step 5's --force drops a leftover the runbook says it refuses (S2)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "body: \"Planted cases, for a harness pull request after this merges (`--review`)\"; found by the reviews of #88 and #91, not after a merge"
    }
  }
}
```

Verdict: pass with conditions

