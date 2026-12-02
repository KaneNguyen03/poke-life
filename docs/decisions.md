# Decisions

Kane's decisions for poke-life v2, newest last. Each entry is dated; every entry so far is Kane's. An
entry is never edited after it is recorded: a later entry supersedes it and names the one it
replaces. Design-level reasoning stays in `docs/v2-design.md`; this file is the short record of
what was decided.

| # | Date | Decision | Where it shows |
| --- | --- | --- | --- |
| 1 | 2026-11-29 | v2 is rebuilt inside this repository with NestJS (API) and React (web). The v1 code is kept at tag `v1-2024`. | [v2 design](v2-design.md) §4, [README](../README.md) |
| 2 | 2026-11-29 | v2 has one AI feature (bowl suggestions for a calorie target), built last. | [v2 design](v2-design.md) §9, [plan](v2-plan.md) PRs 19 and 20 |
| 3 | 2026-11-29 | The coordinator merges a PR after green CI and an independent QA pass. | [plan](v2-plan.md), "Rules for every PR" |
| 4 | 2026-11-29 | Combos, reviews and Google sign-in are cut. | [v2 design](v2-design.md) §2 |
| 5 | 2026-11-29 | Docker on this host is approved (installed, and the prerequisite of plan PR 3). | [v2 design](v2-design.md) §11.1 |
| 6 | 2026-11-29 | The demo runs at `poke.kanenguyen.com` and the API at `poke-api.kanenguyen.com`, after the `kanenguyen.com` zone moves to Cloudflare. | [v2 design](v2-design.md) §11.3 |
| 7 | 2026-11-29 | The v2 design is approved. | [v2 design](v2-design.md) |
| 8 | 2026-11-29 | `main` requires no approving review but requires green CI, and the rule is enforced for admins. | [agent pipeline](process/agent-pipeline.md), "What this host has" |
| 9 | 2026-11-29 | The old Render service no longer exists. | [plan](v2-plan.md) PR 1 (its auto-deploy step is moot) |
| 10 | 2026-11-29 | Agents never deploy. Kane runs every deploy. | [plan](v2-plan.md) PRs 21a and 21b, [agent pipeline](process/agent-pipeline.md) |
| 11 | 2026-11-29 | `main` also requires a commit status named `qa-review`, enforced for admins. The coordinator sets it on a PR's head, from another machine, only after the independent reviewer has passed that head. It stops a merge made by mistake or in a hurry and leaves a trace on the commit; it does not stop an agent that sets the status on purpose, since every agent uses Kane's account. Declined for now: a separate GitHub account for agents, the stronger option. Supersedes nothing; adds to entry 8. | [agent guard](../.claude/hooks/README.md), [agent pipeline](process/agent-pipeline.md#what-holds-where) |
| 12 | 2026-11-29 | The `qa-logs` branch, where test, review and live-scenario logs are kept, is protected: no force pushes, no deletions, enforced for admins, no required pull request or checks (set by the coordinator). | [agent pipeline](process/agent-pipeline.md#what-is-kept-and-for-how-long) |

## Open

Questions that wait for Kane are listed in [v2 design](v2-design.md) §13 ("Still open"). When one is
answered, it is added here as a new entry.
