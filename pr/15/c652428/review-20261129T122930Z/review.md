# Review 6102872986 on #15

- Reviewed commit: `c652428775edf418350e607006460f6cb5939c5e`
- Submitted: 2026-11-29T12:29:30Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/15#pullrequestreview-6102872986

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `c652428775edf418350e607006460f6cb5939c5e` (head of `KaneNguyen03/harness-docs`); the head did not move during the review.

## Summary

The link script works and fails when it should. The job is small and correct. Most facts check out against their sources: host inventory, repository settings, AGENTS.md loading, deny-rule limits, hook exit codes and `onFailure`, and the 90-day retention. No Blockers. Six items should be fixed before merge. Each is a short doc or script edit, and each is a wrong fact or gap that a later harness PR would build on.

## 1. Verification repeated (fresh clone of `c652428`, Node 26.13.1)

```
$ node scripts/guards/doc-links.mjs        # 0.05 s
doc-links: 8 documents, 29 relative links checked, 15 external links not fetched   exit 0
# docs/README.md (decisions.md) -> (decision.md)
1 broken: docs/README.md: decision.md (no such file)                               exit 1
# docs/README.md #the-harness-pull-requests-and-their-landing-order -> #the-harness-pull-request
1 broken: ... (no heading #the-harness-pull-request)                               exit 1
```

CI run 46261895059: `docs-links` passed in 8 s (12:22:09 to 12:22:17).

## 2. Link-checker mutations (one at a time, each reset after)

| Wrong change | Result | |
|---|---|---|
| Broken relative link in hub | exit 1 | caught |
| Wrong anchor | exit 1 | caught |
| Wrong case in path (`V2-plan.md`) | exit 1 on Linux | caught in CI. On a case-insensitive macOS disk `existsSync` succeeds, so a local run misses it (Note) |
| Wrong case in anchor | exit 1 | caught |
| Link to an existing folder (`tools/`) | exit 0 | acceptable, because GitHub renders folders |
| Link to a missing folder | exit 1 | caught |
| **Broken link in a doc the hub does not reach** (`docs/quality/orphan.md`) | **exit 0** | **missed** (S1) |
| **Broken link in `CLAUDE.md`** | **exit 0** | **missed**: not a start file (S1) |
| Broken image `![](img/missing.png)` | exit 1 | caught |
| Link inside a ``` fenced block | exit 0 | correctly ignored |
| Link inside a ~~~ fenced block | exit 1 | false positive (Note) |
| Link inside a 4-space indented code block | exit 1 | false positive (Note) |
| Reference-style link `[p]: missing-plan.md` | exit 0 | missed (Note) |
| HTML `<a href="nope.md">` | exit 0 | missed (Note) |
| Same-file anchor `#nowhere` | exit 1 | caught |
| Heading `## The plan_scope job`, correct link `#the-plan_scope-job` | **exit 1** | false red: `slug()` strips `_` (`doc-links.mjs:25`). GitHub keeps underscores, so `github-slugger@2.0.0` gives `the-plan_scope-job` and the script gives `the-planscope-job`. The wrong link `#the-planscope-job` passes (Note) |
| Path with parentheses `nope_(1).md` | parsed as `nope_(1` | parser limit (Note) |

## 3. Facts checked at the source

