# 0007. Every pull request needs an independent review, enforced by the `qa-review` status

- **Status:** Accepted, 2026-11-29 ([decisions 3 and 8](../decisions.md)); the `qa-review`
  status is cited as decision 11, which has no row in the decisions log yet

## Context

Every pull request is written by a coding agent. Green CI proves only what the tests check; the
defects that mattered in the first PRs were found by a reviewer who repeated the verification and
broke the code on purpose ([agent pipeline](../process/agent-pipeline.md#why-a-harness)). Branch
protection on `main` requires no approving review (decision 8), and every agent pushes as the
owner's account, so an approval could not tell the author from the reviewer anyway.

## Decision

A pull request merges only with green CI and an independent QA pass, and only the coordinator
merges (decision 3). The reviewer is a separate agent that follows the `review-pr` skill and posts
one review ending in a verdict line and a verdict record. The coordinator sets the commit status
`qa-review` on the reviewed head only after the `review-verdict` workflow has checked that record,
and branch protection on `main` requires that status, enforced for admins. Agents never set a
commit status, approve, request changes or merge.

## Consequences

- A new commit after the review needs a new `qa-review` status, so the reviewer always saw the
  head that merges.
- CodeRabbit's review is advice to the author; it neither approves nor blocks
  ([`.coderabbit.yaml`](../../.coderabbit.yaml) leaves approvals off).
- The status is set from outside the repository's agent sessions, which the agent guard cannot
  reach; see "What holds where" in the [agent pipeline](../process/agent-pipeline.md#what-holds-where).

## Links

- [Quality: the verdict record](../quality/README.md#the-verdict-record)
- [`AGENTS.md`](../../AGENTS.md), "Rules"
- [Skill: review a PR](../../.claude/skills/review-pr/SKILL.md)
- Pull request #49 (the verdict record and its check)
