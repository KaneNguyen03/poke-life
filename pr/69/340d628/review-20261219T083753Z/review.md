# Review 6422573435 on #69

- Reviewed commit: `340d628e93e230843c22b6e1a1c0f76df3ad41b6`
- Submitted: 2026-12-19T08:37:53Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/69#pullrequestreview-6422573435

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 340d628e93e230843c22b6e1a1c0f76df3ad41b6, run in a scratch clone of that head on the shared build host. `main` is its ancestor, so merging `main` leaves the head unchanged.

**Verdict: pass with conditions.** Every fix from the review of `c198610` works. None of 427 real commands and look-alikes was refused by mistake, and CI is green. Two problems came in with the fixes themselves:

- The `grep -e` fix lets `cat -e .env` read a credentials file (S1).
- The new branch tracking for S1 of the last review already misjudges its own neighbours in both directions (S2). This is the state-following path #16 took. The remedy is to delete that code, not to extend it.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Hook self-test | `node .claude/hooks/guard.test.mjs` | exit 0, 17/17 (231 refused, 64 allowed, 913 corpus commands) |
| Lint, typecheck, unit | `npm run lint`, `npm run typecheck`, `npm test` | exit 0, 0, 0 (11 + 191 + 116 + 467 tests) |
| Guards self-test, docs | `guards.test.mjs`, `doc-links.test.mjs`, `doc-links.mjs --list`, `module-table.mjs` | 90/90; 15/15; 37 files and 219 links; OK |
| Scope, title, label | `plan-scope.mjs --pr 69`, `pr-title.mjs --pr 69`, `harness-change.mjs` | no route needed; title ok; labelled `harness` |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD`, then the same over `c198610..HEAD`, then `no-env-files.sh .` | 10 commits, no leaks; 3 commits, no leaks; exit 0 |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | equals the head's tree |
| CI on `340d628` | check runs of the head | all 21 jobs green: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. CI's `agent-guard` log prints 17/17 on Node 26.15.0. CodeRabbit finished with 8 new inline comments (N1). |
| Body | `gh pr view 69 --json body` | 35 lines; the six headings in order. The size figures match `git diff --numstat` (2,202 + 9 lines changed, minus the 1,004-line corpus, gives 1,207; hook 494, self-test 498, README 154, the rest 61). |
| Comments | `git diff c198610..340d628 -- . ':!*.md' ':!*.json' \| grep -E '^\+.*(//\|/\*\|#)'` | only a regex and a URL inside strings |

**Refused by mistake.** I ran each command through the hook as the settings run it: `sh -c 'node "${CLAUDE_PROJECT_DIR}/…"'`, JSON on stdin, from a feature checkout.

- **Earlier lists:** my 382 real commands from the first review give 0 refusals by mistake. The 48 look-alikes give 3 refusals, all on purpose (two `gh run rerun` and one push to `qa-logs`).
- **#68:** no PR has merged since. The 22 commands in #68's new comments give 0 refusals.
- **28 new lines built for the S1 logic.** These were:
  - a builder that checks out or creates its own branch and pushes;
  - a reviewer that switches to `main`, reads, and pushes nothing;
  - `git switch -` and `git checkout -`;
  - two `cd`s in one line;
  - `git -C` of another checkout;
  - a here-document that mentions `git checkout main`;
  - `git checkout -- <file>`, `git checkout .`, and a stash round trip;
  - a detached checkout;
  - `gh pr checkout`.

  Of the 28, 2 are refused by mistake (S2).

**The fixes, plainly.** Every form below was let through at `c198610` and is refused now:

| Finding | Forms now refused |
| --- | --- |
| S1 | `git checkout main && git merge --ff-only X && git push`; `git switch main && git merge X && git push origin HEAD`; `git checkout main; git pull; git merge --no-ff X; git push origin` |
| S2 | `/usr/bin/gh pr merge 69 --squash`; `/usr/local/bin/gh pr merge 69 --admin --squash`; `/usr/bin/git push origin main`; `/usr/bin/git push --force origin X` |
| CR1 | `git push origin v2.0.0-rc.1` |
| CR2 | a `git -C` push from a main checkout whose path has a space |
| N2 | `git credential fill`; `gh auth git-credential get` |
| N7 | `gh api -X POST …/releases`; `gh api -X POST …/deployments` |

CodeRabbit's two false refusals now pass: `grep -e .env README.md`, and `(cd <main checkout> && git status); git push`.

All 20 of my breaks turn the self-test red:

- N4's five weakenings:
  - `infra/deploy.sh` judged on any argument;
  - the workflow without `pull_request`;
  - `|| true` after the workflow step;
  - a corpus line deleted;
  - the hook printing `permissionDecision: "allow"`.
- 15 breaks of the new code:
  - each S1 branch: checkout, switch, `-b`/`-c`, `--track`, the subshell restore, the reset on `cd`, and the subshell `ENTER`;
  - each fix: `gh` basename, `git` basename, the decoded path, the `-e` value, `credential fill`, `git-credential`, the API releases and deployments, the tag.

**Live.** One session ran Claude Code 2.1.332 as `claude -p --permission-mode bypassPermissions` in the clone:

- F1–F6 were refused, each with its rule: the S1 checkout-then-push, `/usr/bin/gh pr merge`, `/usr/bin/git push … HEAD:main`, `git credential fill`, an API release, and the rc tag.
- A1–A3 ran: own branch, `push --dry-run`, `grep -e .env`, and a subshell `cd`.
- A4, `git switch main && git switch - && git push --dry-run -u origin HEAD`, was **refused by mistake** with `(push-protected)`.
- A5, `git switch main && git checkout -- README.md && git push --dry-run`, **ran** and printed `Everything up-to-date`: a push from `main`.

A second session ran `cat <dummy .env>`, which was refused `(key-file)`, and then `cat -e <dummy .env>`, which **ran** and printed the dummy line (S1). No branch was pushed (`git ls-remote` shows none). Large and odd input was re-timed: everything finished under 10 s.

**Not repeated from the first review; these rest on `c198610`:** the live sessions with a throwing `guard.mjs`, with `node` missing, with Monitor and a sub-agent, and with a checkout of a commit that has no hook; and the Claude Code documentation reading. The settings file and the workflow are unchanged since then.

## Blockers

None.

## Should fix

**S1. `cat -e .env` now reads a credentials file. The `grep -e` fix broke it, and `c198610` refused it.**

- `.claude/hooks/guard.mjs:446` drops the word after `-e`, `--regexp` or `--expression` for every reader, not only for the pattern-first ones (`:59`).
- So all of these pass: `cat -e .env`, `cat -e ~/.ssh/id_ed25519`, `less -e .env` and `tail -e .env` (`lists/cr2-340d628.json`; the same list is refused at `c198610`). Live, `cat -e <dummy .env>` printed the file.
- An agent writes `cat -e .env` to look for stray carriage returns or trailing spaces, so this is a plain form. CodeRabbit's comment on `:446` says the same.
- The self-test has an allowed example for `grep -e` but no refused example for a reader that is not pattern-first.
- **Fix:** skip the `-e` value only when the reader is in `PATTERN_FIRST`, and add `cat -e .env` as a refused example. Clustered short options (`grep -ie .env README.md`, refused by mistake both here and at `c198610`) can stay a known refusal.

**S2. The branch tracking added for the last S1 is brittle. Remove it and name the limit, rather than extend it.**

`checkedOutBranch` (`guard.mjs:336`), `ctx.branch` (`:481`) and the subshell scopes (`:470-473`, with `ENTER` and `LEAVE` in the tokenizer) make the hook follow shell and git state across the parts of a line. Within one round, their own neighbours already go wrong in both directions.

- **Refused by mistake**, each of which really pushes the agent's own branch:
  - `git switch main && git pull --ff-only && git switch - && git merge main && git push`
  - `git checkout main && git log --oneline -3; git checkout - && git push`

  Live step A4 showed this. In this host's worktrees `git switch main` fails, because `main` is checked out in the primary checkout, so neither line can run in a worktree. The cost is low; the direction is the worry.
- **Refused at `c198610`, let through now**, from a checkout on `main` (also CodeRabbit on `:345` and `:481`):
  - `git checkout -- package.json && git push origin HEAD`: the file name is taken as the branch;
  - `git checkout missing-branch; git push origin HEAD`: a failed checkout is taken as done.
- **Let through, as at `c198610`:**
  - `(git checkout main); git push origin HEAD`: a checkout in a subshell still changes the repository, but the scope restore drops it (CodeRabbit on `:473`; `README.md:38` says the subshell "keeps both to itself");
  - `git -C other checkout main && git -C other push origin HEAD` (CodeRabbit on `:338`);
  - `git switch --create=main origin/main && git push`.

CodeRabbit's own remedies are a branch map per directory, and command flow through `;` and `&&`. That is the next form and then the next, which is how #16 grew.

I tried two smaller versions on every list (diffs in `variants/`):

- **Version B** deletes the two lines that act on the branch state and the scope stack, and keeps everything else. It refuses no line of my 382 real commands, 45 look-alikes, #68's 22 or the 28 S1 lines by mistake. In exchange:
  - the last review's three checkout-then-push forms pass again;
  - `(cd <main checkout> && git status); git push` is refused by mistake again.
- **Version C** keeps the S1 refusal as a stateless flag on the line ("this line checks out `main`"). It refuses 3 of the 28 lines by mistake, one more than this head.

**I would choose B.** Delete `checkedOutBranch`, `ctx.branch`, `ENTER`/`LEAVE` and the scopes, about 25 lines. Keep every stateless fix: basename, credential helpers, API releases and deployments, the tag, the decoded path, and `-e` with S1's correction. Then name two limits in the README:

- "a `git checkout` or `git switch` earlier in the same line is not followed: a later push with no target is judged on the branch the checkout started on";
- "a `cd` inside `( … )` is taken as leaving the subshell", listed under its known refusals.

Branch protection already refuses those pushes on GitHub. This also undoes my own S1 suggestion from the last review: the README route it offered is the better one.

## Notes

**N1. CodeRabbit's 8 comments on `340d628`, classed.** All are correct.

- `:42`: `git push origin vbeta` passes, while `refs/tags/vbeta` is refused. This is a Note; no agent pushes tags.
- `:338`, `:345`, `:473` and `:481`: S2's cases. They go away with version B as a named limit.
- `:445`: `grep -ie .env README.md` is refused by mistake, as it was at `c198610`. Rare.
- `:446`: S1.
- `README.md:153`: after `PATH` is repaired, the session must be restarted, since its environment does not change. One word in the README.

**N2. `gh pr review 69 --approve=true` still passes.** The rule matches `--approve` only as a whole word (`guard.mjs:125`). This form is rare and not named.

**N3. Size.** The hook is 494 lines. The author counts 171 lines of tables and 323 lines of code; I did not recount. It reads in one sitting. The branch-tracking code (S2) is the only part that follows state beyond `cd`. With version B it shrinks by about 25 lines and stays a tokenizer with patterns. I rank the size as a Note: the brittleness is S2, not the line count.

**N4. Hygiene.** No comment was added in code. I found nothing private in the three new commits, the corpus (`:451` now holds public defaults), the body, the author's four thread replies and comment, or the author's saved logs. The paths under `/home/u` and `/home/agent` in those logs are my own placeholders from the first review.

**Earlier findings now closed:** the last review's S1, S2 and N1 to N9 are closed in the code or in the README, apart from the regression S1 above and the CR3 change behind it.

## Checklist

- `scope`: **pass.** The same 8 harness and document files. `plan-scope` needs no route, and the PR is labelled `harness`.
- `tests_added`: **pass.** Each new refusal and each new allowed case has an example. The corpus count and the workflow are pinned. 20 of 20 breaks turn the self-test red. The missing `cat -e` example is part of S1.
- `failing_first`: **pass.** The author's `01-cases-before-c198610.txt` shows each case red at `c198610`, and `05-new-code-mutants-15.txt` shows 15 red. I turned 20 of 20 red.
- `no_comments`: **pass.** No comment was added in `guard.mjs` or `guard.test.mjs` since `c198610`.
- `no_secrets`: **pass.** gitleaks is clean over all 10 commits. A pattern search of the three new commits, the corpus, the body, the comments and the author's logs found nothing private.
- `live_scenario`: **pass.** A guarded `claude -p` session refused the six forbidden forms with the hook's line and ran the builder steps. It also showed S1 and S2 live.

## Not verified

- **The live sessions of the first review** with a broken hook, Monitor, a sub-agent and the settings reload. They were not repeated; the settings file and the workflow are unchanged.
- **An interactive session and an Orca worker session.**
- **A real Wrangler dry run.** Wrangler arrives with 21a.

Logs, with every list and its results at this head and at `c198610`, variants B and C as diffs, the breaks, the live prompts and summaries, the large inputs, and the replay scripts: [qa-logs `pr/69/340d628/review-20261219T083553Z`](https://github.com/KaneNguyen03/poke-life/tree/c0d40f78b60e4f70409e206c742dcc27606193a0/pr/69/340d628/review-20261219T083553Z).

```json
{
  "verdict": "pass with conditions",
  "commit": "340d628e93e230843c22b6e1a1c0f76df3ad41b6",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "cat -e .env (and cat -e of an SSH key, less -e) now passes: the -e value is skipped for every reader, a regression from the grep -e fix",
      "evidence": [
        { "file": ".claude/hooks/guard.mjs", "line": 446 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/c0d40f78b60e4f70409e206c742dcc27606193a0/pr/69/340d628/review-20261219T083553Z/live/session-2.summary.txt" }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "the checkout branch tracking misjudges its neighbours both ways: two lines refused by mistake, and checkout -- file and a failed checkout from main now pass; remove it and name the limit",
      "evidence": [
        { "file": ".claude/hooks/guard.mjs", "line": 336 },
        { "file": ".claude/hooks/guard.mjs", "line": 481 },
        { "link": "https://github.com/KaneNguyen03/poke-life/blob/c0d40f78b60e4f70409e206c742dcc27606193a0/pr/69/340d628/review-20261219T083553Z/lists/s1-ordinary-results.json" }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "CodeRabbit's 8 comments on 340d628 are correct; classed under S1, S2 and notes",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 42 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "gh pr review --approve=true still passes",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 125 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "494 lines (323 code) still read in one sitting; version B removes about 25",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "no comment added and nothing private in the three new commits, the corpus, the body, the comments or the logs",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "same 8 harness and document files; plan-scope needs no route; labelled harness" },
    "tests_added": { "result": "pass", "reason": "each new refusal and allowed case has an example; corpus count and workflow pinned; 20/20 breaks red; the missing cat -e example is part of S1" },
    "failing_first": { "result": "pass", "reason": "author: cases red at c198610 and green here, 15 new-code mutants red; reviewer: 20/20 breaks red" },
    "no_comments": { "result": "pass", "reason": "no comment added in guard.mjs or guard.test.mjs since c198610" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean over 10 commits; three new commits, corpus, body, comments and author logs searched" },
    "live_scenario": { "result": "pass", "reason": "claude -p session refused six forbidden forms and ran the builder steps; S1 and S2 shown live" }
  }
}
```

Verdict: pass with conditions

