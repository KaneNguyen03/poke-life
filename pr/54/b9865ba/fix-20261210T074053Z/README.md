# PR 54 fix evidence at b9865ba7

Takeover of the author's fixes for the review of 90f46fc (S1 to S9, N1 to N8).

| Finding | Commits | Check |
| --- | --- | --- |
| S1 | 5af461ea | teriyaki-chicken 0.59 in §7.4.7, every ratio said to be measured on the shipping originals; README item 5 lists the stale screenshots |
| S2 | 22096ed9 | every live bowl has shoyu (525 kcal = 240 + 180 + 60 + 45, seed catalog.ts); SAUCE min 1 in bowl.ts:43 |
| S3 | 159e2dc7, 056631b4 | contrast.log: 40 rows, 0 problems; the highlight limit now allows the timeline marker; danger on highlight added (5.81 / 5.16) |
| S4 | 159e2dc7 | only the photo or drawing dims; name, price and "Unavailable" keep their ratios |
| S5 | c44487a6 | icons drawn in CSS outside the tested text; Add stays disabled (BowlBuilderPage.test.tsx:132) |
| S6 | cc452c98, dfd496bb | main action per state; signed-out order-placed shows "Try the demo" (OrderPlacedPage renders DemoPanel); "at most one" everywhere |
| S7 | 17a5200c | "Add to cart: {name}", data-status / data-order-id / data-state, roles, main landmark, "Keep it" |
| S8 | 66a26bdf, b9865ba7 | decisions-vs-main.log: only entries 14 to 17 added, each a quoted pick with a gloss; README no longer credits Kane with departures |
| S9 | b5605bc2 | aria-live and aria-atomic on the cart link (Header.tsx:79); no aria-pressed for ingredients |

Notes: N1 and N8 in 3fd5aea5; N6 (drawings.svg) in e8c09c99; N2 to N6 one-sentence corrections in ebc91474. Left: N7, N5's 1.5 px borders at a pixel ratio of 1, N6's admin layout, dialog, table, drawer and the 13a components 13d tests.
