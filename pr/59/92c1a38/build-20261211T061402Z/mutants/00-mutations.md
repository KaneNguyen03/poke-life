# Mutants, each applied alone to the working tree at 92c1a38's parent commits, run, then reverted

| File | Change | Test run | Result |
| --- | --- | --- | --- |
| seed-no-imageurl.txt | `apps/api/prisma/seed/seed.ts`: the sides' `data` without `imageUrl` | `npm run test:int -w @poke-life/api -- prisma/seed/seed.int.test.ts` | exit 1 |
| font-unicode-range-swapped.txt | `theme.css`: `unicode-range` swapped between Be Vietnam Pro 400 latin and vietnamese (S2, M34 of #56) | `vitest run src/app/theme.test.ts` | exit 1 |
| font-display-block.txt | `theme.css`: `font-display: block` on Be Vietnam Pro 700 latin (S2, M35) | same | exit 1 |
| food-token-changed.txt | `theme.css`: `--color-food-salmon: #000000` (N4, M33) | same | exit 1 |
| food-plate-dark-changed.txt | `theme.css`: dark `--color-food-plate: #ffffff` | same | exit 1 |
| drawing-slug-missing.txt | `IngredientDrawing.tsx`: key `crispy-onion` renamed, so the slug has no drawing | `vitest run src/shared/ui/IngredientDrawing.test.tsx` | exit 1 |
| photo-over-200000-bytes.txt | `gyoza-768.webp` replaced by 200,001 bytes (restored from the supplied file, sha256 checked) | `vitest run src/shared/ui/ProductPhoto.test.tsx` | exit 1 |
| photo-width-missing.txt | `spicy-tuna-384.webp` moved out of the folder (moved back) | same | exit 1 |
| bowl-ratio-changed.txt | `ProductPhoto.tsx`: `teriyaki-chicken` ratio 0.71 (the mockup's) | same | exit 1 |

After the runs: the forty files match the supplied set's sha256, and `git status` was clean.
