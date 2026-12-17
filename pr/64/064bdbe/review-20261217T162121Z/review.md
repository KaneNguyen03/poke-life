# Review 6395283400 on #64

- Reviewed commit: `064bdbec4210c1f3f55183522152150462b355c1`
- Submitted: 2026-12-17T16:21:21Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/64#pullrequestreview-6395283400

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 064bdbec4210c1f3f55183522152150462b355c1, run in a fresh scratch clone of that head merged with `main` 505f810, on the shared build host.

**Pass with conditions.** Both fixes are in as I tried them, and nothing else moved: every check is green, and the guard and the shadows are as before. The conditions are two:

- The label rule added for my N2 note reports labels that are whole as "cut off": text hidden for screen readers inside a control, and a truncated link (S1).
- The body's list of limits misses one real limit and misstates another (S2).

Logs: [pr/64/064bdbe/review-20261217T161624Z](https://github.com/KaneNguyen03/poke-life/tree/7cfca4905e510e9d26ccafbd4557a7a6fc569e61/pr/64/064bdbe/review-20261217T161624Z) on `qa-logs`.

## What I ran

The clone is a fresh scratch clone of `064bdbe` merged with `origin/main` 505f810. The merge is a no-op: the head already merges `505f810`. One heavy step ran at a time, each started at a 1-minute load of 6 or less.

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
| Header spec ×10 | `npx playwright test e2e/header.spec.ts --repeat-each=10` | exit 0, 20 of 20; first case 3.6, 3.1, 3.2, 2.9, 3.0, 3.2, 4.9, 3.2, 3.0, 2.9 s; second case 2.0, 2.0, 2.0, 2.0, 1.9, 2.0, 3.0, 3.0, 2.0, 2.1 s |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | exit 0 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 64` | exit 0, "Route: fix between plan PRs. 7 changed." |
| Harness | `node scripts/guards/harness-change.mjs --base origin/main --head HEAD` | exit 0, "No harness files changed." |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 12 commits scanned, no leaks |
| CI | `gh pr checks 64` and each run's `head_sha` | every job green on `064bdbe`: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit |

**The merge.**

- `b5d4447` is an ancestor of the head.
- The merge commit `064bdbe` has parents `e6cff3c` and `505f810` (`main`). `git diff --stat e6cff3c 064bdbe --` over the seven files of the PR is empty.
- Against `main` the PR still changes the same seven files (+153 −35).
- Since `b5d4447`, only `e2e/header.spec.ts` and `apps/web/src/app/theme.test.ts` changed.

**The shadows, live** from `npm run db:reset` at 1440 px, are unchanged from my last two reviews:

| Element | Light | Dark |
| --- | --- | --- |
| Bowl card at rest | `rgba(92, 52, 24, 0.07) 0 1px 3px, rgba(92, 52, 24, 0.18) 0 12px 28px -10px` | `rgba(8, 5, 3, 0.4) 0 1px 3px, rgba(8, 5, 3, 0.6) 0 12px 28px -10px` |
| Bowl card hovered | 0.07 / 0.28 | `rgba(8, 5, 3, 0.45) 0 2px 6px, rgba(8, 5, 3, 0.7) 0 26px 50px -16px` |
| Sign-in card | `rgba(92, 52, 24, 0.08) 0 1px 2px, rgba(92, 52, 24, 0.08) 0 2px 8px -2px` | `rgba(8, 5, 3, 0.4) 0 1px 2px, rgba(8, 5, 3, 0.35) 0 2px 8px -2px` |
### The probe: S1 and S2 as I tried them, N1 to N4, and my new breaks

Each break was made in the clone, then `npm run build -w @poke-life/web` and `npx playwright test e2e/header.spec.ts`, then reverted. The head's probe is used unless the row says otherwise.

| # | Change | Result |
| --- | --- | --- |
| head | none | exit 0, 2 passed |
| A7b | `pointer-events-none` on the Sign in link | **exit 0** (`b5d4447`'s probe: exit 1, "Sign in cut off") |
| A6 | `pointer-events-none` on the cart's count | exit 0 |
| P4, P5, P6, P7 | `sr-only` link; hidden link in a clipping wrapper; nav `overflow-x-auto`; pill `overflow-hidden` | exit 0 each |
| A12a, A12c | square pill `h-9 overflow-hidden`, 8 px cut at the bottom / top | **exit 1**: "en cut off", "vi cut off" in all 18 cells |
| A12b | square pill `max-w-[85px]`, 3 px cut | **exit 1**: "vi cut off" in the English cells, "en cut off" in the Vietnamese ones (the pill wraps there, and its 3 px fall on the left of "en"), at every text size |
| M43 | nav `flex-wrap` → `overflow-hidden` | exit 1. Signed in: en 390 px 200 % "Orders cut off" and "Cart0 cut off"; vi 320 px and **vi 360 px** "Giỏ hàng0 cut off"; vi 390 px 200 % "Đơn hàng cut off". Signed out: en and vi 390 px 200 %. Nothing at en 320 or 360 px. Each matches a cut I measured on the dense grid last round, so no line is false |
| A2 | a transparent `div` over the header's top | exit 1: "Poke Life covered by div" (18), "Cart0 covered by div" (6). The new wording |
| A3 | cart link `max-w-14 overflow-hidden` | exit 1: "Cart0 cut off" and "Giỏ hàng0 cut off" in all 18 cells, now from the label rule (before: only "0 past the edge" in 10) |
| M38, M39, M40, M41, M44, P1, P2a, P2b | as in my last review | each killed; M38 now reads "Poke Life covered by Cart0" |
| A13 | `document.elementFromPoint` throws on its 5th call | the probe rejects, and the wordmark link keeps `style="pointer-events: auto !important;"` (N1) |
| N2a | the Sign in link made icon-only: `iconClass('arrow')`, its text in an `sr-only` span | **exit 1: "Sign in cut off", "Đăng nhập cut off"** (S1) |
| N2b | the same for Sign out | **exit 1: "Sign out cut off", "Đăng xuất cut off"** (S1) |
| N2c | an `sr-only` " items in your cart" after the cart's count | **exit 1: "Cart0 items in your cart cut off"** in 9 cells (S1) |
| N2d | the signed-in name made a link (`<a href="/orders">`, same `truncate` classes) | **exit 1: "Signed in as … cut off"**, the short demo name included in some cells (S1) |
| V1 | "Build a bowl" `!min-h-0 h-3 overflow-hidden` (its label cut vertically inside its own box) | exit 0: the named limit is real |
| L1 | an opaque `div` (`pointer-events-none absolute top-0 right-0 z-10 h-24 w-16 bg-surface`) over the cart | **exit 0** while 48 of the cart's 112 px are hidden ("Car…" in the capture) (S2) |
| L2 | the bowl mark (`svg`) moved 600 px right with `translate-x-[600px]` | **exit 0** (S2) |

**The guard** (`npx vitest run src/app/theme.test.ts`):

| Case | Result |
| --- | --- |
| G11 `odd#name.ts`, G11b `odd%20name.ts`, G12 a `.ts` file with a NUL byte | each caught, naming the file |
| G1–G10 and G7 (`.js`, `.jsx`, `index.html`) | each still caught |
| the harmless forms | none flagged |
| `dist/` (ignored by git) | not read |
| G15, a `.ts` file saved as Latin-1 (one byte `\xe9`) holding `shadow-md` | missed: `isUtf8` skips it (N2) |

**The three states.** B3, B4 and A1 each still turn exactly their own test red.
## Blockers

None.

## Should fix

**S1. The label rule reports labels that are whole as "cut off".** `e2e/header.spec.ts:58` and `:59` compare `textBox(element)`, the range over the control's whole content, with the control's box. That range includes text that is clipped away on purpose. In order of how likely a later PR is to write each:

- **An icon-only control with an `sr-only` label**, the standard accessible pattern (N2a, N2b). The icon-only Sign in link is 242–304 px across and drawn whole. Its `sr-only` span is a 1 × 1 box, but its text range runs to 318 px, so the case fails with "Sign in cut off" (`measure-N2a-icon-only-signin.json`).
- **Screen-reader-only text inside a link** (N2c). The cart is 192–304 px; an `sr-only` " items in your cart" runs to 325 px, giving "Cart0 items in your cart cut off" in 9 cells.
- **A link that truncates on purpose** (N2d). The signed-in name made a link, keeping its `truncate`, gives "Signed in as … cut off". The probe allows exactly that ellipsis for the same name as a `span`.

The coordinator asked for limits rather than new rules this round. The smallest fix is to drop the label rule (`463da4a`) and name "a label cut inside its own control, on either axis" among the limits. If it stays, it should skip text inside an element whose box is 1 px or less, and any control or label whose `text-overflow` is `ellipsis`.

**S2. The body's list of what the probe cannot see misses one real limit and misstates another** (`## Tradeoffs`, body lines 20 to 24).

- **Not named: a cover the browser does not hit is not seen** (L1). An opaque `div` with `pointer-events: none` hides 48 of the cart's 112 px: the capture shows "Car…", and `measure-L1-opaque-inert-cover.json` gives the cover at 256–320 px over the cart at 192–304 px. The case passes. `elementFromPoint` skips the cover, and the overlap rule measures only links, buttons and spans. A fade over the end of a scrolling nav is the usual way to write one.
- **Misstated:** "any element that is not a link or button (the badge, the name), which is checked by its box only" (line 22). That is true of a `span` only. An `svg`, `img`, `input`, `select` or `div` in the header is not measured at all (`header.spec.ts:23` selects `a, button, span`): the bowl mark moved 600 px past the edge passes (L2).

The other limits it names are true:

- a corner-only cut (by construction of the points);
- points outside the viewport (my scrolled run last round);
- no box, or hidden to `checkVisibility` (P4);
- a label cut vertically inside its own box (V1 passes);
- Chromium only;
- a cut whose missed points land on a sibling reads "covered by" it (M38).

Fix: add the two lines; no change to the probe.

## Notes

**N1.** `pointer-events` is restored only on the normal path. `e2e/header.spec.ts:66` sets it and `:83` puts it back, with no `try … finally` between them. When `elementFromPoint` throws mid-sample (A13), the wordmark link keeps `pointer-events: auto !important`. It does no harm today: the throw rejects `evaluateAll`, and the case fails before anything reads the page again.

**N2.** The guard now skips a file that is not valid UTF-8 (`apps/web/src/app/theme.test.ts:273`, `isUtf8`). A Latin-1 `.ts` file holding `shadow-md` passes (G15), while Tailwind still reads the ASCII class from it. Such a file is unlikely in this repository.

## N1 to N4 of the last round

- **N1:** A2 now reads "covered by div".
- **N2:** A3 is red in all 18 cells for its label, but see S1.
- **N3:** G11 and G12 are red, and a `%20` name too.
- **N4:** both titles now name everything their case asserts: overlap, the edge, "cut off or covered", and the second case's cut name.

## Scope and hygiene

- Seven files against `main`, each named exactly in backticks under `## Scope` (body line 13). The route is `fix`, no harness file, and `e2e/` differs from `main` only in `header.spec.ts`.
- The body is 39 lines with the six fixed headings in order and the attribution line.
- No added line carries a comment. No bare `shadow-<name>` or `transition-*` class is added.
- No token-shaped literal, private address, port or machine path in the six new commits (diff, messages, identities), the author's comment for this head, the body, or the 99 saved files under `pr/64/064bdbe/` on `qa-logs`. The five-digit numbers in `test-int.log` are stack-trace columns after a redacted path. gitleaks: exit 0.

## CodeRabbit

CodeRabbit has not reviewed `064bdbe`: its check reads "skipping", and the reviews list holds only its review of `b5d4447`. I posted nothing to it.

## Not verified

- Browsers other than Chromium 159.
- Real screens: visibility is judged from boxes, hit-tests and one capture.
- A corner-only cut, which I take as true by construction of the points.
- The long-name case under M43 on a dense grid.
## Checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | 7 files against `main`, each named exactly under `## Scope`; `plan-scope.mjs --pr 64` exit 0, route `fix`; no harness file; the merge of `505f810` changes none of the seven |
| `tests_added` | pass | the inert-control and edge-point fixes, the "covered by" wording, the label rule (`header.spec.ts:54`) and the guard's reading (`theme.test.ts:273`) each have a red case (A7b on `b5d4447`, A12a–c, A2, A3, G11, G12) |
| `failing_first` | pass | the author's logs show each break red on `b5d4447` and green or red as intended now; I turned A7b (on `b5d4447`), A12a–c, M43, A2, A3, M38–M41, M44, P1, P2a, P2b, G11, G11b, G12, B3, B4 and A1 red myself |
| `no_comments` | pass | no added line with a comment marker in `git diff origin/main...HEAD` |
| `no_secrets` | pass | gitleaks exit 0 over the PR's commits; no token, private address, port or machine path in the new commits, the comment, the body or the 99 saved files |
| `live_scenario` | pass | from `npm run db:reset`: bowl card at rest and hovered, and the sign-in card, in light and dark; the values of my last two reviews |

```json
{
  "verdict": "pass with conditions",
  "commit": "064bdbec4210c1f3f55183522152150462b355c1",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The label rule reports whole labels as cut off: sr-only text in an icon-only control or a link, and a link that truncates on purpose",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 59 },
        { "command": "Sign in link icon-only with its text in an sr-only span (N2a); npm run build -w @poke-life/web && npx playwright test e2e/header.spec.ts", "output": "exit 1: \"Sign in cut off\", \"Đăng nhập cut off\"; the link spans 242-304 px, its sr-only span is 1 x 1, its text range runs to 318" },
        { "command": "sr-only \" items in your cart\" after the cart's count (N2c); same command", "output": "exit 1: \"Cart0 items in your cart cut off\" in 9 cells" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The body's limits miss an inert cover (an opaque pointer-events: none element is not seen) and misstate that non-link elements are checked by box (only spans are)",
      "evidence": [
        { "command": "opaque div pointer-events-none absolute top-0 right-0 z-10 h-24 w-16 bg-surface over the cart (L1); same command", "output": "exit 0, 2 passed, with 48 of the cart's 112 px hidden" },
        { "file": "e2e/header.spec.ts", "line": 23 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "pointer-events is restored only on the normal path: a throw mid-sample leaves pointer-events: auto !important on the control",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 83 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The guard skips a file that is not valid UTF-8 (G15: a Latin-1 .ts file with shadow-md passes)",
      "evidence": [{ "file": "apps/web/src/app/theme.test.ts", "line": 273 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "7 files, each named exactly under ## Scope; plan-scope exit 0, route fix; no harness file" },
    "tests_added": { "result": "pass", "reason": "each probe and guard change has a red case: A7b on b5d4447, A12a-c, A2, A3, G11, G12" },
    "failing_first": { "result": "pass", "reason": "the author's logs show each break red on b5d4447; I turned A7b, A12a-c, M43, A2, A3, M38-M41, M44, P1, P2a, P2b, G11, G12, B3, B4 and A1 red" },
    "no_comments": { "result": "pass", "reason": "no added comment in the diff" },
    "no_secrets": { "result": "pass", "reason": "gitleaks exit 0; no token, private address, port or machine path in the commits, comment, body or saved logs" },
    "live_scenario": { "result": "pass", "reason": "bowl card rest and hover and the sign-in card, light and dark, from db:reset: the values of my last two reviews" }
  }
}
```

Verdict: pass with conditions

