# Independent QA review of #74 at 5ef069d05b97243fc94e36461afec8f03f16bd83

One scratch clone of the head merged with `main` 905cfc5 (a fast-forward: the merge tree is the head's,
`d79e680`), git 2.43.0, Node 26. Paths are redacted to `<scratch>`, `<tmp>` and `<home>`. Each planted
run started when the 1-minute load was 6 or less, or after 8 minutes under 8.

| Log | What |
| --- | --- |
| `logs/01-npm-ci.log` | `npm ci`, exit 0 |
| `logs/02-pr-checks.txt`, `logs/03-check-runs-head.tsv`, `logs/03b-statuses.tsv` | CI on the head: 22 of 22 pass, CodeRabbit completed |
| `logs/ci-job-155869810796.log` | CI `planted-runner-selftest`: git 2.56.1, 30/30, `ok #73 N1` |
| `logs/ci-job-155869811061.log` | CI `planted-defects`: 57/57 caught |
| `logs/05-git-stash-source.txt` | `create_stash` and `check_changes_tracked_files` of git 2.43.0 and 2.56.1, with the line numbers of `do_create_stash`'s own refresh and second check |
| `logs/10-n1-main.log` | N1 on `main` with `add-case.mjs` (`scripts/n1.sh`): runs 1, 2, 4, 5, 6 `Command failed: git stash create`; run 3 CAUGHT (same-second stat left by the previous cleanup; runs 4 to 6 wait 2.2 s first) |
| `logs/11-n1-head.log` | N1 on the head: 3 of 3 CAUGHT and saved |
| `logs/20-selftest-head.log`, `logs/21-selftest-mainlib.log` | planted self-test: 30/30 exit 0; with `main`'s `lib.mjs` 29/30, `FAIL #73 N1`, `Command failed: git stash create` |
| `logs/31-mutants.log`, `logs/30-mutant-*.log` | 11 mutants of the refresh line and the new test (`scripts/mutate.mjs`, `scripts/mrun.sh`) |
| `logs/40-guards.log` | base copies: title, scope, `harness-change`; head: guards self-test 90/90, doc links, module table |
| `logs/41-lint.log`, `logs/42-breaks.log` | `npm run lint` exit 0; Prettier and doc-links breaks on changed files, exit 1 each |
| `logs/43-linked-worktree-index.log` | the refresh run in a linked worktree writes that worktree's index only |
| `logs/50-item2-scenarios.log`, `logs/run-*.log` | item 2: 13 scenarios at `main` then at the head (`scripts/batch2.sh`, `scripts/exp2.sh`) |
| `logs/50a-…`, `logs/50b-…` | superseded batches: 50a ran `git status` before each run (which refreshes the index), 50b had same-second stats; kept for the record, not used |
| `logs/60-gitleaks.log` | gitleaks 8.30.1 on the PR's commit: no leaks |
| `logs/70-stale-claims.log`, `logs/run-stale-A.log`, `logs/run-stale-B.log` | the two claims of `scripts/guards/README.md:175-178` about a new module folder's case |
