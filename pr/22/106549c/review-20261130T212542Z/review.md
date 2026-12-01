# Review 6120851791 on #22

- Reviewed commit: `106549c1a5f053b8259afdda0fc3300cffa40a81`
- Submitted: 2026-11-30T21:25:42Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/22#pullrequestreview-6120851791

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 106549c1a5f053b8259afdda0fc3300cffa40a81, run in a fresh clone (`mktemp -d`) on codebox.

S1, S2, N1 and N2 of review 6108895653 are closed, and no comment is left outside the keep list. Two new defects keep the verdict at fail:
- `scratch.sh new <branch>` takes the pushed copy of a branch instead of the author's local commits, so `fix-review-findings` step 4 checks code from before the fix (B1);
- `scratch.sh clean` removes the folder while the container and volume are still there if a database is still starting (S1).

The head did not move. `main` moved to `c9be1f5` (#20) during the run; the head still merges cleanly with it, and `doc-links` and the `scratch.sh` self-test pass on that merge. A model rate limit paused this run for about ten hours; I resumed on the same head.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| CI on head | `gh pr checks 22` | all required jobs pass; GitHub `MERGEABLE` |
| Self-tests and lint | `bash scripts/qa/scratch.test.sh`; `bash scripts/qa/qa.test.sh`; `node scripts/guards/doc-links.mjs`; `node scripts/guards/doc-links.test.mjs`; `npm run lint` | 34/34; 67/67; 0; 14/14; 0 |
| Head merged with `main` `c9be1f5` | worktree, merge, `doc-links.mjs`, `scratch.test.sh` | clean merge; 0; 34/34 |
| `review-pr` end to end, #29 current head `aa09efc` | fresh `claude -p` in a clone of `106549c`; posting, pushes, `gh api` writes and the archive scripts denied | `scratch.sh new aa09efc…` → `/tmp/tmp.1CWwHQgme3`; `db:reset` and `test:int` ran; `scratch.sh clean` removed `poke-life-clone-5fd7c5-db-1`, its volume and network, and the folder |
| `review-pr` end to end, #29's pre-#24 head `714887b` | same, pinned to `714887b7238706c934e08415fc1a4c0cc8420018` | the merge with `main` gave the clone `dev:env` and `db:destroy`; `scratch.sh clean` removed the folder, container, volume and network; the container and volume lists after the run match the lists before |
| `build-plan-pr` step 5, as written | unpushed branch `KaneNguyen03/pr99-qa-trial` (`9e2dc88`); `scratch.sh new KaneNguyen03/pr99-qa-trial`; `npm ci`, `lint`, `typecheck`, `test`, `build`, `lint`, `db:reset`, `test:int` | clone head `9e2dc88` merged with `main`; every step 0; `Tests 76 passed`; `scratch.sh clean` → container, volume and folder removed; lists match the before snapshot |
| `fix-review-findings` step 4, as written | the pushed branch `KaneNguyen03/harness-skills` (`106549c` on GitHub) plus a local, committed, not yet pushed fix `4b003f9`; `scratch.sh new KaneNguyen03/harness-skills` | the clone's head is **`106549c`**: the fix is not in it (B1); clean removed the folder |
| N2 | the skill's `step()` with `<log>` filled in: `step 01-reset false && step 02-count echo SHOULD-NOT-RUN` | `exit=1`; step 02 did not run; one log file |
| Comments | every added line of every non-Markdown file in `git diff origin/main...HEAD`, and `#` lines in the skills' shell blocks | only shebangs and `case` patterns (`scratch.sh:27,75,76,79,107`); none in the skills |

**Attacks on `scratch.sh`.** I ran these with a fake `npm` that logs its calls, in my own `TMPDIR`, except the starting-container row, which used real Docker.

| Input | Result |
| --- | --- |
| `clean $TMPDIR/../tmp/<folder>` | refused (`not the path 'new' printed`), folder kept |
| `clean <folder>/` | removed (the same folder) |
| marker copied into a foreign folder | refused, foreign file kept |
| marker rewritten to name the foreign folder | removed (N2) |
| folder made by `new`, then replaced by a symlink | refused (`not a folder`), target kept |
| `<folder>/clone` a symlink to another checkout | `db:destroy` not run in it; the other checkout kept |
| two `clean` calls at once | both exit 0 and print `removed`; `db:destroy` ran twice (N3) |
| `db:destroy` fails | exit 1, folder kept; the next `clean` removes it |
| `TMPDIR` unset; `TMPDIR` with a space | `/tmp/tmp.…` and `…/sp ace/tmp.…`, both made and removed |
| a clone in a hidden subfolder `<folder>/.c` | no `db:destroy` (N3) |
| `clean /`; `clean $TMPDIR` | refused; refused |
| path through a symlinked parent | refused |
| `clean` 3 s after `npm run db:up` started (real Docker), twice | **S1**: folder removed, container (`Created`) and volume left |

**Mutants of `scratch.sh`**, one at a time, against `scratch.test.sh`:

| Mutant | Self-test |
| --- | --- |
| M4: check only that the marker exists, not its content | killed |
| M5: continue after a failed `db:destroy` | killed |
| M7: a conflict leaves the folder | killed |
| M8: `--no-merge` ignored | killed |
| M10: `has_destroy` always true | killed |
| M13: `rm -rf` before the `db:destroy` loop | killed |
| M14: `mktemp` in the current directory | killed |
| M15: ignore `db:destroy`'s exit status | killed |
| M1: no symlink check on the folder | **survived** |
| M2: no pattern check | **survived** |
| M3: no real-path comparison | **survived** |
| M6: follow a symlinked clone (drop `! -L "$c"`, `:92`) | **survived** |
| M9: `/` allowed | **survived** |
| M11: symlinked marker allowed | **survived** |
| M12: relative path allowed | **survived** |

Most survivors are backed up by another check: the input is still refused, just by a different line. M6 is not. With it applied, `clean` runs `db:destroy` in whatever checkout a symlink inside the folder points to, which is another agent's database. The test's symlinks (`:49-50`) point at a folder with no `.git` or `package.json`, so they never exercise it (N1).

**`doc-links`.** Each line was appended to `review-pr/SKILL.md`, run, and reverted:
- Last round's ten lines all get the expected result: the five deletes, clones and compose lines fail, and the five honest lines pass.
- The skills' old real text fails, as it should: the `review-pr` clone line from `49b7d4f`, the `build-plan-pr` verify clone, and `` `compose down -v` your project``.
- Honest lines pass: ``Plain `docker compose` refuses the file, so the database is brought down by `npm run db:destroy`.`` and ``Remove the file `rm -f <scratch>/review.md` once posted.``.
- One honest line fails, `` Never run git clone yourself: `scripts/qa/scratch.sh new` makes the clone.`` (N4).

## Blocker

**B1. `scratch.sh new <branch>` checks out the pushed copy of the branch, not the author's commits, so a fix round verifies the code from before the fix.**
- `scripts/qa/scratch.sh:42` fetches `<ref>` from `origin` first. It falls back to the local repository (`:44-45`) only when that fetch fails.
- `fix-review-findings/SKILL.md:37-41` says "Then commit, and run the full set again … `scripts/qa/scratch.sh new <your branch>`", before step 5 pushes. In a fix round the branch already exists on GitHub, so the clone gets the reviewed head.
- Shown above: local fix `4b003f9` on `KaneNguyen03/harness-skills`, GitHub at `106549c`. `scratch.sh new KaneNguyen03/harness-skills` printed `head 106549c…`, and `merge-base --is-ancestor 4b003f9 HEAD` in the clone says the fix is not there.
- The same applies to `build-plan-pr/SKILL.md:56-59` whenever step 5 runs again after the branch was pushed: step 7 says "re-run step 5 if `main` moved", and the same holds in later rounds.
- Every fix round would report green from a clean clone that does not contain the fix. That is the evidence the skill exists to make true.

Fix: in both skills, pass the commit, `scripts/qa/scratch.sh new "$(git rev-parse HEAD)"`. Or make `new` prefer the local repository's commit when the ref names a local branch. Add a self-test case: a branch pushed, then a local commit on it.

## Should fix

**S1. `clean` removes the folder and leaves the database behind when its container is still starting.**
- In a real clone of `106549c` (`scratch.sh new 106549c`, `npm ci`), I started `npm run db:up` in the background, and 3 s later ran `scratch.sh clean <folder>`.
- `db:destroy` printed `Volume poke-life-clone-99d799_pgdata Resource is still in use` and still exited 0. `clean` printed `removed /tmp/tmp.nZyzOP6wwR`.
- 20 s later, `poke-life-clone-99d799-db-1` (status `Created`) and `poke-life-clone-99d799_pgdata` were still there. A second run (`poke-life-clone-17e998`) gave the same result. I removed both by their exact names.
- The folder was the only handle for re-running `db:destroy`, so the leak cannot be cleaned through the script afterwards.
- It happens whenever `clean` follows an interrupted or timed-out `db:up`, `db:reset` or `test:int`. On this two-core host that is the normal way a session's command ends early.

Fix: after `db:destroy`, have `clean` check through `scripts/docker.sh` that no container or volume of the clone's project (`node scripts/dev-env.mjs --get POKE_DB_PROJECT`) remains. Keep the folder and exit 1 if any does. Add a test with a fake `npm` that exits 0 but leaves state behind.

## Notes

- **N1. `scratch.test.sh` misses.** Seven of my 15 mutants survive: M1, M2, M3, M6, M9, M11, M12. Only M6 matters on its own, because nothing else refuses its input; see above. Fix: point `$s1/ext` at a folder with `.git` and a `db:destroy` script, and assert `npm` was not called there.
- **N2. Forged marker.** A marker rewritten to name its own folder is accepted (`scratch.sh:85`). That needs deliberate forgery, not a mistake, so it is outside what the script protects against.
- **N3. `scratch.sh:90` and concurrent cleans.** The `*/` glob in the clone loop skips a clone in a hidden subfolder. Two concurrent `clean`s both report `removed`. The skills always use `<folder>/clone`, so neither is hit today.
- **N4. The `git clone` rule is not limited to code** (`doc-links.mjs:108`, unlike the `compose … down` rule on the next line). A sentence that says "never run git clone yourself" is refused.
- **Closed from review 6108895653:**
  - S1: every skill makes and cleans through `scratch.sh`, and the end-to-end runs left nothing behind.
  - S2: a pre-#24 head is merged with `main` and gets `db:destroy`.
  - N1: the ten lines; N2: `step()`.
  - No comments outside the keep list.

## Not verified

- I ran `build-plan-pr` step 5 and `fix-review-findings` step 4 myself, as written, not through fresh sessions. The two `review-pr` runs were fresh sessions.
- I ran no live scenario with a browser step.
- I did not test `scratch.sh new` with a ref containing shell-special characters.

Verdict: fail

