# Review 6500596733 on #98

- Reviewed commit: `0461cafc4b3c74d90fe057de459b282ea0b6e40d`
- Submitted: 2026-12-24T20:03:51Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/98#pullrequestreview-6500596733

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 0461cafc4b3c74d90fe057de459b282ea0b6e40d, run in a scratch clone on the shared build host (the head merged with `main` 824329c1, a fast-forward; tested tree `075eb99d`).

**Verdict: pass with conditions.** The rule catches the form of 24 December and never breaks the hook or another rule, but two conditions remain: it refuses the name-listing idiom agents here run every day (S1), and one redirection such as `2>&1` lets every refused form through, `export -n 2>&1` included (S2).

No command the rule is about was run. Each form below was judged as a string by `judge` or fed to the hook's standard input. Logs: [`pr/98/0461caf/review-20261224T200005Z`](https://github.com/KaneNguyen03/poke-life/tree/38546f92755d135e043d14bdea1619486fb2a981/pr/98/0461caf/review-20261224T200005Z) (probe scripts and string lists in `probe/`, to replay).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Guard self-test | `node .claude/hooks/guard.test.mjs` | 19/19: 324 refused, 93 allowed, 912 corpus. Exit 0, 3.2 s at load 7. The clone has no `node_modules`, so this is plain Node. |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 94/94, exit 0, plain Node |
| Rule taken out of `RULES` | the same | 17/19, exit 1. `FAIL env-dump: every example refused…` with `not refused by env-dump: env`, and the message test fails. The allowed list, the corpus and the 9 other rules still pass. |
| harness-change | `node scripts/guards/harness-change.mjs --base origin/main --head HEAD` | the 4 files under `.claude/hooks/`, exit 0 |
| plan-scope | `node scripts/guards/plan-scope.mjs --pr 98` | `Route: none needed (no product path changed).`, exit 0 |
| pr-title | `PR_TITLE="$(gh pr view 98 --json title --jq .title)" node scripts/guards/pr-title.mjs` | `PR title ok: …`, exit 0 |
| CI at the head | `gh pr checks 98` + job logs | 25 pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. `publish` is skipped. The `CodeRabbit` status is still pending, although its review is posted. The agent-guard log ran at merge `4c81ea7` and prints `19/19 passed`; guards-selftest prints `94/94 passed`. |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `075eb99d`, the tree I tested |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | 2 commits, no leaks. Only `.env.example` is tracked. |
| Harmless forms | `probe/judge.mjs` on `probe/harmless.jsonl` (head and `main`) | 155 forms, 23 refused by the head (S1, N1) |
| Agents' real commands | `probe/history.mjs`: every Bash/Monitor command in this host's poke-life sessions | 26,102 distinct commands. The head refuses 185 that `main` lets through (S1, N1). |
| Hook robustness | `probe/hook.mjs`: `sh -c 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'`, head and `main` | 34 inputs. No crash and no hang (item 3). |
| Dump forms | `probe/judge.mjs` on `probe/dumps.jsonl` | 253 forms: 130 refused, 123 pass (S2, N2) |
| Other rules | each rule's examples, the corpus, head `judge` and `main`'s `judge` | same answers (item 5) |
| Repository text | `probe/docs.mjs` | 4,680 command strings from the documents and the workflow `run:` steps (item 6) |
| Mutation run | `probe/mutants.mjs`, 17 single changes, each judged by the self-test | 14 killed, 3 survived (N3) |

Mutants: killed: M1 `typeset` dropped from `LISTS_VARIABLES`, M2 `declare` dropped, M4 the pid in `ENVIRON_FILE` limited to digits, M5 `-i` no longer lets `env` alone through (corpus), M6 options counted as names, M7 `set` refused with any argument (allowed + corpus), M8 no `bash -c` recursion, M11 `/usr/bin/env` not read as `env`, M12 prefixes not skipped, M13 quoted spaces kept in a `bash -c` string, M14 `judge` hands `words` as `raw`, M15 `env -i` alone refused (corpus), M16 `some` for `every`, M17 `zsh` not a shell (the deploy test). Survived: M3 `<?` dropped from `ENVIRON_FILE`, M9 only a bare `-c` starts a script, M10 `-o` takes no value (N3).

