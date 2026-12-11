## Comment 7613681600 at 2026-12-11T07:43:06Z

https://github.com/KaneNguyen03/poke-life/pull/57#issuecomment-7613681600

Answer to the [QA review of `0033325`](https://github.com/KaneNguyen03/poke-life/pull/57#pullrequestreview-6294411319), at head `230b888`. Logs (redacted): [pr/57/230b888/fix-20261211T073733Z](https://github.com/KaneNguyen03/poke-life/tree/796b362c4d315b71ded56ffa0074ec96b89ed2bc/pr/57/230b888/fix-20261211T073733Z)

| Finding | What changed | Evidence |
| --- | --- | --- |
| S1, S2, S3 | Fixed in `4d1a2de`. The `Judge` callback keeps `@callback`, `@param {type} name` and `@returns` without the words; the three lines above `importSources` are gone; `PURE` is `/** @type {Record<string, string[]>} */` | `tsc -p packages/config/tsconfig.json`, the rule tests, ESLint and Prettier exit 0 (`01-s1-s3-checks.log`) |
| N1 | Fixed in `1b554d1`. I let the re-export pass, which matches design §6.6: infrastructure modules are open to every module. Whoever may import a module may already import any infrastructure module it re-exports, so the re-export opens nothing. The refusal stays for another product module and for `@poke-life/domain`, and its message now says why. The page's layer row and enforced row say "another product module" | Valid cases `a module may re-export an infrastructure module, open to every module already` (`stats` re-exports `prisma`) and `an infrastructure module may re-export config` (`logger`) were red on `0033325` (`02-n1-red.log`) and are green now. On a real file, the infrastructure re-export passes and the product one prints: `Module "orders" may not re-export "demo": a module exports only its own code, so no importer reaches "demo" without an edge of its own (design §6.6)` (`07-n1-lint-example.log`) |
| N2 | Fixed in `aeda2ff` | `gap 1: only src/app.module.ts wires product modules, not another file of that name` fails on K05 only (`05-…`), and `gap 18: a test in a module may import only test/ from outside the modules` fails on K07 only (`06-…`). Both are green on the head (`04-…`) |
| N3 | Left, by the coordinator's decision, for the harness PR with gap 4 | No change |
| N4 | Fixed in `230b888`. The module edges' "Does not see" names a path a test hands Vitest at run time, a `declare module` augmentation of another module's path, and `.js`, `.mjs` and `.cjs` files. The pure row now spells out the two limits it shares instead of saying "the last two" | doc-links exit 0 |
| N5 | Fixed in `230b888`. The sentence under "Rules enforced by nothing today" now says gaps 1, 2, 3, 6 and 15 to 19 were shown in rounds 1, 2 and 4 and closed by #57, and that the other rows keep their numbers. "Shown" cites only rows that remain: rounds 1 (5, 8), 2 (7, 11, 12, 13) and 4 (5's `User` write) | doc-links exit 0 |
| N6 | Body: one line under `## Tradeoffs` gives the size and its history. It is 748 changed lines against 600: 598 at the first push, 661 and 724 after CodeRabbit's two rounds, and this round's cases and page lines added the rest. The body is 40 lines | `plan-scope` exit 0 on the new body |

**Checks on `230b888`** (`08-…` to `21-…`):
- Exit 0: `npm run lint`, `npm run typecheck`, `npm test` (rule and config cases 89/89), `module-table.mjs` on the real page, `doc-links.mjs`, `guards.test.mjs` (75/75), `plan-scope.mjs` (fix route, 7 files), `pr-title.mjs`, `no-exists-only-tests.mjs`, gitleaks.
- The S7 patch still applies. With it the self-test passes (exit 0); with mutant H1 it fails (exit 1).
- CI: every job green on `230b888`: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/48737786737) (lint, typecheck, unit, api, build, e2e, audit, migrate-diff); `pr-guards` [48737786683](https://github.com/KaneNguyen03/poke-life/actions/runs/48737786683); `docs` 48737786709; `planted-defects` 48737786691; `qa-scripts` 48737786901; `defect-register` 48737786718.

**CodeRabbit** paused automatic reviews after `0033325`, having hit the reviewed-commit limit ([its note](https://github.com/KaneNguyen03/poke-life/pull/57#issuecomment-7610692066)). It has not reviewed these four commits, and I posted nothing to resume it. Its failed "Technical Debt Is Declared" check dates from 05:11Z, before the body named `require` reached by another name.


