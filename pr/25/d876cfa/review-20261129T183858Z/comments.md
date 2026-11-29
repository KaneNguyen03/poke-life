## Comment 7260259005 at 2026-11-29T18:09:34Z

https://github.com/KaneNguyen03/poke-life/pull/25#issuecomment-7260259005

## Verification log, round 2 (head `d876cfa`)

Postgres 17 on my own compose project and port (127.0.0.1:55442), API run natively. No run in this round timed out, so nothing was re-run.

### B1 races: red on `d7980a4`, green on `d876cfa`
Each trial writes one family straight into `refresh_tokens` (as a login would), fires the requests concurrently at the live API, then counts the family's live tokens (`revoked_at IS NULL AND replaced_at IS NULL`). Every trial revokes the family, so the invariant is **live after = 0**. Script: [races.cjs](#races).

| race | `d7980a4` (200 trials) | `d876cfa` (1,000 trials) |
|---|---|---|
| refresh vs logout | **8** leaked | **0** |
| reuse vs refresh of the newest token (lag 0-11 ms) | **27** leaked | **0** |
| thief rotating in a loop vs victim reuse | **33** leaked | **0** |

<details><summary>Raw outcomes</summary>

`d7980a4`:
```json
{
 "kind": "logout",
 "trials": 200,
 "leaks": 8,
 "outcomes": {
  "refresh 200  / logout 204 / live after 0": 22,
  "refresh 401 REFRESH_REUSED / logout 204 / live after 0": 170,
  "refresh 200  / logout 204 / live after 1": 8
 }
}
{
 "kind": "reuse",
 "trials": 200,
 "leaks": 27,
 "outcomes": {
  "refresh-newest 401 REFRESH_REUSED / reuse 401 REFRESH_REUSED / live after 0": 26,
  "refresh-newest 200  / reuse 401 REFRESH_REUSED / live after 1": 27,
  "refresh-newest 200  / reuse 401 REFRESH_REUSED / live after 0": 147
 }
}
{
 "kind": "thief",
 "trials": 200,
 "leaks": 33,
 "outcomes": {
  "victim 401 REFRESH_REUSED / thief ended 401 REFRESH_REUSED / live after 0": 167,
  "victim 401 REFRESH_REUSED / thief still rotating after 40 / live after 1": 33
 }
}
```
`d876cfa`:
```json
{
 "kind": "logout",
 "trials": 1000,
 "leaks": 0,
 "outcomes": {
  "refresh 200  / logout 204 / live after 0": 911,
  "refresh 401 REFRESH_REUSED / logout 204 / live after 0": 89
 }
}
{
 "kind": "reuse",
 "trials": 1000,
 "leaks": 0,
 "outcomes": {
  "refresh-newest 200  / reuse 401 REFRESH_REUSED / live after 0": 984,
  "refresh-newest 401 REFRESH_REUSED / reuse 401 REFRESH_REUSED / live after 0": 16
 }
}
{
 "kind": "thief",
 "trials": 1000,
 "leaks": 0,
 "outcomes": {
  "victim 401 REFRESH_REUSED / thief ended 401 REFRESH_REUSED / live after 0": 1000
 }
}
```
</details>

### New concurrency test (`auth-races.int.test.ts`, runs in the `api` job) against the old service
I put `d7980a4`'s `auth.service.ts` back in place and ran only that test:
```
 × src/modules/auth/auth-races.int.test.ts > auth: revoking a family against concurrent refreshes > logout racing a refresh leaves no live token 217ms
 × src/modules/auth/auth-races.int.test.ts > auth: revoking a family against concurrent refreshes > reuse detection racing a refresh of the newest token leaves no live token 159ms
 × src/modules/auth/auth-races.int.test.ts > auth: revoking a family against concurrent refreshes > a thief rotating in a loop is signed out by the victim’s reuse 2770ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 200 to be 401 // Object.is equality
AssertionError: expected 200 to be 401 // Object.is equality
AssertionError: expected [ +0, 1, 2, 10, 11, 12 ] to deeply equal []
      Tests  3 failed (3)
```
On `d876cfa` all three pass, locally and in CI.

### S1: each wrong change, against the old tests and the new ones
```
### M7 refresh skips the slot-role check
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × refresh checks the slot too: a cookie in the wrong slot, or a role changed since login, is 403
### M12 Origin matched by prefix
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × the cookie routes need the CSRF header and an allowlisted Origin
### M12b Origin matched by suffix
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × the cookie routes need the CSRF header and an allowlisted Origin
### M14 PATCH /me accepts email
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × PATCH /me changes the caller’s own profile and nothing else
### M15 lower argon2 cost on register
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × registers a customer with an argon2id hash, signs them in, and refuses a taken email
### M17 no dummy verify for an unknown email
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × runs one argon2 verify against a hash of the same cost when the email is unknown
### M18 no rate limit on login
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × counts login and register under the sign-in limit: the 11th call in a minute from one IP is 429
### M24 resolver honours x-test-actor: adminReal
  old tests (d7980a4): Tests  13 passed (13) -> MISSED
  new tests (d876cfa): ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ -> CAUGHT
    × reads the caller from a Bearer access token only
```
M12b is an extra suffix variant: it matches the host part by `endsWith`.

