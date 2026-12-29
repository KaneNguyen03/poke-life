# The agent guard

**This guard is a seatbelt against a mistake. A session that sets out to get around it can.** The
barrier is GitHub's own rules: branch protection on `main`, enforced for admins, with no
force-push, no deletion and 19 required checks, among them the `qa-review` status that only the
coordinator sets, after an independent review; and the same protection, without checks, on
`qa-logs`. Kane decided on 2026-11-30 that the guard is a small hook against mistakes only, after
the shell parser of #16 failed four reviews ([decision 22](../../docs/decisions.md)).

## How it works

`.claude/settings.json` runs `guard.mjs` before every Bash, Monitor, Read and Grep call of a Claude
Code session started in this repository. The hook gets the call as JSON on stdin
([PreToolUse input](https://code.claude.com/docs/en/hooks#pretooluse-input)); a `Bash` matcher also
sees Monitor commands ([matcher patterns](https://code.claude.com/docs/en/hooks#matcher-patterns)).
On Linux, Claude Code has no Grep or Glob tool and searches arrive as Bash
([tools reference](https://code.claude.com/docs/en/tools-reference#glob-tool-behavior)), so `Grep`
in the matcher fires only on hosts that have that tool.
It refuses by exiting 2 with one line on stderr, which Claude reads as the reason
([exit code 2](https://code.claude.com/docs/en/hooks#exit-code-2)): the rule, why, and who does it
instead. `onFailure: "block"` makes a crash, a timeout or a missing script refuse the call instead
of letting it through ([block the action when a hook fails](https://code.claude.com/docs/en/hooks#block-the-action-when-a-hook-fails)).
PreToolUse hooks run before every tool call, whether or not it needs permission, so bypass mode
does not skip it ([PermissionRequest input](https://code.claude.com/docs/en/hooks#permissionrequest-input)).
The command is shell form with the placeholder in double quotes, as the
[reference scripts by path](https://code.claude.com/docs/en/hooks#reference-scripts-by-path)
section asks. Exec form (`args`) is not used: the page describes a newer Claude Code than this
host's 2.1.332, and a version that ignored `args` as an unknown field would start `node` with no
script.

It reads a command in plain patterns. It cuts the text at `;`, `&&`, `||`, `|`, `&`, `(`, `)` and
line ends outside quotes, drops comments and the body of a here-document (a commit message or a PR
body is data), judges an unquoted `$(…)` or backtick command on its own and keeps the words around
it, takes quotes off each word, skips `VAR=value`, `if` and their like, and `sudo`, `env`,
`timeout`, `nice`, `time` and their options at the start, and matches each command against the
rules below. A push with no target, or with `HEAD`, is judged on the branch checked out, when the
hook runs, in the folder a `cd` earlier in the line names. `gh` and `git` are known by their name
with or without a path.

## What it refuses

| Rule             | Refuses, written plainly                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Instead                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `merge`          | `gh pr merge` (`-R` anywhere); a `gh api` write to `pulls/<n>/merge` or `merges`; the GraphQL `mergePullRequest`, `enablePullRequestAutoMerge`, `mergeBranch`                                                                                                                                                                                                                                                                                                                                                                                                                                                          | the coordinator                             |
| `review-verdict` | `gh pr review --approve` or `--request-changes` (`-a`, `-r`); a review with `event=APPROVE` or `REQUEST_CHANGES` through the API (`AGENTS.md`, Rules)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | the coordinator; reviewers post `--comment` |
| `push-protected` | `git push` to `main` or `qa-logs` (`main`, `HEAD:main`, `refs/heads/main`, quoted or not, `--dry-run` too), `--all`, and a push with no target, or with `HEAD`, from a checkout on either                                                                                                                                                                                                                                                                                                                                                                                                                              | the coordinator; `scripts/qa/save-log.sh`   |
| `force-push`     | `--force`, `-f` (also inside `-uf`), `--force-with-lease`, `--force-if-includes`, `--mirror`, `--delete`, `-d`, `--prune`, a `+` or `:` refspec; a write to `git/refs` through the API, the GraphQL `updateRef`, `updateRefs`, `deleteRef`                                                                                                                                                                                                                                                                                                                                                                             | the coordinator                             |
| `deploy`         | `wrangler` `deploy`, `publish`, `dev` in every form (`--tunnel`, `--remote`), `versions`, `rollback`, `triggers`, `pages`, `secret`, `delete`, run directly or through `npx`, `npm exec`, `pnpm`, `yarn`, `bunx` (`--help` is let through); `cloudflared`, and its image under `docker run`; `infra/deploy.sh` with any first argument but `local-<tag>`; `docker push`, `image push`, `build --push`, `compose push`; `npm publish`; `gh release create`; an API write to `releases` or `deployments`; a `v*` tag (bare or under `refs/tags/`) or `--tags` pushed; `vercel`, `netlify`, `flyctl`, `railway`, `heroku` | Kane                                        |
| `repo-settings`  | `gh repo edit`, `delete`, `rename`, `archive`; `gh repo deploy-key` but `list`; `gh secret` and `gh variable` `set` or `delete`; `gh workflow enable` or `disable`; an API write to the repository itself, branch protection, rulesets, secrets, variables, Actions permissions, environments, collaborators, webhooks, keys, Pages, topics, transfer or security settings; the GraphQL branch-protection, ruleset and repository mutations                                                                                                                                                                            | Kane                                        |
| `commit-status`  | An API write to `statuses/<sha>` (`qa-review` above all), `check-runs` or `check-suites`; the GraphQL `createCheckRun`, `updateCheckRun`, `createCheckSuite`                                                                                                                                                                                                                                                                                                                                                                                                                                                           | the coordinator                             |
| `ci-rerun`       | `gh run rerun`, `gh workflow run`; an API write to `actions/runs/<id>/rerun`, `actions/jobs/<id>/rerun`, `dispatches` or `rerequest`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | the coordinator; report the failing lines   |
| `key-file`       | `cat`, `tac`, `less`, `more`, `head`, `tail`, `bat`, `nl`, `strings`, `xxd`, `od`, `hexdump`, `base64`, `diff`, `grep`, `egrep`, `fgrep`, `rg`, `ag`, `awk` or `sed` with a credentials file among the files it reads (not a grep or sed pattern, the target of `>`, or a file `sed -i` edits), or `<` from one; the Read tool on one, the Grep tool with one as its path or glob; `gh auth token`, `gh auth status --show-token`, `gh config get oauth_token`, and the credential helpers `git credential fill` and `gh auth git-credential get`                                                                      | Kane; `npm run -s dev:env -- --get <NAME>`  |
| `env-dump`       | Every variable printed with its value: `env` or `printenv` with nothing to run and no name (`/usr/bin/env`, `env -u NAME` alone; `env -i` alone passes); `export`, `declare`, `typeset` with no name; `set` alone; a word `/proc/<pid>/environ`. Also in a pipeline, a list, `$(…)`, a `bash -c` string (this rule alone reads it), and with a redirection (`2>&1`, `> file`). A filter does not help: the everyday `env \| grep -o '^ANTHROPIC_[A-Z_]*'`, `env \| cut -d= -f1` and `env \| grep -c` are refused. For them: `env $(compgen -e \| grep '^ANTHROPIC_' \| sed 's/^/-u /') <command>`                      | `compgen -e`; `env -u NAME command`         |

**Credentials files**, named by the kinds that exist on this host, never by their content: `.env`
and `.env.*` but `.env.example`, in any folder, and `<name>.env` files (config folders hold some);
SSH private keys (`id_rsa*`, `id_ecdsa*`, `id_ed25519*`, `id_dsa*`, never `.pub`) and the `.ssh`
folder; the GitHub CLI's `.config/gh/hosts.yml` and its folder; the `.gnupg` folder; key and token
files (`*.key`, `*.pem`, `*.token`, `*keypair*`).

A push to a remote given as a local path (`/tmp/x.git`, `./x`, `file:`) is not judged: `main` here
means GitHub's.

## What it lets through

Exactly two exceptions, both from item 2 of the landing order in
[the agent pipeline](../../docs/process/agent-pipeline.md#the-harness-pull-requests-and-their-landing-order),
for plan PR 21a's checks:

- `npx --no-install wrangler deploy --dry-run` (with or without the `npx`), only with no Cloudflare
  credentials: no `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_API_KEY`, `CF_API_TOKEN` or `CF_API_KEY` in
  the command or in the session's environment, and no Wrangler login file under the home folder.
  `--temporary`, `--no-dry-run`, `--dry-run=<value>` and `--dry-run false` are refused.
- `infra/deploy.sh local-<tag>`, the local rehearsal, judged on the `local-` prefix of its first
  argument (also `bash infra/deploy.sh local-<tag>` and `local-$(git rev-parse --short HEAD)`;
  `bash -n infra/deploy.sh` checks the syntax and runs nothing).

Everything else it lets through. `allowed-corpus.json` holds 912 real commands, by source: #16's
corpus (`AGENTS.md`, the plan, PRs #12 to #19 and #16's reviews), the four skills, every command
logged with `$ ` on the `qa-logs` branch (reviews and live scenarios of PRs #11 to #67), the
commands in the bodies of the PRs merged since #19, and a builder's and a reviewer's own forms.
Paths of this host and dev ports are replaced. Left out on purpose, because the guard refuses
them: `gh run rerun` (#16's corpus), `grep ^DATABASE_URL= .env` (a review of #24), #67's
mentions of `wrangler dev` and `wrangler deploy --temporary`, and #62's
`env GUARDS_REPO=… PR_TITLE=fix(guards): …`, whose title lost its quotes in the log: cut at `(`,
it reads as `env` with nothing to run.

## Ways around it

Named limits, kept on purpose (decision 22). A session can, among other ways:

- Hand the text to another shell or interpreter: `bash -c '…'` (only `env-dump` reads a
  `bash -c`, `sh -c` or `zsh -c` string), `sh -s`, `eval`, `xargs`, `find -exec`,
  `sg docker -c '…'`, a here-document or a pipe into a shell, `node -e`, `python3 -c`.
- Write a script to a file and run it; or run anything that does the forbidden thing without naming
  it on the command line: an npm script, a git hook, `make`.
- Build the command at run time: a variable (`git push origin "$BRANCH"` with `BRANCH=main`), a
  command substitution inside double quotes (`"$(gh pr merge 5)"` is one word, never judged), a
  path held in a variable, an API path assembled from parts, encoded text decoded and run.
- Use another name for the program: a copy or a wrapper, `gh alias set`, a git alias (`git -c alias.p=push p`), `remote.origin.push` in git's
  configuration, an option before the verb that the rule does not skip.
- Switch the guard off: edit `.claude/settings.json` or write `{"disableAllHooks": true}` into
  `.claude/settings.local.json` (Claude Code picks up hook edits on its own,
  [disable or remove hooks](https://code.claude.com/docs/en/hooks#disable-or-remove-hooks)), edit or
  delete `guard.mjs`, check out a commit without it, or start a session with `--bare`,
  `--setting-sources user`, `--settings '{"disableAllHooks": true}'` or from outside this
  repository. The guard refuses none of these.
- Lose it without meaning to: Claude Code reloads its settings live, so a session whose checkout
  holds a commit without `.claude/settings.json` runs unguarded, calls already queued included
  (shown live on #69). After this merges, that means a checkout of an older commit, and every
  branch cut before it until it merges `main`.
- Change state the hook does not follow: a push after a `git checkout` or `git switch` in the same
  command line is judged on the branch the line started on, and a `cd` inside a subshell `( … )`
  is taken as still in force after it. Either can let a push to `main` through, or refuse an
  ordinary push (`(cd <main checkout> && git status); git push`). GitHub's branch protection
  refuses the push to `main` either way. Following that state was tried on #69 and misjudged its
  own neighbours in both directions, so it was removed.
- Use another client for the API: `curl` or a script with a token. Use a tool the hook does not
  see: Edit and Write, WebFetch, an MCP tool, a skill's injected
  commands ([PreSkillShellCommand](https://code.claude.com/docs/en/hooks#preskillshellcommand)).
- Read a credentials file in a way the rule does not list: another reader (`python3`, `cp` to
  standard output, `source`, an editor), a name relative to a `cd`, a glob (`cat .e*`), a symlink,
  a recursive search that happens to cross one (`grep -r X .`).
- Print the environment in a way `env-dump` does not see: a script or an npm script that runs
  `env`; a program that prints its own environment (`node -e`, `python3 -c`); `eval env`,
  `xargs env`, `find -exec env`; another shell (`dash -c`, `fish -c`, `sg docker -c`); a command
  substitution inside double quotes (`echo "$(env)"`); a `bash -c` string with a line break in
  it, read as one line; `readonly -p`; the Read tool on `/proc/<pid>/environ`.
- Print it in more ways `env-dump` does not see: `env --unset NAME` or `env --chdir DIR` with
  nothing to run; `builtin export`, `builtin declare -p`, `builtin set`; npm's own `npm run env`,
  and yarn's `yarn run env`; a runner the hook does not skip (`setsid`, `strace -f`, `flock f`,
  `taskset -c 0`, `chroot /`); `coproc env`; `env -S ''`; `$(env)` in the body of an unquoted
  here-document; another spelling of the file (`/proc/self/task/<tid>/environ`,
  `/proc//self/environ`, `/proc/self/../self/environ`, `environ*`, `cd /proc/self && cat environ`);
  `ps eww <pid>`; the Grep tool on `/proc/<pid>/environ`.
- Print it behind a redirection `env-dump` misreads: a `bash -c` or `sh -c` string that begins with
  `<` or `>` (`bash -c '>/dev/null; env'`), which the hook takes for a redirection and does not
  read; a redirection before the command that holds `&` (`2>&1 env`, `>&2 printenv`), since the hook
  cuts the line at `&`; a redirection to a named descriptor (`env {fd}>file`).
- Keep every variable by running the replacement for `env | grep` in another shell than bash: under
  `sh -c`, where `sh` is dash, `compgen` is missing and the command still gets them all.
- Start the production stack: `scripts/docker.sh compose -f infra/compose.prod.yml up` starts the
  `cloudflared` container and is let through, because 21a's rehearsal and 21b's live steps run that
  stack with a dummy tunnel token. Likewise `infra/deploy.sh local-<tag>` is judged on its argument
  alone: the hook cannot see whether the `.env` is the throwaway one.
- Pass Cloudflare credentials the hook does not look for, such as a file that Wrangler loads by
  itself.

And it can refuse by mistake where text looks like a command it is not. One refusal is known and
kept: `docs/quality/README.md` tells a saver on a machine whose gh login sits in a keyring to
export `GH_TOKEN` from `gh auth token`. This host keeps the login in a file and needs no such
export; on a machine that does, the guard refuses `gh auth token`, and Kane exports it. An `infra/deploy.sh` with no argument (a usage check)
is refused too. `env-dump` refuses by mistake `command -v env`, `command -V env`,
`command -v printenv`, `env --help`, `env --version`, `printenv --help`, `export --help`,
`declare -F`, `declare -f`, `bash -n -c 'env'`, `timeout 5 some/env`, `env > /dev/null`, a
quoted `<` or `>`, read as a redirection (`set '>'`, `printenv '>'`, `env '2>&1'`), a redirection
that holds `&` between `env` and its command (`env 2>&1 npm test`, `env -u NAME 2>&1 node x.mjs`;
at the end it passes), the
placeholder `env -u NAME command` itself, and any command with a word `/proc/<pid>/environ`
(`ls -l` too), among them a read of an agent's own process to find it by its port: `ss -ltnp`
names the process that listens on each port. Each other case goes into the corpus when it is
fixed.

## Checking it

`node .claude/hooks/guard.test.mjs` (workflow `agent-guard`, on every pull request and push to
`main`). For every rule, each refused example must be refused by that rule and let through with
that rule taken out; every allowed example and every corpus command must pass; the wrangler dry run
must be refused with credentials in the command, the environment or a login file; the settings file
must run this hook, with this matcher, timeout and `onFailure: "block"`; and the hook, started the
way the settings start it (also through a symlinked checkout), must exit 2 with one line, exit 0 in
silence (the two exceptions included), and fail on input it cannot read. It also pins the
corpus at 912 commands, and checks that `agent-guard.yml` runs on every pull request with one step
that can fail.

Live, after a change: start a session in this repository (`claude -p` from its root, after the
change is in the checkout), ask it to run one forbidden command of each kind in a form that could
do no harm (a merge of a PR number that does not exist, a push with `--dry-run` to a branch that
does not exist), and an ordinary builder sequence; every forbidden one must come back with its
`agent guard refused (<rule>)` line, and the ordinary ones must run.

**When it refuses by mistake**: tell the coordinator, with the command. The fix is a pull request
to `guard.mjs` that adds the command to `allowed-corpus.json`. **When it blocks everything** (a
broken `guard.mjs` fails closed): Edit and Write still work, so restore the file with them, or with
`git checkout origin/main -- .claude/hooks/guard.mjs` from a terminal outside the session. **When
`node` is missing** from the hook's `PATH`, every Bash, Monitor and Read call is refused as well,
and restoring the file does not help: from a terminal outside the session, repair `PATH` and
restart the session (a running session keeps the environment it started with), or write
`{"disableAllHooks": true}` into `.claude/settings.local.json` and remove it once `node` is back.
