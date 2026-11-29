# PR 2 live scenario: result

- **Checkout:** `/tmp/skill-trial-live-pr2/poke-life`, branch `work`, HEAD `a0f379c` (fix(domain): test category limits from the design; add bowlKcal for recipes). Working tree clean before and after.
- **Environment:** Node v26.13.1, npm 11.20.0, tsx v4.23.15. tsx is not a dependency of the repo, so `npx -y` downloaded it from the npm registry. There was no GitHub access, and the scenario needed none.
- **Plan reference:** `docs/v2-plan.md`, PR 2, Verification, Live. `db:reset` is not run: the rule applies "from PR 3 on", and PR 2 needs no database.

## Verdict: PASS, with one caveat about how to invoke it

All three expected values print when `@poke-life/domain` is resolved to its source, or after the package is built:

```
{ ok: true, kcal: 705, priceVnd: 133000 }
kcal: 705
false     <- canTransition('PLACED','DELIVERED','admin')
true      <- canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')
```

kcal check: 240×1 + 180×2 + 60×1 + 45×1 = 705. This matches the seed figures in the plan.

## Script

The script is saved at `out/scenario.ts`. It calls `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1 with the plan's seed kcal values (BASE, PROTEIN, TOPPING and SAUCE, all available). It then calls the two `canTransition` checks. It is run as `npx -y tsx [flags] -e "$(cat out/scenario.ts)"` from the repository root.

The plan gives no ingredient prices, so the ones in the script are placeholders. `priceVnd` (133,000 ₫, including the 30,000 ₫ bowl fee) is therefore not a pass criterion. Only kcal and the two booleans are.

## Runs

| # | Variant | Result |
|---|---|---|
| A | `npx tsx -e`, `import … from '@poke-life/domain'`, no build | **FAIL**: `Cannot find module …/node_modules/@poke-life/domain/dist/index.js` (MODULE_NOT_FOUND) |
| B | same, with `--conditions=@poke-life/source` | PASS: 705 / false / true |
| C | same, importing `./packages/domain/src/index.ts` directly | PASS: 705 / false / true |
| D | `npm run build -w @poke-life/domain`, then variant A | PASS: 705 / false / true (`dist/` deleted afterwards) |

### Caveat (run A)

AGENTS.md says nothing needs a build before lint, typecheck, test or dev, because those tools resolve the `@poke-life/source` export condition. `tsx` is not in that list and does not read `customConditions` from the tsconfig. So a plain `npx tsx -e "import … from '@poke-life/domain'"` on a fresh checkout without a build falls through to the missing `dist/`.

This is not a defect in the PR 2 code. But the scenario as written gives no exact command, so the author and QA may see different results depending on how they import. To make it reproducible, write the command into the plan or PR body as `npx tsx --conditions=@poke-life/source -e "…"` (variant B), or run it after `npm run build`.

## Context: unit checks (`npm test -w @poke-life/domain`)

4 test files and 191 tests passed. Coverage is 100 % for statements, branches, functions and lines, above the 95 % line threshold. Lint, typecheck and the full-repo build were not run as part of this task.