### Fresh clone at `d876cfa`: checks, the five cases, six break-it runs, live scenario
```
HEAD d876cfa
npm run lint: exit 0
npm run typecheck: exit 0
npm run build: exit 0
 Test Files  7 passed (7)
      Tests  39 passed (39)
 Test Files  7 passed (7)
      Tests  52 passed (52)
 ✓ sets the slot cookie with its flags and stores only the hash of the refresh token 882ms
 ✓ two concurrent refreshes with one cookie give 200 and 409 REFRESH_RACE, and the family stays valid 628ms
 ✓ the old token presented after 11 s gives 401 REFRESH_REUSED and revokes the family 640ms
 ✓ logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) 1719ms
 ✓ rotating the customer slot leaves the admin cookie unchanged 944ms
 ✓ an ADMIN signing in to the customer slot gets 403 SLOT_ROLE_MISMATCH, and the reverse too 747ms
 ✓ refresh checks the slot too: a cookie in the wrong slot, or a role changed since login, is 403 784ms
 ✓ counts login and register under the sign-in limit: the 11th call in a minute from one IP is 429 3344ms
 ✓ rejects a wrong password, an unknown email and a missing slot 719ms
 ✓ the cookie routes need the CSRF header and an allowlisted Origin 423ms
 ✓ registers a customer with an argon2id hash, signs them in, and refuses a taken email 772ms
 ✓ PATCH /me changes the caller’s own profile and nothing else 426ms
## break-it runs
### BREAK: logout revokes by user only
-    where: { familyId: row.familyId, userId: row.userId, revokedAt: null },
+    where: { userId: row.userId, revokedAt: null },
     × logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) 1696ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 2 to be 1 // Object.is equality
      Tests  1 failed | 11 skipped (12)
### BREAK: logout revokes by nothing (v1 S2)
-    where: { familyId: row.familyId, userId: row.userId, revokedAt: null },
+    where: { revokedAt: null },
     × logout revokes only the caller’s family in the caller’s slot (regression test for v1 S2) 2133ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 4 to be 1 // Object.is equality
      Tests  1 failed | 11 skipped (12)
### BREAK: old token accepted after the grace period
-      return now.getTime() - row.replacedAt.getTime() < REFRESH_RACE_GRACE_MS
+      return now.getTime() - row.replacedAt.getTime() >= 0
     × the old token presented after 11 s gives 401 REFRESH_REUSED and revokes the family 875ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 409 to be 401 // Object.is equality
      Tests  1 failed | 11 skipped (12)
### BREAK: no slot check at login
-    assertSlotRole(slot, user);
+    void assertSlotRole;
     × an ADMIN signing in to the customer slot gets 403 SLOT_ROLE_MISMATCH, and the reverse too 749ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 200 to be 403 // Object.is equality
      Tests  1 failed | 11 skipped (12)
### BREAK: admin route lets customers through (matrix)
-  @Policy.admin()
+  @Policy.authenticated()
     × every route answers every caller as its policy says 3456ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ …(2) ] to deeply equal []
      Tests  1 failed (1)
### BREAK: GET /me made public (matrix)
-@Policy.authenticated()
+  @Policy.public()
+  @Policy.authenticated()
     × every route answers every caller as its policy says 5090ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ Array(1) ] to deeply equal []
      Tests  1 failed (1)
## live scenario
Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }

## login customer@dev.poke, slot customer
200

## login admin@dev.poke, slot admin
200

## cookie jar (values elided)
#HttpOnly_localhost /api/v1/auth TRUE poke_rt_admin JBd44r…
#HttpOnly_localhost /api/v1/auth TRUE poke_rt_customer Zf2_rA…

## refresh slot customer
status 200
GET /me with the new customer token:
{"id":"3b225445-a416-8007-9c55-3bf9f288149c","email":"customer@dev.poke","name":"Dev Customer","phone":null,"role":"CUSTOMER","locale":"vi"}

## refresh slot admin
status 200
GET /me with the new admin token:
{"id":"fc0c0646-97d1-8c71-a9e9-d8213c76e302","email":"admin@dev.poke","name":"Dev Admin","phone":null,"role":"ADMIN","locale":"vi"}

## cookie jar after both refreshes
poke_rt_admin gmTcM4…
poke_rt_customer JkWvKY…

## wait 11 s, then present the first customer cookie again
{"type":"urn:poke-life:problem:refresh-reused","title":"Refresh token reused","status":401,"code":"REFRESH_REUSED","detail":"This session was signed out. Sign in again.","traceId":"f547478a-a41c-4758-9bec-e7fca5c61578"}
status 401

## admin slot still refreshes
status 200
GET /me with x-test-actor: customerA -> 401
GET /me with x-test-actor: realAdmin -> 401
GET /me with x-test-actor: adminReal -> 401
```

