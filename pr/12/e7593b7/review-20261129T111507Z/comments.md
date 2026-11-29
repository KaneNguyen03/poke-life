## Comment 7254837219 at 2026-11-29T11:02:21Z

https://github.com/KaneNguyen03/poke-life/pull/12#issuecomment-7254837219

### Verification logs (fresh clone at `e7593b7`, codebox host)

CI run: https://github.com/KaneNguyen03/poke-life/actions/runs/46255165615 (lint, typecheck, unit, build, audit: all pass)

<details><summary>npm test</summary>

```
> poke-life@2.0.0 test
> npm run test --workspaces --if-present
> @poke-life/contracts@0.0.0 test
> vitest run
 RUN  v5.1.2 /tmp/pr1-fresh.nSa9/poke-life/packages/contracts
 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  11:00:38
   Duration  598ms (transform 50%, import 45%, worker 2%, tests 2%)
> @poke-life/domain@0.0.0 test
> vitest run
 RUN  v5.1.2 /tmp/pr1-fresh.nSa9/poke-life/packages/domain
 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  11:00:39
   Duration  303ms (transform 56%, import 34%, worker 5%, tests 5%)
> @poke-life/api@0.0.0 test
> vitest run
 RUN  v5.1.2 /tmp/pr1-fresh.nSa9/poke-life/apps/api
 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  11:00:40
   Duration  1.70s (import 50%, transform 27%, tests 23%, worker 1%)
```
</details>

<details><summary>npm run build</summary>

```
> poke-life@2.0.0 build
> npm run build --workspaces --if-present
> @poke-life/contracts@0.0.0 build
> tsc -p tsconfig.build.json
> @poke-life/domain@0.0.0 build
> tsc -p tsconfig.build.json
> @poke-life/api@0.0.0 build
> tsc -p tsconfig.build.json
> @poke-life/web@0.0.0 build
> vite build
vite v8.4.0 building client environment for production...
transforming...
✓ 16 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.39 kB │ gzip:  0.27 kB
dist/assets/index-B83kHVMp.css    5.44 kB │ gzip:  1.87 kB
dist/assets/index-oIbHit9L.js   219.40 kB │ gzip: 68.69 kB
✓ built in 346ms
```
</details>

<details><summary>live: npm run dev, curl, page, v1 tag</summary>

```
$ curl -s -w "HTTP %{http_code}\n" localhost:3000/api/v1/healthz
{"status":"ok"}HTTP 200
$ chrome-headless-shell --dump-dom http://localhost:5173/ | grep h1
<h1 class="text-4xl font-semibold tracking-tight">Poke Life v2</h1>
$ git show v1-2024:src/main.ts | head -3
import { IoAdapter } from '@nestjs/platform-socket.io'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
$ npm audit --omit=dev --audit-level=high
found 0 vulnerabilities
```
</details>


