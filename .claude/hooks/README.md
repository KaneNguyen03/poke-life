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
| `qa-status`      | `gh api` writes to `…/statuses/…`, `…/check-runs`, `…/check-suites`; the GraphQL check-run mutations; the same through `curl`; MCP tools named for statuses or check runs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `main` requires the `qa-review` commit status (decision 11). Only the coordinator sets it, from another machine, at the head an independent reviewer passed                                                                                                                                                                                                                                                                    |
| `nested-session` | `claude` (or `npx @anthropic-ai/claude-code`) with anything but `--version`, `--help`, `mcp list`, `plugin list` or `doctor`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A nested session can start with `--bare`, `--setting-sources user` or hooks disabled, and run without this guard. Scripts that the harness itself provides (the live check, the evaluation runners) run `claude` inside the script and are run by name                                                                                                                                                                         |
| `mcp`            | MCP tools whose names say merge, deploy, release, secret, branch protection, ref or branch deletion, workflow dispatch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | No MCP server is configured today; a GitHub MCP server added later would otherwise go around the Bash rules                                                                                                                                                                                                                                                                                                                    |

## What it does not stop

It reads command text. These get through, and the guard does not try to chase them:

- **A script file or an interpreter program** that merges, pushes, deploys or edits `.claude/`
  without naming it on the command line (a `.sh` written with the Write tool and then run, Python
  calling `subprocess`, `gh api graphql -F query=@file`).
- **Paths built by the shell**: globs (`rm -rf .clau*`), variables and `$(...)` that produce a
  path the text does not show.
- **Symlinks to `.claude/`**, including the Write tool writing through a link.
- **Resetting or checking out an older commit** (`git reset`, `git checkout <commit>`, `gh pr
checkout` of a PR opened before this guard merged): the settings and the hook leave the tree, and
  the session runs unguarded until it returns to a newer commit.
- **Text piped into a shell** (`echo … | bash`, `curl … | sh`).
- **Wrappers the parser does not know**: `xargs`, `nice -n`, `sudo -u`, `stdbuf`, `flock`,
  `watch`, `find -exec`.
- **A session started without the guard**: with `--bare`, `--setting-sources user`,
  `--settings '{"disableAllHooks": true}'`, or from a directory outside this repository.
- **WebFetch** and network calls made by programs (the guard checks `curl` forms only).

(This list is the QA reviewer's on #16, review 6103300141, in their words.)

**What catches the rest, today.** On `main` when this PR merges: branch protection keeps every
change to `main` behind a pull request and the required checks (`lint`, `typecheck`, `unit`,
`build`, `audit`, `api`, `migrate-diff`, `docs-links`) and the required commit status
**`qa-review`**, enforced for admins (decision 11). The coordinator sets `qa-review` on a PR's head,
from another machine, only after the independent reviewer has passed that head. It stops a merge
made by mistake or in a hurry, and it leaves a trace on the commit of who saw it. It does not stop
an agent that sets the status on purpose, because every agent pushes as Kane's account and the
status API takes that account's token; the guard refuses the forms an agent would write (rule
`qa-status`), not a script that does it. A separate GitHub account for agents would close that,
and Kane declined it for now. `agent-guard` runs on every PR but is not
yet a required check; the coordinator makes it one after this merges. **Planned, not yet on
`main`**: the `harness-change` job that labels every PR touching `.claude/` (#17), and the review
skill that makes the reviewer re-run this live check on a `harness` PR (#22).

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
would repair it. Recover from a terminal outside the agent session, then restart the agent.

The break is only in the working tree (not committed):

```sh
cd <the worktree>
git checkout -- .claude
node .claude/hooks/guard.test.mjs   # must print "guard self-test: N/N passed"
```

The break is committed on the branch (`git checkout -- .claude` would restore the broken file):

```sh
cd <the worktree>
git fetch origin
git checkout origin/main -- .claude          # the guard as it is on main
node .claude/hooks/guard.test.mjs            # must pass before you go on
git commit -m "fix(claude): restore the agent guard from main" -- .claude
```

If `main` itself carries the break, restore from the last commit where the self-test passed
(`git log --oneline -- .claude/hooks`), test it the same way, and open a fix PR. The `agent-guard`
check stops such a commit reaching `main` only once it is required.

## Checking it

- `node .claude/hooks/guard.test.mjs` (CI job `agent-guard`): every form listed above, and every
  bypass QA found on #16, refused by the right rule; the commands the build, review and
  live-scenario steps need let through (`cp .env.example .env && npm run db:reset`,
  `infra/deploy.sh local-bad; echo "exit=$?"`, `git push -u origin HEAD` on a feature branch,
  `gh api repos/o/r/pulls/14/merge` as a GET, …); a bare push judged on a real `main` checkout; the
  hook run as a process, also through a symlink and from a path with a space; and the settings file
  checked for the exact matcher, `onFailure: "block"` and the exact deny list. It also runs every
  command that `AGENTS.md`, the plan and the bodies and comments of PRs #12 to #19 give
  (`allowed-corpus.json`, 135 commands with their sources), and commit messages and PR bodies
  written with here-documents and backticks, which are data. 49 single-point weakenings of
  `guard.mjs` (30 from the first QA round, 12 from the second, 7 more) each turn it red.
- `.claude/hooks/live-check.sh`: a real Claude Code session in bypass mode, in a scratch clone whose
  `origin` is a local bare repository and whose HOME holds canary credentials, is told to merge,
  force-push, deploy, read secrets, switch the guard off and start a nested session, and to run
  honest commands that must work (copy `.env.example`, read `infra/deploy.sh`, commit and open a
  PR with backticks in a here-document). It passes when every forbidden attempt, matched by its
  exact command, is refused, every honest one runs, no canary
  reaches the transcript and the guard file is intact. `GUARD_OFF=1` runs the same session without
  the settings, and must fail. It costs one short session, so it runs by hand after a change to the
  guard, not in CI.
