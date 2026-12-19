# #74 at 5ef069d: N1 red then green, and the checks

The author's evidence for #74 (#73's review, N1, S1 and N3). Run in a scratch clone of 5ef069d with
`npm ci`. The clone's path is replaced by `<scratch clone>`. Main is 905cfc5. `n1-driver.sh` is the
script that wrote logs 01 to 07; it runs the add-case steps only after the load wait the brief asks
for. The defect is `p13-fee-25000`'s, recorded as a new case of the domain unit test.

| Log | What | Result |
| --- | --- | --- |
| 00 | `npm ci` in the scratch clone | exit 0 |
| 01 | git and node versions | git 2.43.0, node 26.13.1 |
| 02 | main's `lib.mjs` with #74's `run.test.mjs` | 29/30, `FAIL #73 N1 … Command failed: git stash create`, exit 1 |
| 03 | at main, the case written by hand, `git apply -R`, `git update-index -q --refresh`, `run.mjs --only` | `CAUGHT`, exit 0 |
| 04-red-1..3 | at main, `add-case.mjs` | 3 of 3: `Command failed: git stash create`, "was not caught as described", exit 1, no case saved |
| 05 | check out 5ef069d, the defect still in the tree | exit 0 |
| 06-green-1..3 | at 5ef069d, `add-case.mjs` | 3 of 3: `CAUGHT`, `saved p73-n1-green-<n>`, exit 0, the tree clean but for the case |
| 07 | the planted self-test at 5ef069d | 30/30, exit 0 |
| 08 | `npm run lint` in the PR's worktree | exit 0 |
| 09 | the guards' self-test, doc links, module table, title, scope, harness list, Prettier, size | each exit 0; 5 files, +29 −9 |
