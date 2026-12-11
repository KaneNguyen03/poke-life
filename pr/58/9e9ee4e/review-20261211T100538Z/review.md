# Review 6296700209 on #58

- Reviewed commit: `9e9ee4ee5d6281fcbbf7f34e00ecd1b1ec8ef4ca`
- Submitted: 2026-12-11T10:05:38Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/58#pullrequestreview-6296700209

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 9e9ee4ee5d6281fcbbf7f34e00ecd1b1ec8ef4ca, run in a fresh scratch clone on codebox (head merged with `main` `b613d9f`: same tree, `ac77cd6`).

**Pass with conditions.** Kane's words are quoted exactly and nothing else is put in his mouth. None of the Cloudflare statements that plan PR 21a builds on is false. Every guard passes at this head. Six cheap document fixes should land on this PR before it merges:
- a log entry that names nothing it replaces (and can never be edited after merge);
- an ADR edited past its status;
- one false sentence about Workers Builds that CodeRabbit flagged and nobody answered;
- a rollback pause that re-deploys the broken web the moment merges resume;
- 13c's header change, which does not give one row as written (measured);
- 13c's header "Must not change", which drops part of 13a's list.

Evidence (logs, scripts, the full Cloudflare table): https://github.com/KaneNguyen03/poke-life/tree/6eb4bfe5a77c30471ffd06cdf7045734099fa811/pr/58/9e9ee4e/review-20261211T094338Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` (lockfile only) | exit 0, 518 packages |
| Docs links | `node scripts/guards/doc-links.mjs` | exit 0: 36 files, 216 links, 31 reachable from the hub |
| Docs links self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 15/15 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 58`, and again with `--title/--body-file` | exit 0, `Route: none needed (no product path changed).` |
| Title | `node scripts/guards/pr-title.mjs --title "<#58 title>"` | exit 0 |
| Prettier, as `npm run lint` runs it | `npx --no-install prettier --check .` | exit 0 (`docs/` is in `.prettierignore`) |
| Scope file parses | `node -e 'JSON.parse(…plan-scope.json…)'` | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 10 commits, no leaks |
| Merge result | `git merge-tree --write-tree origin/main 9e9ee4e` | `ac77cd6…`, the tree I tested |
| CI on the head | `gh pr checks 58` | every job passes on `9e9ee4e`; `harness-change` lists `docs/process/plan-scope.json` and `scripts/guards/README.md` |
| Cloudflare and Wrangler | 49 statements listed before reading the PR's links, each checked against the live page or the source at the tag. A second checker tried to refute every "partly" verdict and agreed with each one. | 43 true, 2 false, 4 not stated (below) |
| Header width | SSR markup of `main`'s `Header.tsx` + the built CSS + the real fonts, measured in Chromium 1255 at 1200, 1240 and 1440 px | see S5 |
| MDN | browser-compat data for `@container`, `:has`, `@layer`, `color-mix()`, `@property` | see N7 |

**Breaking the changed check (scope file).** Throwaway local commits in my clone, never pushed:

| Probe | Scope file | Exit | Line |
| --- | --- | --- | --- |
| 21a title: `wrangler.jsonc`, `package.json`, `package-lock.json`, `infra/deploy.sh` | head | 0 | `4 changed, 0 outside the section.` |
| 21a title: `apps/web/vercel.json` | head | 1 | `NOT EXPLAINED: apps/web/vercel.json` |
| 21a title: `apps/web/wrangler.jsonc` | head | 1 | `NOT EXPLAINED: apps/web/wrangler.jsonc` |
| 13c title: `Header.tsx`, `Header.test.tsx`, `e2e/header.spec.ts` | head | 0 | `3 changed, 0 outside the section.` |
| 13c title: `e2e/ordering.spec.ts` / `apps/web/src/app/Shell.tsx` | head | 1 / 1 | `NOT EXPLAINED: …` |
| `docs:` title: `wrangler.jsonc` | head | 1 | `changes product paths but takes none of the routes` |
| 21a title: `wrangler.jsonc` | `main` | 1 | `NOT EXPLAINED: wrangler.jsonc` |
| 13c title: `Header.tsx` | `main` | 1 | `NOT EXPLAINED: apps/web/src/app/Header.tsx` |
| `docs:` title: `wrangler.jsonc` | `main` | 0 | `Route: none needed` |

The last three rows are the "failing first": `main`'s file refuses what this PR's file accepts, and lets through the docs change this PR's file refuses. `package-lock.json` needs no entry, because `plan-scope.mjs:247` allows it when a `package.json` in the section changes. `Header.test.tsx` rides on `Header.tsx` (`plan-scope.mjs:98-103`).

## Blockers

None.

## Should fix

**S1. Entry 19 names nothing it replaces, and an entry can never be edited after it merges.** `docs/decisions.md:26` records the header decision but, unlike entries 18, 20 and 21, does not say what it replaces and what stands. The log's own rule (`docs/decisions.md:3-5`) is that an entry is never edited, so this cannot be added later. Fix: end entry 19 with what it replaces, for example "This replaces the email line of design §7.4.6's Session row; the rest of §7.4.6, among it 'from 1024 to 1199 px a signed-in session takes its own row', stands."

**S2. ADR 0009 changes more than its status.** `docs/adr/README.md:6`: "Once accepted, only its status changes; a change of mind is a new record". At this head 0009 also rewrites its **Source** (`docs/adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md:5-6`) and replaces a Consequences bullet (`:26-27`, the "Still to change" list). Fix: restore `main`'s Source and Consequences and keep only the new Status line. The index row (`docs/adr/README.md:29`) already cites decision 18, and 0011 carries the history.

**S3. A false sentence about Workers Builds contradicts the next one.** `docs/v2-design.md:732` says: "Only a successful production build creates a version and promotes it". Cloudflare's Builds page says: "Production branch builds create a new version under Version History. If the build is configured to deploy, that version is promoted to the Active Deployment" (https://developers.cloudflare.com/workers/ci-cd/builds/, re-read 2026-12-11). The same paragraph then says, correctly (Wrangler 4.170.0, `deploy.ts` L640 `createDeployment` before L984 `triggersDeploy`), that a deploy failing after activation leaves the new version live. CodeRabbit asked for exactly this sentence to be removed or qualified (thread reply 4884332211). It has no answer, and the sentence is unchanged. Fix: delete the sentence, or write "A production build creates a version, and `wrangler deploy` promotes it; a failed install or build creates none."

**S4. The rollback pause has no safe exit: the first merge after it re-deploys the broken web.** `docs/v2-design.md:725` (and ADR 0012 `:25-27`): Kane stops merges, rolls back, checks the active version, "and only then lets merges resume". The next merge of any pull request runs `npx wrangler deploy` on `main`'s head. That head still holds the change he rolled back from, so the change goes live again. Cloudflare documents no way to pin a rollback. Its documented levers are Settings > Builds > Disconnect, a deploy command of `npx wrangler versions upload` (build without promoting), and cancelling a build through the Builds API (https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/). Fix: say that merges resume only after the change is reverted or fixed on `main`, and that this revert's build is the one that goes live. Name who opens the revert. Optionally, name one of the levers above for a longer pause.

**S5. 13c's header change, as the plan states it, does not give one row at 1200 px.** `docs/v2-plan.md:455` says that with the name alone "the header then holds one row from 1200 px". I measured `main`'s header (SSR markup, built CSS, real fonts, Chromium) at 1200 px, where the row has 1136 px:

| Signed in, 1200 px | English | Vietnamese |
| --- | --- | --- |
| As on `main` (name and email) | 2 rows (also at 1440) | 2 rows (#56 N1) |
| Email dropped, `main`'s classes | the session block wraps "Sign out" under the name | the same, "Đăng xuất" under the name |
| Email dropped, no wrap in the session block, name `flex-basis: auto` | 1 row, 168 px spare | 1 row, **18 px** spare ("Demo guest"), 14 px ("Demo admin") |
| … with "Nguyễn Thị Minh Khai" (20 characters) | 1 row, 106 px | 2 rows, even with the name capped at 10rem |

The wrap comes from the name's `basis-40` (160 px, wider than "Demo guest") inside a `flex-wrap` block (`apps/web/src/app/Header.tsx:54-55`). Also, in a `flex-wrap` row a long name never gets an ellipsis: the whole block moves to a second row, so the live check at `v2-plan.md:473` cannot pass without a width cap. The author's estimate (about 25 px to spare) is close to the 18 px measured, but it holds only with these class changes. Fix: in 13c's Change, say that the session block stops wrapping from 1200 px, the name drops `basis-40`, and the name gets a maximum width with `truncate`. In Vietnamese that width is about 5.5 to 5.75 rem, about 12 characters, to keep the 18 px. If that is too tight, 13c frees width elsewhere (for example the slot badge or the gaps) and says so.

**S6. 13c's header "Must not change" drops part of 13a's list, and leaves `Header.test.tsx`'s assertions unprotected.** `docs/v2-plan.md:458` introduces the header items as "what plan PR 13a's list protects". It leaves out three items of 13a's list (`v2-plan.md`, PR 13a, Must not change): the header's `banner` landmark and the link names "Poke Life" and "Orders". The e2e tests read all three (`e2e/orders.spec.ts:39` and `:119`, `e2e/tracking.spec.ts:105`). 13c may now touch "`Header.tsx` and its test", but its unit check only keeps the assertions of "the existing menu, demo, builder and cart tests" (`v2-plan.md:461`). The header test's assertions are therefore not held: the cart count's attribute last on its element, the Orders link and the wordmark holding only their text (`Header.test.tsx:50-112`). Fix: add the three items, and say that `Header.test.tsx`'s existing assertions stay unchanged and 13c only adds cases.

## Notes

**N1. Version skew, in this configuration, is a 200 HTML response, not a 404.** `docs/v2-design.md:724` says a stale page's request for its old admin chunk "can get a `404`". With `not_found_handling: "single-page-application"` on an assets-only Worker, Cloudflare serves `/index.html` with `200 OK` for any request that matches no file (https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/); the 404 is the default only without SPA handling (version-skew page). The user sees the same failure, with a different cause: the dynamic import fails on the MIME type. A later web PR can reload the page on Vite's `vite:preloadError`.

**N2. The release rule is followable, but it is written only where builders don't look, and it leaves three cases open.** `docs/v2-design.md:733`. Its first step ("says so in its body") sits in design §11.3. The plan's "Rules for every PR" line (`v2-plan.md:17`) and the `build-plan-pr` skill don't tell a builder to do it. The one plan PR it hits is PR 20, which needs PR 19's API, if the site is live by then. PR 20's section doesn't mention it. No remaining plan PR changes the API and the web together, so the "merges first, in its own pull request" sentence costs no plan PR. The three cases left open:
- a revert, on `main`, of an API change that a live web change needs: the next tag drops the API under it;
- a build that fails after the merge: `main` runs ahead of the live site, and nobody is named to watch the Cloudflare check run on `main`;
- the first deploy: create the Worker only after `poke-api` answers.

The rule is stated once, in §11.3; ADR 0012 and the plan only point to it.

**N3. 21a's dry-run check proves less than "the Wrangler file is valid", and two things on this repository's side are in its way.** `v2-plan.md:645`.
- Cloudflare does not document that `--dry-run` works without credentials. The 4.170.0 source skips `requireAuth` on a dry run (`merge-config-args.ts` L71-72) and returns at `--dry-run: exiting now.` before any upload (`deploy.ts` L888), so exit 0 is plausible. I did not run it.
- The dry run checks routes only locally. It never checks the Custom Domain, the zone, `workers_dev` or `preview_urls` with Cloudflare.
- Kane's machines ask before `npx` without `--no-install`, so write it `npx --no-install wrangler deploy --dry-run`.
- The planned agent guard refuses deploy commands by text (`docs/process/agent-pipeline.md:63`, `:110`, `:217`), so it must let `--dry-run` through, or 21a cannot run its own check.

**N4. What `wrangler` 4.170.0 costs every `npm ci`.** It exists, was published 2026-12-01, has `engines` `node >=22.12.0`, and none of its dependencies' `engines` excludes Node 26 (the latest is 4.173.1, published 2026-12-10). It brings these unpacked sizes (`npm view`):

| Package | Size |
| --- | --- |
| `@cloudflare/workerd-linux-arm64` | about 159 MB (157 MB for x64) |
| `cloudflare` | 26 MB |
| sharp's libvips | 18 MB |
| miniflare | 12 MB |
| esbuild | 10 to 11 MB |
| wrangler itself | 9 MB |

That lands in every CI job, scratch clone and worktree on codebox. It adds two install scripts (workerd's and esbuild's `postinstall`) to the four that npm 11.20 already lists as "not yet covered by allowScripts". Its `miniflare` is a prerelease (`5.20261129.0-beta`). The body's Tradeoffs names the cost without a size.

**N5. What Cloudflare does not state, and 21a or Kane will meet:**
- **Node 26:** the build image page preinstalls 22.23.4 and 24.22.1 and says "All versions are available for override". It never names 26. `engines` here is `>=26 <27`, and with no `.npmrc` npm only warns.
- **The install:** the command isn't named, nor whether lifecycle scripts run. The root `postinstall` only writes `.env` (`scripts/dev-env.mjs:78-116`, `:225-226`), so it is harmless.
- **The rollback step:** it relies on the dashboard's build history showing queued builds, which no page states. GitHub's check runs on `main` show them, and the Builds API documents cancelling a queued or running build, which the author's reply called undocumented.
- **The DNS record:** in CI a deploy replaces a conflicting DNS record for the Custom Domain (source, `override_existing_dns_record`). A `poke` record imported in step 1 of the DNS move would be overwritten without a prompt.
- **Build watch paths** exist and default to every path, so every docs-only merge rebuilds and redeploys the web.

**N6. Before 21a, Kane should hear that "the settings live in the repository" is half true.** That phrase was the coordinator's description beside his pick in decision 20 (`docs/decisions.md:27`). With Workers Builds, the Worker's own settings are in `wrangler.jsonc`. The repository connection, the branches, previews, the commands and `VITE_API_ORIGIN` live in Cloudflare (Cloudflare: "Neither Wrangler configuration nor `cloudflare.config.ts` stores Workers Builds settings"). Design §11.3 and ADR 0011 say this plainly. Entry 20's "built by Workers Builds" is the log's wording, not Kane's.

**N7. The new floor is right, but the pre-existing "everything else" sentence beside it is not true of the app.**
- **The floor:** MDN's data gives `@container` as Chrome/Edge 105, Firefox 110, Safari 16, and `:has` as Firefox 121 and Safari 15.4. Chrome/Edge 105, Safari 16, Firefox 121 is therefore right (`docs/design/market-table/README.md:258-263`).
- **The app's build:** it uses `@layer` unguarded (Chrome 99, Safari 15.4, Firefox 97), and puts `color-mix()` and `@property` behind `@supports`, so it is fine at that floor.
- **The sentence:** `:263-264` still says "Everything else works from Safari 14 and Chrome 90", which is not true of the app the list now names.
- **Nothing else depends on the old floor:** there is no `build.target` and no browserslist in the repository, and no other floor text.

## Requirements, item by item

- **Kane's words:** all 11 quoted phrases appear verbatim, once each, in entries 18 to 21 (`docs/decisions.md:25-28`), each with an English gloss. The coordinator's descriptions are marked as the coordinator's, including the recommendation he went against in 21. No other sentence in the 12 files or the body puts a choice in his mouth. Entries 1 to 17, "Open" and the rest of the log are byte for byte `main`'s (`git diff --numstat`: 4 added, 0 removed). For entries 18, 20 and 21, "replaces" and "stands" are true: decision 7's design for 18, decision 18's "Cloudflare Pages" for 20, and decision 10 for the web only, with 10 left unedited, for 21. Entry 19: S1.
- **Records:** 0011 and 0012 have the five parts, each sourced to its entry, and decide nothing the entries and the design do not. The index is right. 0009: S2.
- **Design consistency:** the web is still `https://poke.kanenguyen.com`, same-site with the API.
  - The CORS exact-origin allowlist (§6.1), the `SameSite=Lax` slot cookies (§6.2) and the socket's origin check (§8, the same allowlist) still hold.
  - The client-IP rule holds: browsers call `poke-api` through the tunnel directly, and the Worker proxies nothing.
  - DNS step 6 is consistent, given N5's note on imported records.
  - Every `grep -rniE 'vercel|cloudflare pages|never deploy|runs every deploy'` hit kept is history, another site, Kane's words or the new text. `AGENTS.md:86` stays true for its readers: the coordinator merges with `gh` from another machine (`agent-pipeline.md:111`).
