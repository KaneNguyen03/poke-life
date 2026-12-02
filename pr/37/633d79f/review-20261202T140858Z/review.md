# Review 6152418241 on #37

- Reviewed commit: `633d79f849aa5ef937b70be7c78edaf09a980fe0`
- Submitted: 2026-12-02T14:08:58Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/37#pullrequestreview-6152418241

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `633d79f849aa5ef937b70be7c78edaf09a980fe0`, level with `main` `8d4f069`. The head did not move during the review.

## Summary

The guard does what it claims on today's tree:
- 37 files checked, 0 refused;
- a v1-style spec is refused with `[v1:M1] FAIL …`;
- in CI it runs from the base's copy, so a PR that weakens it is still refused.

The planted case is caught, and 19 of my 20 mutants of the rule fail `guards.test.mjs`.

There are four Should-fix items:
1. Honest files that check only through Testing Library `getBy*` queries, an assertion helper imported from another file, or `expectTypeOf(...).returns…` are refused.
2. Deleting the CI step leaves M1 `done` and every check green.
3. The top-level `e2e/` folder, which plan PRs 11–14 fill, is not scanned.
4. One added comment.

None of them makes `main` worse than it is today, so they are conditions, not Blockers.

## Reproduced (scratch clone of `633d79f`, Node 26.13.1)

```
node scripts/guards/no-exists-only-tests.mjs     -> 37 checked, 0 refused
node scripts/guards/guards.test.mjs              -> 75/75
node scripts/guards/defect-register.mjs          -> 31 entries (11 done, 3 gone-by-design, 1 cut, 0 needs-decision, 16 pending), 0 problems
node scripts/guards/defect-register.test.mjs     -> 14/14
```

CI at `633d79f`: every check green (run 46896357994 and the PR checks).

## 1. Over-refusal (honest files, run through `checkText`)

These pass:
- `toEqual`, `toStrictEqual`, `toThrow`, `rejects.toThrow`, `toHaveBeenCalledWith`, `toHaveBeenCalledTimes`, `toMatchObject`;
- `node:assert` (`assert.equal`, `assert.deepEqual`, `assert(expr === true)`);
- `expect.soft`, an `it.each` table, `toMatchSnapshot`/`toMatchInlineSnapshot`;
- Playwright `expect(page).toHaveURL` and `expect(locator).toBeVisible`;
- a `describe` with nested `beforeEach`/`afterEach`;
- a multi-line `expect(\n…\n)\n.toEqual(…)`;
- `expect(f(x)).toBeTruthy()` and `expect(find(…)).not.toBeNull()` (a call, not a bare name);
- supertest `.expect(200)`.

These are **refused**:

| Honest file | Guard says |
| --- | --- |
| Testing Library, only `screen.getByText('705 kcal')` (it throws when absent) | `no assertion at all` |
| Testing Library, only `screen.getByRole('button', { name: 'Add to cart' })` | `no assertion at all` |
| only a helper from another file: `await expectProblem(await get('/x'), 404, 'NOT_FOUND')` | `no assertion at all` |
| `expectTypeOf(parse).returns.toEqualTypeOf<Env>()` | `only "exists" checks: 1x expectTypeOf(...) with no matcher` |
| Vitest `assertType<Env>(parse({}))` | `no assertion at all` |
| chai style `expect(x).to.equal(1)` (Vitest supports it) | `1x expect(...) with no matcher` |

## 2. Under-refusal (v1-style files)

These are refused:
- only `toBeDefined`;
- `toBeTruthy` on the subject or on `this.service.repo`;
- `expect(x)` with no matcher, including `const r = expect(x); r.toBeDefined()`;
- `it` with an empty body;
- `test.todo`/`it.todo` only;
- `not.toBeUndefined`/`not.toBeNull`;
- `assert(x)`/`assert.ok(x)`;
- a stronger matcher in a `//` line comment or a `/** */` block at line start.

These **pass**:

