== 7463060329 KaneNguyen03 2026-12-06T19:06:02Z
### QA fixes for review 6212216440

Head `a0693a89c89238e26d11ad7318de1b8358a015bc`, on `d22471c`. New commits: `baabc7b` (code, workflow, tests) and `a0693a8` (docs, skill). Proofs, the change, the command, the exit code and the output for each: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/49/a0693a8/fix-20261206T190442Z.

| Finding | Status | Commit | Test |
| --- | --- | --- | --- |
| B1 a run started by a non-QA owner review passes without judging | fixed | `baabc7b`, docs `a0693a8` | 6 `B1 --review` cases in `review-verdict.test.mjs`; 8 `B1` checks through the `run:` block in `qa.test.sh` |
| S1 the docs say a PR cannot change the check of its own review | fixed | `a0693a8` | docs only |
| S2 WM2 the base copy judges | fixed | `baabc7b` | `qa.test.sh`: the scratch head holds a validator that passes everything; `judges with the base commit's validator, not the head's` |
| S2 TL1 `review-verdict` in `test-logs.yml` | fixed | `baabc7b` | `qa.test.sh` N10 pattern now matches `pull_request_review:` |
| S2 M5, M6 the full SHA, not a prefix | fixed | `baabc7b` | `the full commit is compared, not its first seven characters` |
| S2 M15 `--review` not on the PR exits 2 | fixed | `baabc7b` | `--review naming a review that is not on the pull request exits 2` |
| N1 a missing base commit reads as "no validator" | fixed | `baabc7b` | `qa.test.sh`: `N1 a base commit missing from the clone fails the run` |
| N2 control bytes printed; severity read through the prototype | fixed | `baabc7b` | two `N2:` cases |
| N5 only the `if` line pinned | fixed | `baabc7b` | `qa.test.sh` pins `pull_request_review:`, the `permissions` block and `--review "$REVIEW_ID"`; the block now runs with `bash -e`, Actions' default |
| N6 evidence shapes | fixed | `a0693a8` | skill step 6, one sentence |
| N3, N4, N7 | left | | recorded by the coordinator: N3 at the merge gate, N4 for PR 4, N7 a harness follow-up |

**B1, through the workflow's own `run:` block** (stub `gh`; the base commit holds the validator, the head a copy that passes everything):

| Case (run started by) | `d22471c` | new head |
| --- | --- | --- |
| reply after a QA review with no record | exit 0 `review 92 is not a QA review, so nothing is judged` | exit 1 `review 91: no verdict record: …` |
| reply after a valid QA review | exit 0 `review 92 is not a QA review, so nothing is judged` | exit 0 ``review 91: ok, `pass` at `2fa81ea` with 0 findings`` |
| reply, no QA review on the head | exit 0 `review 92 is not a QA review, so nothing is judged` | exit 0 `review 92 is not a QA review, and head 2fa81ea of #9 has no QA review, so there is nothing to judge` |
| owner review opening `Independent QA re-review` | exit 0 `review 93 is not a QA review, so nothing is judged` | exit 1 `review 93: the first line does not open with "Independent QA review", so the QA log does not count this review` |

The new `review-verdict.test.mjs` against `d22471c`'s validator: 38/49, all six `B1` cases red; on the new head 49/49.

**Mutants and notes, red then green:**

| Change | On `d22471c` | On the new head |
| --- | --- | --- |
| WM2 workflow runs `node "scripts/qa/review-verdict.mjs"` | `qa.test.sh` 192/192, exit 0 | 197/206, exit 1: `FAIL review-verdict's own command, with the base commit's validator, fails a QA review with no record (got 0, want 1)` |
| TL1 `review-verdict` dropped from `test-logs.yml` | 192/192, exit 0 | 205/206, exit 1: `FAIL N10 every workflow run on pull requests or a schedule is in test-logs.yml (got  review-verdict, want none)` |
| M5 first-line SHA compared by 7 characters | unit 40/40, exit 0 | 48/49, exit 1: `FAIL the full commit is compared, not its first seven characters` |
| M6 `commit_id` compared by 7 characters | 40/40, exit 0 | 48/49, exit 1: same case |
| M15 the "not on #n" exit removed | 40/40, exit 0 | 48/49, exit 1: `FAIL --review naming a review that is not on the pull request exits 2` |
| N1 `BASE_SHA` no such commit | exit 0 `the base commit 0123… has no validator, so no review is judged` | exit 1 `the base commit 0123… is not in this clone, so no review can be judged` |
| N2 key with ESC bytes, severity `constructor` | exit 1, key printed with raw ESC; `finding N1 is a constructor, so its id starts with function Object() { [native code] }` | exit 1, ESC stripped; only `findings[0].severity is "constructor", not one of blocker, should-fix, note` |

