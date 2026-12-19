## Why

[#73's review](https://github.com/KaneNguyen03/poke-life/pull/73#pullrequestreview-6424616616) found three things outside #73's paths, to fix before plan PR 16: S1, N1 and N3.

## What changed

- **S1.** `scripts/guards/README.md`, "Who adds what": a plan PR that adds a folder under `apps/api/src/modules/` brings that folder's lint case, as its section lists it (16, 17, 19, 21b). A `v1-*` case comes from the plan PR that closes its defect, or from a harness PR after a fix PR tags its test; every other case from a harness PR. `add-case.mjs` ends with "commit … in the plan PR whose section lists it (a new module folder's lint case), or else in a harness PR". `evals/planted/README.md` no longer says to name the case under `## Scope`, since the section lists it.
- **N1.** `makeRun` (`evals/planted/lib.mjs`) runs `git update-index -q --refresh` before `git stash create`. The cause: a tracked file whose content matches the index but whose stat does not, which is what add-case's own `git apply -R` leaves. git 2.43's `stash create` sees a change, refreshes the index, finds none, and exits 1 with no message. `touch` on a committed file does the same. The new self-test `#73 N1` plants such a stat and fails without the fix.
- **N3.** `evals/planted/README.md`: `source` is the review that made the break or, for a case that a review asked for and a later PR makes, the review that asked for it (`p72-*`: #72 S1). `add-case.mjs`'s `--pr` message says the same.

## Scope

No product path, so no route: four files in `evals/planted/` and `scripts/guards/README.md`. Labelled `harness`.

## Tradeoffs

- The refresh writes the checkout's index, stat data only, as `git status` does. It is skipped with `--rev`. A refresh that fails (an unmerged index) is ignored, so `stash create` fails there as before.

## Blast Radius

Every planted run, local or in CI, refreshes the index first. On CI's fresh checkout that changes nothing. No case, check or guard changes.

## Verification

Logs: [qa-logs `pr/74/5ef069d/build-20261219T171753Z`](https://github.com/KaneNguyen03/poke-life/tree/7f178e84315901b0af0bcd495d1842986cb13905/pr/74/5ef069d/build-20261219T171753Z).

- N1, red then green: `add-case.mjs` on `p13-fee-25000`'s defect, recorded as a new case. At `main` the case is `CAUGHT` by hand, but `add-case.mjs` says "not caught as described" after `Command failed: git stash create` in 3 of 3 runs. At this head it reports `CAUGHT` and saves the case in 3 of 3.
- Planted self-test: 30/30, exit 0. With `main`'s `lib.mjs` and the new test: 29/30, `FAIL #73 N1`, exit 1.
- Local runs, each exit 0: `npm run lint`; guards self-test 90/90; doc links (38 files, 224 links); module table. With the base's copies: title guard; scope guard `Route: none needed (no product path changed).`; `harness-change` lists the 5 files.
- CI: 22 of 22 jobs pass on `5ef069d` (`planted-defects` 57/57 caught) and on `46fa1c6`, which changes only that `v1-*` sentence (#74's review S1); see the comments below. CodeRabbit skipped.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


