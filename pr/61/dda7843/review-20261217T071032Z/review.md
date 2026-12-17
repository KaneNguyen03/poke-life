# Review 6386664333 on #61

- Reviewed commit: `dda78431833d0b0fc1bf2d27ebfb19b0443406b3`
- Submitted: 2026-12-17T07:10:32Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6386664333

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit dda78431833d0b0fc1bf2d27ebfb19b0443406b3, run in a fresh scratch clone on codebox merged with `main` 6b7598c (the same tree, `36389e84`).

**Pass with conditions.** B1, S1, S2 and S3 of the [first review](https://github.com/KaneNguyen03/poke-life/pull/61#pullrequestreview-6382257285) are fixed and hold on a production build as well as the dev server, and every run is green at this head. One condition: the header e2e probe now clips each box by its overflow-clipping parents, and that lets a control cut off inside the header pass (S1).

Logs: [review logs](https://github.com/KaneNguyen03/poke-life/tree/faac3b43ff9465b2186930517ca87e4ad5701029/pr/61/dda7843/review-20261217T062915Z). `live/` holds the measurements as JSON, `mutants/` each break with its diff and output, `tools/` the scripts, `compare/` the crops; the captures are recorded by name, size and sha256 in `not-kept.txt`.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit | `npm test` | exit 0: 754 (contracts 11, domain 191, api 116, web 436) |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0: 268 passed |
| E2E | `npm run db:reset`, `npm run test:e2e` | exit 0: 14 passed (1.5 min), the long-name case included |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0: 75/75 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 61` | exit 0: plan PR 13c, 18 changed, 0 outside |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact`, and over `d0ce95f..HEAD` | exit 0, exit 0: no leaks |
| History | `git merge-base --is-ancestor d0ce95f HEAD` | true: no force-push |
| Merge of `main` | `git diff --name-only d061a3f^1 d061a3f` | `docs/quality/README.md` and four files under `scripts/qa/`, exactly `main`'s side of #60; no file of this PR |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `36389e84`, the tree I tested |
| CI | `gh pr checks 61` | every job passes on dda7843: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. The `e2e` job (run 49967030957) prints `✓ 2 [chromium] › e2e/header.spec.ts:118:5 › header › the longest name the contract allows, 100 characters, is cut …` |

### Live scenario, from `npm run db:reset`, then `npm run dev`, one browser context

| Plan condition | Expected | Seen | |
| --- | --- | --- | --- |
| Reference bowl | 924 kcal, 186,000 ₫ | `924 kcal`, `186,000 ₫`, as in the first review | pass |
| Cucumber at 3 | + disabled, "Max 3" | disabled, "Max 3" visible | pass |
| Add it, then Classic Salmon | two lines | Custom bowl 186,000 ₫, Classic Salmon 159,000 ₫, subtotal 345,000 ₫, count 2 | pass |
| One solid brand action | §7.4.1 | `/build` "Add to cart", `/` "Try the demo", `/cart` "Checkout", light and dark | pass |
| Targets at 390 | at least 44 × 44 | 0 under on `/build`, `/`, `/cart` | pass |

### Breaks (each applied alone, run, reverted; nothing pushed)

Unit, `npm test -w @poke-life/web` (436 tests on the head):

| # | Change | Result |
| --- | --- | --- |
| U4 | The cart renders its own stepper (main's markup) | killed: "makes "Checkout" the one solid brand action and draws each line's stepper with the shared Stepper" |
| U8 | Banner "Build a bowl" solid | killed: "keeps one solid brand action: "Try the demo" when signed out, none once a demo runs" |
| U9 | Bar without `scroll-padding-bottom` | killed: "sets scroll-padding-bottom from the phone bar, so a focused control never hides under it" |
| U16 | Cart "Remove" solid | killed: "makes "Checkout" the one solid brand action and draws each line's stepper…" |
| U12 | Disc ring removed | killed: "rings every ingredient disc with a 1 px line…" |
| U14 | Header name caps removed | killed: "cuts the signed-in name with an ellipsis at the caps measured for one row…" |
| U18 | Unavailable product dims its whole card | killed: "dims only the photo of an unavailable product…" |
| U20 | Loading line without `min-h-svh` | killed: "holds the screen's height under the loading line…" |
| N7 | Banner removed, a `/build` link added elsewhere on the menu | killed: "links the build-your-own banner to /build and leads with the Classic Salmon hero, loaded first" |
| A1 (mine, shared stepper) | The cart imports a copy of `Stepper` with the same classes and − enabled at 1 | survived (436 of 436) |
| B2 (mine, one solid action) | Menu card "Add to cart" solid | killed: "keeps one solid brand action…" |
| B3 (mine, one solid action) | Builder "Start from" buttons solid | survived |
| B4 (mine, one solid action) | Empty cart's "Build a bowl" quiet (no main action) | survived |
| C1 (mine, scroll padding) | `scroll-pb-26` → `scroll-pb-6` | killed: "sets scroll-padding-bottom from the phone bar…" |
| H1 (mine) | `truncate` removed from the name | killed: "cuts the signed-in name with an ellipsis…" |

Header e2e, `npm run build -w @poke-life/web` then `npx playwright test e2e/header.spec.ts`:

| # | Change | Result |
| --- | --- | --- |
| M44 | `min-w-0` removed from the session block, which is `d0ce95f`'s header (the only difference in `Header.tsx`) | killed: the long-name case lists "Signed in as Nguyễn Thị Minh Khai… past the edge" (en) and "Đã đăng nhập: Nguyễn Thị Minh Khai… past the edge" (vi) in all six cells; the first case passes |
| M41 | Slot badge `-mt-1` → `-mt-8`, over the "Poke Life" text | killed: "Poke Life / Customer view" |
| M38 | English cart breakpoint `@max-[17.75rem]` → `@max-[10rem]` | killed: "Poke Life / Cart0", "Customer view / Cart0" at en 390 px 200 % |
| M39 | Vietnamese cart rule removed | killed: "Giao diện khách hàng / Giỏ hàng0" at vi 320 and 360 px |
| M40 | The nav's `flex-wrap` removed | killed: "Cart0 past the edge" |
| M43 | The nav's `flex-wrap` → `overflow-hidden` (no wrap, clipped) | **survived** (2 passed): S1 |
| M45 | Slot badge 2 px higher (`-mt-1.5`) | survived, as intended: the badge stays clear of the text (below) |

## Blockers

None.

## Should fix

**S1. The header probe's new clipping lets a control cut off inside the header pass.** `e2e/header.spec.ts:30` (`drawnBox`, through line 43) shrinks every box to each ancestor inside the header whose `overflow-x` is not `visible`. That keeps the truncated name from reading as past the edge, but it applies to every element. M43 gives the nav `overflow-hidden` instead of `flex-wrap`. At 390 px with 200 % text the cart pill then spans 254 to 476 px while the nav, which clips it, ends at 358 px: 118 px of the pill (label and count) are cut off in English, 177 px in Vietnamese (`mutants/probe-M43.json`). The head's case passes (`mutants/M43-nav-no-wrap-clipped.log`, exit 0, "2 passed"). `d0ce95f`'s case, run on the same build, fails with "Cart0 past the edge", "Đơn hàng past the edge" and "Giỏ hàng0 past the edge" (`mutants/M43-old-probe.log`). An element clipped away entirely is worse off: its drawn box is under 1 px, and `shown` drops it unreported. Fix: clip only by an ancestor that truncates on purpose (its `text-overflow` is `ellipsis`, the name's span), or report any `a` or `button` whose drawn box is smaller than its own box as "cut off". The probe also uses `overflow-x` for the vertical clip; once the clip is limited to the name that no longer matters.

## Notes

N1. Coverage of the rules S1 named in the first review, by my own mutants. The one-solid-action rule is now pinned for the menu, signed out and with a demo, and for the cart with lines, the states the first review asked for. It is not pinned for the builder (B3: solid "Start from" buttons pass) or for the empty cart (B4: no solid "Build a bowl" passes). Both states hold today: live, `/build` shows only "Add to cart" solid, and in the first review the empty cart showed only "Build a bowl". The cart's stepper test compares the shared `Stepper`'s classes, so a copy with the same classes and − enabled at 1 passes (A1); the cart has no test of − at 1. Add those three to the same tests if convenient.

N2. No CodeRabbit review of the new commits. Its check reads "skipping", and its summary comment (updated at 04:38 UTC for `d0ce95f..dda7843`) says "Review limit reached". Its older thread on the banner test (my first review's N7) has the author's reply from 12 December; the fixes comment answers the rest, and the banner test now reads inside the banner's section (N7 below).

N3. My own slip, not the author's. The saved logs of this review hold `coderabbit-summary.md`, a copy of CodeRabbit's public summary comment on this PR. That comment has a link whose `scope=` value is token-shaped (`ghh_…`). The value is already public in comment 7643748290, and `ghh_` is not one of GitHub's token prefixes, but it should not have been saved; `qa-logs` keeps it. I did not save it in the first review's logs.

## The first review's findings at this head

- **B1, fixed.** `min-w-0` on the session block, `apps/web/src/app/Header.tsx:61`. Signed out, then signed in with "Demo guest" and names of 20, 40 and 100 characters (the contract's maximum, rewritten in the API's answers in the browser), at 320, 360, 390, 768, 1024, 1199, 1200 and 1440 px, en and vi, text at 100 and 200 %: 160 cells on the dev server and 160 on a production build (`vite preview` with the built API). No cell scrolls sideways, and the header is one row at 1200 and 1440 px for every name (`live/10-longname-dev.json`, `live/10-longname-prod.json`). The 100-character name is cut with an ellipsis at every width, and every long name is cut at 1200 and 1440 px (92 px, then 132 px wide). Below 1200 px a name that fits is shown whole: the 20-character name on phones, and the 40-character one at 360 and 390 px with 100 % text. For a short name and signed out, nothing moved: the header's height equals my first review's in all 28 cells both runs share. The new e2e case is red with `d0ce95f`'s header (M44), green on the head, and passes in CI's `e2e` job. Its title says "is cut" while it asserts no overlap and nothing past the edge; the cut itself is pinned by `Header.test.tsx` ("cuts the signed-in name with an ellipsis…", red when `truncate` goes, H1).
- **S1, fixed** for the rules and states named (U4, U8, U9, U16 red); N1 above.
- **S2, fixed, and bounded.** The wordmark link is measured by its text (a `Range`) only against an element with no pointer events; every other pair keeps its boxes, so the link's 44 px box still counts against the cart and the nav. On the head the text's bottom sits 3.6 px above the badge at 100 % text and 7.2 px at 200 % (`mutants/probe-head.json`). The case therefore turns red only when the badge reaches more than 1 px into the text. A 1 px change of the wordmark's box changes nothing for that pair, which no longer reads the box. M45 (2 px) passes and M41 (28 px) fails; M38, M39 and M40 still fail.
- **S3, fixed.** The four lines use `max-w-(--container-prose)`. At 1440 px each computes `max-width: 544px`, §7.4.5's 34rem at a 16 px root: the builder's intro (544 px, 2 lines, wrapping after "crunch." as `builder-1440.png` does, `compare/crop-lede-new.png`), the menu's lede, the demo panel and the empty cart's panel. The summary's "Add to cart" carries `icon-bag`, as `builder.html:367` does (`compare/crop-btn-new.png`). 13d's pages keep `max-w-prose`; the body names them.
- **N5 and N7, fixed.** U12, U14, U18 and U20 each turn a test red. The banner test reads inside the banner's section: with the banner gone and another `/build` link on the menu, it fails.
- **N1 to N4 and N6:** left for the pull requests the coordinator named.

## Against the reference, and against my first captures

Four captures of my own, in one context: `/build` at 1440 light en (reference bowl in progress), `/cart` at 1440 dark vi, `/` at 390 light vi and `/` at 1440 dark en. I diffed each pixel by pixel against the same capture from my first review (`compare/imgdiff.json`):

- `/build` 1440: the intro rewrapped and the summary's bag icon (S3); nothing else.
- `/cart` 1440 dark vi: identical.
- `/` 390 light vi: only the header's cart count (content: a fresh cart).
- `/` 1440 dark en: the cart count, and the demo panel's right edge, now capped at 544 px (S3).

So the first review's comparison with `menu-*`, `builder-*` and the contact sheet stands, and its two defects (S3) are gone. Differences left: content (order of products, sides and ingredients; the cart count), spec (the sides' own photos, the Teriyaki photo, light `line-strong`, side cards at radius lg) and later (13a's card shadow in dark). The body's list of differences now holds the two from S3.

## Gates and hygiene

- `d0ce95f` is an ancestor of the head. The 18 changed files are inside 13c's paths. The PR is 1,220 changed lines (925 added, 295 removed; 427 in tests), and +206 −21 since `d0ce95f`, as the body says.
- Body: 37 lines with `Why`, `What changed`, `Tradeoffs`, `Blast Radius` and `Verification` in order. Its large-text claim says "signed out 120 of 120 and signed in 120 of 120", and its list of differences holds both S3 items.
- One verification comment for the head (7794219230). The one review thread, CodeRabbit's, has the author's reply.
- Existing tests: no assertion changed. Of `main`'s test lines, `MenuPage.test.tsx` loses two: an import gains `SessionState`, and the mock's `getState` reads a hoisted visitor that starts signed out. Within this PR's own tests, the banner match moved inside the banner's section (N7). `e2e/` differs from `main` only in `header.spec.ts`.
- No added comment, and no new bare `shadow-*` or `transition-*` class.
- No token-shaped literal, private address or machine path in the five new commits, the body or the fixes comment. The author's 85 saved files under `pr/61/dda7843/` show ports as `<port>`. Their one match is `password=hunter2 host=db.internal`, a fixture that `main`'s `apps/api/src/modules/http/http-foundation.test.ts:23` throws on purpose and prints in every unit-test log. My own saved logs: N3.

## Not verified

- Other browsers: everything ran in Playwright's Chromium 1255.
- Real text-size settings: "% text" is the root font size, as before.
- I did not re-run the large-text sweep of 120 signed-in cells across the three pages; the long-name table above covers the header, which caused B1.
- I did not re-measure layout shift, contrast or tab order this round. None of the five commits touches what they measured, apart from the S3 widths measured above.

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "dda78431833d0b0fc1bf2d27ebfb19b0443406b3",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The header probe clips every box by its overflow-clipping parents, so a control cut off inside the header passes",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 30 },
        { "command": "nav flex-wrap -> overflow-hidden in Header.tsx, npm run build -w @poke-life/web, npx playwright test e2e/header.spec.ts; then d0ce95f's header.spec.ts on the same build", "output": "head: 2 passed, exit 0, while the cart spans 254-476 px against the nav's 358 px edge at 390 px 200 % (118 px cut, 177 px in vi); d0ce95f's probe: failed, \"Cart0 past the edge\", \"Đơn hàng past the edge\"" },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/faac3b43ff9465b2186930517ca87e4ad5701029/pr/61/dda7843/review-20261217T062915Z" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "One solid action is not pinned for the builder or the empty cart (B3, B4 survive), and the cart's stepper test compares classes, so a copy with - enabled at 1 passes (A1)",
      "evidence": [
        { "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.tsx", "line": 330 },
        { "file": "apps/web/src/features/cart/CartPage.tsx", "line": 225 }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "No CodeRabbit review of the new commits: its check is skipping and its summary says the review limit was reached",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "This review's saved logs keep a copy of CodeRabbit's public summary comment with a token-shaped scope= value in a link",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 61: plan PR 13c, 18 changed, 0 outside the section" },
    "tests_added": { "result": "pass", "reason": "B1 has the e2e long-name case and the Header unit test of the caps and truncate; S1, N5 and N7 have tests in MenuPage, CartPage, BowlBuilderPage, ProductCard and Header tests; S2 is in the header case" },
    "failing_first": { "result": "pass", "reason": "the fixes comment shows each named mutant red; I turned U4, U8, U9, U16, U12, U14, U18, U20, N7, B2, C1, H1 and M44, M41, M38, M39, M40 red myself" },
    "no_comments": { "result": "pass", "reason": "no added comment in git diff origin/main...HEAD" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD and d0ce95f..HEAD: no leaks; no token-shaped literal, private address or machine path in the new commits, the body, the fixes comment or the author's saved logs (hunter2 is main's test fixture); my own slip is N3" },
    "live_scenario": { "result": "pass", "reason": "from npm run db:reset at dda7843: 924 kcal, 186,000 ₫, Cucumber + disabled with Max 3, Custom bowl and Classic Salmon at 345,000 ₫" }
  }
}
```

Verdict: pass with conditions
