# 0007. Every pull request needs an independent review, enforced by the `qa-review` status

- **Status:** Accepted, 2026-11-29 ([decisions 3 and 8](../decisions.md)); the `qa-review`
  status is cited as decision 11, which was drafted as row 11 in [pull request #16](https://github.com/KaneNguyen03/poke-life/pull/16)
  and has no row on `main`: #16 was closed unmerged on 2026-12-19. The agent guard that the
  consequences below place in it is on `main` since [#69](https://github.com/KaneNguyen03/poke-life/pull/69), the same day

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
- The coordinator sets the status from another machine. That agents never set it rests on
  `AGENTS.md` and the skills today; the agent guard described in the
  [agent pipeline](../process/agent-pipeline.md#what-holds-where) is in open [pull request #16](https://github.com/KaneNguyen03/poke-life/pull/16).

## Links

- [Quality: the verdict record](../quality/README.md#the-verdict-record)
- [`AGENTS.md`](../../AGENTS.md), "Rules"
- [Skill: review a PR](../../.claude/skills/review-pr/SKILL.md)
- Pull request #49 (the verdict record and its check)
