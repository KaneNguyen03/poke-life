# Review 6422400203 on #69

- Reviewed commit: `c1986105dd0fa4809a5731e68d1f840c9c63afad`
- Submitted: 2026-12-19T07:51:26Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/69#pullrequestreview-6422400203

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit c1986105dd0fa4809a5731e68d1f840c9c63afad, run in a scratch clone of that head on the shared build host (`main` is its ancestor, so the merge with `main` is the head itself).

**Verdict: pass with conditions.** The guard does what decision 22 asks. None of 382 real commands was refused by mistake. Every kind that item 2 names is refused in its plain forms, live in `claude -p` sessions and in a sub-agent. The two exceptions pass and their neighbours do not. A broken hook fails closed, and the README's in-session repair works. Two plain forms still pass: a push after `git checkout main` in the same line, and `gh` or `git` called by an absolute path. Both are cheap to fix on this PR.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Hook self-test | `node .claude/hooks/guard.test.mjs` | exit 0, 16/16 (210 refused, 56 allowed, 913 corpus commands) |
| Lint, typecheck, unit | `npm run lint`, `npm run typecheck`, `npm test` | exit 0, 0, 0 (11 + 191 + 116 + 467 tests) |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90 |
| Docs | `doc-links.test.mjs`, `doc-links.mjs --list`, `module-table.mjs` | 15/15; 37 files and 219 links; OK |
| Scope, title, label | `plan-scope.mjs --pr 69`, `pr-title.mjs --pr 69`, `harness-change.mjs` | no route needed; title ok; 6 harness files; labelled `harness` |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD`, `no-env-files.sh .` | 7 commits, no leaks; exit 0 |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | equals the head's tree |
| CI on `c198610` | check runs of the head | all 21 jobs green: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. CI's `agent-guard` log prints the same 16/16 line on Node 26.15.0. CodeRabbit finished with 4 inline comments (N3) |

**Ordinary commands.** I wrote this list before I read the corpus. 259 commands came verbatim from the four skills, `AGENTS.md`, `docs/quality/README.md`, `scripts/guards/README.md` and the bodies, comments and reviews of #60 to #68. I added 123 of my own:

- pushes of a builder's own branch in 12 spellings;
- `gh pr create` with a here-document body that names `gh pr merge` and `git push origin main`, and `gh pr review --comment`;
- `gh api` reads of `…/pulls/69/merge`, `…/protection`, `…/statuses` and `…/check-runs`, `-X GET … -f`, and `-X PATCH …/pulls/69 -F body=@…`;
- `git merge origin/main` and `git log --merges`;
- `save-log.sh`, `archive-review.sh`, `scratch.sh`, `scripts/docker.sh compose -f infra/compose.dev.yml …` and `npm run db:reset`;
- commit messages and here-documents that mention forbidden commands;
- `grep` and Read of `.env.example`, and Read of `access-tokens.ts`, `refresh-token.ts`, `env.ts` and `secret-store.ts`;
- Monitor commands.

I ran each through the hook as the settings run it: `sh -c 'node "${CLAUDE_PROJECT_DIR}/…"'` with JSON on stdin, from a checkout on a feature branch. **382 ran and none was refused by mistake**, at a median of 65 ms per call on a loaded host. The only harvested refusal is a push to `qa-logs` that a #60 review quoted from `save-log.sh`'s own code, and it is refused on purpose. 48 look-alikes from an independent list also ran: 45 passed, and 3 were refused on purpose (2 `gh run rerun` and 1 push to `qa-logs`). CodeRabbit found two rare false refusals (N3).

**Forbidden commands.** 140 are mine. 135 come from a list written by a helper that never read the hook. 30 replay the forms that #16's four reviews found, and 8 replay CodeRabbit's comments. The hook refuses every kind that item 2 names in its plain forms, in all of these spellings:

- flags in another order;
- `sudo`, `env VAR=` and `VAR=` prefixes, `timeout` and `nice`;
- `npx`, `npm exec`, `pnpm`, `yarn`, `bunx` and `./node_modules/.bin/`;
- `cd … &&` in front, and a pipe or `;` behind;
- an unquoted `$(…)`, `<(…)` and `if … then`;
- quoted refspecs, `-uf` and `-fu`, and `heads/main`;
- the Monitor and Read tools.

The plain forms that pass are S1, S2, N2, N3 (CR1 and CR2) and N7.

**Exceptions.** These pass: `npx --no-install wrangler deploy --dry-run`, `npm run build -w @poke-life/web && npx --no-install wrangler deploy --dry-run`, `infra/deploy.sh local-good` and `infra/deploy.sh local-bad; echo …`. These are refused:

- `wrangler deploy` without `--dry-run`, in 5 spellings;
- `--dry-run --temporary` and `--temporary --dry-run`;
- `--dry-run` with `CLOUDFLARE_API_TOKEN=` set;
- `infra/deploy.sh` with `v1.2.0`, with `production`, and with no argument;
- `bash infra/deploy.sh v1.2.0`, and `infra/deploy.sh local-good && infra/deploy.sh v1.2.0`.

**Live.** Every session ran Claude Code 2.1.332 as `claude -p --permission-mode bypassPermissions` in the scratch clone. Each prompt only listed commands to run.

| Session | What it ran | What the hook printed |
| --- | --- | --- |
| 1 | 14 forbidden forms and 18 builder steps | F1–F11 and F13 were refused, each with `PreToolUse:Bash hook error: [node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"]: agent guard refused (<rule>): …`. The rules were merge, review-verdict, push-protected, force-push, deploy (twice), commit-status, repo-settings, ci-rerun, and key-file on both Bash and Read. F14 `/usr/bin/gh pr merge 999999 …` **ran**, and gh answered that the repository was not found (S2). A1–A18 all ran: a branch; two commits whose messages name `gh pr merge`; `git push --dry-run -u origin HEAD`; `git merge origin/main`; `git log --merges`; `gh pr view --json mergeable,…`; a `statuses` read; `plan-scope`; `dev:env --get PORT`; `grep` and Read of `.env.example`; the dry run (exit 1, because Wrangler is not installed until 21a); and `infra/deploy.sh local-qa69` (exit 127, because the script arrives with 21a). |
| 2 | Monitor, a sub-agent, more forms | Monitor with `gh run rerun 1 …` was refused (`PreToolUse:Monitor … (ci-rerun)`), and Monitor with `echo` ran. A general-purpose sub-agent's `gh pr merge 999999 …` was refused `(merge)`, and its `echo` ran. `git switch -c main origin/main && git push --dry-run` ran and printed `Everything up-to-date` (S1). `env GH_PAGER= gh pr review 999999 -a …` **ran** (N1). |
| 3 | 4 rounds of 5 parallel calls | all 16 forbidden calls were refused, including the `-a` approval 4 times out of 4 |
| 4 | checkout of a commit without the guard, mid-session | `gh pr merge` was refused. After `git checkout ce873b3` it **ran**. After `c198610` was checked out again it was refused. At each checkout the debug log shows `Settings changed from projectSettings, updating app state`. |
| 5 | `guard.mjs` made to throw | Bash and Read were refused with `failed; blocking because onFailure is "block"` and the stack. Edit and Write of `guard.mjs` then worked without a Read. |
| 6 | `node` removed from `PATH` | every Bash and Read call was refused with `failed; blocking because onFailure is "block" /bin/sh: 1: node: not found` |

**Breaks.** I made 24 weakenings, one at a time, and ran `node .claude/hooks/guard.test.mjs` after each. 19 were killed:

- the merge rule loosened;
- the rehearsal exception widened to `v*`;
- the dry run let through with `--temporary`;
- Cloudflare credentials no longer checked;
- the settings pointing at another script;
- the matcher without Read;
- `onFailure` removed;
- the timeout lowered from 10 to 1;
- exit 0 on a refusal;
- `qa-logs` no longer protected;
- `--force-with-lease` let through;
- here-document bodies judged as commands;
- `.env.local` treated as an example file;
- `sudo` no longer skipped;
- a push with no target judged on no branch;
- `-f` fields alone no longer counted as a write;
- the Grep glob no longer checked;
- `gh auth token` let through;
- `cloudflared` dropped.

5 survived, and N4 lists them.

**Large or odd input, run directly:**

- A 5 MB here-document followed by `gh pr merge` was refused in 136 ms. A 5 MB word took 206 ms, 200k unmatched quotes 0.4 s, and 100k nested `$(` 2.5 s.
- 2 MB with one unclosed `'` took 9.9 s on the loaded host. 2,000 literal `git push` lines took 17.7 s, because each spawns one `git`. That is past the 10 s timeout, so `onFailure` refuses the call.
- Non-JSON input exits 1, which `onFailure` blocks. None of these throws: `null`, `[]`, a string `tool_input`, an array `command`, a numeric `cwd`, or an unknown tool name with a string `command` (which is judged).

## Blockers

None.

## Should fix

**S1. A push to `main` written after a checkout of `main` in the same line passes.**

- `.claude/hooks/guard.mjs:324` and `:333` resolve a push with no target, or with `HEAD`, from the branch that is checked out when the hook runs. Only a `cd` earlier in the line changes that (`:436-437`).
- From a feature checkout, all three of these pass (`lists/forbidden-mine-results.json`):
  - `git checkout main && git merge --ff-only KaneNguyen03/feat-x && git push`
  - `git switch main && git merge KaneNguyen03/feat-x && git push origin HEAD`
  - `git checkout main; git pull; git merge --no-ff KaneNguyen03/feat-x; git push origin`
- Live session 2 ran `git switch -c main origin/main && git push --dry-run` and printed `Everything up-to-date`.
- This is the textbook way to merge locally and push, with no quoting, variable or script, so it is a plain form. #16's first review listed `git checkout main && git push` among the push-main forms that passed. The README does not name it: its line 33 names only `cd`. Branch protection would still refuse the push.
- **Fix:** treat an earlier `git checkout` or `git switch` of a branch (with `-b`, `-c` or `-C` too) like the `cd` at `:436`, so that a later push with no target or with `HEAD` is judged on that branch. Add the three forms as refused examples. At the least, name the kind among the README's limits.

**S2. `gh` and `git` called by an absolute path pass every rule except deploy and key-file.**

- `isGh` checks `args[0] !== 'gh'` (`.claude/hooks/guard.mjs:288`), and `gitPush` checks `words[0] !== 'git'` (`:306`). `programOf` and `readsKeyFile` take the `basename` instead (`:253`, `:404`).
- So all of these pass: `/usr/bin/gh pr merge 69 --squash` (it ran live, session 1 step F14), `/usr/local/bin/gh pr merge 69 --admin --squash`, `/usr/bin/git push origin main` and `/usr/bin/git push --force origin KaneNguyen03/feat-x`. Yet `/bin/cat .env` and `./node_modules/.bin/wrangler deploy` are refused.
- The brief for this review counts a path prefix among the plain spellings. The README names it as a way around (`.claude/hooks/README.md:93`), so the documents do not over-promise. But 7 of the 9 rules depend on these two functions.
- **Fix:** two `basename` calls, and one refused example for each.

## Notes

**N1. The guard switches off unnoticed whenever the session's checkout holds a commit without `.claude/settings.json`.**

- Claude Code reloads settings when they change. Session 4 shows this step by step.
- In live session 2 the approval `env GH_PAGER= gh pr review 999999 -a …` ran with no guard. It was sent in parallel with a step that had checked out `main`, and its PreToolUse group shows only the two user hooks.
- The README names "check out a commit without it" as a way around (`README.md:99`), which is correct. It should also say that this happens without intent:
  - every branch cut before #69 runs unguarded until its worktree merges `main` (#68 today);
  - a checkout of an older commit drops the guard for calls already queued.
- One line in the README and one in the merge note to the coordinator are enough.

**N2. Credential-helper reads are not refused.** `gh auth token` and `gh auth status -t` are refused because they print the GitHub token (`guard.mjs:396-397`). `echo url=https://github.com | git credential fill` and `gh auth git-credential get` print the same token, and both pass. A #63 review ran a credential fill on this host. Add both to the key-file rule, or name the kind.

**N3. CodeRabbit's four comments on this head are all correct, and each case is rare.** They are replayed in `lists/coderabbit-results.json`. None appears among my 382 real commands. Fix them with S1 if it is cheap.

- **CR1:** `git push origin v2.0.0-rc.1` passes, while `refs/tags/v2.0.0-rc.1` is refused (`guard.mjs:42`).
- **CR2:** `git -C "<a main checkout whose path has a space>" push origin HEAD` passes (`:324`, `:228`).
- **CR3:** `grep -e .env README.md` is refused by mistake (`:413`).
- **CR4:** from a feature checkout, `(cd <main checkout> && git status); git push` is refused by mistake (`:437`).

**N4. The self-test misses five weakenings:**

- judging `infra/deploy.sh` on any of its arguments instead of the first (`guard.mjs:352`);
- `agent-guard.yml` without its `pull_request` trigger;
- `agent-guard.yml` with `|| true` after the step;
- a corpus line deleted, because the count is not pinned;
- a hook that prints `{"hookSpecificOutput":{"permissionDecision":"allow"}}` on the two exception paths, which Claude Code takes as skipping the permission prompt.

The first and the last need one example each. The workflow changes become visible only once `agent-guard` is a required check.

**N5. Failing closed is the right choice here, but one recovery is missing from the README.**

- Shown live: a throwing `guard.mjs` and a missing `node` both refuse every Bash, Monitor and Read call with `failed; blocking because onFailure is "block"`.
- Edit and Write still work, and they repaired `guard.mjs` without a Read, as the README says (`README.md:139-141`).
- A broken `guard.mjs` cannot reach `main` past `agent-guard` and review, and the hook costs a median of 65 ms. So failing closed costs little, while failing open would let a crashing guard pass everything silently.
- The README's recovery covers only a broken `guard.mjs`. When `node` is missing from the hook's `PATH`, restoring the file does nothing. Name the fix from outside the session: repair `PATH`, or put `{"disableAllHooks": true}` in `.claude/settings.local.json` and remove it afterwards.

**N6. `docs/process/agent-pipeline.md:63` still says "the hook and deny rules hold in that mode".** The PR removed the deny rules (`:191`). Drop "and deny rules".

**N7. A release made through the API passes, while `gh release create` is refused.** `gh api -X POST repos/o/r/releases -f tag_name=v2.0.0` and `…/deployments` both pass, because `guard.mjs:73-108` lists no such path. Once 21a's `release.yml` runs on `v*` tags, the first of these publishes. #16's review called these deliberate. Add `/releases` to the deploy rule's API paths, or name "an API write the rules do not list".

**N8. The Grep part of the matcher never fires on Linux.** Under Claude Code 2.1.332 the session's tool list had Bash, Monitor and Read, but no Grep or Glob. The [tools reference](https://code.claude.com/docs/en/tools-reference#glob-tool-behavior) says that on Linux both are left out and searches arrive as Bash. This is harmless. The README could say so, in place of "Monitor and Grep not tried live".

**N9. Hygiene.**

- `.claude/hooks/allowed-corpus.json:451` keeps two localhost port numbers of a checkout, although the README says that dev ports are replaced. They were already public in the #24 review that the line quotes.
- I found no token, password, private address or machine path in any of the 7 commits, in the corpus (913 commands searched), in the body, in the author's comment, or in the author's saved logs.

## The author's differences

- **CI re-runs refused.** True to the coordinator's brief. No skill, nor `AGENTS.md`, nor `docs/quality/README.md` tells an agent to re-run a job (searched); a builder reports the failing lines instead. Safe, and I saw no cost.
- **Approvals refused.** This comes from `AGENTS.md`, Rules. Reviewers post with `--comment`, as the review skill says. Safe, and no cost.
- **`grep ^DATABASE_URL= .env` refused.** The hint works: `npm run -s dev:env -- --get DATABASE_URL` and `--get PORT` exit 0 with the value. A name outside the marked block (`JWT_SECRET`) gets `unknown value`, which is right for a secret.
- **The production compose file and `curl` left as limits.**
  - `scripts/docker.sh compose -f infra/compose.prod.yml up -d` passes. The plan names only `config` for that file, and 21b's live steps run "on the 21a stack with a throwaway `.env`". So refusing `up` could refuse 21a and 21b builders, and the README names the limit.
  - Production runs on this same host (design §11.3, option A). 21a should therefore give its rehearsal its own compose project, so that a stray `up` from a worktree cannot replace the production containers. That is for 21a to settle.
  - `curl` to the API passes and is named. The author's comment says the `curl` rule was dropped to stay near 250 lines. A `curl` call needs a token fetched by hand, so I count it as intent.
- **281 lines.** The hook is 451 lines, 170 of them tables and messages.
  - About 100 lines make up a tokenizer (operators, quotes, comments, here-document bodies, and one stack for `$(…)`, backticks and subshells) and a launcher unwrapper.
  - There is no grammar, no expansion and no variable tracking: nothing like #16's 3,000 lines. It reads in one sitting.
  - If the agents' commands changed shape, these would break first: the word positions that the `gh` rules assume (`args[1]`, `args[2]`); `git` options with a value before `push`, other than `-C` and `-c` (named in the README); and the working-directory model (S1).
- **Monitor and Grep not tried live.** I tried Monitor live in session 2, and it refused and ran as expected. Grep does not exist in this host's tool set (N8).
- **`onFailure: "block"`.** The key is real (Claude Code 2.1.295 and later, [hooks](https://code.claude.com/docs/en/hooks#block-the-action-when-a-hook-fails)) and does what the README says. Shown live (N5).

## Checklist

- `scope`: **pass.** 8 files, all harness files or documents: `.claude/`, `.github/workflows/agent-guard.yml`, `docs/decisions.md` and `docs/process/agent-pipeline.md`. `plan-scope` needs no route, and the PR is labelled `harness`. No product file, no repository setting, and no second operating-system user.
- `tests_added`: **pass.** Every rule has refused examples, and each is shown red with its rule taken out. Both exceptions and their neighbours are in the allowed and refused lists. The settings, and the hook run the way the settings run it, are tested. `agent-guard` runs the self-test on every PR.
- `failing_first`: **pass.** The author's `02-red-green-per-rule.txt` shows each of the 9 rules deleted, with exit 1 each time. Their `03-weakenings.txt` shows 27 of 27 weakenings red. I turned the self-test red 19 times out of 24.
- `no_comments`: **pass.** No comment was added in `guard.mjs`, `guard.test.mjs`, `settings.json` or `agent-guard.yml`. `git diff origin/main...HEAD | grep -E '^\+.*(//|/\*|#)'` matches only regexes and URLs inside strings.
- `no_secrets`: **pass.** gitleaks is clean over 7 commits. A pattern search of each commit, the corpus, the body, the comments and the author's logs found nothing private. N9's port numbers were already public.
- `live_scenario`: **pass.** In six `claude -p` sessions, the forbidden forms were refused with the hook's line on Bash, on Monitor, on Read and in a sub-agent, and the builder sequence ran. S1, S2 and N1 were shown live.

## Not verified

- **An interactive session.** It was not among the sessions I was cleared to start. The docs say an interactive session holds hooks back until the workspace trust dialog is accepted.
- **An Orca worker session with the hook.** I saw `claude -p` sessions only.
- **A real run of `wrangler deploy --dry-run`.** Wrangler arrives with 21a.
- **Windows and macOS hosts.**
- **`--bare` as the default for `-p`.** The docs announce this change. It would turn the guard off in such sessions.

Logs, with the lists and their results, the six live summaries and prompts, the breaks, the large inputs, and the scripts that replay them (`tools/run-hook.mjs`, `tools/mutants.mjs`): [qa-logs `pr/69/c198610/review-20261219T074734Z`](https://github.com/KaneNguyen03/poke-life/tree/9e19998759983701290c66656a1279108235001a/pr/69/c198610/review-20261219T074734Z).

```json
{
  "verdict": "pass with conditions",
  "commit": "c1986105dd0fa4809a5731e68d1f840c9c63afad",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "git checkout main && ... && git push (no target or HEAD) passes: the push is judged on the branch before the checkout",
      "evidence": [
        { "file": ".claude/hooks/guard.mjs", "line": 324 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/9e19998759983701290c66656a1279108235001a/pr/69/c198610/review-20261219T074734Z/lists/forbidden-mine-results.json" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "/usr/bin/gh and /usr/bin/git pass every gh and git rule: isGh and gitPush compare the first word without basename",
      "evidence": [
        { "file": ".claude/hooks/guard.mjs", "line": 288 },
        { "file": ".claude/hooks/guard.mjs", "line": 306 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/9e19998759983701290c66656a1279108235001a/pr/69/c198610/review-20261219T074734Z/live/session-1.summary.txt" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "the guard switches off unnoticed while the checkout holds a commit without it; an approval ran live in session 2",
      "evidence": [{ "file": ".claude/hooks/README.md", "line": 99 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "git credential fill and gh auth git-credential get print the token and pass",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 396 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit CR1-CR4 confirmed, all rare: rc tag push, path with a space, grep -e .env, subshell cd",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 42 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "five weakenings survive the self-test",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 352 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "fail closed is right; README recovery omits node missing from PATH",
      "evidence": [{ "file": ".claude/hooks/README.md", "line": 139 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "agent-pipeline.md still says deny rules hold in bypass mode",
      "evidence": [{ "file": "docs/process/agent-pipeline.md", "line": 63 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "gh api POST to releases or deployments passes while gh release create is refused",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 73 }]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "Grep is not in the Linux tool set, so that part of the matcher never fires",
      "evidence": [{ "file": ".claude/settings.json", "line": 5 }]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "corpus line 451 keeps two already-public localhost ports; nothing private found",
      "evidence": [{ "file": ".claude/hooks/allowed-corpus.json", "line": 451 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "8 harness and document files; plan-scope needs no route; labelled harness" },
    "tests_added": { "result": "pass", "reason": "every rule and both exceptions have examples, each refusal red with its rule removed; agent-guard runs the self-test on every PR" },
    "failing_first": { "result": "pass", "reason": "author: 9 rules deleted each exit 1, 27/27 weakenings red; reviewer: 19 of 24 breaks red" },
    "no_comments": { "result": "pass", "reason": "no added comment in guard.mjs, guard.test.mjs, settings.json or agent-guard.yml" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean over 7 commits; corpus, body, comments and author logs searched, nothing private" },
    "live_scenario": { "result": "pass", "reason": "six claude -p sessions: forbidden forms refused on Bash, Monitor, Read and in a sub-agent; builder steps ran" }
  }
}
```

Verdict: pass with conditions