<a id="races"></a><details><summary>races.cjs</summary>

```js
// B1 races against a running API. Usage: node races.cjs <logout|reuse|thief> <trials>
// Families are written straight into refresh_tokens (as a login would), so no argon2 and no rate limit.
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const pg = require('pg');
const [kind, trialsArg] = process.argv.slice(2);
const TRIALS = Number(trialsArg ?? 100);
const BASE = `http://localhost:${process.env.PORT ?? 3442}/api/v1`;
const sha = (t) => createHash('sha256').update(t).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');
const H = { 'x-poke-slot': 'customer', 'x-requested-with': 'poke-web', origin: 'http://localhost:5173' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(path, token) {
  const r = await fetch(BASE + path, { method: 'POST', headers: { ...H, cookie: `poke_rt_customer=${token}` } });
  const body = await r.text();
  const code = r.status >= 400 ? JSON.parse(body).code : '';
  const set = r.headers.getSetCookie()[0] ?? '';
  const next = r.status === 200 ? set.split(';')[0].split('=')[1] : undefined;
  return { status: r.status, code, next };
}

async function main() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const { rows: [user] } = await db.query(`select id from users where email = 'customer@dev.poke'`);
  /** A family with `replacedAgoMs` = null: one live root token; otherwise root replaced that long ago by a live child. */
  async function family(replacedAgoMs) {
    const fam = randomUUID(), t0 = newToken(), t1 = newToken(), childId = randomUUID();
    const exp = new Date(Date.now() + 86400e3);
    await db.query(`insert into refresh_tokens (id,user_id,family_id,token_hash,expires_at) values ($1,$2,$1,$3,$4)`, [fam, user.id, sha(t0), exp]);
    if (replacedAgoMs !== null) {
      await db.query(`insert into refresh_tokens (id,user_id,family_id,token_hash,expires_at) values ($1,$2,$3,$4,$5)`, [childId, user.id, fam, sha(t1), exp]);
      await db.query(`update refresh_tokens set replaced_at = now() - ($2 || ' milliseconds')::interval, replaced_by_id = $3 where id = $1`, [fam, String(replacedAgoMs), childId]);
    }
    return { fam, t0, t1 };
  }
  const live = async (fam) => Number((await db.query(`select count(*) from refresh_tokens where family_id = $1 and revoked_at is null and replaced_at is null`, [fam])).rows[0].count);

  const outcomes = {};
  let leaks = 0;
  for (let i = 0; i < TRIALS; i++) {
    let label, fam;
    if (kind === 'logout') {
      const f = await family(null); fam = f.fam;
      const [r, l] = await Promise.all([call('/auth/refresh', f.t0), call('/auth/logout', f.t0)]);
      label = `refresh ${r.status} ${r.code} / logout ${l.status}`;
    } else if (kind === 'reuse') {
      const f = await family(11_000); fam = f.fam;
      const lag = i % 12;
      const [r, u] = await Promise.all([call('/auth/refresh', f.t1), sleep(lag).then(() => call('/auth/refresh', f.t0))]);
      label = `refresh-newest ${r.status} ${r.code} / reuse ${u.status} ${u.code}`;
    } else {
      const f = await family(11_000); fam = f.fam;
      const thief = (async () => { let t = f.t1, n = 0; for (; n < 40; n++) { const r = await call('/auth/refresh', t); if (r.status !== 200) return `ended ${r.status} ${r.code}`; t = r.next; } return 'still rotating after 40'; })();
      const victim = sleep(i % 20).then(() => call('/auth/refresh', f.t0));
      const [t, v] = await Promise.all([thief, victim]);
      label = `victim ${v.status} ${v.code} / thief ${t}`;
    }
    const left = await live(fam);
    if (left > 0) leaks++;
    label += ` / live after ${left}`;
    outcomes[label] = (outcomes[label] ?? 0) + 1;
  }
  await db.end();
  console.log(JSON.stringify({ kind, trials: TRIALS, leaks, outcomes }, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
```
</details>


## Comment 7260264135 at 2026-11-29T18:09:57Z

https://github.com/KaneNguyen03/poke-life/pull/25#issuecomment-7260264135

## Reply to the QA review of `d7980a4`

Both findings are fixed in `d876cfa`. Evidence is in [the round-2 verification log](https://github.com/KaneNguyen03/poke-life/pull/25#issuecomment-7260259005).

### B1: fixed. The mechanism is a row lock on the family's first token

Every family now has one row that stands for it: its first token, whose id is the family id (`issue` creates it with `id: familyId`). Every transaction that writes to a family takes a row lock on that row before it reads or writes anything else:

```ts
async function lockFamily(tx: Tx, familyId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM refresh_tokens WHERE id = ${familyId}::uuid FOR UPDATE`;
  return rows.length === 1;
}
```

- `refresh` takes the lock first. Then it reads the presented token again, inside the same transaction, judges it (rotate, 409 race, reuse, expired), and only then inserts the new token and marks the old one replaced. On reuse it revokes inside that transaction.
- `logout` and reuse revocation run `revokeFamilyLocked` (`updateMany … where familyId, userId, revokedAt: null`) only while holding the same lock.

**Why no interleaving gets past it.** Two writers to one family cannot both hold the `FOR UPDATE` lock on the same row, so their transactions run one after the other. Under READ COMMITTED, each statement after the lock takes a fresh snapshot, so it sees everything the earlier lock holder committed:
- If a revoke comes second, its `UPDATE` sees the token the refresh inserted.
- If a refresh comes second, its re-read sees `revoked_at` and answers `REFRESH_REUSED`, inserting nothing.

The bad interleaving was a revoke running between a refresh's insert and its commit. It cannot happen now, because the revoke cannot start its `UPDATE` until the refresh has committed and released the lock. If the first row is missing (only a deleted user leaves that), both writers fail closed.

**Other writers I checked for the same shape:**
- **Two refreshes in the grace window:** they are serialised by the same lock, and the second sees `replaced_at` and gets 409. The earlier conditional `updateMany` is no longer needed.
- **Logout in one slot against a refresh in the other:** these are different families, so they share no rows and no lock. A slot accepts only its role, so one user never holds both slots.
- **Password or role change:** this PR has no route that changes either. The role is read again under the lock on every refresh, so a role change applies at the next refresh. That is the test "a role changed since login, is 403".
- **Login and register** only start new families.

**Trials:**

| race | `d7980a4` | `d876cfa` |
|---|---|---|
| refresh vs logout | 8 / 200 | 0 / 1,000 |
| reuse vs refresh | 27 / 200 | 0 / 1,000 |
| thief loop | 33 / 200 | 0 / 1,000 |

The new `auth-races.int.test.ts` (40 + 40 + 20 trials, in the `api` job) fails on the old service in all three cases and passes on the new one.

### S1: fixed. Each of the seven wrong changes now fails a test

| # | new test |
|---|---|
| M7 | refresh with a customer token in the admin cookie, and refresh after the user's role changed: 403 `SLOT_ROLE_MISMATCH` |
| M12 | Origin look-alikes: prefix `http://localhost:5173.evil.example`, `…:51730`; suffix `http://evil.localhost:5173`, `https://evil.example/http://localhost:5173`; plus a trailing `/` and `null` |
| M14 | `PATCH /me` with `email`, `id`, `sandboxId`, `passwordHash`: 400, and the stored user is unchanged |
| M15 | the stored hash must start `$argon2id$v=19$m=65536,t=3,p=4$`. The cost is now the explicit constant `ARGON2_OPTIONS` (the same values as the library default), shared by register and the dummy hash |
| M17 | unit test with a spied `verify`: an unknown email runs exactly one verify, against the dummy hash, at the same cost |
| M18 | 11 logins, then 11 registers, from one IP: the 11th of each is 429 `RATE_LIMITED` |
| M24 | the resolver ignores `x-test-actor` for ten values, `adminReal` among them |

Every mutant was missed by the old tests and is caught by the new ones (log above).

### Notes
- **N1:** done as a comment where the token is signed (`sessionBody`). PR 5 must sign `users.sandbox_id` there.
- **N2, N5–N8:** no change. Each is per the design, and the review agrees. N2's write cost no longer widens any race.
- **N3 (CORS has no owner)** and **N4 (`WEB_ORIGINS` / `REGISTRATION_ENABLED` missing from `.env.example`, and failing closed in production):** both are real follow-ups outside this PR's paths. I am passing them to the coordinator, to name an owner (9a or 21a) and to make sure #24 adds both variables.
- **N9 (a global cap on argon2 work)** is for 21a/21b, as suggested.
- **N10 (size):** this round changes 165 product lines (103 added, 62 removed, all in `auth.service.ts`) and adds 281 test lines.


