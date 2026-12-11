## Verification for `e61ffef` (Cloudflare Workers, and a deploy on every merge)

This replaces the Pages evidence in the earlier comment, which was for `815baf3`. Entries 18 and 19, the header and the browser floor are unchanged.

### Design §11.3 "Web": each property and its source

Every page was read on 2026-12-11. The date in brackets is the page's own `dateModified`; all links are under `https://developers.cloudflare.com/workers/`.

| Property | Kept in | Statement | Source |
|---|---|---|---|
| Assets directory | `wrangler.jsonc` | `assets.directory: "./apps/web/dist"`; no `main` for an assets-only Worker | [wrangler/configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) (12-08) |
| Client-side routes on a hard reload | `wrangler.jsonc` | `not_found_handling: "single-page-application"` serves `/index.html` with 200 for a request that matches no file | [static-assets/routing/single-page-application](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) (10-12) |
| Custom domain and certificate | `wrangler.jsonc` | `routes: [{ pattern: "poke.kanenguyen.com", custom_domain: true }]`. Cloudflare creates the DNS record and issues the certificate. Not possible on a hostname that already has a CNAME | [configuration/routing/custom-domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) (11-12) |
| `workers.dev` address and preview URLs off | `wrangler.jsonc` | `workers_dev: false`, `preview_urls: false` | [wrangler/configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [configuration/routing/workers-dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) (11-06) |
| Name matches the dashboard | `wrangler.jsonc` | the build fails if the names differ | [ci-cd/builds](https://developers.cloudflare.com/workers/ci-cd/builds/) (10-28) |
| Production branch, builds for other branches off | Workers Builds (Cloudflare) | Branch control: `main`, and "Enable Preview Builds" unchecked | [ci-cd/builds/build-branches](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/) (12-09) |
| Root directory, install, Node and npm | Workers Builds | the repository root, where the Wrangler file is and where the commands run; Node from `.nvmrc`, npm from `packageManager`; the dependency install is automatic | [ci-cd/builds/advanced-setups](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#monorepos) (09-22), [ci-cd/builds/build-image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/) (10-29) |
| Build and deploy commands | Workers Builds | `npm run build -w @poke-life/web`; `npx wrangler deploy`, which runs the Wrangler version in `package.json` | [ci-cd/builds/configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) (12-09) |
| API origin at build time | Workers Builds | `VITE_API_ORIGIN` as a build variable; it reaches the build, not the Worker at runtime | [ci-cd/builds/configuration#environment-variables](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#environment-variables) |
| What Kane does once | Cloudflare and GitHub | installs and authorizes the GitHub app, creates the Worker, then "Save and Deploy" | [ci-cd/builds/git-integration/github-integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) (11-10), [ci-cd/builds](https://developers.cloudflare.com/workers/ci-cd/builds/) |
| Rollback | Cloudflare | from the dashboard or `wrangler rollback`, to any of the 100 most recent versions | [versions-and-deployments/rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) (11-19) |
| A merge to `main` | — | a build (one at a time; 3,000 minutes a month; 20 minutes each), then the deploy creates a version at 100 %, and a check run appears on the commit. Only a successful build creates and promotes a version | [ci-cd/builds/limits-and-pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) (10-28), [versions-and-deployments](https://developers.cloudflare.com/workers/versions-and-deployments/) (11-28), [ci-cd/builds](https://developers.cloudflare.com/workers/ci-cd/builds/) |
| Validation without deploying | `wrangler` | `wrangler deploy --dry-run`: "Compile a project without actually deploying to live servers" | [wrangler/commands/workers](https://developers.cloudflare.com/workers/wrangler/commands/workers/) (11-30) |

**What Workers cannot give.**

- Workers Builds' settings are not in any repository file: "Neither Wrangler configuration nor `cloudflare.config.ts` stores Workers Builds settings" ([ci-cd/builds/configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).
- The build-branches page does not say whether preview builds start enabled.
- The build-image page does not say whether Node 26 can be installed (22 and 24 are preinstalled).
- Open pages can miss files of the build they loaded after a deploy ([versions-and-deployments/version-skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/), 11-12).

**`wrangler`:** `4.170.0` is pinned (published 2026-12-01; engines `node >=22.12.0`). The latest on npm today is `4.173.1`, published 2026-12-10. I chose the newest release that was at least a week old. Nothing was installed.

### `grep -rniE 'never deploy|runs every deploy|Cloudflare Pages' docs AGENTS.md .claude/skills`, each hit

| Hit | Done |
|---|---|
| `decisions.md:19` (decision 10), `:25` (decision 18) | kept: the log is append-only; decisions 20 and 21 replace their parts |
| `decisions.md:27` (decision 20), `adr/0012…:12` | the new text itself |
| `v2-plan.md:17` | corrected: "Kane deploys the API; the web deploys itself on every merge to `main`" |
| `v2-design.md:686`, `:780` | the history line, and §13's "not Vercel or Cloudflare Pages" |
| `adr/0009…:1`, `:16`; `adr/README.md:29` | kept: a superseded record changes only its status, now "Superseded by 0011" |
| `adr/0011…:4`, `:9` | the history of 0009 |
| `AGENTS.md:86` "Agents never deploy, merge, …" | kept: its readers never merge, so nothing they do deploys. The web deploys on the coordinator's merge, which `docs/process/agent-pipeline.md` says is made from outside this repository |

Outside the pattern, still checked: `agent-pipeline.md:40`, `:63`, `:110`, `:217` and `.claude/skills/build-plan-pr/SKILL.md:10` describe the guard that refuses deploy commands, or address builders who never merge. They are kept for the same reason.

### Guards, run at `e61ffef`

```text
node scripts/guards/doc-links.mjs           exit 0  (36 Markdown files, 216 relative links, 31 reachable from the hub)
node scripts/guards/pr-title.mjs --title …  exit 0
node scripts/guards/plan-scope.mjs …        exit 0  Route: none needed (no product path changed).
node scripts/guards/guards.test.mjs         exit 0  (75/75)
node scripts/guards/doc-links.test.mjs      exit 0
npx --no-install prettier --check scripts/guards/README.md docs/process/plan-scope.json …   exit 0
gitleaks git . --log-opts=<new commits>     no leaks found
```

### Scope guard with this branch's `plan-scope.json`

These ran on throwaway local commits, never pushed.

```text
21a title: wrangler.jsonc package.json infra/deploy.sh   -> 3 changed, 0 outside the section.  exit 0
21a title: apps/web/vercel.json                          -> NOT EXPLAINED: apps/web/vercel.json exit 1
"docs: …" title: wrangler.jsonc                          -> changes product paths but takes none of the routes  exit 1
```

CI judges each PR with `main`'s copy of these files. So `wrangler.jsonc` becomes a product path for the PRs after this one merges.
