# planted defects (pr): 6/6 caught, 0 problems, 392 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 17.9 | 7:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 4.2 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p62-lint-common-imports-module | 62 | `npm run lint` | CAUGHT | 67.8 | 1:8  error  src/common may not import a module ("orders")  poke/module-boundaries |
| p62-lint-module-edge-orders-users | 62 | `npm run lint` | CAUGHT | 86.3 | 4:8  error  Module "orders" may not import module "users" (design §6.6)  poke/module-boundaries |
| p62-lint-pure-contracts-imports-node-fs | 62 | `npm run lint` | CAUGHT | 79.0 | 2:8  error  packages/contracts may import only its own files and zod, not "node:fs"  poke/pure-imports |
| p62-lint-pure-domain-imports-node-fs | 62 | `npm run lint` | CAUGHT | 46.6 | 1:8  error  packages/domain may import only its own files and no package, not "node:fs"  poke/pure-imports |
