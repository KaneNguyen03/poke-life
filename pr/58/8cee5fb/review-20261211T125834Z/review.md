# Review 6299036847 on #58

- Reviewed commit: `8cee5fb834546645c7fa57a4b20136dfcd1fc35a`
- Submitted: 2026-12-11T12:58:34Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/58#pullrequestreview-6299036847

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 8cee5fb834546645c7fa57a4b20136dfcd1fc35a, run in a fresh scratch clone on codebox (head merged with `main` `e3f0385`: same tree, `9688d07`).

**Pass.** All six Should-fix items from my review of `9e9ee4e` (6296700209) are closed, and so are the Notes N1 to N7. The merge of `main` lost nothing from #57. Every check passes at this head. None of the 20 Cloudflare statements added or changed since `9e9ee4e` is false. Four new Notes remain, all about operating text the coordinator and Kane will follow later. None of them blocks a build or a user.

Evidence (logs, probes, the Cloudflare table): https://github.com/KaneNguyen03/poke-life/tree/a8e30d0297da669071674c0dc946424420f74f5b/pr/58/8cee5fb/review-20261211T124324Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Merge commit | `git log -1 --format=%P 63dfdc5` | parents `9e9ee4e` and `e3f0385` |
| What the merge brought | `git diff --name-only 9e9ee4e 63dfdc5` against `b613d9f..e3f0385` | the same 7 files. 6 are blob-identical to `e3f0385`. `docs/architecture.md` takes #57's change line for line (`diff` of the two change sets: identical). |
| `docs/architecture.md` against `main` | `git diff e3f0385 8cee5fb -- docs/architecture.md` | only this PR's removed bullet (3 lines) |
| No force-push | `git merge-base --is-ancestor 9e9ee4e 8cee5fb` | true |
| Files against `main` | `git diff --stat origin/main...8cee5fb` | the same 12 files as at `9e9ee4e` (138 added, 30 removed) |
| Install | `npm ci` | exit 0 |
| Docs links and self-test | `node scripts/guards/doc-links.mjs`, `doc-links.test.mjs` | exit 0 (36 files, 212 links, 31 reachable), 15/15 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Scope | `plan-scope.mjs --pr 58`, and again with `--title/--body-file` | exit 0, `Route: none needed (no product path changed).` |
| Title | `pr-title.mjs --title "<#58 title>"` | exit 0 |
| Prettier, as `npm run lint` runs it | `npx --no-install prettier --check .` | exit 0 |
| Scope file parses | `node -e 'JSON.parse(…)'` | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 22 commits, no leaks |
| CI on the head | `gh pr checks 58` | every job passes on `8cee5fb`; CodeRabbit is paused (last read `2977003`) |

**Scope probes** (throwaway local commits in my clone, never pushed):

| Probe | Scope file | Exit | Line |
| --- | --- | --- | --- |
| 21a: `wrangler.jsonc`, `package.json`, `package-lock.json`, `infra/deploy.sh` | head | 0 | `4 changed, 0 outside the section.` |
| 21a: `apps/web/vercel.json` | head | 1 | `NOT EXPLAINED: apps/web/vercel.json` |
| 13c: `Header.tsx`, `Header.test.tsx`, `e2e/header.spec.ts` | head | 0 | `3 changed, 0 outside the section.` |
| 13c: `e2e/ordering.spec.ts` | head | 1 | `NOT EXPLAINED: e2e/ordering.spec.ts` |
| `docs:` title: `wrangler.jsonc` | head | 1 | `changes product paths but takes none of the routes` |
| 21a `wrangler.jsonc` / 13c `Header.tsx` / `docs:` `wrangler.jsonc` | `main` | 1 / 1 / 0 | the failing first |
| `Revert "<13c title>"`: `Header.tsx` | head | 1 | `takes none of the routes` (N1) |
| `fix(web): revert …`: 2 files named in Scope | head | 0 | `Route: fix between plan PRs. 2 changed.` |
| `fix(web): revert …`: 11 files named in Scope | head | 1 | `11 files, more than 10: not a small fix.` (N1) |

## The findings of 6296700209

