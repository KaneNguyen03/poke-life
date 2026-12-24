# Review 6499500019 on #97

- Reviewed commit: `2d6178a7d7d42fcbd32685c6f28379b74f313b7e`
- Submitted: 2026-12-24T17:51:40Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/97#pullrequestreview-6499500019

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 2d6178a7d7d42fcbd32685c6f28379b74f313b7e, run in a fresh scratch clone of that head on the shared build host (the head already holds `main` `38d2a5cf`, so the merge is a fast-forward).

**Pass.** None of the five errors in the brief holds, every run at the head is green, and nothing private is in the change. `share.png` is the file Kane saw, byte for byte. The ten tags are the section's, letter for letter, and the app writes nothing to the head at run time. The new case turns red on both breaks the section names, and on 8 of the 10 others I tried. The author's captures are the built head's own strings, drawn by a script. The five Notes need no change before the merge.

Logs: https://github.com/KaneNguyen03/poke-life/tree/83088b3e280ee0fbd7084dc4b9a1feec238850f3/pr/97/2d6178a/review-20261224T174907Z

## What I ran

| # | Check | Command | Result |
| --- | --- | --- | --- |
| 1 | install | `npm ci` | exit 0 |
| 1 | lint, typecheck, unit, build, lint after build | `npm run lint`, `typecheck`, `test`, `build`, `lint` | all exit 0; unit 11 + 204 + 150 + 648 tests pass |
| 1 | the new case | `npx --no-install playwright test e2e/header.spec.ts -g 'share image'` | 1 passed |
| 1 | whole e2e suite | `npx --no-install playwright test` | 32 passed (2.1 min), as the author reports |
| 1 | guards | `node scripts/guards/guards.test.mjs`; `plan-scope.mjs --pr 97`; `pr-title.mjs`; `doc-links.mjs` | 94/94; `Route: plan PR 21d (…)`, `4 changed, 0 outside the section.`; `PR title ok`; exit 0 (242 relative links) |
| 1 | CI on the head | `gh api …/commits/2d6178a7…/check-runs` | 25 jobs success: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. Skipped: CodeRabbit, publish (tag only). CI's e2e log shows the new case ✓ and `32 passed`. |
| 2 | the picture | `sha256sum`, `cmp`, a PNG chunk walk in Python | see item 2 |
| 3 | source page | rebuilt the expected page from the sample with the three substitutions; `diff`; my own render | see item 3 |
| 4 | the head, built and served | Python HTML parse of `apps/web/dist/index.html`; Playwright on `vite preview`; `wrangler dev --local` | see item 4 |
| 5 | breaks | 12 changes, one at a time, web rebuilt, the new case run, then reverted | see item 5 |
| 6 | captures | replayed the author's capture script on my own build | byte-identical PNGs; see item 6 |
| 7 | blast radius | workflows, `wrangler.jsonc`, the GitHub API | see item 7 |
| 9 | hygiene | `git diff … \| grep -E '^\+.*(//\|/\*\|#)'`; `gitleaks git . --log-opts=origin/main..2d6178a7` | no comment added (the hits are URLs and colour values); `no leaks found`, 2 commits |
| live | the section's Live lines | `npm run db:reset`, `npm run dev`, the two `curl` lines | 3 of 3 hold, table below |

**1. Verification repeated.** Everything the author reports holds at the head: lint, typecheck, test, build and lint after the build all exit 0. The suite runs 32 of 32 and the guards 94 of 94. `plan-scope` prints the author's two lines. No package file changed, so I did not run `npm install --package-lock-only`.

**2. The picture.** `apps/web/public/share.png` and sample 2's `share.png` (from the samples Kane was shown) are both 285,513 bytes. Both have sha256 `67c71f462b8d2a02b6bdb2e286807df52411134b501c7bf00a066c2aac1038ef`, and `cmp` says the two are identical. Its IHDR gives 1200 × 630, which matches `og:image:width` 1200 and `og:image:height` 630, at 8-bit RGB with no interlace. The file has only three chunk types: `IHDR` (1), `IDAT` (71) and `IEND` (1). It has no text, time, colour-profile or EXIF chunk and no bytes after `IEND`, so it holds no metadata.

**3. The source page.**
- **The whole difference.** I rebuilt the page from the sample's `page.html` and `share.css` by making only the author's three substitutions. Then I ran `diff` against `docs/design/logo/share.html`: it found no difference.
  - The stylesheet is inlined, and its 6 font addresses become `../../../apps/web/public/fonts/…`.
  - The photo becomes `../../../apps/web/public/images/products/classic-salmon-1024.webp`.
  - The lockup becomes `lockup.svg`.
