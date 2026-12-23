## Why

Plan PR 21a (design §11.3, ADR 0011, 0012): the repository gets what a deploy needs, and deploys nothing.

## What changed

- `apps/api/Dockerfile` and `.github/workflows/release.yml`, with three new jobs. `image` builds the arm64 image on `ubuntu-24.04-arm` on a PR, without pushing. `publish` builds and pushes `ghcr.io/kanenguyen03/poke-life-api:<tag>` on a `v*` tag. `deploy-script` runs `infra/test` and `compose config`. Whether any becomes a required check is Kane's call.
- `infra/compose.prod.yml`: `db` (1 GB), `api` (512 MB, `TRUSTED_PROXY_IPS=10.88.0.10`, `127.0.0.1:3000`, a `/readyz` healthcheck) and `cloudflared` (128 MB) at `10.88.0.10` on `10.88.0.0/24`. The `.env` supplies `ANTHROPIC_API_KEY` and `AI_MONTHLY_BUDGET_USD`. `infra/cloudflared/config.yml` maps `poke-api.kanenguyen.com` → `http://api:3000`.
- `infra/deploy.sh <tag>`: pull, migrate in a one-off container, `up --wait`. On failure it restores the tag in `infra/.current`. `local-*` uses project `poke-life-rehearsal`, pulls nothing and leaves `cloudflared` off. Before anything is pulled or started, it refuses a secret whose value is in a tracked file (`git grep -F`, value on stdin). It names the variable, never the value. The secrets are the four the stack takes (§11.3, §6.1): `JWT_SECRET`, `POSTGRES_PASSWORD`, `TUNNEL_TOKEN` and `ANTHROPIC_API_KEY`.
- `wrangler.jsonc` with §11.3's values and `send_metrics: false`. `wrangler` `4.170.0` (exact) is a root dev dependency, and the root override `"miniflare": { "ws": "8.23.1" }` pins the `ws` it brings. `apps/web/public/_headers` holds the two `/*` headers.

## Scope
- `apps/web/public/_headers`: named by the plan's Change, outside its "May touch" list.
- `.github/workflows/test-logs.yml`: one line adds `Release` to the workflows it archives. `qa-scripts` (N10) fails while any workflow that runs on PRs is missing from that list.

## Tradeoffs

- The image keeps dev dependencies (1.53 GB). Migrate runs from the image, and `prisma` is a devDependency of `apps/api`, whose `package.json` is outside this section.
- The override runs `miniflare` on `ws` 8.23.1, not the exact 8.21.0 it pins (3 high, GHSA-37g9-w4hg-h9qr, first patched 8.23.0). 8.23.1 is what the tree already holds, so the lockfile keeps one `ws`, and `npm audit` is back to `main`'s 1 low (`minimatch`).
- Size: 366 changed lines without the lockfile. The plan expected over 600 for the Dockerfile, compose and script, but they came out shorter.

## Blast Radius

Merging deploys nothing. For the first real deploy, Kane does all of these, and no agent does:
1. The DNS move (§11.3 steps 1-6). Then a tunnel with public hostname `poke-api.kanenguyen.com` → `http://api:3000`, and its token.
2. A production `infra/.env` with `JWT_SECRET` (`openssl rand -base64 48`), `POSTGRES_PASSWORD` (`openssl rand -hex 32`), `TUNNEL_TOKEN`, his own `ANTHROPIC_API_KEY` and `AI_MONTHLY_BUDGET_USD=5`.
3. The first `v*` tag on `main`. Then he makes the GHCR package public and runs `infra/deploy.sh <tag>` on the host.
4. After the public `/readyz` answers 200: the Worker `poke-life-web` and its Workers Builds settings (§11.3), `VITE_API_ORIGIN` included.
5. **His first build's log must show Node 26 and npm 11.20.0.** If it shows any other version, the coordinator proposes a fix before the next merge (perhaps `NODE_VERSION`).

## Verification

The commands, output and log links are in the verification comment. The rehearsal ran in a clean clone of the head, with a throwaway `.env`, random secrets and no API key.
- Good deploy: `local-good` gives `/readyz` 200, and `.current` reads `local-good`. **Pass.**
- Rollback: `local-bad` exits 1 after migrate ran. `.current` still reads `local-good`, `docker inspect` shows `local-good`, and `/readyz` gives 200. **Pass.**
- Client IP: from `10.88.0.10`, request 11 got 429 and request 12 (`198.51.100.2`) got 400. From the host the same header was ignored: 10 × 400, then 429. **Pass.**
- Teardown: no container, network, volume or image of the rehearsal is left, each checked by its exact name. **Pass.**
- Exit 0 for each of: the Wrangler dry run (no Cloudflare credentials), `cmp` of the source and built `_headers`, `compose config`, lint, typecheck, test, build, lint after the build, `test:int` (341) and e2e (27). `infra/test` passes 11/11: red with the published value, green with a random one. All 7 mutants went red. The guards' self-test, `plan-scope` and `pr-title` pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

