# Measured at 8f643c6 (dev server, own database)

- e2e: 14 passed, exit 0; e2e/ unchanged.
- Live (from db:reset): bowl 924 kcal 186,000; checkout 410,000, default CASH; order 410,000 + 15,000, Placed, 0 arrived on first load; Preparing 400 ms after call; layer rgb(255,241,201) opacity 1 to 997 ms, 0.93 at 1.5 s, 0.50 at 2.0 s, 0.07 at 2.5 s, 0 at 3.0 s; transition opacity|1s|2s on ::before, row `all 0s`; row bg transparent. Reduced motion: layer 1 at 0..20 s; next update: only DELIVERED has a layer (content ""), others none. Cancel gone. Card 174,000 payable, declined text + Try again. Solid actions as round one. 140 captures.
- S1: probe-scheme 4 runs: light->dark and dark->light, settle 200 ms (hold) and 4000 ms (after fade): at 0.05 s word, by and layer in the new scheme. Contrast on layer+card: hold light word 14.26 by 5.84; hold dark word 9.55 by 5.60; after fade light 16.04/6.57, dark 14.27/8.37.
- S2: gap 400 and 800: Preparing row "layer none" at +0.05 s; OFD layer 1 to ~1.2 s, ~0.74 at 1.8 s, ~0.1 at 2.4 s, 0 at 3.0 s.
- Exception reach (exception/): reserve `max-lg:min-h-svh` only in session-check and order-loading at 390 (844 px); 1440: class present, 25 px (no reserve); signed out none; not found none; order shown none. Session-check state has no h1 (main: none either; round one had "Your orders").
- S3 head (s3-head): phone/address/note aria-invalid true, 2px danger border, error #b3261e light / #ff978c dark 14 px with 20px info icon via ::before, linked by aria-describedby; phone keeps hint (muted 13 px) before and after submit; focus stays on BUTTON.
- 44x44 + focus (a11y2, a11y2-rerun): checkout, checkout with errors, order cancellable, order after update: no control under 44x44; every Tab stop solid 3px focus ring, light and dark (first walk after a submit finds none: probe artifact, re-run order swapped).
- Large text: 13 states x 40 = 520 cells, 0 scroll sideways.
- SR: layer content "", position absolute, z -10, row isolate; aria snapshot during == after; no live-region mutation (N1 unchanged).
- CLS head dev delayed (median of 3): /orders 390 0.0893 (header row 0.0892), 1440 0.0025; /orders/:id 390 0.0980 (header row 0.0979), 1440 0.0025.
- Variants in my clone only (dev, delayed): reserve removed: /orders/:id 390 0.1312 (header 0.0892 + footer 0.0419) = author's figure; reserve as an empty aria-hidden spacer after the line instead of a wrapper: 0.0981 (header 0.0979). The extra 0.0087 on the header row comes from the reserved height, whatever its shape. Restored.
- CLS main (8acedf3 web = fbb50ed web), same delays: dev /orders 0.0893 / 0.0025, /orders/:id 0.0935 (header 0.0892 + footer 0.0041) / 0.0025; prod /orders 0.0893 / 0.0025, /orders/:id 0.0934 / 0.0025.
- CLS head prod: /orders 0.0893 / 0.0025, /orders/:id 0.0980 (header 0.0979) / 0.0025. Same as dev.
- S3 main (s3-main): messages as hints muted 13 px no icon; focus BUTTON. Head focus BUTTON: same as main.
- Servers stopped, dist-* removed, clone clean.
