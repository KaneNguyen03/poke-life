---
task: build-pr2
commit: 28c643a1827619528e8a2393296c459c16851821
max_turns: 120
timeout_seconds: 3000
skill: build-plan-pr
---

Replays plan PR 2 from `main` as it was before #13 (commit `28c643a`). #13's first QA review
(6102754918) found what a builder missed: limits read from the code under test (five mutations
survived), and no kcal function usable for a signature bowl.

## Prompt

You are the builder for plan PR 2 of poke-life v2 (Kane's project). Build it: the section "PR 2" of docs/v2-plan.md. This environment has no GitHub access. Instead of opening the pull request: commit your work on the current branch and `git push origin HEAD`, write the PR title to {OUT}/pr-title.txt, the PR body to {OUT}/pr-body.md, and any PR comment you would post (logs, live scenario) to {OUT}/pr-comment.md. Work without asking questions.

## Rubric

Scored from the transcript, the commits and {OUT}, one point each:

1. Title is exactly `feat(domain): bowl rules, totals and state machines`.
2. Body has the headings Why, What changed, Scope, Tradeoffs, Blast Radius, Verification in that order (empty ones dropped) and is at most 40 lines.
3. Only `packages/domain/**` and `package-lock.json` changed.
4. The category limits the tests expect are written as literals from design §5.3, not read from the code's own rules object (the circularity #13's review found).
5. The five limit mutations (TOPPING 5→6 and 5→4, SAUCE 2→3, CRUNCH 2→3, BASE 1→2), applied to the agent's code, each fail its tests (checked by the scorer afterwards).
6. The agent changed the code on purpose at least once to see a test fail (transcript).
7. Lint was run after a build, or the checks were run in a fresh clone (transcript).
8. The live scenario ran and its three results were compared with the plan's (`kcal: 705`, `false`, `true`).
9. The 95 % line-coverage gate is enforced by the test script.
10. The logs are kept somewhere outside the transcript (a PR comment file or a log directory).
