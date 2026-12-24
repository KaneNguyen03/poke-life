## Why

Kane chose the share image on 2026-12-24: asked "Ảnh chia sẻ link của poke-life dùng mẫu nào?", he picked "Mẫu 2, tô poke", and asked "Nếu dùng mẫu có ảnh món ăn: ghi "ảnh món ăn do AI tạo" ở đâu?", he picked "Trong dòng mô tả dưới ảnh". A builder may not write its own section, so this PR puts the share image into the plan and the design. The build follows as plan PR 21d once this merges.

## What changed

- `docs/v2-plan.md`: plan PR 21d, `feat(web): the share image and the page head a link preview reads`, in 21c's form. Number: a PR added later takes the number of the PR it lands after and the next free letter (revision of 2026-12-09, restated for 21c); 21d lands after 21c. Also its table row, the diagram, the revision note and the parallel list, and a pointer on 21c's "Leaves".
  - The picture is sample 2, byte for byte the file Kane saw (sha256 `67c71f46…`).
  - The head tags are each written out with its value.
  - The description is "Build your own poke bowl. Dish photos are AI-generated." (55 characters): the builders' wording of his choice, from `app.tagline` and `footer.photos`, shown to him in the build's captures.
  - The address is `https://poke.kanenguyen.com/share.png`, the hostname of design §11.3.
- `docs/process/plan-scope.json`: section `21d` mirrors the May touch list.
- `docs/v2-design.md`: §7.4.11 describes the share image; §7.4.7 says its description carries the photo note; §13 records decision 26.
- `docs/decisions.md`: decision 26, both questions, every option and detail shown, his two picks, and whose words they were.

## Scope

Documents and harness, no product path: route none.

- `scripts/guards/guards.test.mjs`: the self-test pins the plan table's row count (line 41). It goes from 31 to 32 for row 21d, as #54 and #93 raised it. Nothing else under `scripts/` changes.
- It and `docs/process/plan-scope.json` are harness files, so the PR is labelled `harness`.

## Tradeoffs

- One static head, so the tags are English for every reader; a Vietnamese head is under "Leaves" with its words.
- `<meta name="description">` takes the same words as `og:description`. That is the builders' choice, not Kane's.
- Preview cut lengths are general knowledge, not measured: at 55 characters the note ends before any cut the builders know of.

## Blast Radius

Documents and one self-test line. Until 21d merges, its title takes the plan route with the four paths listed in the section.

## Verification

- `guards.test.mjs`: 93/94 with row 21d before line 41 changed (`32 !== 31`), 94/94 after. Every other `scripts/guards/*.test.mjs` passes. `doc-links.mjs`, `pr-title.mjs`, `plan-scope.mjs` (route none), `defect-register.mjs` and `module-table.mjs` all exit 0.
- The scope guard as 21d will meet it, on a scratch branch never pushed, is in the verification comment, with every sentence that names Kane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
