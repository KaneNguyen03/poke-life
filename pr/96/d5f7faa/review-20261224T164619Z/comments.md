## Comment 8039349475 at 2026-12-24T16:23:22Z

https://github.com/KaneNguyen03/poke-life/pull/96#issuecomment-8039349475

Verification at head `60eabcb9`, the round that answers [the review of `978d9df0`](https://github.com/KaneNguyen03/poke-life/pull/96#pullrequestreview-6498587869). All findings are taken except N7, which is `main`'s gap and recorded by the coordinator; none is disputed.

**Diff against `978d9df0`:** `docs/v2-plan.md` (+26 −8) and `docs/v2-design.md` (+1 −1). `docs/process/plan-scope.json` and `scripts/guards/guards.test.mjs` are unchanged, and so is the "May touch" line: this round changes no path.

| Hunk | Finding | Now reads |
| --- | --- | --- |
| plan :784 | S1, N4 | "A previewer that skips `og:description` may fall back to it; no service the builders read documents that. That is the builders' reading; Kane chose only that the photo note goes in the description under the picture (decision 26)." |
| plan :786 | S2 | "`og:image:alt` is the builders' wording. Its first half, "Salmon poke bowl, from above", is the hero photo's own alt text (§7.4.7). Its second half, ", with the Poke Life mark and name", is new. It is what a screen reader says…; Kane reads it in this PR's captures before it merges." |
| plan "Captures for Kane" | S2 | lists `og:title` (the preview's title), `og:description` (the line under the picture), `<meta name="description">` (the line a search result shows under the site's name), `og:image:alt` (what a screen reader says for the picture), and `<title>` "Poke Life v2" as it stays (the tab's title), each taken from the built head. "Kane reads all of these strings before the build merges." |
| design :527 | N1 | "…in the place Kane chose for the photo note (decision 26). Using the footer's sentence as the words is the builders' choice (plan PR 21d)." |
| plan :790 and the real-app line | N2 | "after the first deploy that holds 21d. 22 does not wait for 21d, so Kane's first deploy may go out without it." The check uses an app that no one has used for that address in the last half hour; Slack's "around 30 minutes" is quoted as the review read it, and the builders have not read it. |
| plan :768 and a new Verification line | N3 | "It is meant to draw the same picture…; the source check under Verification measures how close it comes." The source check renders `share.html` once (Playwright Chromium, 1200 × 630, ratio 1) and gives the differing pixels and the largest channel difference in the PR comment, render not committed. It passes when every differing pixel lies on an edge and they are under 1 % of 756,000; it says why zero may not be reachable. |
| plan Live | N5 | `curl -sI "localhost:$(npm run -s dev:env -- --get POKE_WEB_PORT)/share.png"` for 200 `image/png`, and `curl -s "…/share.png" \| sha256sum` for the hash. |
| plan :106 | N6 | "21d with 22 (21b has merged)." |

**Guards:** `guards.test.mjs` 94/94, `defect-register.test.mjs` 17/17, `doc-links.test.mjs` 15/15, `module-table.test.mjs` 11/11; `doc-links.mjs`, `pr-title.mjs`, `plan-scope.mjs` (`Route: none needed (no product path changed).`) and `defect-register.mjs` all exit 0.

**Sentences that name Kane, added or changed this round.** His answers are (A) "Mẫu 2, tô poke" and (B) "Trong dòng mô tả dưới ảnh".

| Sentence | Rests on |
| --- | --- |
| "Kane chose only that the photo note goes in the description under the picture (decision 26)." | B |
| "…in the place Kane chose for the photo note (decision 26)." (design §7.4.7) | B |
| "The committed PNG stays the file Kane saw whatever this check shows." | A, and the file's sha256 |
| "Kane reads it in this PR's captures before it merges." / "Kane reads all of these strings before the build merges." / "…the coordinator shows them to Kane." | not a choice of his: the plan's instruction to the build |
| "22 does not wait for 21d, so Kane's first deploy may go out without it." | not a choice of his: the deploy design §11.3 leaves to him |


## Comment 8039680749 at 2026-12-24T16:35:50Z

https://github.com/KaneNguyen03/poke-life/pull/96#issuecomment-8039680749

@coderabbitai review

