# Poke Life mark: captures of the real app

Captures for Kane from plan PR 21c, taken on 2026-12-24 from the running app (`npm run db:reset`, then `npm run dev`). They are not committed to the repository. The app ran on this checkout's own development ports, so the address bar in the two window captures shows `localhost`.

## The header (headless Chromium of the repository's Playwright, the real page `/`, signed out)

| File | What it shows | Size, bytes | sha256 |
| --- | --- | --- | --- |
| `header-1440-light.png` | the header at 1440 px wide, light scheme, device pixel ratio 1: the terracotta p beside "Poke Life", 36 px | 1440 × 73, 13519 | `af75273a80796cb02d086d003a8e53c1c862be5dee1c6a78fa4a9be2cd385b71` |
| `header-1440-dark.png` | the same in the dark scheme: the dark `brand` p, the salmon and the leaf without an outline | 1440 × 73, 13415 | `c70c75d3f4bb616bcd04ff67f3a068562ccad84b43a04323d0bfa691c0bb6630` |
| `header-390-light.png` | the header at 390 px wide, light, ratio 1: the p at 32 px, the badge under the words | 390 × 145, 13051 | `4e57ad17ed114694921d0f0a7b7b15c02268f95a6d0120a1b58342bf1df5a72e` |
| `header-390-dark.png` | the same in dark | 390 × 145, 13039 | `26403ee54824b74e651db2bf9788713709a370cb28667bb8b7d9231a27066526` |
| `header-1440-light@2x.png`, `header-1440-dark@2x.png`, `header-390-light@2x.png`, `header-390-dark@2x.png` | the same four at device pixel ratio 2, as a phone or a high-density laptop draws them | 2880 × 146 and 780 × 290 | `4f2dd46e…`, `11c25272…`, `36bc597f…`, `9e04282b…` |

## The favicon in a real browser tab (headed Chromium on a virtual display)

The repository's Playwright Chromium, `headless: false`, under `xvfb-run` with `Xvfb -fbdir`. The screen was read from the display's framebuffer file and converted to PNG with Node's own `zlib`, with no package added. The browser offers both tab strips: the light one is Chromium's default, and the dark one comes from its `--force-dark-mode` switch. The page used the matching colour scheme. Device pixel ratio 1, so the tab draws `favicon-16.png`.

| File | What it shows | Size, bytes | sha256 |
| --- | --- | --- | --- |
| `favicon-tab-light-strip.png` | the tab strip and the address bar, light: the terracotta p before "Poke Life v2" | 520 × 90, 5423 | `3386217c75b57209e2e57dff58d069f29708ecfc4beb2877235d428a2db6dbf8` |
| `favicon-tab-dark-strip.png` | the same on the dark tab strip | 520 × 90, 5371 | `167eed410cebea491dfcb3af06400cdae49350e79660d8f16df2ae61a73edabb` |
| `favicon-tab-light-x4.png`, `favicon-tab-dark-x4.png` | the tab alone, enlarged four times, pixel for pixel | 600 × 136 | `4f4e5aca…`, `762c9670…` |
| `favicon-tab-light-window.png`, `favicon-tab-dark-window.png` | the whole browser window: tab, address bar and the page with its header; the mouse pointer rests over the hero | 1100 × 700 | `e16bb92b…`, `b5f6ce93…` |

## The home-screen icon (new: Kane has not seen it)

| File | What it shows | Size, bytes | sha256 |
| --- | --- | --- | --- |
| `home-screen-icon-180.png` | the icon itself, a copy of `apps/web/public/apple-touch-icon.png`: the p from `favicon.svg` at 132 px, centred on an opaque `canvas` square of 180 px | 180 × 180, 3261 | `6163a6bc9fde41d3b535dc9e764f6f7cfa4e34fd0559b87b870d88231f65c4eb` |
| `home-screen-mock-390.png` | a mock of a phone home screen, drawn in HTML, not iOS, and labelled so on the image: the icon at 60 points with rounded corners (iOS masks the corners itself), the label "Poke Life", plain placeholder tiles and a dock; 390 × 844 points at ratio 3 | 1170 × 2532, 39424 | `3cf570dc89b58f69d48d65d599e226cc4338358cb3a41b0c86e00b03e8d8abd3` |