- **§7.4:** only the Header and Session rows changed (4 diff lines in the `@@ -496` hunk). 13c carries the 13a review's S1 whole, with M38 to M40 (`v2-plan.md:466`).
- **Author's departures:**
  1. `wrangler.jsonc` at the root: true to Cloudflare's monorepo guidance (the root directory is where the Wrangler file is and where commands run), safe, and costs 21a nothing.
  2. A product path: right; 21a takes the plan route anyway.
  3. The stale-text edits (guards README, docs README, architecture, §13): right.
  4. The rollback pause: its reason is inferred, not stated by Cloudflare, but sound. The exit is S4.
  5. "API merges first, in its own pull request": true (the API ships from a tag), and costs no plan PR.
  6. `plan-scope.json`'s formatting: forced past `.prettierignore`, the head and `main`'s copies both fail, so the formatting predates this PR.
  7. The thread replies: the runs exited 0 and set no status (`review-verdict.yml` has only read permissions).
  8. What the author did not verify: I could not verify it either (below).
- **Scope and hygiene:**
  - The 12 files are 10 documents, `docs/process/plan-scope.json` and `scripts/guards/README.md`. The label `harness` and route "none" fit.
  - The body has 35 lines, the six headings in order and the attribution line. Its Tradeoffs names what is left, and its figures match the diff.
  - CodeRabbit reviewed `18ce3cc` to `2977003`. On `9e9ee4e` it only confirmed its own merge-pause thread, so only I read that commit in full.
  - No private address, port, path, account id or private link in the ten commits, the body, the comments, or the author's logs on `qa-logs` `pr/58/`. Links go only to `developers.cloudflare.com`, `developer.mozilla.org` and `github.com`.

