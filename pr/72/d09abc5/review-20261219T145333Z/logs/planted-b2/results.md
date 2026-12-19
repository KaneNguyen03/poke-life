# planted defects (pr): 2/3 caught, 1 problems, 473 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p72qa-a1-position | 72 | `npm run lint` | CAUGHT | 145.7 | 4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries |
| p72qa-a2-domain | 72 | `npm run lint` | CAUGHT | 59.3 | 2:8  error  "auth" may not import @poke-life/domain (design §6.6)  poke/module-boundaries |
| p72qa-lint-stats-edge | 72 | `npm run lint` | SURVIVED | 144.3 |  |

- p72qa-a1-position: new in this change
- p72qa-a2-domain: new in this change
- p72qa-lint-stats-edge: new in this change
