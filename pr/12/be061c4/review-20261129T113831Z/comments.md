## Comment 7255122331 at 2026-11-29T11:27:16Z

https://github.com/KaneNguyen03/poke-life/pull/12#issuecomment-7255122331

### QA fixes for review 6102622980: red on `e7593b7`, green on `be061c4`

| Finding | Status | Commit |
|---|---|---|
| B1 Prettier checks `dist/` | fixed | `be061c4` |
| B2 packages resolve only to `dist/` | fixed | `be061c4` |
| S2 Renovate TypeScript 7 | fixed | `e16a433` |
| S1 required checks | not in this PR (coordinator, after merge) | n/a |

CI on `be061c4`: https://github.com/KaneNguyen03/poke-life/actions/runs/46257008204. All 5 jobs pass. `lint`, `typecheck` and `unit` run with no `dist/` and import `@poke-life/contracts` from the API. The `build` job's new smoke step starts `node apps/api/dist/main.js`, which imports the built contracts, and checks `{"status":"ok"}`.

#### B1: `npm ci && npm run build && npm run lint`
Red, `e7593b7`, exit 1:
```
[warn] dist/health.d.ts
[warn] dist/health.js
[warn] dist/index.js
[warn] dist/assert-never.js
[warn] dist/index.js
[warn] dist/app.module.js
[warn] dist/app.setup.js
[warn] dist/health/health.controller.js
[warn] dist/health/health.module.js
[warn] dist/main.js
[warn] dist/assets/index-B83kHVMp.css
[warn] dist/assets/index-oIbHit9L.js
[warn] dist/index.html
```
Green, `be061c4`, exit 0:
```
Checking formatting...
All matched files use Prettier code style!
```

#### B2: simulated first imports on a clean checkout (no `dist/`)
Script: the API controller returns `healthResponseSchema.parse(...)` from `@poke-life/contracts` (this is now the real code on `be061c4`), and `apps/web/src/sim.ts` imports `healthResponseSchema` and `assertNever` at runtime from contracts and domain. Then the CI commands run.

Red, `e7593b7`:
```
dist dirs: 0
== npm run typecheck -w @poke-life/api -> exit 2
src/health/health.controller.ts(2,59): error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations.
== npm run lint -w @poke-life/api -> exit 1
  8:12  error  Unsafe call of a type that could not be resolved               @typescript-eslint/no-unsafe-call
  8:33  error  Unsafe member access .parse on a type that cannot be resolved  @typescript-eslint/no-unsafe-member-access
✖ 2 problems (2 errors, 0 warnings)
== npm test -w @poke-life/api -> exit 1
⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯
Error: Failed to resolve entry for package "@poke-life/contracts". The package may have incorrect main/module/exports specified in its package.json.
== npm run typecheck -w @poke-life/web -> exit 2
src/sim.ts(1,38): error TS2307: Cannot find module '@poke-life/contracts' or its corresponding type declarations.
src/sim.ts(2,29): error TS2307: Cannot find module '@poke-life/domain' or its corresponding type declarations.
== npm run lint -w @poke-life/web -> exit 1
  4:28  error  Unsafe assignment of an error typed value  @typescript-eslint/no-unsafe-assignment
  4:50  error  Unsafe assignment of an error typed value  @typescript-eslint/no-unsafe-assignment
✖ 2 problems (2 errors, 0 warnings)
== npx -w @poke-life/web vite build -> exit 1
error during build:
Build failed with 1 error:
Error: [vite]: Rolldown failed to resolve import "@poke-life/contracts" from "apps/web/src/sim.ts".
```
Green, `be061c4`:
```
dist dirs: 0
== npm run typecheck -w @poke-life/api -> exit 0
== npm run lint -w @poke-life/api -> exit 0
== npm test -w @poke-life/api -> exit 0
== npm run typecheck -w @poke-life/web -> exit 0
== npm run lint -w @poke-life/web -> exit 0
== npx -w @poke-life/web vite build -> exit 0
```

#### Fresh clone of `be061c4`, no `dist/` anywhere
```
npm ci exit 0
npm run lint exit 0
npm run typecheck exit 0
npm run test exit 0            (contracts 2, domain 1, api 1)
npm run dev → curl localhost:3000/api/v1/healthz → {"status":"ok"} HTTP 200 (also through the Vite proxy on :5173)
headless Chromium on :5173 → <h1 class="text-4xl font-semibold tracking-tight">Poke Life v2</h1> (screenshot viewed)
edit packages/contracts/src/health.ts while dev runs → API restarts, healthz 500. Revert → 200
npm run lint (after dev) exit 0
npm run build exit 0           (dist in packages/contracts, packages/domain, apps/api, apps/web)
npm run lint (after build) exit 0
PORT=3999 node apps/api/dist/main.js → {"status":"ok"} HTTP 200
```


