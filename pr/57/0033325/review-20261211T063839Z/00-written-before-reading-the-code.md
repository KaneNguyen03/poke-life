# Written before reading the rule's code (PR #57 review, head 00333253)

## Page examples on main b613d9f (docs/architecture.md, "Rules enforced by nothing today")

- G1: `apps/api/src/health/health.module.ts` importing `OrdersModule`; a new `src/stats/` folder (importing a module); a file placed directly in `src/modules/` that re-exports a module.
- G2: `orders.service.ts` adds `export type { SandboxScope } from '../demo/scope.js'`, and `payments` imports it from `orders`.
- G3: `catalog.service.ts` imports `type { SandboxScope } from '@poke-life/api/src/modules/demo/scope.js'`.
- G6: `packages/domain` `bowl.ts` adds `import type { Type } from '@nestjs/common'`; also `node:fs`.
- G15: `catalog/bridge.mts` imports `type { OrdersService } from '../orders/orders.service.js'` (and `.cts`, `.tsx`).
- G16: `catalog/src/bridge.ts` imports `../../orders/orders.service.js`.
- G17: `catalog.service.ts` exports ``() => import(`../orders/orders.service.js`)``.
- G18: `catalog.service.ts` imports `type { OpenApiModule } from '../../openapi/openapi.module.js'`.
- G19: contracts `common.ts` adds `import type { Type } from '@nestjs/common'`.

## Ways around (module -> module, pure -> framework/IO), not the page's examples

M1 `export * from '../orders/orders.service.js'`
M2 `export { OrdersService as X } from '../orders/orders.service.js'`; `export * as ns from`
M3 side-effect `import '../orders/orders.service.js'`
M4 type-only `import type`, inline `import { type X }`
M5 JSON / import attribute `import x from '../orders/x.json' with { type: 'json' }`
M6 path alias: package `imports` (`#...`), tsconfig `paths`, `@poke-life/api/dist/...`, bare `src/modules/...` via baseUrl
M7 `require.resolve('../orders/...')`, `import.meta.resolve(...)`, `new URL(..., import.meta.url)`
M8 triple-slash `/// <reference path="../orders/orders.service.ts" />`
M9 run-time string: Nest `moduleRef.get('OrdersService')`, `vi.importActual('../orders/...')`, `vi.mock('../orders/...')`
M10 extension globs: `.js/.mjs/.cjs/.jsx` file in a module, `.d.ts`
M11 folder the globs miss: dot folder `src/modules/catalog/.x/a.ts`, `src/common/modules/...`, `__tests__`
M12 `..` leave and re-enter: `../../modules/orders/...`, `../catalog/../orders/...`, `../../../src/modules/orders/...`, `../../../../api/src/modules/orders/...`
M13 `import x = require(...)`, `export import X = require(...)`
M14 `typeof import('../orders/orders.service.js')`
M15 `declare module '../orders/orders.service.js'` augmentation
M16 re-export of an imported binding: `import {X} ...; export {X}`, `export default X`, `import * as ns; export { ns }`, `export const Y = X`, `export type Y = X`
M17 symlink / package.json inside src
M18 a module importing `apps/api/test/...` from a non-test file; a test helper re-exporting a module
P1 `import fs from 'fs'` (no node: prefix); `node:fs/promises`
P2 contracts `zod/v4` (must pass), `zodiac` / `zod-x` (must fail)
P3 `export * from '@nestjs/common'`, `export { Type } from '@nestjs/common'`
P4 `import('node:fs')`, `require('fs')`
P5 `/// <reference types="node" />`
P6 relative path out of the package `../../contracts/src/...`, `../../../apps/api/...`
P7 `@poke-life/contracts` from domain, `@poke-life/domain` from contracts
P8 `.mts/.tsx` file, dot folder in a pure package
P9 config files in a pure package (`vitest.config.ts`) must pass
