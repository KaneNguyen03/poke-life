# Review 6484480026 on #88

- Reviewed commit: `5c6c0b986af5a3a0444654c29946b7c9c0db60bf`
- Submitted: 2026-12-23T18:07:42Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6484480026

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5c6c0b986af5a3a0444654c29946b7c9c0db60bf, run in a scratch clone on codebox (the host the stack will run on), merged with `main` `1d84330` (head not behind, merge tree `53b46200` = head tree).

**Verdict: pass with conditions.** Every CI job is green, the full suite passes, and the plan's four live steps pass as written. But four things fall in the hold list:
- the published-secret refusal misses two `.env` forms that compose reads as the published value;
- the migration puts `POSTGRES_PASSWORD` on a command line that every user of the host can read;
- `publish` fires on `v`-tags the agent guard lets through, from any commit;
- an SSH drop during the readiness wait leaves the site down with no rollback and no message.

Logs (redacted, with every probe script): [review-20261223T180355Z](https://github.com/KaneNguyen03/poke-life/tree/7e5e0c301336c5b72ea05a90184c8763460a411a/pr/88/5c6c0b9/review-20261223T180355Z). Below, `logs/x` means a file in that folder.

## What I ran

Every command ran with every `ANTHROPIC_*` variable removed (`env -u`). No `CLOUDFLARE_*` or `CF_*` variable was set, and there was no Wrangler login file. Nothing was tagged, pushed to a registry or sent to Cloudflare.

| Check | Command | Result |
| --- | --- | --- |
| install | `npm ci` | exit 0, 583 packages (`logs/01-npm-ci.txt`) |
| lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| unit | `npm test` | exit 0: config 99, contracts 11, domain 204, api 18 + 135, web 629 |
| build, lint after | `npm run build`, `npm run lint` | exit 0, exit 0 |
| integration | `npm run test:int -w @poke-life/api` (after `npm run db:reset`) | exit 0, 32 files, 341 tests |
| e2e | `npm run test:e2e` | exit 0, 27 passed |
| infra | `node --test infra/test/` | 11/11 |
| compose | `scripts/docker.sh compose -f infra/compose.prod.yml config` | exit 0; warns that `POSTGRES_PASSWORD`, `JWT_SECRET` and `TUNNEL_TOKEN` are unset |
| headers | `cmp apps/web/public/_headers apps/web/dist/_headers` | exit 0: `/*` plus exactly the two lines |
| dry run | `npx --no-install wrangler deploy --dry-run` | exit 0, `wrangler 4.170.0`, `Read 65 files`, `No bindings found.`, `--dry-run: exiting now.` |
| guards | `guards.test.mjs`, `plan-scope.mjs --pr 88`, `pr-title.mjs`, `harness-change.mjs` | 94/94. `Route: plan PR 21a`, `12 changed, 2 outside the section`, both explained. Title ok. `harness`: `release.yml`, `test-logs.yml` |
| hygiene | gitleaks on `origin/main..HEAD`; tracked `.env`; merge commits; `npm ls --all` | no leaks (5 commits); 0 tracked; 0 merges; exit 0 |
| audit | `npm audit` / `--omit=dev` on `main`, `616ec94`, head | `main`: 1 low / 1 low. `616ec94`: 1 low + 3 high (`ws`, `miniflare`, `wrangler`) / 1 low. head: 1 low / 1 low (`minimatch`) |
| CI on the head | `gh pr checks 88` | all 24 pass, `deploy-script` and `image` (`Image: ubuntu-24.04-arm`, `naming to docker.io/library/poke-life-api:pr-88`, no login or push) included. `publish` skipped. CodeRabbit skipped (rate-limited, no review of this head) |

**Breaks of the checks this PR touches** (each reverted):
- `deploy-script` goes red on a mutant of `deploy.sh` (Q1-Q7, Q9-Q11 below) and on a broken compose file: `yaml: line 49: did not find expected ',' or ']'`, exit 1.
- `image` goes red on a Dockerfile whose `COPY` names a missing folder: `"/apps/api-missing": not found`, exit 1.
- `qa-scripts` N10 prints `missing: Release` once the new line is removed from `test-logs.yml`.

**Mutants of `infra/deploy.sh`**, each run with `node --test infra/test/` (`logs/08-mutants.txt`):

| Killed | Survived |
| --- | --- |
| Q1 check never called; Q2 `ANTHROPIC_API_KEY` dropped; Q3 a `git grep` error lets it through; Q4 value printed; Q5 environment ignored; Q6 empty values searched; Q7 first assignment wins; Q9 trailing space kept; Q10 `export` not recognised; Q11 quotes kept | Q8 no spaces around `=`; Q12 `grep` without `-F`; Q13 rollback restores the failed tag; Q14 `.current` written before readiness; Q15 no `--wait`; Q16 migrate after the restart; Q17 `cloudflared` started for `local-*`; Q18 `local-*` pulls; Q19 a failed rollback exits 0 |

Live step 2's pass conditions catch Q13, Q14, Q15 and Q19. Nothing catches Q16 to Q18 (N5).

### The plan's live scenario (`logs/live/`)

Before step 1: nothing listened on `:3000`, no Docker network was in `10.88.0.0/16`, and nothing of a rehearsal was left. Then `npm run db:reset` exited 0. The image was built from a `git archive` of the head, as CI builds it. The throwaway `infra/.env` held a random `JWT_SECRET` (base64 48), `POSTGRES_PASSWORD` (hex 32), a dummy `TUNNEL_TOKEN` and `AI_MONTHLY_BUDGET_USD=5`, and no API key. `cloudflared` never started.

| Step | Condition | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 1 | `infra/deploy.sh local-good` | exit 0 | exit 0, `deploy: local-good is ready` | pass |
| 1 | `curl 127.0.0.1:3000/api/v1/readyz` | 200 | `{"status":"ok"}` 200 | pass |
| 1 | `infra/.current` | `local-good` | `local-good` | pass |
| 2 | `infra/deploy.sh local-bad` | non-zero, migrate ran | exit 1, `No pending migrations to apply.`, `container poke-life-rehearsal-api-1 is unhealthy`, `restoring local-good` | pass |
| 2 | `infra/.current` | `local-good` | `local-good` | pass |
| 2 | `docker inspect` of the API | `local-good` image | `…:local-good sha256:7407f471…` (= `local-good`; `local-bad` is `sha256:06af3336…`), healthy | pass |
| 2 | `/readyz` | 200 | 200 | pass |
| 3 | 11 sign-ins from `10.88.0.10`, `CF-Connecting-IP: 198.51.100.1` | 11th 429 | `400 ×10, 429` | pass |
| 3 | 12th from `10.88.0.10`, `198.51.100.2` | not 429 | 400 | pass |
| 3 | 11 from the host to `127.0.0.1:3000`, same header | gateway's bucket | `400 ×10, 429` (the `198.51.100.1` bucket was already full) | pass |
| 4 | teardown | nothing left | gone, each by name: containers `poke-life-rehearsal-api-1`, `poke-life-rehearsal-db-1`, `pr88-qa-client-10`, `pr88-qa-client-20`, `pr88-qa-client-bridge`; network `poke-life-rehearsal_default`; volume `poke-life-rehearsal_pgdata`; images `ghcr.io/kanenguyen03/poke-life-api:local-good`, `:local-bad`, `:local-badmigrate`. No listener on `:3000`, no network in `10.88.0.0/16` | pass |

Beyond the plan (`logs/live/08-step3-extra-probes.txt`):
- From the host to the API's container address, with `198.51.100.2`: 429, the gateway's bucket, so the header was ignored.
- From another container on the compose network at `10.88.0.20`, with the full `198.51.100.1`: 400, then its own bucket ran out at the 11th request.
- From a container on the default bridge, to the API's address, to the gateway's `:3000`, and to the db's `:5432`: timeout, `EHOSTUNREACH`, timeout.
- To the host's other address: `:3000` and `:5432` both `ECONNREFUSED`. `ss` shows only `127.0.0.1:3000`. The db publishes nothing.
- From the host itself, the db's container address answers on `:5432` (password authentication). That matters for S2.

### What `deploy.sh` does when something fails (`logs/live/09`-`15`)

| Case | Site | Database | `infra/.current` | Exit and message |
| --- | --- | --- | --- | --- |
| Pull fails (shown with a missing `local-missing` image) | old API keeps serving | untouched | unchanged | 1, the daemon's `No such image` only |
| Migration fails half way | old API keeps serving | DDL partly applied, P3018, failed row in `_prisma_migrations`. Every later deploy, the good tag's included, stops at P3009 until `prisma migrate resolve` | unchanged | 1, Prisma's error, no `deploy:` line |
| Migrated, never ready (step 2) | down about 70 s, then the previous tag | stays migrated: the old image runs on the new schema | unchanged | 1, `restoring …`, `… is restored` |
| Same on the first deploy ever | down: `local-bad` left running unhealthy, readyz 503 | migrated | not written | 1, `infra/.current names no tag to restore` |
| Ctrl-C during the wait | compose exits, so the script rolls back: restored | migrated | unchanged | 1, both messages |
| SIGHUP (SSH drop) during the wait | down: `local-bad`, readyz 503, still 503 40 s later | migrated | `local-good`, which is not running | **no message**, ends 1 s after the signal |
| Two runs at once (`local-bad`, then `local-good` 15 s later) | ended on `local-good` this time. There is no lock, so other timings differ | migrate is serialised by Prisma's lock | written by whichever wait succeeds last | 1 and 0 |
| The restore itself fails (from the code) | down | migrated | names the previous tag | compose's code after `restoring …` |

Design §11.3 says the old image on the new schema is safe only under expand/contract. Neither the script's message nor the body says so (N3). The script itself prints and passes no secret:
- no `set -x`;
- messages name variables only;
- a value reaches `git grep` only on stdin (`printf` is a builtin);
- it never runs `compose config`.

The migration it starts does put one on a command line (S2).

## Blockers

None.

## Should fix

**S1. The refusal reads `infra/.env` differently from compose, and two forms pass with the published value.** The cause is `infra/deploy.sh:33`, where the name must be followed by `=`, and `:37`-`:41`, where quote stripping fails when a comment follows. Results (`logs/06-refusal-probe.txt`; compose's value compared in a script, never printed):

| Form | `deploy.sh` | compose's `JWT_SECRET` |
| --- | --- | --- |
| `JWT_SECRET: <value>` | passed | the published value |
| `JWT_SECRET="<value>" # note` | passed | the published value |
| `A1=<first half>`, `A2=<second half>`, `JWT_SECRET=${A1}${A2}` | passed | the published value |

Refused, as compose reads them:
- plain, double or single quotes;
- spaces around `=`;
- trailing space;
- CRLF, with and without quotes;
- `export`;
- a 32-character part of the value;
- the published value as the last of two lines.

Passed, where compose's value is not the published one: published then random, published plus a suffix, a space inside quotes, a value split over two lines. Empty and missing pass, and compose blanks them.

Each of the four names is red with the published value and green with a random one, naming the variable and never the value. Fix: let compose resolve the values, and pipe each straight into `git grep -q -F -f -` without echoing it. For example, `compose config --format json` fed to a `node -e` that writes the four values to `git grep`'s stdin. Then add the two forms to `infra/test`.

**S2. During the migration, `POSTGRES_PASSWORD` sits on a command line that every user of this host can read.** `infra/deploy.sh:69` runs `prisma migrate deploy`. Prisma 7.10 starts its schema engine with the database URL as an argument. A `ps` sampler during step 1 caught it (`logs/live/02b-ps-check.txt`, value redacted here):

```
/app/node_modules/@prisma/engines/schema-engine-linux-arm64-openssl-3.0.x --datasource {"url":"postgresql://poke:<POSTGRES_PASSWORD value>@db:5432/poke"} cli can-connect-to-database
```

`/proc` on this host has no `hidepid` (`rw,nosuid,nodev,noexec,relatime`), and the host has two login users. From the host, the db's compose address answers on `:5432` (above), so anyone who catches the line can connect. Agents on this host sample and save `ps` output. Fix, in order of preference:
- a way for Prisma 7.10's migrate to get the URL that is not an argument, if there is one (that touches `apps/api/prisma.config.ts`, which needs a `## Scope` line);
- or Kane mounts `/proc` with `hidepid=2`.

Either way, the body's list for Kane says it.

**S3. `publish` runs for `v`-tags the agent guard lets through, and from any commit.** The trigger is `release.yml:6` (`tags: ['v*']`), the job is `:41`. The guard refuses `^v\d` and `refs/tags/v…` only (`.claude/hooks/guard.mjs:42`). Fed to `judge()` (`logs/guard-probe.txt`):
- `git push origin vnext`, `git tag vnext && git push origin vnext` and `git push origin tag vnext` are `allowed`;
- `git push origin v1.0.0`, `--follow-tags`, `HEAD:refs/tags/v2`, `gh release create` and a `gh api …/git/refs` write are refused.

GitHub's `v*` matches `vnext`, so an agent can make the workflow push `ghcr.io/kanenguyen03/poke-life-api:vnext`. Nothing checks that the tag's commit is on `main` (design §11.3: "released from a tag on `main`"). Fix:
- `tags: ['v[0-9]*']`, which matches the guard;
- a step in `publish` that fails unless `git merge-base --is-ancestor "$GITHUB_SHA" origin/main` (with `fetch-depth: 0`).

A tag ruleset is a repository setting, Kane's call. Nothing is deployed by a publish, since Kane runs `deploy.sh`.

**S4. An SSH drop during the wait leaves the site down, says nothing, and leaves `.current` naming a tag that is not running.** The script has no `trap` (`infra/deploy.sh:71`). Kane runs it over SSH on this host. I ran `setsid infra/deploy.sh local-bad` and sent SIGHUP to its group during `up --wait`. Bash ended in 1 s, with no rollback and no `deploy:` line (`logs/live/14-E3b-sighup.txt`):
- right after: `.current=local-good running=local-bad … readyz=503`;
- 40 s later: still the same.

Fix: `trap '' HUP` near the top (compose inherits the ignored signal, so the run finishes and rolls back), or a trap that restores `$previous`. Ctrl-C already rolls back by luck: compose exits, and the `if` takes it as a failure.

## Notes

**N1. Item 3 of the author's list, the image's dev dependencies.** The reason is half true. `prisma` is an `apps/api` devDependency, and the `prod` seed (`apps/api/prisma/seed.ts`) runs through `@swc-node/register`, also a dev dependency. But neither needs the root's or the web's dev tooling, and the Dockerfile, which is in scope, could drop it. Figures (`logs/29-image-inspect.txt`):
- 1.53 GB in all, of which a 917 MB `COPY /app` layer;
- the API's production tree is about 431 MB;
- dev-only code is about 446 MB, including `wrangler`'s tree at about 258 MB (`workerd`, the Cloudflare SDK, `miniflare`, `sharp`, `esbuild`), plus TypeScript, Prettier, `playwright-core` and Vite.

Each release pulls a new ~0.9 GB layer. Rollback keeps the old one, and nothing prunes: 18 GB are free today. The container holds a Workers runtime and dev tools it never runs. None of this breaks a deploy. I would do it in a Dockerfile-only follow-up before the first real deploy: production deps, plus `prisma` and `@prisma/*` copied from the build stage, plus a way to seed. 21b cannot take it unless it names the Dockerfile under `## Scope`.

**N2.** A failed migration leaves its DDL half applied (`qa_probe_partial` stayed), and blocks every later deploy, rollback included, until `prisma migrate resolve` (`logs/live/10-E2-failed-migration.txt`). 21b's runbook should carry this.

**N3.** After a rollback, the old image runs on the new schema. Design §11.3 makes that safe only under expand/contract. `deploy.sh:81` says `… is restored` and nothing about the schema, and the body is silent too. 21b's runbook should say it.

**N4.** No lock, so two runs race (table above). `infra/.current` is not in `.gitignore`: `git status` shows `?? infra/.current` after a deploy. The same file serves `local-*` rehearsals and real deploys in one checkout. A rehearsal in Kane's checkout would make a failed real deploy try to restore `local-good`.

**N5.** Rollback order, `--wait` and the `local-*` switches have no automated test: Q13 to Q19 survive `infra/test`. The live step pins Q13, Q14, Q15 and Q19. Nothing pins Q16 (migrate after the restart), Q17 or Q18.

**N6. Kane's list for the first deploy** (body, Blast Radius): the order fits §11.3, and the Node 26 / npm 11.20.0 line is there. Missing:
- the `prod` seed (`SEED_PROFILE=prod`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`; design §6.5, plan PR 3). Nothing seeds production, so the first deploy has no catalog, no seed sandbox and no real admin. The way to run it should keep `ADMIN_PASSWORD` off a command line.
- the `curl -sI` header check after the first deploy (21a Verification, for 21b's runbook);
- the Anthropic workspace spend limit (§9.4).

Also, a missing `TUNNEL_TOKEN` gives `deploy: … is ready` while `cloudflared` crash-loops, because `compose.prod.yml:55` uses `${TUNNEL_TOKEN}`, not `${TUNNEL_TOKEN:?}`.

**N7.** Actions are pinned by major tag (`actions/checkout@v5`), as everywhere on `main`, not by commit. `publish` (`release.yml:50`) is the only job with `packages: write`, so a moved tag would run there with a registry write. The permissions themselves are minimal: `contents: read` at the top, `packages: write` only in `publish`. There is no `pull_request_target`, and a fork's pull request cannot reach `publish`.

**N8.** `AI_MONTHLY_BUDGET_USD: ${AI_MONTHLY_BUDGET_USD:-}` (`compose.prod.yml:32`) has no default of 5. Unset, the API logs `ai_fallback_only` and spends nothing, which is the safe direction. The body's step 2 sets 5 (decision 23). No key value is anywhere in the repository.

**N9.** The subnet has no `ip_range` (`compose.prod.yml:68`). While `cloudflared` is stopped, a dynamically addressed container (a recreated API, a migrate run) can be given `10.88.0.10`. `ip_range: 10.88.0.128/25` keeps them away from it.

**N10. CodeRabbit** did not review this head (rate limit). Its pre-merge check "Technical Debt Is Declared" warns that the body does not name the Wrangler re-read duty (`package.json:42`, `docs/architecture.md` debt register). Valid, and a body line fixes it.

## The author's departures

1. `apps/web/public/_headers` is outside "May touch". The plan's Change names it and tells the body to list it under `## Scope`, which the body does. Fine.
2. The `test-logs.yml` line: true. Without it, N10 prints `missing: Release`; with it, `none`. It is all N10 needs. `test-logs` runs from `main` (`workflow_run`), so it takes effect at merge, and `archive-ci-run.sh` handles tag runs too.
3. Dev dependencies in the image: N1.
4. The `ws` override is the nested `"miniflare": { "ws": "8.23.1" }` (`package.json:49`), the form of the existing `engine.io-client` entry:
   - the lockfile has one `ws`, `node_modules/ws` 8.23.1, and `miniflare` keeps its declared `8.21.0` under the override;
   - `npm ls ws` exits 0;
   - the lockfile against `main`: 112 entries added, 0 removed, only the root changed;
   - `wrangler` is exactly `4.170.0` in `package.json` and the lockfile;
   - the audits are in the table above.
5. Size: 366 changed lines without the lockfile (365 + / 1 −), as the body says (the brief's 363 is off by 3), under the plan's 600.

## The web

- `wrangler.jsonc` has §11.3's values: `name`, `compatibility_date`, no `main`, `assets.directory`, `not_found_handling` (SPA), the custom-domain route, `workers_dev: false`, `preview_urls: false` and `send_metrics: false`.
- With the two headers sent by a static server of my own (SPA fallback included), the web was built with `VITE_API_ORIGIN` pointing cross-origin at a dev API, as in production. I looked at `/`, `/build`, `/orders`, the demo, and `/admin` with its orders, catalog, stats and chat pages.
- **0 CSP violations** and 0 CSP console messages. Every `<img>` loaded: 11/11 on the menu, 6/6 in the builder, 10/10 in the catalog. The 6 aborted requests were `srcset` variants. 23 and 42 icon masks are all `data:` URLs, the cart link's `icon-bag` included, and the screenshots show them (`logs/32-csp-probe.txt`, `logs/33-icons.txt`).
- The demo and the admin view worked under `Referrer-Policy: no-referrer`.

## Not verified

- Anything on Cloudflare or GHCR:
  - the real tunnel, including whether a dashboard-managed tunnel ignores `infra/cloudflared/config.yml`'s ingress;
  - `publish` on a real tag;
  - the deployed headers;
  - the compressed pull size.
- The table's last row (a failing restore) and other orderings of two runs at once: read from the code, not run.
- What an unseeded production API shows (N6).
- The build cache of my image builds is left in Docker's shared builder cache. Pruning it would touch other users' cache.

```json
{
  "verdict": "pass with conditions",
  "commit": "5c6c0b986af5a3a0444654c29946b7c9c0db60bf",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the published-secret refusal misses `KEY: value` and `\"value\" # comment`, which compose reads as the published value",
      "evidence": [
        { "file": "infra/deploy.sh", "line": 33 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/7e5e0c301336c5b72ea05a90184c8763460a411a/pr/88/5c6c0b9/review-20261223T180355Z/06-refusal-probe.txt"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "POSTGRES_PASSWORD is on the schema engine's command line, readable by every user of the host, during migrate",
      "evidence": [
        { "file": "infra/deploy.sh", "line": 69 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/7e5e0c301336c5b72ea05a90184c8763460a411a/pr/88/5c6c0b9/review-20261223T180355Z/live/02b-ps-check.txt"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "publish fires on v-tags the agent guard allows (vnext) and from commits not on main",
      "evidence": [
        { "file": ".github/workflows/release.yml", "line": 6 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/7e5e0c301336c5b72ea05a90184c8763460a411a/pr/88/5c6c0b9/review-20261223T180355Z/guard-probe.txt"
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "SIGHUP during the readiness wait leaves the unready image running, no rollback, no message, .current naming another tag",
      "evidence": [
        { "file": "infra/deploy.sh", "line": 71 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/blob/7e5e0c301336c5b72ea05a90184c8763460a411a/pr/88/5c6c0b9/review-20261223T180355Z/live/14-E3b-sighup.txt"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the image keeps about 446 MB of dev-only code, wrangler's tree included",
      "evidence": [{ "file": "apps/api/Dockerfile", "line": 13 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "a failed migration is half applied and blocks later deploys until prisma migrate resolve",
      "evidence": [{ "file": "infra/deploy.sh", "line": 69 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "after a rollback the old image runs on the new schema; neither the message nor the body says so",
      "evidence": [{ "file": "infra/deploy.sh", "line": 81 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "no lock against two runs; infra/.current is not ignored and is shared with rehearsals",
      "evidence": [{ "file": "infra/deploy.sh", "line": 10 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "rollback order and local switches have no automated test (Q13-Q19 survive infra/test)",
      "evidence": [{ "file": "infra/test/deploy.test.mjs", "line": 58 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "Kane's list lacks the prod seed, the header check and the workspace spend limit; a missing TUNNEL_TOKEN still reads as ready",
      "evidence": [{ "file": "infra/compose.prod.yml", "line": 55 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "actions pinned by major tag, not commit, in the job with packages: write",
      "evidence": [{ "file": ".github/workflows/release.yml", "line": 50 }]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "AI_MONTHLY_BUDGET_USD has no default of 5 in compose (unset means fallback only)",
      "evidence": [{ "file": "infra/compose.prod.yml", "line": 32 }]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "no ip_range keeps dynamic addresses away from 10.88.0.10",
      "evidence": [{ "file": "infra/compose.prod.yml", "line": 68 }]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "CodeRabbit pre-merge check: the body does not name the wrangler re-read duty",
      "evidence": [{ "file": "package.json", "line": 42 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope: Route plan PR 21a, 12 changed, 2 outside the section, both explained in ## Scope (_headers named by the plan's Change; test-logs.yml needed by qa-scripts N10)"
    },
    "tests_added": {
      "result": "pass",
      "reason": "infra/test/deploy.test.mjs adds 11 tests for the refusal; the plan's unit checks run as the new image and deploy-script jobs; rollback is verified by the plan's live step 2 (N5 lists what no test pins)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's verification comment lists 7 mutants of deploy.sh, each turning infra/test red (exit 1); my run kills 10 of 12 refusal mutants"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the added-line grep finds only a shebang, URLs, a /* path rule, a parameter expansion and test strings; no comment in the Dockerfile, YAML, shell or JSONC"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks: 5 commits, no leaks; no tracked .env; the diff holds no copy of the published JWT_SECRET; image history has no secret, ARG or .env, and runs as node (S2 is a runtime process-list exposure, not a committed secret)"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "steps 1-4 run on this host as the plan writes them: readyz 200 and .current local-good; local-bad exits 1, local-good restored and running; 400x10 then 429, 198.51.100.2 got 400, host requests in the gateway's bucket; teardown left nothing, each name checked"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "a plan pull request, not a fix: plan-scope prints Route: plan PR 21a"
    }
  }
}
```

Verdict: pass with conditions

