# Review 6487336208 on #88

- Reviewed commit: `bcefd761d02f81a2f14cd1e3b3122c7eceadbefd`
- Submitted: 2026-12-23T21:38:24Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6487336208

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit bcefd761d02f81a2f14cd1e3b3122c7eceadbefd, run in a scratch clone on codebox (the host the stack will run on). The head is GitHub's merge of `1c161482` and `main` `7385f185`; it is not behind `main`.

**Verdict: pass with conditions.** The four commits fix S1 and S3. They fix S4 for one signal, and they pin the deploy order: Q13 to Q19 now go red. S2 is a true, named limit of Prisma 7.10, and it is Kane's to accept. CI, the suite, the plan's four live steps and 200 test runs in a row are green. Two things in the new code fall in the hold list:
- when compose cannot parse `infra/.env`, its own error prints the secret (S5);
- a second Ctrl-C or SIGTERM during the restore kills the restore, which leaves the unready image running and `.current` naming a tag that does not run (S6).

Logs (redacted, with every probe script): [review-20261223T213618Z](https://github.com/KaneNguyen03/poke-life/tree/b0d250bb3f314ebe060affc362e4ed0939042317/pr/88/bcefd76/review-20261223T213618Z). Below, `logs/x` means a file in that folder.

## What I ran

Every command ran with every `ANTHROPIC_*` variable removed. No `CLOUDFLARE_*` or `CF_*` variable was set. Nothing was tagged, pushed to a registry or sent to Cloudflare.

| Check | Result |
| --- | --- |
| `npm ci`, lint, typecheck, lint after the build | all exit 0 |
| `npm test` | exit 0: config 99, contracts 11, domain 204, api 18 + 135, web 636 |
| `npm run build` | exit 0 |
| `npm run test:int -w @poke-life/api` (after `db:reset`) | 32 files, 341 tests |
| `node --test infra/test/` | 37/37 |
| `deploy.test.mjs`, 200 runs in a row | **0 failed** (`logs/20-loop-200.txt`) |
| `cmp` of the built `_headers`; dry run; `compose config` | exit 0; `wrangler 4.170.0`, `Read 65 files`, `--dry-run: exiting now.`; exit 0 |
| guards | self-test 94/94; `Route: plan PR 21a`, `13 changed, 2 outside`, both explained; title ok |
| hygiene | gitleaks on `1d84330..1c161482`: no leaks; no tracked `.env`; no added comment; `npm ls --all` exit 0 |
| CI on `bcefd761` | all 24 jobs pass. `image` built on `ubuntu-24.04-arm`; `deploy-script` ran 37/37 on `ubuntu-26.04`. `publish` skipped. CodeRabbit pass |

## The items of the brief

**1. S1, the refusal through `compose config --environment`: fixed** (`logs/03-s1-forms.txt`).
- My three forms are now refused with the published value: `JWT_SECRET: <v>`, `"<v>" # note`, and `${A1}${A2}`.
- Every form refused before is still refused when compose resolves it to the published value. So are:
  - the value exported in the shell;
  - two exported halves put together in `.env`;
  - `${UNSET:-<v>}`;
  - a line `JWT_SECRET=<v>` inside another variable's multi-line value.
- Each of the four names is red with the published value and green with a random one. The variable is named and the value never printed.
- On the command line: a sampler swept every `/proc/*/cmdline` 33 times while about 60 refusals ran, and found the value 0 times (`logs/05-s1-ps.txt`). In the code, the value goes only through `printf`, a builtin, into `sed` and `git grep` on stdin.
- **What `--environment` prints:** raw `NAME=value` lines, with the whole process environment included. A line break inside a value spills onto the next line, so only the first line is searched. That is harmless: the full value then differs from any one-line published value.
- `export\tJWT_SECRET=<v>\t# c` was refused before and passes now. Compose's value there is `<v>` plus `\t# c`, which is not the published key (N15).
- I found no fourth form where compose resolves the published value and the script misses it.
- **Gap: S5.** When compose cannot parse the file, its own error prints the value (`logs/04-s1-broken-env.txt`).

**2. S2, the author's account: true.**
- **The code.** In the installed `prisma` 7.10.1 (`node_modules/prisma/build/cli.js`), the connectivity check runs the engine with `["--datasource",JSON.stringify({url:e}),"cli",o]`. The long-running engine does `this.datasource&&c.push("--datasource",JSON.stringify(this.datasource))`. The schema validator refuses a URL in the schema file: `The datasource property \`url\` is no longer supported in schema files. Move connection URLs for Migrate to \`prisma.config.ts\``. `cli.js` has no other way to pass it: no adapter path for migrate, and the only `schema-engine-wasm` mention is a dependency listing.
- **My sampler**, during step 1's migration (4 migrations; 3,451 sweeps, median 6 ms apart; `logs/live/02b-s2-ps-step1.txt`):
  - `schema-engine-… --datasource {"url":"postgresql://poke:<POSTGRES_PASSWORD>@db:5432/poke"} cli can-connect-to-database`: host user `opc`, visible 0.11 s;
  - `schema-engine-… --datamodels … --datasource {…}`: visible 0.20 s.
- No other process showed it: not the script's `compose` commands, not the container's `npx`/`prisma`, and not the running API, sampled 10 s more.
- **The body** (`Tradeoffs`) says that any user of the host can read it with `ps` because `/proc` has no `hidepid`, names the two engine processes, and says that a longer migration keeps it there longer. That matches what I saw. It leaves out one thing: the host reaches the database on its compose address, so a password read there can be used from the host. I class S2 as a Note, a limit stated in full for Kane to accept (N11).

**3. S3: fixed, with one exception** (`logs/06-s3-release-test.txt`, `logs/07-s3-by-hand.txt`).
- `release.test.mjs` passes 10/10.
- I ran the step's own text by hand in a scratch repository, fetched as `actions/checkout` fetches with `fetch-depth: 0` (`+refs/heads/*:refs/remotes/origin/*` and `+refs/tags/*:refs/tags/*`), with the tag checked out:
  - `vnext`, `v1`, `v1.2` and `v1.2.3-rc1` exit 1 with `::error::the tag is not v<number>.<number>.<number>, so nothing is published`;
  - `v1.2.4` on a side commit, and an annotated `v2.0.1` there, exit 1 with `::error::the tagged commit is not on main, so nothing is published`;
  - `v1.2.3` on `main` and an annotated `v2.0.0` pass. A tag object's SHA works too, because `merge-base` peels it.
  - **`v01.2.3` on `main` passes** (N14).
- On a tag push, `fetch-depth: 0` gives `refs/remotes/origin/main`. With the default depth there is no `origin/main`, and the step fails with `fatal: Not a valid object name origin/main`. The test pins `fetch-depth: 0`.
- The step runs before `docker build` and before the login. No tag was pushed.

**4. S4: fixed for one signal; a second one breaks it (S6)** (`logs/live/06`-`11`).

| Probe (all live except the last row) | Left running | `.current` | readyz | Said |
| --- | --- | --- | --- | --- |
| SIGHUP to the group during the wait | `local-good` | `local-good` | 200 | `interrupted by SIGHUP; restoring …`, `… is restored …` |
| SIGTERM, same | `local-good` | `local-good` | 200 | `interrupted by SIGTERM` + restored |
| SIGINT, same | `local-good` | `local-good` | 200 | `did not become ready` + restored (N12) |
| Terminal hang-up (`script` killed, pty closed) | `local-good` | `local-good` | 200 | nothing visible: the terminal is gone |
| SIGHUP, first deploy (no `.current`) | `local-bad`, unhealthy | none | 503 | `… names no tag to restore` |
| SIGHUP during a 20 s migration | `local-good` (never replaced) | `local-good` | 200 | restored. The migration stays started-not-finished, and the next deploy stops at `P3009` (N13) |
| **Second SIGTERM** as the restore starts | **`local-bad`, unhealthy** | `local-good` | **503** | only `restoring local-good` |
| **Ctrl-C twice** (INT, then INT during the restore) | **`local-bad`, unhealthy** | `local-good` | **503** | only `restoring local-good` |
| SIGHUP twice | `local-good` | `local-good` | 200 | both lines |
| A second SIGTERM 2 s into the restore | `local-good`, still starting, then healthy | `local-good` | 200 later | only `restoring …` |
| Signal after readiness (the author's stand-in, `up -d cloudflared` held) | the new tag | the new tag | n/a | `v9.9.9 is ready`; no restore |

**5. N5.**
- Q13 to Q19 each turn `infra/test` red, run by me (`logs/09-mutants.txt`).
- Failing first: with `5c6c0b9`'s `deploy.sh` and `release.yml` under the new tests, 20 of the 37 fail, covering every S1 form, S3 and S4 test (`logs/24-failing-first.txt`).
- The stand-in reads its input before failing (`cat >/dev/null`).
- 200 runs: 0 failed.
- My own mutants:
  - killed: R1 to R6 (the refusal: failure ignored, own parser back, no `-F`, empty values, value printed, one secret only) and T1, T2, T3, T6, T8;
  - **survived:** T4 (no `trap ''` in the restore), T5 (none after readiness) and T7 (traps set only after the migration).

  T4 survives because the stand-in's `exec sleep 60` keeps the inherited ignored signal, which compose does not (S6).

**6. The body.**
- N3 is under `Tradeoffs` (image, not schema; a failed migration stays half applied until `prisma migrate resolve`).
- N6 is in `Blast Radius`: the spend limit, the `prod` seed with the password on no command line, and the `curl -sI` header check. The part about a missing `TUNNEL_TOKEN` reading as ready is not taken up (N18).
- N10 is under `Tradeoffs`.
- 37 lines of the author's own text.
- The size, 675 lines without the lockfile (411 in `infra/test`), matches mine.
- Claims beyond the code: "a hang-up, an interrupt or a termination restores the tag" holds for one signal, not for a second INT or TERM (S6).

**7. Nothing else moved.**
- Between `5c6c0b9` and `1c161482`, only `release.yml`, `infra/deploy.sh`, `infra/test/deploy.test.mjs` and `infra/test/release.test.mjs` changed.
- `apps/api/Dockerfile`, `infra/compose.prod.yml`, `apps/web/public/_headers`, `wrangler.jsonc`, `infra/cloudflared/config.yml`, `Dockerfile.unready`, `package.json`, the lockfile and `test-logs.yml` are identical to `5c6c0b9`.
- The plan's live steps pass again:
  - step 1: readyz 200, `.current` `local-good`;
  - step 2: `local-bad` exits 1, `local-good` (`sha256:71276be4…`) restored, readyz 200;
  - step 3: from `10.88.0.10`, `400 ×10, 429`, then `198.51.100.2` → 400; from the host, `400 ×10, 429`;
  - step 4: containers `poke-life-rehearsal-api-1`, `poke-life-rehearsal-db-1` and `pr88-qa-client-10`, network `poke-life-rehearsal_default`, volume `poke-life-rehearsal_pgdata`, and images `…:local-good`, `:local-bad` and `:local-slowmig` are all gone. Nothing listens on `:3000`, and no network is in `10.88.0.0/16`.

**8. The merge commit `bcefd761`:**
- GitHub's verified signature (`verified=true reason=valid`), parents `1c161482` and `7385f185`;
- `git diff bcefd761^1 bcefd761` is byte for byte `git diff 1d84330 7385f185`, 9 files, none of the 13 of this pull request;
- `merge-tree` of the parents equals its tree;
- the suite on it is green (table above).

**9. CI and CodeRabbit:**
- all 24 jobs pass on `bcefd761`, as listed above; `review-verdict` ran for CodeRabbit's review and skipped it;
- CodeRabbit reviewed this head. Its four inline comments, three summary items and one pre-merge warning are classed in N17.

## Blockers

None.

## Should fix

**S5. When compose cannot parse `infra/.env`, its error prints the secret.** The cause is `infra/deploy.sh:30`, `environment=$(compose config --environment) || fail …`, which lets compose's stderr through. I ran the real compose through the script with a malformed line holding the published value (`logs/04-s1-broken-env.txt`, the value replaced there):

```
unterminated double quote:  failed to read …/infra/.env: line 5: unterminated quoted value "<PUBLISHED>
${QA_MISSING:?<value>}:     failed to read …/infra/.env: required variable QA_MISSING is missing a value: <PUBLISHED>
${<value>:                  failed to read …/infra/.env: Invalid template: "${<PUBLISHED>"
```

`JWT_SECRET <v>` and `JWT SECRET=<v>` do not print it. A forgotten closing quote is an ordinary typo, and it puts the real secret on the operator's terminal and in anything that records it. Fix: `compose config --environment 2>/dev/null`. The script's own message, `compose cannot resolve the values of infra/.env, so nothing is deployed`, already says what went wrong. Add a test with an unterminated quote.

**S6. A second Ctrl-C or SIGTERM during the restore kills it, so the site stays down.** The cause is `infra/deploy.sh:47`, `trap '' HUP INT TERM`, before the restore's `compose up` at `:50`. Bash ignores the second signal, but compose, a Go program, registers its own INT and TERM handlers. So the restore's `compose up` dies, `set -e` ends the script after `restoring local-good`, and nothing follows. Live (`logs/live/10-s4-second-signal-during-restore.txt`):

```
(Ctrl-C twice) INT … then INT as the restore starts:  said only "restoring local-good"
  75s later: .current=local-good running=local-bad unhealthy readyz=503
second SIGTERM as the restore starts: same, 90 s later still local-bad unhealthy, readyz 503
HUP twice: local-good restored, healthy, readyz 200
```

Pressing Ctrl-C again while the restore waits is a natural reflex. Fix: run the restore's compose where a terminal's or the group's signal cannot reach it, for example `setsid --wait "$repo/scripts/docker.sh" compose …`. Then pin it with a stand-in whose restore call exits on INT and TERM as compose does: `exec sleep` keeps the ignored signal, which is why T4 survives.

## Notes

**N11. S2 is a limit for Kane to accept.** It is true for Prisma 7.10.1 and stated in `Tradeoffs`: two engine processes, about 0.1 s and 0.2 s here, readable by any host user. The line could add that the host reaches the database on its compose address, so the password read there opens it.

**N12.** On a single SIGINT, the script restores correctly but says `did not become ready`, not `interrupted by SIGINT`. Compose exits on its own after the interrupt, so bash runs no INT trap. The author's test passes only because its stand-in dies of the signal.

**N13.** A signal during the migration restores nothing, since the image was never replaced, and says `… is restored`. The migration stays recorded as started, so the next deploy stops at `P3009` until `prisma migrate resolve` (`logs/live/09`). The body's failed-migration line covers this.

**N14.** `v01.2.3` passes the tag check (`release.yml:56`). `^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$` would refuse it. Only a tag on `main` can publish, and the agent guard already refuses `v0…`.

**N15.** The refusal searches the first line of a multi-line value only. It also now lets `export\tJWT_SECRET=<v>\t# c` through, where compose's value is `<v>` plus `\t# c`. Neither deploys the published key.

**N16.** T5 and T7 also survive: no test sends a signal after readiness or during the migration. Their behaviour is as the tables above show.

**N17. CodeRabbit on `bcefd761`:**
- `compose.prod.yml:26`, unencoded password in `DATABASE_URL`: valid in general. The body's `openssl rand -hex 32` keeps it safe. Note, not new.
- `deploy.sh:9`, rehearsal and production share `.current`: my round-1 N4, deferred, not worse.
- `deploy.sh:68`, signals ignored after readiness: the state stays consistent. The new tag is ready and recorded (table, last row). Note.
- `deploy.test.mjs:191`, `exit` before stderr drains: a valid latent race, but 0 of my 200 runs failed. Note.
- Summary items: no lock (N4); a mutable tag on GHCR, not a digest; `.current` written before the tunnel. Notes.
- Pre-merge warning, HTTP-only readiness, not the socket: Note.

**N18.** A missing `TUNNEL_TOKEN` still gives `is ready` while `cloudflared` cannot start (round-1 N6, last sentence). The rest of the deferred notes (N1, N2's runbook line, N4, N7, N8, N9, the guard's `v*` rule) are unchanged, and none got worse. S3 now closes the guard's `v`-letter gap at the workflow.

## Not verified

- `publish` on a real tag, the GHCR package, and a real tunnel: no tag pushed, nothing on Cloudflare.
- The window between the end of `up --wait` and `trap ''` on a live stack: I tested readiness with the stand-in only.
- Which compose versions print the value in S5 beyond v5.8.1 here.
- My image builds' layer cache stays in Docker's shared builder cache. Pruning it would touch other users' cache.

```json
{
  "verdict": "pass with conditions",
  "commit": "bcefd761d02f81a2f14cd1e3b3122c7eceadbefd",
  "findings": [
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "when compose cannot parse infra/.env, its own error prints the secret (unterminated quote, ${X:?v}, invalid template)",
      "evidence": [
        { "file": "infra/deploy.sh", "line": 30 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/b0d250bb3f314ebe060affc362e4ed0939042317/pr/88/bcefd76/review-20261223T213618Z/04-s1-broken-env.txt"
        }
      ]
    },
    {
      "id": "S6",
      "severity": "should-fix",
      "title": "a second Ctrl-C or SIGTERM during the restore kills compose; local-bad stays running, readyz 503, .current names local-good",
      "evidence": [
        { "file": "infra/deploy.sh", "line": 47 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/b0d250bb3f314ebe060affc362e4ed0939042317/pr/88/bcefd76/review-20261223T213618Z/live/10-s4-second-signal-during-restore.txt"
        }
      ]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "S2 is a true Prisma 7.10 limit, stated in Tradeoffs, for Kane to accept; the host can reach the database with it",
      "evidence": [{ "file": "infra/deploy.sh", "line": 65 }]
    },
    {
      "id": "N12",
      "severity": "note",
      "title": "a single SIGINT restores but says 'did not become ready'",
      "evidence": [{ "file": "infra/deploy.sh", "line": 60 }]
    },
    {
      "id": "N13",
      "severity": "note",
      "title": "a signal during the migration leaves it started-not-finished; the next deploy stops at P3009",
      "evidence": [{ "file": "infra/deploy.sh", "line": 65 }]
    },
    {
      "id": "N14",
      "severity": "note",
      "title": "v01.2.3 passes the tag check",
      "evidence": [{ "file": ".github/workflows/release.yml", "line": 56 }]
    },
    {
      "id": "N15",
      "severity": "note",
      "title": "only the first line of a multi-line value is searched; neither case deploys the published key",
      "evidence": [{ "file": "infra/deploy.sh", "line": 42 }]
    },
    {
      "id": "N16",
      "severity": "note",
      "title": "mutants T5 and T7 survive: no test signals after readiness or during the migration",
      "evidence": [{ "file": "infra/test/deploy.test.mjs", "line": 178 }]
    },
    {
      "id": "N17",
      "severity": "note",
      "title": "CodeRabbit's findings on this head, classed",
      "evidence": [{ "file": "infra/test/deploy.test.mjs", "line": 191 }]
    },
    {
      "id": "N18",
      "severity": "note",
      "title": "a missing TUNNEL_TOKEN still reads as ready; deferred notes unchanged, none worse",
      "evidence": [{ "file": "infra/compose.prod.yml", "line": 55 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope: Route plan PR 21a, 13 changed, 2 outside the section, both explained in ## Scope; 5c6c0b9..1c161482 changes only release.yml, deploy.sh and the two infra tests; the merge touches none of the 13"
    },
    "tests_added": {
      "result": "pass",
      "reason": "release.test.mjs (10) and deploy.test.mjs (27) pin the tag check, the refusal through compose, the traps, the order of a deploy and a rollback, and .current; Q13-Q19 now killed"
    },
    "failing_first": {
      "result": "pass",
      "reason": "with 5c6c0b9's deploy.sh and release.yml under the new tests, 20 of 37 fail, every S1, S3 and S4 test among them"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added line in the four files is a code comment (a sed pattern, a shebang inside a string, a test string)"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on 1d84330..1c161482: no leaks; no tracked .env; the diff holds no copy of the published value (S5 is a runtime print, not a committed secret)"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "steps 1-4 again: readyz 200 and .current local-good; local-bad exits 1, local-good restored, readyz 200; 400x10 then 429, 198.51.100.2 got 400, host requests in the gateway's bucket; teardown left nothing, each name checked"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "a plan pull request, not a fix: plan-scope prints Route: plan PR 21a"
    }
  }
}
```

Verdict: pass with conditions

