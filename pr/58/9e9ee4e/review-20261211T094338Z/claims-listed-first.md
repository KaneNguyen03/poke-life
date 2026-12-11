# Factual statements about Cloudflare / Wrangler in PR 58's changed text (head 9e9ee4e)

Listed before reading the PR's links. Location: D = docs/v2-design.md (head line), A11/A12 = ADRs 0011/0012, P = docs/v2-plan.md PR 21a.

## Wrangler file (D:707-713, A11, P)
C01 `name` must equal the Worker's name in the dashboard (Workers Builds), or the build fails.
C02 `compatibility_date` is required in the Wrangler file.
C03 An assets-only Worker needs no `main`.
C04 `assets.directory: "./apps/web/dist"` (path relative to the Wrangler file) is the directory of static assets uploaded.
C05 `assets.not_found_handling: "single-page-application"`: a request that matches no file gets `/index.html` with `200 OK`, so a hard reload of `/orders` reaches the router.
C06 `routes: [{ "pattern": "poke.kanenguyen.com", "custom_domain": true }]`: the deploy attaches the Custom Domain.
C07 For a Custom Domain, Cloudflare creates its DNS record and issues its certificate.
C08 A Custom Domain cannot be created on a hostname that already has a CNAME record.
C09 `workers_dev: false` turns off the `<name>.<subdomain>.workers.dev` address.
C10 `preview_urls: false` turns off Version URLs and `workers.dev` Preview URLs.
C11 Each deploy applies the Wrangler file's settings (so the repository shows these settings).
C12 `workers.dev` and Preview URL hosts are cross-site to `poke-api.kanenguyen.com` (workers.dev is a public suffix).

## Workers Builds settings (D:714-718, D:720)
C13 Production branch is set to `main`; "Enable Preview Builds" under Branch control; unchecked means a push to another branch builds nothing.
C14 The root directory (a build setting) is where the Wrangler file is and where the build/deploy commands run (monorepo guidance).
C15 Workers Builds installs the dependencies itself (automatic install step).
C16 Node's version is taken from `.nvmrc`.
C17 npm's version is taken from the `packageManager` field.
C18 The build image page names Node 22 and 24 as preinstalled and does not say whether it can install 26.
C19 The default deploy command is `npx wrangler deploy`.
C20 Workers Builds runs the Wrangler version in `package.json`.
C21 Build variables are set under Settings > Build > Build variables and secrets.
C22 Build variables reach the build and deploy commands, not the Worker at runtime.
C23 Quote: "Neither Wrangler configuration nor `cloudflare.config.ts` stores Workers Builds settings".
C24 The build-branches page does not say whether "Enable Preview Builds" starts checked on a new connection.

## Version skew (D:721)
C25 Each version holds its own static assets; a page loaded before a deploy that later requests a file of its own build (lazy chunk) can get a 404.
C26 A deployed change reaches every Cloudflare location within a few seconds.

## What Kane does once, rollback (D:722)
C27 Kane installs and authorizes Cloudflare's GitHub app for the repository (GitHub integration).
C28 He creates the Worker from the repository with the settings and selects "Save and Deploy"; that first build deploys the Worker (and attaches the Custom Domain).
C29 Rollback from the dashboard (Deployments > Rollback) or `wrangler rollback`.
C30 Rollback to any of the Worker's 100 most recent versions.
C31 A rollback holds only until the next successful production build deploys, including a build already queued or running when he rolls back.
C32 The build history is at the bottom of the Deployments tab and shows builds queued or running.
C33 The active version is shown under Deployments.

## A merge, step by step (D:723-729, A12)
C34 A push to `main` (production branch) starts a production build.
C35 Free plan: one build at a time (1 concurrent build).
C36 Free plan: 3,000 build minutes a month.
C37 Free plan: 20 minutes per build (timeout).
C38 Order: install dependencies, then build command, then deploy command.
C39 `wrangler deploy` uploads the assets, creates a version and deploys it to 100 % of traffic.
C40 GitHub shows the build as a check run on the merge commit.
C41 "Only a successful production build creates a version and promotes it" (cited to Builds page).
C42 If the install or the build fails, or the deploy fails before activation, the previously deployed version keeps serving.
C43 Wrangler 4.170.0 `deploy.ts` (path packages/deploy-helpers/src/deploy/deploy.ts at tag wrangler@4.170.0): activates the new version (createDeployment, 100 %) before it updates the Custom Domain (triggersDeploy), so a failure after that leaves the new version live.

## Validation, package (P, D:716)
C44 `wrangler deploy --dry-run`: "Compile a project without actually deploying to live servers".
C45 `npx wrangler deploy --dry-run` exits 0 with no Cloudflare credentials set (after the web is built).
C46 `wrangler` 4.170.0 exists on npm; engines `node >=22.12.0`; published 2026-12-01; latest 4.173.1 on 2026-12-10.

## Records (A11 Context, D:690)
C47 Cloudflare's Pages overview (2026-12-11) says new static sites should start with Workers instead.
C48 Cloudflare's free Universal SSL covers a first-level subdomain (the API's); Cloudflare issues the certificate for a Worker Custom Domain.
C49 The Worker's Custom Domain needs the zone on Cloudflare (implied by DNS move step 6 ordering).

## Left out, which 21a will need (to check)
L1 Node versions Workers Builds can install vs `.nvmrc` = 26, root engines `>=26 <27` (no .npmrc, so npm only warns).
L2 Whether the install runs lifecycle scripts (root `postinstall`: `node scripts/dev-env.mjs --sync`, writes .env only, no docker) and which install command (npm ci / npm install / npm clean-install).
L3 Whether a Custom Domain route can be created by a deploy when no DNS record exists yet (and what happens if a record exists from the zone import).
L4 SPA mode and non-navigation requests (does a missing JS chunk get index.html 200 or 404?), vs C25.
L5 Whether a rollback is undone by the next merge (resume merges -> next build redeploys main incl. the bad change).
L6 Build watch paths (skip builds for docs-only merges).
L7 Whether Workers Builds posts check runs / comments on PR branches when preview builds are off.
L8 Whether non-production branch builds are on by default on a new connection.