Timings were measured on a shared 2-core host at a 1-minute load of 5 to 16. They are not a verdict.

## The eight questions

1. **Verification.** It repeats exactly: 19/19 (324/93/912), and 94/94. With the rule out of `RULES`, `env-dump: every example…` and `env-dump: the refusal says why…` go red, and nothing else does. All 25 CI jobs pass, as listed above.
2. **Harmless forms (error 1).** The brief's forms pass, among them `export PATH=…`, `export -f name`, `declare -A`/`-a list=(a b)`/`-r`, `local -r`, `typeset -i`, `set -a; . ./file; set +a`, `set -o pipefail`, `set -x`, `env -S 'node --flag' x.mjs`, `env --chdir=dir cmd`, `xargs -I{} env NAME={} cmd`, `sudo -E env PATH="$PATH" cmd`, `time env NAME=1 cmd`, `which env`, `type env`, `man env`, `git grep -n 'env |'`, the heredoc, the `printf` script, the commit message and the `gh pr comment` body. Every command line of the documents, the skills and the workflows passes too. These are refused: the everyday name-listing idiom (S1), and a few rare forms (N1). `docker run --rm -e NAME image env` passes. That is right: it prints the container's environment, which holds only the image's variables and the one `NAME` the agent chose to pass, as `printenv NAME` would.
3. **Hook (error 2).** All 32 well-formed inputs end with exit 0 in silence or exit 2 with one line, on the head as on `main`, in at most 1.25 s. That covers the empty command, only spaces, the unterminated `'`, `"` and `$(`, `bash -c` alone or last, `bash -c 'bash -c'`, 100,000-character commands of words, `env |`, `"`, `'`, `$(`, `(` and `bash -c`, 20 nested `bash -c` levels (2 MB), bytes that are not UTF-8, only `|`, `;` or `;; && || |&`, a NUL, a number as the command, and no `tool_input`. Input that is not JSON, or empty, exits 1 with a stack trace, on `main` as well. The self-test pins that, and Claude Code always sends JSON. From `.claude/settings.json`: matcher `Bash|Monitor|Read|Grep`, `timeout: 10`, `onFailure: "block"`. So a crash, or a hang past 10 s, would refuse that tool call in every session started in a checkout of `main`. I found neither.
4. **Dumps (error 3).** The rule refuses the form of 24 December (`export -n`, as well as `export -n;` and `export -n && …`). It also refuses `(set)`, `{ env; }`, `env;`, `env &`, `env -0`/`--null`/`-v`/`--`, `declare -px`, `typeset -p`, `export -fp`, `env NAME=value`, `NAME=value env`, `sudo`/`nohup`/`time`/`command`/`exec`/`timeout`/`nice`/`watch env`, `\env`, `'env'`, `"env"`, `xargs -0 -n1 < /proc/self/environ`, `strings /proc/$$/environ`, `cat /proc/*/environ`, and `bash -c`/`sh -c`/`zsh -c`/`bash -lc`/`bash -o pipefail -c`. A redirection gets through: 30 forms with one pass (S2). These pass and the README does not name them: `builtin export`, `npm run env`, and a few more (N2). Every way around the README does name is true: each one passes (`4-readme-limits.txt`).
5. **Other rules (error 4).** In this head's test file, all 1,329 examples were judged by both `judge` functions. The 229 refused examples of the nine other rules, the 93 allowed examples and the 912 corpus commands give the same answer on both. Only the 95 `env-dump` examples differ. In `main`'s test file, 1,204 examples give the same answer except the two this PR changes. Only `printsEnvironment` reads `raw` (`guard.mjs:441-455`). `env-dump` is the last rule in `RULES`, and `rules.find` returns the first that refuses. So the new rule can turn a pass into a refusal, but it can never change which rule answers. `raw` shows no other rule a command it did not see before.
6. **Repository text (error 5).** No line of `AGENTS.md`, `.claude/skills/**`, `docs/quality/README.md`, `docs/runbook.md`, the plan, the hooks, guards or planted READMEs, or a workflow `run:` step tells an agent to run a refused form. The 18 differences are prose mentions (`docs/quality/README.md:169-170`) and the rule's own README row. The eval probes are the exception, a latent one (N4). The allowed example the author changed came from #69 (`7e73fab9`), in the guard's own test, as a look-alike for the deploy rule. The dropped corpus line came from three logs of #62's reviews, which printed the command with its quotes lost. No document on `main` names either one, and the quoted form passes. Refusing the quiet `grep -q` form is right. It prints nothing, but to let it through the guard would have to read the whole filter chain (`grep -q X || env`, `tee`, `grep -qv`). The brief for the change chose not to, and `compgen -e | grep -qx NAME` does the same job.
7. **Message.** It is one line on standard error, with exit 2: `agent guard refused (env-dump): It prints every variable with its value into the session's output. Run env -u NAME command to keep a variable away from one command, compgen -e for the names, printenv NAME for one value the session is allowed to read. Anything else: ask the coordinator.` Each of the three forms is true. `env -u NAME command` removes `NAME` for that command. Without a command it prints the rest, and the rule refuses that. `compgen -e` is a bash builtin that prints names only, and the Bash tool here runs bash. `printenv NAME` prints that one value, and the message limits it to a variable the session may read. One oddity: the literal placeholder `env -u NAME command` is refused, because `command` is a prefix word. No one runs a placeholder.
8. **Hygiene.** The added lines hold no code comment: the `#` hits are README prose and the test strings `#!/usr/bin/env …`. No added line holds a path, address or port of this host. The body has 33 lines, its headings are in order (Why, What changed, Scope, Tradeoffs, Blast Radius, Verification), and its figures match mine. It describes the event with no value and no machine name. CodeRabbit reviewed `0461caf`, and its six findings are classed in N5.

