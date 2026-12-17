# Review 6392167290 on #64

- Reviewed commit: `b5d44475e564638c737f26ffefaffe272f52cf97`
- Submitted: 2026-12-17T13:28:11Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/64#pullrequestreview-6392167290

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit b5d44475e564638c737f26ffefaffe272f52cf97, run in a fresh scratch clone of that head merged with `main` 2dc2c86, on the shared build host.

**Pass with conditions.** S1, N1, N2 and N3 of my review of `a094b23` are fixed: P5 and P6 are red on `a094b23` and green here. The guard now reads every file Tailwind scans, and every check is green. Asking the browser was the right move, but the new rule still gets two things wrong:

- it reports a fully drawn control that has `pointer-events: none` as "cut off" (S1);
- its 27 fixed points miss real, visible cuts, one of them inside M43 itself, and the body does not declare that limit as the repository's debt rule asks (S2).

Each fix is a few lines; I ran both locally (my clone only), and they catch every cut I built with no false alarm.

Logs: [pr/64/b5d4447/review-20261217T132210Z](https://github.com/KaneNguyen03/poke-life/tree/b841777038e7ffdd6b7ed92605a9ebecda00d733/pr/64/b5d4447/review-20261217T132210Z) on `qa-logs`.
## What I ran

The clone is a fresh scratch clone of `b5d4447` merged with `origin/main` 2dc2c86. The merge is a no-op: the head already merges `2dc2c86`. One heavy step ran at a time, each started at a 1-minute load of 6 or less.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Types | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0; web 440, domain 191, contracts 116, config 11 |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Database | `npm run db:reset` | exit 0 |
| Integration | `npm run test:int -w @poke-life/api` | exit 0, 268 passed |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 86/86 |
| e2e, whole suite | `npx --no-install playwright test` | exit 0, 14 passed |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | exit 0 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 64` | exit 0, "Route: fix between plan PRs. 7 changed." |
| Harness | `node scripts/guards/harness-change.mjs --base origin/main --head HEAD` | exit 0, "No harness files changed." |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 6 commits scanned, no leaks |
| CI | `gh pr checks 64` and each run's `head_sha` | every job green on `b5d4447`: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit; `review-verdict` was skipped (its trigger was CodeRabbit's review, not a QA one) |

**The merge.** `a094b23` is an ancestor of the head (`git merge-base --is-ancestor`). The merge commit `b5d4447` has parents `116ab35` and `2dc2c86` (`main`). `git diff --stat 116ab35 b5d4447 --` over the seven files of the PR is empty. Against `main` the PR still changes the same seven files (+128 −33). Since `a094b23` only `e2e/header.spec.ts` and `apps/web/src/app/theme.test.ts` changed (+50 −28).

**`main` moved while I worked**, to `505f810` (#63: `scripts/qa/save-log.sh`, its tests and a document; nothing under `apps/web` or `e2e`). `git merge-tree --write-tree origin/main b5d4447` succeeds, so the PR still merges cleanly. I saved my logs and checked the record with that `main`'s scripts; `review-verdict.mjs` is unchanged since `2dc2c86`.
### The probe (S1 of the last round), with my breaks

Each break was made in the clone, then `npm run build -w @poke-life/web` and `npx playwright test e2e/header.spec.ts`, then reverted. The head's probe is used unless the row says otherwise.

| # | Change in `Header.tsx` (or the probe) | Result |
| --- | --- | --- |
| head | none | exit 0, 2 passed |
| P5 | a `hidden lg:inline-flex` link in an `inline-flex min-w-0 overflow-hidden` wrapper | `a094b23`'s probe: exit 1, "Later cut off" in 18 cells. **Head: exit 0** |
| P6 | nav `overflow-x-auto` | `a094b23`'s probe: exit 1, "Cart0 cut off" at en 320 and 360 px. **Head: exit 0** |
| M43 | nav `flex-wrap` → `overflow-hidden` | killed: exit 1. "Cart0 cut off" (en 390 px 200 %, signed out), "Giỏ hàng0 cut off" (vi 320 px, signed in; vi 390 px 200 %), "Đơn hàng cut off", plus "… past the edge". `main`'s probe: exit 0 |
| M38 | cart `@max-[17.75rem]` → `@max-[10rem]` | killed: "Poke Life cut off", "Poke Life / Cart0", "Customer view / Cart0" |
| M39 | Vietnamese cart rule removed | killed: "Giao diện khách hàng / Giỏ hàng0" |
| M40 | nav `flex-wrap` removed | killed: "Cart0 past the edge", "Giỏ hàng0 past the edge" |
| M41 | badge `-mt-1` → `-mt-8` | killed: "Poke Life / Customer view" |
| M44 | `min-w-0` removed from the session block | killed: 1 failed, 1 passed, the long name "past the edge" |
| P1 | "Build a bowl" in `inline-flex w-0 overflow-hidden` (clipped away entirely) | killed: "Build a bowl cut off" in all 9 cells of each case |
| P2a, P2b | wrapper `h-4 overflow-y-hidden`, and `h-4 overflow-y-clip` | both killed: "Build a bowl cut off" |
| P4 | an `sr-only` link inside the header | exit 0, as it should be |
| P7 | language pill `overflow-hidden` | exit 0, as it should be |
| A1 | badge `pointer-events-none` removed (it now covers the bottom of the wordmark link's box) | exit 1: "Poke Life / Customer view". The cover is named as an overlap, correctly. No sample row reaches the 4 px it covers |
| A2 | a transparent `div` (`absolute inset-x-0 top-0 h-8 z-10`) over the header's top | exit 1: "Poke Life cut off" in all 18 cells. The link is fully drawn, and only its clicks are blocked (N1) |
| A3 | cart link `max-w-14 overflow-hidden` (its label is cut inside its own box) | exit 1 only in 10 of 18 cells, and only as "0 past the edge". Its label being cut is never reported (N2) |
| A6 | `pointer-events-none` on the cart's count, a child of the link | exit 0, as it should be |
| A7b | `pointer-events-none` on the Sign in link | **exit 1: "Sign in cut off", "Đăng nhập cut off"** (S1) |
| A8 | `Element.prototype.checkVisibility` deleted before load | exit 1: "locator.evaluateAll: TypeError". It fails closed, not open |
| A9 | the page scrolled 30 px before each measure | exit 0. Points above the viewport are skipped, as they should be |
| A12a, A12c | language pill without its rounding, `h-9 overflow-hidden`, buttons at the top / bottom (8 px of each 44 px button cut) | **exit 0, both** (S2) |
| A12b | the same pill `max-w-[85px]` (3 px of "vi" cut) | exit 1 only at 390 px 200 % (6 cells); **the 12 cells at 100 % text pass** (S2) |
| A10, A11 | A12's cuts with the pill's own `rounded-full` kept | exit 1. The rounded clip moves the 10 % and 90 % points outside the curve, so these are caught by the corners, not by the cut |

**M43, cell by cell.** I hit-tested every header link and button under M43 on a dense grid: every 2 px across, rows from 25 % to 75 %, 3 px in from each side (`cells-M43.json`). Every cell the probe reports holds a real cut:

- Signed out, en 390 px 200 %: the cart spans 254–476 px, the nav clips it at 358, and 24 % of on-screen points miss it.
- Signed in, vi 320 px: the cart spans 235–349 px, the nav ends at 304, and points from 304 to 318 miss; the author's cell is real.
- Signed in, vi 390 px 200 %: "Đơn hàng" is cut at 358, and 34 % of points miss.

But one cut cell goes unreported. **Signed in, vi 360 px:** the cart spans 235–349 px and the nav ends at 344, so 5 px of the pill's rounded right end are cut. All 27 of the probe's points hit the cart, and one point 1 px inside its right edge at mid-height does not (`vi360-M43.json`). The crop shows the flat right end. The case is red for M43 only because other cells fail. A change that cut the cart only there would pass. Signed in at en 390 px 200 %, "Orders" (238–367 px) is also cut by 9 px at 358; the probe names that cell only for the cart passing the edge.

**`checkVisibility`.** The pinned browser is Chrome for Testing 159 (headless shell), and `checkVisibility({ visibilityProperty: true })` exists there. Where it is missing (A8), `evaluateAll` throws and the case fails. Nothing passes silently.

**Speed and flake.** `--repeat-each=10`, the head's probe: the first case took 4.9, 4.1, 4.2, 4.6, 4.2, 4.1, 4.5, 4.5, 4.2 and 4.5 s; the second 2.7, 2.7, 2.9, 2.7, 2.7, 3.6, 2.6, 3.0, 2.7 and 2.7 s; 20 of 20 passed. `a094b23`'s probe, same build: 4.0–5.6 s and 2.5–3.8 s, 20 of 20. Hit-testing costs nothing measurable, and nothing flaked.

**A details or popover in the header:** none exists (`Header.tsx` has neither), so n/a.
### The guard (N1 of the last round)

`npx vitest run src/app/theme.test.ts` in `apps/web`. Each case adds one bare class or a file, then is reverted:

| # | Placed | Result |
| --- | --- | --- |
| G1–G6, G8–G10 | `hover:shadow-lg`, `md:shadow-md`, `!shadow-lg`, `shadow-lg!`, a template string, a class helper, `@apply shadow-md`, `shadow-sm/50`, `shadow-photo`, `shadow-bar` | each caught, naming its file (e.g. "src/app/theme.css: shadow-md") |
| G7 | `shadow-md` in a new `.js`, a new `.jsx`, and `index.html` | **each caught now**: "src/shared/ui/raised.js: shadow-md", "src/shared/ui/Raised.jsx: shadow-md", "index.html: shadow-md" |
| G7b | in a new `apps/web/NOTES.md`, and a new `public/probe.svg` | both caught |
| N | `drop-shadow-md`, `inset-shadow-sm`, `text-shadow-lg`, `shadow-none`, `shadow-[…]`, `shadow-brand`, `shadow-(--shadow-md)`, `hover:shadow-(--shadow-lg)`, `shadow-(color:…)`, `var(--shadow-md)`, `--shadow-photo` | none flagged, as it should be |
| G13 | `shadow-md` in `apps/web/dist/probe/bundle.js` (git ignores `dist/`) | not read, as Tailwind does not read it |
| G14 | in an untracked, not ignored `apps/web/dist-local/index.js` | caught: "dist-local/index.js: shadow-md" |
| G11 | in a new `src/shared/ui/odd#name.ts` | missed (N3) |
| G12 | in a `.ts` file that also holds a NUL byte | missed, skipped as binary (N3) |

**Reading what git lists, in a test.**

- **Clean clone:** green (the full `npm test` above).
- **CI:** the `unit` job on `b5d4447` lists the case as passing.
- **Untracked build output:** an untracked folder that is not ignored is read (G14). Tailwind scans it too, so that agrees with the build, but a local leftover can turn the case red on one machine and not in CI.
- **Without git** on the `PATH` it fails with `spawnSync git ENOENT`, so it fails closed.
- It reads 146 files (3.2 MB) in 157 ms.

### The three states, and the shadows once more

- **B3**, builder "Start from" solid: exit 1, 1 failed of 17, its own test.
- **B4**, the empty cart's "Build a bowl" quiet: exit 1, 1 failed of 13, its own test.
- **A1**, a copy of `Stepper` with − enabled at 1: exit 1, 1 failed of 13, its own test.

Live, from `npm run db:reset`, the API and `vite preview` of the head at 1440 px (`shadows-head.json`). The values match my last review:

| Element | Light | Dark |
| --- | --- | --- |
| Bowl card at rest | `rgba(92, 52, 24, 0.07) 0 1px 3px, rgba(92, 52, 24, 0.18) 0 12px 28px -10px` | `rgba(8, 5, 3, 0.4) 0 1px 3px, rgba(8, 5, 3, 0.6) 0 12px 28px -10px` |
| Bowl card hovered | `rgba(92, 52, 24, 0.07) 0 2px 6px, rgba(92, 52, 24, 0.28) 0 26px 50px -16px` | `rgba(8, 5, 3, 0.45) 0 2px 6px, rgba(8, 5, 3, 0.7) 0 26px 50px -16px` |
| Sign-in card | `rgba(92, 52, 24, 0.08) 0 1px 2px, rgba(92, 52, 24, 0.08) 0 2px 8px -2px` | `rgba(8, 5, 3, 0.4) 0 1px 2px, rgba(8, 5, 3, 0.35) 0 2px 8px -2px` |
## The design: asking the browser

It was the right decision. Hit-testing ends the class of finding the last two rounds had: guesses about which ancestor clips what. P5, P6 and M43's 320 and 360 px reports were all wrong because of such guesses, and they are gone without a rule for containing blocks, `display`, axes or `clip`. What it can still get wrong is narrower, and comes from two facts:

- **`elementFromPoint` answers "what takes a click here", not "what is drawn here".** A control with `pointer-events: none` is drawn but never hit (S1). A transparent element on top is hit but not drawn (A2, N1). A drawn cover with `pointer-events: none` would be invisible to it, which is why the badge keeps its special case in the overlap rule.
- **Fixed points see only what passes through them.** A cut that misses all 27 points is reported by nothing (S2). That includes a label cut inside its own box (A3, N2): it is not a hit-testing question at all.

Both are bounded and cheap to close, which is why they are Should fix and not Blockers.

## Blockers

None.

## Should fix

**S1. A fully drawn control that has `pointer-events: none` is reported "cut off".** `e2e/header.spec.ts:52` (`isCutOff`) samples with `document.elementFromPoint` (line 65), which skips any element whose `pointer-events` is `none`. A7b adds `pointer-events-none` to the Sign in link:

- the link is visible (`checkVisibility` true) and 87 × 44 px;
- `elementFromPoint` at its centre returns the `div` behind it (`pill-A7b.json`);
- the case fails with "Sign in cut off" and "Đăng nhập cut off".

This is the same kind of false alarm as the last round's S1, through a new door. A later PR that makes the current page's link or a busy button inert (`aria-[current=page]:pointer-events-none`, `disabled:pointer-events-none`, both common) gets a red case for a header that is right.

Fix: while sampling a control whose computed `pointer-events` is `none`, set it to `auto` inline and restore it afterwards. With that change (my clone only), A7b passes, and so do the head, P5, P6, P7 and A6.

**S2. The 27 fixed points miss real, visible cuts, and the body does not name that limit.** The grid (`e2e/header.spec.ts:56` and `:58`) samples 10 to 90 % across and 30, 50 and 70 % down, so any cut that stays in the outer 10 % of a side or the outer 30 % of the top or bottom is never seen:

- **Inside M43**, signed in at vi 360 px: 5 px of the cart's rounded right end are cut by the nav (cart 235–349, nav ends at 344). All 27 points hit, the crop shows the flat end, and the cell passes.
- **A12a and A12c:** 8 px off the bottom or the top of both language buttons, the active one filled with `brand`. Exit 0; the flattened "EN" is plain in a capture.
- **A12b:** 3 px off the side of "vi": the 12 cells at 100 % text pass.

The author describes the grid but names no limit of it, in the body or in the comment. `docs/architecture.md`, "Technical-debt register", asks a pull request to name in its body each shortcut with a known limit, with where it is. CodeRabbit's pre-merge check "Technical debt is declared" fails on this head for the same reason.

Fix:

- Add four points 1 px inside the box at the middle of each side: (`left + 1`, mid-height), (`right − 1`, mid-height), (mid-width, `top + 1`), (mid-width, `bottom − 1`).
- With those four points and S1's change (my clone only):
  - M43 now also reports the vi 360 px cart and "Orders" at en 390 px 200 %;
  - A12a, A12b and A12c are each red; I checked A12a's and A12b's reports against the boxes (`pill-A12a.json`, `pill-A12b*.json`);
  - the head, P5, P6, P7, A6 and A7b stay green.
- Then name in `## Tradeoffs` what still passes: a cut that clears both the grid and the mid-lines (a corner only), points outside the viewport, and a covered control reported as "cut off".

## Notes

**N1.** A control covered by an element that is not its ancestor is named "cut off" (A2: a transparent `div` over the header's top gives "Poke Life cut off" in all 18 cells). It is a real fault, since clicks there are lost, but it is a cover, not a cut. When `elementFromPoint` returns an ancestor of the control, the control is not drawn there (cut off); when it returns anything else, something lies on top. The message could tell the two apart.

**N2.** A label cut inside its control's own box is not reported as "cut off" (A3: the cart link at `max-w-14 overflow-hidden`). The cut count span shows up only as "0 past the edge", in 10 of 18 cells, with the wrong cause. `textBox()` already exists: a text range wider than its control would catch it.

**N3.** The guard skips a file whose name holds `#` (`new URL('odd#name.ts', …)` drops the rest as a fragment, G11), and a text file that holds one NUL byte (G12). Both are unlikely; `path.join` with the git root, and a binary test on the file's start, would close them.

**N4.** The second header case's title (`e2e/header.spec.ts:144`) says the name "is cut and pushes no header item past the edge". It asserts `NO_PROBLEMS`, so it also fails on an overlap or a cut-off control. The first case's title now matches what it asserts (N3 of the last round, fixed).

## N2 and N3 of the last round

Body line 7 is now accurate:

- the cause holds under `@theme`, `inline` and `static` (my compile last round);
- a `var()`-valued token would break the pin;
- the `@utility shadow-*` rule fixes every bare call site;
- it was not taken because no Tailwind document says a custom utility may share a built-in's name (the "Adding custom styles" page is silent), and `shadow-md/50` keeps the light value (my compile showed the modifier rule unchanged).

The first case's title (line 130) now names "no link or button is cut off".

## Scope and hygiene

- Seven files against `main`, each named exactly in backticks under `## Scope` (body line 13). The route is `fix`, no harness file, and `e2e/` differs from `main` only in `header.spec.ts`.
- The body is 34 lines with the six fixed headings in order and the attribution line.
- No added line carries a comment. No bare `shadow-<name>` or `transition-*` class is added.
- No token-shaped literal, private address, port or machine path in the four new commits (diff, messages, identities), the author's comment for this head, the body, or the 60 saved files under `pr/64/b5d4447/` on `qa-logs`. The five-digit numbers in `test-int.log` are stack-trace columns after a redacted path. gitleaks: exit 0.

## CodeRabbit

CodeRabbit reviewed `b5d4447` (a comment review, no inline comment). It reports one failed pre-merge check, "Technical debt is declared": the body should name the probe's known limits (the 27-point grid, the skipped controls, points outside the viewport). On the merits it is right, and S2 carries it with the measured cases. I posted nothing to it, and I saved none of its text.

## Not verified

- Browsers other than Chromium 159.
- Real screens: visibility is judged from boxes, hit-tests and two small crops.
- The long-name case under M43, on my dense grid (the probe's own run covers it).
- A cut that clears both the grid and the mid-edge points of my suggested fix: a corner only, which on these rounded controls is mostly outside their shape anyway.
## Checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | 7 files against `main`, each named exactly under `## Scope`; `plan-scope.mjs --pr 64` exit 0, route `fix`; no harness file; the merge of `2dc2c86` changes none of the seven |
| `tests_added` | pass | the hit-test rule (`header.spec.ts:52`, exercised by M43, P1, P2a, P2b), the widened guard (`theme.test.ts:262`, G7), and the three states (B3, B4, A1) each have a test; S2's cases need test points, not a new test |
| `failing_first` | pass | the author's logs show P5 and P6 red on `a094b23` and G7 red; I turned P5 and P6 (on `a094b23`), M43, M38–M41, M44, P1, P2a, P2b, G1–G10, G7 (5 kinds), B3, B4 and A1 red myself |
| `no_comments` | pass | no added line with a comment marker in `git diff origin/main...HEAD` |
| `no_secrets` | pass | gitleaks exit 0 over the PR's commits; no token, private address, port or machine path in the new commits, the comment, the body or the 60 saved files |
| `live_scenario` | pass | from `npm run db:reset`: bowl card at rest and hovered, and the sign-in card, in light and dark; the values of my last review, dark = §7.4.5 dark tokens |

```json
{
  "verdict": "pass with conditions",
  "commit": "b5d44475e564638c737f26ffefaffe272f52cf97",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A fully drawn link or button with pointer-events: none is reported cut off, since elementFromPoint skips it (A7b: Sign in)",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 52 },
        { "command": "Sign in link + pointer-events-none; npm run build -w @poke-life/web && npx playwright test e2e/header.spec.ts", "output": "exit 1: \"Sign in cut off\", \"Đăng nhập cut off\"; the link is visible, 87 x 44 px, and elementFromPoint at its centre returns a div" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The 27-point grid misses real cuts (M43's vi 360 px cart, 5 px; 8 px off the top or bottom of the language pill; 3 px off its side at 100 % text), and the body does not declare the limit",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 56 },
        { "command": "M43 build, signed in, vi, 360 px: hit-test the cart at the probe's 27 points and 1 px inside its right edge", "output": "cart 235-349, nav ends 344 (overflow hidden); 27 of 27 points hit; right-edge point misses; the probe reports nothing in that cell" },
        { "command": "language pill h-9 overflow-hidden (A12a, A12c); npx playwright test e2e/header.spec.ts", "output": "exit 0, 2 passed, with 8 px of both buttons cut" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A control covered by a non-ancestor is named cut off (A2: transparent div, \"Poke Life cut off\")",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A label cut inside its own control's box is not reported as cut off (A3)",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The guard skips a file named with # and a text file holding a NUL byte",
      "evidence": [{ "file": "apps/web/src/app/theme.test.ts", "line": 268 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The second header case's title names only the cut name and passing the edge",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 144 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "7 files, each named exactly under ## Scope; plan-scope exit 0, route fix; no harness file" },
    "tests_added": { "result": "pass", "reason": "the hit-test rule, the widened guard and the three states each have a test" },
    "failing_first": { "result": "pass", "reason": "the author's logs show P5, P6 and G7 red; I turned P5, P6, M43, M38-M41, M44, P1, P2a, P2b, G1-G10, G7, B3, B4 and A1 red" },
    "no_comments": { "result": "pass", "reason": "no added comment in the diff" },
    "no_secrets": { "result": "pass", "reason": "gitleaks exit 0; no token, private address, port or machine path in the commits, comment, body or saved logs" },
    "live_scenario": { "result": "pass", "reason": "bowl card rest and hover and the sign-in card, light and dark, from db:reset: the values of my last review" }
  }
}
```

Verdict: pass with conditions

