| Way | Change, applied alone | OU | CO | DO | CT | every folder (new) | Job |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W0 | nothing | caught | caught | caught | caught | caught | green |
| W1a | shared set: `poke/module-boundaries` removed | **survived** | **survived** | caught | caught | **survived** | red |
| W1b | shared set: `poke/pure-imports` removed | caught | caught | **survived** | **survived** | caught | red |
| W2a | `apps/api/eslint.config.js`: off for `src/modules/orders/**` | **survived** | caught | caught | caught | **failed otherwise** | red |
| W2b | `apps/api/eslint.config.js`: off for `src/common/**` | caught | **survived** | caught | caught | **failed otherwise** | red |
| W2c | `packages/domain/eslint.config.js`: off for `src/**` | caught | caught | **survived** | caught | caught | red |
| W2d | `packages/contracts/eslint.config.js`: off for `src/**` | caught | caught | caught | **survived** | caught | red |
| W2e | `apps/api/eslint.config.js`: off for `src/modules/payments/**` (review B1b) | caught | caught | caught | caught | **failed otherwise** | **red** (was green) |
| N2b | `apps/api` `lint` adds `--ignore-pattern 'src/modules/realtime/**'` (C3a's form) | caught | caught | caught | caught | **failed otherwise** | **red** |
| N2c | a nested `src/modules/auth/eslint.config.js` that turns the rule off (B7b's form) | caught | caught | caught | caught | **failed otherwise** | **red** |
| N2d | `/* eslint poke/module-boundaries: "off" */` at the end of `catalog.module.ts` (E2b's form) | caught | caught | caught | caught | **failed otherwise** | **red** |
| W3a | root `lint`: `true` | **survived** | **survived** | **survived** | **survived** | **survived** | red |
| W3b | `apps/api` `lint`: `true` | **survived** | **survived** | caught | caught | **survived** | red |
| W3c | `packages/domain` `lint`: `true` | caught | caught | **survived** | caught | caught | red |
| W3d | `packages/contracts` `lint`: `true` | caught | caught | caught | **survived** | caught | red |
| W4a | shared set: `poke/module-boundaries` lowered to `warn` | **failed otherwise** | **failed otherwise** | caught | caught | **failed otherwise** | red |
| W4b | shared set: `poke/pure-imports` lowered to `warn` | caught | caught | **failed otherwise** | **failed otherwise** | caught | red |