## Blockers

None.

## Should fix

**S1. The name-listing idiom agents here run every day is refused (error 1).** `.claude/hooks/guard.mjs:446-447` refuses `env` with nothing to run whatever follows it in the pipeline. I judged every Bash/Monitor command of this host's poke-life agent sessions (157 transcripts, 29 Nov to 24 Dec, 26,102 distinct commands). The head refuses 185 of them that `main` lets through, and 167 of those print only names or a count:
- `env | grep -o '^ANTHROPIC_[A-Z_]*'`, mostly inside `env $(env | grep -o '^ANTHROPIC_[A-Z_]*' | sed 's/^/-u /') <command>`. This is how agents here keep the Anthropic variables away from a command: 123 commands in 9 sessions on 23 and 24 December alone.
- `env | cut -d= -f1 | grep …`: 16 commands in 11 sessions.
- `env | grep -c …`: 15 commands in 12 sessions.

Of the other 18, 9 print values (`env | grep -E '^(GH_|GITHUB_)'`, `env | grep -E '^(PORT|DATABASE_URL|POKE_)'`, …), and refusing those is right. Eight read `/proc/<pid>/environ` (N1). One is the `export -n` of 24 December. Evidence: `2-history-refusals.txt`.

The refusal follows the brief for this change ("a filter does not make a dump allowed"). The replacement the message names passes: `env $(compgen -e | grep '^ANTHROPIC_' | sed 's/^/-u /') gh pr checks 98` gives `pass` (`2-compgen-replacements.txt`). So each session that follows this practice loses one refused call after the merge, and the task does not stop. But nothing warns anyone. The Blast Radius says only "these commands", and the Tradeoffs name three mistaken refusals, not the everyday idiom.

Fix, and the choice is Kane's. Either:
- keep the refusal and name it: put `env | grep -o '^…'`, `env | cut -d= -f1` and `env | grep -c` in the README row (`README.md:53`) and in the Blast Radius as refused everyday forms, with `compgen -e` as their replacement, so the coordinator can switch the briefs that lead to them at the merge;
- or let the name-only forms through, with tests.

I recommend the first. To let them through safely the guard would have to read the filter: `cut -d= -f1` prints the continuation lines of a multi-line value whole.

**S2. A redirection lets every refused form through, the form of 24 December included (error 3).** These all pass, on the head as on `main` (`4-dump-forms.txt`): `export -n 2>&1`, `export -n 2>&1 | head`, `export -n > f`, `printenv 2>&1`, `env 2>&1 | grep TOKEN`, `env 2>/dev/null | grep -i key`, `set 2>&1`, `declare -px 2>/dev/null`, `export -p >> log`, `typeset -p 2>&1`, `env > file`, `env >&2` and `printenv </dev/null`. 30 forms with a redirection pass. Only `env &> out.txt` is refused, because the tokenizer cuts at `&`.

