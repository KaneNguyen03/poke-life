## Comment 8026481543 at 2026-12-24T08:24:58Z

https://github.com/KaneNguyen03/poke-life/pull/91#issuecomment-8026481543

### QA fixes for review 6493003148, and verification of 206556a9

Head `206556a9`, one commit on `4f37dc38`; `git diff 4f37dc38 --stat`: `docs/runbook.md | 112 +++--`, nothing else. `main` is still `ff162132`. Logs: https://github.com/KaneNguyen03/poke-life/tree/56a876baa2df92853e65c6417610f0782c44820e/pr/91/206556a/fix-20261224T081513Z . Every command ran with no `ANTHROPIC_*`, `CLOUDFLARE_*`, `AWS_*`, `R2_*` or `SENTRY_*` variable in its environment.

| Finding | Status |
| --- | --- |
| SF1 step 2's backup can delete step 4's dump | fixed: step 2 backs up into a folder of its own (`POKE_BACKUP_DIR`) |
| SF2 a restored dump brings back the old admin password | fixed: new step 7 |
| SF3 a full disk or an open session leaves `poke_incoming`, said nowhere | fixed: new step 4, and step 5's listing and drop |
| N1 | body, Tradeoffs |
| N2, N3, N5 (three points), N6 | runbook |
| N7 | quoted below |
| N4, the script parts of SF3, N3 and N5 | left, recorded for the `fix(deploy)` pull request |

Runbook 5, "Restore the live database", the changed steps as written (the old steps 4 to 8 are now 5, 6, 8, 9 and 10):

2. Back up the database as it is now, into a folder of its own:

   ```sh
   POKE_BACKUP_DIR=~/.local/state/poke-life/before-restore infra/backup.sh
   ```

   You see `backup: wrote ~/.local/state/poke-life/before-restore/poke-life-<date>.dump …`. A folder
   of its own, because the rotation keeps only the newest dump of each UTC day, and the nightly dump,
   made at 02:30 Ho Chi Minh City time, carries the UTC day before, so a backup into the usual folder
   can delete the dump that step 5 restores.

3. `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml stop api`. While the API runs,
4. Check the disk and the sessions:

   ```sh
   $P -d postgres -c "SELECT pg_size_pretty(pg_database_size('poke'))"
   df -h "$(scripts/docker.sh info --format '{{.DockerRootDir}}')"
   $P -d postgres -c "SELECT pid, application_name, state FROM pg_stat_activity WHERE datname = 'poke'"
   ```

   The first prints the size of `poke`. The `Avail` of the second must be more than twice that,
   because the old data stays beside the new until step 10. Both share that disk with the live
   database, so if it fills during the load, the load stops and the site's writes fail too (it
   answers 500) until space is freed. The third lists nothing. A line there is a session still open
   on `poke`, such as a timer's job you did not wait for or a `psql` of your own: end it, or end every
   one with `$P -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'poke'"`,
   and run the third command again.

5. `infra/restore.sh --force --database poke <dump>`. You see `restore: about to write …`, then the
   name the old data is kept under with the command that drops it, and last `… now holds <dump>`.
   Then list the databases, also after a last line that says `is unchanged`, and when the script
   ends with no last line, as an interrupt in its last second can leave it:

   ```sh
   $P -d postgres -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname LIKE 'poke%' ORDER BY 1"
   ```

   A `poke_before_<UTC time>` of this run means `poke` holds the dump; none means `poke` is as it
   was. A `poke_incoming` is a load that did not finish; drop it:
   `$P -d postgres -c 'DROP DATABASE "poke_incoming" WITH (FORCE)'`. If `poke` is as it was, go on
   with step 8, and look at the dump.

6. Optional: sign everyone out. The dump holds the refresh tokens of its day, so a session that
7. If you replaced the admin password (section 6) after the day of the dump, run section 6's admin
   step again now, before step 8 starts the API: the dump brought back the old password's hash, so
   until then the old password is the one that works. Step 6 and that step end sessions by their
   refresh token; an access token already issued still works for up to 15 minutes after its refresh
   token is gone.
8. `infra/deploy.sh <tag in infra/.current>`: it applies the migrations newer than the dump, starts

