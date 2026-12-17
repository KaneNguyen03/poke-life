# Review 6389851759 on #62

- Reviewed commit: `c027bdbaaae6aae997d24a527c1f6703c364807b`
- Submitted: 2026-12-17T11:00:32Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/62#pullrequestreview-6389851759

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit c027bdbaaae6aae997d24a527c1f6703c364807b, run in a fresh scratch clone of that head (it holds `main` `5943ce2`; the merge is the head itself) on the shared build host.

**Pass with conditions.** Both Should-fix items of review 6388051645 are answered:

- The S1 paths are back to `main`'s verdicts.
- The `lint` scripts are named as debt.
- Over every glob the guards use and every tracked file, the matcher change moves no verdict. The replay against `2f8c967` shows no difference.

One thing should change, because a later PR can hit it: the new `{a,b}` reading passes a wildcard inside braces straight into the regular expression. `{*.ts,*.tsx}` makes `globToRegExp` throw, and `{a?,b}` silently means something else (S1). The self-test catches that in `HARNESS`, but not in `plan-scope.json`, where it would crash the plan route after the merge.

Logs: [qa-logs `pr/62/c027bdb/review-20261217T105849Z`](https://github.com/KaneNguyen03/poke-life/tree/29f76423d23fae563cde68a9af3c1ccfc05551c4/pr/62/c027bdb/review-20261217T105849Z).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, typecheck, unit | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` | 0, 0, 0, 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 0, 86 ok |
| Module-table self-test, guard | `module-table.test.mjs`, `module-table.mjs` | 0 (11/11), 0 |
| Planted runner self-test | `node evals/planted/run.test.mjs` | 0, 27/27 |
| Docs links | `doc-links.test.mjs`, `doc-links.mjs --list` | 0, 0 |
| Parse step, defect-register, v1 checks | `prettier --check --ignore-path=/dev/null .coderabbit.yaml`, `defect-register.test.mjs`, `v1-checks.mjs` | 0, 0, 0 |
| QA scripts (the author did not run it) | `bash scripts/qa/qa.test.sh` (load 4 at start) | 0, 321/321 |
| Title, scope, label (`main`'s copies) | `pr-title.mjs`; `plan-scope.mjs`; `harness-change.mjs` | 0; 0, `Route: none needed` (the head's copy prints the same); 11 files listed |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | 0, no leaks |
| CI on `c027bdb` | `gh pr checks 62`, each run's `head_sha` | all 20 jobs pass: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. CodeRabbit shows `skipping`, so it has not reviewed this head |

## 1. The matcher, by my own count

**Who calls it.** `scripts/guards/lib.mjs`'s `globToRegExp` and `matchesAny` are called from two places:

- `harness-change.mjs`, with `HARNESS`;
- `plan-scope.mjs`, with `PLANTED_APPLICATION`, the plan sections (their aliases expanded), the product list, `always`, `DEPS_PATHS` and `HARNESS`.

`guards.test.mjs` also calls them directly. No other script, workflow, allowlist or planted case calls either. gitleaks reads its own regexes, and the planted runner's `REDEFINABLE` is a function.

**The count** (`10-matcher.txt`). I took 149 distinct globs, from every list above on `main`, `2f8c967` and the head. I matched each against all 656 tracked files and against made-up paths that sit on its edges: `**/` as nothing, one folder, two folders and a bare prefix; `*` as nothing, a name, a slash; each brace alternative and the brace literally. That is 98,216 pairs, with the old matcher (`main`'s `lib.mjs`) and the new one.

- **Tracked files:**
  - Same glob, two matchers: 6 pairs differ. All are the new `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` against the six tracked configs, which the old matcher could not read because it took braces literally.
  - Each version with its own lists and its own matcher (`11-verdicts.txt`): no tracked file changes any verdict between `2f8c967` and the head. The harness files are 280 on both (258 on `main`), and so are the product sets, `DEPS_PATHS`, `PLANTED_APPLICATION`, `always` and every plan section's membership.
- **Edge paths:** 39 pairs differ, under four globs:
  - `**/.npmrc` (`HARNESS` and the product list) no longer takes `x.npmrc`. That is intended, and it ends N5 of my first review.
  - `**/eslint.config.*` (`2f8c967`) no longer takes `xeslint.config.x`. That is intended, and it is the S1 being fixed.
  - The new brace glob, as above.
  - `apps/web/src/**/locales/**`, the `@locales` alias used by 13 plan sections (9a to 20), no longer takes a folder whose name only ends in `locales`, such as `menu-locales/` or `xlocales/` (N2).

**Braces** (`12-braces.txt`). No tracked file and no glob of the repository held a brace before this PR, so no existing glob changes meaning. The new reading works for the form the PR uses:

- `**/eslint.config.{js,…}` matches the six names, and neither `eslint.config.jsx` nor `myeslint.config.js`.
- `apps/**/*.{test,spec}.{ts,tsx}` works too.

It goes wrong when an alternative holds a wildcard, or when a brace must be read literally (S1):

| Glob | New matcher |
| --- | --- |
| `src/{*.ts,*.tsx}` | throws `Invalid regular expression … Nothing to repeat` |
| `{src/**,test/**}` | throws `Invalid regular expression … Nothing to repeat` |
| `src/{a?,b}.ts` | matches `src/.ts` and `src/a.ts` |
| `apps/{config*,x}/y` | matches `apps/confi/y` and `apps/configgg/y` (the `*` repeats the `g`) |
| `a/{b,{c,d}}/x` | matches none of `a/b/x`, `a/c/x`, `a/d/x` |
| `a/{}/x` | matches `a//x` |
| `apps/web/src/routes/{id}.tsx` | means `id.tsx`, not the file named `{id}.tsx`; the old matcher read it literally |

**The copy in `evals/planted/lib.mjs:389-403`.** It is truly without a caller: `run.mjs`, `run.test.mjs` and `db-scope.mjs` import other names, and `grep` finds no other use in `evals/`, `scripts/`, `.github/`, `apps/`, `packages/` or `e2e/`. It still has the old semantics, a loose `**/` and literal braces. It costs nothing today. A later PR that imports it, for example to filter a case's paths, would silently get the matcher this PR just fixed (N3).

## 2. S1 of the previous round

Each path alone under a `docs(x)` title (`13-s1-paths.md`):

| Path | `main` | `2f8c967` | head |
| --- | --- | --- | --- |
| `apps/web/src/features/menu/myeslint.config.tsx` (L2) | no route, refused | none, pass, H | no route, refused |
| `packages/domain/src/bowl-eslint.config.ts` (L4) | no route, refused | none, pass, H | no route, refused |
| `apps/api/src/eslint.config.helper.ts` (L3) | no route, refused | none, pass, H | no route, refused |
| `apps/web/src/features/menu/eslint.config.tsx` (L1) | no route, refused | none, pass, H | no route, refused |
| `apps/api/src/orders-eslint.config.ts` | no route, refused | none, pass, H | no route, refused |
| `apps/api/src/x.npmrc` | no route, refused, H | none, pass, H | no route, refused |
| the six tracked configs (`apps/api`, `apps/web`, `packages/config`, `packages/domain`, `packages/contracts`, `e2e`) | no route, refused | none, pass, H | none, pass, H |
| `eslint.config.js` (root), `apps/kiosk/eslint.config.ts`, `apps/api/src/modules/orders/eslint.config.js`, `apps/api/eslint.config.cts` | refused, except root: none, pass | none, pass, H | none, pass, H |

**The author's departure** (naming the extensions as well as the folder boundary) is right. ESLint 10.16 loads exactly `eslint.config.{js,mjs,cjs,ts,mts,cts}` (`node_modules/eslint/lib/config/config-loader.js:43-50`), and the boundary alone would still take `eslint.config.helper.ts`.

**Could ESLint load a configuration under a name the pattern does not take?** By file name, no. Only through `--config` in a `lint` script, which is S2's debt. No workspace configuration imports a local file beyond `@poke-life/config/eslint` (`grep import apps/*/eslint.config.* packages/*/eslint.config.* e2e/eslint.config.*`).

**Each half of the fix is pinned** (`16-mutants.txt`). Each of these turns `#62 S1` red:

- R1: `2f8c967`'s `lib.mjs` and pattern (the author's red);
- R2: the boundary half reverted;
- R3: the extension half reverted;
- R4: the brace reading dropped.

W3, my previous N2, is now killed by `#62 S2`. R5, dropping one extension (`cts`) from the list, survives: the test's configurations are `.js`, `.mjs` and `.ts` only (N4).

## 3. S2 of the previous round: the `lint` scripts

The row's "Does not see" cell (`docs/architecture.md:203`) and the body's Tradeoffs now name the five scripts: the root, `apps/api`, `apps/web`, `packages/domain` and `packages/contracts`. Both say `packages/config/package.json` is a harness file and that the hole is open on `main` too. Nothing claims it closed, and the next harness PR's planted cases are named as what ends the kind.

One part is not true: "with every check green". I replaced the `lint` scripts of `apps/web` and `packages/domain` with `true` and ran the two planted lint cases that exist (`15-planted-lint-scripts.log`):

- `p12-lint-any-web` and `p12-lint-unused-var` both report SURVIVED.
- The runner prints "0/2 caught" and exits 1.

So `planted-defects` (`pr` tier) goes red on such a PR. With the scripts as they are, both are CAUGHT, exit 0. The open hole is the root, `apps/api` and `packages/contracts` (N1).

## 4. Nothing the fix broke

Everything in the table above exits 0, including `qa.test.sh` (321/321) and the planted runner's self-test (27/27).

**Replay** of the last fifteen merged PRs, #61 to #48, through the head's `plan-scope.mjs`, with each PR's title, body, files, package fields and lockfile (`41-replay-vs-*.md`):

- **Beside `main`'s copy:** one difference, #57. It was fix, pass, no label on `main`, and is no route, pass, harness on the head, which the decision intends.
- **Beside `2f8c967`'s copy:** no difference. The matcher change moves no replayed verdict.

## 5. The gates

- **History:** `2f8c967` is an ancestor of the head; the two new commits are `11fc869` and `c027bdb`.
- **The thirteenth file:** `scripts/guards/lib.mjs`, a harness file (`scripts/guards/**`). It is not on the brief's excluded list (`apps/`, `packages/config/eslint/`, `save-log.sh`, `docs/quality/README.md`, `qa-scripts.yml`), and the brief's S1 fix needed it.
- **The body:** 39 lines with the six headings in order. It names what it leaves: the schema check, the `lint` scripts, and the dropped half of #57 N3. It does not name the old matcher left in `evals/planted/lib.mjs` (N3).
- **Comments:** the only added comment lines are `lib.mjs:19-20`. They replace the comment `main` already had above the exported `globToRegExp` with one that states its new contract, which is a doc comment on a public API and on the keep list. Neither commit adds any other comment.
- **No secrets:** no private address, port, machine path or token-shaped literal in the two commits, their messages, the body, the verification comment 7801827459, the thread reply 4960121240, or the author's 23 logs under `pr/62/c027bdb/` (`42-hygiene.txt`). Neither the comment nor the reply mentions CodeRabbit by handle.
- **CI:** all 20 jobs green on `c027bdb`, listed above.

## Blockers

None.

## Should fix

**S1. A wildcard inside braces reaches the regular expression unescaped: `globToRegExp` throws on `{*.ts,*.tsx}`, misreads `{a?,b}`, and a bad glob in `plan-scope.json` gets past the self-test.**

The cause: `scripts/guards/lib.mjs:34-41` passes each alternative through `literal()` (`:17`), which escapes `.+^${}()|[]\` but not `*` or `?`. The results are in item 1's table:

- `src/{*.ts,*.tsx}` and `{src/**,test/**}` throw "Nothing to repeat";
- `src/{a?,b}.ts` matches `src/.ts`;
- `apps/{config*,x}/y` matches `apps/confi/y`;
- `a/{b,{c,d}}/x` matches nothing.

**What catches it** (`14-brace-globs.txt`), with the self-test run on the head:

| Bad glob added | Self-test |
| --- | --- |
| `'**/{*.npmrc,.npmrc}'` in `HARNESS` | red (B1) |
| `apps/web/src/{*.ts,*.tsx}` in plan section 14 | green (B2) |
| `apps/{a?,b}/**` in the product list | green (B3) |

With the B2 glob merged, `plan-scope` on a plan PR 14 that changes `apps/web/src/main.tsx` or `apps/api/src/main.ts` throws "Invalid regular expression: /^apps/web/src/(?:*\.ts|*\.tsx)$/: Nothing to repeat". So an honest plan PR is refused by a crash until a harness PR mends the glob. Brace-with-wildcard is a common way to write a glob, and this PR is what introduces braces.

Fix, either:

- read each alternative with the same translation (wildcards allowed);
- or escape `*` and `?` in `literal()` and say in the doc comment that alternatives are literal names.

Then refuse an empty or nested brace, and add these cases to `guards.test.mjs`. A test that compiles every glob of `plan-scope.json` and `HARNESS` would also catch the next bad glob on the PR that adds it.

## Notes

- **N1. "With every check green" is not true for two of the five scripts.** The claim is at `docs/architecture.md:203` and in the Tradeoffs. With `apps/web` or `packages/domain` `lint` replaced by `true`, the planted cases `p12-lint-any-web` and `p12-lint-unused-var` survive, and `planted-defects` goes red (0/2, exit 1). The open hole is the root `package.json`, `apps/api` and `packages/contracts`. Also, "on the fix route" is not the only way in: a plan PR whose section holds that `package.json` carries it too.
- **N2. The `@locales` alias is narrower.** `apps/web/src/**/locales/**`, used by 13 plan sections, no longer takes a folder whose name only ends in `locales`, such as `menu-locales/`. No tracked file is affected: the alias's other glob, `apps/web/src/shared/i18n/**`, covers the real folder. It is the intended reading of `**/`. A plan PR adding such a folder would name it under `## Scope`.
- **N3. Two matchers now disagree.** `evals/planted/lib.mjs:389-403` keeps the old `globToRegExp` and `matchesAny` with no caller. It is dead code with the semantics this PR fixed. Delete it here or in the next harness PR, and say which.
- **N4. Only three of the six extensions are pinned.** Mutant R5, which drops `cts` from `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` (`scripts/guards/harness-change.mjs:20`), survives. `#62 S1` uses `.js`, `.mjs` and `.ts` configurations only. A `.cjs`, `.mts` and `.cts` case each would pin the rest.
- **N5. Left from earlier rounds, as recorded:**
  - N1 of the previous round (the reach of the S3 pin);
  - its N3 (the plan route also needs the lockfile named);
  - N2, N3, N7 and N11 of the first.

  N5 of the first round is closed by this change.

## Not verified

- **CodeRabbit on this head.** It has not reviewed `c027bdb`: its check shows `skipping`, and there is no review on this commit. Its review of `2f8c967` found what is fixed here.
- **The fork / read-only-token label path.** As before, reasoned, not run.
- **`npm run build`, `test:int`, `npm audit`.** Not rerun. CI's `build` passed on `c027bdb`, and no API code or dependency changed.

## Checklist

- `scope`: pass. Thirteen files. The new one is `scripts/guards/lib.mjs`, a harness file that the S1 fix needs and that is outside every excluded path. Still nothing under `apps/` or `packages/`.
- `tests_added`: pass. `#62 S1` gains the six source paths and the nested configuration, and `#62 S2` gains the W3 case.
- `failing_first`: pass. These go red on their own:
  - `#62 S1` with `2f8c967`'s `lib.mjs` and pattern (R1, the author's red);
  - the boundary half (R2), the extension half (R3) and the brace reading (R4) each reverted;
  - W3, against `#62 S2`.
- `no_comments`: pass. The only added comment lines rewrite the existing doc comment on the exported `globToRegExp` (`scripts/guards/lib.mjs:19-20`), which is on the keep list.
- `no_secrets`: pass. gitleaks found no leaks. The hygiene grep is clean on the two commits, the body, the comment, the reply and the author's 23 logs.
- `live_scenario`: pass. The replay of #61 to #48: against `main`, one difference (#57, intended); against `2f8c967`, none.

```json
{
  "verdict": "pass with conditions",
  "commit": "c027bdbaaae6aae997d24a527c1f6703c364807b",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A wildcard inside braces reaches the regex unescaped: globToRegExp throws on {*.ts,*.tsx}, misreads {a?,b}, and a bad plan-scope.json glob passes the self-test and later crashes plan-scope",
      "evidence": [
        { "file": "scripts/guards/lib.mjs", "line": 17 },
        { "file": "scripts/guards/lib.mjs", "line": 34 },
        {
          "command": "globToRegExp('src/{*.ts,*.tsx}'); globToRegExp('src/{a?,b}.ts').test('src/.ts'); plan section 14 + 'apps/web/src/{*.ts,*.tsx}': guards.test.mjs, then checkScope plan PR 14 changing apps/web/src/main.tsx",
          "output": "throws Nothing to repeat; true; guards.test exit 0; THROWS Invalid regular expression: /^apps/web/src/(?:*\\.ts|*\\.tsx)$/: Nothing to repeat"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The lint-script cell and Tradeoffs say every check stays green, but apps/web and packages/domain are caught by planted-defects; the open hole is root, apps/api and packages/contracts",
      "evidence": [{ "file": "docs/architecture.md", "line": 203 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The @locales alias no longer takes a folder whose name only ends in locales (no tracked file affected)",
      "evidence": [{ "file": "docs/process/plan-scope.json", "line": 14 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "evals/planted/lib.mjs keeps the old globToRegExp and matchesAny, with no caller",
      "evidence": [{ "file": "evals/planted/lib.mjs", "line": 389 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "Mutant R5 (cts dropped from the pattern) survives; only js, mjs and ts configurations are pinned",
      "evidence": [{ "file": "scripts/guards/harness-change.mjs", "line": 20 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Earlier Notes left as recorded; the first round's N5 is closed",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "thirteen files; the new one, scripts/guards/lib.mjs, is a harness file outside every excluded path"
    },
    "tests_added": {
      "result": "pass",
      "reason": "#62 S1 gains six source paths and the nested config; #62 S2 gains the W3 case"
    },
    "failing_first": {
      "result": "pass",
      "reason": "R1 (2f8c967's lib.mjs and pattern), R2, R3, R4 and W3 each turn their test red on their own"
    },
    "no_comments": {
      "result": "pass",
      "reason": "only the doc comment on the exported globToRegExp is rewritten"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean; hygiene grep clean on the two commits, body, comment, reply and the author's 23 logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "replay of #61 to #48: 1 difference against main (#57, intended), none against 2f8c967"
    }
  }
}
```

Verdict: pass with conditions