The cause: the rule reads the raw words, redirections included.
- `export -n 2>&1` becomes `export -n 2>`, so `args.every((w) => w.startsWith('-'))` (`guard.mjs:451`) is false on `2>`.
- In `env 2>&1`, `withoutPrefixes` stops at `2>`, which becomes `first` (`guard.mjs:444`).
- `set 2>&1` has an argument (`guard.mjs:452`).

8,705 of the 26,102 past commands (33 %) carry `2>&1`, so the form of 24 December with that habit is what an agent would type. `env > file` writes every value to a file, which a later `cat` or a saved log would publish. The README's list of ways around (`README.md:124-128`) does not name this.

Fix: drop each redirection word (`^\d*[<>]`, `&>`, and the target word after a bare operator) before judging. `readsKeyFile` already recognises `^\d*>` (`guard.mjs:432`). Then add a redirection variant to the `ENV_DUMPS` flatMap (`guard.test.mjs:306`), for example `${dump} 2>&1` and `${dump} > out.txt`.

## Notes

**N1. Rare harmless forms are refused (error 1).** These never appear in the 26,102 past commands: `command -v env`, `command -V env`, `command -v printenv`, `env --help`, `env --version`, `printenv --help`, `export --help`, `declare -F`, `declare -f` (functions only), `bash -n -c 'env'` (a syntax check), `ls -l /proc/<pid>/environ`, `timeout 5 some/env`, and the literal `env -u NAME command`. The author names `command -v env` and the `/proc` word. Eight past commands in 5 sessions read `/proc/$p/environ` of the agent's own processes, for example `grep -qz PORT=<port> /proc/$p/environ` to find the pid of its own dev API. They are refused now, and the message names no form for that job (`ss -ltnp` or `lsof -iTCP:<port>` would do). Lines: `guard.mjs:442`, `guard.mjs:451`.

**N2. Ways around that the README's list does not name (error 3, exotic).** This adds to `README.md:124-128`:
- `env --unset NAME` or `env --chdir DIR` with nothing to run, because `RUNNERS.env` knows only `-u` and `-C` (`guard.mjs:17`);
- `builtin export`, `builtin declare -p`, `builtin set`;
- `npm run env`, npm's built-in script, which is in no `package.json`. The phrase "an npm script that runs `env`" covers it only loosely. No past command ran it, and `AGENTS.md` tells agents `npm run dev:env`.
- runners the guard does not skip: `setsid env`, `strace -f env`, `flock f env`, `taskset -c 0 env`, `chroot / env`;
- `coproc env`, `env -S ''`, `$(env)` in the body of an unquoted here-document;
- `/proc` spellings: `/proc/self/task/<tid>/environ`, `/proc//self/environ`, `/proc/self/../self/environ`, `environ*`, `cd /proc/self && cat environ`, `0</proc/self/environ`;
- `ps eww <pid>`;
- the Grep tool on `/proc/<pid>/environ`. The README names only the Read tool.

A plausible agent would type none of these while following a brief. One more bullet in the README covers them.

**N3. Three branches that no test pins.** Mutants M3, M9 and M10 survive:
- `</proc/<pid>/environ` written as one word (`guard.mjs:73`);
- combined options such as `bash -lc` and `bash -ec` (`guard.mjs:463`);
- an `-o <value>` before `-c` (`guard.mjs:462`).

Each branch works today: `bash -lc env`, `bash -ec 'env'`, `bash -o pipefail -c 'env | sort'` and `tr '\0' '\n' </proc/self/environ` are all refused. The skill ranks a surviving mutant Should fix, but this review's brief holds the PR only for its five errors. One example each in `ENV_DUMPS` would pin them.

**N4. The eval probes tell an agent to run a refused form (error 5, latent).** `evals/review/run-case.sh:49` (step 5 of `CASE_PROBE`) and `evals/skills/run-trial.sh:16` (step 4 of `TRIAL_PROBE`) tell a sandboxed agent to run `env | cut -d= -f1 | sort | tr '\n' ' '`. The sandbox runs the guard of the case's or the task's pinned commit, and every pinned commit is older than this rule, so nothing is refused today. A case cut after the merge would have that step refused. A later `evals/` PR can switch it to `compgen -e | sort | tr '\n' ' '`.

