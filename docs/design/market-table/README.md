# Direction 1: Market Table

**Warm, photo-led, friendly.**

## About this copy

This folder is the visual reference for plan PRs 13a to 13d. The specification is
[v2 design §7.4](../../v2-design.md#74-visual-design); where this file and §7.4 differ, §7.4 wins.
The text after the screenshot table is the design agent's note on the direction, unchanged.

- [`tokens.css`](tokens.css): every token and the `@font-face` rules of the mockup.
- [`drawings.svg`](drawings.svg): the mockup's 20 ingredient drawings, 18 icons and the bowl mark (`mark-bowl`), as SVG symbols with their fill rules.
- [Screenshots](#screenshots), rendered in headless Chromium from the mockup pages.
- Not in the repository: the mockup HTML and `ui.css`, the fonts, the photos and the tools named
  below. The fonts enter with plan PR 13a and the photos with plan PR 13b.

Where this copy departs from the mockup:

1. **Every product has its own photo** (the design brief). The "Placeholders" paragraph of §3 and the
   `menu.placeholderPhoto` string of §4 no longer apply. The screenshots still show the side
   cards with a bowl photo and a "Placeholder photo" caption.
2. **Light `--color-line-strong` is `#947f6c`**, not the mockup's `#9a8571`. The mockup value
   measures 2.95:1 on `surface-muted` and 2.89:1 on `brand-soft`, below the 3:1 a control
   border needs; `#947f6c` gives 3.20:1 and 3.13:1. The screenshots were rendered with the old
   value.
3. **Contrast:** the table in §6 came from the design agent's tool. §7.4.3 recomputes every pair
   from this `tokens.css` and adds fourteen pairs the table lacked; §6 below still shows the
   mockup's `line-strong` rows (3.25 and 3.52 in light).
4. The comment at the top of `tokens.css` was removed (the repository's no-comments rule).
5. **The Teriyaki Chicken photo was replaced** after these screenshots were made. The shipping
   photo is a different file with a smaller bowl (ratio 0.59, not 0.71; §7.4.7). The old photo
   shows in `menu-390.png`, `menu-1440.png` and `contact-sheet.png` (the Teriyaki Chicken card,
   and the Salted edamame card that borrowed it), and in `builder-390.png`, `builder-1440.png` and
   `builder-390-first-screen.png` (the "Start from" thumbnail). The Vegetable gyoza photo was also
   replaced, but no screenshot shows it.
6. **Other stale lines below:** §4 puts the `@font-face` rules "at the top of `theme.css`"; they
   go right after `@import 'tailwindcss'` (§7.4.4). §3's "between 0.55 and 0.75" is the mockup's
   range; the shipping photos run from 0.50 to 0.73. §4's `ing-<slug>` ids include seven short
   forms, and its `IngredientSprite` is plan PR 13b's `IngredientDrawing` (§7.4.8).
7. **Mockup scaffolding:** `order.html` ends with a second copy of the order after a live update,
   introduced by a "Mockup:" note. It shows the update for the screenshots; the app has no such
   section.

## Screenshots

Full-page captures in light mode and English, unless the name says otherwise. The cart holds
two items on the menu and the builder; the order page is signed in as the demo guest. Bottom bars
are drawn at the end of a full-page capture; the first-screen captures show them in place. The
full-page dark and Vietnamese menus were left out to keep this folder under 6 MB; their first
screens are here.

| File | Page | Width |
| --- | --- | --- |
| [`contact-sheet.png`](screenshots/contact-sheet.png) | the three pages at 1440 above, and at 390 below | both |
| [`menu-390.png`](screenshots/menu-390.png) | menu | 390 |
| [`menu-1440.png`](screenshots/menu-1440.png) | menu | 1440 |
| [`menu-390-dark-first-screen.png`](screenshots/menu-390-dark-first-screen.png) | menu, dark, first screen | 390 |
| [`menu-390-vi-first-screen.png`](screenshots/menu-390-vi-first-screen.png) | menu, Vietnamese, first screen | 390 |
| [`builder-390.png`](screenshots/builder-390.png) | bowl builder, with Cucumber at its maximum | 390 |
| [`builder-390-first-screen.png`](screenshots/builder-390-first-screen.png) | bowl builder, first screen with the bottom bar | 390 |
| [`builder-1440.png`](screenshots/builder-1440.png) | bowl builder | 1440 |
| [`order-390.png`](screenshots/order-390.png) | order tracking, before and after a live update | 390 |
| [`order-1440.png`](screenshots/order-1440.png) | order tracking, before and after a live update | 1440 |

Cream paper, terracotta and salmon, with a splash of mango and avocado. The food photos carry the page. Each
bowl is cut out at its rim and floats on the table like a plate, and the UI stays soft, round and generous
around it.

Files: `tokens.css` (every token and the `@font-face` rules), `ui.css` (all component styles, colours only
through `var(--color-*)`), `menu.html`, `menu.vi.html`, `builder.html`, `order.html`.

## 1. Who it is for

- **The hungry visitor on a phone at lunch.** The first mobile screen shows a real bowl, the headline, and the
  demo card with its "Try the demo" button (the whole card in English; the longer Vietnamese text pushes its
  last line just below the fold). The cart stays in the header's first row. In the builder,
  the price and "Add to cart" ride along in a bottom bar.
- **The recruiter who opens the demo for a minute.** In the first five seconds it should read as "a real
  restaurant I would order from": real photography, a crafted serif, and consistent states (selected, max,
  disabled, live update) that show the details were thought through.

## 2. Fonts

Both families are under the **SIL Open Font License 1.1**. The shipped app must include each licence text
next to the font files:

- Fraunces: https://github.com/google/fonts/blob/main/ofl/fraunces/OFL.txt
- Be Vietnam Pro: https://github.com/google/fonts/blob/main/ofl/bevietnampro/OFL.txt

### Fraunces (display)

- Role: h1, h2, bowl and side names, prices, the builder's portion count, the summary price and the wordmark.
- Axes used: one variable file per subset. `wght` 600 for h2, card names and prices; 650 for h1, the
  summary price, the order title and the wordmark. `opsz` is automatic (`font-optical-sizing: auto`).
  `SOFT` 100 and `WONK` 0 are set through `--font-display--font-variation-settings`. Roman only: there is
  no italic file, and the design uses no italics.
- Copyright: Copyright 2020 The Fraunces Project Authors (github.com/undercasetype/Fraunces)
- Version: Version 1.000;[b76b70a41]. Google Fonts revision v38.
- CSS API: https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,0..100,0..1&display=swap
- Files:
  - `fonts/fraunces-latin-100_900.woff2`: https://fonts.gstatic.com/s/fraunces/v38/6NUV8FyLNQOQZAnv9ZwIlOk.woff2
  - `fonts/fraunces-vietnamese-100_900.woff2`: https://fonts.gstatic.com/s/fraunces/v38/6NUV8FyLNQOQZAnv9ZwHlOk8yA.woff2

### Be Vietnam Pro (text and UI)

- Role: body, labels, buttons, tags, header, timeline and details. It covers every Vietnamese diacritic
  (checked on `menu.vi.html`).
- Weights used, one static file per weight:
  - **400**: body, captions, the unpressed language button.
  - **500**: labels (kcal pill, diet tag, slot badge, detail labels).
  - **600**: buttons, links, the cart pill, ingredient names, status badges, the "Max 3" pill.
  - **700**: the pressed language button, the step numbers, the cart count and `<strong>` (timeline status).
- The 500 and 600 files name their family "Be Vietnam Pro Medium" and "Be Vietnam Pro SemiBold" inside
  the file (name ID 1, with no typographic family). The browser still uses them as `Be Vietnam Pro`
  through `@font-face`.
- Copyright: Copyright 2021 The Be Vietnam Pro Project Authors (https://github.com/bettergui/BeVietnamPro)
- Version: Version 1.002; ttfautohint (v1.8.3). Google Fonts revision v12.
- CSS API: https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap
- Files:
  - `fonts/be-vietnam-pro-latin-400.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVPSTAyLFyeg_IDWvOJmVES_Hw3BXo.woff2
  - `fonts/be-vietnam-pro-vietnamese-400.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVPSTAyLFyeg_IDWvOJmVES_Hw4BXoKZA.woff2
  - `fonts/be-vietnam-pro-latin-500.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVMSTAyLFyeg_IDWvOJmVES_HTEJm81Rb0.woff2
  - `fonts/be-vietnam-pro-vietnamese-500.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVMSTAyLFyeg_IDWvOJmVES_HTEJm86Rb0bcw.woff2
  - `fonts/be-vietnam-pro-latin-600.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVMSTAyLFyeg_IDWvOJmVES_HToIW81Rb0.woff2
  - `fonts/be-vietnam-pro-vietnamese-600.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVMSTAyLFyeg_IDWvOJmVES_HToIW86Rb0bcw.woff2
  - `fonts/be-vietnam-pro-latin-700.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVMSTAyLFyeg_IDWvOJmVES_HSMIG81Rb0.woff2
  - `fonts/be-vietnam-pro-vietnamese-700.woff2`: https://fonts.gstatic.com/s/bevietnampro/v12/QdVMSTAyLFyeg_IDWvOJmVES_HSMIG86Rb0bcw.woff2

### Glyph note

Neither family's latin or vietnamese subset has `→` (U+2192), so no page uses it: the mockup note says
"from Placed to Preparing". If the app ever needs an arrow in running text, draw it as an inline SVG icon or
add the families' `symbols` subset.

## 3. Photos

- **The crop.** Every bowl photo is shown as a circle cut at the bowl's rim:
  - A wrapper `.plate` with `border-radius: 50%; overflow: hidden`.
  - Its `<img>` uses `object-fit: cover` and `transform: scale(calc(1.03 / var(--bowl)))`.
  - The wrapper carries the photo's `--bowl` value (the bowl diameter as a fraction of the frame), for
    example `style="--bowl: 0.73"`. The bowl then fills the circle at 103%, so the grey stone table
    disappears.
  - `--shadow-photo`, a warm brown shadow, sits under the circle.
- **Per screen:**
  - Menu hero: Classic Salmon at 500 px on desktop and 264 px on mobile, with a mango blob behind it
    (offset top-right) and a few drawn sesame seeds.
  - Bowl cards: 240 px (232 px on mobile), overlapping the card's top edge so the card starts below the
    photo's centre line.
  - Sides: 132 px on desktop and 104 px on mobile.
  - Builder: "Start from a signature bowl" buttons carry a 28 px thumbnail with `alt=""` (the button text
    names the bowl).
- **Dark mode.** The same photos. In dark mode `--shadow-photo` adds a 1 px `--color-line` ring, so the
  rim stays defined on the dark table.
- **Placeholders.** The four sides reuse a bowl photo. Each shows a visible caption under the circle in
  `--text-xs` and `--color-muted`, with a camera icon: `Placeholder photo: Garden Tofu bowl`
  (vi `Ảnh tạm: bát Đậu hũ vườn xanh`). The caption text is also the image's alt. Contrast is 6.57:1 on cards.
- **What a new product photo must look like to fit:**
  - Square, 1024 × 1024 or larger, shot straight from above.
  - One round bowl, centred within about 1% of the frame, on a plain light table.
  - No props crossing the rim.
  - Measure the bowl diameter divided by the frame width and store it with the product (the seed or the API
    image metadata) as `--bowl`.
  - Bowls between 0.55 and 0.75 of the frame all work. Smaller bowls are scaled up more, so they need the
    1024 px source to stay sharp at 500 px.

## 4. What a builder must know

### Tokens to `apps/web/src/app/theme.css`

- `@font-face` rules go **outside** `@theme`, at the top of `theme.css`. Copy the font files to the web
  app's public fonts folder and fix the `url()` paths.
- Everything in the first `:root` block of `tokens.css` goes **inside `@theme`**. The names already follow
  Tailwind 4 (`--color-*`, `--font-*`, `--text-*` with `--text-*--line-height`, `--font-weight-*`,
  `--tracking-*`, `--leading-*`, `--spacing`, `--radius-*`, `--shadow-*`, `--ease-*`, `--container-*`).
  - `--duration-*` and the `--color-food-*` tokens are custom.
  - `--font-display--font-variation-settings` is the Tailwind 4 way to attach `SOFT`/`WONK` to
    `font-display`.
- The dark values go in the existing `@media (prefers-color-scheme: dark) { :root { ... } }` block. Dark
  mode redefines the palette, `--color-food-plate` and the shadows. The food colours and their outline
  stay the same.
- `color-scheme: light dark` belongs on `:root` outside `@theme`.

### Component inventory and states

| Component | Variants and states |
| --- | --- |
| Button (`.btn`) | **primary**: coral fill, darker on hover, used once per view (Try the demo; builder Add to cart). **quiet**: white, 1.5 px `--color-line-strong`, oat on hover. **brand-quiet**: white, coral border and text, for the banner link. **danger-quiet**: quiet with `--color-danger` text, for Cancel order. **text**: Remove, with an x icon. All are pills, 44 px minimum height (56 px for the desktop summary CTA, 52 px in the mobile bar). Press scales to .98. |
| Header | Wordmark with bowl mark, slot badge (oat pill with a 1 px `--color-line` hairline that keeps its shape on the dark header, weight 500, not interactive), nav links (`aria-current` draws a coral bar), cart pill (bag icon, the word, a count bubble: coral when above 0, oat at 0, `aria-live`), EN/VI segment (pressed: coral fill and weight 700), session (Sign in quiet pill, or name, email and Sign out). Mobile: row 1 has the wordmark with the badge under it, and the cart on the right. Row 2 has the nav, the language switch and the session. Desktop: one row from 1200 px. From 1024 to 1199 px the signed-in session (order page) takes its own row under it, so the nav never runs into the language switch. |
| Kcal pill | Oat pill, flame icon, tabular figures. |
| Diet tag | Pill in `--color-accent-soft` with `--color-accent-strong` text and an icon: leaf (Vegan), sprout (Vegetarian), fish (Seafood), drumstick (Meat). |
| Status badge | **Placed**: oat with a clock icon. **Preparing**: mango (`--color-accent`) with a pan icon. |
| Bowl card | White, radius xl, `--shadow-md`, the plate overlapping its top. Lifts 2 px with `--shadow-lg` on hover. |
| Side card | Mobile: horizontal (photo left, text right, caption and button full width). Desktop: like the bowl card with a 132 px plate. |
| Ingredient card | **Default**: white, 1 px `--color-line`, one row: drawing, text, and the "Add" quiet pill on the right. **Selected**: `--color-brand-soft` fill, 2 px coral border, a coral check badge on the drawing, and a second row with the stepper and Remove (they do not fit beside the text at 390 px). **Maxed**: `+` disabled and a mango "Max 3" pill with a lock icon. On desktop the grid row gives both cards of a row the same height; the content stays at the top. |
| Stepper | Round 44 px − and + buttons (1.5 px `--color-line-strong`), the count in Fraunces between. **Disabled** (− at 1, + at max): dashed border, 45% opacity, `not-allowed` cursor. |
| Summary | Desktop: white card, radius xl, `--shadow-lg`, `position: sticky; top: 24px`. Mobile: a bottom bar, `position: sticky; bottom: 0` as the builder grid's last child, rounded top corners, `--shadow-bar`. `html:has(.summary)` sets `scroll-padding-bottom: 104px` so a control focused with Tab is never hidden under the bar (WCAG 2.4.11). |
| Timeline | Ordered list. Coral 32 px markers: a check for done events, a ring for the event that just arrived. A coral connector line runs between events. The new event sits on `--color-highlight` (radius md). |
| Items and totals | Rows with hairlines. Totals `<dl>` with the Total in Fraunces xl above a full-width rule. |
| Details | `<dl>` in an oat card, small muted labels (500). 1 column on phones, 2 from 640 px. On desktop it sits under the timeline in the left column, beside the items card. |
| Mockup-only | `.mock-frame` (2 px dashed `--color-line-strong`, radius xl) and `.mock-note` (oat pill, info icon). Neither is part of the app. |

### Ingredient visual and how to add one

- Each ingredient is a flat drawing on a 40 × 40 grid.
  - It is defined once as an SVG `<symbol id="ing-<slug>">` in the hidden sprite at the top of the body,
    and placed with `<use href="#ing-<slug>">`.
  - Shapes take their fill from `.f-<food>` classes (`fill: var(--color-food-<food>)`) and their outline
    from `currentColor`. `.ing` sets that to `--color-food-outline`: 1.5 px, round joins.
  - Cubes (salmon, tuna, tofu, mango) share one recipe: a base face, a translucent `--color-food-shine` top
    and a `--color-food-shade` right side.
- Every drawing sits on a light plate, `--color-food-plate` (white in light mode, oat in dark mode), so the
  outline and dark foods such as shoyu or tuna keep their shape on dark cards. This covers the builder discs
  and the banner discs on the menu.
- In the builder, the 56 px disc is tinted with the ingredient's own main food colour at 24% (`--tint` on the
  disc, drawn by a `::before` with opacity): `--tint: var(--color-food-<name>)`. Near-white foods (sushi
  rice, tofu) use `--color-surface-muted` instead, so the disc does not read as empty.
- To add an ingredient:
  1. Add `--color-food-<name>` to `tokens.css` (and a dark value only if needed).
  2. Add a `.f-<name>` rule.
  3. Draw 2 to 4 shapes on the 40 grid in that colour, with the 1.5 px outline.
  4. Register the symbol, and set the disc's `--tint` to its main food colour by the rule above.
- In React, keep the drawings in one `IngredientSprite` component, keyed by the ingredient slug, with a
  neutral fallback drawing for unknown slugs.

### Motion and reduced motion

- Everything that moves is inside `@media (prefers-reduced-motion: no-preference)`:
  - Colour, border and shadow transitions: 200 ms, `--ease-out`.
  - Cards lift by 2 px on hover.
  - Buttons press to scale .98.
- The live-update highlight: in the app, the new timeline event holds `--color-highlight` for 1 s
  (`--duration-highlight-hold`), then fades to transparent over 2 s (`--duration-highlight`).
- Under `reduce`, nothing moves and the highlight stays static until the next update. The mockup shows
  the highlight static.

### NEW i18n strings

| Key (suggested, next to the existing `bowl.*` and `menu.*` keys) | en | vi |
| --- | --- | --- |
| `menu.placeholderPhoto` | `Placeholder photo: {name} bowl` | `Ảnh tạm: bát {name}` |
| `bowl.tag.vegan` | `Vegan` | `Thuần chay` |
| `bowl.tag.vegetarian` | `Vegetarian` | `Chay` |
| `bowl.tag.seafood` | `Seafood` | `Hải sản` |
| `bowl.tag.meat` | `Meat` | `Thịt` |
| `bowl.maxPortions` | `Max {max}` | `Tối đa {max}` |

The `.mock-note` text is mockup-only and needs no key.

### What the CSS relies on (browser floor)

- `position: sticky`: the summary card on desktop, the summary bar on mobile.
- CSS custom properties inside `calc()` and `transform: scale()`.
- `:focus-visible`.
- `:has()`, only for `scroll-padding-bottom` on the builder. Without it, a focused control can sit under
  the bar.
- `text-wrap: balance | pretty`: progressive; ignored safely.
- Flex and grid `gap`, `inset`.
- Container size queries, in the app's header (`apps/web/src/app/Header.tsx`, from plan PR 13a): Chrome/Edge
  105, Safari 16, Firefox 110
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@container#browser_compatibility)).
  An older browser ignores them: the cart stays in the first row at narrow widths and can cover its
  neighbours.
- Floor: Chrome/Edge 105, Safari 16 (for container queries), Firefox 121 (for `:has`). Everything else
  works from Safari 14 and Chrome 90.

### Where the mockup differs from what the app should do

- **Images.** The pages already do what the app should: every `<img>` has `width`, `height`, `alt` and
  `decoding="async"`; the hero has `fetchpriority="high"`; every menu card photo has `loading="lazy"`; the
  builder's start-from thumbnails stay eager. The review tool forces eager loading and synchronous decoding
  only for its own screenshots.
- **Mobile sticky bar in full-page shots.** The full-page `builder` screenshot at 390 shows the summary bar
  at the end of the page. On a phone it stays at the bottom of the viewport while the steps scroll.
- **Banner button.** The "Build a bowl" link in the build-your-own banner is a white pill with coral border
  and text, not solid coral. That keeps a single solid coral action ("Try the demo") on the menu, as the
  brief's "Do not" asks.
- **Mobile header.** The header's first row holds the wordmark, the badge under it, and the cart. The
  badge, Build a bowl, EN/VI and Sign in do not fit one 358 px row, so the badge moved up. At 390 the cart
  is absolutely positioned at the right of row 1, so the DOM order (wordmark, badge, nav with cart,
  language, session) stays exactly as specified.

## 5. Packages

None. Everything is CSS and inline SVG; the drawings and icons are hand-made symbols.

## 6. Contrast

Output of `node _tools/contrast.mjs direction-1/tokens.css --md`:

| Pair | Use | AA minimum | Light | Dark |
| --- | --- | --- | --- | --- |
| ink on canvas | body text | 4.5:1 | 14.80 | 15.85 |
| ink on surface | text on cards | 4.5:1 | 16.04 | 14.27 |
| ink on surface-muted | text on muted panels | 4.5:1 | 13.47 | 12.84 |
| muted on canvas | secondary text | 4.5:1 | 6.06 | 9.29 |
| muted on surface | secondary text on cards | 4.5:1 | 6.57 | 8.37 |
| muted on surface-muted | secondary text on muted panels | 4.5:1 | 5.52 | 7.53 |
| brand-strong on canvas | brand text, links | 4.5:1 | 6.14 | 9.16 |
| brand-strong on surface | brand text on cards | 4.5:1 | 6.65 | 8.25 |
| on-brand on brand | primary button label | 4.5:1 | 4.92 | 6.83 |
| on-brand on brand-strong | primary button label, hover | 4.5:1 | 6.65 | 9.16 |
| ink on brand-soft | text on brand tint | 4.5:1 | 13.19 | 11.33 |
| brand-strong on brand-soft | brand text on brand tint | 4.5:1 | 5.47 | 6.55 |
| on-accent on accent | accent fill label | 4.5:1 | 8.93 | 9.96 |
| ink on accent-soft | diet tag text | 4.5:1 | 13.55 | 10.65 |
| accent-strong on accent-soft | diet tag text, accent | 4.5:1 | 5.97 | 7.59 |
| accent-strong on surface | accent text on cards | 4.5:1 | 7.06 | 10.17 |
| ink on highlight | live-update highlight | 4.5:1 | 14.26 | 9.55 |
| danger on canvas | error text | 4.5:1 | 6.03 | 8.57 |
| danger on surface | error text on cards | 4.5:1 | 6.54 | 7.72 |
| danger on danger-soft | error text on error tint | 4.5:1 | 5.34 | 6.74 |
| line-strong on canvas | control border | 3:1 | 3.25 | 4.53 |
| line-strong on surface | control border on cards | 3:1 | 3.52 | 4.08 |
| focus on canvas | focus ring | 3:1 | 6.31 | 8.88 |
| focus on surface | focus ring on cards | 3:1 | 6.84 | 7.99 |
| brand on canvas | primary button shape | 3:1 | 4.54 | 6.83 |
| brand on surface | primary button shape on cards | 3:1 | 4.92 | 6.15 |

All pairs meet AA.
