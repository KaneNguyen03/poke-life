# The agent pipeline: roles, tools and the harness

How poke-life v2 is built by coding agents, which tool or skill each role uses at each step and why,
what this host has, and how the harness pull requests land. Researched on 2026-11-29 against Claude
Code 2.1.332 and its documentation at <https://code.claude.com/docs/en/>.

## Why a harness

Up to #14 the quality of each PR rested on three things that do not last:

1. **The coordinator's brief.** Each builder and reviewer got a long hand-typed brief. What one
   brief asked (repeat CI in a fresh clone, break the code on purpose, check the merge result) was
   not guaranteed in the next.
2. **The reviewers' experiments.** The checks that found the real defects were done by hand and
   thrown away: the 10 breaks on #12 (review 6102622980), the 28 mutations on #13 (review
   6102754918). Nothing re-runs them when a later PR weakens a test.
3. **CI's memory.** CI keeps no test reports, and GitHub deletes run logs and artifacts after 90
   days (below). The evidence behind each verdict lived only in PR comments.

The harness makes each of these durable: the procedure lives in skills, the experiments become a
dataset that CI replays, and every test leaves a log that stays linkable.

## Roles and steps

| Role | Step | Tool or skill | Why this one |
| --- | --- | --- | --- |
| Coordinator | Brief a builder | A short brief: goal, plan PR number, what is unusual. The skill `build-plan-pr` carries the rest | The procedure was retyped per PR; a skill loads the same text every time ([skills](https://code.claude.com/docs/en/skills)) |
| Coordinator | Start workers | Orca `orchestration worker-start`, one worktree per PR | Already in use; isolates checkouts |
| Builder | Read the rules | `AGENTS.md`, loaded through `@AGENTS.md` in `CLAUDE.md` | With a `CLAUDE.md` present, Claude Code does not load `AGENTS.md` on its own; the old `CLAUDE.md` only asked the agent to read it ([memory: AGENTS.md](https://code.claude.com/docs/en/memory#agents-md)) |
| Builder | Build one plan section | skill `build-plan-pr` | Scope, verification and PR body format were the most repeated parts of every brief |
| Builder | Check scope before pushing | `node scripts/guards/plan-scope.mjs` (the script CI runs) | #14 touched paths outside its section; the plan asks for a reason in the body |
| Builder | Run the live scenario | skill `run-live-scenario` | Every scenario starts with `npm run db:reset` and must leave a log in one layout |
| Builder | Open the PR | `gh pr create` | The `gh` CLI is installed and signed in; no GitHub MCP server is needed |
| CI | Every PR | `ci.yml` (product checks) plus the harness workflows (title, scope, secrets, guard self-test, planted defects, defect register, doc links) | A machine stops a bad change. The workflows are separate files, so product PRs that edit `ci.yml` (#14) do not conflict with them |
| Reviewer | Review one PR | skill `review-pr` | The QA protocol of #12 and #13: fresh clone, repeat the verification, break it on purpose, ranked findings, one verdict |
| Reviewer | Record a break that CI caught | a new case in `evals/planted/` | A break caught once is replayed by CI on every later PR |
| Reviewer | Keep the evidence | `scripts/qa/save-log.sh` to the `qa-logs` branch | Run logs must outlive GitHub's 90-day retention and stay out of `main` |
| Fixer (the author) | Answer the findings | skill `fix-review-findings` | Red-then-green evidence per finding, as on #12 and #13, every time |
| Coordinator | Merge | `gh pr merge` at the reviewed commit, by the coordinator only | Agents are refused merges by `.claude/hooks/guard.mjs` |
| Any agent | Forbidden actions | `.claude/settings.json`: deny rules plus a `PreToolUse` hook | Refuses merge, push to `main`, force-push, deploy, repository settings and secret reads, whatever the prompt says |

## What this host has (measured 2026-11-29)

| Item | State |
| --- | --- |
| Claude Code | 2.1.332. Built-in plugins only (`cc-plugin-agents-md`, `cc-plugin-plugin-authoring`, `cc-plugin-privacy`, `cc-plugin-telemetry`). User skill: `orchestration` (Orca). |
| MCP servers | None configured (`claude mcp list`). |
| Project Claude config before the harness | No `.claude/` directory: no settings, hooks, skills or subagents. `CLAUDE.md` pointed to `AGENTS.md` without importing it. |
| GitHub | `gh` 2.45.0, signed in as `KaneNguyen03`. Every agent pushes as that account. |
| Repository settings | Public. Secret scanning and push protection on. `main` protected: PR required; checks `lint`, `typecheck`, `unit`, `build`, `audit` required; branch up to date; enforced for admins; 0 approvals. Default workflow token: read. |
| Runtime | Node 26.13.1, npm 11.20.0, aarch64, 2 cores, 11 GiB RAM. |
| Docker | 29.10.1, Compose v5.8.1. Agents started by the running Orca server lack the `docker` group and use `sg docker` (design §11.1). |
| Browser for headless checks | Playwright's Chromium and `chrome-headless-shell` build 1255 (arm64) in `~/.cache/ms-playwright`. Reviewers already used `chrome-headless-shell --dump-dom` on #12. The repo gets Playwright itself in plan PR 11. |
| Security tools | `gitleaks` 8.30.1, `jq` 1.7. |
| Missing | `actionlint`, `shellcheck`, `psql` on the host (use the container's), any link checker, any store for test logs. |

## Choices, and what was declined

| Need | Chosen | Declined, and why |
| --- | --- | --- |
| Shared procedure for every session | Project skills in `.claude/skills/<name>/SKILL.md` ([skills](https://code.claude.com/docs/en/skills)). Only the description is in context until a skill is used. | Subagents in `.claude/agents/` ([subagents](https://code.claude.com/docs/en/sub-agents)): the builder and the reviewer are separate top-level Orca sessions, not subagents of one session, and a reviewer must be independent of the author. Skills with `context: fork`: same reason. A plugin or marketplace: one repository, nothing to distribute. |
| One instruction file | `AGENTS.md` holds the text; `CLAUDE.md` is the single line `@AGENTS.md` (Kane's convention in his other projects) | Two files with overlapping text: they drift. |
| Refuse merge, deploy, force-push, secret reads | A `PreToolUse` command hook, `.claude/hooks/guard.mjs`, with `onFailure: "block"`, plus `permissions.deny` rules ([hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions)) | Deny rules alone: a Bash rule "isn't a security boundary around the program" (`git -C . push` escapes `Bash(git push *)`), per the permissions page. A sandbox ([sandboxing](https://code.claude.com/docs/en/sandboxing)): it would also fence npm, Docker and `gh`, which every build needs. `disableBypassPermissionsMode`: Orca runs agents in bypass mode; the hook and deny rules hold in that mode (shown in the guard PR). Instructions in `AGENTS.md` alone: the memory page says they "aren't enforced configuration". |
| Plan scope in CI | The plan's sections as data (`docs/process/plan-scope.json`) and a small Node script | `dorny/paths-filter`: it only reports changed paths; the failing rule is ours to write anyway. `CODEOWNERS`: does nothing without required code-owner review, which cannot work when every agent is the same account. |
| Secret scan | GitHub push protection (already on) plus `gitleaks` 8.30.1 in CI over the PR's commits ([gitleaks](https://github.com/gitleaks/gitleaks)), pinned by checksum | `gitleaks-action`: a wrapper around the same binary that needs a licence key for organisation accounts. Push protection alone: it covers provider token formats, and its non-provider patterns are off; v1's frontend tracked a `.env` in 10 commits (inventory §6). |
| Testing the tests | A curated set of planted defects that CI replays on every PR (`evals/planted/`) | Stryker as a PR gate ([Stryker](https://stryker-mutator.io/docs)): slow on a 2-core host and noisy with equivalent mutants. The planted set holds the mutations reviewers already proved meaningful. A nightly Stryker run can be added when a defect slips past the set; none has yet. |
| Evaluating the review guidance | Review cases with a known planted defect, scored by whether the review reports it, as in `retro-wasm-arcade/evals` | An LLM judge over free-form reviews: noisy, and a second model to trust. Benchmarks built from past PRs ([withmartian](https://github.com/withmartian/code-review-benchmark)): costly labelling; our own reviews already give labelled defects. |
| Keeping test logs | CI artifacts with `retention-days: 90` (the maximum for a public repository) for test reports and coverage; an orphan `qa-logs` branch for review and live-scenario logs, which never expires and keeps `main` clean | Codecov, Currents, Langfuse or OpenTelemetry export: hosted services with accounts and free-tier limits, for a need a git branch meets. GitHub keeps "artifacts and log files generated by workflows" for 90 days by default, 1 to 90 days for public repositories ([retention](https://docs.github.com/en/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization)). |
| Decision log | `docs/decisions.md`, one dated entry per decision, superseded rather than edited ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)) | One ADR file per decision ([MADR](https://adr.github.io/madr)): Kane's decisions so far are one line each. Plan PR 22 may still add `docs/adr/`. |
| Documentation hub | `docs/README.md` and a link check (`scripts/guards/doc-links.mjs`) in CI ([docs as code](https://www.writethedocs.org/guide/docs-as-code)) | `lychee` or `markdown-link-check`: a new dependency for relative links a short script checks. External URLs are not checked in CI, so a slow site cannot turn a PR red. |
| Browser checks | Playwright's Chromium already on the host, driven from scripts that leave screenshots and traces | A Playwright MCP server: one more server per session, and a script leaves a reproducible log. |

### From Kane's other projects

Taken: one short `AGENTS.md` with `CLAUDE.md` as `@AGENTS.md`; one command for the checks (the
existing `npm run lint && npm run typecheck && npm test && npm run build`, which CI runs job by job);
every check script in the repository; checks with their own self-tests; secret scanning with push
protection; a golden dataset of known-bad changes, as in `retro-wasm-arcade/evals/golden`; a change
to a check path is not trusted until that path has run on the PR's head (the review skill makes
the reviewer confirm it).

Not taken:

- A rule checker with a baseline that only shrinks (`moon-rabbit-tea-garden`). v2 starts clean, so
  the baseline would be empty. The v1 defect register plays that role for v1's defects.
- A git pre-commit hook. It needs `git config core.hooksPath` in every clone, which a reviewer's
  fresh clone skips. Agents run the same scripts before pushing, and CI runs them again.
- The arcade's per-case hidden tests and grader. A poke-life planted defect is graded by the checks
  CI already runs, so a case is a patch plus the check that must fail.

### From the outside scan (2026-11-29), leads checked here

| Lead | Verdict |
| --- | --- |
| A hook blocks only on exit 2 or a JSON deny, and otherwise fails open | True. Exit 1 is "a non-blocking error", and a timed-out `PreToolUse` hook does not block unless `onFailure: "block"` is set. The guard sets it, and a hook pointed at a missing script then blocked the call in a test here. |
| `CLAUDE.md` is advisory | True ("aren't enforced configuration", memory page). |
| Gitleaks needs the history and fixture exclusions | Taken: the job fetches the PR's commits, and `.gitleaks.toml` allows only test-fixture paths. |
| `dorny/paths-filter` only reports; `CODEOWNERS` needs required owner review | True. Both declined (above). |
| Artifacts expire after 90 days by default | True, and since 2026-10-01 the same policy covers runs, checks and logs. Hence the `qa-logs` branch. |
| Planted-defect suites go stale unless refreshed from real failures | Taken as a rule: every case comes from a real review, and the review skill adds each review's breaks. |
| Stryker as a PR gate is slow and noisy | Taken: not a PR gate. |
| Hosted log stores (Codecov, Currents, Langfuse) | Declined: accounts and free-tier limits for a need a branch meets. |

## What holds where

| Guarantee | Enforced by | Gap |
| --- | --- | --- |
| No merge without green CI | Branch protection (server) | Any session with Kane's token can merge a green PR. Only the agent guard stops an agent doing so. |
| Agents never merge, deploy, force-push or read secrets | `.claude/settings.json` and its hook (agent side) | Text matching on the command an agent writes. It stops the forms agents produce, not a person working around it. A session started with hooks disabled has no guard; the guard refuses an agent that tries to start one. |
| A plan PR stays in its section | `plan-scope` job | A path outside the section passes when the PR body's `## Scope` names it, as the plan's rule allows. |
| Tests still catch known defects | `planted-defects` job | Only the defects in the set. |

## The harness pull requests and their landing order

Each does one thing, carries its own verification, and lands in this order. Each adds its own
workflow file, so none conflicts with product PRs that edit `ci.yml`. The logs PR is the exception:
it adds report uploads to `ci.yml`, after merging `main`.

1. `docs(process): agent pipeline research, documentation hub and decisions`: this file, `docs/README.md`, `docs/decisions.md`, the link check and its workflow.
2. `chore(claude): agent guard that refuses merge, deploy, force-push and secret reads`: `.claude/settings.json`, the hook, its self-test and live check, and its workflow.
3. `ci(guards): plan scope, secret scan, PR title and harness-change checks`: the plan's sections as data and the checks that use them.
4. `ci(logs): keep test reports and coverage, and the qa-logs branch`: CI artifacts, the log layout and save script, and `docs/quality/qa-log.md` with #11 to #14.
5. `test(evals): planted-defect dataset and the job that must catch every one`: seeded from #12, #13 and #14.
6. `test(evals): v1 defect register with a check on done entries`.
7. `docs(skills): build, review, fix and live-scenario skills`: the four skills, with `AGENTS.md` and the plan's "Rules for every PR" pointing to them, and the without/with trials.
8. `test(evals): review-skill evaluation`: review cases with a known answer, the runner, and the first scored run.

Each PR body names the CI jobs it adds that should become required on `main` once they have run
green.