| Finding | Commit | Closed? | Evidence |
| --- | --- | --- | --- |
| S1 | `f7eb48c` | yes | Entry 19 now names what it replaces (the email) and what stands, quoting §7.4.6 as this PR leaves it. Both quoted phrases are present verbatim: `v2-design.md:499` "One row from 1200 px …" and "from 1024 to 1199 px a signed-in session takes its own row". The log still only grows (`git diff --numstat`: 4 added, 0 removed). |
| S2 | `d52aab2` | yes | Against `main`, ADR 0009 differs only in its Status lines. |
| S3 | `615a2fd` | yes | `v2-design.md:733` now follows the Builds page (L71: "If the build is configured to deploy, that version is promoted"). CodeRabbit's thread has a reply. |
| S4 | `c85a66d` | yes | See "The rollback, read as the coordinator and as Kane" below. |
| S5 | `03ec67e` | yes | `v2-plan.md:455` names what my measurement needs: no wrap from 1200 px, no fixed `basis-40`, a maximum width with `truncate`, the cap measured by 13c, and a fallback. The live check (`:473`) runs "Demo guest" and then "Nguyễn Thị Minh Khai", which is longer than a cap of about 5.5rem (about 137 px measured, against 88 px). |
| S6 | `e391455` | yes | `v2-plan.md:458` lists every header item of 13a's list (`banner`; "Poke Life", "Build a bowl", "Orders"; the cart link; `current-user`; Language; Sign in/out), and holds `Header.test.tsx`'s assertions unchanged. 13a's `main` landmark is in `Shell.tsx`, which 13c doesn't touch. |
| N1 | `54fd01c` | yes | `v2-design.md:725`: a stale chunk gets `/index.html` with 200 (SPA page L50), and the body's Tradeoffs says so. |
| N2 | `c6a7ed1` | yes | Builders read it in `v2-plan.md:17`. PR 20 has it at `:620`. The revert, the failed build and the first deploy are covered at `v2-design.md:734` and `:726`. |
| N3 | `639ba3f` | yes | `v2-plan.md:645`: `npx --no-install`, what the dry run proves, and the guard condition (see N4 below). |
| N4 | body | yes | Tradeoffs: "about 230 MB unpacked … workerd's arm64 binary alone is 159 MB", and the two install scripts. |
| N5 | `3cf3f70` | yes | DNS step 1 (`:694`), the record replacement (`:715`), the unknowns (`:719`), watch paths (`:720`), and preview builds off (`:726`). |
| N6 | `f1d0cb1` | yes | Entry 20 (`decisions.md:27`) says which settings are in `wrangler.jsonc` and which live in Cloudflare. The half-true phrase stays inside "The description beside that option was the coordinator's, not Kane's". |
| N7 | `8cee5fb` | yes | The untrue sentence is gone; the floor line matches MDN. |

**Kane's words:** all 11 quoted phrases are verbatim, once each, in entries 18 to 21. The added text adds no Vietnamese quote and attributes nothing new to him.

**The rollback, read as the coordinator and as Kane** (`v2-design.md:726`, ADR 0012 `:26-28`): I found no remaining way for the rolled-back change to go live again.
- Merges stay stopped until the revert or fix merges.
- Builds already queued are waited out or cancelled (Builds API, `api-reference` L374-376).
- With the repository disconnected, nothing builds. Connecting again builds nothing either until a push (Builds page L38-46: "Push a commit to your Git repository to trigger a build").

The loose ends are N1 and N3.

**Cloudflare, 20 statements added or changed since `9e9ee4e`:** 16 true, 0 false, 4 not stated by Cloudflare. The not-stated four:
- a failed install or build creates no version;
- a deploy failing before activation leaves the old version serving;
- a rollback is overtaken by the next build;
- the dry run checks nothing against Cloudflare (the 4.170.0 source supports this one).

Among the true ones:
- **The DNS record:** in CI the deploy replaces a conflicting record (`publish-routes.ts` @4.170.0 L345-347: `if (!process.stdout.isTTY) { … override_existing_dns_record = true; }`).
- **Watch paths:** "a wildcard (*) … will match zero or more characters", so `apps/web/*` covers nested files. The 20-commit and 3,000-file bypass is on the page. The listed paths cover the web build, which is `vite build` reading only `apps/web` and `@poke-life/*`.
- **Disconnect:** Settings > Builds > Disconnect (Builds page L84-91).
- **The build image:** it preinstalls Node 22.23.4 and 24.22.1 and names no 26.

The full table is `cloudflare-recheck.md` in the logs.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The rollback exit is the revert or fix pull request, but CI's scope guard refuses GitHub's revert, and a fix may change at most 10 files.** `v2-design.md:726` says "The coordinator has a builder open the pull request that reverts or fixes that change. It is reviewed and merged like any other". My probes show the limits:
- A `Revert "<plan PR title>"` pull request, the title GitHub's revert button writes, takes no route: exit 1, "takes none of the routes" (`scripts/guards/plan-scope.mjs`, routes at `:236-335`).
- A `fix(...)` pull request passes only with at most 10 files, each named under `## Scope`. Eleven files give exit 1, "not a small fix".

So a full revert of a large plan PR such as 13c can't pass CI. Merges stay stopped meanwhile, with the site safe on the rolled-back version, until a fix of 10 files or fewer is written. Suggested fix: say that the exit is a `fix(<scope>): …` pull request of at most 10 files named in Scope.

