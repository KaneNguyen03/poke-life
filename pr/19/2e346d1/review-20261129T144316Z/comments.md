## Comment 7256314875 at 2026-11-29T13:08:11Z

https://github.com/KaneNguyen03/poke-life/pull/19#issuecomment-7256314875

## Verification logs (local, commit 2e346d1)

### Unit: `npx vitest run --project unit src/modules/http --reporter=verbose`
```
 ✓ |unit| src/modules/http/http-foundation.test.ts > validation and errors > returns the parsed body
 ✓ |unit| src/modules/http/http-foundation.test.ts > validation and errors > rejects an unknown body key with 400 VALIDATION_FAILED at its path
 ✓ |unit| src/modules/http/http-foundation.test.ts > validation and errors > validates the query string and applies its defaults
 ✓ |unit| src/modules/http/http-foundation.test.ts > validation and errors > answers malformed JSON, unknown routes and policy failures with problem+json
 ✓ |unit| src/modules/http/http-foundation.test.ts > rate limits by client IP > gives the 11th call in a minute 429, and does not limit another client IP
 ✓ |unit| src/modules/http/http-foundation.test.ts > policy boot check > fails the boot on a route without a policy, and names it
 ✓ |unit| src/modules/http/http-foundation.test.ts > policy boot check > fails the boot on a route with two policies
 ✓ |unit| src/modules/http/client-ip.test.ts > resolveClientKey (design §6.1) > peer in the list with the header: the header
 ✓ |unit| src/modules/http/client-ip.test.ts > resolveClientKey (design §6.1) > peer in the list without the header: the shared strict bucket
 ✓ |unit| src/modules/http/client-ip.test.ts > resolveClientKey (design §6.1) > peer not in the list with the header: the peer, header ignored
 ✓ |unit| src/modules/http/client-ip.test.ts > resolveClientKey (design §6.1) > empty list: the peer
 ✓ |unit| src/modules/http/client-ip.test.ts > resolveClientKey (design §6.1) > treats an IPv4-mapped IPv6 peer as its IPv4 address
 ✓ |unit| src/modules/http/rate-limiter.test.ts > RateLimiter > lets 10 calls a minute through, refuses the 11th, and resets after the window
 ✓ |unit| src/modules/http/rate-limiter.test.ts > RateLimiter > keys by client IP, the shared bucket, or the user
 ✓ |unit| src/modules/http/rate-limiter.test.ts > RateLimiter > gives the shared bucket the strictest rate of all rules
      Tests  15 passed (15)
```

### Authorization matrix (int, real Postgres 17)
```
 ✓ |int| test/authz/authz-matrix.int.test.ts > authorization matrix > every route answers every caller as its policy says
      Tests  1 passed (1)
```

### Live scenario (Postgres in compose project `pr4a-poke` on 127.0.0.1:55432; API run natively, so curl's peer is loopback)
```
$ npm run db:reset
1 migration found in prisma/migrations
migrations/
All migrations have been successfully applied.
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }

## Part 1: TRUSTED_PROXY_IPS=127.0.0.1 (API + fixture routes, apps/api/test/fixtures/main.ts, port 3410)
#1  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#2  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#3  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#4  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#5  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#6  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#7  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#8  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#9  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#10 198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#11 198.51.100.1  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"4f479cc7-c0d9-4c1e-95ee-b7e4b31988b0"}  -> 429 application/problem+json; charset=utf-8
#12 198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
$ curl -X POST /api/v1/fixture/echo -d {"name":"bowl","qty":1,"role":"ADMIN"}
{"type":"urn:poke-life:problem:validation-failed","title":"Validation failed","status":400,"code":"VALIDATION_FAILED","detail":"The body is invalid.","errors":[{"path":"role","code":"unrecognized_keys"}],"traceId":"2a579559-1ba9-43f9-beed-ef0b5724bb5a"}  -> 400 application/problem+json; charset=utf-8

## Part 2: TRUSTED_PROXY_IPS empty, alternating CF-Connecting-IP
#1  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#2  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#3  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#4  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#5  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#6  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#7  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#8  198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#9  198.51.100.1  {"ok":true}  -> 200 application/json; charset=utf-8
#10 198.51.100.2  {"ok":true}  -> 200 application/json; charset=utf-8
#11 198.51.100.1  {"type":"urn:poke-life:problem:rate-limited","title":"Too many requests","status":429,"code":"RATE_LIMITED","detail":"Too many requests. Try again in 60 s.","traceId":"4b12606d-5e85-4966-95e8-6f4e6c647893"}  -> 429 application/problem+json; charset=utf-8
```

