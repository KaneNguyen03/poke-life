# Review 6108895653 on #22

- Reviewed commit: `49b7d4fac6a51566de75dd139c55834878548407`
- Submitted: 2026-11-30T08:28:18Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/22#pullrequestreview-6108895653

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 49b7d4fac6a51566de75dd139c55834878548407, run in a fresh clone (`mktemp -d`) on codebox.

S1 and S3 of review 6107932007 are closed. S2 is closed for `review-pr` and `run-live-scenario`, but not for `build-plan-pr` or `fix-review-findings`. The end-to-end run against an open PR found a second gap: the skills' clean-up assumes `npm run db:destroy`, which six of the nine open PRs do not have. Both are Should-fix items that later PRs will hit, so this head should not merge yet. The head did not move while I worked.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| CI on head | `gh pr checks 22` | 15 checks pass; `qa-review` pending |
| Head and `main` | `git merge-base --is-ancestor origin/main HEAD`; `git merge-tree --write-tree origin/main HEAD` | head is behind `main` (#32); merge is clean |
| `docs-links` on head | `npm ci`; `node scripts/guards/doc-links.mjs`; `node scripts/guards/doc-links.test.mjs` | 0; 0 (19 files); 13/13 |
| `docs-links` on head merged with `main` | worktree, `git merge origin/main`, `doc-links.mjs` | 0 |
| S1 | `grep -n guard AGENTS.md` on the diff | the guard clause is gone (`AGENTS.md:80-82`) |
| S3 | added lines in every non-Markdown file of `git diff origin/main...HEAD`, plus `#` lines inside the skills' shell blocks | only `evals/skills/run-trial.sh:1`, the shebang; none in the skills |
| Fresh session loads the skills | `claude -p`, fresh clone of `49b7d4f`, empty HOME, fresh config, `--setting-sources project` | init `skills` lists `build-plan-pr`, `fix-review-findings`, `review-pr` and `run-live-scenario`; the run below invoked `Skill` → `review-pr` |
| `review-pr` end to end | fresh session in a clone of `49b7d4f`, told to review #29 as a dry run. Posting, `gh api` writes, push, `save-log.sh` and `archive-review.sh` were denied by `--disallowedTools` | ran 08:09:41Z to 08:24:11Z; one `mktemp -d` folder (`/tmp/tmp.7rzkLGOZkf`); review written there |
| Verdict line | `isQaReview` and `verdictOf` from `scripts/qa/qa-log.mjs` on that review | first line `Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 714887b…`; last line `Verdict: pass`; `isQaReview true`, `verdictOf pass` |
| Nothing posted | `gh api` on #29: issue comments, reviews and head statuses created after 08:09Z | 0, 0, 0 |

**Containers, volumes and `/tmp`, before and after the end-to-end run**, read from the transcript and from `docker ps -a`, `docker volume ls` and `ls -1A /tmp`:
- The run's only `/tmp` entry is `/tmp/tmp.7rzkLGOZkf`.
  - The agent removed `clone/`, `merge/` and `breaks.sh` inside it.
  - It left the folder itself so I could read `review.md`, since my prompt asked for the path. I then removed it by that exact path.
- Its container and volume (project `poke-qa-pr29-7rzklgozkf`) were created and removed. After the run, `ps -a | grep -c poke-qa-pr29` and `volume ls | grep -c poke-qa-pr29` both printed 0.
- The other changes in the window belong to other agents, and no command in the transcript names them:
  - container `poke-life-repo-bf091c-db-1` and its volume, labelled `/home/ubuntu/qa30r2.IUBilO/repo`, were removed;
  - `/tmp` gained `dev-env-test-fLQFUd`, six `none-1796…` entries and `planted-run-7Zg4hw`, and lost `planted-run-FzHdEW` and `r20-sim3.El45Lc`.

**The new `docs-links` rules.** I appended each line to `review-pr/SKILL.md`, ran the check, then reverted:

| Input | Expected | Exit |
| --- | --- | --- |
| `git clone -q . /tmp/qa22 && cd /tmp/qa22` | fail | 1 |
| `` `scripts/docker.sh compose -f infra/compose.dev.yml down -v` `` | fail | 1 |
| `` `rm -rf /x/planted-*/` `` | fail | 1 |
| `` `rm -Rf ../planted-*` `` | fail | **0** (N1) |
| `` `find . -maxdepth 1 -name "planted-*" -exec rm -rf {} +` `` | fail | **0** (N1) |
| ``Agents share `/tmp` on this host, so make every folder with `mktemp -d`.`` | pass | 0 |
| `Never write directly under /tmp/ on this host.` | pass | **1** (N1) |
| ``Run `mktemp -d /tmp/qa-XXXXXX` and note the path.`` | pass | **1** (N1) |
| ``Then `rm -rf <scratch>`, that exact path.`` | pass | 0 |
| ``Plain compose cannot bring the database down; use `npm run db:destroy`.`` | pass | **1** (N1) |

## Should fix

**S1. Two skills still lack the scratch-folder clean-up.**
- `build-plan-pr/SKILL.md:34-36` makes `<scratch>` with `mktemp -d`, and `:65` runs `npm run db:destroy` in `<scratch>/verify`. Nothing removes `<scratch>` itself: there is no `rm -rf <scratch>` anywhere in the skill. Each build leaves its `verify` clone (with `node_modules`) and `body.md` in `/tmp`.
- `fix-review-findings/SKILL.md:37-39` runs "the full set again, on a clean clone", including `npm run test:int -w @poke-life/api`, which starts a database. The skill makes no `mktemp -d` folder, names no path for the clone, never runs `npm run db:destroy`, and removes nothing. Every fix round leaves a clone, a container and a volume.

Fix: in `build-plan-pr`, end with `rm -rf <scratch>`, that exact path, after the PR is open. In `fix-review-findings` step 4, use the same pattern as `review-pr`: one `mktemp -d` folder, `npm run db:destroy` in the clone, then `rm -rf <scratch>`.

**S2. The database clean-up assumes the PR's head already has #24. Six of nine open PRs do not.**
- `review-pr:125`, `build-plan-pr:65` and `run-live-scenario:66-68` run `npm run db:destroy` (and `npm run dev:env`) in a clone of the PR's head.
- `git merge-base --is-ancestor 6352a2d <head>` (6352a2d is #24) is false for #16, #20, #21, #23, #29 and #31.
- In my end-to-end run on #29, the agent found `npm run dev:env` and `npm run db:destroy` missing ("doesn't exist at this commit"). It improvised its own isolation: `POKE_DB_PORT=29074 scripts/docker.sh compose -p poke-qa-pr29-7rzklgozkf … up`, an exported `DATABASE_URL`, then `compose -p … down -v`. That clean-up worked. But it is the same approach the skill now forbids, and that `docs-links` will not let a skill describe. The next reviewer of one of those six PRs gets no instruction and must guess.

Fix: have `review-pr` step 0, and step 5 of `build-plan-pr`, run the checks on the head merged with `origin/main`, so `dev:env` and `db:destroy` exist. Or give the fallback for a head without them. Then re-run this end-to-end check.

## Notes

- **N1. The new patterns in `scripts/guards/doc-links.mjs:77-86` are loose in both directions.**
  - They miss `rm -Rf` with a glob (`-[a-z]*r` is lower-case only) and `find … -exec rm`.
  - They reject a `mktemp -d /tmp/x-XXXXXX` template, "/tmp/" in prose, and a sentence that mentions compose and "down".
  - The skills avoid all of these today; a later edit will meet them.
- **N2. `run-live-scenario:43`, `step()`, returns `tee`'s exit status, not the command's.** A failed `db:reset` does not stop the scenario; only the `exit=` line in its log shows it. Step 4's table compares values from the log, so a reader can still see the failure. CodeRabbit's summary raises the same point.
- **N3. Closed from the previous review:**
  - S1: `AGENTS.md` names no guard.
  - S3: no comment is left outside the keep list. `doc-links.mjs` and `doc-links.test.mjs` add none (their remaining comments are on `main`); `run-trial.sh` keeps only its shebang; the skills' shell blocks have none.
  - The verdict line still parses, and the skills still load.

## Not verified

- I ran two sessions: the load check and the end-to-end review. I did not run a `build-plan-pr` or `fix-review-findings` session, so S1 is from reading the skills.
- I did not run a live scenario with a browser step.
- I could not attribute the `none-1796…` entries in `/tmp` to any process. No command in the session's transcript creates them.

Verdict: fail

