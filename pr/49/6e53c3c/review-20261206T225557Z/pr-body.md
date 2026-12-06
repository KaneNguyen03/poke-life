## Why

A QA review is Markdown: nothing checks that its verdict follows its findings, that each Blocker has evidence, or that the checklist was answered. PR 3 of the eval plan scores reviewers from a record, not from prose.

## What changed

- `scripts/qa/review-verdict.schema.json` and `scripts/qa/review-verdict.mjs`: the record (one fenced `json` block just before the verdict line, with a closed key set apart from the checklist) and its validator. It checks the record's place, its `commit` (against the first line, and in CI the review's `commit_id`, in full), its `verdict` against the last line and the findings, the evidence of each blocker and should-fix, each id's prefix against its severity, and the six checklist keys. Review text is printed only escaped, with control characters stripped.
- `.github/workflows/review-verdict.yml`: on `pull_request_review` `submitted`, owner's account only. A QA review that starts the run is judged itself, on its own commit; any other review judges the newest owner review on the head that opens with `Independent QA`. Both use the base commit's `scripts/qa`. One opening `Independent QA re-review` fails. It passes without judging only when the head has no QA review or the base has no validator, and fails when the base commit is missing.
- The `review-pr` skill (steps 2, 5, 6) writes the record and runs the validator before `gh pr review`. `test-logs` keeps each `review-verdict` run. Docs: `docs/quality/README.md` (new section "The verdict record", with what a green run means) and the skill's row in `docs/README.md`.
- Tests: `review-verdict.test.mjs` (54 cases); `qa.test.sh` runs them, pins the workflow's `if`, event, permissions and `--review`, and runs its own `run:` block through a stub `gh` for each case above, with a head copy that passes everything. A new case in `qa-log.test.mjs`.

## Scope

The brief's ten paths only. `qa.test.sh` also reads the `workflows:` list of `test-logs.yml` across lines (Prettier wraps it), and its N10 check now covers `pull_request_review` workflows.

## Tradeoffs

- `review-verdict` should **not** become required: it runs only when a review is posted, so a head with no review has no such check, and a required check would block every such PR.
- The workflow file is the pull request's own (`pull_request_review` runs the merge ref's copy); only `scripts/qa/` comes from the base. A PR that changes `review-verdict.yml` is checked by the coordinator by hand with `main`'s validator.
- The newest reviews on #45, #47 and #48 open with `Independent QA re-review`, which `isQaReview` does not count. This workflow now fails such a review; step 6 says a re-review opens with the QA line.
- A review is checked when it is submitted, not when it is edited.

## Blast Radius

A new check that is not required, plus one more name in `test-logs`. No product path changes.

## Verification

Build log, 17 proofs and the real reviews of #45, #47 and #48: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/49/4d5656c/build-20261205T082442Z. QA fixes for review 6212216440, red and green for each: https://github.com/KaneNguyen03/poke-life/pull/49#issuecomment-7463060329. Local list on a fresh clone of the head: all exit 0. CI: the checks on this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