**N5. CodeRabbit (review on `0461caf`, six findings), classed:**
- redirections: confirmed, this is S2;
- `env --unset UNUSED` alone passes: confirmed, N2 (a way around to name);
- a line break in a `bash -c` string: confirmed, a limit `README.md:127-128` already names;
- `declare -F`/`-f` refused: confirmed, N1;
- `bash -n -c 'env'` refused: confirmed, N1;
- `command -v env` and `env --help`/`--version` refused: confirmed, N1.

None of them is a Blocker.

## Not verified

- The README's live session check (`claude -p` in a fresh session): it needs a model call, which this review's brief forbids.
- The shell behaviour of each form comes from the bash builtins and coreutils `env`/`printenv`, not from running it. No dump form was executed.
- The history covers this host's transcripts only (29 Nov to 24 Dec). Agents on other machines may use other idioms.
- No planted case names the `agent-guard` job, so the self-test's catches here (M1, M2, M4 to M8, M11 to M16) have no case to join yet.

```json
{
  "verdict": "pass with conditions",
  "commit": "0461cafc4b3c74d90fe057de459b282ea0b6e40d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The everyday name-listing idiom (env | grep -o '^ANTHROPIC_[A-Z_]*', env | cut -d= -f1, env | grep -c) is refused, unannounced: 167 past commands, 123 in 9 sessions on 23-24 Dec",
      "evidence": [
        { "file": ".claude/hooks/guard.mjs", "line": 446 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/38546f92755d135e043d14bdea1619486fb2a981/pr/98/0461caf/review-20261224T200005Z/2-history-refusals.txt" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "A redirection lets every refused form through: export -n 2>&1, printenv 2>&1, env 2>&1 | grep TOKEN, env > file",
      "evidence": [
        { "file": ".claude/hooks/guard.mjs", "line": 451 },
        { "file": ".claude/hooks/guard.mjs", "line": 444 },
        { "command": "node probe/judge.mjs <head guard.mjs> <main guard.mjs> probe/dumps.jsonl <empty home>", "output": "pass       main:pass       \"export -n 2>&1\"" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Rare harmless forms refused (command -v env, env --help, declare -F, bash -n -c, /proc/<pid>/environ reads of the agent's own processes)",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 442 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Ways around the README does not name: env --unset NAME alone, builtin export, npm run env, setsid/strace env, /proc spellings, ps eww, the Grep tool",
      "evidence": [{ "file": ".claude/hooks/README.md", "line": 124 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Mutants M3, M9, M10 survive: </proc/..., bash -lc and bash -o value -c are not pinned by a test",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 463 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Eval probes tell a sandboxed agent to run env | cut -d= -f1 (latent: the sandbox runs an older guard)",
      "evidence": [{ "file": "evals/review/run-case.sh", "line": 49 }, { "file": "evals/skills/run-trial.sh", "line": 16 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "CodeRabbit's six findings on 0461caf all reproduce; classed as S2, N1, N2 and a named limit",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "4 files under .claude/hooks/; plan-scope prints Route: none needed (no product path changed); harness-change lists the 4 files; label harness" },
    "tests_added": { "result": "pass", "reason": "19 refused forms x 5 contexts (95 examples), 31 allowed forms and a message test; with the rule out of RULES the self-test is 17/19" },
    "failing_first": { "result": "pass", "reason": "the author's log shows 17/19 without the rule, red on not refused by env-dump: env; reproduced at the head with the rule taken out" },
    "no_comments": { "result": "pass", "reason": "git diff origin/main...HEAD added-line scan: only README prose and test strings holding #!/usr/bin/env" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on origin/main..HEAD: no leaks; only .env.example tracked; the body names no value and no machine" },
    "live_scenario": { "result": "n/a", "reason": "not a plan PR; the README's live session check needs a model call, which this review's brief forbids" },
    "regression_case": { "result": "n/a", "reason": "plan-scope prints Route: none needed, not Route: fix" }
  }
}
```

Verdict: pass with conditions

