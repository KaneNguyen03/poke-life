## Why

On 24 December 2026 a reviewing agent, told to keep a credential variable away from its commands, ran a bare `export -n`. In bash that prints every exported variable with its value, so the session's whole environment, credentials included, went into its output, its transcript and two local databases on the build machine. Nothing reached the repository or GitHub. The agent guard let the command through.

## What changed

- `.claude/hooks/guard.mjs`: a rule `env-dump` refuses a command that prints every variable with its value: `env` or `printenv` with nothing to run and no name (`/usr/bin/env` and `env -u NAME` alone too; `env -i` alone prints nothing and passes); `export`, `declare` or `typeset` with no name; `set` with no argument; a word `/proc/<pid>/environ`. Alone or in a pipeline, a list, a subshell, `$( … )`, or a `bash -c`, `sh -c` or `zsh -c` string, which it reads as a command line. A filter after it (`env | grep`) does not make it allowed. `judge` now also hands each rule the command's words before `env`, `sudo` and the like are skipped (`raw`), because a bare `env` is itself such a prefix.
- The message, one line: `agent guard refused (env-dump): It prints every variable with its value into the session's output. Run env -u NAME command to keep a variable away from one command, compgen -e for the names, printenv NAME for one value the session is allowed to read. Anything else: ask the coordinator.`
- `guard.test.mjs`: 19 refused forms, each alone, `| head -3`, after `true &&`, in `echo $( … )` and in `bash -c '…'` (95 examples); 31 allowed forms; a test that the message names the three forms. The allowed look-alike `env | grep -q '^CLOUDFLARE_API_TOKEN=' || npx … --dry-run` is now a refused form; the allowed list keeps its `compgen -e | grep -qx` version.
- `allowed-corpus.json`: drops #62's `env GUARDS_REPO=… PR_TITLE=fix(guards): …`, whose title lost its quotes in the log: cut at `(`, it reads as `env` with nothing to run. The pin goes from 913 to 912. `README.md`: the rule's row, what it does not see, the count.

## Scope

The four files under `.claude/hooks/`, a harness change with no product path. No sentence in `AGENTS.md`, `.claude/skills/` or `docs/quality/README.md` tells agents how to keep `ANTHROPIC_*` variables away from a command, so none changed; the refusal itself names `env -u NAME command` and `compgen -e`.

## Tradeoffs

What the rule does not catch, each judged in a probe and let through: a script or npm script that runs `env`; a program that prints its own environment (`node -e`, `python3 -c`); `eval env`, `xargs env`, `find -exec env`; another shell (`dash -c`, `fish -c`, `sg docker -c`); `echo "$(env)"` (a substitution inside double quotes is one word, never judged); a `bash -c` string with a line break in it, read as one line; `readonly -p`; the Read tool on `/proc/<pid>/environ`. Refused by mistake: `command -v env`, any command with `/proc/<pid>/environ` as a word (`ls` too), and a garbled line like the dropped corpus entry.

## Blast Radius

From the merge on, every agent session started in a checkout of `main`, or of a branch that has merged it, gets these commands refused before they run, with the message above. Every other command is judged as before: the 912 corpus commands and the earlier allowed examples pass. A branch cut before the merge keeps the old guard until it merges `main`.

## Verification

- `node .claude/hooks/guard.test.mjs`: 19/19 (324 refused examples, each let through with its rule taken out; 93 allowed; 912 corpus). With the tests and without the rule: 17/19, red on `not refused by env-dump: env`; the allowed test passes with all 93.
- Three wrong versions, each red, then reverted, never committed: `name === 'set'` alone, red on `set -e` (allowed) and a corpus `set -o pipefail`; `&& !/\|\s*grep\b/.test(ctx.text)`, red on `not refused by env-dump: env | grep TOKEN`; any `env` refused, red on `env -u ANTHROPIC_API_KEY npm test` (allowed), `needs merge: env -u GH_TOKEN gh pr merge 5` and seven corpus `env …` commands.
- `node scripts/guards/guards.test.mjs`: 94/94. Prettier on the four files: clean. gitleaks on the two commits: no leaks.
- Run time, shared host at load 10 to 14: the self-test, median of 5 interleaved runs, 1953 ms on `main`, 1521 ms here; one hook call, mean of 20, 137 ms on `main`, 121 ms here; `judge` in one process with and without the rule, 59.2 against 51.0 µs and 61.3 against 54.4 µs per command.
- Not run: the README's live session check (it needs a model call). Logs: in the verification comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

