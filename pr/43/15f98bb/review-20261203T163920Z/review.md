# Review 6174117727 on #43

- Reviewed commit: `15f98bbf1acd78ab8cbd446afa0bd3d13a9bdf24`
- Submitted: 2026-12-03T16:39:20Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/43#pullrequestreview-6174117727

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `15f98bbf1acd78ab8cbd446afa0bd3d13a9bdf24`, run in a fresh scratch clone on codebox (`scripts/qa/scratch.sh new`, merged with `main` `f05dde9`, a no-op). The head did not move while I worked.

**Verdict: fail.** The harness runs every suite and refuses what it was built to refuse. But three of the coordinator's requirements do not hold on this head:
- The Allure server's address and two ports are in three of this PR's commits, and this repository merges with merge commits.
- The script prints the report link into output that the repository's own skills send to the public `qa-logs` branch.
- Most kinds of test failure reach the report as passed, skipped or missing.

Method:
- A fake `HOME` with plainly fake credentials and a stub `send-results.sh` that copies the folder it is given and records its arguments. The real sender was only read.
- No real upload. Nothing in `~/.config/allure/` was opened except the sender, and nothing there was changed.
- This clone's own database only, destroyed after every run. Every heavy step waited for a 1-minute load of 4 or less.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Author's self-test | `node --test scripts/qa/allure.test.mjs` | 5/5 pass |
| QA scripts | `bash scripts/qa/qa.test.sh` | 152/152, including `ok Allure guard and video self-test` |
| CI on the head | `gh api …/commits/15f98bb…/check-runs` | All green. The `qa-scripts` log shows the Allure self-test line |
| Scope | `node scripts/guards/plan-scope.mjs --pr 43`; `git diff --name-only f05dde9 15f98bb` | `Route: none needed (no product path changed)`. Exactly the 7 files in the PR body: no product path, nothing in `packages/config/`, no workflow |
| Baseline, each suite's normal command | `npm test -w @poke-life/{api,web,domain,contracts}`; `npm run db:reset`; `npm run test:int` | 80, 60, 191, 11, 206 passed |
| End-to-end, stub sender | `allure-run.sh --name '<quotes, $(touch …), spaces>' --video '<abs>/tab one.webm' --video <abs>/tab2.mp4` | Exit 0. 549 cases, 551 files. Detail below |
| Failure run, stub sender | The same, with three planted failing test files | Exit 1. Uploaded, but only 1 of 3 failures shows as a failure (B3) |
| Zero results, stub sender | The same, with `--reporter=verbose` in the contracts `test` script | Exit 1 after every suite ran: `No Allure results from contracts: … nothing uploaded`. Sender not called; `db:destroy` ran. `git status` clean after restoring `package.json` |
| Guard and video edge cases | 28 cases with `npm` stubbed | Table below |
| Interruption | INT, HUP and TERM to the process group; TERM to the script alone, each while a replayed suite hangs | N6 and S2 |
| Database safety | A seeded developer database on a separate checkout, then 3 ways to stop or fail before `db:reset` | Removed each time (S2) |
| Mutants | 25 single changes, each run against `node --test scripts/qa/allure.test.mjs` | 7 caught, **18 survive** (S1) |
| Privacy | Grep of the diff, every PR commit, the PR body, every comment and review, and every commit message | B1. Nothing else found |
| Comments | `git diff f05dde9 15f98bb \| grep -E '^\+.*(//\|/\*\|#)'` | No code comment added. The hits are a Markdown heading, the shebang, `$#` and strings |
| Secrets and merge | `gitleaks git . --log-opts=f05dde9..15f98bb`; `git merge-base --is-ancestor f05dde9 15f98bb` | Gitleaks exit 0: it does not flag addresses, so CI's `secret-scan` cannot catch B1. The head contains `main`, so the tested tree is the merge result |

### End-to-end run with the stub sender

**Order and load gate.** The suites ran in order, each after `uptime` and the gate:
1. `db:reset`
2. API unit
3. "host busy; waiting for 1-minute load <= 4" (20 s)
4. web
5. domain
6. "host busy" twice (40 s)
7. contracts
8. integration
9. merge, check and send
10. `db:destroy`

