Verification at head `f00f1a7e`. Logs: [qa-logs pr/95/f00f1a7/build-20261224T092932Z](https://github.com/KaneNguyen03/poke-life/tree/e8ea97303fb396865e16f67ccef3752f67c5451a/pr/95/f00f1a7/build-20261224T092932Z), with the breaks, the run tails, both README renders, every hash and the three scratch scripts.

**Sources and icons**

| File | From | Bytes | sha256 |
| --- | --- | --- | --- |
| `apps/web/public/favicon-16.png` | Kane's sample-2 `favicon-16.png`, byte for byte (`cmp` equal) | 461 | `1f7e0e5cc89c715b715304370b571eb9f429d7333e878c76ffd9ffe31c315c14` |
| `apps/web/public/favicon-32.png` | sample-2 `favicon-32.png`, byte for byte | 909 | `cf331eafc07a58ade7d4d293133d8d9317235d41b0ad5bf8471283edc2372bcd` |
| `apps/web/public/favicon-48.png` | sample-2 `favicon-48.png`, byte for byte | 1,263 | `f0f36fedafe5b489c8d645a8e5a99d6c42088641b77133828e6fd8cd4199ceb6` |
| `apps/web/public/apple-touch-icon.png` | rendered: `favicon.svg` at 132 px, centred on an opaque `#fbf5ec` square, 180 × 180 | 3,261 | `6163a6bc9fde41d3b535dc9e764f6f7cfa4e34fd0559b87b870d88231f65c4eb` |
| `docs/design/logo/mark.svg`, `mark-mono.svg`, `mark-mono-dark.svg`, `favicon.svg`, `favicon-16.svg`, `lockup.svg` | sample-2, byte for byte | 892, 1,062, 1,062, 482, 375, 162,687 | `0084749c…`, `0b7bc1cc…`, `be2bf53d…`, `8f068424…`, `496c0d31…`, `9262d677…` |
| `docs/design/logo/mark-dark.svg`, `lockup-dark.svg` | sample-2, with `stroke="#5a3a28"` removed from the food's group, once each (decision 25) | 875, 162,670 | `22f69ec5…`, `18b78c00…` |
| `docs/design/logo/lockup.png`, `lockup-dark.png` | rendered from the two lockup SVGs at 486 × 120, transparent | 11,391, 10,762 | `bda01a27…`, `964788d9…` |

The three PNGs were rendered with the repository's Playwright Chromium (1.65.1, chromium-1255) by `REPO=$PWD SCRATCH=<scratch> node <scratch>/render-icons.cjs`, a script outside the repository; it is in the logs and not committed. The dark mark, rendered at 36 and 288 px on dark `surface` beside the sample, shows the salmon and the leaf as fills with no brown line; at 36 px the leaf is a green fleck. That matches option B as its label ("B: bỏ viền") and the #93 review describe it. I did not see the render shown to Kane.

**Breaks** (each made, run, reverted; tree clean after):

| Break | Red line |
| --- | --- |
| letter `fill-ink` | `× draws the shapes of docs/design/logo/mark.svg, one by one, each colour by its token class` |
| stem's `stroke-brand` removed | the same, and `× drops the food’s outline under dark:…` |
| the leaf removed | the same two |
| `dark:stroke-none` removed | `× drops the food’s outline under dark:, and draws the shapes of docs/design/logo/mark-dark.svg in dark mode (decision 25)` |
| `BowlMark` back (unit) | `× draws the letter mark, not the bowl mark, right before the Poke Life link (design §7.4.11)` |
| `BowlMark` back (e2e) | `"letter": "rgb(240, 127, 79)"` received for `rgb(196, 71, 31)` and `rgb(242, 128, 92)`; `"salmonOutline": null` |
| `href="/favicon-missing.png"` (e2e) | `- "image/png"` / `+ "text/html"` |
| light `--color-brand: #a93e1b` | `× the mark (§7.4.3, §7.4.11): light brand on dark canvas meets 3:1…` and `… on dark surface …`; every older light-`brand` pair still passes |
| light `--color-food-outline: #b39a88` | `× … light food-outline on light canvas meets 3:1…` and `… on light surface …` |

**README on GitHub.** At `c8f52b87` the contents API (`application/vnd.github.html+json`) returned `<themed-picture><picture><source … srcset="docs/design/logo/lockup-dark.png"><img … src="docs/design/logo/lockup.png">`: the addresses as written, relative, with nothing to `curl`. As the section says for that case, the README now names both files at `https://raw.githubusercontent.com/KaneNguyen03/poke-life/main/docs/design/logo/lockup.png` and `lockup-dark.png`, and the API returns those as written. Both answer 404 until this merges; the same paths on this branch answer `200 image/png`. Until then a reader of the branch sees the alt text "Poke Life" where the lockup goes.

**Checks.** `npm run lint` 0, `npm run typecheck` 0, `npm test` 0 (web 648, api 150, domain 204 and the others), `npm run build` 0, `npm run lint` after the build 0, `npm run test:e2e` 31/31; `doc-links.mjs` 0, `git ls-files` lists both lockup PNGs; `guards.test.mjs` 94/94; `plan-scope.mjs` `Route: plan PR 21c`, `22 changed, 0 outside the section.`; `pr-title.mjs` ok; gitleaks no leaks. Live, after `npm run db:reset` and `npm run dev`: the header shows the mark in light and dark at 1440 and 390 px, and `curl -sI` of each icon answers `200`, `Content-Type: image/png`.

**Captures for Kane** (not committed; on the build host, path in the report to the coordinator):

| File | sha256 |
| --- | --- |
| `header-1440-light.png`, `header-1440-dark.png`, `header-390-light.png`, `header-390-dark.png` (and `@2x` of each) | `af75273a…`, `c70c75d3…`, `4e57ad17…`, `26403ee5…` |
| `favicon-tab-light-strip.png`, `favicon-tab-dark-strip.png` (headed Chromium on `xvfb-run`, framebuffer read with `node:zlib`), with `-x4` and `-window` versions | `3386217c…`, `167eed41…` |
| `home-screen-icon-180.png`, `home-screen-mock-390.png` (an HTML mock, labelled as such) | `6163a6bc…`, `3cf570dc…` |

@coderabbitai review