| v1-style file | Why |
| --- | --- |
| `it.skip(…)` only, `xit(…)` only, `describe.skip(…)` only, with a real `toBe` inside | skip is not read |
| `expect(c).toBeDefined(); // TODO expect(c.find()).toEqual([])` | a trailing comment counts (stated in the README) |
| `expect(c).toBeDefined(); /* expect(c.find()).toEqual([]) */` | an inline block comment counts |
| test title `'expect(controller.find()).toEqual([]) some day'` with only `toBeDefined` | a string counts (stated) |
| one real test plus twenty `should be defined` tests | the rule is per file |
| `expect(service).toBeInstanceOf(CustomerService)` only | not treated as "exists" |
| `expect(typeof c).not.toBe('undefined')`, `expect(true).toBe(true)` | not treated as "exists" |
| `s.expect(1)` on any object, or `fakeRuleTester.run()` | any `.expect(` and any `*RuleTester.run(` count |

## 3. Wiring

- `guards-selftest` is a required check on `main` (`branches/main/protection/required_status_checks`) and runs on every PR and every push to `main` (`.github/workflows/pr-guards.yml`).
- The new step extracts the base's guards and runs `/tmp/guards/scripts/guards/no-exists-only-tests.mjs` with `GUARDS_REPO` set to the checkout.

I made a PR-shaped commit on `633d79f` that adds `apps/api/src/modules/catalog/catalog.service.test.ts` (only `expect(new CatalogService()).toBeDefined()`) and also edits the guard to `process.exit(0)`. I ran the step as CI does, with `extract-base.sh 633d79f <dir> HEAD`:
```
guards: from the base commit 633d79f
[v1:M1] FAIL apps/api/src/modules/catalog/catalog.service.test.ts: only "exists" checks: 1x expect(...).toBeDefined()
no-exists-only-tests: 38 checked, 1 refused
step exit=1
```
The PR's own weakened copy would have exited 0. The base-copy wiring therefore works.

## 4. Planted case

Main's runner, as CI runs it (`--base 8d4f069 --only v1-m1-should-be-defined-test`):
```
baseline pass (0.1 s): node scripts/guards/no-exists-only-tests.mjs
CAUGHT   v1-m1-should-be-defined-test (guards-selftest, exit 1, 0.1 s) [v1:M1] FAIL apps/api/src/health/health.module.test.ts: only "exists" checks: 1x expect(...).toBeDefined()
```
The register counts M1 done only through this case: M1 now has no `needsDecision`, and `statusOf` derives `done` from the case.

Removing the guard step does **not** make the case survive; see SF2.

## 5. My mutants of the rule (20, each run against `guards.test.mjs`)

19 of my 20 mutants are caught:
- `toBeDefined` no longer weak;
- `toBeTruthy` weak whatever the subject, or never weak;
- comments not stripped, or only `//` stripped;
- "no matcher" counted strong;
- `not.toBeNull`/`not.toBeUndefined` no longer weak;
- `not` ignored;
- `assert(x)` never weak;
- supertest `.expect` or `RuleTester` not counted;
- a weak-only file passes;
- a file with no assertion passes;
- `.spec` files, `packages/` or `.tsx` files not scanned;
- `expect.soft` not recognised;
- `rejects`/`resolves` not followed;
- exit 0 on refusal.

**Survivor:** treating *every* single-argument `assert.<method>(bareName)` as weak, not only `assert`/`assert.ok`. This is low impact; see Notes.

## 6. Decision 13 and comments

- **Decision 13** (`docs/decisions.md:20`) records what Kane chose: a small CI guard proves M1, rather than the unit job plus the coverage gate. See the Notes for two small points.
- **Comments:** one is added; see SF4.

## Should fix

**SF1. The guard refuses honest test styles that a coming web or contracts PR is likely to use.** A file whose only checks are Testing Library queries (`getByText`, `getByRole` throw when the element is absent) is refused as "no assertion at all". So is a file that asserts only through a helper from another file. `expectTypeOf(x).returns.toEqualTypeOf<T>()` and `.parameter(0)…` are refused as "with no matcher", because `CHAIN` needs the matcher right after the call. `assertType<T>(…)` is refused.

