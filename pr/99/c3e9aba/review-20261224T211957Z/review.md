# Review 6501174549 on #99

- Reviewed commit: `c3e9aba1b53b9ac46211c8810334247c320e4aaf`
- Submitted: 2026-12-24T21:19:57Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/99#pullrequestreview-6501174549

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit c3e9aba1b53b9ac46211c8810334247c320e4aaf, run in a scratch clone on codebox (the host the stack will run on), merged with `main` `824329c1` (head not behind; merge tree `c0c9de97` = head tree).

**Verdict: pass with conditions.** The deploy script now does what the body says, live: a second Ctrl-C, a TERM, a hang-up or a `kill -9` of the script during the restore no longer stops it; the signal is named; one deploy runs at a time and the lock frees the moment a run ends; the network keeps `10.88.0.10` for `cloudflared`. No ending I ran is worse than on `main`, and several are much better. One condition: the tests do not bite on three of the new branches, one of them a mutant the table and the verification call killed (S1).

Logs: https://github.com/KaneNguyen03/poke-life/tree/770eb575abb4e0c0eeeb52e9bae3ba26fed42174/pr/99/c3e9aba/review-20261224T211843Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 (57 s, load 7.7) |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Tests | `npm test` | exit 0: 11, 206, 150, 648 passed (as the body says) |
| Build, lint after build | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Infra tests | `node --test infra/test/` | 82/82 |
| Deploy tests | `node --test infra/test/deploy.test.mjs` | 39/39; with `main`'s `deploy.sh`, `compose.prod.yml` and `.gitignore`: 29 pass, 10 fail, one per finding (as the author says) |
| Guards | `node scripts/guards/guards.test.mjs`; `plan-scope.mjs --pr 99`; `pr-title.mjs --pr 99`; `doc-links.mjs`; `module-table.mjs` | 94/94; `Route: fix between plan PRs. 5 changed.`; title ok; 242 links ok; 16 rows ok |
| CI on the head | `gh pr checks 99` | 25 pass by name: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. Skipped: CodeRabbit, publish. `deploy-script` log: the 39 deploy tests pass |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | 6 commits, no leaks; no `.env` tracked |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | none (two hits are `${…#…}` expansions) |
| Loop | `node --test infra/test/deploy.test.mjs` × 50, runs 26 to 50 with two busy loops on both cores | 50 of 50 green (load 7.5 to 15.3); slowest test 3.4 s (second SIGINT during the restore) against its 20 s wait; the lock test's 300 ms head start held every time |

### The rehearsal (item 6), my own

Images built here from this head's tree: `local-qa99-good` (`apps/api/Dockerfile`), `local-qa99-bad` (`infra/test/Dockerfile.unready`'s 503 server on it), `local-qa99-slow` (bad, with a 20 s sleep before `npx`, to land a signal inside the migration). Throwaway `infra/.env` (new random values, never printed, no key). The script picks the project `poke-life-rehearsal` for a `local-*` tag; I used it unchanged rather than edit the script under test, after checking that no such project, network or volume existed. "Terminal" is an interactive bash in a real pseudo-terminal with job control (Ctrl-C typed as `\x03`); "bg" is `bash -c 'infra/deploy.sh <tag> & trap "" INT TERM HUP; wait'` (the script starts with SIGINT ignored) and signals to that process group.

