# planted defects (pr): 2/6 caught, 4 problems, 50 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-lint-any-web | 12 | `npm run lint -w @poke-life/web` | CAUGHT | 22.1 | 7:18  error  Unexpected any. Specify a different type                                     @typescript-eslint/no-explicit-any |
| p12-lint-unused-var | 12 | `npm run lint -w @poke-life/domain` | CAUGHT | 4.1 | 5:7  error  'unusedPlanted' is assigned a value but never used  @typescript-eslint/no-unused-vars |
| p62-lint-common-imports-module | 62 | `npm run lint` | SURVIVED | 0.1 |  |
| p62-lint-module-edge-orders-users | 62 | `npm run lint` | SURVIVED | 0.1 |  |
| p62-lint-pure-contracts-imports-node-fs | 62 | `npm run lint` | SURVIVED | 0.1 |  |
| p62-lint-pure-domain-imports-node-fs | 62 | `npm run lint` | SURVIVED | 0.1 |  |
