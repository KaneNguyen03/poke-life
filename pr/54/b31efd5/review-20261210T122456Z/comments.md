## Comment 7583712907 at 2026-12-10T10:58:34Z

https://github.com/KaneNguyen03/poke-life/pull/54#issuecomment-7583712907

On N14 (borders), one part of the suggestion does not hold: a 2x measurement does not settle it. In Playwright's Chromium 159, a `border: 1.5px` computes as `1px` and a 10 px box with it is 12 px wide at device pixel ratios 1, 2 and 3; the reference's `.btn-quiet` reads `1px` at each. So `b31efd55` says the 1.5 px is the CSS value and that a reviewer checks the CSS, not the computed width of a capture. Evidence: `n14-border.txt` and `border.mjs` in [the round 2 logs](https://github.com/KaneNguyen03/poke-life/tree/87065854bc00fa7bf839f54f2b7998b9008da5e1/pr/54/b31efd5/fix-20261210T105651Z).


## Comment 7583785952 at 2026-12-10T11:01:28Z

https://github.com/KaneNguyen03/poke-life/pull/54#issuecomment-7583785952

<!-- coderabbit-ai-generated:v1 -->

@KaneNguyen03 CodeRabbit paused automatic reviews for this PR after reaching the reviewed commit limit. Later commits may go unreviewed while reviews are paused. Comment `@coderabbitai resume` to resume automatic reviews.

<!-- This is an auto-generated comment by CodeRabbit -->

