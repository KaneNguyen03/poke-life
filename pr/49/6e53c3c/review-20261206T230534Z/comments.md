## Comment 7466104134 at 2026-12-06T22:24:17Z

https://github.com/KaneNguyen03/poke-life/pull/49#issuecomment-7466104134

### QA fixes for review 6213442605

One new commit, `6e53c3c`, on top of `84d02a5`. No amend, no force-push. Logs: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/49/6e53c3c/fix-20261206T222055Z

| Finding | Status | What changed | Red | Green, at `6e53c3c` |
| --- | --- | --- | --- | --- |
| S1 file-mode fallback | fixed | The coordinator's check by hand is `--pr <n> --head <sha>` only, where `<sha>` is the head `qa-review` is set on. File mode is the reviewer's check before posting, never the coordinator's | file mode on a record naming `affdb60` (to be posted on `2fa81ea`): exit 0, ``ok, `pass` at `affdb60` ``; `--pr` refuses it (test "the record is checked against the commit_id") | docs |
| N1 "whatever review started the run" | fixed | The workflow paragraph: a QA review that starts the run is judged itself; a run started by any other review judges the newest claimed QA review on the head | n/a | doc-links pass |
| N2 coordinator paragraph | fixed | `<sha>` is the head `qa-review` is set on; the coordinator reads the newest run whose job ran, since a skipped run does not count | n/a | docs |
| N3 claimed QA review | fixed | One line: an owner review that opens with exactly `Independent QA`, a reply included; not one that opens with whitespace, a BOM or lower case | n/a | docs |
| N4 R5, newest by id | pinned | test "a lower review id submitted later is the newest (not the highest id)" | mutant "sort by id": 51/51 on `84d02a5`'s tests | the mutant fails it, 53/54 |
| N4 R4, `commit_id` not 40 hex | pinned | test "a QA review whose commit_id is not 40 hex characters exits 2" | mutant "no hex check": 51/51 | the mutant fails it, 53/54 |
| N5 format characters | fixed | Printed review text also drops U+061C, U+200B to U+200F, U+202A to U+202E, U+2060 to U+2069 and U+FEFF | the new test fails on `84d02a5` (53/54): the key prints with its bidi characters | 54/54 |
| N6 after-merge commands | fixed | below | n/a | n/a |
| N7 body count | fixed | `review-verdict.test.mjs` has 54 cases | n/a | n/a |

**Local list** on a fresh clone of `6e53c3c`:
- `review-verdict.test.mjs` 54/54 and `qa-log.test.mjs` 8/8;
- `qa.test.sh` 210/210, started at a 1-minute load of 0.97;
- prettier 3.10.1, the doc-links test and `--list`, pr-title, plan-scope (`Route: none needed`) and gitleaks over `origin/main..HEAD`: all pass.

**After merge: checking the first live run**

The run, with `<n>` the pull request whose QA review started it:

```sh
gh run list --repo KaneNguyen03/poke-life --workflow review-verdict.yml --limit 10 --json databaseId,event,headSha,conclusion,createdAt
gh run view <id> --repo KaneNguyen03/poke-life --log | grep -E 'Z review-verdict: '
```

The `grep` matches the job's output lines, which follow the timestamp, and not the echoed source of the `run:` block. Expect one of these:
- `review <id>: ok, ...`, or `review <id>, on <sha7>, not head <sha7>: ok, ...`;
- one line per problem;
- `... has no QA review, so there is nothing to judge`.
Never `has no validator` once the base holds it.

Which review it judged, and on which commit:

```sh
gh api --paginate 'repos/KaneNguyen03/poke-life/pulls/<n>/reviews?per_page=100' --jq '.[] | {id, commit_id, user: .user.login, submitted_at}'
gh api repos/KaneNguyen03/poke-life/pulls/<n> --jq '.base.sha, .head.sha'
git fetch origin && git cat-file -e "<base sha>:scripts/qa/review-verdict.mjs" && echo "base has the validator"
```

That the run was archived, as a `ci/<date>/review-verdict-<run>-<attempt>-<sha7>/` folder from `test-logs`:

```sh
git fetch origin qa-logs && git ls-tree -r --name-only origin/qa-logs -- ci | grep -- '/review-verdict-'
```

🤖 Generated with [Claude Code](https://claude.com/claude-code)


