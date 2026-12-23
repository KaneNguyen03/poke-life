### QA fixes for review 6484480026

Verification of `1c16148`. Log: [pr/88/1c16148/fix-20261223T194117Z](https://github.com/KaneNguyen03/poke-life/tree/8e713cfb1705efb5d63e90aaaa0033334ca8d968/pr/88/1c16148/fix-20261223T194117Z). It holds every command, the mutation harness, the `ps` sampler and the rehearsal script. Every command ran with every `ANTHROPIC_*`, `CLOUDFLARE_*` and `CF_*` variable unset. Nothing was tagged, pushed to a registry or sent to Cloudflare.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the refusal reads `.env` its own way | fixed | `8c5699a` |
| S2 `POSTGRES_PASSWORD` on a command line during the migration | Prisma's own engine: shown, named under `Tradeoffs` | n/a |
| S3 `publish` on any `v` tag, from any commit | fixed | `c9c42f0` |
| S4 a hang-up during the wait leaves the site down | fixed | `e2d8970` |
| N5 deploy and rollback order untested | tests added | `1c16148` |
| N3, N6, N10 | body corrected | n/a |
| N1, N2, N4, N7, N8, N9, the missing tunnel token | left, as the coordinator records them for 21b or their own PR | n/a |

`main` moved to `7385f18` (#87) while this round ran. It touches only `apps/web/`, `e2e/` and `evals/` files, and `git merge-tree` with this head is clean. The branch has no merge commit, so the coordinator brings it up to date.

### S1: the refusal checks the values compose resolves

`refuse_published_secrets` now reads the four secrets from `compose config --environment`, the values compose interpolates. It drops its own parser of `infra/.env`. Each value still reaches `git grep -q -F -f -` on stdin, and nothing prints it. If compose cannot resolve the values, it refuses. `infra/test/deploy.test.mjs` sends `compose config` to the real Docker, so the tests use compose's own reading.

Red on the old script (`node --test infra/test/`, 4 of 16 failing):
```
✖ refuses the published value written with a colon, as YAML writes it, as compose reads it
✖ refuses the published value written with double quotes and an inline comment, as compose reads it
✖ refuses the published value written with two variables put together, as compose reads it
✖ refuses when compose cannot resolve the values
```
Green after: 16/16. The forms that were already refused stay refused: each of the four names plain, double quotes, single quotes, `export … # comment`, and the environment's value over `.env`. A random value passes, so does an empty `ANTHROPIC_API_KEY`, and so does `.*.*.*.*` (a value is matched as text, not as a pattern, which also kills the review's Q12).

### S2: where the password is

The `ps` sampler (`ps-sampler.mjs`) ran during step 1. It reads the throwaway password from a file and writes only lines with the password replaced:
```
samples: 103 over 17.4 s
processes whose arguments held POSTGRES_PASSWORD: 2
pid … (host user opc) seen 1 times, from 9.8 s to 9.8 s: /app/node_modules/@prisma/engines/schema-engine-linux-arm64-openssl-3.0.x --datasource {"url":"postgresql://poke:<POSTGRES_PASSWORD>@db:5432/poke"} cli can-connect-to-database
pid … (host user opc) seen 1 times, from 9.9 s to 9.9 s: /app/node_modules/@prisma/engines/schema-engine-linux-arm64-openssl-3.0.x --datamodels /app/apps/api/prisma/schema.prisma --datasource {"url":"postgresql://poke:<POSTGRES_PASSWORD>@db:5432/poke"}
```
The script's own processes do not carry it. `docker compose … run … api npx --no-install prisma migrate deploy` and the container's `npx` and `prisma` processes are absent from that list. Neither does the running API: `ps -eww -o args= | grep -c -F -f <password file>` after the deploy gives `0`.

The password comes from Prisma 7.10's CLI. In `node_modules/prisma/build/cli.js`, the check starts the engine with `["--datasource", JSON.stringify({url:e}), "cli", o]`. The long-running engine does `this.datasource&&c.push("--datasource",JSON.stringify(this.datasource))`. Prisma 7 takes the URL only from `prisma.config.ts`, and the engine has no other input for it. So nothing here works around it.

The body's `Tradeoffs` names it. Any user of the host can read it with `ps`, because `/proc` has no `hidepid`. It stays readable for as long as each engine process runs: two processes per migration, each seen in one sample 170 ms apart in this run, and longer for a longer migration.

### S3: `publish` only for `v<number>.<number>.<number>` on `main`

A first step, `The tag is v<number>.<number>.<number> on main`, comes before the build, the login and the push. It fails with `::error::the tag is not v<number>.<number>.<number>, so nothing is published` or `::error::the tagged commit is not on main, so nothing is published`. The checkout now has `fetch-depth: 0`, so `origin/main` is there for `git merge-base --is-ancestor`. The trigger stays `v*`, so a wrong tag fails visibly instead of being skipped.

Tested without pushing a tag. `infra/test/release.test.mjs` takes that step's `run:` text from `release.yml`, then runs it with `bash --noprofile --norc -eo pipefail` in a scratch git repo. That repo has a `main`, an older release commit, and a side commit that is not on `main`, with `refs/remotes/origin/main` set; `GITHUB_REF_NAME` and `GITHUB_SHA` are given as the runner gives them. The test also checks that the step comes before `docker build`, `docker login` and `docker push`.

- **Red** on the old workflow: 10/10 failing, `publish has no step named "The tag is v<number>.<number>.<number> on main"`.
- **Green:** `v1.2.3` on `main` and `v10.0.12` on an older commit of `main` pass. `vnext`, `v1.2`, `v1.2.3-rc.1`, `v1.2.3.4`, `version1.2.3` and `v1.x.3` fail, saying the form. `v1.2.3` on the side commit fails, saying it is not on `main`.

Mutants of the step:

| Mutant | Exit |
| --- | --- |
| R1 form check loosened to `^v[0-9]` | 1 (4 failing) |
| R2 ancestry check removed | 1 (1) |
| R3 step moved after `docker push` | 1 (1) |
| R4 `fetch-depth: 0` removed | 1 (1) |

The agent guard's `^v\d` is left to the coordinator's harness PR.

### S4: a hang-up or a termination restores the previous tag

`deploy.sh` traps `HUP`, `INT` and `TERM` from the start of the pull. Each runs the restore that a failed readiness runs, and says so: `deploy: <tag> was interrupted by SIG…; restoring <previous>`, then `… is restored and infra/.current still reads <previous>`. The traps become ignored once the restore starts, and once the new tag is ready, just before `infra/.current` is written. So that file only ever names the tag that was ready or the one restored. If the message cannot be written (the terminal is gone), output goes to `/dev/null`, so the restore still runs.

Red on the old script (4 failing): bash died of the signal, with exit code `null` instead of `1`. After the terminal hung up, no restore was called.
```
✖ restores the previous tag on SIGHUP to its process group, and says so
✖ restores the previous tag on SIGTERM to its process group, and says so
✖ restores the previous tag on SIGINT to its process group, and says so
✖ restores the previous tag when the terminal of the shell that runs it hangs up
```
The last test runs `deploy.sh` as a job of an interactive shell inside `script`'s pseudo-terminal, then kills `script`, which is the SSH drop's chain.

Live, with the reviewer's probe. `setsid` gave deploy.sh process group 3310335, which is not this shell's group. The probe sent SIGHUP 3 s into `up --wait`:
```
before the signal:
infra/.current=local-good
container /poke-life-rehearsal-api-1 runs ghcr.io/kanenguyen03/poke-life-api:local-bad state running health starting
readyz 503
SIGHUP to process group 3310335 at 19:28:26
deploy.sh ended 7 s after the signal
deploy: local-bad was interrupted by SIGHUP; restoring local-good
deploy: local-bad was interrupted by SIGHUP; local-good is restored and infra/.current still reads local-good
-- after:
infra/.current=local-good
container /poke-life-rehearsal-api-1 runs ghcr.io/kanenguyen03/poke-life-api:local-good state running health healthy
readyz 200
```

### N5: the order of a deploy and of a rollback

The stand-in `docker` records each call with its `API_TAG`. It can hang or fail a given call, and a failing call reads its input first. The tests pin the exact calls:
- **a real tag:** refusal (`config --environment`), `pull api`, `up -d --pull missing --wait db`, `run --rm --no-deps --pull missing api npx --no-install prisma migrate deploy`, `up -d --pull missing --wait --wait-timeout 120 api`, `up -d cloudflared`;
- **a `local-*` tag:** project `poke-life-rehearsal`, `--pull never`, no pull and no tunnel.

They also pin what `infra/.current` holds and the exit code after:
- a deploy that becomes ready;
- a failed readiness, which ends with the previous tag's `up … --wait … api` and exits 1;
- a failed restore, which exits non-zero, and the file keeps the previous tag;
- a first deploy that fails, which writes nothing;
- a failed pull or migration, which never restarts the API.

The reviewer's seven, rewritten for this script and run with `mutate.sh` (one perl substitution, then `node --test infra/test/deploy.test.mjs`, then a restore):

| Mutant | At `e2d8970` (S4's tests, before N5) | At `1c16148` |
| --- | --- | --- |
| Q13 rollback restores the failed tag | red | red (6 failing) |
| Q14 `.current` written before readiness | red | red (7) |
| Q15 no `--wait` on the new API | red | red (8) |
| Q16 migrate after the restart | **survived** | red (3) |
| Q17 `cloudflared` started for `local-*` | **survived** | red (1) |
| Q18 `local-*` pulls from the registry | red | red (8) |
| Q19 a rollback exits 0 | red | red (4) |

On `5c6c0b9`, all seven survived (the review). These mutants of S1 and S4 are red too:
- the refusal never called;
- `ANTHROPIC_API_KEY` not a secret;
- a failed `git grep` let through;
- the value printed;
- a failed `compose config` let through;
- empty values not skipped;
- `git grep` without `-F`;
- no trap on `HUP`;
- no trap on `TERM`;
- output kept on a dead terminal.

`deploy.test.mjs` (27 tests) ran 200 times in a row, from 18:52:55 to 19:16:30 at load 5-7: 200 passed, 0 failed.

### The body

- **N3:** `Tradeoffs` says a rollback restores the image, not the schema. It is safe only for a migration that follows §11.3's expand-and-contract rule. A failed migration stays half applied, and stops every later deploy until `prisma migrate resolve`.
- **N6:** Kane's list now has a spend limit on his Anthropic workspace (§9.4) in item 2, with the key. It has the production seed (`SEED_PROFILE=prod`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, §6.5, password on no command line) in item 3, after the first deploy. It has `curl -sI` of `/` and `/orders` for the two headers in item 5, after the first build.
- **N10:** `Tradeoffs` says a later `wrangler` version means reading again, at its new tag, the places of its source that design §11.3 and plan PR 21a quote.
- Size: 675 changed lines without the lockfile, over the 600 target, of which `infra/test` is 411.

### Rehearsal and suite on `1c16148`

The rehearsal ran in a clean clone of `1c16148` merged with `main` `1d84330`, with a throwaway `.env`, random secrets and no API key. Before it, `127.0.0.1:3000` was free and no network was in `10.88.0.0/16`.

| Step | Result |
| --- | --- |
| `npm run db:reset` | exit 0 |
| 1 `infra/deploy.sh local-good` | exit 0, `deploy: local-good is ready`, `/readyz` 200, `.current` `local-good` |
| 2 `infra/deploy.sh local-bad` | exit 1 after `No pending migrations to apply.`, then `restoring local-good` and `… is restored`. `.current` `local-good`, the running image id equals `local-good`'s, `/readyz` 200 |
| 3 client IP | from `10.88.0.10`: request 11 → 429, request 12 (`198.51.100.2`) → 400. From the host with `198.51.100.1`: 10 × 400, then 429 |
| S4 probe | as above |
| 4 teardown | `down --volumes`, `image rm` of both tags. `poke-life-rehearsal-api-1`, `poke-life-rehearsal-db-1`, `pr21a-rehearsal-client`, `poke-life-rehearsal_default`, `poke-life-rehearsal_pgdata`, `…:local-good` and `…:local-bad` each answer "No such …"; nothing on `:3000`; no network in `10.88.0.0/24` |

Then, in the same clone, each of these exited 0: lint, typecheck, `npm test`, build, lint after the build, `test:int` (32 files, 341 tests) and `node --test infra/test/` (37). e2e was not run here, because this round changes no app code; CI runs it.

### CI on 1c16148

All 24 jobs succeed: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. `publish` (tag only) and CodeRabbit were skipped. `secret-scan` shows `completed` and `success`.

In `Release` run 51421547761, `deploy-script` ran `infra/test` on `ubuntu-latest` with its own `docker compose`. All 37 tests passed, the compose-backed S1 forms and the pseudo-terminal hang-up included, and `image` built on `ubuntu-24.04-arm`.

