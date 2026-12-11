# PR 58 at 8cee5fb: each Cloudflare statement added or changed since 9e9ee4e, checked 2026-12-11

Pages read as raw Markdown (`<page>/index.md`) on developers.cloudflare.com; source read at tag `wrangler@4.170.0`.

| # | Statement (file:line at 8cee5fb) | Verdict | What the page or source says |
| --- | --- | --- | --- |
| 1 | A production build creates a version and, configured to deploy, promotes it (v2-design.md:733) | true | workers/ci-cd/builds L71: "Production branch builds create a new version under Version History. If the build is configured to deploy, that version is promoted to the Active Deployment." |
| 2 | A failed install or build never runs the deploy command, so no version is created (:733) | not stated | configuration L24-27 describes the two steps (build, then deploy); no page says what a failed build leaves. Inferred true. |
| 3 | A deploy failing before activation leaves the previous version serving (:733) | not stated | as in the first review (C42). Inferred true. |
| 4 | A deploy failing after activation leaves the new version live (:733) | true (source) | deploy-helpers/src/deploy/deploy.ts L640 createDeployment before L984 triggersDeploy |
| 5 | A rollback holds only until the next production build deploys, including one queued or running (:726, ADR 0012:26) | not stated | no page states it; inferred from builds/build-branches. |
| 6 | The check runs on `main`'s commits show the builds (:726) | true, with a limit | github-integration L46: status "via GitHub check runs"; L56: "when using build watch paths, only projects that trigger a build will generate a check run" |
| 7 | The Builds API can cancel a build (:726) | true | ci-cd/builds/api-reference L374-376: "Cancel a build ... PUT /builds/builds/{build_uuid}/cancel" |
| 8 | Settings > Builds > Disconnect; no merge builds until he connects again (:726) | true | builds L84-91 (Settings, then Builds, then Disconnect). Reconnecting builds nothing by itself: L38-46 "Connect an existing Worker ... 5. Push a commit to your Git repository to trigger a build" |
| 9 | Under SPA handling a stale chunk request gets /index.html with 200 OK, not a 404 (:725) | true | static-assets/routing/single-page-application L50 |
| 10 | In CI, `wrangler deploy` replaces a conflicting DNS record for the Custom Domain without asking (:715) | true (source) | publish-routes.ts @4.170.0 L345-347: `if (!process.stdout.isTTY) { options.override_existing_origin = true; options.override_existing_dns_record = true; }` |
| 11 | The Worker's first deploy creates the `poke` record (:694) | true | custom-domains L22: "Cloudflare will create DNS records and issue necessary certificates on your behalf" |
| 12 | Build watch paths live under Settings > Build > Build watch paths, default include everything (:720, :726) | true | build-watch-paths: "Go to Settings > Build > Build watch paths ... includes paths to everything ([*]) and excludes paths to nothing" |
| 13 | Including `apps/web/*`, `packages/*`, `package.json`, `package-lock.json`, `.nvmrc`, `wrangler.jsonc` skips docs-only merges (:720) | true | "A wildcard (*) ... will match zero or more characters"; Example 1 `project-a/*, packages/*` covers all changes in those folders. The web build is `vite build` and reads only apps/web and @poke-life/* packages. |
| 14 | A push with 20 or more commits, or 3,000 or more changed files, builds anyway (:720) | true | "A push event contains 3000+ file changes or 20+ commits" (also: 0 file changes) |
| 15 | The build image names Node 22 and 24 as preinstalled and does not say whether it can install 26 (:719) | true | build-image L35 (Node.js 24.22.1 default, .nvmrc, .node-version), L39 "preinstalls Node.js 22.23.4 and 24.22.1"; no 26 |
| 16 | Cloudflare does not name the install command or say whether lifecycle scripts run (:719) | true (absence) | build-image L105-111 only SKIP_DEPENDENCY_INSTALL |
| 17 | Kane unticks "Enable Preview Builds" under Settings > Build (:726) | true | build-branches: Settings > Build > Branch control, "Enable Preview Builds" |
| 18 | The dry run compiles without deploying (v2-plan.md:645) | true | wrangler/commands/workers L238-239: "Compile a project without actually deploying to live servers" |
| 19 | The dry run does not check the Custom Domain, zone, workers_dev or preview_urls against Cloudflare (v2-plan.md:645) | not stated (source-supported) | 4.170.0: merge-config-args.ts L71-72 skips requireAuth on dry run; deploy.ts L888 exits before triggersDeploy |
| 20 | Workers Builds' settings (connection, branches, commands, build variables) live in Cloudflare (decisions.md:27) | true | configuration: "Neither Wrangler configuration nor `cloudflare.config.ts` stores Workers Builds settings"; L43 lists build watch paths among them too |

Counts: 16 true, 0 false, 4 not stated.

## Scope-guard probes for the rollback exit (scope-probes.log)

- `Revert "feat(web): restyle the menu, the bowl builder and the cart"` (GitHub's revert title), 1 product file: "This PR changes product paths but takes none of the routes", exit 1.
- `fix(web): revert the one-row header`, 2 files named in Scope: "Route: fix between plan PRs. 2 changed.", exit 0.
- `fix(web): revert the menu, builder and cart restyle`, 11 files named in Scope: "11 files, more than 10: not a small fix.", exit 1.
