# planted defects (pr): 1/2 caught, 1 problems, 392 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p72qa-lint-stats-edge | 72 | `npm run lint` | SURVIVED | 111.8 |  |
| p72qa-lint-stats-evasive | 72 | `npm run lint` | CAUGHT | 146.4 | 4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries |

- p72qa-lint-stats-edge: new in this change
- p72qa-lint-stats-evasive: new in this change
