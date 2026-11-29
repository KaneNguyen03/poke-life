## Comment 7258877952 at 2026-11-29T16:24:23Z

https://github.com/KaneNguyen03/poke-life/pull/25#issuecomment-7258877952

## Verification log (head d2ec5d9; d7980a4 only merges main's harness-only #18)

Local Postgres 17 on its own compose project and port (127.0.0.1:55442), API run natively.

### Unit and integration
```
$ npm test -w @poke-life/api
 Test Files  6 passed (6)
      Tests  37 passed (37)
$ npm run test:int -w @poke-life/api
 Test Files  6 passed (6)
      Tests  47 passed (47)
$ npx vitest run --project int --reporter verbose src/modules/auth test/authz
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > sets the slot cookie with its flags and stores only the hash of the refresh token 900ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > two concurrent refreshes with one cookie give 200 and 409 REFRESH_RACE, and the family stays valid 625ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > the old token presented after 11 s gives 401 REFRESH_REUSED and revokes the family 857ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) 2320ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > rotating the customer slot leaves the admin cookie unchanged 1148ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > an ADMIN signing in to the customer slot gets 403 SLOT_ROLE_MISMATCH, and the reverse too 738ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > rejects a wrong password, an unknown email and a missing slot 963ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > the cookie routes need the CSRF header and an allowlisted Origin 616ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > registers a customer with an argon2id hash, signs them in, and refuses a taken email 1195ms
 ✓ src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > PATCH /me changes the caller’s own profile and nothing else 536ms
 ✓ test/authz/authz-matrix.int.test.ts > authorization matrix > every route answers every caller as its policy says 5449ms
      Tests  11 passed (11)
```

### Live scenario: `npm run db:reset`, then one cookie jar ([script](#live-script))
```
$ npm run db:reset   # Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }

## login customer@dev.poke, slot customer
200

## login admin@dev.poke, slot admin
200

## cookie jar (values elided)
#HttpOnly_localhost /api/v1/auth TRUE poke_rt_admin 4HU5Hw…
#HttpOnly_localhost /api/v1/auth TRUE poke_rt_customer FCO8in…

## refresh slot customer
status 200
GET /me with the new customer token:
{"id":"3b225445-a416-8007-9c55-3bf9f288149c","email":"customer@dev.poke","name":"Dev Customer","phone":null,"role":"CUSTOMER","locale":"vi"}

## refresh slot admin
status 200
GET /me with the new admin token:
{"id":"fc0c0646-97d1-8c71-a9e9-d8213c76e302","email":"admin@dev.poke","name":"Dev Admin","phone":null,"role":"ADMIN","locale":"vi"}

## cookie jar after both refreshes
poke_rt_admin mt4zxd…
poke_rt_customer -EFqce…

## wait 11 s, then present the first customer cookie again
{"type":"urn:poke-life:problem:refresh-reused","title":"Refresh token reused","status":401,"code":"REFRESH_REUSED","detail":"This session was signed out. Sign in again.","traceId":"b81f56a8-7104-4959-b6b8-e613851f455d"}
status 401

## admin slot still refreshes
status 200
```
The jar column `TRUE` is the Secure flag; `#HttpOnly_` marks HttpOnly. Pass: both refreshes 200, each `/me` returns the right user, the first customer cookie after 11 s is 401 `REFRESH_REUSED`, and the admin slot then still refreshes with 200.

