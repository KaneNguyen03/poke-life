# planted defects (pr): 2/6 caught, 5 problems, 17 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p13-base-max-2 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.4 |  |
| p13-crunch-max-3 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.6 |  |
| p13-fee-25000 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  2 failed \| 171 passed \| 18 skipped (191) |
| p13-sauce-max-3 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.5 |  |
| p13-topping-max-4 | 13 | `npm test -w @poke-life/domain` | CAUGHT | 2.3 | Tests  1 failed \| 172 passed \| 18 skipped (191) |
| p13-topping-max-6 | 13 | `npm test -w @poke-life/domain` | SURVIVED | 2.3 |  |
| working tree |  | `` | DIRTY |  | M packages/domain/src/bowl.test.ts |
