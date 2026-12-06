# Contract derived from the brief, written before reading review-verdict.mjs

## Record keys

| key | type / allowed values | required | unknown siblings |
| --- | --- | --- | --- |
| top level | object with exactly verdict, commit, findings, checklist | all four | fail |
| verdict | exactly "pass" / "pass with conditions" / "fail" | yes | |
| commit | full 40-char SHA (hex) | yes | |
| findings | array | yes (may be empty) | |
| findings[].id | string, prefix by severity: blocker->B..., should-fix->S... (incl SF...), note->N... | yes | |
| findings[].severity | "blocker" / "should-fix" / "note" | yes | |
| findings[].title | string | yes | |
| findings[].evidence | string; for blocker & should-fix must hold file:line, a log link, or a command with output; note: none needed (may be empty) | yes (key present) | |
| finding unknown key | | | fail |
| checklist | object with six keys scope, tests_added, failing_first, no_comments, no_secrets, live_scenario | all six | IGNORED (on purpose, PR 4) |
| checklist.<k> | { result: pass/fail/n/a, reason: text } | both | (unknown key inside an item? not stated) |
| scope / no_comments / no_secrets .result | pass or fail only (no n/a) | | |

## Validator rules

| # | rule |
| --- | --- |
| R1 | reads the schema file (schema drives or backs the checks) |
| R2 | record = LAST fenced `json` block in review body |
| R3 | only blank lines between the record's closing fence and the verdict line (last line) |
| R4 | an earlier `json` block is evidence: allowed |
| R5 | a QA review (first line "Independent QA review...") with no record fails |
| R6 | record.commit == full SHA in the review's first line |
| R7 | in CI, record.commit == review.commit_id |
| R8 | record.verdict == verdict on the last line ("Verdict: X") |
| R9 | pass: no blocker and no checklist fail |
| R10 | pass with conditions: >=1 should-fix, no blocker |
| R11 | fail: >=1 blocker |
| R12 | blocker / should-fix evidence: file:line, log link, or command with output |
| R13 | severity enum; id prefix B/S(SF)/N matches severity |
| R14 | scope, no_comments, no_secrets: pass|fail only |
| R15 | closed record: unknown top-level key fails, unknown finding key fails, unknown checklist key ignored |
| R16 | printed review text goes through code() from qa-log.mjs |
| R17 | exit 0 + one line when valid; non-zero + one line per problem |
| R18 | review first line and last line remain where qa-log.mjs / archive-pr.sh read them; record after Not verified, before last line |

## Open questions to test (not stated by the brief)

- pass with conditions + checklist fail allowed? (brief: not forbidden)
- fail with checklist all pass allowed? (brief: needs a blocker only)
- pass with notes only: fine. pass with should-fix "for a later PR": forbidden? brief says pass has "no blocker and no checklist fail" only; should-fix not mentioned -> pass with should-fix allowed by brief.
- live_scenario n/a, tests_added n/a, failing_first n/a: allowed.
- commit uppercase hex? short SHA -> fail.
- duplicate ids? not stated.
- verdict line trailing whitespace / CRLF.
- json block fenced with ~~~ or ```json5 / ```JSON?

## Workflow

| # | rule |
| --- | --- |
| W1 | on pull_request_review types [submitted] |
| W2 | permissions contents: read, pull-requests: read (nothing else) |
| W3 | job if: github.event.review.user.login == github.repository_owner ; pinned by qa.test.sh |
| W4 | judges with base commit's scripts/qa via git archive "$BASE_SHA" scripts/qa |
| W5 | base without scripts/qa/review-verdict.mjs: says so and passes; only then |
| W6 | node from .nvmrc via actions/setup-node |
| W7 | review-verdict added to test-logs.yml workflows: list |
| W8 | not a required check |
| W9 | review text untrusted: never reaches a shell word unquoted, a path, or log unescaped |