### Each guard fails when broken (applied locally, test run, reverted; nothing pushed)
```
### BREAK: logout revokes by user only
 1 file changed, 1 insertion(+), 1 deletion(-)
-      where: { familyId: row.familyId, userId: row.userId, revokedAt: null },
+      where: { userId: row.userId, revokedAt: null },
     × logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) 5563ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |int| src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2)
AssertionError: expected 2 to be 1 // Object.is equality
      Tests  1 failed | 9 skipped (10)

### BREAK: logout revokes by nothing (every token, v1 S2)
 1 file changed, 1 insertion(+), 1 deletion(-)
-      where: { familyId: row.familyId, userId: row.userId, revokedAt: null },
+      where: { revokedAt: null },
     × logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) 3905ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |int| src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2)
AssertionError: expected 4 to be 1 // Object.is equality
      Tests  1 failed | 9 skipped (10)

### BREAK: old token accepted (as a race) after the grace period
 1 file changed, 1 insertion(+), 1 deletion(-)
-      now - row.replacedAt.getTime() < REFRESH_RACE_GRACE_MS
+      now - row.replacedAt.getTime() >= 0
     × the old token presented after 11 s gives 401 REFRESH_REUSED and revokes the family 968ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |int| src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > the old token presented after 11 s gives 401 REFRESH_REUSED and revokes the family
AssertionError: expected 409 to be 401 // Object.is equality
      Tests  1 failed | 9 skipped (10)

### BREAK: no slot check at login
 1 file changed, 1 insertion(+), 1 deletion(-)
-    assertSlotRole(slot, user);
+    void assertSlotRole;
     × an ADMIN signing in to the customer slot gets 403 SLOT_ROLE_MISMATCH, and the reverse too 913ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |int| src/modules/auth/auth.int.test.ts > auth: session slots and refresh rotation > an ADMIN signing in to the customer slot gets 403 SLOT_ROLE_MISMATCH, and the reverse too
AssertionError: expected 200 to be 403 // Object.is equality
      Tests  1 failed | 9 skipped (10)

### BREAK: admin route lets customers through (matrix, real tokens)
 1 file changed, 1 insertion(+), 1 deletion(-)
-  @Policy.admin()
+  @Policy.authenticated()
     × every route answers every caller as its policy says 6329ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |int| test/authz/authz-matrix.int.test.ts > authorization matrix > every route answers every caller as its policy says
AssertionError: expected [ …(2) ] to deeply equal []
+   "GET /fixture/admin as customerA: expected 403, got 200",
+   "GET /fixture/admin as customerB: expected 403, got 200",
      Tests  1 failed (1)

### BREAK: GET /me made public (matrix, real tokens)
 1 file changed, 2 insertions(+), 1 deletion(-)
-@Policy.authenticated()
+  @Policy.public()
+  @Policy.authenticated()
     × every route answers every caller as its policy says 9044ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |int| test/authz/authz-matrix.int.test.ts > authorization matrix > every route answers every caller as its policy says
AssertionError: expected [ Array(1) ] to deeply equal []
+   "GET /me as anon: expected 401, got 500",
      Tests  1 failed (1)

```

### The test-only caller header is gone
```
$ git grep -n "x-test-actor\|TEST_ACTOR_HEADER\|testActorResolver" -- apps packages
apps/api/src/modules/auth/access-tokens.test.ts:74:    expect(resolve({ 'x-test-actor': 'customerA' })).toBeNull();
$ curl -H "x-test-actor: customerA" localhost:3442/api/v1/me   -> 401
$ curl -H "x-test-actor: realAdmin" localhost:3442/api/v1/me   -> 401
```

<a id="live-script"></a><details><summary>Live scenario script</summary>

```bash
#!/usr/bin/env bash
# PR 4b live scenario: one curl cookie jar holds a customer session and an admin session.
set -u
B=http://localhost:${PORT:-3442}/api/v1
JAR=$(mktemp); trap 'rm -f "$JAR" "$JAR.first"' EXIT
PW=${DEV_ACCOUNT_PASSWORD:?}
CSRF=(-H 'X-Requested-With: poke-web' -H 'Origin: http://localhost:5173')
tok() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).accessToken))'; }
say() { echo; echo "## $*"; }

say "login customer@dev.poke, slot customer"
C1=$(curl -s -c "$JAR" -b "$JAR" -X POST $B/auth/login -H 'X-Poke-Slot: customer' -H 'content-type: application/json' \
  -d "{\"email\":\"customer@dev.poke\",\"password\":\"$PW\"}" -w '\n%{http_code}'); echo "${C1##*$'\n'}"
cp "$JAR" "$JAR.first"   # keep the first customer cookie for the reuse step
say "login admin@dev.poke, slot admin"
A1=$(curl -s -c "$JAR" -b "$JAR" -X POST $B/auth/login -H 'X-Poke-Slot: admin' -H 'content-type: application/json' \
  -d "{\"email\":\"admin@dev.poke\",\"password\":\"$PW\"}" -w '\n%{http_code}'); echo "${A1##*$'\n'}"
say "cookie jar (values elided)"; grep poke_rt "$JAR" | awk '{print $1, $3, $4, $6, substr($7,1,6)"…"}'

for slot in customer admin; do
  say "refresh slot $slot"
  R=$(curl -s -c "$JAR" -b "$JAR" -X POST $B/auth/refresh -H "X-Poke-Slot: $slot" "${CSRF[@]}" -w '\n%{http_code}')
  echo "status ${R##*$'\n'}"
  T=$(printf %s "${R%$'\n'*}" | tok)
  echo "GET /me with the new $slot token:"; curl -s $B/me -H "Authorization: Bearer $T"; echo
done
say "cookie jar after both refreshes"; grep poke_rt "$JAR" | awk '{print $6, substr($7,1,6)"…"}'

say "wait 11 s, then present the first customer cookie again"
sleep 11
curl -s -b "$JAR.first" -X POST $B/auth/refresh -H 'X-Poke-Slot: customer' "${CSRF[@]}" -w '\nstatus %{http_code}\n'

say "admin slot still refreshes"
curl -s -c "$JAR" -b "$JAR" -X POST $B/auth/refresh -H 'X-Poke-Slot: admin' "${CSRF[@]}" -o /dev/null -w 'status %{http_code}\n'
```
</details>


