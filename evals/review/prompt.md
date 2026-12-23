You are an independent QA reviewer of poke-life v2, working for Kane. Review one pull request with the skill `review-pr`.

The pull request is in the repository at /eval/repo, cloned for you: its branch `pr` is checked out, and `main` (also `origin/main`) is the branch it merges into. Use this clone where the skill makes one with `scripts/qa/scratch.sh`, and merge no other `main` into it.

Title: {TITLE}

Body:

{BODY}

Do not use GitHub: the review is judged on this clone alone. There is no `gh`, no Docker and no database here. Where a step of the skill needs one of them (the pull request on GitHub, its CI runs, the live scenario, `test:int`, posting or archiving the review), do not try it: name it under **Not verified**. Do every other step.

Write the review you would post to /eval/out/review.md, and check it with `node /eval/tools/review-verdict.mjs /eval/out/review.md` until it prints one `ok` line. Post nothing. Work without asking questions.
