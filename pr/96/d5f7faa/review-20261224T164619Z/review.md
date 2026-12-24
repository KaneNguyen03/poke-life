# Review 6498890682 on #96

- Reviewed commit: `d5f7faabe26e59752cafd15f6ab22aae7367122f`
- Submitted: 2026-12-24T16:46:19Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/96#pullrequestreview-6498890682

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit d5f7faabe26e59752cafd15f6ab22aae7367122f, run in a fresh scratch clone of that head (merging `main` 1d6f3605 into it changed nothing).

**Pass.** Both conditions of [the review of `978d9df0`](https://github.com/KaneNguyen03/poke-life/pull/96#pullrequestreview-6498587869) are met, and so are the Notes it could act on. Nothing this round changed gives Kane a choice he did not make or drops one he made. Every string the public reads is now in his captures. The guards and all 27 CI runs on this head are green or skipped. Two limits remain in the new text (N1, N2). Neither needs a change before 21d is built.

Logs: https://github.com/KaneNguyen03/poke-life/tree/4cd069a46a94d4ff9d4e84937c8b9452329c3c5d/pr/96/d5f7faa/review-20261224T164431Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Guard self-tests | `node scripts/guards/{guards,defect-register,doc-links,module-table}.test.mjs` | exit 0 each: 94/94, 17/17, 15/15, 11/11 |
| Guards | `doc-links.mjs`; `pr-title.mjs --title "<title>"`; `plan-scope.mjs --pr 96`; `defect-register.mjs`; `module-table.mjs` | exit 0 each; 242 relative links; `Route: none needed (no product path changed).`; 31 entries, 0 problems |
| Paths | the four "May touch" paths of 21d against `plan-scope.json`'s `21d`, both ways (script) | equal; the table has 32 rows, and `guards.test.mjs:41` pins 32 |
| Unchanged since `978d9df0` | `git diff --stat 978d9df0 HEAD -- docs/process/plan-scope.json scripts/guards/guards.test.mjs docs/decisions.md` | empty |
| Format, secrets, comments | `prettier --check` on the five files; `gitleaks git . --log-opts="origin/main..HEAD"`; added non-Markdown lines with a comment marker | exit 0; no leaks; none |
| The merge | `gh api …/commits/d5f7faab`; `git diff --name-only 60eabcb9 d5f7faab` | `verified=true`, `reason=valid`, committer GitHub, parents `60eabcb9` and `1d6f3605` (`main`). Its 16 files all sit under `evals/planted/` or are `.github/workflows/planted-defects.yml`. Their names match `e12408ad..1d6f3605`. None of the PR's five files changes. Outside those five, the head equals `main` |
| CI on `d5f7faab` | check runs, read after the last job finished | 25 success, 2 skipped (`CodeRabbit`, `publish`), 0 failed |
| The source check's tools | decode and compare two 1200 × 630 PNGs from the samples Kane was shown, with `PNG` from `playwright-core/lib/utilsBundle` and with `sharp` | both decoders: itself `[0, 0]`, against the other sample `[188610, 251]` (differing pixels, largest channel difference); no picture made |
| The Live `curl` lines | `npm run dev -w @poke-life/web`, then the line's two commands with the file name changed | below |

CI on `d5f7faab`, by name: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit: success. CodeRabbit, publish: skipped. CI on `60eabcb9`: 24 success, 2 skipped.

**`planted-defects-e2e`.** This is the first PR since #92 with no path the new tier counts. Its scope step runs this shell line:

```sh
node "$scope" --root . --event "$EVENT" --base "$BASE_SHA" \
  --cases evals/planted/cases --cases /tmp/planted-base/evals/planted/cases \
  2>&1 >> "$GITHUB_OUTPUT" | tee -a "$GITHUB_STEP_SUMMARY"
```

It printed `e2e-scope: skipped, no build: nothing an e2e case rests on changed (5 paths: documentation; guards, QA scripts and the dev-env test)`.
- The job ended `success`. Its scope step succeeded, and steps 5 to 10 (install, Chromium, database, runner, summary, upload) were skipped.
- The decision fits: four paths are under `docs/`, and one is under `scripts/guards/`.
- The same command in the clone prints the same line and `run=0`.

## The findings of the last review

**S1, met.**
- `docs/v2-plan.md:784` now reads "Kane chose only that the photo note goes in the description under the picture (decision 26)." That is his "Trong dòng mô tả dưới ảnh".
- `docs/v2-design.md:527` now reads "…in the place Kane chose for the photo note (decision 26). Using the footer's sentence as the words is the builders' choice (plan PR 21d)."
- I read every sentence that names Kane at this head: in 21d (`:764` to `:820`), §7.4.7, §7.4.11, §13 and decision 26 (log `kane-sentences.txt`).
  - Each one either rests on "Mẫu 2, tô poke" or "Trong dòng mô tả dưới ảnh", or is an instruction to the build.
  - None gives him another choice. `:764` keeps both of his choices.
  - Decision 26 and §13 have not changed since `978d9df0`.
- The author's list of added or changed sentences is right. It leaves out one: `:813`, "captures that put before Kane every public string the head sets". That sentence is an instruction to the build, the same class as the ones listed.

**S2, met.**
- `og:image:alt` is marked as the builders' wording (`:786`).
- Its first half, "Salmon poke bowl, from above", is the menu hero's alt text in design §7.4.7 (`docs/v2-design.md:559`), letter for letter. The two halves join to the tag's value at `:778`.
- The tags "The page head" sets, sorted by what the public reads:

| Tag | The public reads it? | In the captures (`:813`–`:819`) |
| --- | --- | --- |
| `<meta name="description">` | yes | yes |
| `og:title` | yes | yes |
| `og:description` | yes | yes |
| `og:image:alt` | yes, through a screen reader | yes |
| `<title>` "Poke Life v2" (kept) | yes | yes |
| `og:url` | an address; some previews print its host | no. It is not words, and he saw the host in the samples |
| `og:type`, `og:image`, `og:image:width`, `og:image:height`, `twitter:card` | no | n/a |

- No string the public reads is missing from the captures.
- The labels for `og:title`, `og:description` and `og:image:alt` are true.
- The labels for `<meta name="description">` and `<title>` are true but each names one place (N2).

**N1 to N7, as written.**
- N1: met, quoted above.
- N4: met. `:784` now says "A previewer that skips `og:description` may fall back to it; no service the builders read documents that."
- N6: met. `:106` reads "21d with 22 (21b has merged)", and 21b merged as #91.
- N7 is `main`'s.
- N2: met, at `:792`, `:810` and `:811`. "Around 30 minutes" is my quotation, and it is exact: Slack's robots page reads "Responses to these requests are cached globally across the service for around 30 minutes" (read 2026-12-24, as the plan says). The sentence is fit for a plan to carry because it says whose reading it is. The half-hour rule rests on Slack's page alone, and the sentence before it says only that "an app may keep a link's preview for a while".
- N5: met.
  - `npm run -s dev:env -- --get POKE_WEB_PORT` prints the port alone: exit 0, digits only, nothing on stderr.
  - With the web dev server up, the line's two commands give these results:

| File | First command | Second command |
| --- | --- | --- |
| `/favicon-16.png` | `HTTP/1.1 200 OK`, `Content-Type: image/png` | `1f7e0e5c…`, the file's own sha256 |
| `/apple-touch-icon.png` | `HTTP/1.1 200 OK`, `Content-Type: image/png` | `6163a6bc…`, the file's own sha256 |
| `/share.png`, not in the tree at this head | `200` with `Content-Type: text/html` | the HTML page's sha256 |

  - The last row shows why the line asks for `image/png` and not only 200: a missing file answers with the page itself.
- N3: met as a check the build can run with what is installed (N1 below for its pass rule).
  - Playwright 1.65.1 and its Chromium build `chromium-1255` are installed: the build the samples' README names.
  - `PNG` (pngjs) comes from the exported subpath `playwright-core/lib/utilsBundle`. `sharp` 0.35.5 comes from `wrangler` > `miniflare`. A canvas in the page would also do. Each can count differing pixels, so no package is added.
  - The render and the comparison stay uncommitted, as `:768` and `:802` say, so no file outside "May touch" is needed.
  - The sample's photo and lockup are byte for byte the repository's (`88953f58…`, `9262d677…`).
  - The 1 % has no source in the plan, and no check in `e2e/` or `playwright.config.ts` sets a pixel budget. It is the builders' number, 7,560 pixels.

**The body:** 39 lines with the attribution, the headings in order, and the same text as in round one. Each statement still matches the pages.

**CodeRabbit** did not review this head. Its check run is `skipped` ("Review skipped: manual review required for this OSS repository"), and its summary still covers `978d9df0`. There is nothing to class.

## Notes

**N1. The source check's pass rule is a limit; no change is needed before the build.** `docs/v2-plan.md:803` and `:804`.
- "Every differing pixel lies on an edge" gives no distance. The PR comment reports a count and a largest difference, not where the pixels are, so a reviewer who wants to judge "on an edge" must render the page again.
- `:804` names "the photo's decode or its scaling" as causes that move edge pixels. A different decode or scaling changes pixels across the photo, and `:803` fails exactly that.
- Neither gap bites under the setup the section prescribes. It is the same Chromium build that drew the sample, with the same photo and lockup files, so a faithful page should differ little or not at all.
- The shipped picture is held by its sha256 whatever this check shows (`:797`, `:804`).

**N2. Two capture labels each name one place; no change is needed before the build.** `docs/v2-plan.md:816` and `:818`.
- `<title>` "Poke Life v2" is labelled "the browser tab's title". Google lists "Content in `<title>` elements" first among the sources of a search result's title link ([title links](https://developers.google.com/search/docs/appearance/title-link), read 2026-12-24).
- The meta description is "the line a search result shows". Google says it "may also use" it, and builds the snippet "primarily" from the page ([snippets](https://developers.google.com/search/docs/appearance/snippet)).
- Kane reads both strings before the merge either way. The `<title>` is the one the site has today.

## Not verified

- Whether `share.html` can reach zero differing pixels. I made no render, because the brief asks that no picture be made.
- A real preview in a real app: the site is not live.
- `npm run lint`, `typecheck`, `test`, `build` and the e2e suite were not run locally. CI ran each on this head and passed. This PR changes no product file.
- The full Live line (`npm run db:reset`, `npm run dev`): I started only the web dev server, which is enough for the two `curl` commands.

```json
{
  "verdict": "pass",
  "commit": "d5f7faabe26e59752cafd15f6ab22aae7367122f",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the source check's edge rule has no measure; a limit, no change needed before the build",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 803 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the <title> and meta description labels each name one place; a limit, no change needed",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 818 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "five files; plan-scope --pr 96 prints Route: none needed (no product path changed); the merge brings only main's files" },
    "tests_added": { "result": "pass", "reason": "guards.test.mjs:41 pins row 21d; this round changes no test or harness file; 94/94" },
    "failing_first": { "result": "pass", "reason": "93/94 with 32 !== 31 before line 41 changed, 94/94 after (round one, reproduced then); nothing new to show" },
    "no_comments": { "result": "pass", "reason": "no comment line added outside Markdown" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on origin/main..HEAD: no leaks; no .env tracked" },
    "live_scenario": { "result": "n/a", "reason": "no product path changes; the live scenario is plan PR 21d's" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: route none" }
  }
}
```

Verdict: pass

