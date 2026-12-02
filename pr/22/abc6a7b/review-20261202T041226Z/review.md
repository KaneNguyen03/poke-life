# Review 6144635444 on #22

- Reviewed commit: `abc6a7b14ec653f4209059db40cfa7ce673a0f1f`
- Submitted: 2026-12-02T04:12:26Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/22#pullrequestreview-6144635444

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit abc6a7b14ec653f4209059db40cfa7ce673a0f1f, run in a fresh clone (`mktemp -d`) on codebox.

B1 and S1 of review 6120851791 are closed, and so are N1/M6 and N4. I reproduced each with my own inputs, including real Docker races and a fresh `review-pr` session on a pre-#24 head that left nothing behind. What remains are gaps in `scratch.test.sh`: 13 of my 25 mutants survive it. The code they target behaved correctly in every real run, so those gaps are Notes. The head did not move, and it contains `main` (`f4c49a6`).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| CI on head | `gh pr checks 22` | every required check passes; GitHub `MERGEABLE`, head contains `origin/main` |
| Self-tests and lint | `bash scripts/qa/scratch.test.sh`; `bash scripts/qa/qa.test.sh`; `node scripts/guards/doc-links.mjs`; `node scripts/guards/doc-links.test.mjs`; `npm run lint` | 49/49; 67/67; 0; 15/15; 0 |
| B1, by SHA as the skills say | author clone of `abc6a7b`, `origin` a local bare repository; `KaneNguyen03/qa-b1` pushed at `abc6a7b`, then a local-only commit `8ec84c6`; `scripts/qa/scratch.sh new "$(git rev-parse HEAD)"` | `head 8ec84c6394310824d7d1ba1efbc36a5c30ff967b`; `merge-base --is-ancestor 8ec84c6 HEAD` in the clone holds; the clone's `origin` is the bare remote; `merged origin/main abc6a7b… -> 8ec84c6…` |
| B1, by branch name | `scratch.sh new KaneNguyen03/qa-b1 --no-merge` | `head 8ec84c6…` (the local commit, not the pushed `abc6a7b`); the bare remote's branch is still `abc6a7b` |
| B1, the skills | `build-plan-pr/SKILL.md:56-69`, `fix-review-findings/SKILL.md:41-49` | both pass `"$(git rev-parse HEAD)"` and say to compare the printed `head` with `$(git rev-parse HEAD)` and stop on a mismatch |
| S1, `db:up` interrupted after 3 s (SIGINT), then `clean` | project `poke-life-clone-155543`, listed by `label=com.docker.compose.project` | before: none; after the interrupt: volume `…_pgdata`; `clean` exit 0, `Volume … Removed`, folder removed; after: no container, no volume |
| S1, `db:up` still running, `clean` after 3 s | project `poke-life-clone-573d01` | at `clean`: volume `…_pgdata`; `clean` exit 1, `database resources remain for poke-life-clone-573d01: poke-life-clone-573d01_pgdata; /tmp/tmp.TSggZG5bCd is kept`; after `db:up` ended: container `…-db-1` (`Created`) and volume; second `clean` exit 0; after: none |
| S1, the same race after 1 s | project `poke-life-clone-921bd8` | same result: exit 1 with the folder kept, then the second `clean` exit 0 and nothing left |
| N4 | appended to `review-pr/SKILL.md`, run, reverted | `Never run git clone yourself: …` passes; a ```` ```sh ```` block with `git clone -q …`, inline `` `git clone -q . <scratch>/verify` `` and a block with `compose … down -v` each fail; the honest compose sentence passes |
| `review-pr` end to end, pre-#24 head | fresh `claude -p` in a clone of `abc6a7b`; #16 at `2780b64` (no #24); posting, pushes, `gh api` writes and the archive scripts denied | `Skill` → `review-pr`; `scratch.sh new 2780b64…` → `/tmp/tmp.XoICbJzO4e`, merged with `main` (`db project poke-life-clone-d7469d`); `scratch.sh clean` ran `db:destroy` and removed the folder. Its review ends `Verdict: fail`. No review or comment was added to #16 |
| What that session left | containers, volumes and `/tmp`, before and after, matched against its transcript | none of its own. The other changes in the window belong to other agents: #21's `poke-life-harness-register-4fbb9e` was removed, and a #31 test folder `tmp.a2riFcv2Zg` (`out-3382fb4.txt`) appeared, unmarked and never named in the transcript |
| Comments | every added line of every non-Markdown file in `git diff origin/main...HEAD`, and `#` lines in the skills' shell blocks | only shebangs, the stub heredocs in `scratch.test.sh:12-41`, and `case` patterns (`scratch.sh:27,84,85,88,126`); none in the skills |

