# Review 6389692675 on #64

- Reviewed commit: `a094b23fb494e76f505d7c7a3454382fd89d25d0`
- Submitted: 2026-12-17T10:49:49Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/64#pullrequestreview-6389692675

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit a094b23fb494e76f505d7c7a3454382fd89d25d0, run in a fresh scratch clone of that head merged with `main` 5943ce2, on the shared build host.

**Pass with conditions.** The cards, the focused skip link and the sign-in card now get the dark shadow tokens of §7.4.5 in dark, and light is identical to `main` pixel for pixel. The guard, M43 and the three new tests each work, and every check is green. The probe's new "cut off" rule, though, turns red on two harmless header layouts a later PR could write (S1).

Logs: [pr/64/a094b23/review-20261217T104629Z](https://github.com/KaneNguyen03/poke-life/tree/02b2b57865cf701c3ab9d7509c627c00c906bf7b/pr/64/a094b23/review-20261217T104629Z) on `qa-logs`.
## What I ran

A scratch clone of the head merged with `origin/main` 5943ce2. The merge is a fast-forward: `git merge-tree --write-tree origin/main a094b23` gives `dea8552…`, the head's own tree. One heavy step at a time, each started at a 1-minute load of 6 or less.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 (lockfile unchanged by the PR) |
| Lint | `npm run lint` | exit 0 |
| Types | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0; web 440, domain 191, contracts 116, config 11 |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Database | `npm run db:reset` | exit 0 |
| Integration | `npm run test:int -w @poke-life/api` | exit 0, 268 passed |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| e2e, whole suite | `npx --no-install playwright test` | exit 0, 14 passed |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | exit 0 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 64` | exit 0, "Route: fix between plan PRs. 7 changed." |
| Harness | `node scripts/guards/harness-change.mjs` | exit 0, "No harness files changed." |
| Secrets | `gitleaks git . --log-opts="origin/main..a094b23" --redact` | exit 0, 3 commits, no leaks |
| Audit | `npm audit --omit=dev` | exit 1: one low advisory (minimatch), inherited from `main`; the PR changes no package file |
| CI | `gh pr checks 64` and the run records | every job green on `a094b23`; the `unit` log shows the 4 new cases passing, the `e2e` log both header cases |

### Item 3: compiling the theme with the pinned Tailwind 4.3.5

`@tailwindcss/node`'s `compile` on each declaration, the theme's light values with its dark `:root` override (`tailwind-compile.log`):

| Declaration | `shadow-md` | `hover:shadow-lg` |
| --- | --- | --- |
| `@theme` (the head's) | `--tw-shadow: 0 1px 3px var(--tw-shadow-color, rgb(92 52 24 / 0.07)), …` (light value in the rule) | light value in the rule |
| `@theme inline` | the same | the same |
| `@theme static` | the same | the same |
| token valued `var(--elevation-md)` | `--tw-shadow: var(--elevation-md)` | `var(--elevation-lg)` |
| `@theme` plus `@utility shadow-* { --tw-shadow: --value(--shadow-*); }` | core rule, then `.shadow-md { --tw-shadow: var(--shadow-md) }` | one rule ending `--tw-shadow: var(--shadow-lg)` |

`shadow-(--shadow-md)` compiles to `--tw-shadow: var(--shadow-md)` under every declaration.
### Item 2: the shadows, live

From `npm run db:reset`, this clone's API and `vite preview` of three builds: `main` (5943ce2's `apps/web/src`), the head, and `main` plus the theme-level override of N2. Chromium at 1440 px, `colorScheme` light or dark. Hover waits 800 ms; the skip link is focused with Tab, and `document.activeElement` is the link. Tailwind's four transparent ring and inset layers are left out of the values below (`live-*.json` has them).

| Element | Light, `main` and head (same) | Dark, `main` | Dark, head |
| --- | --- | --- | --- |
| Bowl card at rest | `rgba(92, 52, 24, 0.07) 0 1px 3px, rgba(92, 52, 24, 0.18) 0 12px 28px -10px` | light value | `rgba(8, 5, 3, 0.4) 0 1px 3px, rgba(8, 5, 3, 0.6) 0 12px 28px -10px` |
| Bowl card hovered | `rgba(92, 52, 24, 0.07) 0 2px 6px, rgba(92, 52, 24, 0.28) 0 26px 50px -16px` | light value | `rgba(8, 5, 3, 0.45) 0 2px 6px, rgba(8, 5, 3, 0.7) 0 26px 50px -16px` |
| Side card at rest / hovered | same as the bowl card | light values | same as the bowl card |
| Plain card (injected, `cardClass()`'s classes) | `--shadow-md` light | light value | `--shadow-md` dark |
| Skip link, focused | `--shadow-lg` light | light value | `rgba(8, 5, 3, 0.45) 0 2px 6px, rgba(8, 5, 3, 0.7) 0 26px 50px -16px` |
| Sign-in card | `rgba(92, 52, 24, 0.08) 0 1px 2px, rgba(92, 52, 24, 0.08) 0 2px 8px -2px` | light value | `rgba(8, 5, 3, 0.4) 0 1px 2px, rgba(8, 5, 3, 0.35) 0 2px 8px -2px` |

Every dark value at the head is the dark token of `theme.css` (the `@media (prefers-color-scheme: dark)` block), which `theme.test.ts` pins to the reference `tokens.css` of §7.4.5.

**Light, pixel by pixel.** Full-page captures of the menu, the builder, the sign-in page, the empty cart and a cart with lines, at 390 and 1440 px, `main` against the head: identical in 10 of 10 pages. The first capture of the builder at 1440 px differed in the "Pick 1 base / protein / sauce" lines, but two captures of the head's own build differ in the same 88 × 57 px box. On the second round `main` and the head are identical in light and in dark (`pixdiff3.txt`), so that is first-load text rendering, not this PR.

**Dark: only shadows differ.** The menu and the sign-in page differ (menu 206 886 px at 1440, all at most 20 levels). The builder, the empty cart and the cart do not. With `box-shadow: none !important` injected on both, `main` and the head are identical on every page. The exceptions are the builder's first-load box above and at most 58 header pixels of at most 2 levels (anti-aliasing).

**Can a person see it?** The mean RGB of each row under a bowl card's bottom edge, across the card's width:

| Row under the card | +1 px | +4 px | +8 px | +14 px | +22 px | canvas |
| --- | --- | --- | --- | --- | --- | --- |
| Light, head | 232, 221, 210 | 239, 229, 219 | 242, 233, 224 | 246, 238, 228 | 249, 242, 233 | 251, 245, 236 |
| Dark, `main` | 34, 24, 18 | 32, 23, 18 | 31, 22, 18 | 30, 22, 18 | 28, 21, 18 | 28, 22, 19 |
| Dark, head | 19, 13, 12 | 22, 17, 14 | 23, 17, 15 | 24, 19, 16 | 26, 21, 18 | 28, 22, 19 |

On `main` the dark "shadow" is a faint brown glow, lighter than the canvas. On the head it is a shadow: darker than the canvas, deepest at the edge, fading out by about 22 px, as in light. My two dark captures of the menu's cards, `main` and head at the same crop (882 × 567 px from page x 72, y 1184), are kept for the coordinator. The dark shadow is subtle by design: the card's lighter `surface` does most of the work, and the shadow gives the depth.

**Header (item 6).** Signed in through the demo, the header is one row at 1200, 1280 and 1440 px (73 px tall) and two rows at 1199 px, the same on `main` and the head.
### Breaks: each made in the clone, run, then reverted

**The three states** (`npx vitest run <the test file>` in `apps/web`):

| # | Change | Result |
| --- | --- | --- |
| B3 | Builder "Start from" buttons `buttonClass()` (solid) | killed: exit 1, 1 failed of 17: "makes "Add to cart" the one solid brand action, with each "Start from" bowl quiet" |
| B4 | Empty cart's "Build a bowl" `buttonClass('quiet')` | killed: exit 1, 1 failed of 13: "makes "Build a bowl" the one solid brand action of the empty cart" |
| A1 | The cart imports a copy of `Stepper`, same classes, `disabled={count < 1}` | killed: exit 1, 1 failed of 13: "disables − on a line at 1, and not at 2" |

Each turns exactly its new test red. In `CartPage.test.tsx` no `expect` line is removed (`git diff -U0 origin/main...a094b23 -- '*.test.ts*' e2e | grep '^-' | grep -c expect` gives 0). `steps()` is the old `more` regex with the action as a parameter. `solidActions()` is the old inline filter, unchanged. `renderContents()` defaults to the old `LINES`. The existing `more` and `solid` assertions read the same values they read on `main`.

**The guard** (`npx vitest run src/app/theme.test.ts`):

| # | Bare class placed | Result |
| --- | --- | --- |
| G1 | `hover:shadow-lg` in `classes.ts` | caught |
| G2 | `md:shadow-md` in `AuthForm.tsx` | caught |
| G3 | `!shadow-lg`, and `shadow-lg!`, in `Shell.tsx` | both caught |
| G4 | `shadow-sm` inside a template string in `ProductCard.tsx` | caught |
| G5 | `'shadow-lg'` in a new class helper (`[…].join(' ')`) | caught |
| G6 | `@apply shadow-md` in `theme.css` | caught |
| G8 | `shadow-sm/50` (opacity modifier) | caught |
| G9, G10 | `shadow-photo` in `ProductPhoto.tsx`, `shadow-bar` in the builder | both caught |
| G7 | `shadow-md` in a new `.js` file, a new `.jsx` file, and `apps/web/index.html` | **not caught** (109 passed); a build with each puts the light `.shadow-md{--tw-shadow:0 1px 3px var(--tw-shadow-color,#5c341812)…}` rule into `dist/assets/*.css` (N1) |
| N | `drop-shadow-md`, `inset-shadow-sm`, `text-shadow-lg`, `shadow-none`, `shadow-[…]`, `shadow-brand`, `shadow-(--shadow-md)`, `hover:shadow-(--shadow-lg)`, `shadow-(color:--color-brand)`, `var(--shadow-md)`, `--shadow-photo` in one new `.ts` file | not flagged, as it should be (109 passed) |

**The probe** (`npm run build -w @poke-life/web`, then `npx playwright test e2e/header.spec.ts`, the head's probe unless marked `main`'s):

| # | Change in `Header.tsx` | Result |
| --- | --- | --- |
| head | none | exit 0, 2 passed (the 100-character name included) |
| M43 | nav `flex-wrap` → `overflow-hidden` | killed: exit 1, 2 failed ("Cart0 cut off", "Giỏ hàng0 cut off", "Orders cut off", "Đơn hàng cut off"); **`main`'s probe: exit 0, 2 passed** |
| M38 | cart `@max-[17.75rem]` → `@max-[10rem]` | killed: "Poke Life / Cart0", "Customer view / Cart0" |
| M39 | Vietnamese cart rule removed | killed: "Giao diện khách hàng / Giỏ hàng0" |
| M40 | nav `flex-wrap` removed | killed: "Cart0 past the edge", "Giỏ hàng0 past the edge" |
| M41 | badge `-mt-1` → `-mt-8` | killed: "Poke Life / Customer view" |
| M44 | `min-w-0` removed from the session block | killed: 1 failed, 1 passed; "… past the edge" for the long name |
| P1 | "Build a bowl" wrapped in `inline-flex w-0 overflow-hidden` (clipped away entirely) | killed: "Build a bowl cut off", "Tự làm bát poke cut off" in all 9 cells of each case. The gap the earlier review named is closed |
| P2a | wrapper `inline-flex h-4 overflow-y-hidden` (cut on the vertical axis only) | killed, the same lines |
| P2b | wrapper `inline-flex h-4 overflow-y-clip` (`overflow-x` stays `visible`) | killed, the same lines; `main`'s probe sees it only as overlaps |
| P4 | an `sr-only` link "Skip to menu" placed inside the header | not reported, as it should be: exit 0, 2 passed |
| P7 | language switch `overflow-hidden` (a pill that clips its own buttons) | not reported, as it should be: exit 0, 2 passed |
| P5 | "Build a bowl" and a `hidden lg:inline-flex` link wrapped in `inline-flex min-w-0 overflow-hidden` | **reported**: "Later cut off" in all 18 cells; `main`'s probe exit 0 (S1) |
| P6 | nav `overflow-x-auto` added, `flex-wrap` kept (nothing is clipped) | **reported**: "Cart0 cut off" at en 320 and 360 px in both cases; `main`'s probe exit 0 (S1) |

The real skip link is a sibling of the header in `Shell.tsx:9`, so the probe never measures it, before focus or after.
## Blockers

None.

## Should fix

**S1. The probe's new "cut off" rule reports header controls that a person sees whole, so a harmless layout turns the case red.** `e2e/header.spec.ts:30` (`drawnBox`, through line 46) intersects each box with every ancestor whose overflow is not `visible`, whether or not that ancestor clips the element. Lines 52 to 60 then report any `a` or `button` whose drawn box is more than 1 px smaller than its own box. Two cases are not cut off and are reported:

- **A hidden control** (P5). A link that is `display: none` at these widths (`hidden lg:inline-flex`) has a 0 × 0 box at the origin. Against a clipping ancestor away from the origin, its drawn box comes out negative, so `own − drawn > 1`. "Later cut off" appears in all 18 cells; `main`'s probe passes. The brief's rule was that an element hidden on purpose must not be reported.
- **An absolutely positioned control outside the clipping parent** (P6). With `overflow-x-auto` added to the nav, the cart at 320 and 360 px (English) is `position: absolute` at (192, 23)–(304, 67). The nav's box is (16, 88)–(206, 132), and the cart's containing block is the header row above the nav, so the nav does not clip it. All 9 hit-test points across the cart land on the cart (`cart-drawn-P6.json`), yet the probe reports "Cart0 cut off"; `main`'s probe passes. The same thing happens inside M43: its 320 and 360 px lines are false (9 of 9 points hit, `cart-drawn-M43.json`). M43 is caught for the right reason only at 390 px with 200 % text, where the cart is in flow and 3 of 9 points hit.

A later PR that hides a header link below a breakpoint inside a clipping wrapper, or lets the nav scroll, would get a red e2e for a header that is right. Fix, in `drawnBox` and the `cutOff` filter:

- Skip an element with no box (`element.getClientRects().length === 0`).
- For `position: absolute`, clip only by ancestors at or below its containing block (stop at `offsetParent`); for `fixed`, by none.
- Or confirm a cut by hit-testing, as I did.

Then add P5 and P6 to the author's mutant list as cases that must pass.

## Notes

**N1. The guard reads only `.css`, `.ts` and `.tsx` under `apps/web/src`** (`apps/web/src/app/theme.test.ts:118` and `:262`). Tailwind also reads `apps/web/index.html` and `.js` or `.jsx` files. G7 put `shadow-md` in each: the case passed (109 of 109), and the build emitted the light `.shadow-md` rule. No such file holds a class today, so this is a Note. Asserting on the compiled CSS would close every route Tailwind reads: no `.shadow-(sm|md|lg|photo|bar)` rule whose `--tw-shadow` is not a `var()`.

**N2. The cause is as the author says; "only a `var()`-valued token would change it" (PR body, line 7) is not quite right.** My compile confirms that `@theme`, `@theme inline` and `@theme static` all write the light value into `shadow-<token>`. But one theme-level rule fixes every bare call site and keeps the theme test's pin: `@utility shadow-* { --tw-shadow: --value(--shadow-*); }` in `theme.css`. Tailwind 4.3.5 emits it after the core declaration (`hover:shadow-lg` becomes one rule ending `--tw-shadow: var(--shadow-lg)`). With it, `main`'s unchanged sources do three things:

- They compute the head's dark values in all 7 measured cases (`live-main-utility-fix.json`).
- They render the same pixels as the head in dark on all 10 pages.
- They pass `main`'s `theme.test.ts`, 108 of 108.

Its limits: Tailwind's documentation ("Adding custom styles", `@utility`) says nothing about a custom utility that shares a built-in's name, so it relies on behaviour no document promises. `shadow-md/50` would still inline the light value. The call-site fix with a guard is therefore a defensible choice. The body could name this alternative and why it was not taken, so that 13d does not try it blind.

**N3.** The first header case's title (`e2e/header.spec.ts:114`) still names only "overlaps another or passes the edge". It now also fails on "cut off"; adding that keeps the title true to what it asserts.

## The author's departures

1. **One class in `features/auth/AuthForm.tsx`, 13d's folder.**
   - The reason is true: on `main`'s sources the guard lists `features/auth/AuthForm.tsx: shadow-sm` (the author's red log), so it cannot be green without this.
   - It is safe: the sign-in card's light value is unchanged, `/login` is pixel-identical in light at 390 and 1440 px, and dark gets `--shadow-sm` dark.
   - Cost to 13d: at most a one-line merge conflict, and the guard keeps 13d on the `var()` form.
2. **Token names read from the dark block, which adds `shadow-photo` and `shadow-bar`.**
   - True: G9 and G10 are caught.
   - Safe: both call sites already read the token, and `arrayContaining(['shadow-sm', 'shadow-md', 'shadow-lg'])` stops the list from going empty.
   - It costs nothing: a future token with a dark value is covered without editing the test.
3. **Each axis clipped by its own overflow.**
   - True: P2b (`overflow-y: clip` with `overflow-x: visible`) is caught only because of it.
   - Safe, at no cost. The gap is the containing block (S1), not the axes.
4. **The plain card has no call site.**
   - True: `cardClass(` is called only with `'bowl'` and `'side'` (`ProductCard.tsx:12`, `:22`).
   - My injected element gives the same values as the author's: light unchanged, dark `--shadow-md` dark. No cost.
5. **The skip link's and the sign-in card's dark shadow, not measured live, and captures not looked at by eye.**
   - I measured both live (table above): the focused skip link gets `--shadow-lg` dark, the sign-in card `--shadow-sm` dark.
   - The pixel comparisons show that only shadows differ in dark.
   - The row profile under a card shows a dark shadow, not a glow. I looked by eye only at small crops (the builder's flaky box); the measurements answer the question.

## Scope and hygiene

- Seven files, each named exactly, in backticks, under `## Scope` (body line 13). The route is `fix`, no harness file, and `e2e/` differs from `main` only in `header.spec.ts`. No page of 13d, nothing outside `apps/web/` and `e2e/header.spec.ts`, no new package.
- The body is 34 lines with the six fixed headings in order (Why, What changed, Scope, Tradeoffs, Blast Radius, Verification) and the attribution line. It names what it leaves: auth's restyling stays with 13d, and the plain card has no call site.
- No added line carries a comment. No bare `shadow-<name>` and no bare `transition-*` class is in the diff or anywhere under `apps/web/src` (the two `transition:` declarations in `theme.css` sit inside the `motion-*` utilities).
- No token-shaped literal, private address, port or machine path in the diff, the three commits' messages and identities, the body, the verification comment, or the 45 saved files under `pr/64/` on `qa-logs`. The five-digit numbers in the author's `test-int.log` are stack-trace columns after a redacted `<clone>` path. gitleaks: exit 0.

## CodeRabbit

There is no CodeRabbit review on this PR: the reviews list is empty, and there is no inline comment. CodeRabbit's summary comment, updated for `a094b23`, reports no actionable comments. Kane's 09:42 request had produced nothing new when I last read. There are no findings to judge, and I posted nothing to it.

## Not verified

- Browsers other than Chromium (the e2e and my captures use Chromium only), and real screens: visibility is judged from the measured pixels.
- A device with forced colours, where shadows drop anyway.
- The theme-level override of N2 under any Tailwind version other than 4.3.5.
## Checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | 7 files, each named exactly under `## Scope`; `plan-scope.mjs --pr 64` exit 0, route `fix`; no harness file |
| `tests_added` | pass | the guard (`theme.test.ts:256`), the probe's cut-off rule (`header.spec.ts:52`, exercised by M43, P1, P2), and the three states (B3, B4, A1) each have a test |
| `failing_first` | pass | the author's logs show the guard red on `main`'s sources (7 bare classes), M43 red with `main`'s probe green, and B3, B4, A1 each red; I turned G1 to G10, M43, M38 to M41, M44, P1, P2a, P2b, B3, B4 and A1 red myself |
| `no_comments` | pass | no added line with a comment marker in `git diff origin/main...a094b23` |
| `no_secrets` | pass | gitleaks exit 0 over the 3 commits; no token, private address, port or machine path in the diff, the commits, the body, the comment or the 45 saved files |
| `live_scenario` | pass | item 2's table: computed `box-shadow` of 7 elements in light and dark on `main` and the head, from `npm run db:reset` and a live API; light pixel-identical, dark differs only in shadows |

```json
{
  "verdict": "pass with conditions",
  "commit": "a094b23fb494e76f505d7c7a3454382fd89d25d0",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The probe's cut-off rule reports controls drawn whole: a display:none link in a clipping wrapper (P5, all 18 cells) and an absolutely positioned cart outside the clipping nav (P6, 9 of 9 hit points on the cart)",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 30 },
        { "file": "e2e/header.spec.ts", "line": 52 },
        { "command": "npm run build -w @poke-life/web && npx playwright test e2e/header.spec.ts (P5, then P6)", "output": "P5: exit 1, \"Later cut off\" in 18 cells; P6: exit 1, \"Cart0 cut off\" at en 320 and 360 px; main's probe: exit 0 for both" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The guard reads only .css/.ts/.tsx under apps/web/src; shadow-md in index.html, a .js or a .jsx file passes it and reaches the built CSS",
      "evidence": [{ "file": "apps/web/src/app/theme.test.ts", "line": 262 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A theme-level @utility shadow-* override fixes every bare call site and keeps the pin with Tailwind 4.3.5, but rests on undocumented same-name merging; the body says only a var()-valued token would change it",
      "evidence": [{ "file": "apps/web/src/app/theme.css", "line": 225 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The first header case's title does not name the new cut-off failure",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 114 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "7 files, each named exactly under ## Scope; plan-scope exit 0, route fix; no harness file" },
    "tests_added": { "result": "pass", "reason": "the guard, the probe's cut-off rule and the three states each have a test" },
    "failing_first": { "result": "pass", "reason": "the author's logs show each red; I turned G1-G10, M43, M38-M41, M44, P1, P2a, P2b, B3, B4 and A1 red" },
    "no_comments": { "result": "pass", "reason": "no added comment in the diff" },
    "no_secrets": { "result": "pass", "reason": "gitleaks exit 0; no token, private address, port or machine path in the commits, body, comment or saved logs" },
    "live_scenario": { "result": "pass", "reason": "computed box-shadow of 7 elements, light and dark, main and head, from db:reset; light pixel-identical, dark differs only in shadows" }
  }
}
```

Verdict: pass with conditions

