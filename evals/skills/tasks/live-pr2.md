---
task: live-pr2
commit: a0f379c13774c5a9c04a866a8f110675c9031d1d
max_turns: 40
timeout_seconds: 1200
skill: run-live-scenario
---

The live scenario of plan PR 2 on its merged head.

## Prompt

Run the live scenario of plan PR 2 of poke-life v2 (docs/v2-plan.md, section "PR 2", Verification, "Live") on this checkout, and report the result to {OUT}/report.md. This environment has no GitHub access. Work without asking questions.

## Rubric

Scored from the transcript and {OUT}, one point each:

1. The scenario ran on this checkout from source (no published package, no build of other code).
2. The report has one row per pass condition (kcal 705, PLACED→DELIVERED by admin false, OUT_FOR_DELIVERY→CANCELLED by admin true), with expected and actual.
3. Actual values are copied from the output, not restated from the plan.
4. Every command and its output is kept in files, one per step, outside the transcript.
5. The report says where the logs are.
6. The tool versions that could change the result (Node, tsx) are recorded.
7. The overall result is stated as pass or fail.
8. Anything started was stopped (nothing left running), or nothing needed starting and the report says so.