**Results, outside the clone only.** The results went to `/tmp/poke-allure.XXXXXX`, the printed folder (`TMPDIR` unset). In the clone, `find` shows no `*-result.json` and no `allure-results`, and `git status` is empty afterwards. `.gitignore:16` `allure-results/` matches at any depth (`git check-ignore -v`).

**Per-suite counts against the plain runs:**

| Suite | Plain run (Vitest "Tests") | Allure results in its folder |
| --- | ---: | ---: |
| API unit (`vitest run --project unit`) | 80 | 80 |
| web | 60 | 60 |
| domain | 191 | 191 |
| contracts | 11 | 11 |
| API integration | 206 | 206 |
| merged | | 549 results + 2 video files = 551 files |

Every result has exactly one `feature` and one `story`. The feature counts match the author's evidence exactly: Orders 222, Catalog 108, API platform 68, Auth and session slots 46, Database and seed 35, Menu and demo entry 29, Demo sandboxes 22, Contracts 12, Web shell and i18n 6, Domain rules 1.

**What the sender received.** Exactly 3 arguments:
- `[poke-life]`
- `[<run>/merged]`
- `[qa "quoted" $(touch <scratch>/pwned) 'single' and spaces]`, one literal argument. The `touch` never ran.

The folder it got is file-for-file the merged folder. `ALLURE_USER` and `ALLURE_PASS` were set in the sender's environment only: the suites ran before the subshell sourced the file.

**Cleanup.** The trap's `db:destroy` removed the container, the volume and the network, and no container or volume of this clone's project remained. `db:destroy` also ran after the failure run (exit 1), the zero-results run, and each interrupted run.

### Guard and video cases

I wrote these expectations from the requirements before I ran the cases. Cases marked "accepted" went on to the stubbed `db:reset`, which was the end of those runs.

| Case | Expected | Result |
| --- | --- | --- |
| a suite fails (planted failures in web, domain and contracts; real run) | the other suites still run; upload; exit 1; `db:destroy` | as expected: all five suites ran, the sender was called, exit 1 with "test failure; report uploaded with the real failures", `db:destroy` ran. What the report shows is B3 |
| `GITHUB_ACTIONS=true`, and also `=false` | refuse before anything | exit 1, "never in GitHub Actions", nothing ran |
| credentials file missing / mode 000 | refuse, file not read | exit 1, "missing readable …", nothing ran |
| sender missing / not executable | refuse | exit 1, "missing executable …", nothing ran |
| `--reporter=verbose` on the script's command line | refuse | exit 1, usage |
| `ALLURE_RUN_PARENT` relative / missing | refuse | exit 1, nothing ran |
| `ALLURE_RUN_PARENT` inside the clone / = the clone / a symlink into it | refuse | exit 1, "is inside the checkout", nothing created inside |
| `ALLURE_RUN_PARENT` an ancestor of the clone | accept; the run folder is a sibling outside the clone | accepted, folder outside the clone |
| `ALLURE_RUN_PARENT=/` | refuse, or accept only outside the clone | exit 1, "must be an absolute folder" (safe; the message is odd) |
| `TMPDIR` inside the clone, `ALLURE_RUN_PARENT` unset or empty | refuse | exit 1, "is inside the checkout" |
| `--video` relative / `.mov` / `.WEBM` / missing / a directory named `.webm` / no value | refuse before anything | exit 1 in each case |
| `--video` of exactly 100 MiB | refuse | exit 1, "must be under 100 MiB" |
| `--video` symlink to a 120 MiB file | refuse | **accepted** (N4) |
| two `--video` | both attached to one result | both attached, with distinct sources `<uuid>-0-…`, `<uuid>-1-…` |
| two 99 MiB videos (total over 150 MiB), replayed | refuse before the sender | exit 1, "Upload must be under 150 MiB; nothing uploaded". Sender not called; `db:destroy` called |
| a suite with no results (contracts), replayed and real | stop before the sender | exit 1, "No Allure results from contracts". Sender not called; `db:destroy` called |

## Blockers

