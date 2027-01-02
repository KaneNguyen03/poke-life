# 0008. Test evidence is kept on the `qa-logs` branch, and reports on a private Allure server

- **Status:** Accepted, 2026-11-29 for `qa-logs` (#18); the report server since 2026-12-04 (#45).
  The protection of `qa-logs` was the coordinator's own act of 2026-11-29, not a decision of Kane's;
  it was drafted as row 12 in #16, called open below, which was closed unmerged
- **Decided by:** Kane asked that the log of every test be kept
  ([agent pipeline](../process/agent-pipeline.md#what-is-kept-and-for-how-long)). No row in the
  decisions log: the protection of `qa-logs` is drafted as row 12 in open [pull request #16](https://github.com/KaneNguyen03/poke-life/pull/16), and
  the report server has none

## Context

Kane asked that the log of every test run be kept. GitHub deletes run logs and artifacts after 90
days, and the evidence behind each verdict lived only in pull request comments
([agent pipeline](../process/agent-pipeline.md#what-is-kept-and-for-how-long)).

## Decision

Every test result, review log, live-scenario log and evaluation run is kept, as text, on the
orphan branch `qa-logs`, which is protected against force pushes and deletion. CI writes its
reports there through the `test-logs` workflow; agents write theirs only through
`scripts/qa/save-log.sh`, which keeps text and records every other file by name, size and sha256.
The QA log on that branch is regenerated from GitHub on every merge. Readable reports with
browser videos go to a private Allure server that only the owner's private network reaches,
uploaded from this host by `scripts/qa/allure-run.sh` from a clean clone of `main`.

## Consequences

- A link to a folder at a commit on `qa-logs` stays valid for the life of the project.
- A binary file (screenshot, trace, video) uploaded by CI stays a CI artifact for 90 days; one in a
  folder saved by hand is not kept anywhere. Either way its record (name, size, sha256) is kept
  forever on `qa-logs`.
- The report server is not public and its address is not in the repository; the public evidence is
  `qa-logs`.

## Links

- [Quality: logs and QA log](../quality/README.md)
- [Quality: where logs live](../quality/README.md#where-logs-live), and its section on private
  Allure reports
- Pull requests #18, #31 and #45