- **The files those addresses name.** Each is tracked in the repository and byte-identical to the sample's own copy: the six fonts, the webp and `lockup.svg`.
- **No network and no outside path.** No `http(s)` address in the page, other than the SVG namespace. During my render, Chromium asked for exactly three `file://` addresses, all inside the clone: the page, the webp and `lockup.svg`. The fonts are never asked for (N2).
- **My render.** A scratch script outside the clone ran the repository's Playwright Chromium 159.0.8154.6 at 1200 × 630, device pixel ratio 1. It compared the result with `share.png` using `PNG` from `playwright-core/lib/utilsBundle`.
  - **0 of 756,000 pixels differ, and the largest channel difference is 0.**
  - The render's sha256 is `67c71f46…1038ef`, the same bytes as `share.png`. That matches the author's source check.
  - It passes the section's rule: no pixel differs, on an edge or off one.
  - I kept the render (`my-render-of-share-html.png`) and the marked comparison (`my-diff-render-vs-share-png-magenta-marks.png`, which has no magenta) beside this review.
- **The `<title>` and the fonts.** Nothing in them is unfit to publish, but both are leftovers from the sample (N2).

**4. The head, as the public gets it.**
- **The built file.** `apps/web/dist/index.html` holds the ten tags in the section's order, and each name and value equals the section's line exactly. I compared them by parsing both with Python's `html.parser`: `lists equal: True`. They follow `apple-touch-icon`, and `<title>Poke Life v2</title>` is unchanged from `main`. The description is 55 characters, as the section says.
- **In the running build.** I used `vite preview` with the built API, opened `/`, `/build`, `/orders/<uuid>` and `/admin/catalog` (which goes to `/admin/login`), and waited for the header link and network idle plus 2 s.
  - Each address holds 1 `<title>` ("Poke Life v2"), 1 `meta name="description"`, 1 of each of the eight `og:` tags and 1 `twitter:card`.
  - No `meta` or `title` sits outside the head.
  - A MutationObserver set before any script saw only the parser's own nodes in the head, so the app writes nothing there.
  - In the source, the app's only document-level write is `document.documentElement.lang` (`apps/web/src/shared/i18n/i18n.tsx:51`).
- **Served as production serves it.** I ran `wrangler dev --local` on this checkout's ports, serving `apps/web/dist` with `public/_headers` under `wrangler.jsonc`.
  - `/share.png` answers `200`, `Content-Type: image/png`, with sha256 `67c71f46…1038ef`.
  - Its headers are `Cache-Control: public, max-age=0, must-revalidate`, an `ETag`, `content-security-policy: img-src 'self' data:` and `referrer-policy: no-referrer`.
  - A missing file, `/no-such-file.png`, answers `200 text/html; charset=utf-8` with the page itself (sha256 `6b852a1d…`). It does the same with `Accept: image/png`.
  - `vite preview` gives the same answers, with `Cache-Control: no-cache` and without the `_headers` lines.
- **The missing-file case.** The test and the live check can each tell a missing file from the real one. Under break X9 the test turned red on `"text/html"` and `6b852a1d…`. The live check's `curl -sI` would show `text/html`, and its `sha256sum` would show `6b852a1d…`.