| Run | Last line | Exit | After |
| --- | --- | --- | --- |
| deploy `local-qa99-good` (first) | `deploy: local-qa99-good is ready` | 0 | 200; `.current` ignored by git (`.gitignore:11`) |
| a second deploy 2 s into the first | `deploy: another infra/deploy.sh runs in this checkout; wait until it ends, then run this one again` | 1 | first: `is ready`, 0; lock free after |
| two deploys in the same instant, 3 rounds | one `is ready` (0), the other the lock line (1), each round | | 200 |
| rollback `local-qa99-bad` | `… did not become ready; local-qa99-good is restored and infra/.current still reads local-qa99-good` | 1 | 73 s, 200 |
| one Ctrl-C / one INT during the wait (terminal / bg) | `deploy: local-qa99-bad was interrupted by SIGINT; local-qa99-good is restored and infra/.current still reads local-qa99-good` | 1 / 1 | 200, two containers, lock free |
| INT then INT 0.3 s after `restoring` (terminal / bg) | same | 1 / 1 | 200 |
| INT then TERM (terminal / bg) | same | 1 / 1 | 200 |
| TERM during the wait (terminal / bg) | `… was interrupted by SIGTERM; … is restored …` | 1 / 1 | 200 |
| INT during the migration (terminal / bg) | `deploy: local-qa99-slow was interrupted by SIGINT; local-qa99-good is restored …` | 1 / 1 | 200 (bg: the run container goes on, as runbook 4 says) |
| INT, then Ctrl-C, Ctrl-C, TERM, HUP, Ctrl-C during the restore | `… is restored …` | 1 | 200 |
| terminal closed during the wait | nobody sees it: the echo fails, output goes to `/dev/null` | 1 (caught by a subreaper) | 200 |
| Ctrl-C, then terminal closed during the restore | the detached compose keeps writing to the dead pseudo-terminal and goes on | 1 | 200 |
| bg: INT, then `kill -9` of the script during the restore | the script dies (137); the detached restore goes on | 137 | a deploy at once is refused by the lock; 12 s later lock free, 200 |
| bg: INT 0.15 to 0.8 s after the database's `Healthy` | `… interrupted by SIGINT; … is restored …` | 1 | 200 (5 runs) |
| bg: INT 0.05 s after the database's `Healthy` | `… did not become ready; … is restored …`, 88 s later | 1 | the INT was lost (N1) |
| `main`'s script, terminal: Ctrl-C, Ctrl-C | a compose progress line | 130 | `local-qa99-bad` running, 503 20 s later (S6 reproduced) |
| `main`'s script, bg: INT, INT | a compose progress line | 130 | `local-qa99-bad` exited, `/readyz` 000 |
| `main`'s script, terminal: Ctrl-C during the migration | `qa99: migration starts, 20 s` | 130 | no restore line (N5) |

### Item 2: every ending, `main` and this head

| Ending | `main` | head |
| --- | --- | --- |
| pull fails, database does not start, migration fails | `set -e` exit with compose's status; no `deploy:` line; API and `.current` untouched | `stopped_by` exits with the same status; same state (tests at `:353` for the pull and the migration) |
| readiness times out | `did not become ready; … is restored`, 1 | same (live) |
| terminal Ctrl-C at any step but the migration | trap: `interrupted by SIGINT; … is restored`, 1 | same |
| terminal Ctrl-C during the migration | exit 130, no line (`compose run` takes the terminal) | restore line, 1 |
| bg INT during the wait / the migration | `did not become ready` / exit 130 with no line | `interrupted by SIGINT`, restored, 1 |
| a second INT or a TERM during the restore | restore killed, 130, the bad tag up (503 or 000) | restore finishes, 1, 200 |
| a signal after readiness | the tunnel start's compose can be killed: 130, no `is ready` | ignored, 0, `is ready` (test only: `local-*` starts no tunnel) |
| terminal closed during the wait / the restore | restore (test) / not run | restore finishes, 1 (live, both) |
| `kill -9` of the script during the restore | the restore's compose goes on (same group, not killed) | goes on in its own session and keeps the lock until it ends |
| bg INT in a gap between compose calls | lost: nothing in the group answers it | the same |

None ends worse on this head. The author's silent window (bg, an INT before compose creates the migration's container: exit 1, no line, API untouched) is in their `live/11`; I did not hit it in six tries. It and N1 need the script started with SIGINT ignored; a person at a terminal cannot meet either.

### Mutation run (`infra/test/deploy.test.mjs`, one change at a time, file restored from git after each)

