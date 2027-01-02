# poke-life documentation

Every document for poke-life v2 is indexed here. Add a row when you add a document. CI checks that
every relative link in this file and in the documents below resolves (`node scripts/guards/doc-links.mjs`).

## Product

| Document | What it holds |
| --- | --- |
| [v1 inventory](v1-inventory.md) | What v1 was: endpoints, data model, flows, its defects (§5), secrets audit, measured baseline |
| [v2 design](v2-design.md) | What v2 is: scope, schema rules, state machines, API, sandboxes, realtime, AI, testing, deployment |
| [Visual design](v2-design.md#74-visual-design) | How the web app looks (§7.4): tokens and contrast, fonts, components and states, photos, drawings, accessibility |
| [Market Table reference](design/market-table/README.md) | The visual reference for plan PRs 13a to 13d: `tokens.css`, the direction's notes and its screenshots |
| [v2 schema](v2-schema.prisma) | The full Prisma schema with every relation and delete rule |
| [v2 build plan](v2-plan.md) | The 31 pull requests in landing order, each with its paths, change and verification |
| [v1 route recount](tools/v1-routes.mjs) | The script behind the inventory's endpoint and S3 counts |

## Architecture

| Document | What it holds |
| --- | --- |
| [Architecture](architecture.md) | The system as built on `main`: pieces, layers and module edges (checked against the lint rule), three flows, what is enforced and what is not, the technical-debt register |

## Process

| Document | What it holds |
| --- | --- |
| [Agent pipeline](process/agent-pipeline.md) | Roles, the tool or skill at each step and why, what this host has, the harness PRs and their order |
| [Agent conventions](../AGENTS.md) | The rules every coding agent loads |
| [Skill: build a plan PR](../.claude/skills/build-plan-pr/SKILL.md) | The builder's procedure, from branch to green CI |
| [Skill: review a PR](../.claude/skills/review-pr/SKILL.md) | The QA protocol: repeat, break it on purpose, rank findings, end the review with its checked verdict record, keep evidence |
| [Skill: answer a review](../.claude/skills/fix-review-findings/SKILL.md) | Red-then-green fixes on the same PR |
| [Skill: run a live scenario](../.claude/skills/run-live-scenario/SKILL.md) | Isolated, logged, compared condition by condition |

## Quality

| Document | What it holds |
| --- | --- |
| [Skill trials](../evals/skills/README.md) | Each skill given to a fresh agent without and with it, and what the first one missed |
| [Planted defects](../evals/planted/README.md) | Known-bad changes, each with the check that must catch it, replayed by CI on every PR, and how a case is added |
| [Review cases](../evals/review/README.md) | Pull requests with known defects and the findings a correct review must report, and the scorer that reads a review's verdict record |
| [Review eval trend](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/evals/review/trend.md) | Blocker recall and false Blockers of each review-eval run, newest first, marked `STALE` when the review skill, its prompt, the cases or the runner changed since. Lives on the `qa-logs` branch, rebuilt on every merge |
| [Quality: logs and QA log](quality/README.md) | Where every test, review and live-scenario log is kept, for how long, and how, the scored eval results (`evals/planted-<tier>/`) with their format, the verdict record, and the rule that a fix adds the planted case for its bug |
| [QA log](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md) | One row per PR: verdict, reviewed commit, `qa-review` status, CI runs, kept logs. Lives on the `qa-logs` branch, regenerated on every merge |

The golden datasets are added by the harness PRs listed in the
[agent pipeline](process/agent-pipeline.md#the-harness-pull-requests-and-their-landing-order); a
fix PR adds the planted case for the bug it fixes ([the rule](quality/README.md#a-fix-adds-the-case-for-its-bug)).

## Decisions

| Document | What it holds |
| --- | --- |
| [Decisions](decisions.md) | Kane's decisions, dated, superseded rather than edited |
| [Open questions](v2-design.md#13-decisions-and-open-questions) | What still waits for Kane |
| [Architecture decision records](adr/README.md) | One record per architectural decision that holds, linked to its row in the decisions log where it has one (0008 has none); what is left for plan PR 22 |

## Operations

| Document | What it holds |
| --- | --- |
| [Runbook](runbook.md) | The domain as it is since 2 January 2027, then what Kane runs, in order: the first install, a deploy, a rollback and a restore, each step marked rehearsed or not |