The `apps/web` tests on `main` pass today only because each file also has an `expect`. Plan PRs 9b, 10 and 12 add React component tests, and a refused honest file is how a guard gets switched off (#16).

Suggested fix:
- count `getBy*`, `getAllBy*`, `findBy*` (awaited) and `assertType(` as strong;
- let `expectTypeOf(...)` follow property steps (`.returns`, `.parameter(n)`, `.resolves`) to its matcher;
- for helpers, either name an allowed list of helper calls, or say in the README that a helper-only file needs one direct assertion.

**SF2. Deleting the CI step leaves M1 `done` and everything green.** The planted case runs `node scripts/guards/no-exists-only-tests.mjs` directly, not the `guards-selftest` step. On a commit after `633d79f` that removes the whole step from `pr-guards.yml` (`grep -c no-exists-only-tests .github/workflows/pr-guards.yml` → `0`):
```
CAUGHT   v1-m1-should-be-defined-test …            (planted-defects-v1 still green)
defect register: … 11 done …, 0 problems
v1 checks: 7/7 hold
```
That PR would only be labelled `harness`. The register would then claim M1 gone while nothing in CI refuses an exists-only file.

S8 has the same shape and is guarded by `runsExactly` in `v1-checks.mjs`. Suggested fix: add an M1 check there, that `guards-selftest` runs `no-exists-only-tests.mjs` from `/tmp/guards` with no `continue-on-error` or `if:`, plus a second planted case that deletes the step.

**SF3. The top-level `e2e/` folder is not scanned.** `SCOPE = ['apps', 'packages']` (`scripts/guards/no-exists-only-tests.mjs:7`). Plan PR 11 adds `e2e/**` and `ordering.spec.ts` (`docs/v2-plan.md:320,329`), and PRs 12–14 add to `e2e/**`. v1's M1 included exactly such a spec: inventory §5 M1, "The e2e spec tests a `Hello World` route that does not exist". Suggested fix: add `e2e` to `SCOPE` and to the self-test, as `taggedTests` in the register already does.

**SF4. An added comment outside the keep list:** `scripts/guards/guards.test.mjs:1298`, `// --- v1 M1: no test file whose only check is "exists" ---…`. The file already has 11 such separators, but this one is new. No other comment is added in `*.mjs` or `*.yml`.

## Notes

- **Skipped tests.** A file whose every test is `it.skip`, `xit` or `describe.skip` passes. That is outside the "exists" rule as written. The planted cases already catch a skipped `[v1:]` test, but no guard catches a fully skipped ordinary file.
- **Known limits of the text rule.** It is per file, so one real test lets twenty `should be defined` tests through. It counts assertions inside trailing comments, inline block comments and strings; the README states the string and trailing-comment cases. It accepts `toBeInstanceOf` on the subject and `expect(true).toBe(true)`, and counts any `.expect(` method and any `*RuleTester.run(`. These are acceptable for a "small guard", but each is a way back for M1 that the register does not know about.
- **Mutant survivor.** No self-test pins that only `assert(x)`/`assert.ok(x)`, and not, say, `assert.equal(x)` with one argument, are weak.
- **Decision 13.** "(Vietnam time)" is not part of the decision. The numbering jumps from 10 to 13, reserving 11 and 12 for #16 (`chore(claude): …`, still open). If #16 changes or closes, the gap stays, because entries are never edited.
- **Harness tests not checked.** The harness's own `scripts/**` and `evals/**` `*.test.mjs` files are not checked, as the author states.

## Conditions

This head can merge. SF1 should land before the next web PR with component tests (plan PR 9b or 10). SF2 and SF3 should land in the same follow-up, and SF4 is a one-line delete.

## What I could not verify

- I did not run Testing Library, Playwright or chai themselves. The fixtures above were judged by the guard's text rule, which is all it reads.
- I did not re-run the full CI. It is green at `633d79f`.

Verdict: pass with conditions