| Mutant | Result | Red test |
| --- | --- | --- |
| A1 restore's compose without `setsid` | killed | second SIGINT, second SIGTERM |
| A2 `restore_previous` without `trap ''` | killed | second SIGTERM |
| A3 no `trap ''` after readiness (T5) | killed | after readiness |
| A4 tunnel start in the terminal's session | killed | after readiness |
| A5 wait's status not mapped | killed | single SIGINT, started ignored |
| A6 migration's status not mapped | killed | migration, started ignored |
| **A7 traps set after the migration (T7)** | **survived, 3 of 3** | none: S1 |
| A8 no lock | killed | lock |
| A9 lock on the script file | killed | lock |
| A10 untrimmed value only | killed | padded key |
| A11 old `cannot resolve` line | killed | cannot resolve |
| Q1 130 named `SIGTERM` | killed | two |
| Q2 a failed step exits 0 | killed | failed pull, failed migration |
| Q3 `flock` waits instead of refusing | killed | lock |
| Q4 lock taken after the refusal and the read of `.current` | killed | lock ("touches nothing") |
| Q5 trailing spaces not trimmed | killed | padded key |
| **Q6 database start's status not mapped** | **survived** | none: S1 |
| **Q7 pull's status not mapped** | **survived** | none: S1 |
| Q8 `143` dropped from the wait's mapping | survived | none: N7 |
| Q9 `ip_range` dropped | killed | network |
| Q10 `.gitignore` line dropped | killed | `.current` ignored |

The 10 tests red on `main`'s files are the "A, fixed" findings' tests: S6/N19 (two), N12 (two), T5, N4, N4/N11, N21, N20, N9.

## Blockers

None.

## Should fix

**S1. Three new branches have no test that fails without them, and one is a mutant called killed.** `infra/deploy.sh:78`-`:80` set the traps before the pull; `:82` and `:83` map the pull's and the database start's status. The migration tests (`infra/test/deploy.test.mjs:444`-`:470`) send only SIGINT, which `|| stopped_by $?` at `:84` answers with or without a trap. So:

