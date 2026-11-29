### QA fixes for review of `980b31c`

The reviewed head is `980b31c`, with the agent-guidance commit `1148a5a` on top. The new head is `24cbf82`. `main` has not moved, so I made no merge.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 Four category maxima untested; generator reads `BOWL_RULES` | fixed | `63fadf5` |
| S2 `quoteBowl` gives no kcal for a recipe with an unavailable or over-max ingredient | fixed | `24cbf82` |
| N1 `nextPaymentStatus` doesn't know the payment method; `FAILED` + `ORDER_CANCELLED` is `null` | left (Note) | n/a |
| N2 Catalog values are trusted | left (Note) | n/a |
| N3 `tsx` not pinned for the live check | left (Note) | n/a |
| N4 An unknown id gives both `UNKNOWN_INGREDIENT` and `TOO_FEW` | left (Note) | n/a |

#### S1: category limits

I applied each mutation to `bowl.ts`, ran `vitest run --coverage` in `packages/domain`, then restored the file. The script is `qa/mutate.sh`. Besides the reviewer's five, I added the maxima lowered by one (PROTEIN, SAUCE and CRUNCH 2→1).

Red, at `1148a5a`:
```
SURVIVED  BASE max 1->2
SURVIVED  TOPPING max 5->6
SURVIVED  TOPPING max 5->4
SURVIVED  SAUCE max 2->3
SURVIVED  CRUNCH max 2->3
KILLED  PROTEIN max 2->1
SURVIVED  SAUCE max 2->1
SURVIVED  CRUNCH max 2->1
bowl.ts restored
```
SAUCE 2→1 and CRUNCH 2→1 also survived; the review did not list them.

The fix:
- `bowl.test.ts` now has a `LIMITS` table copied from §5.3 ("1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces, and up to 2 crunch"), not read from `BOWL_RULES`.
- For each category: exactly max is accepted, max + 1 gives only `TOO_MANY`, exactly min is accepted, and min − 1 gives only `TOO_FEW` (where min > 0).
- The property generator takes min and max from `LIMITS`. Its expected fee is the literal 30,000.

Green, at `24cbf82`:
```
KILLED  BASE max 1->2
KILLED  TOPPING max 5->6
KILLED  TOPPING max 5->4
KILLED  SAUCE max 2->3
KILLED  CRUNCH max 2->3
KILLED  PROTEIN max 2->1
KILLED  SAUCE max 2->1
KILLED  CRUNCH max 2->1
bowl.ts restored
```

#### S2: kcal of a signature bowl

`npx tsx@4.23.15 qa/s2.ts` uses a catalog of rice, salmon, edamame and shoyu, and the plan recipe (salmon × 2). It runs it once with salmon unavailable and once with salmon's `maxPortions` set to 1.

Red, at `1148a5a`:
```
quoteBowl, salmon unavailable: {"ok":false,"violations":[{"code":"UNAVAILABLE_INGREDIENT","ingredientId":"salmon"}]}
quoteBowl, salmon maxPortions 1: {"ok":false,"violations":[{"code":"INVALID_PORTIONS","ingredientId":"salmon","portions":2,"maxPortions":1}]}
recipeKcal exported: undefined
```

The fix adds `bowlKcal(catalog, recipe): number | null`, exported from the package index. It applies none of the order rules: availability, `maxPortions` and category limits are ignored. It returns `null` only when an id is not in the catalog. Its doc comment names it as the function PR 6 uses for §5.3's "computed from its recipe when it is read". `quoteBowl` and `bowlKcal` share one private helper, `sumLines`, so the Σ arithmetic is in one place. `quoteBowl` is unchanged from the outside: same signature, same results, same violation order. New tests:
- 705 kcal for the plan recipe;
- 705 kcal with salmon unavailable, and with salmon over its `maxPortions`;
- no category limits;
- `null` for an unknown id;
- the property test checks `bowlKcal === kcal` on every valid random bowl.

Green, at `24cbf82`. The first two lines show that `quoteBowl` still rejects these bowls, which is correct for ordering. The rest are the reviewer's arithmetic mutations, rerun now that the sums live in `sumLines`:
```
quoteBowl, salmon unavailable: {"ok":false,"violations":[{"code":"UNAVAILABLE_INGREDIENT","ingredientId":"salmon"}]}
quoteBowl, salmon maxPortions 1: {"ok":false,"violations":[{"code":"INVALID_PORTIONS","ingredientId":"salmon","portions":2,"maxPortions":1}]}
bowlKcal exported: function
bowlKcal, salmon unavailable: 705
bowlKcal, salmon maxPortions 1: 705
KILLED kcal ignores portions
KILLED kcal off by one
KILLED price ignores portions
KILLED rules fee ignored
KILLED fee 25000
KILLED unknown id not null
```

#### Notes

- **N1 (left).** Per §5.5 the method check belongs in PR 8's owner-only simulate endpoint, so the domain stays method-agnostic. PR 8 must check the method before calling, and treat `null` (for example `FAILED` + `ORDER_CANCELLED`) as "no payment change", not as an error. I'll carry this into the PR 8 section's notes.
- **N2 (left).** Integer, non-negative kcal and price and `maxPortions` in 1..5 are PR 3's SQL CHECKs (§5.3). The domain takes values from the database, so checking them again here would duplicate the rule.
- **N3 (left).** Pinning `tsx` would be a dependency added only for a one-off check, and the plan text is outside this PR's paths. I ran every check here with an explicit `tsx@4.23.15`. I suggest the coordinator add the version to the plan's live line.
- **N4 (left).** This is intended: an unknown ingredient can't be counted toward any category. PR 10's inline messages should expect both violations.

#### Full set, clean clone of `work` at `24cbf82` (Node 26.13.1, npm 11)

`npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run lint`: exit 0. Domain: 4 files, **193 tests passed**. Coverage: Lines 100 % (53/53), Branches 100 % (33/33).

Plan live check, rerun:
```
kcal: 705
false
true
```

Scope: only `packages/domain/src/{bowl.ts,bowl.test.ts,index.ts}`. No dependencies changed.

Not done here:
- This environment has no GitHub access, so I have not watched CI on `24cbf82`.
- `scripts/qa/save-log.sh` does not exist on this branch, so the logs (`s1-red/green`, `s2-red/green`, `full-run.log`, `live.txt`) are kept locally rather than on `qa-logs`.

Both commits after `980b31c` need a re-review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
