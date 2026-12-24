## Why

Plan PR 21c. Kane chose sample 2, "Mẫu 2, chữ p có cái tô", and its dark form, "B, bỏ viền" (decisions 24 and 25). This builds the mark in the header, the favicon and the README lockup as the section words them.

## What changed

- `Icon.tsx`: `LetterMark`, from `docs/design/logo/mark.svg`: `fill-brand`, `stroke-brand` on the stem, the food's token classes, and `dark:stroke-none` on the food. `Header.tsx` draws it at `size-8 lg:size-9` beside the live words. `BowlMark`, `ProductPhoto.tsx`, its test and `theme.css` are unchanged.
- `index.html`: PNG icons at 16, 32 and 48 px, and `apple-touch-icon`.
- `apps/web/public/`: `favicon-16/32/48.png` are Kane's sample-2 files byte for byte (sha256 `1f7e0e5c…`, `cf331eaf…`, `f0f36fed…`). `apple-touch-icon.png` (180 × 180, 3,261 B, `6163a6bc…`) is `favicon.svg` at 132 px, centred on an opaque `canvas` square; the margin is the builders' choice.
- `docs/design/logo/`: the sample-2 SVGs byte for byte, but `mark-dark.svg` and `lockup-dark.svg` lose the food's outline attribute (decision 25). `lockup.png` (11,391 B, `bda01a27…`) and `lockup-dark.png` (10,762 B, `964788d9…`), 486 × 120.
- `README.md` opens with the lockup in a `<picture>`.
- Tests: `Icon.test.tsx` (the mark against `mark.svg` and `mark-dark.svg`), a `Header.test.tsx` case, eight `theme.test.ts` pairs, an `e2e/header.spec.ts` case.

## Scope

Plan route, PR 21c: 22 paths, all in the section's list.

## Tradeoffs

- `lockup.svg` weighs 162,687 B and `lockup-dark.svg` 162,670 B. Each embeds the repository's own `apps/web/public/fonts/fraunces-latin-100_900.woff2` (same sha256, `7e744849…`); its licence is kept at `apps/web/public/fonts/OFL-Fraunces.txt`. They are sources only; the README shows the PNGs.
- README: GitHub's render API returned the `<picture>` addresses as written, relative (`srcset="docs/design/logo/lockup-dark.png"`). So the README names both by their absolute `raw.githubusercontent.com` address on `main`, as the section says. Those answer 404 until this merges (the branch's copies answer 200 `image/png`). Until then a reader of the branch sees the alt text "Poke Life" where the lockup goes. The coordinator repeats the check on `main` after the merge.
- The three PNGs were rendered once with the repository's Playwright Chromium, from a scratch script outside the repository (`REPO=$PWD SCRATCH=<scratch> node <scratch>/render-icons.cjs`). Nothing of it is committed.

## Blast Radius

Every page's header and the favicon. On a merge, the push-to-`main` workflows run tests, and `test-logs` and `qa-log` write to the `qa-logs` branch. `release.yml` pushes an image only on a `v*` tag, and no workflow deploys. `wrangler.jsonc` is configuration that Workers Builds reads, inside Cloudflare. The last two merges (`601ecc57`, `69c01c0b`) carry no Cloudflare check run, and the repository has no deployments. So a merge changes nothing outside GitHub today, unless Kane has connected Workers Builds since; then it builds and deploys the web (decision 21).

## Verification

- Unit: `Icon.test.tsx` 3, `Header.test.tsx` 9, `theme.test.ts` 117, `ProductPhoto.test.tsx` unchanged: pass. Each named break goes red: `fill-ink`, `stroke-brand` removed, the leaf removed, the dark rule removed, `BowlMark` back, `#a93e1b`, `#b39a88`.
- E2E: the new case at 1440 and 390 px, light and dark, passes. `BowlMark` back and a missing icon each turn it red. Whole suite 31/31.
- `lint`, `typecheck`, `npm test`, `build`, `lint` after the build: exit 0. `doc-links` exit 0; guards self-test 94/94; `plan-scope` route plan 21c, 0 outside; title ok.
- Live: `db:reset`, `npm run dev`: the mark shows in both schemes at both widths; each icon answers `200 image/png`. Captures for Kane: see the comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