- With the three traps moved after the migration (T7, #88 N16), 39 of 39 pass, three runs out of three. The table calls N16 "A, fixed (tests)" and the verification lists T7 as killed. With T7, a TERM or a hang-up during the migration kills bash at once: exit 143 or 129, no `deploy:` line.
- With `|| stopped_by $?` removed from `:82` or `:83`, 39 of 39 pass. The body promises the signal named "at every step".

Fix: three tests in the file's own style. I wrote them in a scratch copy and removed them after: "restores, and says so, on SIGTERM during the migration", and "names SIGINT during the database start / the pull, started with SIGINT ignored" (`STAND_IN_SLOW` on `up:db@-` and `pull:api@v9.9.9`). Each passes on this head and fails on exactly its mutant (A7, Q6, Q7).

## Notes

**N1. With SIGINT ignored at start, an INT can also be lost outright.** I sent it 0.05 s after the database's `Healthy` line. At that moment no process in the group listened: bash and `scripts/docker.sh`'s `node` ignore it. The deploy ran on and ended 88 s later with `… did not become ready; … is restored …` (the slow image is unready). A good tag would have printed `is ready`. `main` does the same. It is a sibling of the author's named window, also out of reach from a terminal.

**N2. Runbook 3's network check works only before a deploy, and sits after step 4.** I reproduced the author's case: a network made by `main`'s file, then a deploy with this head's file. `db` and `api` lost their DNS names, the API answered 503, and the last line was compose's `container poke-life-rehearsal-api-1 is unhealthy`. `down`, then a deploy, gave `is ready`, and my marker row was still there. But after that failed deploy, compose has already made the network again with the range. The check then prints `"IPRange":"10.88.0.128/25"`, which the paragraph reads as "nothing to do". With Docker unreachable it prints `failed to connect to the docker API …`, which is neither case. No stack runs on this host today (no `poke-life_default` network, no `poke-life_pgdata` volume), so the first deploy cannot meet this. Moving the paragraph before step 4 would close it, with "after a deploy that failed this way, `down` anyway" and "any other output: stop".

**N3. After a `kill -9` of the script during the restore, the restore goes on and keeps the lock.** fd 9 reaches `sh`, `docker` and `docker-compose` in the detached session (scanned as group `docker`). A deploy started then prints `another infra/deploy.sh runs in this checkout` while `ps` shows no `deploy.sh`. It is allowed once the restore ends (at most its 120 s wait). Letting the restore finish is right. Runbook 4's "If the script ends without that line" could say so.

**N4. The detached steps ignore Ctrl-C.** If the restore had to pull the previous image, or if the first deploy's `compose up -d cloudflared` pulls `cloudflared` after readiness, a stalled pull can only be stopped with `kill`. Read from the code: no `cloudflared` runs in a rehearsal.

**N5. The verification says that from a terminal, `main`'s own trap names the signal during the migration.** In a real terminal it does not. `compose run` gets the terminal, Ctrl-C reaches the container, and `main` exits 130 with no line. This head prints the restore. So the head closes more than it claims, and runbook 4's sentence is true at this head.

**N6. Step 4's chain changes the checkout before the lock can refuse.** A second `git fetch … && git checkout <tag> && infra/deploy.sh <tag>` while a deploy runs checks out the other tag first. A running deploy's later compose calls, a restore included, then read that tag's `compose.prod.yml`. "touches nothing" is true of the script, not of the chain. Read from the code, not run.

**N7. Smaller points.** Q8 survives: `143` at the wait matters only when TERM was ignored at start or sent to compose alone. A secret of spaces only is refused as "a value published in a tracked file", on `main` too. The refusal is safe; the reason is wrong.

**N8. CodeRabbit** did not review this head. Its comment says the review limit was reached, and the owner's request for a CodeRabbit review at 20:03 UTC had no answer when I posted.

## The rest of the brief

- **Item 3, `setsid --wait`.** The restore runs in its own session (`sid` = its own pid, no tty). After a hang-up its stdout is the dead pseudo-terminal, and it finished anyway. Its status reaches the script: a failed restore exits through `set -e` (test `:321`). Third, fourth and fifth signals did nothing. `--wait` never comes into play, because bash's child is not a group leader, so `setsid` does not fork.
- **Item 4, the lock.** The lock frees the moment a run ends: every run above ends with it free. It stays held only by a detached restore after a `kill -9` (N3). No container or long-lived process holds fd 9. Runbook 3 step 3 tells Kane to keep one production checkout.
- **Item 5, the network.** db `.128`, API `.129`, run containers `.130`. Only an explicit `--ip 10.88.0.10` gets `.10`, and only `cloudflared`'s service asks for it (`compose.prod.yml:61`).
- **Item 7, "Rehearsed".** Each runbook sentence I checked matches the head, letter for letter: the lock line, the `cannot resolve` line, `… was interrupted by SIGINT; restoring …`, `… is restored …`, the network case. The author's images were built from `b1f3db2c` (the second pull request's branch). Its `deploy.sh` and `compose.prod.yml` equal this head's, and its image differs by one line of `sentry-logger.ts`. Nothing rehearsed rests on that, and my images from this head saw the same.
- **Item 8, secrets.** I probed 11 `.env` forms. Padded with spaces or a tab: refused on this head, deployed on `main`. Empty `JWT_SECRET`: passes, which is the API's job. Spaces only: refused. Both multi-line forms: refused. The published or throwaway value appeared 0 times in any output. The runbook's `config --quiet` on a malformed line does print the value (1 occurrence), so the warning is needed. The message gives it on the same line as the command; the runbook gives it in the same sentence. The tests use the published fixture of `config.test.ts` and random values only.
- **Item 10, the table.** I found no finding of the six reviews missing, and the closed ones I checked hold: the DSN guard, the admin `lower()`, the `curl -sI` check, the hashing-container sentence. One claim is wrong: N16's T7 (S1). Nothing in "Left" needs fixing before a first deploy. #88 N15's two multi-line forms are both refused here. The promises for the second pull request cover what #91's reviews asked.
- **Item 11, route and planted cases.** One title, `## Scope` names the five files, and none is a harness file. The other builder is right that the fix route accepts a new case beside product files (`scripts/guards/plan-scope.mjs:329`-`:341`). The rule asks for one only for "a bug found after merge" (`docs/quality/README.md:384`), marked `--escaped`. These bugs were found by #88's and #91's own reviews and carried as named findings. They go to a harness pull request with `--review`, as the review skill's step 4 says. Seven cases would also be 14 files, past the route's 10 (`plan-scope.mjs:28`, counted at `:336`).
- **Item 12.** The body has 27 lines of the author's own text, the fixed headings in order, and figures that match mine, but for "11 of 11 killed" (S1).