Confirmed:
- Host: `claude --version` gives 2.1.332. `claude mcp list` gives "No MCP servers configured". `claude plugin list` shows exactly the 4 built-ins. `~/.claude/skills` holds only `orchestration`. Also confirmed: gh 2.45.0 signed in as KaneNguyen03, node 26.13.1, npm 11.20.0, aarch64, 2 cores, 11 GiB, Docker 29.10.1 and Compose v5.8.1, `id -nG` without `docker`, gitleaks 8.30.1, jq 1.7, `~/.cache/ms-playwright/{chromium-1255,chromium_headless_shell-1255}`. actionlint, shellcheck, psql, lychee and markdown-link-check are absent.
- Repository (`gh api`): public. `secret_scanning` and `secret_scanning_push_protection` enabled, `secret_scanning_non_provider_patterns` disabled. Branch protection requires lint, typecheck, unit, build and audit, with `strict: true`, `enforce_admins: true` and 0 approvals. `default_workflow_permissions: read`. Retention `{"days":90,"maximum_allowed_days":90}`. No `.claude/` on `main`.
- AGENTS.md: with a `CLAUDE.md` present, Claude reads "Your `CLAUDE.md` files only" (https://code.claude.com/docs/en/memory#agents-md). This host has no `instructionFiles` override.
- "isn't a security boundary around the program", and `git -C . push origin main` is not matched by `Bash(git push *)` (https://code.claude.com/docs/en/permissions#bash-rule-limits).
- Hooks: exit 2 blocks, and other codes are "a non-blocking error". A timed-out `PreToolUse` hook does not block unless `onFailure: "block"` is set (v2.1.295+). A missing script blocks with `onFailure: "block"` (https://code.claude.com/docs/en/hooks).
- "aren't enforced configuration" (memory page).
- Skills live in `.claude/skills/<name>/SKILL.md`, and only the description is in context until a skill is invoked. Subagents live in `.claude/agents/`, and `context: fork` exists. Sources: https://code.claude.com/docs/en/skills and https://code.claude.com/docs/en/sub-agents.
- Deny rules hold in bypass mode: "Deny rules block in every mode, including `bypassPermissions`" (https://code.claude.com/docs/en/permission-modes).
- Retention change on 2026-10-01: https://github.blog/changelog/2026-10-01-actions-retention-now-covers-checks-runs-and-statuses/
- #12 review 6102622980 has 10 breaks. #13 review 6102754918 has 28 mutations. The v1 frontend `.env` appears in 10 commits (`v1-inventory.md:165`).

Wrong, or without a source: see S4 and S6 below, and Notes N1 to N3.

## Blockers

None.

## Should fix

**S1. The link check does not cover "every document", and the hub cannot stay complete.** `doc-links.mjs:17,56-88` only follows links reachable from `docs/README.md`, `README.md` and `AGENTS.md`. Mutations show a broken link in an unlinked `docs/quality/orphan.md`, and one in `CLAUDE.md`, both exit 0. The hub rule "Add a row when you add a document" (`docs/README.md:3`) is not checked. The comment at `doc-links.mjs:2` ("every relative link in the documentation resolves") claims more than the script checks. PRs 4 to 8 add documents (`docs/quality/qa-log.md`, evals READMEs, skills), so this gap is the one they will hit. Fix: check every tracked `*.md` file (`git ls-files '*.md'`), and fail when a `docs/**/*.md` file is not reachable from the hub.

**S2. "Keep the logs of every test" is not met for CI test reports.** `agent-pipeline.md:68` keeps CI test reports and coverage as artifacts for 90 days. `:37` and `:99` themselves say evidence must outlive 90 days. Since 2026-10-01 the run and its check also disappear after 90 days. Kane asked for the logs of every test. Fix: either copy CI reports for `main` pushes to `qa-logs` in PR 4, or record in `decisions.md` that Kane accepts 90 days for CI reports. As written, the plan contradicts itself.

**S3. Guard design gaps that PR 2 will hit are missing from "What holds where".**
(a) `agent-pipeline.md:39` says the coordinator merges with `gh pr merge` and that "Agents are refused merges by `.claude/hooks/guard.mjs`". The coordinator is itself a Claude Code agent. The doc never says how its merge passes the guard, or why an exemption it can use is not open to every agent.
(b) In `bypassPermissions`, writes to protected paths such as `.claude` run without a prompt (https://code.claude.com/docs/en/permission-modes, protected paths: "`bypassPermissions` | Allowed"). An agent in Orca's bypass mode can edit `.claude/settings.json` or `guard.mjs` away. The gap row at `:109` mentions only "a session started with hooks disabled". Fix: add both to the table, and plan an `Edit(.claude/**)`/`Write(.claude/**)` deny rule, which holds in bypass mode.

**S4. The reason for declining `gitleaks-action` is wrong for this repository.** `agent-pipeline.md:65` says it "needs a licence key for organisation accounts". `KaneNguyen03` is a User account (`gh api users/KaneNguyen03 --jq .type` gives `User`). The README says `GITLEAKS_LICENSE` is "required for organizations, not required for user accounts" (https://github.com/gitleaks/gitleaks-action). The choice of a checksum-pinned binary can still stand on other grounds, such as one less third-party action with token access or the same binary as the host. State the reason that actually applies.

**S5. The `CLAUDE.md` → `@AGENTS.md` change has no place in the landing order.** `agent-pipeline.md:29` and `:62`/`:75` present `CLAUDE.md` as the line `@AGENTS.md`. At this head, `CLAUDE.md` still reads "Read and follow [AGENTS.md](AGENTS.md)". Only the PR body says "PR 7 makes `CLAUDE.md` the line `@AGENTS.md`". Item 7 at `:125` does not list `CLAUDE.md`. Every agent follows the doc rather than the PR body, so the fix may be skipped. Fix: name `CLAUDE.md` in item 7, or in item 2 because it is one line and protects every builder before PR 7.

**S6. The formats of skills, hooks, settings and subagents are linked, not written down.** The brief requires them "checked against the current official documentation". The doc gives paths and links. It does not give the shapes later PRs must write. Missing for skills: SKILL.md frontmatter, where `description` is recommended and `name` is optional; `disable-model-invocation` removes the description from context. Missing for hooks: the entry shape (`matcher`, `type`, `command`, `timeout` with a 600 s default for commands, `onFailure`). Missing for settings: precedence, and that `--settings '{"disableAllHooks": true}'` overrides project settings (https://code.claude.com/docs/en/hooks). Missing for subagents: only `name` and `description` are required. Fix: add a short "Formats (checked 2026-11-29)" section with these points.

## Notes

- N1. `:66`: Stryker is declined as "slow on a 2-core host". CI does not run on this host. Standard runners for public repositories have 4 CPUs and 16 GB (https://docs.github.com/en/actions/reference/runners/github-hosted-runners). The conclusion holds; the reason should name the runner.
- N2. `:99` ("since 2026-10-01 the same policy covers runs, checks and logs") is true but has no link. Cite the changelog above. `:68` cites the organisation settings page; for a user repository, the repository settings page applies.
- N3. Hook `deny` in bypass mode is not stated outright in Anthropic's docs. The doc correctly defers proof to the guard PR (`:63`). Also: an installed mod's `tool.check` answers after PreToolUse hooks. Without managed settings, the docs do not promise that a hook block stays blocked (https://code.claude.com/docs/en/permissions#precedence-among-rules-hooks-and-mods). PR 2 should test both.
- N4. `docs.yml:18-19` pins actions by major tag (`@v5`), not by SHA. This matches `ci.yml`. Triggers (all PRs, push to `main`), `contents: read`, a 5-minute timeout and no paths filter are right for a check that will become required. No `concurrency` group, unlike `ci.yml`.
- N5. The plan states no time budget for the `planted-defects` and gitleaks jobs. The planted-defects job is the one likely to break the ~5-minute limit. PR 5 should state its budget.
- N6. Link-checker parser limits (table above): `_` in slugs, reference-style and HTML links, `~~~`/indented code false positives, and path case on macOS.
- N7. Decisions: nothing is missing. Three entries add detail to what Kane decided:
  - #2 names the feature ("bowl suggestions for a calorie target").
  - #10 adds "Kane runs every deploy". It matches the plan's rules.
  - #9 points to plan PR 1's Render step, which is still unchanged at `v2-plan.md:84` and `v2-design.md:84`.
  Also, the header says each entry "says who decided", but there is no who column. This is harmless while every entry is Kane's.
- N8. Declined conventions. The shrinking baseline is soundly declined: v2 is clean, and `--max-warnings 0` already gives zero tolerance. The pre-commit hook's conclusion is sound because CI repeats the same scripts and `--no-verify` exists. But "needs `core.hooksPath` in every clone" overstates the cost: Orca worktrees share one `.git/config`, so a single setting reaches every builder. Fresh reviewer clones are read-only anyway.
- N9. Plan order: no item depends on a later one, and none adds a required check before it has run on `main` (`:128-129`). Only PR 4 touches `ci.yml`, after merging `main`, so it may conflict with #14 if #14 is still open. Coverage of Kane's request is complete apart from S2.

## Could not verify

- That a hook `deny` blocks in bypass mode on this version. This is deferred to PR 2.
- The doc's claim that reviewers used `chrome-headless-shell --dump-dom` on #12. I found one PR comment on #12 that mentions `dump-dom`, which is consistent, but I did not re-run it.

## Verdict

**Pass with conditions.** No Blockers. The coordinator should merge after S1 to S6 are fixed on this branch. S1 is a small change to the script. S2 to S6 are short edits to `agent-pipeline.md`, or one line in `decisions.md`. A re-review needs only the diff and a re-run of the S1 mutations.

