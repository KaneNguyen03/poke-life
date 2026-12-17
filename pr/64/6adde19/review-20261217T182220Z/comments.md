## Comment 7814049627 at 2026-12-17T17:09:29Z

https://github.com/KaneNguyen03/poke-life/pull/64#issuecomment-7814049627

### QA fixes for review 6395283400, and verification at 6adde19

| Finding | Status | Commit |
| --- | --- | --- |
| S1 the label rule reports whole labels (N2a to N2d) | fixed: `463da4a` reverted, and the limit named | `6adde19` |
| S2 two sentences of `## Tradeoffs` | fixed (body) | n/a |
| N1, N2 | left, as the coordinator decided | n/a |

**The revert.** `6adde19` is `git revert 463da4a`. `git diff 064bdbe 6adde19` changes only `e2e/header.spec.ts`: 3 lines deleted (the `textBox` label check), 0 added. Those lines are exactly `463da4a`'s three added lines, reversed; I compared them line by line. Nothing else moved: no merge was needed, since `main` is still `505f810`.

**Red on 064bdbe**, with `npm run build -w @poke-life/web && npx playwright test e2e/header.spec.ts` and the review's diffs:
- N2a gives "Sign in cut off" and "Đăng nhập cut off".
- N2b gives "Sign out cut off" and "Đăng xuất cut off".
- N2c gives "Cart0 items in your cart cut off" in 9 cells.
- N2d gives "Signed in as … cut off", including "Demo guest".

**On 6adde19**, each case run the same way:

| Result | Cases |
| --- | --- |
| exit 0, 2 passed | head, A7b, A6, P4, P5, P6, P7, N2a, N2b, N2c, N2d |
| exit 1, as on `064bdbe` | A12a, A12b, A12c ("en cut off", "vi cut off"); A2 ("Poke Life covered by div"); M38, M39, M40, M41; M43 (the same cells as on `064bdbe`); M44 (1 failed, 1 passed); P1, P2a, P2b |
| exit 1, for the wrong cause | A3: only "0 past the edge", in 10 of 18 cells. That is the same as on `b5d4447`, and its cut label is now a named limit |

**The body's `## Tradeoffs`:**
- The sentence that changed now reads: "Of the elements that are not links or buttons, only a `span` (the badge, the name) is measured, by its box; an `svg`, `img`, `input`, `select` or `div` in the header is not measured at all."
- The limits added now read: "a label cut inside its own control, on either axis; a cover the browser does not hit (an element with `pointer-events: none` drawn over a control)".
- The probe line no longer says that a label wider than its control is reported.

The body is 38 lines, and `## Scope` names the same 7 files.

**Checks, in a clean clone of 6adde19 (`scripts/qa/scratch.sh`), each exit 0:**
- `npm ci`, `npm run lint`, `npm run typecheck`
- `npm test` (web 440)
- `npm run build`, then `npm run lint` again
- `npm run db:reset`, then `npm run test:int -w @poke-life/api` (268)
- `node scripts/guards/guards.test.mjs` (86/86)
- `npx playwright test` (14/14)
- `pr-title.mjs`, `plan-scope.mjs` (route `fix`, 7 files) and `harness-change.mjs`

Logs: [pr/64/6adde19/fix-20261217T170509Z](https://github.com/KaneNguyen03/poke-life/tree/486ccce86b3c94509c2623cacc7c501fca766cd8/pr/64/6adde19/fix-20261217T170509Z). It holds the break logs before and after, the diffs, the clean-clone logs, `diff-from-064bdbe.txt` and `reverted-463da4a.txt`.


