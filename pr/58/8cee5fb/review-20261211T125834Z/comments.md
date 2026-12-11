## Comment 7619030513 at 2026-12-11T11:32:42Z

https://github.com/KaneNguyen03/poke-life/pull/58#issuecomment-7619030513

## Verification for `8cee5fb`: fixes for review 6296700209

| Finding | Status | Commit |
|---|---|---|
| S1 entry 19 names what it replaces | fixed | `f7eb48c` |
| S2 ADR 0009 changes only its status | fixed | `d52aab2` |
| S3 the false sentence about versions | fixed; CodeRabbit's thread answered | `615a2fd` |
| S4 the exit from a rollback | fixed | `c85a66d` |
| S5 a header that really fits one row in 13c | fixed | `03ec67e` |
| S6 13a's full header list, and `Header.test.tsx` | fixed | `e391455` |
| N1 a stale chunk gets `index.html` with 200 | fixed | `54fd01c` |
| N2 the release rule's three open cases | fixed | `c6a7ed1` |
| N3 what the dry run proves | fixed | `639ba3f` |
| N4 the size `wrangler` adds | in the PR body's Tradeoffs | none |
| N5 Cloudflare's unknowns and Kane's setup | fixed | `3cf3f70` |
| N6 entry 20's "settings live in the repository" | fixed | `f1d0cb1` |
| N7 the floor's untrue sentence | fixed (dropped) | `8cee5fb` |

### Merge of `main` (`63dfdc5`, a normal merge, no rebase)

`main` was at `e3f0385` (#57). The merge was clean, and it brought #57's seven files. For `docs/architecture.md`, the diff from `main` to the merge is this PR's one removed bullet, the stale "still say Vercel" line:

```text
git diff origin/main 63dfdc5 -- docs/architecture.md
-- The web is to be served by Cloudflare Pages, not Vercel
-  ([ADR 0009](adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md), Kane's decision as relayed by
-  the coordinator); §11.2, §11.3, plan PR 21a and `docs/process/plan-scope.json` still say Vercel.
```

`git diff 9e9ee4e 63dfdc5 -- docs/architecture.md` is #57's change (34 lines). So both sides are kept: #57's text, and this PR's removal.

### Each corrected Cloudflare statement, and its source (read 2026-12-11)

| Statement now in §11.3 | Source |
|---|---|
| A production build creates a version and, configured to deploy, promotes it. A failed install or build runs no deploy | [ci-cd/builds](https://developers.cloudflare.com/workers/ci-cd/builds/) |
| A deploy that fails after activation leaves the new version live | Wrangler 4.170.0 [`deploy.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/deploy/deploy.ts): `createDeployment` (L640) before `triggersDeploy` (L984) |
| A build can be cancelled through the Builds API | [ci-cd/builds/api-reference#cancel-a-build](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#cancel-a-build) (11-30) |
| A longer pause: Settings > Builds > Disconnect | [ci-cd/builds#disconnecting-builds](https://developers.cloudflare.com/workers/ci-cd/builds/#disconnecting-builds) |
| A stale chunk request gets `/index.html` with `200 OK` under SPA handling | [static-assets/routing/single-page-application](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [versions-and-deployments/version-skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/) |
| In CI, `wrangler deploy` replaces a conflicting DNS record for the Custom Domain | Wrangler 4.170.0 [`publish-routes.ts`](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/deploy-helpers/src/triggers/publish-routes.ts): `override_existing_dns_record = true` when stdout is not a TTY (L345-347) |
| Build watch paths default to every path. A push with 20 or more commits, or 3,000 or more changed files, builds anyway | [ci-cd/builds/build-watch-paths](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/) (05-29) |
| The dry run compiles without deploying, and checks nothing with Cloudflare | [wrangler/commands/workers#deploy](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy) |

Still not stated by Cloudflare, and said so in §11.3:

- whether Workers Builds can install Node 26;
- the install command, and whether lifecycle scripts run;
- whether "Enable Preview Builds" starts checked.

### N4, checked against the npm registry (`npm view`, nothing installed)

- **Sizes:** `@cloudflare/workerd-linux-arm64` 1.20261129.1 is 158.8 MB unpacked, `cloudflare` 5.2.0 is 26.4 MB, `miniflare` 5.20261129.0-beta is 11.9 MB, `@esbuild/linux-arm64` 0.28.2 is 10.3 MB, and `wrangler` 4.170.0 is 9.2 MB.
- **Install scripts:** `workerd` and `esbuild` each have a `postinstall`.

This matches the review's total of about 230 MB, with sharp's libvips.

### Checks at `8cee5fb`

```text
node scripts/guards/doc-links.mjs                 exit 0  (36 files, 212 relative links, 31 reachable from the hub)
node scripts/guards/doc-links.test.mjs            exit 0
node scripts/guards/guards.test.mjs               exit 0  (75/75)
node scripts/guards/pr-title.mjs --title "<#58>"  exit 0
node scripts/guards/plan-scope.mjs --title "<#58>" --body-file body.md --base origin/main
  Route: none needed (no product path changed).   exit 0
npx --no-install prettier --check .               exit 0  (as npm run lint runs it)
node -e 'JSON.parse(…plan-scope.json…)'           exit 0
gitleaks git . --log-opts="origin/main..HEAD" --redact   exit 0, no leaks found
```

### Scope guard

These ran on throwaway local commits on `8cee5fb`, never pushed.

```text
21a: wrangler.jsonc package.json infra/deploy.sh                          -> 3 changed, 0 outside the section.  exit 0
21a: apps/web/vercel.json                                                 -> NOT EXPLAINED                      exit 1
13c: apps/web/src/app/Header.tsx, Header.test.tsx, e2e/header.spec.ts     -> 3 changed, 0 outside the section.  exit 0
13c: e2e/ordering.spec.ts                                                 -> NOT EXPLAINED                      exit 1
```

### CodeRabbit

- It paused automatic reviews after `2977003`. It has read nothing since, apart from its own thread follow-ups, and I posted nothing to wake it.
- Its open thread on `docs/v2-design.md` (S3) has one reply, linked to `615a2fd`. It had already marked its other two follow-up threads addressed.


