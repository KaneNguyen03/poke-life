# Review 6153426839 on #37

- Reviewed commit: `46f179a08902a4c919e0a59df4d9a189df6ee703`
- Submitted: 2026-12-02T15:04:22Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/37#pullrequestreview-6153426839

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `46f179a08902a4c919e0a59df4d9a189df6ee703`, level with `main` `54ed73e`. The head did not move during the review.

## Summary

All four conditions from my review of `633d79f` are met:
- **SF1:** honest files that assert without `expect`, through Testing Library, a helper or type checks, now pass.
- **SF2:** deleting or weakening the CI step turns `v1-checks` and the new planted case red, and the guard fails when it finds no test files.
- **SF3:** `e2e/` is scanned.
- **SF4:** the comment is gone.

The merge of #35 kept both sides. `runsTests` classifies all 19 existing v1 cases correctly, and #35's tag rule still reports a test-based case without its tag. I found no Blocker and no Should-fix; the rest are Notes.

## Reproduced (scratch clone of `46f179a`, Node 26.13.1)

```
node scripts/guards/no-exists-only-tests.mjs   -> 37 checked, 0 refused
guards.test 75/75 · v1-checks 8/8 · defect-register.test 17/17
node scripts/guards/defect-register.mjs        -> 31 entries (11 done, 3 gone-by-design, 1 cut, 0 needs-decision, 16 pending), 0 problems
main's runner as CI runs it (--base 54ed73e --tier v1) -> planted defects (v1): 18/18 caught, 0 problems
```

That run includes `v1-m1-should-be-defined-test` (`[v1:M1] FAIL apps/api/src/health/health.module.test.ts …`) and `v1-m1-ci-step-removed` (`[v1:M1] FAIL: no step in guards-selftest runs exactly …`). CI at `46f179a`: every check green, including run 46905717389.

## 1. The rule, on fixtures (`checkText`)

**Honest, all pass (29 fixtures):**
- my six earlier refusals: `getByText` only, `getByRole` only, a helper from another file, `expectTypeOf(...).returns.toEqualTypeOf<T>()`, `assertType<T>()`, chai `to.equal`;
- `findByText`;
- `toEqual`, `toStrictEqual`, `toThrow`, `rejects.toThrow`, `resolves.toEqual`, `toHaveBeenCalledWith`, `toMatchObject`, `toEqual<T>(…)`;
- asymmetric matchers;
- `node:assert` methods;
- `expect.soft(…).toBe`, `expect.poll(…).toBe`;
- `it.each`, a snapshot, Playwright `expect(page).toHaveURL`, nested hooks, a multi-line chain;
- `toBeTruthy()` on a call;
- `not.toBeDefined()`;
- supertest `.expect(200)`;
- a `RuleTester.run` file.

**v1-style, refused:**
- `toBeDefined`, also with `await` in the subject and with no parentheses;
- `toBeTruthy` on a name or a property path;
- `expect(x)` with no matcher;
- `not.toBeUndefined`, `not.toBeNull`, `not.toBeFalsy`;
- `expect(...).resolves.toBeDefined()`;
- `expect.soft(c).toBeDefined()`;
- chai `to.exist` and `to.be.ok`;
- a stronger matcher only in a `//` line.

**Pass, though they prove no more than v1 did:**

| File | Why |
| --- | --- |
| only `assert.ok(service)`, only empty `it(…, () => {})` bodies, only `it.skip(…)` | no `expect(`, so outside the rule by design |
| one real `toBe` plus two `should be defined` tests | per file, by design |
| `toBeDefined(); // TODO expect(c.find()).toEqual([])` | a trailing comment counts (stated) |
| a title holding `expect(controller.find()).toEqual([])`, or holding `getByText(`, with only `toBeDefined` | a string counts (stated) |
| `expect(service).toBeInstanceOf(CustomerService)` | not an "exists" check |
| chai `expect(controller).to.not.be.undefined` | `undefined` is read as a strong matcher |

v1's M1 spec files were all `expect(x).toBeDefined()` files, so the defect as the inventory states it is refused. The by-design passes are listed under Notes.

## 2. SF2: the CI step

Each line below is one edit to `.github/workflows/pr-guards.yml` in the scratch clone, followed by `node scripts/guards/v1-checks.mjs`:

