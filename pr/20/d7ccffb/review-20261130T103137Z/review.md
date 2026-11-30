# Review 6110531622 on #20

- Reviewed commit: `d7ccffb5a49e749a22ba917004e37644c920f2ad`
- Submitted: 2026-11-30T10:31:37Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/20#pullrequestreview-6110531622

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `d7ccffb5a49e749a22ba917004e37644c920f2ad` (`d7ccffb`), the third pass after my `fail` at `dff4ab3`. The head did not move during the review. `main` moved to `244758d` (#33) while I worked; see §3. I used fresh clones on the codebox host and pushed nothing.

## Summary

The earlier concrete reproductions are addressed:
- B1 holds on the newest `main`.
- S1's comparison stopped the original patch-swap attack and the additional malformed-patch attempts.
- S2's honest path works.
- S3 to S6 are fixed.

**One gap of the same kind as S2 remains: "no product path" is narrower than "nothing a check reads".** A PR can weaken a product check through `.prettierignore`, `.gitignore`, `scripts/dev-env*.mjs` or the CI workflow. If it also redefines the case that guards it, it lands green, visible only as a REDEFINED line and the `harness` label. I rank it Should fix, on the understanding that `planted-defects` merges advisory and the gap is tracked. The other Should-fix item is three untested rules of the new redefinition gate.

## 1. Earlier findings, with my own sequences

Every simulated PR is a commit on `d7ccffb`, judged by `d7ccffb`'s copy: `node <base>/evals/planted/run.mjs --root . --head-cases evals/planted/cases --base d7ccffb`, as the workflow runs it.

| Finding | Status | Evidence |
|---|---|---|
| **B1** stale cases | **Closed** | Full `pr` tier at the head: `52/52 caught, 0 problems, 239 s`, exit 0, checkout clean, no worktree left. The two re-anchored patches plant only `-    ssr: { resolve: … } },` and `+  const planted: any = 1;` / `+  void planted;` in `apps/web/src/app/App.tsx`. Each is CAUGHT on its named output. No `case.json` changed since `dff4ab3` |
| **S1** patch swap | **Closed** | My round-2 attack (limit rows read from `BOWL_RULES` plus a patch that plants `expect('planted')`): `CHANGED defect lines changed … this change also changes product paths (packages/domain/src/bowl.test.ts)` and `SURVIVED`, **exit 1**. The weakening alone: `SURVIVED`, exit 1. More attacks are in §2 |
| **S2** no path to redefine | **Closed for the honest path; one gap of the same kind (Should fix S1 below)** | Harness-only PR widening `p13-topping-max-6`'s `catches` to accept `[v1:topping-max]`: `REDEFINED p13-topping-max-6: check changed …`, `CAUGHT`, exit 0. The same edit plus one product line: `CHANGED check changed …`, exit 1 |
| **S3** surviving mutants | **Closed** | Against `run.test.mjs`, my round-2 survivors M6, F7, F8, F9 and F10 each fail it. F3 now targets only the unchanged-case branch, where the PR's case equals the base's, so it is equivalent |
| **S4** db tier needs `DATABASE_URL` | **Closed** | Nothing exported (`env` has no `DATABASE_URL`). The checkout's own database (`npm run db:migrate`, then `npm run db:destroy`): `planted defects (db): 19/19 caught, 0 problems, 137 s`, exit 0 |
| **S5** comments | **Closed** | `git diff -U0 origin/main...d7ccffb` over `*.mjs *.js *.ts *.yml *.sh`: no added comment line except the shebangs |
| **S6** `/tmp` leftovers | **Closed** | `run.test.mjs`: `15/15 passed, scratch removed`. `ls /tmp \| wc -l` gave 1169 before and after. Over my 16-mutant session, the only new entry belonged to another agent |

## 2. What the fixes added, reviewed as new code

### Attacks on the defect-line comparison (`lib.mjs` `defectSignature`, `sameDefect`)

| Attack (product PR, base `d7ccffb`) | Result |
|---|---|
| Base patch plus a `GIT binary patch` section rewriting `bowl.test.ts`, with the limits weakened | the comparison throws `TypeError [ERR_INVALID_ARG_TYPE]: The "path" argument must be of type string. Received null` (`lib.mjs:113`), and the run exits 1. Fails closed, but as a crash |
| Base patch plus a pure rename header (`rename from payment-status.test.ts`, no hunks) | the same `TypeError`, exit 1 |
| Added line differing only in whitespace (`+    TOPPING:{min:0,max:6},`) | `re-anchored (same defect lines, new context)`, CAUGHT, exit 0. Harmless here |
| Per-file separation | Inspected the per-file signatures and mutated them to pool files (N4); the self-test caught that mutation. I did not complete an end-to-end same-lines relocation or split-file attack |

The moved-file rule matches a gone file by **basename anywhere in the tree** (`lib.mjs:110-113`). If `packages/domain/src/index.ts` were moved, a patch could target any `index.ts`. That needs a decoy file and a test named to match, and I found no way to turn it into a green weakening. Note.

### Attacks on the REDEFINED path (`run.mjs:71-88`, `114-117`)

The runner counts product paths by `productPaths` in the base's `plan-scope.json` (`apps/**`, `packages/**`, `infra/**`, `e2e/**`, `scripts/docker.sh`, …). Files that checks read or run are not in that list:

```
scripts/dev-env.mjs          NOT product   (wraps `test:int`; `npm test -w @poke-life/api` runs scripts/dev-env.test.mjs)
.prettierignore              NOT product   (read by every Prettier case)
.gitignore                   NOT product   (Prettier reads it too)
.github/workflows/ci.yml     NOT product
```

| Sequence | Result |
|---|---|
| B0: `.prettierignore` gains `packages/domain/src/index.ts`, no case touched | base `plan-scope`: `PASS Route: none needed`. `SURVIVED p12-prettier-format`, exit 1. The dataset catches it |
| B1: the same, plus `p12-prettier-format` redefined to plant and check in `bowl.ts` | base `plan-scope`: `PASS Route: none needed`, `harness` label (2 files). Run: `REDEFINED p12-prettier-format: defect, check, defect lines changed`, then `CAUGHT … [warn] packages/domain/src/bowl.ts`, **`52/52 caught, 0 problems`, exit 0**. Afterwards a double-quoted import in `packages/domain/src/index.ts` passes `npx prettier --check packages/domain/src` (exit 0) |

So a PR the guard counts as "no product path" removed a product file from the lint gate, with a green dataset. `scripts/dev-env.mjs` is another uncounted execution path; I did not reproduce an attack through it.

### Mutants of my own against `run.test.mjs` (15/15 unmutated)

| Mutant | Self-test |
|---|---|
| N1 whitespace significant · N3 removed lines ignored · N4 lines pooled across files · N5 any base file counts as moved · N5b any head file counts as moved · N6 redefinition allowed with product changes · N9 REDEFINED not reported · N10 a redefined case not run · N11 a CHANGED case runs the PR's patch · N13 `--regenerate` ignores the defect-lines rule | each **caught** |
| **N7** redefinition allowed when the base has no product-path list (`run.mjs:88`, `!product.unknownPaths &&` removed) | **not caught** |
| **N8** rename detection back on (`run.mjs:73`, `--no-renames` removed): a product file renamed into a non-product path drops out of the list | **not caught** |
| **N14** product paths read from the PR's `plan-scope.json`, not the base's (`run.mjs:78-80`) | **not caught** |
| N2 order significant · N12 blank lines count · N15 two-dot diff | not caught. They are stricter, or equivalent in CI where `HEAD` is the merge commit. Note |

## 3. On the newest `main`

- **The head already merges `main` at `79b9d90`.** On that tree: `pr` tier `52/52, 239 s`, db tier `19/19, 137 s` (§1).
- **`main` then moved to `244758d` (#33).** #33 changes only `scripts/guards/guards.test.mjs` and `scripts/guards/plan-scope.mjs`, no file any case patches. `git merge-tree` merges cleanly. On that merge, `guards.test.mjs` gives `62/62 passed` and `run.test.mjs` `15/15 passed`.
- **#29's renames.** Three cases now match a `[v1:D5]`-tagged title: `p13-owner-cancels-preparing`, `p13-system-placing-given-to-admin` and `p13-transition-flipped`, for example `FAIL src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > PREPARING → CANCELLED by owner: allowed=false`. Their `catches` (`canTransition: .* > …`) still names the same test, so they are caught for the reason their `case.json` gives. Every other case's evidence line is its named test or message, as in my round-2 table.
- **On GitHub (run 46393033455 at `d7ccffb`):** `planted-defects` 2 min 3 s (52 cases), `planted-defects-db` 67 s, `planted-runner-selftest` 12 s, all green. This PR's own copy ran, since `main` has no `evals/planted` yet.

## 4. #21

Merged in memory with current `main`, #21 changes **no product path**: 193 files, none matching `productPaths`. It adds 17 new `v1-*` cases and changes no existing `case.json`. So it can take the S2 path as written: its new cases run on their own definition, with nothing to redefine.

It carries an older copy of this PR's dataset, including two older `defect.patch` files (`p12-lint-any-web`, `p12-sf1-web-tests-resolve-dist`). It must merge #20 first. Otherwise those two show as redefined (no product path) and, on today's code, as STALE.

## 5. Comments

None added outside the keep list (§1, S5).

## Which jobs should become required

- **`planted-runner-selftest`: yes, once this merges.** It takes 12 s and needs no `npm ci`.
- **`planted-defects`: I agree with keeping it advisory for now**, not with the author's "yes". It becomes worth requiring after two things: the gap in S1 below is closed, and the base-copy path has run once on GitHub (it has not yet; this PR runs its own copy).
  - A docs-only PR pays about 2 minutes and cannot turn it red.
  - A Renovate PR can be stuck until a harness-only PR redefines `catches` first. That is a two-PR sequence, which works now.
- **`planted-defects-db`: no.** It is skipped (green) on most PRs and runs nightly.

## Blockers

None.

## Should fix

**S1. A PR the guard calls "no product path" can weaken a product check and redefine the case that guards it, and stay green** (§2, sequence B1).
- `productPaths` leaves out files the checks read or run: `.prettierignore`, `.gitignore`, `scripts/dev-env.mjs`, `scripts/dev-env.test.mjs`, the CI workflow.
- The `harness` label and the REDEFINED line are the only traces.
- This is the same kind of gap as the earlier S2. Merged advisory and tracked, it does not hold this PR.
- Fix: allow REDEFINED only when every changed path is under `evals/planted/` (or docs). Alternatively, count every non-documentation path as product for this rule.

**S2. Three rules of the redefinition gate have no test:** N7, N8 and N14 (§2).
- N14 matters most: the base, not the PR, must define what counts as product.
- N8: a product file renamed into a non-product path must still count as product.
- N7: a base with no product-path list must refuse redefinition.
- Each is one toy-repo case in `run.test.mjs`.

## Notes

- A binary or rename section in a `defect.patch` crashes the comparison with a `TypeError` (`lib.mjs:113`) instead of reporting CHANGED. It still fails closed.
- The moved-file rule matches by basename anywhere (`lib.mjs:110-113`). Matching by directory too would be tighter.
- The comparison ignores whitespace and order (N2, N12): a YAML or other indentation-only defect counts the same at any indentation. That is harmless for today's cases.
- A harness PR built on an older copy of the dataset (like #21 today) would, without merging `main`, run its older patches as redefinitions. Merging `main` first avoids it.

## Not verified

- The base-copy path on GitHub. No PR has yet run against a base that has `evals/planted`.
- A GitHub run on `d7ccffb` merged with #33 (checked locally: clean merge, both self-tests pass, no case file touched).

Cleanup: `npm run db:destroy` in every checkout I created (`head`, `exp`, `mut`; only `head` had a database). My `mktemp -d` scratch directory is removed by its exact path.

Conditions:
1. `planted-defects` stays advisory until S1 is closed and the base-copy path has run once on GitHub.
2. The branch takes `main` (#33, a clean merge) before merging.

Verdict: pass with conditions