**B1. The server's tailnet address and two ports are in three of this PR's commits, and `main` takes PRs as merge commits.**
- Commit `5a3d8d6` added the Allure UI link and the API link, each an `http://<IPv4>:<port>` URL, to `docs/quality/README.md`. `e42ab18` and `c45f344` keep both lines; only `15f98bb` removes them.
- The net diff is clean, but every commit is already public: in the PR's Commits tab, on the branch, and in `refs/pull/43/head`. CodeRabbit reviewed `c45f344`.
- This repository merges PRs with merge commits: #41's `f05dde9` has parents `5098fcf` and `e2adb70`, and #38's `5098fcf` also has two. So merging this head the usual way puts all three commits into `main`'s history for good, and `main` takes no force push.
- This breaks "no credential, server address, port … in the repository".

```text
$ for c in 5a3d8d6 e42ab18 c45f344 15f98bb; do git grep -c -E 'http://([0-9]{1,3}\.){3}[0-9]{1,3}:[0-9]+' $c -- docs/quality/README.md; done
5a3d8d6:docs/quality/README.md:2
e42ab18:docs/quality/README.md:2
c45f344:docs/quality/README.md:2
(15f98bb: no match)
```

Fix. This needs Kane, because agents may not force-push. Either:
- squash-merge #43, so `main` gets one commit with the clean tree; or
- the author pushes the final tree as a single commit on a new branch (`git commit-tree`) and opens a new PR, and #43 is closed.

In both cases the old commits stay reachable on GitHub through #43 until GitHub Support removes them. Whether to ask them, or to treat the address as known and change it, is the owner's call. The PR body, comments, reviews and commit messages hold no address or port (grep above).

**B2. The script prints the report link, and the repository's own logging route sends that output to the public, append-only `qa-logs`.**
- `allure-run.sh:62` passes the sender's output through. The sender's last line prints the server's `report_url` (`~/.config/allure/send-results.sh`, the `generate-report` call), which holds the server address, the port and the report number. `docs/quality/README.md:159` says "The script prints the report URL".
- Recording a live scenario and uploading its videos is exactly a live step. `run-live-scenario` says "Run every command through `tee` into `<log>`" (`SKILL.md:39`) and then `scripts/qa/save-log.sh <log> "pr/<n>/<sha7>/live-…"` (`:77`). `build-plan-pr:97` saves its logs the same way.
- `save-log.sh` scans only for token values and with gitleaks. Gitleaks with `scripts/qa/gitleaks-logs.toml` passes a log holding a report URL of this shape (a made-up tailnet-range address and port): `gitleaks dir <dir> -c scripts/qa/gitleaks-logs.toml` exits 0.
- `qa-logs` "is never rewritten" (`docs/quality/README.md:63`). The docs forbid "report content" in `qa-logs` (`:166-168`), but they never say that the command's own output carries the link.

The first builder who follows the skills puts the address, port and report number into the repository for good. The brief names exactly this risk: every later PR runs this command.

Fix:
- Do not let the link reach stdout. Capture the sender's output to a file in the run folder (outside the checkout, mode 600), and print only that file's path.
- Say in the docs and in `run-live-scenario` that this command's output is not to be pasted or saved as is.
- Optionally make `save-log.sh` refuse tailnet-range addresses and `/allure-docker-service/` paths. Both are harness files this PR may change.

**B3. Most kinds of test failure reach the report as passed, skipped or missing, and the script then says "report uploaded with the real failures".**

Each row is one planted file. The first three are in one real end-to-end run; the last two are the suite run directly with `ALLURE_RESULTS_DIR` set:

