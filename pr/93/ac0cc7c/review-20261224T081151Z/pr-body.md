## Why

Kane chose the logo on 2026-12-24: asked "Chọn mẫu logo nào cho poke-life v2?", he picked "Mẫu 2, chữ p có cái tô" (sample 2, the p with the bowl), and for the dark mark, "B, bỏ viền" (B, drop the outline). The plan has no PR for a logo or a favicon, and a builder may not write its own section, so this PR puts the mark into the plan and the design. The build follows as plan PR 21c once this merges.

## What changed

- `docs/v2-plan.md`: plan PR 21c, `feat(web): the Poke Life mark in the header, its favicon and the README lockup` (Depends on, May touch, Change, Leaves, Visible result, Verification, captures for Kane). Number: a PR added later takes the number of the PR it lands after and the next letter, as 13a to 13d took 13's; 21c lands after 21b and before 22. Table row, diagram, revision note, parallel list; 22 now waits for 21c and keeps the lockup. Each icon choice cites its source, read 2026-12-24.
- `docs/process/plan-scope.json`: section `21c` mirrors the May touch list path by path.
- `docs/v2-design.md`: the §7.4 intro, §7.4.2 and §7.4.6's header row name the mark; new §7.4.11 (what it is, drawn after Fraunces, forms, smallest sizes, lockup, contrast); §7.4.3 gains eight rows, recomputed from `tokens.css`, and a paragraph on the mark's food; §13 records decisions 24 and 25.
- `docs/decisions.md`: decisions 24 and 25, Kane's picks quoted with the questions he answered, the coordinator's words beside each option marked as theirs.

## Scope

Documents and harness, no product path: route none.

- `scripts/guards/guards.test.mjs`: the self-test pins the plan table's row count (line 41); 30 becomes 31 for row 21c, as #54 raised it when it added 13a to 13d. Nothing else under `scripts/` changes.
- It and `docs/process/plan-scope.json` are harness files, so the PR is labelled `harness`.

## Tradeoffs

- The dark mark has no outline on the food, as Kane chose (decision 25); the first sample had it. §7.4.3 allows either; without it the fills are the edge (6.02 to 8.85:1).
- README lockup as PNG, not SVG: the SVG's words need its embedded font. The build checks how GitHub renders the `<picture>`.
- Icons: PNG 16, 32 and 48 px and a 180 px home-screen icon, new to Kane and in his captures, are in; an SVG icon and a `.ico` are out.

## Blast Radius

Documents and one self-test line. Until 21c merges, its title takes the plan route with the paths listed in the section. `theme.test.ts` does not change until the build.

## Verification

- `node scripts/guards/guards.test.mjs`: 94/94 (93/94 with row 21c before line 41 changed, on `31 !== 30`); every other `scripts/guards/*.test.mjs` passes.
- `doc-links.mjs`, `pr-title.mjs`, `plan-scope.mjs` (route none), `module-table.mjs`, `defect-register.mjs`: exit 0. `theme.test.ts` unchanged, 109/109.
- Scope guard as 21c will meet it (paths unchanged since `bdd7746`): every listed path accepted; `apps/web/src/shared/ui/ProductPhoto.tsx` refused. Details in the verification comments.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

