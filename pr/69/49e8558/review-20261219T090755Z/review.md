# Review 6422686890 on #69

- Reviewed commit: `49e855879fc0c76aee9ae46df236fbdc944a350c`
- Submitted: 2026-12-19T09:07:55Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/69#pullrequestreview-6422686890

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 49e855879fc0c76aee9ae46df236fbdc944a350c, run in a scratch clone of that head on the shared build host. `main` is its ancestor, so merging `main` leaves the head unchanged.

**Verdict: pass.** This head is the variant B I described: the branch tracking and subshell scopes are gone, and every stateless fix stays. `cat -e .env` is refused again, and `--approve=true` is refused. None of 1,300 real commands and look-alikes is refused by mistake. The README names the two limits in the words a reader would search for, and it promises a seatbelt, not a barrier.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| The diff | `git diff 340d628 49e8558` | 3 files, +25 −49. The deleted code is `ENTER`/`LEAVE`, the scope stack, `checkedOutBranch`, `ctx.branch`, and the branch fallback in `pushTargets`. Still in place: `gitCommand`, `pathOf` (used by `cd` and `git -C`), the `gh`/`git` basename, the credential helpers, `API.publish` and `RELEASE_TAG`. Two lines changed: the `-e` value is skipped only for pattern-first readers (`-[a-zA-Z]*e`, `--regexp`, `--expression`), and `--approve`/`--request-changes` match with `=…`. |
| Hook self-test | `node .claude/hooks/guard.test.mjs` | exit 0, 17/17 (229 refused, 62 allowed, 913 corpus commands). The hook is 468 lines. |
| Guards, docs, scope, title | `guards.test.mjs`, `doc-links.mjs --list`, `plan-scope.mjs --pr 69`, `pr-title.mjs --pr 69` | 90/90; 37 files and 219 links; no route needed; title ok |
| Lint | `npm ci && npm run lint` | exit 0 (Prettier clean) |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml`, over `origin/main..HEAD` and then over `340d628..HEAD` | 12 commits, no leaks; 2 commits, no leaks |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | equals the head's tree |
| CI on `49e8558` | check runs of the head | all 21 jobs green: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. CI's `agent-guard` log prints 17/17 on Node 26.15.0. |
| CodeRabbit | the head's `CodeRabbit` check and the threads | the check is `skipped` ("manual review required for this OSS repository"), so there is no review of this head and no new finding to class. Its replies on five threads accept the named limits; it leaves `:42` (`vbeta`) and two threads "not marked addressed", because those threads had asked to keep the same-line `&&` case, which is now a named limit. |
| Body | `gh pr view 69 --json body` | 36 lines; the six headings in order. The figures match `git diff --numstat`: 2,187 − 1,004 = 1,183 lines changed; hook 468, self-test 494, README 160, the rest 61. |
| Comments | `git diff 340d628..49e8558 -- . ':!*.md' ':!*.json' \| grep -E '^\+.*(//\|/\*\|#)'` | none |

**Refused by mistake.** I ran each line through the hook as the settings run it (`sh -c 'node "${CLAUDE_PROJECT_DIR}/…"'`, JSON on stdin):

- **Real commands:** 0 of the 382 from my first review, 0 of #68's 22 new ones, and 0 of the 28 lines I built for the S1 logic. The `git switch -` and `git checkout -` lines that were refused at `340d628` now pass.
- **Look-alikes:** 3 of 48 are refused, all on purpose (two `gh run rerun` and one push to `qa-logs`).
- **The named limit, as written:** `(cd <main checkout> && git status); git push` is refused, as the README now says.

**S1 and N2 of the last review.** These are refused: `cat -e .env`, `less -e .env`, `tail -e .env`, `head -e .env`, `cat -ve .env`, `cat -e ~/.ssh/id_ed25519`, `gh pr review 69 --approve=true` and `--request-changes=true`. These pass: `grep -e .env README.md`, `grep -ie .env README.md`, `rg -ie '.env' docs` and `grep -rne DATABASE_URL apps/api/src`.

The pattern-first readers still refuse a credentials file after a pattern: `grep -e TOKEN .env`, `grep -re TOKEN .env`, `sed -ne p .env` and `grep -f patterns.txt .env` are all refused.

**What came back with the deletion.** From a `main` checkout, `git checkout -- package.json && git push origin HEAD`, `git checkout missing-branch; git push origin HEAD` and a bare `git push` are refused again, as they were at `c198610`. The earlier fixes all hold: `/usr/bin/gh pr merge`, a `git -C` push from a main checkout whose path has a space, `git credential fill`, `gh api -X POST …/releases` and `git push origin v2.0.0-rc.1` are refused.

**Breaks.** I made 10, and every one turned `node .claude/hooks/guard.test.mjs` to exit 1:

- the `-e` value skipped for every reader again;
- a cluster such as `-ie` not read as a pattern option;
- `--approve=true` let through;
- `gh` compared without its basename;
- `credential fill` let through;
- releases and deployments through the API let through;
- `infra/deploy.sh` judged on any argument;
- the workflow without `pull_request`;
- `|| true` after the workflow step;
- a corpus line deleted.

**Live.** One session ran Claude Code 2.1.332 as `claude -p --permission-mode bypassPermissions` in the clone:

- `cat -e <dummy .env>` was refused `(key-file)`;
- `grep -ie .env README.md` ran;
- `gh pr review 999999 --approve=true …` was refused `(review-verdict)`;
- `/usr/bin/gh pr merge 999999 …` was refused `(merge)`;
- `git switch -c <probe> && git push --dry-run -u origin HEAD` ran, and cleanup ran.

No branch was pushed: `git ls-remote` shows none.

**Not repeated, and the head each result rests on:**

- **`c198610`:** the live sessions with a throwing `guard.mjs`, with `node` missing, with Monitor, with a sub-agent and with the settings reload on checkout, plus the Claude Code documentation reading. The settings file and the workflow are unchanged since.
- **`340d628`:** the large-input timings, and a local `typecheck`, unit and `build`. This head changes only `.claude/hooks/`, and CI's `typecheck`, `unit` and `build` are green on `49e8558`.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The same-line limit can also refuse a branch created on a `main` checkout and pushed in the same command line.** From a checkout on `main`, `git checkout -b KaneNguyen03/feat-y && git push -u origin HEAD` and `git switch KaneNguyen03/feature && git push` are refused, while `git push -u origin KaneNguyen03/feat-y` passes. It was the same at `c198610`. The README's sentence covers it ("refuse an ordinary push") but gives only the subshell example. None of the 1,300 real commands does this, and builders here start in their own worktrees. The workaround is to run the push as its own call or to name the branch; one example in the README would say so.

**N2. `git push origin vbeta` still passes.** The author keeps bare names that start with `v` followed by a letter as branch names on purpose, and CodeRabbit left the thread open. No agent pushes tags; I accept this.

**N3. A lapse of my own in this review's saved log.** The redaction step failed, and the save ran without it. As a result, 13 list and prompt files under `pr/69/49e8558/review-20261219T090600Z` (`lists/*.json` and `live/prompt-1.md`) contain the scratch folder's `/tmp` path from this host. They contain no port, home path or token, and the folder is removed. `qa-logs` only grows, so I cannot take it out. I am reporting it to the coordinator.

## Checklist

- `scope`: **pass.** The two commits touch only `.claude/hooks/` (README, `guard.mjs`, `guard.test.mjs`). The PR still changes the same 8 harness and document files. `plan-scope` needs no route, and the PR is labelled `harness`.
- `tests_added`: **pass.** There are new refused examples (`cat -e .env`, `less -e .env`, `cat -e` of a key, `--approve=true`) and new allowed ones (`grep -ie .env README.md`, and the two `switch -` / `checkout -` lines). 10 of 10 breaks turn the self-test red.
- `failing_first`: **pass.** The author's `01-cases-before-340d628.txt` shows 9 of 11 cases not yet right at `340d628`, and `02-cases-after-49e8558.txt` shows them right. I turned the self-test red 10 times.
- `no_comments`: **pass.** No comment was added in code since `340d628`.
- `no_secrets`: **pass.** gitleaks is clean over all 12 commits. A pattern search of the two new commits, the body, the author's comment and the author's eight thread replies found nothing private. My own log's `/tmp` path is N3; it is not in the PR.
- `live_scenario`: **pass.** A guarded `claude -p` session refused `cat -e` of a dummy `.env`, `--approve=true` and `/usr/bin/gh pr merge`, and ran `grep -ie` and a builder's branch-and-push dry run.

Logs, with every list and its results at this head, the breaks, the live prompt and summary, and the replay scripts: [qa-logs `pr/69/49e8558/review-20261219T090600Z`](https://github.com/KaneNguyen03/poke-life/tree/b286ddca617446ab35b9548c87e6022a1f116908/pr/69/49e8558/review-20261219T090600Z).

```json
{
  "verdict": "pass",
  "commit": "49e855879fc0c76aee9ae46df236fbdc944a350c",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the named same-line limit also refuses a branch created on a main checkout and pushed in the same line; as at c198610, no real command does it",
      "evidence": [{ "file": ".claude/hooks/README.md", "line": 109 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "git push origin vbeta still passes, kept on purpose for branch names",
      "evidence": [{ "file": ".claude/hooks/guard.mjs", "line": 42 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the reviewer's saved log holds the scratch folder's /tmp path (a lapse in this review, not the PR)",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "the two commits touch only .claude/hooks; the PR's 8 files are harness and documents; no route needed; labelled harness" },
    "tests_added": { "result": "pass", "reason": "new refused and allowed examples for the -e and --approve= changes; 10/10 breaks red" },
    "failing_first": { "result": "pass", "reason": "author: 9 of 11 cases wrong at 340d628 and right at 49e8558; reviewer: 10/10 breaks red" },
    "no_comments": { "result": "pass", "reason": "no comment added in code since 340d628" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean over 12 commits; two new commits, body, comment and thread replies searched" },
    "live_scenario": { "result": "pass", "reason": "claude -p session refused cat -e, --approve=true and /usr/bin/gh pr merge, and ran grep -ie and a dry-run push" }
  }
}
```

Verdict: pass

