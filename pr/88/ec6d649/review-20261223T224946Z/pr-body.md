## Why
Plan PR 21a (design §11.3, ADR 0011, 0012): the repository gets what a deploy needs, and deploys nothing.

## What changed
- `apps/api/Dockerfile` and `.github/workflows/release.yml`, with three new jobs. `image` builds the arm64 image on `ubuntu-24.04-arm` on a PR, without pushing. `publish` builds and pushes `ghcr.io/kanenguyen03/poke-life-api:<tag>` for a `v<number>.<number>.<number>` tag whose commit is on `main`; any other `v*` tag fails, saying why, before it logs in. `deploy-script` runs `infra/test` and `compose config`. Whether any becomes a required check is Kane's call.
- `infra/compose.prod.yml`: `db` (1 GB), `api` (512 MB, `TRUSTED_PROXY_IPS=10.88.0.10`, `127.0.0.1:3000`, a `/readyz` healthcheck) and `cloudflared` (128 MB) at `10.88.0.10` on `10.88.0.0/24`. The `.env` supplies `ANTHROPIC_API_KEY` and `AI_MONTHLY_BUDGET_USD`. `infra/cloudflared/config.yml` maps `poke-api.kanenguyen.com` → `http://api:3000`.
- `infra/deploy.sh <tag>`: pull, migrate in a one-off container, `up --wait`. A failed readiness, or one hang-up, interrupt or termination, restores the tag in `infra/.current`, which only a ready deploy rewrites; a second interrupt or termination during that restore stops it (`Tradeoffs`). `local-*` uses project `poke-life-rehearsal`, pulls nothing and leaves `cloudflared` off. Before anything is pulled or started, it refuses a secret whose value, as `compose config` resolves it, is in a tracked file (`git grep -F`, value on stdin), naming the variable, never the value: `JWT_SECRET`, `POSTGRES_PASSWORD`, `TUNNEL_TOKEN`, `ANTHROPIC_API_KEY` (§11.3, §6.1).
- `wrangler.jsonc` with §11.3's values and `send_metrics: false`. `wrangler` `4.170.0` (exact) is a root dev dependency, and the root override `"miniflare": { "ws": "8.23.1" }` pins the `ws` it brings. `apps/web/public/_headers` holds the two `/*` headers.

## Scope
- `apps/web/public/_headers`: named by the plan's Change, outside its "May touch" list.
- `.github/workflows/test-logs.yml`: one line adds `Release` to the workflows it archives. `qa-scripts` (N10) fails while any workflow that runs on PRs is missing from that list.

## Tradeoffs
- The image keeps dev dependencies (1.53 GB). Migrate runs from the image, and `prisma` is a devDependency of `apps/api`, whose `package.json` is outside this section.
- The override runs `miniflare` on `ws` 8.23.1, not the exact 8.21.0 it pins (3 high, GHSA-37g9-w4hg-h9qr, first patched 8.23.0). 8.23.1 is what the tree already holds, so the lockfile keeps one `ws`, and `npm audit` is back to `main`'s 1 low (`minimatch`).
- Prisma 7.10's migrate starts its schema engine with `--datasource {"url":"postgresql://poke:<POSTGRES_PASSWORD>@db:5432/poke"}`, and Prisma has no other way in. While it runs, any user of the host can read the password with `ps`, as `/proc` has no `hidepid`. In the rehearsal that was two engine processes, each seen in one sample (samples are 170 ms apart); a longer migration keeps it there longer.
- A rollback restores the image, not the schema: the old image runs on what the new one migrated, which is safe only for a migration that follows §11.3's expand-and-contract rule. A failed migration stays half applied, and stops every later deploy until `prisma migrate resolve`.
- A later `wrangler` version means reading again, at its new tag, the places of its source that design §11.3 and plan PR 21a quote.
- A second interrupt or termination while the restore runs stops it ([QA S6](https://github.com/KaneNguyen03/poke-life/pull/88#pullrequestreview-6487336208)): bash ignores the signal, but the restore's `compose` takes it. The unready tag then keeps running, `/readyz` answers 503, and `infra/.current` still names the previous tag. A second hang-up is survived. Plan PR 21b closes this limit.
- Size: 696 changed lines without the lockfile, over the 600 target: `infra/test` is 432 of them, 391 from the review's fixes and the order tests.

## Blast Radius
Merging deploys nothing. For the first real deploy, Kane does all of these, and no agent does:
1. The DNS move (§11.3 steps 1-6). Then a tunnel with public hostname `poke-api.kanenguyen.com` → `http://api:3000`, and its token.
2. A production `infra/.env` with `JWT_SECRET` (`openssl rand -base64 48`), `POSTGRES_PASSWORD` (`openssl rand -hex 32`), `TUNNEL_TOKEN`, his own `ANTHROPIC_API_KEY`, with a spend limit on his Anthropic workspace (§9.4), and `AI_MONTHLY_BUDGET_USD=5`.
3. The first `v<number>.<number>.<number>` tag on `main`. Then he makes the GHCR package public and runs `infra/deploy.sh <tag>` on the host. Then the production seed (`SEED_PROFILE=prod`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, §6.5), with the password on no command line: nothing else seeds production.
4. After the public `/readyz` answers 200: the Worker `poke-life-web` and its Workers Builds settings (§11.3), `VITE_API_ORIGIN` included.
5. **His first build's log must show Node 26 and npm 11.20.0.** If it shows any other version, the coordinator proposes a fix before the next merge (perhaps `NODE_VERSION`). Then `curl -sI` of `/` and `/orders` on the live web must show the two `_headers` lines.

## Verification
The commands, output and log links are in the verification comments. The rehearsal ran in a clean clone of the head, with a throwaway `.env`, random secrets and no API key.
- Good deploy: `local-good` gives `/readyz` 200, and `.current` reads `local-good`. **Pass.**
- Rollback: `local-bad` exits 1 after migrate ran. `.current` still reads `local-good`, `docker inspect` shows `local-good`, and `/readyz` gives 200. **Pass.** A SIGHUP to the deploy's process group during the wait (the reviewer's probe) restores `local-good` too, and says so. **Pass.**
- Client IP: from `10.88.0.10`, request 11 got 429 and request 12 (`198.51.100.2`) got 400. From the host the same header was ignored: 10 × 400, then 429. **Pass.**
- Teardown: no container, network, volume or image of the rehearsal is left, each checked by its exact name. **Pass.**
- Exit 0 for each of: the Wrangler dry run (no Cloudflare credentials), `cmp` of the source and built `_headers`, `compose config`, lint, typecheck, test, build, lint after the build and `test:int`; e2e runs in CI, as this round changes no app code. `infra/test` passes 38/38; each new test of QA S1, S3, S4 and S5 was red before its fix, and 200 runs of `deploy.test.mjs` in a row had no failure.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

