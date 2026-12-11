# PR 13b live scenario, head cb8f0b0 (QA round for review 6298509234)

Started from `npm run db:reset` (01-reset.txt), then `npm run dev`. Playwright Chromium, one browser context for the 16 captures, no demo session.

| Condition (plan 13b, Live) | Expected | Actual | Result |
| --- | --- | --- | --- |
| `GET /api/v1/products` | 10 products, each its own `/images/products/<slug>-1024.webp` | count 10, 10 distinct `imageUrl` (02-products.txt) | pass |
| `/` and `/build`, both widths, schemes, languages | each card its own dish in a circle, no grey table, rim kept, and in dark the 1 px `line` ring (§7.4.7); each ingredient its drawing | 16 captures (07-captures.txt, shots/), 0 px horizontal overflow each; 20 rows × 56 px disc, drawing `aria-hidden` (06-build-drawings.txt); dark circle `box-shadow` starts with `rgb(63, 52, 42) 0px 0px 0px 1px` (crops/photo-shadow-after.txt; before the fix it was the light shadow without the ring, crops/photo-shadow-before.txt) | pass |
| Network of `/` at 1440 | only `.webp`, one width per photo, the `srcset` pick, no `.png` | 10 image requests, all `.webp`, 1 per photo, each the smallest width ≥ `sizes` (8 × 384, 2 × 768), 0 `.png` (03-network-1440.txt) | pass |
| Accessibility tree | alt in the page's language | 10 in en, 10 in vi, e.g. "Salmon & Tuna Duo poke bowl, from above" / "Bát Song ngư cá hồi cá ngừ, nhìn từ trên xuống" (04-a11y-alt.txt) | pass |
| Footer | "Dish photos are AI-generated." / "Ảnh món ăn được tạo bằng AI." | one `contentinfo`, right after `main`, 13 px, `rgb(107, 90, 78)`, both strings (05-footer.txt) | pass |
| Large text (QA S3) | no cell of `/build` worse than `main` | 80 cells (/ and /build × en, vi × 320, 340, 360, 375, 390 px × 100, 150, 175, 200 %): `/build` overflows only at vi 320 px 200 %, 10 px, as on `main` (08-overflow.txt) | pass |
| `/` against `menu-390.png` and `menu-1440.png` | no difference is a defect | the same list as on 2a0f648: 13c's layout (hero, demo panel, banner, card overlap and type, side columns and rows), content (API order, cart 0, sides' own photos), spec (Teriyaki Chicken photo, footer); the dark ring now as §7.4.7 sets | pass |

crops/: one photo card at DPR 2, light and dark, before and after the B1 fix, and `/build` at 320 px and 200 % text after the S3 fix.

Overall: pass.
