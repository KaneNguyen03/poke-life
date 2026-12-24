# #94 fix round for QA S1 (head 9d318a36)

The review of `a3e2dbd2` is in pull request review 6498704760. The branch was fast-forwarded to `71d13066`, the coordinator's merge of `main` `1d6f3605`, and one commit was added on top. No `ANTHROPIC_*` variable was set in any command.

## S1 reproduced at 71d13066 (seed only)

The review's `break.diff` files (qa-logs `pr/94/a3e2dbd/review-20261224T162411Z/breaks/b14-*` and `b15-*`) were copied to `breaks/b14.diff` and `breaks/b15.diff`, then applied one at a time to `repair.ts`.
- b14 (kcal - 1 when the base and every protein are at 3): `Tests  6 passed (6)`, exit 0 (`breaks/b14-before.log`).
- b15 (kcal - 1 on seven-item bowls): `Tests  6 passed (6)`, exit 0 (`breaks/b15-before.log`).

## The change

- `three` and its bowl builder move from inside the "closest" test to module scope. The builder is renamed `portions` -> `threeBowl`, so it does not shadow the property's `portions`.
- New example: `repairBowl(three, threeBowl(1, 1), 620)` matches `{ items: threeBowl(3, 3), kcal: 620, repaired: true }`.
- New example: the 4 items of `bowl(1, 1)` plus `tuna` (PROTEIN 100), `mayo` (SAUCE 30) and `nori` (TOPPING 10), at 1 portion each, target 1085. It matches `{ items: seven(2, 2), kcal: 1085, repaired: true }`.
- Each example has one closest variant within the tolerance. 620 is reached only by (3, 3). 1085 is reached exactly by (2, 2, 1); the next closest is 1105.

## Red, then green

- b14 applied: `× repairs the base and the protein up to 3 portions each`, `- "kcal": 620` / `+ "kcal": 619`, `src/repair.test.ts:75:53`, `Tests  1 failed | 7 passed (8)`, exit 1.
- b15 applied: `× repairs a bowl of seven items`, `- "kcal": 1085` / `+ "kcal": 1084`, `src/repair.test.ts:92:68`, `Tests  1 failed | 7 passed (8)`, exit 1.
- Each break reverted with `git checkout packages/domain/src/repair.ts`. `git status --short` was empty afterwards (`breaks/*-status-reverted.txt`).
- No break: `Tests  8 passed (8)`, exit 0 (`green.log`).

## The head, 100 times

`head100/`: `vitest run src/repair.measure.test.ts`, 100 separate processes, started at load 5.66. That file is the head's test file plus one line before the last `expect` that appends `repaired` to `counts.txt`; it is kept here as `repair.measure.test.ts`. Result: 0 non-zero exits; `counts.txt` reads 60 on all 100 lines.

## Checks at 9d318a36 (local)

- `npm test -w @poke-life/domain`: exit 0, 206 passed, line coverage 100 %.
- `npm run lint`: exit 0.
- `npm run typecheck`: exit 0.
- `pr-title`: ok.
- `plan-scope --body-file`: `Route: fix between plan PRs. 1 changed.`
- `harness-change`: `No harness files changed.`
- gitleaks over `71d13066..HEAD`: no leaks.