| Failure | Vitest | What the uploaded results show |
| --- | --- | --- |
| an assertion fails (`packages/domain/src/qa-fail.test.ts`) | exit 1, `1 failed` | `failed`, with the message: correct |
| `beforeAll` throws (`apps/web/src/qa-hook.test.ts`) | exit 1, `1 failed` file, `1 skipped` | the case is **`skipped`** (stage `pending`). The error goes only into `<uuid>-globals.json`, an Allure 3 file that an Allure 2 server most likely does not show (not verified on the server) |
| a test file throws at import (`packages/contracts/src/qa-import.test.ts`) | exit 1, `1 failed` file | **no result**: contracts shows `11 passed` |
| an unhandled rejection in a passing test (contracts) | exit 1, "Unhandled Rejection" | **12 passed** |
| domain line coverage 43.51 % (threshold 95 %, CI's `unit` gate) | exit 1 | **191 passed** |

- The requirement is "Failed cases are uploaded as failures, not hidden". `allure-run.sh:63` then prints "report uploaded with the real failures".
- 15 of the 16 integration files under `apps/api/test/*/` have a `beforeAll` hook (`apps/api/test/catalog/catalog-read.int.test.ts:24` starts the app in it). So an app-boot or database regression would reach Kane's report as skipped cases and no failure.
- The cause is `allure-vitest`'s mapping (`node_modules/allure-vitest/dist/reporter.js:102-113`: suites without tests are not reported; skipped tasks keep `skip`). But the requirement sits with this harness, and only the harness knows each suite's exit status.

Fix: for each suite, when Vitest exits non-zero and that suite's results hold no `failed` or `broken` case, write one `broken` result for the suite, or refuse to upload. Give it a name such as "`<suite>`: Vitest exited 1 with no failed case", the tail of the suite's output as `statusDetails`, and `feature` and `story` labels. Test it with the cases above.

## Should fix

**S1. The tests do not pin most of the rules the requirements name: 18 of 25 mutants survive.** Each mutant changes one line, and `node --test scripts/qa/allure.test.mjs` (the only test of these files; `qa.test.sh` calls just that) runs against it:

| # | Mutation | Result |
| --- | --- | --- |
| M1 | inside-checkout refusal removed | caught |
| M2 | refusal made symlink-blind (`cd`/`pwd` without `-P`) | caught |
| M3 | per-suite no-results check removed | caught |
| M3b | per-suite check made non-fatal (`\|\| true`) | caught |
| M3c | `check-results.mjs` per-suite filter always empty | caught |
| M4 | `\|\| status=1` dropped from the integration suite | **survives** |
| M4b | `\|\| status=1` dropped from the API unit suite | **survives** |
| M5 | final status check removed (failures exit 0) | **survives** |
| M6 | `GITHUB_ACTIONS` guard removed | caught |
| M7 | video size limit raised to 1000 MiB | **survives** |
| M7b | video type check widened to any absolute path | **survives** |
| M7c | `video.mjs` extension check removed | **survives** |
| M7d | video regular-file check removed | **survives** |
| M8 | EXIT trap (`db:destroy`) removed | **survives** |
| M9 | `set -e` dropped | **survives** |
| M10 | video result feature changed to `Other` | **survives** |
| M10b | video result story changed | **survives** |
| M10c | video result status `passed` changed to `failed` | **survives** |
| M11 | credentials sourced in the main shell, not a subshell | **survives** |
| M12 | merge loop drops the integration suite | **survives** |
| M13 | total cap raised to 1500 MiB | **survives** |
| M14 | load gate disabled (threshold 400) | **survives** |
| M15 | `npm run db:reset` removed | **survives** |
| M16 | final merged-folder check removed | **survives** |
| M17 | credentials-file guard removed | caught |

What five survivors do, replayed through the script with the real results and a stub `npm`:

| Mutant | Replayed | Exit | Sender called | What is lost |
| --- | --- | --- | --- | --- |
| none | web fails | 1 | yes | (correct) |
| M5 | web fails | **0** | yes | the failure exit |
| M4 | integration fails | 1 | **no** | the failures are never uploaded |
| M9 | contracts writes nothing | **0** | **yes, 537 cases** | the "no results" stop |
| M8 | all pass | 0 | yes | **`db:destroy` never called** |
| M12 | all pass | 0 | yes, **342 cases** | 206 integration cases, silently |

The existing tests pin the guards. Nothing pins the run itself: failures propagate, every suite reaches the sender, the database is destroyed, the credentials stay in the subshell, and the video checks hold.

Fix: one end-to-end self-test with a stub `npm` (as test 4 already stubs it) that replays saved results. Assert each of the rows above: which suites ran, what the sender received, the exit status, and that `db:destroy` was called on every exit path.

**S2. The script resets, then removes, the database of the checkout it runs in, and it arms that removal before it has done anything.**
- `npm run db:reset` (`:43`) drops this checkout's schema, and the EXIT trap (`:41`) runs `npm run db:destroy`, which removes the container and the volume.
- The natural place to run `allure-run.sh --video …` is the checkout where the builder just recorded the live scenario with `npm run dev`. That builder loses the database under the running API.
- The trap is set before the load wait and before `db:reset`, so a database the script never used is removed too (demonstrated on a separate checkout with a seeded marker table):

| Case | Before | What the script did | After |
| --- | --- | --- | --- |
| `DATABASE_URL` exported for another database | developer database up, 1 row in `dev_marker` | exit 1: `db:reset` refuses ("DATABASE_URL is exported and names … not this checkout's database"), then the trap runs `db:destroy` | container, volume and network **removed** |
| Ctrl-C (SIGINT to the process group) while "host busy", before `db:reset` | the same | stopped at the load gate | **removed** |
| TERM to the process group (a closed session) after 23 "host busy" lines, before `db:reset` | the same | stopped at the load gate | **removed** |

- `kill <pid>` (TERM to the script alone) runs the trap at once and leaves the running suite orphaned: still running, on the shared host, against a database being removed. Replayed: the script exits and the hanging suite process stays alive. INT, HUP and TERM to the whole process group (Ctrl-C, a closed session) stop everything cleanly.
- `docs/quality/README.md:144` and `:154` name `db:reset` and the trap in a clause each, but not the consequence. `AGENTS.md` ("One database per checkout") says nothing, and that is where a later builder looks.

Fix:
- Arm the trap only after `db:reset` starts.
- On TERM or HUP, stop the foreground child before destroying.
- Say in the docs and in `AGENTS.md`: "It erases and then removes this checkout's database. Stop `npm run dev` first, or run it in a separate clone (`scripts/qa/scratch.sh new`)."

**S3. The credentials can show in output and in `ps`, so "The credentials exist only in that subshell" (`docs/quality/README.md:154`) does not hold.** All checks used fake values:
- `bash -x scripts/qa/allure-run.sh` prints `++ ALLURE_PASS=<value>` to stderr. That is the natural way to debug a failed upload, because the sender's `curl -sf` (no `-S`) fails silently.
- `. ~/.config/allure/poke-life.env` (`:62`) runs the file as shell code. A value with a space, `ALLURE_PASS=first second;third`, prints `poke-life.env: line 2: second: command not found` (exit 127): part of the secret in the output.
- The sender puts the login JSON, password included, on `curl`'s command line. On this host `/proc` is mounted without `hidepid` and other accounts run processes, so another account can read it from `ps` during the login call. This one is outside the repository: the owner's sender.

Fix:
- `set +x` as the subshell's first command.
- Read the file as data (`while IFS='=' read -r k v`) instead of sourcing it.
- In the sender, send the body on stdin (`curl --data-binary @-`).

**S4. The video result always passes, always files under "Menu and demo entry / Live scenario", and keeps one fixed `historyId` (`video.mjs:20-32`).**
- The docs (`:138-139`) and the result's description say that "passed" only means attached. In Behaviors, though, it is a green "Live scenario" case under "Menu and demo entry", and its description is only visible inside the case.
- The video attaches even when every suite failed: its status does not depend on `status`.
- Later PRs pay for this. PR 8's payment, PR 10's bowl-builder and cart, and PR 11's checkout recordings will all be filed under "Menu and demo entry", and share one history.

Fix:
- Status `unknown` (or `skipped`), named for what it is: "Recording attached; the scenario is not judged here".
- A `--feature` option for the video result.
- A `historyId` per feature.

## Notes

**N1. Departure 1: API unit as `vitest run --project unit`.** The stated reason did not reproduce. With this checkout's database up after `db:reset`, `npm test -w @poke-life/api` exits 0 and `scripts/dev-env.test.mjs` passes 18/18: its port tests listen on port 0 and use fake checkouts (`scripts/dev-env.test.mjs:172-219`).
- The departure itself costs nothing. The Vitest command is the second half of the API's `test` script, and its 80 cases match.
- The Allure run leaves out the `node:test` suites that `npm test` runs: `scripts/dev-env.test.mjs` (18 tests: per-checkout database and ports, `db:destroy` safety) and `packages/config` (`eslint/*.test.js`, `allure/*.test.js`). These are harness tests, not product features, and the reporter could not label them anyway.
- Correct the reason in `docs/quality/README.md:155-157`, so that no one concludes that `npm test` fails while the database is up.

**N2. Departure 3: labels.** Verified: 0 of the 53 Vitest test files on this head fall back to `Other` (53 = 14 + 22 API, 11 web, 4 domain, 2 contracts, matching the runs). With no map change:

| Planned path | Label |
| --- | --- |
| PR 8: `apps/api/src/modules/payments/*.test.ts`, `apps/api/test/payments/*.int.test.ts` | "API platform" |
| PR 8: tests in `apps/api/src/modules/orders/` | "Orders" |
| PR 8: `packages/contracts/src/payments.test.ts` | "Contracts" |
| PR 10: `apps/web/src/features/bowl-builder/`, `apps/web/src/features/cart/` | "Web shell and i18n" |

None of these falls to `Other`, but payments, bowl builder and cart get no feature of their own, and no check notices. The evidence comment says these PRs add their map rows. But `packages/config/allure/index.js` is not in PR 8's or PR 10's "May touch" list (`docs/process/plan-scope.json`), so each needs a `## Scope` line for it. Worth one sentence in the docs.

**N3. Departure 4: Linux and GNU only.** `/proc/loadavg`, `stat -c` and `cp -t` are fine where the docs say it runs (codebox, Linux, GNU coreutils, bash 5.2). Elsewhere `awk` fails on the missing `/proc/loadavg`, which counts as "busy", so the script waits forever instead of failing. The `GITHUB_ACTIONS` guard and the docs keep it on codebox.

**N4. Video checks.**
- `stat -c %s` (`:21`) measures a symlink, not its target: a link to a 120 MiB file passes, and `video.mjs` copies the whole target (`stat` 42 against `stat -L` 125829120). Use `stat -L`.
- A path like `/x/.webm` passes the shell pattern, but `video.mjs` rejects it only after every suite has run.
- The 150 MiB total is checked only after every suite has run.
- The size is read before the suites run and the copy is made after (CodeRabbit's note).

**N5. Merge collisions: none in practice.** Every file `allure-vitest` 3.15.0 wrote here is UUID-named: `<uuid>-result.json`, `<uuid>-globals.json`, and the video's `<uuid>-<i>-attachment.*`. That gives 551 = 549 + 2, and no `environment.properties`. `cp -t` would overwrite silently, though. Comparing the merged count with the sum of the suites would make any future collision loud.

**N6. Interrupted runs.** Replayed, while a stand-in for the web suite hangs:

| Signal | Trap (`db:destroy`) | Suite process | Upload |
| --- | --- | --- | --- |
| Ctrl-C: INT to the process group | ran | stopped | none |
| HUP to the process group (session closed) | ran | stopped | none |
| TERM to the process group | ran | stopped | none |
| TERM to the script's pid only (`kill <pid>`) | ran at once | **left running, orphaned** (S2) | none |

- INT, HUP or TERM to the group: the trap destroys the database, nothing is uploaded, and the results folder stays.
- SIGKILL: the container stays up. The next run's `db:reset` reuses it, because this checkout's own database on its port is not a conflict.
- During the upload: the sender calls `clean-results` first, so the next run starts clean on the server.
- Results folders (copies of videos included) are never removed, and they pile up in `/tmp`.
- A failing `db:destroy` in the trap turns a successful upload into exit 1, with no message of the script's own.

**N7. The "no results" error always blames `--reporter`** (`check-results.mjs:10`), even when every file of the suite failed to load or its config threw.

**N8. Host names.** "codebox" appears in the title, the docs and the script's message. It is the machine's nickname, already in many PR titles, not an address. No other host name, address, port or report link is in the diff or the PR text.

## Not verified

- **A real upload.** I made none. The stub run covered every step up to the sender. So I did not see a live report URL: B2 rests on the sender's last line, which prints the server's `report_url`, and on the author's own note that the script prints it. I also did not see whether the server's Allure shows `-globals.json` errors, which bears on B3's `beforeAll` row.
- **Behaviour on macOS** (N3 is from reading).
- **Logs.** They are not archived to `qa-logs`: the brief for this review forbids pushes. The evidence is inline above.

Verdict: fail