### Gate 1: a route with no policy stops the boot (temporary edit, not pushed)
```
$ # temporary break: delete @Policy.public() from src/health/health.controller.ts
$ PORT=3410 node --conditions=@poke-life/source --import @swc-node/register/esm-register src/main.ts
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [NestFactory] Starting Nest application...
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [InstanceLoader] AppModule dependencies initialized +46ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [InstanceLoader] ConfigModule dependencies initialized +0ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [InstanceLoader] DiscoveryModule dependencies initialized +1ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [InstanceLoader] PrismaModule dependencies initialized +0ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [InstanceLoader] HealthModule dependencies initialized +0ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [InstanceLoader] HttpModule dependencies initialized +0ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [RoutesResolver] HealthController {/api/v1}: +14ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [RouterExplorer] Mapped {/api/v1/healthz, GET} route +8ms
[Nest] 2608012  - 11/29/2026, 1:00:50 PM     LOG [RouterExplorer] Mapped {/api/v1/readyz, GET} route +1ms
file://apps/api/src/modules/http/policy-boot-check.ts:41
        if (bad.length > 0) throw new RoutePolicyError(bad);
                                  ^
RoutePolicyError: Every route must declare exactly one policy (design §6.3). Fix these routes:
  GET /healthz (HealthController.healthz): no policy
  GET /readyz (HealthController.readyz): no policy
  routes: [
    {
      method: 'GET',
      path: '/healthz',
      handler: 'HealthController.healthz',
      declared: []
    },
    {
      method: 'GET',
      path: '/readyz',
      handler: 'HealthController.readyz',
      declared: []
    }
  ]
}
Node.js v26.13.1
exit=1
```

### Gate 2: an import across a module boundary fails lint (temporary files, not pushed)
```
$ # temporary files: catalog imports orders (not an edge), orders imports catalog (an edge), an undeclared module "widgets", and src/common re-exporting a module
$ npx eslint src/modules src/common

src/common/bad.ts
  1:28  error  src/common may not import a module ("http")  poke/module-boundaries

src/modules/catalog/catalog.service.ts
  1:23  error  Module "catalog" may not import module "orders" (design §6.6)  poke/module-boundaries

src/modules/widgets/w.ts
  1:1  error  Module "widgets" has no row in packages/config/eslint/module-boundaries.js  poke/module-boundaries

✖ 3 problems (3 errors, 0 warnings)

exit=1
```

### Gate 3: a route that lets the wrong caller through fails the matrix (temporary edit, not pushed)
```
$ # temporary break in test/fixtures/fixture.controller.ts, owner route drops the userId check:
-    const note = NOTES.find((n) => n.id === params.id && n.userId === actor.userId);
+    const note = NOTES.find((n) => n.id === params.id);
$ npx vitest run --project int test/authz
 FAIL  |int| test/authz/authz-matrix.int.test.ts > authorization matrix > every route answers every caller as its policy says
AssertionError: expected [ …(4) ] to deeply equal []
- Expected
+ Received
- []
+ [
+   "GET /fixture/notes/:id as customerB: expected 404, got 200",
+   "GET /fixture/notes/:id as realAdmin: expected 404, got 200",
+   "GET /fixture/notes/:id as sandbox1Admin: expected 404, got 200",
+   "GET /fixture/notes/:id as sandbox2Admin: expected 404, got 200",
+ ]
      Tests  1 failed (1)
```


