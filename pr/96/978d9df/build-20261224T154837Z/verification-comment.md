Verification at head `978d9df0`.

**Guards on this branch**

| Check | Exit | Result |
| --- | --- | --- |
| `node scripts/guards/guards.test.mjs` with row 21d, before line 41 changed | 1 | 93/94, `FAIL every PR in the plan table has a section with the same title, and no extra ones`, `32 !== 31` |
| the same after line 41 says 32 | 0 | 94/94 |
| `defect-register.test.mjs`, `doc-links.test.mjs`, `module-table.test.mjs` | 0 | 17/17, 15/15, 11/11 |
| `doc-links.mjs` | 0 | 40 Markdown files, 242 links |
| `pr-title.mjs --title "<this title>"` | 0 | 92 characters |
| `plan-scope.mjs --title "<this title>" --body-file <body> --base origin/main` | 0 | `Route: none needed (no product path changed).` |
| `defect-register.mjs`, `module-table.mjs` | 0 | 0 problems |
| `gitleaks git . --log-opts="origin/main..HEAD"` | 0 | no leaks |

**The scope guard as plan PR 21d will meet it.** I ran it on a scratch clone of this branch with a branch that was never pushed, base = this branch, title `feat(web): the share image and the page head a link preview reads`, and an empty body. `GH_REPO` was set for the read-only merged-titles lookup.

1. One change to each of the four listed paths (`apps/web/index.html`, `apps/web/public/share.png`, `docs/design/logo/share.html`, `e2e/header.spec.ts`): `Route: plan PR 21d (...)`, `4 changed, 0 outside the section.`, exit 0.
2. The same plus `apps/web/src/app/Header.tsx`: `5 changed, 1 outside the section.`, `NOT EXPLAINED: apps/web/src/app/Header.tsx`, exit 1.

**Every added sentence that names Kane, and the answer of his it rests on**

Kane's two answers, on 2026-12-24 at 22:36 (Vietnam time):
- (A) asked "Ảnh chia sẻ link của poke-life dùng mẫu nào?", he picked "Mẫu 2, tô poke";
- (B) asked "Nếu dùng mẫu có ảnh món ăn: ghi "ảnh món ăn do AI tạo" ở đâu?", he picked "Trong dòng mô tả dưới ảnh".

| Where | Sentence | Rests on |
| --- | --- | --- |
| `docs/decisions.md` row 26 | the whole row: both questions, every option and detail, the recommendations marked, his two picks | A and B, word for word. The labels, details and recommendations are said to be the coordinator's, the samples the builders'; "He gave no reason." |
| `docs/v2-design.md` §7.4.7 | "…carries the footer's sentence, "Dish photos are AI-generated.", where Kane chose to put it (decision 26)." | B |
| `docs/v2-design.md` §13 | "Asked "Ảnh chia sẻ link…", Kane picked "Mẫu 2, tô poke". Asked "Nếu dùng mẫu…", he picked "Trong dòng mô tả dưới ảnh"." | A and B, quoted |
| `docs/v2-plan.md` revision note | "PR 21d builds the share image Kane chose (decision 26, …)" | A |
| `docs/v2-plan.md` 21d, Depends on | "Kane chose the picture and where its photo note goes (decision 26)" | A and B |
| `docs/v2-plan.md` 21d, The picture | "…the share image Kane chose, byte for byte the file he saw…" | A, and the folder of what he was shown |
| `docs/v2-plan.md` 21d, Its source | "The committed PNG is the file Kane saw, not a new render…" | A |
| `docs/v2-plan.md` 21d, The description | "It carries the note where Kane chose to put it (decision 26)." / "Kane sees the words in this PR's captures before it merges." | B; the second sentence is the plan's instruction to the build, not his words |
| `docs/v2-plan.md` 21d, The plain description | "That is the builders' reading; Kane chose only the share description." | B, and marks the rest as the builders' reading |
| `docs/v2-plan.md` 21c, Leaves | "(he chose it on 2026-12-24, decision 26; plan PR 21d builds it)" | A |
| `docs/v2-plan.md` 21d, address, Leaves, Verification, Captures | "…until Kane's first deploy…", "Captures for Kane", "That way Kane reads the description's words before the merge.", "…the coordinator shows it to Kane." | not a choice of his: the deploy that design §11.3 leaves to him, and the plan's instruction to the build |

The description's words, "Build your own poke bowl. Dish photos are AI-generated.", are not Kane's. The section says they are the builders' wording of his choice B, made from `app.tagline` and `footer.photos`.
