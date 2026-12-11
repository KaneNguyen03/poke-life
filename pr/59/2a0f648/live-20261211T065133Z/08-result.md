# PR 13b live scenario, head 2a0f648

Started from `npm run db:reset` (01-reset.txt), then `npm run dev`. One browser context (Playwright Chromium), no demo session: `/` and `/build` need none, and the reference menu is signed out.

| Condition (plan 13b, Live) | Expected | Actual | Result |
| --- | --- | --- | --- |
| `GET /api/v1/products` | 10 products, each its own `/images/products/<slug>-1024.webp` | count 10, 10 distinct `imageUrl`, each `/images/products/<slug>-1024.webp` (02-products.txt) | pass |
| `/` and `/build`, both widths, schemes, languages | each card its own dish in a circle, no grey table, rim kept; each ingredient its drawing | 16 captures (07-captures.txt, shots/), looked at; the circles show the dish to the rim, no grey table; 20 rows × 56 px disc with drawing, `aria-hidden` (06-build-drawings.txt); horizontal overflow 0 px on all 16 | pass |
| Network log of `/` at 1440 | only `.webp`, one width per photo, the `srcset` pick for `sizes`, no `.png` | 10 image requests, all `.webp`, 1 per photo, each the smallest width ≥ `sizes` (8 × 384, 2 × 768), 0 `.png` (03-network-1440.txt) | pass |
| Accessibility tree, card photos | alt in the page's language | en: "Classic Salmon poke bowl, from above" … "Salted edamame, from above"; vi: "Bát Cá hồi truyền thống, nhìn từ trên xuống" … "Đậu nành Nhật muối, nhìn từ trên xuống" (04-a11y-alt.txt) | pass |
| Footer | "Dish photos are AI-generated." / "Ảnh món ăn được tạo bằng AI." | one `contentinfo` right after `main`, en "Dish photos are AI-generated.", vi "Ảnh món ăn được tạo bằng AI." (05-footer.txt), 13 px `muted` as §7.4.6 sets (09-footer-style.txt); README "Credits" says it | pass |
| `/` against `menu-390.png` and `menu-1440.png` | no difference is a defect | list below | pass |

## Differences from the reference, classed

| Difference | Class |
| --- | --- |
| No hero (Classic Salmon at 264/500 px with the mango shape and sesame seeds); the title on one line, "your way" not in `brand-strong` | later (13c) |
| The demo entry is not in its oat panel and "Try the demo" has no arrow | later (13c) |
| No build-your-own banner with five drawings and its brand-quiet "Build a bowl" | later (13c) |
| Bowl cards: the photo sits inside the card instead of overlapping its top edge; name left-aligned in Be Vietnam Pro, not centred Fraunces; no kcal pill with flame; price not in Fraunces; no bag-plus icon on "Add to cart"; no `shadow-md` | later (13c) |
| Sides: 3 columns at 1440 (reference 4), and vertical cards at 390 (reference horizontal, photo left) | later (13c) |
| Product order: the API's (Classic Salmon, Garden Tofu, Salmon & Tuna Duo, Spicy Tuna, Teriyaki Chicken, Tropical Shrimp; Vegetable gyoza, Matcha mochi, Miso soup, Salted edamame) | content |
| Cart count 0 (reference 2) | content |
| The side cards show their own photos and no "Placeholder photo" caption | content |
| Teriyaki Chicken shows the replacement photo (bowl ratio 0.59) | spec |
| The footer line "Dish photos are AI-generated." (none in the reference) | spec (§7.4.7) |
| Photo circles: 240 px bowls and 132 px sides at 1440, 232 and 104 at 390, as the reference | none |
| `/build` at 390: the existing phone summary (`sticky bottom-0`, unchanged here) draws over the first base rows in a full-page capture | later (13c, bottom bar) |

Dark and Vietnamese beyond the first screen have no full-page reference: checked against §7.4.7 and §7.4.8 (same photos, dark ring from `--shadow-photo`, plate disc `#f4eadb` in dark). No defect.

Overall: pass.
