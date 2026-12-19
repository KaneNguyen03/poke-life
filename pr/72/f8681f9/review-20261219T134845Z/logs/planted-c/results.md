# planted defects (pr): 1/1 caught, 0 problems, 210 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p72qa-lint-stats-edge | 72 | `npm run lint` | CAUGHT | 66.6 | 2:8  error  Module "stats" may not import module "users" (design §6.6)  poke/module-boundaries |

- p72qa-lint-stats-edge: new in this change