**Rehearsal, as written** (21a stack, `local-good` built from this tree, throwaway `.env`, random secrets, no key, `cloudflared` off, `HOME` in a scratch folder so that the defaults land there; a rehearsal's names are `poke-life-rehearsal`; port 3000 and `10.88.0.0/24` free before). The dump to restore was taken minutes before step 2, the same UTC day; the admin password was replaced after it with section 6's step, typing the email as `Owner@Example.com`:

```
$ (throwaway infra/.env: random secrets, no key) infra/deploy.sh local-good
deploy: local-good is ready
$ ADMIN_PASSWORD=<old> infra/systemd/poke-life-job.sh reset
Seeded profile prod: {
  orders: 373
admin sign-in with <old>: 200; admin hash: 8844bff1555a

--- the dump to restore, taken now, in the usual folder (HOME=<scratch>/home; a rehearsal has no R2 credentials, so the run ends on the missing copy)
$ infra/backup.sh
backup: wrote <scratch>/home/.local/state/poke-life-rehearsal/backups/poke-life-rehearsal-2026-12-24T081236Z.dump (175734 bytes)
backup: wrote <scratch>/home/.local/state/poke-life-rehearsal/backups/poke-life-rehearsal-2026-12-24T081236Z.dump, but made no off-host copy: <scratch>/home/.config/poke-life-rehearsal/r2.env is missing
the usual folder: poke-life-rehearsal-2026-12-24T081236Z.dump

--- section 6, the admin password replaced after the dump (email typed as Owner@Example.com)
 Container poke-life-rehearsal-api-run-b09b4b772b6f Creating 
 Container poke-life-rehearsal-api-run-b09b4b772b6f Created 
UPDATE 1
DELETE 1
exit=0
sign-in with <new>: 200; with <old>: 401; admin hash: cec08122da29
```

```
--- section 5, Restore the live database (steps 1 and 9: no timer is installed here)
$ POKE_BACKUP_DIR=~/.local/state/poke-life-rehearsal/before-restore infra/backup.sh   (step 2)
the usual folder before: poke-life-rehearsal-2026-12-24T081236Z.dump
backup: wrote <scratch>/home/.local/state/poke-life-rehearsal/before-restore/poke-life-rehearsal-2026-12-24T081240Z.dump (175733 bytes)
backup: wrote <scratch>/home/.local/state/poke-life-rehearsal/before-restore/poke-life-rehearsal-2026-12-24T081240Z.dump, but made no off-host copy: <scratch>/home/.config/poke-life-rehearsal/r2.env is missing
the usual folder after:  poke-life-rehearsal-2026-12-24T081236Z.dump
the step 5 dump is still there: yes

$ scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml stop api   (step 3)
 Container poke-life-rehearsal-api-1 Stopped 

--- step 4, with a session left open on poke on purpose
$ $P -d postgres -c "SELECT pg_size_pretty(pg_database_size('poke'))"
9542 kB
$ df -h "$(scripts/docker.sh info --format '{{.DockerRootDir}}')"
Filesystem      Size  Used Avail Use% Mounted on
/dev/sda1        96G   88G  8.3G  92% /
$ $P -d postgres -c "SELECT pid, application_name, state FROM pg_stat_activity WHERE datname = 'poke'"
214|psql|active

--- (not a runbook step) what step 5 does when that session is left open
$ infra/restore.sh --force --database poke <the step 5 dump>
restore: about to write <scratch>/home/.local/state/poke-life-rehearsal/backups/poke-life-rehearsal-2026-12-24T081236Z.dump into database poke of compose project poke-life-rehearsal
WARNING:  terminating connection because of crash of another server process
DETAIL:  The postmaster has commanded this server process to roll back the current transaction and exit, because another server process exited abnormally and possibly corrupted shared memory.
HINT:  In a moment you should be able to reconnect to the database and repeat your command.
server closed the connection unexpectedly
	This probably means the server terminated abnormally
	before or while processing the request.
connection to server was lost
restore: database poke of compose project poke-life-rehearsal is unchanged: it holds what it held before
exit=2
$ $P -d postgres -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname LIKE 'poke%' ORDER BY 1"
poke|9385 kB
admin hash (still <new>'s): cec08122da29

--- step 4, ending that session
$ $P -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'poke'"
$ $P -d postgres -c "SELECT pid, application_name, state FROM pg_stat_activity WHERE datname = 'poke'"   (again)
(nothing listed)

--- a poke_incoming left on purpose, as a load stopped by a full disk would leave it
$ $P -d postgres -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname LIKE 'poke%' ORDER BY 1"
poke|9542 kB
poke_incoming|7425 kB
$ $P -d postgres -c 'DROP DATABASE "poke_incoming" WITH (FORCE)'
exit=0

$ infra/restore.sh --force --database poke <the step 5 dump>   (step 5)
restore: about to write <scratch>/home/.local/state/poke-life-rehearsal/backups/poke-life-rehearsal-2026-12-24T081236Z.dump into database poke of compose project poke-life-rehearsal
restore: the data poke held before is kept as poke_before_<stamp>; once the site checks out, drop it: scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -c 'DROP DATABASE "poke_before_<stamp>"'
restore: database poke of compose project poke-life-rehearsal now holds <scratch>/home/.local/state/poke-life-rehearsal/backups/poke-life-rehearsal-2026-12-24T081236Z.dump
exit=0
$ $P -d postgres -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname LIKE 'poke%' ORDER BY 1"
poke|9686 kB
poke_before_<stamp>|9542 kB
admin hash after the restore (back to <old>'s): 8844bff1555a

$ $P -d poke -c 'DELETE FROM refresh_tokens'   (step 6, optional)
DELETE 1

--- step 7: section 6's admin step again, with <new>
 Container poke-life-rehearsal-api-run-5baaad5e7772 Creating 
 Container poke-life-rehearsal-api-run-5baaad5e7772 Created 
UPDATE 1
DELETE 0
exit=0; admin hash: 6562f51da066

$ infra/deploy.sh local-good   (step 8)
No pending migrations to apply.
deploy: local-good is ready
readyz: 200; admin sign-in with <old>: 401; with <new>: 200
$ $P -d postgres -c 'DROP DATABASE "poke_before_<UTC time>"'   (step 10, the command step 5 printed)
exit=0
poke
```

SF1: after step 2 the usual folder still held `…T081236Z.dump`, and step 5 restored it. SF2: the restore put back the old password's hash (`8844bff1555a`); step 7 set the new one (`UPDATE 1`); after step 8, old 401, new 200. SF3: step 4 listed the session left open (`214|psql|active`), the `pg_terminate_backend` command ended it and the list came back empty; a `poke_incoming` left on purpose was listed and dropped. Not a runbook step: a restore run with that session still open made Postgres restart (as the review saw) and ended on `is unchanged`, `poke` as it was; step 4 now prevents it. Teardown: 0 containers, networks, volumes and `poke-life-api` images left, nothing on port 3000 or `10.88.0.0/24`; the scratch clone removed. No disk was filled. Steps 1 and 9 (timers) not rehearsed: none is installed here.

**Notes, as written in the runbook.**
- N2 (section 6): "While the hash is made, for a second or two, the new password is in the hashing container's environment, readable with `docker inspect`, as step 2.7 says of the seed."
- N3 (step 5): "Then list the databases, also after a last line that says `is unchanged`, and when the script ends with no last line, as an interrupt in its last second can leave it: … A `poke_before_<UTC time>` of this run means `poke` holds the dump; none means `poke` is as it was."
- N5: 2.5 and 3 now run `git fetch --tags origin && git checkout <tag> && infra/deploy.sh <tag>` as one chain, "so a fetch or checkout that fails deploys nothing". 2.11: "set above about 30 minutes, it runs into the backup service's own limit of 35 minutes, which stops the job first". Section 6's admin SQL matches `email = lower('<admin email>')`, and "`UPDATE 0` means no admin has that email: the seed stores it in lower case, as `lower()` here does, so check the address and run it again."
- N6: 2.11 "A seed-only dump is about 180 KB; one with about 400,000 order events, a reviewer's synthetic rows and not demo use, was about 20 MB." 2.9 "… and 183 after, in the latest rehearsal, of `4f37dc38` on 24 December 2026)."
- N1 (body, Tradeoffs): "A limit: a line of an error's message shaped like a frame that names a real file of the image still leaves as a frame; no route was found by which a visitor's text reaches such a message."

**N7.** Cloudflare's [bucket locks page](https://developers.cloudflare.com/r2/buckets/bucket-locks/), read on 24 December 2026: "Bucket locks prevent the deletion and overwriting of objects in an R2 bucket for a specified period — or indefinitely." "Each rule specifies which objects it covers (via prefix) and how long those objects must remain locked." "Bucket lock rules take precedence over lifecycle rules." The dashboard: "Switch to the Settings tab, then scroll down to the Bucket lock rules card." "Select Add rule and enter the rule name, prefix, and retention period."

**Checks.** `node scripts/guards/doc-links.mjs` 0, `doc-links.test.mjs` 0, `module-table.mjs` 0, `prettier --check docs/runbook.md` 0, `plan-scope.mjs` with the body 0 (30 changed, 12 outside, each explained), `pr-title.mjs` 0, `gitleaks git` over `4f37dc38..206556a9`: no leaks.

**CI on `206556a9`**, 24 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects` (75/75, `p72-lint-module-edge-ops` `CAUGHT`), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `publish` (tags only) and `CodeRabbit` (no automatic review on this head).


## Comment 8026517058 at 2026-12-24T08:26:20Z

https://github.com/KaneNguyen03/poke-life/pull/91#issuecomment-8026517058

@coderabbitai review

