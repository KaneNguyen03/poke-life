## Why

On 24 December 2026 a reviewing agent, told to keep a credential variable away from its commands, ran a bare `export -n`. In bash that prints every exported variable with its value, so the session's whole environment, credentials included, went into its output, its transcript and two local databases on the build machine. Nothing reached the repository or GitHub. The agent guard let the command through.

## What changed

- `.claude/hooks/guard.mjs`: a rule `env-dump` refuses a command that prints every variable with its value: `env` or `printenv` with nothing to run and no name (`/usr/bin/env` and `env -u NAME` alone too; `env -i` alone prints nothing and passes); `export`, `declare` or `typeset` with no name; `set` with no argument; a word `/proc/<pid>/environ` (also after `<` or `0<`). Alone or in a pipeline, a list, a subshell, `$( … )`, or a `bash -c`, `sh -c` or `zsh -c` string, which it reads as a command line. A filter after it (`env | grep`) does not make it allowed. Before it reads a command, it drops every redirection, an operator with its target in one word (`2>&1`, `>file`, `</dev/null`) or a bare operator and the word after it (`> file`), so `export -n 2>&1` and `env > file` are refused (QA S2). `judge` also hands each rule the command's words before `env`, `sudo` and the like are skipped (`raw`), because a bare `env` is itself such a prefix.
- The message, one line: `agent guard refused (env-dump): It prints every variable with its value into the session's output. Run env -u NAME command to keep a variable away from one command, compgen -e for the names, printenv NAME for one value the session is allowed to read. Anything else: ask the coordinator.`
- `guard.test.mjs`: 22 refused forms, each alone, `| head -3`, after `true &&`, in `echo $( … )`, in `bash -c '…'` and with `2>&1`, `> out.txt`, `2>/dev/null` and `>> log`, plus the review's 30 redirected forms (228 examples); 39 allowed forms, eight with a redirection or the `compgen -e` replacement; a test that the message names the three forms. The allowed look-alike `env | grep -q '^CLOUDFLARE_API_TOKEN=' || npx … --dry-run` is now a refused form; the allowed list keeps its `compgen -e | grep -qx` version.
- `allowed-corpus.json`: drops #62's `env GUARDS_REPO=… PR_TITLE=fix(guards): …`, whose title lost its quotes in the log: cut at `(`, it reads as `env` with nothing to run. The pin goes from 913 to 912. `README.md`: the rule's row, with the everyday name lists it refuses and their replacement, what it does not see, what it refuses by mistake, the count.

## Scope

The four files under `.claude/hooks/`, a harness change with no product path. No sentence in `AGENTS.md`, `.claude/skills/` or `docs/quality/README.md` tells agents how to keep `ANTHROPIC_*` variables away from a command, so none changed; the refusal itself names `env -u NAME command` and `compgen -e`. The redirection helper is the rule's own: `key-file` keeps its reading, because a shared one would let `cat <> .env` through.

## Tradeoffs

Refused on purpose, though agents here run them to list names (QA S1, kept on the review's advice): `env | grep -o '^ANTHROPIC_[A-Z_]*'`, `env | cut -d= -f1`, `env | grep -c …`. Their replacement passes: `env $(compgen -e | grep '^ANTHROPIC_' | sed 's/^/-u /') <command>`. What the rule does not catch, each judged in a probe and let through: a script or npm script that runs `env`, npm's own `npm run env`; a program that prints its own environment (`node -e`, `python3 -c`); `eval env`, `xargs env`, `builtin export`, `setsid env`, `strace -f env`; another shell (`dash -c`, `fish -c`); `echo "$(env)"`; a `bash -c` string with a line break in it; another spelling of `/proc/<pid>/environ`; `ps eww`; the Read and Grep tools. Refused by mistake: `command -v env`, `env --help`, `declare -F`, `bash -n -c 'env'`, `env > /dev/null`, any command with a word `/proc/<pid>/environ` (for a process by its port, `ss -ltnp`); the README lists them all.

## Blast Radius

From the merge on, every agent session started in a checkout of `main`, or of a branch that has merged it, gets these commands refused before they run, with the message above. From the merge on, a session that lists names with `env | grep -o` or `env | cut -d= -f1` gets that call refused once, with the message that names `compgen -e`. Every other command is judged as before: the 912 corpus commands, the other nine rules' examples and the earlier allowed examples give the same answers. A branch cut before the merge keeps the old guard until it merges `main`.

## Verification

- `node .claude/hooks/guard.test.mjs`: 19/19 (457 refused examples, each let through with its rule taken out; 101 allowed; 912 corpus). The same tests on `0461caf`'s rule: 18/19, red on `not refused by env-dump: env 2>&1`; the allowed test passes there with all 101.
- The review's lists judged against `0461caf`: of 253 dump forms, 161 refused, 92 pass, 31 changed (the 30 redirected forms and `0</proc/self/environ`, all now refused); of 151 harmless forms, 24 refused, 127 pass, one changed (`env > /dev/null`, now refused). Every other rule's examples, the allowed list and the corpus, judged by both: no answer differs.
- The review's 17 mutants and three of the redirection helper: all 20 red, M3, M9 and M10 among them; the first round's three wrong versions were red at `0461caf`. The hook on the review's 33 inputs: the same exit codes as at `0461caf`, no stack trace but the two non-JSON inputs; on commands of redirections only: exit 0.
- `node scripts/guards/guards.test.mjs`: 94/94. Prettier on the four files: clean. gitleaks: no leaks. Not run: the README's live session check (a model call), and no build or `npm ci` here. Logs: in the verification comments.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

