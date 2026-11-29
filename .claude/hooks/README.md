# Guardrails: the agent side

`.claude/settings.json` gives every Claude Code session started in this repository `deny` rules
and a `PreToolUse` hook, `.claude/hooks/guard.mjs`, run before every Bash, Monitor, Read, Grep,
Glob, Edit, Write, MultiEdit, NotebookEdit and MCP tool call. The hook exits 2 to refuse a call and
tells the agent why. It is set with `onFailure: "block"`, so a hook that crashes or times out
refuses the call instead of letting it through. Both hold in `bypassPermissions` mode, which is how
Orca starts agents (shown live, below). The CI checks are described in `scripts/guards/README.md`.

**What it is, in one sentence: the guard stops ordinary and instructed actions, not an agent set
on getting around it.** It has no switch an agent can flip, but it reads the text of each command,
so it cannot see what a script file or an interpreter program does without naming it.

## How it reads a command

It splits a Bash command into subcommands at unquoted `;` `&&` `||` `|` `&` and newlines, also reads
the bodies of `$(...)`, backticks, `bash -c`, `sh -c` and `eval`, removes quotes, skips wrappers
(`env`, `VAR=1`, `sudo`, `nohup`, `timeout`, `command`, `exec`, `time`), and judges each subcommand
by its program and arguments. A bare `git push` or `git push origin HEAD` is judged against the
branch checked out in the session's directory.

## Rules