**N2. "Watch the Cloudflare check run on `main` after every merge" meets the watch paths this PR sets.** `v2-design.md:734` says it applies after every merge. GitHub integration L56 says: "when using build watch paths, only projects that trigger a build will generate a check run". A docs-only or API-only merge therefore gets no Cloudflare check run to watch. Suggested wording: "after every merge that touches a watched path". Also, build watch paths are a Workers Builds setting (configuration page L43) that lives in Cloudflare, but they are missing from the list under "Workers Builds' settings are not in the repository" (`:724`).

**N3. The "longer pause" lever has no stated way back.** `v2-design.md:726` says that with the repository disconnected "no merge then builds until he connects it again". Connecting again builds nothing by itself (Builds page L46), so a revert merged while disconnected has no build of its own, and "its build is the one that goes live" can't be met until the next push to a watched path. Suggested fix: say that Kane connects again before the revert merges, or retries its build afterwards.

**N4. The guard condition sits where the guard's builder won't read it.** "The agent guard that refuses deploy commands must allow this credential-free `--dry-run` check" appears only in plan PR 21a (`v2-plan.md:645`). The guard's own item, `docs/process/agent-pipeline.md:217` (with `:63`), doesn't mention it. That is outside this PR's 12 files, so carry it in the guard's brief, or add a line there when that pull request is opened.

## Gates

- **Body:** 35 lines, with the six headings in order and the attribution line. Tradeoffs names what is left and gives `wrangler`'s size. Its figures match the diff (12 files; 75/75; the 230 MB and 159 MB).
- **Commits:** 13 new commits after `9e9ee4e` (the merge and 12 fixes; the brief said fourteen).
- **Private details:** none in the new commits, in the newest comment (7619030513), in the thread reply (4886985418), or in the author's log `pr/58/8cee5fb/fix-20261211T113346Z/`. No private address, port, path, account id or private link. Added links go only to `developers.cloudflare.com`, `github.com` and the public `poke-api.kanenguyen.com` hostname the design already names.

## Not verified

- **Cloudflare:** nothing was run on Cloudflare. That reconnecting builds nothing rests on the page's step "Push a commit … to trigger a build".
- **Wrangler:** not installed and not run.
- **13c's cap:** about 5.5rem rests on my earlier static measurement (SSR markup with the built CSS in headless Chromium). 13c measures it live.
- **CodeRabbit:** it did not read these 13 commits; I am their only reader.

```json
{
  "verdict": "pass",
  "commit": "8cee5fb834546645c7fa57a4b20136dfcd1fc35a",
  "findings": [
    { "id": "N1", "severity": "note", "title": "Rollback exit: plan-scope refuses a GitHub Revert title, and a fix(...) PR is capped at 10 files", "evidence": [{ "file": "docs/v2-design.md", "line": 726 }, { "command": "probe: Revert \"<13c title>\" + Header.tsx; fix(web) with 11 files named in Scope", "output": "takes none of the routes, exit 1; 11 files, more than 10: not a small fix, exit 1" }] },
    { "id": "N2", "severity": "note", "title": "Watching the Cloudflare check run after every merge conflicts with build watch paths; watch paths missing from the not-in-repository list", "evidence": [{ "file": "docs/v2-design.md", "line": 734 }, { "link": "https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/" }] },
    { "id": "N3", "severity": "note", "title": "After Disconnect, connecting again builds nothing until a push; the revert's build may never run", "evidence": [{ "file": "docs/v2-design.md", "line": 726 }, { "link": "https://developers.cloudflare.com/workers/ci-cd/builds/" }] },
    { "id": "N4", "severity": "note", "title": "The guard's dry-run exception is only in plan PR 21a, not in the guard's own item", "evidence": [{ "file": "docs/v2-plan.md", "line": 645 }, { "file": "docs/process/agent-pipeline.md", "line": 217 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "the same 12 files as at 9e9ee4e: 10 documents, docs/process/plan-scope.json and scripts/guards/README.md (label harness); plan-scope --pr 58 exit 0, Route: none needed; the merge brings only main's 7 files" },
    "tests_added": { "result": "pass", "reason": "no code; the scope entries are proven again by guard verdicts at 8cee5fb: 21a and 13c accept their new paths (exit 0), refuse outside paths (exit 1), and a docs: title changing wrangler.jsonc is refused (exit 1)" },
    "failing_first": { "result": "pass", "reason": "with main's scope file the same probes give 21a+wrangler.jsonc exit 1, 13c+Header.tsx exit 1, docs:+wrangler.jsonc exit 0; the author's comment 7619030513 shows the refusals" },
    "no_comments": { "result": "pass", "reason": "no code changed (n/a in substance; this key takes only pass or fail): Markdown and JSON only, with no code comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD: 22 commits, no leaks; the 13 new commits, comment 7619030513, reply 4886985418 and the author's qa-logs fix log hold no private address, port, path, account id or private link" },
    "live_scenario": { "result": "n/a", "reason": "documents and the scope file only; no product path changes and the plan has no live scenario for this PR" }
  }
}
```

Verdict: pass