## Not verified

- The tunnel start after readiness, live: a `local-*` tag starts no `cloudflared`, and starting it would reach Cloudflare. The test and mutants A3 and A4 cover it.
- The author's exit-1 silent window: not hit in six tries; their `live/11` shows it.
- The checkout of a tag, real images, a pull from the registry: not rehearsed, as before.
- Which processes hold fd 9 inside `sg` itself (setuid, unreadable). Its children were read.

```json
{
  "verdict": "pass with conditions",
  "commit": "c3e9aba1b53b9ac46211c8810334247c320e4aaf",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "T7 (called killed), the pull's and the database start's signal mapping survive: no test fails without them",
      "evidence": [
        { "file": "infra/test/deploy.test.mjs", "line": 444 },
        { "file": "infra/deploy.sh", "line": 78 },
        { "file": "infra/deploy.sh", "line": 82 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/770eb575abb4e0c0eeeb52e9bae3ba26fed42174/pr/99/c3e9aba/review-20261224T211843Z" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "With SIGINT ignored at start, an INT in a gap between compose calls is lost; main alike", "evidence": [] },
    { "id": "N2", "severity": "note", "title": "Runbook 3's network check works only before a deploy and sits after step 4; Docker unreachable is neither case", "evidence": [{ "file": "docs/runbook.md", "line": 386 }] },
    { "id": "N3", "severity": "note", "title": "After kill -9 during the restore, the detached restore keeps the lock; runbook 4 does not say so", "evidence": [{ "file": "docs/runbook.md", "line": 417 }] },
    { "id": "N4", "severity": "note", "title": "A stalled pull in a detached step can no longer be stopped with Ctrl-C", "evidence": [] },
    { "id": "N5", "severity": "note", "title": "main's script is silent on a terminal Ctrl-C during the migration; the verification says otherwise", "evidence": [] },
    { "id": "N6", "severity": "note", "title": "Step 4's chain checks out the other tag before the lock refuses", "evidence": [{ "file": "docs/runbook.md", "line": 375 }] },
    { "id": "N7", "severity": "note", "title": "Q8 survives; spaces-only secret refused with a wrong reason", "evidence": [] },
    { "id": "N8", "severity": "note", "title": "CodeRabbit did not review this head", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route: fix between plan PRs. 5 changed; all five named under ## Scope; no harness file" },
    "tests_added": { "result": "fail", "reason": "most new behaviour has a test red on main (10), but the pull's and database start's signal mapping and the traps' place before the migration have none (mutants Q6, Q7, A7 survive): S1" },
    "failing_first": { "result": "pass", "reason": "author's red/A-deploy-tests-on-main.txt: 29 pass, 10 fail on main's three files; reproduced here, same 10" },
    "no_comments": { "result": "pass", "reason": "no added code comment; the two # hits are bash parameter expansions" },
    "no_secrets": { "result": "pass", "reason": "gitleaks: no leaks in 6 commits; 11 .env forms probed, no value in any output; tests use the published fixture and random values" },
    "live_scenario": { "result": "pass", "reason": "my own rehearsal on this host: deploy, lock, rollback, every interrupt from a terminal and as a bg job, hang-ups, kill -9, the network case; main's second-INT fault reproduced" },
    "regression_case": { "result": "n/a", "reason": "body: \"Planted cases, for a harness pull request after this merges (--review)\", seven named; review-found findings, not escaped bugs" }
  }
}
```

Verdict: pass with conditions