Local list on a fresh clone of the head: `review-verdict` 49/49, `qa-log` 8/8, `qa scripts self-test: 206/206 passed`, prettier, doc-links, pr-title, plan-scope (`Route: none needed`), gitleaks over `origin/main..HEAD`: all exit 0.

**After merge, for the coordinator.** The first owner review on a PR whose base holds the validator is the live proof.

```sh
gh run list --repo KaneNguyen03/poke-life --workflow review-verdict.yml --limit 5 --json databaseId,event,headSha,conclusion,createdAt
gh run view <run> --repo KaneNguyen03/poke-life --log | grep -E 'review-verdict:'
gh api repos/KaneNguyen03/poke-life/pulls/<n> --jq '.base.sha, .head.sha'
gh api repos/KaneNguyen03/poke-life/pulls/<n>/reviews --jq '[.[] | select(.user.login == "KaneNguyen03" and (.body | startswith("Independent QA")))] | sort_by(.submitted_at) | .[-1] | {id, commit_id, submitted_at}'
git fetch origin main qa-logs && git show origin/main:scripts/qa/review-verdict.mjs > /dev/null && echo "main has the validator"
git ls-tree --name-only origin/qa-logs ci/$(date -u +%F)/ | grep review-verdict
```

Set `qa-review` only when the newest `review-verdict` run on the head succeeded and its log shows `review-verdict: review <id>: ok, ...` for the review id the last command printed. A run saying `has no validator` is a PR whose base predates this merge. A run saying `nothing to judge` means the head has no QA review yet. On a PR that changes `.github/workflows/review-verdict.yml`, check by hand from a checkout of `main`: `node scripts/qa/review-verdict.mjs --pr <n> --head <full head sha>`.

== 7463619637 KaneNguyen03 2026-12-06T19:41:39Z
### QA fixes for review 6212216440

One more commit, `ad1ed8d`, on top of `a0693a8`, for the two rule choices the coordinator decided after CodeRabbit's two findings. No amend, no force-push. Logs: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/49/ad1ed8d/fix-20261206T194001Z

| Change | Test | Red at `a0693a8` | Green at `ad1ed8d` |
| --- | --- | --- | --- |
| A QA review that starts a run is judged itself, against its own `commit_id`, even when that commit is no longer the head. Its line names both commits: `review <id>, on <sha7>, not head <sha7>: ...` | unit: a stale QA review with a valid record (exit 0) and with a bad record (exit 1, its problem printed); `qa.test.sh`: the same two through the workflow's own `run:` block with the stub `gh` | unit 49/51: both print `no QA review on head 2fa81ea of #7, so nothing says it passed`; `qa.test.sh` 206/210 | unit 51/51; `qa.test.sh` 210/210 |
| A run started by any other review: unchanged. It judges the newest QA review on the head, and passes without judging only when the head has none | the B1 cases | n/a | unchanged, all pass |
| Docs: the stale case in "What a green run means"; when the base has no validator, the coordinator runs the validator by hand in file mode before setting `qa-review` (`main`'s copy for a PR branched before the merge, the PR's own copy for the PR that adds it) | doc-links | n/a | pass |

Local list on a fresh clone of `ad1ed8d`:
- unit tests 51/51; `qa-log.test.mjs` 8/8; `qa.test.sh` 210/210, started at a 1-minute load of 0.69;
- prettier, the doc-links test and `--list`, pr-title, plan-scope (`Route: none needed`) and gitleaks: all pass.

The after-merge commands in the earlier comment still apply. For a stale QA review, expect `review <id>, on <sha7>, not head <sha7>: ok, ...`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

