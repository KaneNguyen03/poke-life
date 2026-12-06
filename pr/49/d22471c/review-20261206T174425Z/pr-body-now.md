## Why

A QA review is Markdown: nothing checks that its verdict follows its findings, that each Blocker has evidence, or that the checklist was answered. PR 3 of the eval plan scores reviewers from a record, not from prose.

## What changed

- `scripts/qa/review-verdict.schema.json` and `scripts/qa/review-verdict.mjs`: the record (one fenced `json` block just before the verdict line, with a closed key set apart from the checklist) and its validator. It checks the record's place, its `commit` (against the first line, and in CI the review's `commit_id`), its `verdict` against the last line and the findings, the evidence of each blocker and should-fix, each id's prefix against its severity, and the six checklist keys. Review text is printed only through `code()`.
- `.github/workflows/review-verdict.yml`: on `pull_request_review` `submitted`, owner's account only, checks the newest QA review on the head with the base commit's `scripts/qa`. A base with no validator, or a review that is not a QA review (a reply on a thread, say), passes and judges nothing.
- The `review-pr` skill (steps 2, 5, 6) writes the record and runs the validator before `gh pr review`. `test-logs` keeps each `review-verdict` run. Docs: `docs/quality/README.md` (new section "The verdict record") and the skill's row in `docs/README.md`.
- Tests: `review-verdict.test.mjs` (36 cases); `qa.test.sh` runs them, pins the owner-only `if`, and runs the workflow's own `run:` block in a scratch repository through a stub `gh`. A new case in `qa-log.test.mjs`.

## Scope

The brief's ten paths only. `qa.test.sh` also reads the `workflows:` list of `test-logs.yml` across lines, because Prettier wraps the longer list.

## Tradeoffs

- `review-verdict` should **not** become required: it runs only when a review is posted, so a head with no review has no such check, and a required check would block every such PR.
- Only reviews that open with `Independent QA review` are checked, as `isQaReview` counts them. The newest reviews on #45, #47 and #48 open with `Independent QA re-review`, so the QA log, `archive-pr.sh` and this workflow never see them. Step 6 now says a re-review opens with the same words.
- The workflow checks a review when it is submitted, not when it is edited.

## Blast Radius

A new check that is not required, plus one more name in `test-logs`. No product path changes.

## Verification

The break log, with all 17 proofs (the change, the command, the exit code, the output) and the runs on the real reviews of #45, #47 and #48: https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/49/4d5656c/build-20261205T082442Z. Local list in a clean clone: all exit 0, `qa scripts self-test: 192/192 passed`. CI: the checks on this PR; `review-verdict` runs only once a review is posted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


<!-- This is an auto-generated comment: release notes by coderabbit.ai -->

<!-- coderabbit-ai-generated:v1 -->

## Summary by CodeRabbit

* **New Features**
  * QA reviews now include a structured verdict record that is checked for consistency before submission. Reviews that don’t meet the required format or checklist rules are flagged.
* **Documentation**
  * Updated the quality guidance to explain the verdict record, its validation, and how it appears in archived review records.

<!-- end of auto-generated comment: release notes by coderabbit.ai -->
