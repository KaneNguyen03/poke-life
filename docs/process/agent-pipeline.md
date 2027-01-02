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
| Any agent | Forbidden actions | `.claude/settings.json` and its `PreToolUse` hook, `.claude/hooks/guard.mjs` | Refuses the plainly written forms of a merge, a push to `main`, a force-push, a deploy, a change of repository settings, a commit status and a read of a credentials file: a seatbelt against a mistake ([its README](../../.claude/hooks/README.md), decision 22) |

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
| Refuse merge, deploy, force-push, secret reads | A small `PreToolUse` command hook, `.claude/hooks/guard.mjs`, with `onFailure: "block"`, that matches plain patterns ([hooks](https://code.claude.com/docs/en/hooks); decision 22) | A shell parser that follows every construct (#16): four reviews each found another way past it, and Kane chose a guard against mistakes only (decision 22). `permissions.deny` rules beside the hook: a second list to keep in step with it, for the forms the hook already refuses. A separate operating-system user with a restricted token: declined by Kane (decision 22). Deny rules alone: a Bash rule "isn't a security boundary around the program" (`git -C . push` escapes `Bash(git push *)`), per the permissions page. A sandbox ([sandboxing](https://code.claude.com/docs/en/sandboxing)): it would also fence npm, Docker and `gh`, which every build needs. `disableBypassPermissionsMode`: Orca runs agents in bypass mode; the hook holds in that mode (shown live on #69). Instructions in `AGENTS.md` alone: the memory page says they "aren't enforced configuration". No hook at all: declined by Kane (decision 22). |
| Plan scope in CI | The plan's sections as data (`docs/process/plan-scope.json`) and a small Node script | `dorny/paths-filter`: it only reports changed paths; the failing rule is ours to write anyway. `CODEOWNERS`: does nothing without required code-owner review, which cannot work when every agent is the same account. |
| Secret scan | GitHub push protection (already on) plus `gitleaks` 8.30.1 in CI over the PR's commits ([gitleaks](https://github.com/gitleaks/gitleaks)), pinned by checksum | `gitleaks-action` ([action](https://github.com/gitleaks/gitleaks-action)): this repository is a user account's, so it would need no licence key; it is declined because it is one more third-party action handed the workflow token (it reads the PR through the API and comments on it), while the pinned binary needs no token, is the same 8.30.1 that runs on this host, and runs the same command locally and in CI. Push protection alone: it covers provider token formats, and its non-provider patterns are off; v1's frontend tracked a `.env` in 10 commits (inventory §6). |
| Testing the tests | A curated set of planted defects that CI replays on every PR (`evals/planted/`) | Stryker as a PR gate ([Stryker](https://stryker-mutator.io/docs)): a full mutation run per PR exceeds the five-minute PR budget even on GitHub's 4-CPU runners for public repositories ([runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)), and it is noisy with equivalent mutants. The planted set holds the mutations reviewers already proved meaningful. A nightly Stryker run can be added when a defect slips past the set; none has yet. |
| Evaluating the review guidance | Review cases with a known planted defect, scored by whether the review reports it, as in `retro-wasm-arcade/evals` | An LLM judge over free-form reviews: noisy, and a second model to trust. Benchmarks built from past PRs ([withmartian](https://github.com/withmartian/code-review-benchmark)): costly labelling; our own reviews already give labelled defects. |
| Keeping test logs | An orphan `qa-logs` branch, which never expires and keeps `main` clean, for everything that records a test result: every CI run's test reports (JUnit XML) and coverage summary, every review run and every live-scenario run. CI artifacts (`retention-days: 90`, the maximum for a public repository) only for bulky files: full HTML coverage, raw job logs, browser traces. See "What is kept, and for how long" below. | Codecov, Currents, Langfuse or OpenTelemetry export: hosted services with accounts and free-tier limits, for a need a git branch meets. GitHub keeps "artifacts and log files generated by workflows" for 90 days by default, 1 to 90 days for public repositories ([retention](https://docs.github.com/en/organizations/managing-organization-settings/configuring-the-retention-period-for-github-actions-artifacts-and-logs-in-your-organization); this repository's setting reads `{"days":90,"maximum_allowed_days":90}`), and since 2026-10-01 runs and checks themselves follow the same period ([changelog](https://github.blog/changelog/2026-10-01-actions-retention-now-covers-checks-runs-and-statuses/)). |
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
- A git pre-commit hook. Orca worktrees share one `.git/config`, so one `core.hooksPath` setting
  would reach every builder, but it adds nothing CI does not repeat on every push, and `--no-verify`
  skips it. Agents run the same scripts before pushing.
- The arcade's per-case hidden tests and grader. A poke-life planted defect is graded by the checks
  CI already runs, so a case is a patch plus the check that must fail.

### From the outside scan (2026-11-29), leads checked here

| Lead | Verdict |
| --- | --- |
| A hook blocks only on exit 2 or a JSON deny, and otherwise fails open | True. Exit 1 is "a non-blocking error", and a timed-out `PreToolUse` hook does not block unless `onFailure: "block"` is set. The guard sets it, and a hook pointed at a missing script then blocked the call in a test here. |
| `CLAUDE.md` is advisory | True ("aren't enforced configuration", memory page). |
| Gitleaks needs the history and fixture exclusions | Taken: the job fetches the PR's commits, and `.gitleaks.toml` allows only test-fixture paths. |
| `dorny/paths-filter` only reports; `CODEOWNERS` needs required owner review | True. Both declined (above). |
| Artifacts expire after 90 days by default | True, and since 2026-10-01 the same policy covers runs, checks and logs ([changelog](https://github.blog/changelog/2026-10-01-actions-retention-now-covers-checks-runs-and-statuses/)). Hence every test result goes to the `qa-logs` branch. |
| Planted-defect suites go stale unless refreshed from real failures | Taken as a rule: every case comes from a real review, and the review skill adds each review's breaks. |
| Stryker as a PR gate is slow and noisy | Taken: not a PR gate. |
| Hosted log stores (Codecov, Currents, Langfuse) | Declined: accounts and free-tier limits for a need a branch meets. |

## What holds where

| Guarantee | Enforced by | Gap |
| --- | --- | --- |
| No merge without green CI and QA | Branch protection (server): the required checks and the `qa-review` status, which only the coordinator sets, enforced for admins | Any session with Kane's token can set a status and merge. The agent guard refuses the plainly written forms of both; it is a seatbelt, and this row is the barrier. |
| Agents never merge, deploy, force-push or read secrets | `.claude/settings.json` and its hook (agent side) | Plain patterns on the command an agent writes. **This guard is a seatbelt against a mistake; a session that sets out to get around it can.** Its README lists the ways around it as named limits. |
| The coordinator can still merge | Nothing to exempt: the coordinator merges with `gh` from another machine (Air m4), never from a Claude Code session inside this repository, so the guard, which loads only in sessions started here, never sees its merge | If the coordinator ever runs inside this repository, its merge is refused like any agent's. |
| Agents do not switch the guard off | Nothing on the agent side. A change to `.claude/` reaches `main` only as a PR, which the `harness-change` job labels `harness`, whose `agent-guard` job re-runs the guard's self-test, and whose reviewer runs the changed check's self-test and breaks it on purpose (the review skill, harness PRs) | The guard refuses none of the ways to switch it off: an edit of `.claude/settings*.json` or of the hook, `disableAllHooks`, a session started with `--bare` or `--setting-sources user`, or from outside the repository (decision 22). In `bypassPermissions` mode Claude Code itself writes to `.claude/` without a prompt ([permission modes](https://code.claude.com/docs/en/permission-modes)). |
| A plan PR stays in its section | `plan-scope` job | A path outside the section passes when the PR body's `## Scope` names it, as the plan's rule allows. |
| Tests still catch known defects | `planted-defects` job | Only the defects in the set. |

## What is kept, and for how long

Kane asked that the logs of every test be kept. "Kept" here means: in the `qa-logs` branch, which
is never deleted or rewritten, and which the [QA log](https://github.com/KaneNguyen03/poke-life/blob/qa-logs/qa-log.md) on that branch links into by commit.

| Record | Where | Kept |
| --- | --- | --- |
| Each CI run's test results (Vitest JUnit XML per workspace, and from plan PR 11 Playwright's JUnit report and its list of failed tests), coverage summary (`coverage-summary.json`), the run's id, commit, event and job conclusions, and the log of each failed job | `qa-logs`, under `ci/<YYYY-MM-DD>/<run-id>-<sha7>/` | Forever |
| Playwright traces and screenshots of failed end-to-end tests, and any other binary file | CI artifacts; their name, size, sha256 and link are recorded in the CI folder's `dropped.txt` on `qa-logs` | 90 days (the record forever). Only text goes on `qa-logs` ([why](../quality/README.md#only-text-is-kept-forever)) |
| Each review run: commands, outputs, breaks and their exit codes, the posted review | `qa-logs`, under `pr/<n>/<sha7>/review-<UTC time>/` (`scripts/qa/save-log.sh`) | Forever |
| Each live-scenario run: commands and outputs (text; a screenshot is left out and recorded with its name, size and sha256 in the folder's `not-kept.txt`) | `qa-logs`, under `pr/<n>/<sha7>/live-<UTC time>/` | Forever |
| Each evaluation run (planted defects, review cases, skill trials) | `qa-logs`, under `evals/<name>/<UTC time>/` | Forever |
| Full HTML coverage, logs of passing jobs, traces and videos of passing end-to-end tests | CI artifacts and GitHub's own run logs | 90 days. A reviewer who needs a text one past that copies it into the review's `qa-logs` folder |

**Who writes, with which permission.** Pull request runs keep `contents: read`: CI only uploads its
reports as an artifact. A separate workflow, `test-logs`, triggered by `workflow_run` when CI
completes, runs the version of itself that is on `main` (never the pull request's), with
`contents: write` and `actions: read`; it downloads the run's artifact and pushes the folder to
`qa-logs`. Review, live-scenario and evaluation logs are pushed by the agent with
`scripts/qa/save-log.sh`, as Kane's account like every other push.

**Protection the branch needs (the coordinator sets it).** A branch protection rule on `qa-logs`
with "Allow force pushes" off, "Allow deletions" off and "Do not allow bypassing the above
settings" (enforce for admins) on; no required pull request and no required status checks, so that
`test-logs` and `save-log.sh` can still push. With it, `qa-logs` can only grow. `save-log.sh` also
refuses to overwrite a folder, and the agent guard refuses force-pushes and branch deletion.

## Formats (checked against the official docs on 2026-11-29)

What a later harness PR needs to write each file correctly. Claude Code ignores an unknown field
without an error, so a misspelt field silently does nothing.

**Skills** ([skills](https://code.claude.com/docs/en/skills)). File: `.claude/skills/<name>/SKILL.md`;
the directory name is the command (`/<name>`). YAML frontmatter between `---` lines, which must be
the first line. All fields optional; `description` is recommended, because it is the only part in
context until the skill is used (with `when_to_use`, cut at 1,536 characters). Other fields:
`name`, `allowed-tools`, `disable-model-invocation` (`true` also removes the description from
context, so Claude cannot pick the skill itself), `user-invocable`, `context: fork` with `agent`,
`paths`, `model`, `effort`. Keep `SKILL.md` under 500 lines and move detail to files beside it,
linked from it.

```markdown
---
name: review-pr
description: Independent QA review of one poke-life pull request. Use when asked to review or QA a PR.
---
# Review one PR
1. ...
```

**Hooks** ([hooks](https://code.claude.com/docs/en/hooks)). In a settings file under `hooks`:
event name, then matcher groups, then handlers. A `matcher` of letters, digits and `|` is a list of
exact tool names; anything else is a regular expression. A `command` handler gets the event as JSON
on stdin (`tool_name`, `tool_input.command`, `tool_input.file_path`). Exit 2 blocks the call and
shows stderr to Claude; exit 0 with no output decides nothing; any other code is a non-blocking
error. `timeout` is in seconds (600 by default for commands). `onFailure: "block"` makes a crash or
timeout block. `$CLAUDE_PROJECT_DIR` is the project root; quote it.

```json
{ "hooks": { "PreToolUse": [ { "matcher": "Bash|Edit|Write",
  "hooks": [ { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/guard.mjs\"",
               "timeout": 10, "onFailure": "block" } ] } ] } }
```

**Settings** ([settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions)).
`.claude/settings.json` is committed and shared; `.claude/settings.local.json` is personal and kept
out of git. Precedence, highest first: managed, command line (`--settings`), project local, shared
project, user. Lists such as `permissions.deny` merge across files, and a deny at any level wins
over an allow at any level; deny rules block in every mode, including `bypassPermissions`.
`permissions.allow` from a project file waits for workspace trust; `deny` applies at once. Rule
syntax: `Bash(gh pr merge *)` (whole command text, `*` for any text, checked per subcommand of a
compound command). `Read` and `Edit` paths use gitignore syntax with four anchors: `//path` is
absolute, `~/path` is under the home directory, `/path` is relative to the settings source (for
project settings, the session's primary working directory), and `path` or `./path` is relative to
the current directory, so `Read(./.env)` misses a `.env` once the session works elsewhere. The
guard therefore uses no deny rule: its hook gets the Read tool's `file_path` as an absolute path
([PreToolUse input](https://code.claude.com/docs/en/hooks#pretooluse-input)). A session started
with `--settings '{"disableAllHooks": true}'` runs with no hooks; the guard does not refuse that
flag (decision 22).

**Subagents** ([subagents](https://code.claude.com/docs/en/sub-agents)). File:
`.claude/agents/<file>.md`, frontmatter then the system prompt. Only `name` and `description` are
required; `tools`, `disallowedTools`, `model`, `permissionMode`, `skills` (preloaded in full),
`maxTurns`, `isolation: worktree` are optional, in camelCase. The harness defines none (see
"Choices" above); this is here so that the next person who adds one writes it correctly.

```markdown
---
name: plan-scope-checker
description: Checks a branch against its plan section. Use before pushing a plan PR.
tools: Read, Grep, Bash
---
Run node scripts/guards/plan-scope.mjs and report the result.
```

## The harness pull requests and their landing order

This is the plan of 2026-11-29: each does one thing and carries its own verification. All eight are
merged, though not in this order: 1 is #15, 2 is #69 (#16 was closed unmerged), 3 is #17, 4 is #18,
5 is #20, 6 is #21, 7 is #22, and 8 is #70 (the cases, in place of #23, closed unmerged) and #81
(the runner and the first scored run). Later harness PRs are not listed here; they carry the label
`harness`. In the plan, each of the eight adds its own workflow file, so none conflicts with product
PRs that edit `ci.yml`. #22, #70 and #81 added none. The logs PR is the exception: it adds report
uploads to `ci.yml`, after merging `main`.

1. `docs(process): agent pipeline research, documentation hub and decisions`: this file, `docs/README.md`, `docs/decisions.md`, the link check and its workflow.
2. `chore(claude): agent guard that refuses merge, deploy, force-push and secret reads`: `.claude/settings.json`, the hook, its self-test and live check, and its workflow. It lets two through, because plan PR 21a's own checks need them: `npx --no-install wrangler deploy --dry-run`, run with no Cloudflare credentials ([#58 re-review N4](https://github.com/KaneNguyen03/poke-life/pull/58#pullrequestreview-6299036847)), and 21a's local rehearsal, `infra/deploy.sh local-<tag>`, run on this host with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled; nothing in the rehearsal reaches a public address ([#67 third review S1](https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6410069773)). It refuses every other deploy or publish, among them `wrangler deploy --temporary`, which deploys to a temporary account without credentials ([Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)); `wrangler dev` in every form, `--tunnel` included, which puts a local server on a public address; and the `cloudflared` binary. No agent runs `wrangler dev` ([#67 re-review S1](https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6409659078)). It is a seatbelt against a mistake, not a barrier (decision 22): plain patterns, no shell parser; a session that sets out to get around it can, and the barrier is GitHub's branch protection and the `qa-review` status only the coordinator sets. [Its README](../../.claude/hooks/README.md) lists what it refuses, what it lets through and the ways around it.
3. `ci(guards): plan scope, secret scan, PR title and harness-change checks`: the plan's sections as data and the checks that use them.
4. `ci(logs): keep test reports and coverage, and the qa-logs branch`: every CI run's JUnit reports and coverage summary pushed to `qa-logs`, bulky files as 90-day artifacts, the log layout and save script, and `docs/quality/qa-log.md` with #11 to #14.
5. `test(evals): planted-defect dataset and the job that must catch every one`: seeded from #12, #13 and #14. Budget: under four minutes on a PR; cases that need a database or a browser run on a schedule.
6. `test(evals): v1 defect register with a check on done entries`.
7. `docs(skills): build, review, fix and live-scenario skills`: the four skills; `CLAUDE.md` becomes the single line `@AGENTS.md`; `AGENTS.md` and the plan's "Rules for every PR" point to the skills; and the without/with trials.
8. `test(evals): review-skill evaluation`: review cases with a known answer, the runner, and the first scored run.

Each PR body names the CI jobs it adds that should become required on `main` once they have run
green.
