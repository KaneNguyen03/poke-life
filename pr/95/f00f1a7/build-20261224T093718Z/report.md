# PR 95, plan PR 21c: builder's report

- Pull request: https://github.com/KaneNguyen03/poke-life/pull/95, ready for review. Head `f00f1a7e989a46cc2b0147708de1a71a6ead97aa`, on `main` `601ecc57`, with no merge commit. Verification comment: https://github.com/KaneNguyen03/poke-life/pull/95#issuecomment-8028224139

## CI on the head

| Workflow (run) | Jobs | Result |
| --- | --- | --- |
| CI (51555811839) | api, audit, build, e2e, lint, migrate-diff, typecheck, unit | pass |
| pr-guards (51555811745) | guards-selftest, harness-change, plan-scope (`Route: plan PR 21c`, 0 outside), pr-title, secret-scan | pass |
| planted-defects (51555811673) | planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, review-scorer-selftest | pass |
| docs (51555811746) | docs-links | pass |
| defect-register (51555811716), agent-guard (51555811762), qa-scripts (51555811772) | one job each | pass |
| Release (51555811786) | deploy-script, image | pass; publish skipped (tag only) |
| CodeRabbit | | skipped |

## Sources and icons

Every row is in the verification comment with its full sha256. The three favicons are byte-identical to Kane's sample-2 files (`cmp`, and the same sha256: `1f7e0e5c…`, `cf331eaf…`, `f0f36fed…`).
- `mark.svg`, `mark-mono.svg`, `mark-mono-dark.svg`, `favicon.svg`, `favicon-16.svg` and `lockup.svg` are copies of sample-2.
- `mark-dark.svg` and `lockup-dark.svg` are sample-2 with `stroke="#5a3a28"` removed from the food group, once each.
- `lockup.png`, `lockup-dark.png` and `apple-touch-icon.png` were rendered once with the repository's Playwright Chromium from the scratch script `render-icons.cjs` (saved in the build logs).
- The lockup SVGs embed `apps/web/public/fonts/fraunces-latin-100_900.woff2`, the same sha256 `7e744849…`. Its licence is `apps/web/public/fonts/OFL-Fraunces.txt`.

## README

At `c8f52b87`, GitHub's contents API with the HTML media type returned the `<picture>` addresses as written, relative. The README now names `https://raw.githubusercontent.com/KaneNguyen03/poke-life/main/docs/design/logo/lockup.png` and `lockup-dark.png`. Both answer 404 until the merge, while the branch's own copies answer 200 `image/png`. Until then a reader of the branch sees the alt text "Poke Life". After the merge the light or the dark lockup shows, by the reader's theme; the coordinator checks this on `main`.

## Outside the repository

A merge runs the push-to-`main` workflows. `test-logs` and `qa-log` write to the `qa-logs` branch. No workflow deploys, and `release.yml` acts only on a `v*` tag. The last two merges carry no Cloudflare check run, and the repository has no deployments. So nothing outside GitHub changes, unless Workers Builds has been connected since.

## Captures

The captures folder on the build host (path in the worker report) holds these, and its `README.md` lists them with sizes and sha256.
- `header-1440-light.png`, `header-1440-dark.png`, `header-390-light.png`, `header-390-dark.png`, each also at `@2x`. They show the real header. On the left is the terracotta p, with the salmon and the leaf in its counter, beside "Poke Life" in Fraunces. At 1440 it sits on one row with the badge, Build a bowl, Cart 0, EN/VI and Sign in. At 390 the badge is under the words and the cart is on the right. In light the food has its brown outline; in dark the p is the lighter dark `brand` and the food has no outline.
- `favicon-tab-light-strip.png` and `favicon-tab-dark-strip.png` (plus `-x4` and `-window`). A real Chromium tab: the terracotta p before "Poke Life v2", on the default light tab strip and on the dark strip (`--force-dark-mode`). At 16 px it is a clear p. The window captures also show the address bar, `localhost` on a development port, and the mouse pointer resting over the hero photo.
- `home-screen-icon-180.png`: the p on cream, about 13 % margin on each side.
- `home-screen-mock-390.png`: an HTML mock, labelled "Mock home screen, drawn in HTML: not iOS". It shows the icon with rounded corners, "Poke Life" under it, grey placeholder tiles and a dock.

## Departures

- The home-screen icon's margin (the letter drawn at 132 of 180 px) is the builders' choice; the section names no size.
- The README went relative first and then absolute, as the section's fallback says.
- The e2e case also checks the salmon's outline in each scheme, beyond the section's list.
- The captures add `@2x` headers, 4× tab crops and window captures.
- `/no-comments` is not available in this session, so I scanned the diff with grep instead.

## Removed from the machine

- The dev server (its background task stopped).
- Both Xvfb displays (`xvfb-run` ended them, and none was left running).
- The database container, its volume and its network (`npm run db:destroy`).
- The scratch folder (`scripts/qa/scratch.sh clean`).

The captures folder stays.

## Not verified

- The home-screen icon on a real iOS device.
- The tab on a high-density screen.
- Whether github.com's own page, as distinct from the API, would have resolved the relative `srcset`.
- Whether Workers Builds is connected in Cloudflare: the repository shows no sign of it.
- The render Kane chose: I compared against its label and the #93 review's description.