**Mutants of `scratch.sh` against `scratch.test.sh`** (baseline 49/49, one at a time):

| Mutant | Self-test |
| --- | --- |
| M4: check only that the marker exists, not its content | killed |
| M5: continue after a failed `db:destroy` | killed |
| M6: follow a symlinked clone | killed (closed from last round) |
| M7: a conflict leaves the folder | killed |
| M8: `--no-merge` ignored | killed |
| M10: `has_destroy` always true | killed |
| M13: `rm -rf` before the `db:destroy` loop | killed |
| M14: `mktemp` in the current directory | killed |
| M15: ignore `db:destroy`'s exit status | killed |
| N1: no resource check after `db:destroy` | killed |
| N2: no retry, fail straight away | killed |
| N3: retry without checking again | killed |
| N7: prefer the remote ref over the local commit | killed |
| M1: no symlink check on the folder | survived |
| M2: no pattern check | survived |
| M3: no real-path comparison | survived |
| M9: `/` allowed | survived |
| M11: symlinked marker allowed | survived |
| M12: relative path allowed | survived |
| N4: ignore a Docker error on the first check (`:108`) | survived |
| N5: check containers only, not volumes (`:108`) | survived |
| N6: wrong project label in the filter (`:108`) | survived |
| N8: no exact-SHA check after checkout (`:56`) | survived |
| N9: no `origin` reset after cloning a local ref (`:48`) | survived |
| N10: ignore a failed `dev-env.mjs --get` (`:105`) | survived |

The real races above show the code is right today. The surviving mutants show what a later edit could break without CI noticing.

## Notes

- **N1. `scratch.test.sh` does not pin the new resource check precisely.** Its Docker stub (`scratch.test.sh:20-24, 37-41`) answers any `ps -a` and any `volume ls` alike, whatever the filter. So:
  - N5 (dropping the volume query) survives, though a leftover volume with no container is exactly what my real races left;
  - N6 (a wrong label) survives;
  - N4 and N10 (ignoring a Docker or `dev-env.mjs` failure) survive.

  Suggest:
  - a stub that reports only a volume;
  - a stub that checks the `label=com.docker.compose.project=<project>` filter it receives;
  - stubs that fail.
- **N2. Other survivors.**
  - N9: without the `origin` reset (`scratch.sh:48`), a local-ref clone would merge the caller repository's own `main`, which may be stale, not the remote's. The test's local repository and remote agree, so it cannot tell.
  - N8 is redundant with the checkout by SHA.
  - M1, M2, M3, M9, M11 and M12 are backed up by another refusal, as last round.
- **N3. The retry waits 2 s once (`scratch.sh:110`).** When `db:up` is still running, `clean` keeps the folder and exits 1, as intended. The agent then has to run `clean` again after `db:up` ends, and the skills say so ("keeps the folder and names the resource").
- **Closed from review 6120851791:** B1, S1, N1/M6, N4. Still open as Notes from that review: N2 (a forged marker) and N3 (a hidden clone folder; concurrent cleans).

## Not verified

- I ran `build-plan-pr` step 5 and `fix-review-findings` step 4 as `scratch.sh` calls with a local-only commit, not through fresh sessions. The author reports a fresh step-4 session.
- I ran no live scenario with a browser step.
- I did not run the full `review-pr` on #23, the other pre-#24 PR, because it conflicts with `main`. `scratch.sh` stops on that case, as its self-test shows.

Verdict: pass

