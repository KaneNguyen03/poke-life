## Comment 7809209789 at 2026-12-17T14:30:15Z

https://github.com/KaneNguyen03/poke-life/pull/64#issuecomment-7809209789

### QA fixes for review 6392167290, and verification at 064bdbe

| Finding | Status | Commit |
| --- | --- | --- |
| S1 an inert control read as cut off (A7b) | fixed | `96d2908` |
| S2 cuts near an edge missed (A12a–c, M43 cells), and no limit named | fixed: points plus `## Tradeoffs` | `72fb5ce` |
| N1 a cover named as a cut (A2) | fixed | `333def0` |
| N2 a label cut inside its own control (A3) | fixed | `463da4a` |
| N3 the guard and `#` names, and one NUL byte (G11, G12) | fixed | `8c3486b` |
| N4 the second header case's title | fixed | `e6cff3c` |

`064bdbe` merges `main` at `505f810` (#63). That merge changes four harness files and none of this PR's seven. Against `main` the PR is still those 7 files (+153/−35), and `e2e/` differs only in `header.spec.ts`.

Logs: [pr/64/064bdbe/fix-20261217T142636Z](https://github.com/KaneNguyen03/poke-life/tree/cd7b12595c724c143ca9784247019558c93a364b/pr/64/064bdbe/fix-20261217T142636Z). The folders are:
- `before-b5d4447/`: each break on the reviewed head.
- `steps/`: each finding's own check.
- `after/`: every break on the final probe.
- `guard/`: the guard breaks.
- `repeat10.log`, `verify/` and `breaks/`.

### Red on b5d4447

Each command is `npm run build -w @poke-life/web && npx playwright test e2e/header.spec.ts` with the review's diff applied.

| Break | b5d4447 |
| --- | --- |
| A7b, `pointer-events-none` on Sign in | exit 1: "Sign in cut off", "Đăng nhập cut off" |
| A12a, A12c, the pill `h-9 overflow-hidden` | exit 0, both (missed) |
| A12b, the pill `max-w-[85px]` | exit 1 only at 390 px 200 % ("vi cut off") |
| A2, a transparent div over the header's top | exit 1: "Poke Life cut off" in 18 cells (a cover, named as a cut) |
| A3, the cart `max-w-14 overflow-hidden` | exit 1, but only "0 past the edge", in 10 cells |
| M43 | no line for vi 360 px signed in, and no "Orders" at en 390 px signed in |
| G11 `odd#name.ts`, G12 a `.ts` file with a NUL byte | `theme.test.ts` passes, both missed |

### What changed in the probe (`notDrawnWhole`)

- **S1:** while a control is sampled, it gets `pointer-events: auto !important` inline. Its own inline value and priority are put back afterwards.
- **S2:** besides the 27 grid points, it samples 1 px inside the middle of each side.
- **N1:** where the browser finds an ancestor of the control, the control is "cut off". Where it finds anything else, the control is "covered by" that element, named by its text or its tag.
- **N2:** a label whose text range, from the file's `textBox`, runs more than 1 px past its control's box across is "cut off".
- **N3** (`theme.test.ts`): files are read by `path.join` from the web root and skipped only when they are not valid UTF-8 (`isUtf8`).
- **N4:** the second case's title now names everything it asserts. The first case's title names "covered".

### Green on 064bdbe, every break on the final probe

| Break | Result | Reported |
| --- | --- | --- |
| head | exit 0, 2 passed | none |
| A7b | exit 0, 2 passed | none |
| A6, P4, P5, P6, P7 | exit 0, 2 passed each | none |
| A12a, A12c | exit 1, 2 failed each | "en cut off", "vi cut off" in all 18 cells |
| A12b | exit 1, 2 failed | "vi cut off" in every English cell and "en cut off" in every Vietnamese cell (both at 390 px 200 %). In Vietnamese the pill cuts 3 px off the left of "en": the group starts at 93 px and the button at 90 px in the review's `pill-A12b-vi.json` |
| A2 | exit 1, 2 failed | "Poke Life covered by div" (18 cells); "Cart0 covered by div" (6), where the 32 px overlay reaches the absolute cart's top edge |
| A3 | exit 1, 2 failed | "Cart0 cut off", "Giỏ hàng0 cut off" in all 18 cells |
| M43 | exit 1, 2 failed | "Cart0 cut off" (en 390 px 200 %), "Orders cut off" (en 390 px 200 %, signed in), "Giỏ hàng0 cut off" (vi 320 and **360** px signed in, vi 390 px 200 %), "Đơn hàng cut off"; nothing at en 320 or 360 px |
| M38 | exit 1, 2 failed | "Poke Life covered by Cart0", "Poke Life / Cart0" |
| M39, M40, M41 | exit 1, 2 failed each | as before |
| M44 | exit 1, 1 failed, 1 passed | the long name "past the edge" |
| P1, P2a, P2b | exit 1, 2 failed each | "Build a bowl cut off" |

The guard, with `npx vitest run src/app/theme.test.ts -t "shadow token"`:

| Break | Result |
| --- | --- |
| head | 1 passed |
| G11 | 1 failed: `src/shared/ui/odd#name.ts: shadow-md` |
| G12 | 1 failed: `src/shared/ui/withnul.ts: shadow-md` |
| G7-js, G7-html | 1 failed each, naming the file |
| `main`'s three sources | 1 failed, the same 7 hits |

**Ten runs** of `npx playwright test e2e/header.spec.ts --repeat-each=10` on the head: 20 of 20 passed, 1.4 min.
- First case: 4.3, 4.1, 4.3, 4.3, 3.8, 3.6, 5.2, 4.9, 3.6 and 3.6 s.
- Second case: 3.0, 3.4, 3.3, 2.4, 2.7, 2.5, 2.5, 2.6, 3.4 and 2.7 s.

### The limits, now in the body's `## Tradeoffs`

The probe cannot see:
- a cut that clears both the 27 points and the four mid-side points, which means a corner only;
- any point outside the viewport;
- a control with no box (so `sr-only`) or that `checkVisibility` calls hidden;
- any element that is not a link or button, which is checked by its box only;
- a label cut on the vertical axis inside its own control;
- any browser but Chromium.

A cut whose missed points all land on a sibling reads "covered by" it, and still fails. The guard also reads untracked files that git does not ignore, so a local leftover can turn it red on one machine.

### Checks: a clean clone of 064bdbe (`scripts/qa/scratch.sh`)

| Step | Exit |
| --- | --- |
| `npm ci`, `npm run lint`, `npm run typecheck` | 0, 0, 0 |
| `npm test` (web 440) | 0 |
| `npm run build`, then `npm run lint` again | 0, 0 |
| `npm run db:reset`, `npm run test:int -w @poke-life/api` (268) | 0, 0 |
| `node scripts/guards/guards.test.mjs` (86/86) | 0 |
| `npx playwright test` (14/14) | 0 |
| `pr-title.mjs`, `plan-scope.mjs` (route `fix`, 7 files), `harness-change.mjs` | 0 |

No existing assertion changed. The diff adds no comment, no bare shadow class and no bare `transition-*` class.