## Not verified

- **Cloudflare:** nothing was run or created there. A real build would show whether Workers Builds installs Node 26 from `.nvmrc`, which install command runs and whether it runs lifecycle scripts, whether "Enable Preview Builds" starts checked, and whether the dashboard's history lists queued builds.
- **Wrangler:** not installed and not run. That `--dry-run` exits 0 with no credentials rests on reading the 4.170.0 source.
- **The header:** my measurement is static markup with the built CSS in headless Chromium (scrollbars hidden), not the live app. For English with the email it disagrees with #56's live note (one row there, two rows here). This doesn't matter once 13c drops the email.
- **The coordinator's words:** I have the release rule's wording only as the PR states it.

```json
{
  "verdict": "pass with conditions",
  "commit": "9e9ee4ee5d6281fcbbf7f34e00ecd1b1ec8ef4ca",
  "findings": [
    { "id": "S1", "severity": "should-fix", "title": "Entry 19 names nothing it replaces or keeps, and log entries are never edited after merge", "evidence": [{ "file": "docs/decisions.md", "line": 26 }] },
    { "id": "S2", "severity": "should-fix", "title": "ADR 0009 changes its Source and a Consequences bullet, not only its status (adr/README: only the status changes)", "evidence": [{ "file": "docs/adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md", "line": 5 }, { "file": "docs/adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md", "line": 26 }, { "file": "docs/adr/README.md", "line": 6 }] },
    { "id": "S3", "severity": "should-fix", "title": "'Only a successful production build creates a version and promotes it' is not what Cloudflare says and contradicts the next sentence; CodeRabbit's follow-up is unanswered", "evidence": [{ "file": "docs/v2-design.md", "line": 732 }, { "link": "https://developers.cloudflare.com/workers/ci-cd/builds/" }] },
    { "id": "S4", "severity": "should-fix", "title": "Rollback pause: merges resume with the rolled-back change still on main, so the next merge re-deploys it", "evidence": [{ "file": "docs/v2-design.md", "line": 725 }, { "file": "docs/adr/0012-web-deploys-on-every-merge.md", "line": 25 }] },
    { "id": "S5", "severity": "should-fix", "title": "13c: dropping the email alone does not give one row at 1200 px (session block wraps); vi spare is 18 px and the ellipsis needs a width cap", "evidence": [{ "file": "docs/v2-plan.md", "line": 455 }, { "file": "apps/web/src/app/Header.tsx", "line": 55 }, { "link": "https://github.com/KaneNguyen03/poke-life/tree/6eb4bfe5a77c30471ffd06cdf7045734099fa811/pr/58/9e9ee4e/review-20261211T094338Z" }] },
    { "id": "S6", "severity": "should-fix", "title": "13c's header Must not change omits 13a's banner, Poke Life and Orders, and leaves Header.test.tsx assertions unprotected", "evidence": [{ "file": "docs/v2-plan.md", "line": 458 }, { "file": "e2e/orders.spec.ts", "line": 39 }] },
    { "id": "N1", "severity": "note", "title": "Version skew under SPA handling returns /index.html with 200, not a 404", "evidence": [{ "file": "docs/v2-design.md", "line": 724 }] },
    { "id": "N2", "severity": "note", "title": "Release rule's first step is only in design 11.3; revert, failed build after merge and first deploy are not covered", "evidence": [{ "file": "docs/v2-design.md", "line": 733 }] },
    { "id": "N3", "severity": "note", "title": "21a's dry run validates locally only; use npx --no-install; the planned deploy guard must allow --dry-run", "evidence": [{ "file": "docs/v2-plan.md", "line": 645 }] },
    { "id": "N4", "severity": "note", "title": "wrangler 4.170.0 adds about 230 MB and two install scripts to every npm ci", "evidence": [] },
    { "id": "N5", "severity": "note", "title": "Not stated by Cloudflare: Node 26, install command and scripts, queued builds in history; CI deploy overrides a conflicting DNS record", "evidence": [{ "file": "docs/v2-design.md", "line": 719 }] },
    { "id": "N6", "severity": "note", "title": "Tell Kane that Workers Builds settings live in Cloudflare, not in the repository", "evidence": [{ "file": "docs/decisions.md", "line": 27 }] },
    { "id": "N7", "severity": "note", "title": "Floor is right; the pre-existing 'everything else from Safari 14 and Chrome 90' is not true of the app", "evidence": [{ "file": "docs/design/market-table/README.md", "line": 263 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "12 files: 10 documents, docs/process/plan-scope.json and scripts/guards/README.md (harness, label harness); plan-scope --pr 58 exit 0, Route: none needed" },
    "tests_added": { "result": "pass", "reason": "no code; the new scope entries are proven by guard verdicts on throwaway commits: 21a and 13c accept their new paths (exit 0) and refuse paths outside (exit 1), and a docs: title changing wrangler.jsonc is refused (exit 1)" },
    "failing_first": { "result": "pass", "reason": "with main's scope file the same probes give 21a+wrangler.jsonc exit 1, 13c+Header.tsx exit 1, docs:+wrangler.jsonc exit 0; the author's comment 7612447873 shows the refusals too" },
    "no_comments": { "result": "pass", "reason": "no code changed (n/a in substance; this key takes only pass or fail): the diff holds Markdown and JSON only, with no code comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD: 10 commits, no leaks; per-commit scan, body, comments and the author's qa-logs files hold no private address, port, path, account id or private link" },
    "live_scenario": { "result": "n/a", "reason": "documents and the scope file only; no product path changes and the plan has no live scenario for this PR" }
  }
}
```

Verdict: pass with conditions