| Edit to the step | `v1-checks` |
| --- | --- |
| step deleted | `[v1:M1] FAIL: no step in guards-selftest runs exactly …` |
| `continue-on-error: true` | `FAIL: guards-selftest continues on error` |
| `if: false` | `FAIL: guards-selftest has an if:` |
| path changed to `scripts/guards/no-exists-only-tests.mjs` (the PR's copy) | `FAIL: no step … runs exactly` |
| `… || true` | `FAIL: no step … runs exactly` |
| `GUARDS_REPO: /tmp` | `FAIL: guards-selftest does not set GUARDS_REPO to the checkout` |
| `GUARDS_REPO` moved to another step | `ok`, but the guard then runs on the extracted copy, finds nothing and fails: `[v1:M1] FAIL no test file under apps/, packages/, e2e/ …`, exit 1 |
| the fallback step changed to copy the PR's guard always (`if true; then cp …`) | **`ok`** |
| an earlier step overwrites `/tmp/guards/…/no-exists-only-tests.mjs` | **`ok`** |

The last two are covered in the Notes.

## 3. SF3: `e2e/`

`e2e/ordering.spec.ts` with only `expect(page).toBeDefined()` gives:
```
[v1:M1] FAIL e2e/ordering.spec.ts: only "exists" checks: 1x expect(...).toBeDefined()
no-exists-only-tests: 38 checked, 1 refused   exit=1
```

## 4. The merge and the reconciliation

**`runsTests` (`scripts/guards/defect-register.mjs:16`)** over every v1 case:
- **test-based:** C1, D5 ×2, M3 ×2, S2, S4 ×2, S5 (vitest, `npm test`, `npm run test:int`);
- **not test-based:** C5, C6, D3, D7, M5, M6, S8 ×2, and both M1 cases (v1-checks or the guard script).

All 19 are right.

**#35's tag rule still bites.** I added a case `v1-d1-not-atomic` running `npm run test:int … -t '\[v1:D1\]'`, with no D1-tagged test. The self-test fails with `'v1-d1-not-atomic: no test tagged [v1:D1]'`. The rule now lives in the `tagRule` helper (`defect-register.test.mjs:18`). Its body matches `main`'s inline version line for line: no tagged file fails, and a `catches` pattern that matches none of the three renamed or moved titles fails.

**Nothing from either side was lost:**
- Every test title of `main`'s `defect-register.test.mjs` is still present; the head only adds two.
- `docs/quality/v1-defects.{json,md}` change only M1 (its `needsDecision` removed, so it is now `done` with both cases) and the counts.
- `evals/planted/README.md` changes only the case count (16 → 18) and the two new rows.
- `scripts/guards/README.md` adds the M1 paragraph and the M1 step in the `guards-selftest` row and the v1-checks list. #35's text is intact.

## 5. Mutants (28, each run against `guards.test.mjs`)

These are my 20 adapted to the new rule, plus 8 new ones. 26 are caught, among them:
- `toBeDefined` or chai `exist` no longer weak;
- truthy weak on any subject, or never weak;
- comments not stripped, or only `//` stripped;
- "no matcher" counted strong;
- `not.toBeNull`/`not.toBeUndefined` not weak;
- `not` ignored;
- `node:assert`, supertest, Testing Library or `expectTypeOf` not counted;
- `assert.ok` counted strong;
- a weak-only file passes, or a file with no `expect` refused;
- `.spec`, `.tsx`, `packages/` or `e2e/` not scanned;
- `resolves`/`rejects` or chai words not followed;
- the chain stopping after its first step;
- exit 0 on refusal;
- zero files passing.

Two survive; see the Notes.

## 6. Comments

None added. The only added lines starting with `#` are a Markdown heading in `evals/planted/README.md` and a context line inside the new `defect.patch` fixture.

## Notes

- **The by-design gap.** A file with no `expect(` passes. So a file of empty `it` bodies, `assert.ok(service)`-only checks or `it.skip`-only tests passes, and so does a file with one real test beside many `should be defined` tests. v1's own M1 files all used `expect(x).toBeDefined()` and are refused, so this is not M1 as the inventory states it. It is the "empty test file" the brief worried about, and the README says so.
- **chai `to.not.be.undefined`** is not treated as an "exists" check. Chai is not used in this repository.
- **The fallback step.** "Use this PR's copy of the M1 guard when the base has none" can be edited to copy always. An earlier step could also overwrite the base copy. `v1-checks` passes both. This is the same exposure every guard in `pr-guards.yml` has, and the workflow header says so. Once #37 is on `main` the base always has the guard, so the fallback step could be removed in a follow-up.
- **`runsTests` misses some runners.** It does not recognise `npx playwright test` or `node --test`. A Playwright v1 case from plan PR 11 would escape #35's tag rule: my `v1-d1-not-atomic` case changed to `npx playwright test e2e` no longer reports a missing tag. Widen the pattern when PR 11 adds e2e cases.
- **Surviving mutants.** `not.toBeFalsy()` on any subject treated as weak, and `expect.soft` not recognised. Under the new rule the second only matters for a file whose every check is a weak `expect.soft(...)`.

## What I could not verify

- I did not run Testing Library, Playwright or chai themselves. The guard reads text, and the fixtures were judged by it.
- I did not re-run the full CI. It is green at `46f179a`.

Verdict: pass