**5. The test bites.** Full lines are in [`18-breaks.log`](https://github.com/KaneNguyen03/poke-life/blob/83088b3e280ee0fbd7084dc4b9a1feec238850f3/pr/97/2d6178a/review-20261224T174907Z/18-breaks.log). For each break I made the change, ran `npm run build -w @poke-life/web` and the new case, then ran `git checkout`. Afterwards the tree was clean.

| Break | Exit | Red line |
| --- | --- | --- |
| X1 (section) the note dropped from `og:description` | 1 | `-     "Build your own poke bowl. Dish photos are AI-generated.",` / `+     "Build your own poke bowl.",` at `header.spec.ts:262` |
| X2 (section) `docs/design/logo/lockup.png` in place of `share.png` | 1 | sha `-   "67c71f46…"` / `+   "bda01a27…"` at `:284` |
| X3 `og:image` at `/favicon-48.png` (exists) | 1 | `+     "https://poke.kanenguyen.com/favicon-48.png",` at `:262` |
| X4 alt text cut to "Salmon poke bowl, from above" | 1 | `+     "Salmon poke bowl, from above",` at `:262` |
| X5 `twitter:card` removed | 1 | `-     "twitter:card",` at `:262` |
| X6 a second `<meta name="description">` after `<title>` | 1 | `+     "Order poke online.",` at `:262` |
| X7 `share.png` re-encoded, same pixels (282,606 bytes) | 1 | sha `+   "06b3e7a1…"` at `:284` |
| X8 `<title>` changed to "Poke Life" | **0** | survives (N1) |
| X9 `share.png` deleted, so the SPA fallback answers | 1 | `+   "text/html",` at `:284` |
| X10 `og:image:height` 631 | 1 | `+     "631",` at `:262` |
| X11 the ten tags moved above the icon links | **0** | survives (N1) |
| X12 a React 19 `<meta property="og:title">` hoisted from `main.tsx` at run time | 1 | `+     "Poke Life v2 menu",` at `:262` (one run) |

On `main`'s code (`main`'s `index.html` and no `public/share.png`), the case is red with `- Expected - 42 / + Received + 1` ([`19-before-change.log`](https://github.com/KaneNguyen03/poke-life/blob/83088b3e280ee0fbd7084dc4b9a1feec238850f3/pr/97/2d6178a/review-20261224T174907Z/19-before-change.log)). The test reads none of its expected values from the code under test.

**6. The captures Kane reads.**
- **How I compared the strings.** I ran the author's capture script, unchanged except for its output folder, against my own build. It reads the head from `apps/web/dist/index.html` in Chromium and writes each string with `textContent`.
  - Its `head-values.json` equals the author's, key for key.
  - Both PNGs came out byte-identical to the author's captures: `4605a205…c760` and `0a9e2f69…cacc`.
  - So each string in them is the built head's value. I also read each one in the picture against the section's line.
- **The five strings.** `og:title` "Poke Life"; `og:description` and `<meta name="description">` "Build your own poke bowl. Dish photos are AI-generated."; `og:image:alt` "Salmon poke bowl, from above, with the Poke Life mark and name"; `<title>` "Poke Life v2". All five equal the head.
- **The labels.**
  - All are true. The `<title>` label names the browser tab and says search engines usually use it as the result's title.
  - The description's label says a search engine may show it or write its own line. Both points answer Note N2 of the review of #96.
  - The `og:image:alt` label is a little stronger than the section (N3).
- **The mock.** Both phone frames read "Mô phỏng … (HTML, không phải ứng dụng thật)". The lede says real apps may cut or hide the description.
  - It shows `dist/share.png`, `og:title`, `og:description` and the host from `og:url`, and nothing else from the head.
- **Strings neither capture shows.** On the site, none a person reads. `og:type`, `twitter:card` and the width and height are machine values, and the full `og:url` appears in the mock only as its host. In the public repository, `share.html`'s `<title>` and its two `alt` texts are new, and Kane has not seen them (N2).

**7. What a merge changes outside the repository.**
- **Workflows that run on a push to `main`.** These are agent-guard, ci, defect-register, docs, planted-defects, pr-guards, qa-log and qa-scripts, plus test-logs through `workflow_run`.
  - None deploys. No workflow names `wrangler`, Cloudflare or a deploy step.
  - `release.yml` pushes an API image to GHCR only on a `v*` tag.
  - `qa-log` and `test-logs` write to the `qa-logs` branch.
- **What GitHub shows.** The repository has 0 deployments, 0 environments, 0 webhooks and no Pages site.
  - The last five first-parent commits on `main` (`38d2a5cf`, `1d6f3605`, `e12408ad`, `601ecc57`, `69c01c0b`) carry only `github-actions` check runs and no commit status.
  - `poke.kanenguyen.com` does not resolve from this host.
- **The author's account holds as far as GitHub shows it:** a merge deploys nothing today. "Workers Builds is not connected" is an inference from that absence. I cannot see Cloudflare's dashboard: a Workers Builds connection, a deploy hook or DNS.
- **If a build were connected to `main`.** A merge would publish all of `apps/web/dist` under `wrangler.jsonc`'s `custom_domain` route, which means everything on `main`, not this change alone. The public would get the new head on every address and `/share.png`, and a pasted link would show Kane's picture with "Poke Life" and the description.

**8. The section followed.** `docs/process/plan-scope.json` lists exactly four paths for 21d, and these are the four changed paths (M, A, A, M). No `package.json` or lockfile changed. No render script, image tool or package is committed.

**9. Hygiene.**
- No code comment was added.
- The body is 36 lines with the six fixed headings in order, and its figures match mine.
- No added line, commit message or body line names a host path, port or private address.
- CodeRabbit was asked at 17:24 and answered "Review limit reached", so there are no findings to class (N5).

**10. `planted-defects-e2e` on the head**, [job log](https://github.com/KaneNguyen03/poke-life/actions/runs/51631526686/job/159591754782).
- The scope step's decision reads `e2e-scope: runs: apps/web/index.html is read by the build, the database or the e2e tests`.
- All five cases are `CAUGHT`: `p87-suggest-guard-released-before-reread` (23.9 s), `p87-suggest-ingredients-reread-on-mount` (16.2 s), `p87-suggest-reread-removed` (33.6 s), `p87-suggest-reread-skipped-before-first-read` (13.1 s) and `p89-suggest-count-before-first-read` (13.1 s).
- The run's own line is `planted defects (e2e): 5/5 caught, 0 problems, 124 s`. The job ran from 17:09:42 to 17:12:53, which is 3 min 11 s.

**Live scenario** (`docs/v2-plan.md`, PR 21d, "Live"), run after `npm run db:reset` (exit 0) and `npm run dev`:

| Condition | Expected | Actual | |
| --- | --- | --- | --- |
| the source of `/` shows each tag | the ten tags | all ten with their values, and `<title>Poke Life v2</title>` | pass |
| `curl -sI …/share.png` | 200, `content-type: image/png` | `HTTP/1.1 200 OK`, `Content-Type: image/png`, `Content-Length: 285513` | pass |
| `curl -s …/share.png \| sha256sum` | `67c71f46…1038ef` | `67c71f462b8d2a02b6bdb2e286807df52411134b501c7bf00a066c2aac1038ef  -` | pass |

## Blockers

None.

## Should fix

None.

## Notes

**N1. The new case pins the ten tags, not the `<title>` or the tags' place.** See `e2e/header.spec.ts:262` and `apps/web/index.html:40`.
- Under X8 (`<title>` changed to "Poke Life") and X11 (the tags moved above the icon links), the case passes, with exit 0 in `18-breaks.log`.
- The section's Verification asks only for the tag list, so this PR meets its bar.
- If a later PR should keep "Poke Life v2", the case could add `document.title` to its list.

**N2. `docs/design/logo/share.html` keeps the sample's leftovers.**
- `:5` is `<title>Poke Life share image, sample 2: the bowl</title>`.
- The six `@font-face` rules at `:7` to `:44` never load: my render reports all six `unloaded`, because no live text uses them. The lockup is an `<img>` (`:98`) whose SVG embeds its own `data:font/woff2`.
- `.square` (`:74`), `.display` (`:81`) and most of the `:root` tokens are unused.
- None of this asks the network for anything or shows anything private. Keeping the page byte-faithful to the sample is why the render is byte-identical.
- Tidying it is a matter of taste for a later PR, and the source check would have to run again.

**N3. The capture's `og:image:alt` label is unconditional.** It reads "Điều trình đọc màn hình đọc lên thay cho ảnh", while the section adds "wherever an app passes the alt text on" (`docs/v2-plan.md`, PR 21d, "`og:image:alt`"). It follows the label the section's capture list gives, so it is not false. Kane may read it as always.

**N4. The author's evidence comment names a folder of the build machine.** Its "Captures for Kane" paragraph gives the captures' folder under the build user's home. That is a folder name, with no user, host or port, so it is harmless. Future comments can say "on the build host" alone.

**N5. CodeRabbit did not review this head.** The owner's `@coderabbitai review` at 17:24 got "Review limit reached", so I had no findings to class.

## Not verified

- **Cloudflare's side.** I could not see whether a Workers Builds connection, a deploy hook or a DNS record exists. GitHub shows none, and the host does not resolve.
- **A real preview in a real app.** The section defers it until after the first deploy.
- **X12 ran once.** It shows that the case catches a head tag React hoists at mount, but I did not measure how its timing varies.
- **Load.** I started the first new-case run at a 1-minute load of 7.27 because I misread the gate. Every later heavy step started at 6 or below.

```json
{
  "verdict": "pass",
  "commit": "2d6178a7d7d42fcbd32685c6f28379b74f313b7e",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the new case pins the ten tags, not <title> or their place after the icon links (X8, X11 survive)",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 262 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "share.html keeps the sample's title and six font rules that never load",
      "evidence": [{ "file": "docs/design/logo/share.html", "line": 5 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the capture's og:image:alt label is unconditional where the section qualifies it",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the author's evidence comment names a folder of the build machine",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "CodeRabbit hit its review limit and did not review this head",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route: plan PR 21d, 4 changed, 0 outside the section; plan-scope.json 21d lists exactly the four changed paths" },
    "tests_added": { "result": "pass", "reason": "e2e/header.spec.ts:248 pins the ten tags and /share.png (200, image/png, sha256); red on main's code (- Expected - 42)" },
    "failing_first": { "result": "pass", "reason": "the author's breaks log shows both section breaks red (exit 1, the diff lines) and the head 32/32 green; I reproduced both and 8 more" },
    "no_comments": { "result": "pass", "reason": "added-line grep hits only URLs and CSS colour values; no code comment added" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git origin/main..2d6178a7: 2 commits, no leaks; no .env tracked (only .env.example); share.png has no text chunks" },
    "live_scenario": { "result": "pass", "reason": "after db:reset and npm run dev: the source of / shows the ten tags; curl -sI /share.png 200 image/png; sha256 67c71f46...1038ef" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan route, PR 21d" }
  }
}
```

Verdict: pass

