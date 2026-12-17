# planted defects (pr): 4/5 caught, 1 problems, 427 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p62-lint-common-imports-module | 62 | `npm run lint` | CAUGHT | 49.7 | 1:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
| p62-lint-module-edge-orders-users | 62 | `npm run lint` | CAUGHT | 49.1 | 4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries |
| p62-lint-pure-contracts-imports-node-fs | 62 | `npm run lint` | CAUGHT | 100.3 | 2:8  error  packages/contracts may import only its own files and zod, not "node:fs"  poke/pure-imports |
| p62-lint-pure-domain-imports-node-fs | 62 | `npm run lint` | CAUGHT | 92.5 | 1:8  error  packages/domain may import only its own files and no package, not "node:fs"  poke/pure-imports |
| p65-lint-module-edges-every-folder | 65 | `npm run lint` | FAILED_OTHERWISE | 76.8 |  |
