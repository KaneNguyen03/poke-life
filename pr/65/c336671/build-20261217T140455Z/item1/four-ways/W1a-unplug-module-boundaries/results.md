# planted defects (pr): 4/6 caught, 2 problems, 453 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 26.9 | 7:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 3.8 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p62-lint-common-imports-module | 62 | `npm run lint` | SURVIVED | 101.5 |  |
| p62-lint-module-edge-orders-users | 62 | `npm run lint` | SURVIVED | 98.6 |  |
| p62-lint-pure-contracts-imports-node-fs | 62 | `npm run lint` | CAUGHT | 44.8 | 2:8  error  packages/contracts may import only its own files and zod, not "node:fs"  poke/pure-imports |
| p62-lint-pure-domain-imports-node-fs | 62 | `npm run lint` | CAUGHT | 47.1 | 1:8  error  packages/domain may import only its own files and no package, not "node:fs"  poke/pure-imports |
