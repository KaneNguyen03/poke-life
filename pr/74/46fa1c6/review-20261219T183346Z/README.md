# Independent QA review (closing confirmation) of #74 at 46fa1c611f0a73c3d20e27e094650547d3842d82

One scratch clone of the head merged with `main` 905cfc5 (a fast-forward: the merge tree is the head's,
`8458a38`). Paths are redacted to `<scratch>`, `<tmp>` and `<home>`; CodeRabbit links to `<cr-link>`.

| Log | What |
| --- | --- |
| `logs/01-npm-ci.log` | `npm ci`, exit 0 |
| `logs/02-check-runs-46fa1c6.tsv` | every check run on the head; the cancelled `pr-guards` run 50522886555 and the later run 50522897425 that passed |
| `logs/03-pr-body-46fa1c6.md`, `logs/04-author-comment.md` | the PR body (34 lines) and the author's verification comment |
| `logs/10-checks.log` | the diff 5ef069d..46fa1c6 (one file, word diff), Prettier, doc links, guards self-test, base copies of the title, scope and harness guards, gitleaks, merge tree, added comments |
| `logs/20-v1-static-cases.log` | the ten `v1-*` cases whose check is a harness script, with the files their patches touch |
| `logs/21-v1-case-history.log` | the PR that added each `v1-*` case, the first commit of each `[v1:<id>]` tag, and which PRs carry a plan title |
| `logs/30-…`, `logs/31-…`, `logs/32-…` | CodeRabbit's summary, its one inline comment and its review of 46fa1c6 |