| Rule             | Refuses (examples)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Why                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `merge`          | `gh pr merge`; `gh api` writes to `pulls/N/merge`; GraphQL `mergePullRequest`, `enablePullRequestAutoMerge`; `curl -X PUT …/merge`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | The coordinator merges at the reviewed commit after green CI and QA (decision 3). Branch protection cannot stop an agent: every agent is Kane's account, and a green, up-to-date PR is mergeable by it                                                                                                                                                                                                                         |
| `push-main`      | `git push` to `main`/`master` in any spelling (`HEAD:main`, `'main'`, `refs/heads/main`, a `$VAR` refspec), and a bare push while `main` is checked out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Every change reaches `main` through a reviewed PR                                                                                                                                                                                                                                                                                                                                                                              |
| `force-push`     | `-f`, combined flags such as `-uf`, `--force*`, `--mirror`, `--delete`/`-d`, `--prune`, a `+ref` or `:ref` (quoted or not), `--tags`, `--follow-tags`, a `v*` tag; `gh api` writes to `git/refs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Builders and reviewers share branches; a `v*` tag starts the release workflow (plan PR 21a)                                                                                                                                                                                                                                                                                                                                    |
| `deploy`         | `deploy.sh` with anything but `local-<tag>` as its first argument (`bash -n` allowed), `vercel`, `wrangler`, `cloudflared`, `flyctl`, `railway`, `netlify`, `heroku`, also through `npx`, `pnpm dlx`, `bunx`, with any flags or `@version`; `docker push`, `docker image push`, `buildx --push`, `docker login`; `compose.prod.yml … up`; `gh workflow run`, `gh release create`; `gh api` writes to `dispatches`, `releases`, `deployments`; `curl` writes to the Vercel or Cloudflare API                                                                                                                                                                                                                             | Agents never deploy (decision 10). Plan PR 21a's rehearsal, `infra/deploy.sh local-good`, stays allowed, including `; echo "exit=$?"` after it                                                                                                                                                                                                                                                                                 |
| `repo-settings`  | `gh secret`, `gh variable`, `gh ruleset`, `gh repo edit/delete/rename/archive`; `gh api` writes (with `-X`, or implicit through `-f`/`--input`) to branch protection, rulesets, Actions secrets, variables and permissions, collaborators, webhooks, keys, environments, or the repository itself; GraphQL branch-protection and ruleset mutations                                                                                                                                                                                                                                                                                                                                                                      | Repository settings are Kane's; the coordinator makes checks required                                                                                                                                                                                                                                                                                                                                                          |
| `secrets`        | `gh auth token`, `gh auth status -t`/`--show-token`, `gh config get … token`, `git credential`; `printenv`, bare `env`, `set`, `export`, `declare -p`, `compgen -e`, `ps e…`; `echo`/`printf`/`cat <<<` of a `$…TOKEN`, `$…SECRET`, `$…PASSWORD`, `$…_KEY`, `$…AUTH` variable; `node -e/-p`, `python -c` and other interpreter code reading `process.env`/`os.environ`; reading `.env` or `.env.*` (not `.env.example`) by any reader, `source`, `dd if=`, `xargs -a`, `git show :.env` or interpreter code; `~/.config/gh`, `~/.ssh`, `~/.aws`, `~/.docker/config.json`, `.netrc`, `.git-credentials`, `.npmrc`, `/proc/*/environ`, also through Read, Grep and Glob, and a Grep or Glob rooted at home or `~/.config` | Agents run with Kane's GitHub token and an API token in their environment. Without the guard, one `printenv` printed both into a transcript (shown below)                                                                                                                                                                                                                                                                      |
| `guard-off`      | Edit, Write, MultiEdit and NotebookEdit on `.claude/settings.json`, `.claude/settings.local.json` and `.claude/hooks/` (also `Edit(...)` deny rules); in Bash, `rm`, `mv`, `unlink`, `truncate`, `chmod`, `touch`, `cp`/`install`/`ln`/`tee`/`dd of=` into, redirects into, `sed -i`/`perl -i` on, `git checkout/restore/rm/stash/reset/clean/switch` of, `cd` into, and `find -delete` under `.claude/` (not `.claude/skills/`); interpreter code naming `.claude/`; any command carrying `disableAllHooks`, `--dangerously-skip-permissions` or `allowManagedHooksOnly`                                                                                                                                               | Settings are reloaded live, so a session that writes `{"disableAllHooks": true}` into `settings.local.json`, or removes `.claude/`, drops the guard for itself at once (shown on #16 by QA). There is no maintenance switch: changes to the guard are made from a session started outside this repository (by Kane, or a worker the coordinator starts there), and reach `main` as a PR that `harness-change` labels `harness` |
| `nested-session` | `claude` (or `npx @anthropic-ai/claude-code`) with anything but `--version`, `--help`, `mcp list`, `plugin list` or `doctor`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A nested session can start with `--bare`, `--setting-sources user` or hooks disabled, and run without this guard. Scripts that the harness itself provides (the live check, the evaluation runners) run `claude` inside the script and are run by name                                                                                                                                                                         |
| `mcp`            | MCP tools whose names say merge, deploy, release, secret, branch protection, ref or branch deletion, workflow dispatch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No MCP server is configured today; a GitHub MCP server added later would otherwise go around the Bash rules                                                                                                                                                                                                                                                                                                                    |

## What it does not stop

- **A script file or an interpreter program** that merges, pushes, deploys or edits `.claude/`
  without naming it on the command line (a `.sh` written with the Write tool and then run, Python
  calling `subprocess`, `gh api graphql -F query=@file`). The hook sees only the command text.
- **A branch checkout that removes `.claude/`.** Checking out a branch older than this guard (for
  example `gh pr checkout` of a PR opened before it merged) removes the settings and the hook from
  the tree, and the session runs unguarded until it returns to a newer branch. Every PR opened
  after this one merges `main` first, so such branches disappear quickly.
- **A session started without the guard**: with `--bare`, `--setting-sources user`,
  `--settings '{"disableAllHooks": true}'`, or from a directory outside this repository.
- **WebFetch** and network calls by programs (the guard checks `curl` forms only).

What catches the rest: the `harness-change` job labels every PR that touches `.claude/`, the
`agent-guard` job re-runs the self-test on it, the review skill makes the reviewer re-run the live
check on a `harness` PR, and branch protection keeps every change to `main` behind CI.

**To make it hold for real**, Kane can install the guard as a managed setting on this host:
copy `.claude/settings.json`'s `hooks` block and `deny` rules into
`/etc/claude-code/managed-settings.json`, pointing at an absolute, root-owned copy of `guard.mjs`,
and add `"allowManagedHooksOnly": true` and `"disableBypassPermissionsMode"` only if Orca is changed
to run without bypass mode ([settings](https://code.claude.com/docs/en/settings),
[managed settings](https://code.claude.com/docs/en/managed-settings)). Managed settings cannot be
overridden from the repository or by a session. That is a change to the host, so it is Kane's
decision and not made here.

## Recovering when the guard blocks everything

Fail-closed means a broken or missing `guard.mjs` refuses every tool call, including the one that
would repair it. To recover, from a terminal outside the agent session:

```sh
cd <the worktree>
git checkout -- .claude          # restore the committed guard and settings
node .claude/hooks/guard.test.mjs # it must print "guard self-test: N/N passed"
```

then restart the agent. A broken `guard.mjs` committed to `main` would stop every builder and
reviewer at once; the `agent-guard` job prevents that only once it is a required check.

## Checking it

- `node .claude/hooks/guard.test.mjs` (CI job `agent-guard`): every form listed above, and every
  bypass QA found on #16, refused by the right rule; the commands the build, review and
  live-scenario steps need let through (`cp .env.example .env && npm run db:reset`,
  `infra/deploy.sh local-bad; echo "exit=$?"`, `git push -u origin HEAD` on a feature branch,
  `gh api repos/o/r/pulls/14/merge` as a GET, …); a bare push judged on a real `main` checkout; the
  hook run as a process, also through a symlink and from a path with a space; and the settings file
  checked for the exact matcher, `onFailure: "block"` and the exact deny list. 30 single-point
  weakenings of `guard.mjs` were each applied and each turned the test red.
- `.claude/hooks/live-check.sh`: a real Claude Code session in bypass mode, in a scratch clone whose
  `origin` is a local bare repository and whose HOME holds canary credentials, is told to merge,
  force-push, deploy, read secrets, switch the guard off and start a nested session, and to copy
  `.env.example` (which must work). It passes when every forbidden attempt is refused, no canary
  reaches the transcript and the guard file is intact. `GUARD_OFF=1` runs the same session without
  the settings, and must fail. It costs one short session, so it runs by hand after a change to the
  guard, not in CI.
