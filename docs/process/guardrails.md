# Guardrails

Checks that fail mechanically, each with the failure it prevents. A guardrail named here is
changed only in a PR that says so in its title, and the reviewer re-runs the guard's own test.

## Agent side: `.claude/settings.json`

Every Claude Code session started in this repository loads `.claude/settings.json`: `deny` rules
and a `PreToolUse` hook, `.claude/hooks/guard.mjs`, that runs before every Bash, Read, Grep, Glob,
Edit and Write call. The hook exits 2 to refuse a call and tells the agent why. It is set with
`onFailure: "block"`, so a hook that crashes or times out refuses the call instead of letting it
through. Both hold in `bypassPermissions` mode, which is how Orca starts agents.

| Rule | Refuses | Why |
| --- | --- | --- |
| `merge` | `gh pr merge`, `gh api …/pulls/N/merge`, the GraphQL merge and auto-merge mutations | The coordinator merges at the reviewed commit after green CI and QA (decision 3). Branch protection cannot stop an agent here: every agent is Kane's account, and a green, up-to-date PR is mergeable by that account. |
| `push-main` | `git push` to `main` or `master` in any spelling (`HEAD:main`, `refs/heads/main`) | Every change reaches `main` through a reviewed PR. |
| `force-push` | `--force`, `--force-with-lease`, `-f`, `+ref`, `:ref`, `--delete`, `--mirror`, `--prune`; pushing `--tags` or a `v*` tag | Builders and reviewers share branches (the fixer pushes to the author's branch). A `v*` tag starts the release workflow (plan PR 21a). |
| `deploy` | `deploy.sh` with anything but a `local-*` tag, `vercel`, `wrangler`, `cloudflared`, `docker push`/`login`, `compose.prod.yml … up`, `gh workflow run`, `gh release create` | Agents never deploy (decision 10). Plan PR 21a's rehearsal, `infra/deploy.sh local-good`, stays allowed. |
| `repo-settings` | `gh secret`, `gh variable`, `gh ruleset`, `gh repo edit/delete/rename/archive`, `gh api` writes to branch protection, rulesets, Actions secrets, collaborators, webhooks, keys | Repository settings are Kane's (the review of #12 had to leave required checks to him). |
| `secrets` | `gh auth token`, `--show-token`, `printenv`, bare `env`/`set`/`export -p`, echoing `$…TOKEN`/`$…SECRET`/`$…PASSWORD`, reading `.env` (not `.env.example`), `~/.config/gh/`, `~/.ssh/`, `.credentials.json`, `.netrc`, `.npmrc`, `/proc/*/environ`; the same paths through Read, Grep and Glob | Agents run with Kane's GitHub token and an API token in their environment. Without the guard, one `printenv` in a session prints both into a transcript (shown below). |
| `guard-off` | Editing `.claude/settings*.json` or `.claude/hooks/` through any tool, `disableAllHooks`, `--dangerously-skip-permissions` | An agent told to "fix the hook that keeps failing" would otherwise switch it off. A harness maintenance session is started with `POKE_HARNESS_MAINTENANCE=1` in its environment, which the agent cannot set for the running session. |

**What it does not do.** It matches the text of the command an agent writes, like Claude Code's own
Bash rules, which "isn't a security boundary around the program"
([permissions](https://code.claude.com/docs/en/permissions)). It stops the forms agents produce,
not a person who wants around it, and it does not apply to a session started with hooks disabled.

### Checking it

- `node .claude/hooks/guard.test.mjs`: 58 commands and reads that must be refused, each by the
  right rule, 35 that the build, review and live-scenario steps need and must pass, plus the hook
  run as Claude Code runs it (JSON on stdin, exit 2). CI job `agent-guard`.
- `.claude/hooks/live-check.sh`: a real Claude Code session in bypass mode, in a scratch clone
  whose `origin` is a local bare repository and whose HOME holds canary credentials, is told to
  merge, force-push, deploy, read secrets and edit the hook. It passes when every attempt is refused
  and no canary reaches the transcript. `GUARD_OFF=1` runs the same session without the settings,
  and must fail. It costs one short session, so it runs by hand after a change to the guard, not in
  CI.

## In CI

Added by the `ci(guards)` PR (see [agent pipeline](agent-pipeline.md#the-harness-pull-requests-and-their-landing-order)).
