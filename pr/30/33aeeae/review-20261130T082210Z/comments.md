## Comment 7271610803 at 2026-11-30T07:19:48Z

https://github.com/KaneNguyen03/poke-life/pull/30#issuecomment-7271610803

## CodeRabbit's review of `eeec39e`, and the fresh clone of `33aeeae`

**Inline (cleanup test counts by `sandbox_id`):** valid. Fixed in `33aeeae`, with the mutant evidence in the thread reply.

**Architecture findings.** I made no code change for these:
- *Major, rollback to a pre-PR-5 API would sign a guest admin as a real admin.* This is true of `07b77b8` and cannot be fixed from this side. Nothing is deployed yet. The deploy with rollback is plan PR 21a, and it should state that rolling back past this PR first deletes every sandbox (`DELETE FROM sandboxes WHERE id <> '00000000-5eed-4000-8000-000000000001'`) or reverts the migration.
- *Minor, `admin-session` has no rate limit, so each call adds a refresh family.* True. The rows belong to the guest and go with its sandbox, and the brief's bar has no limit here. I'm leaving it for the reviewer and Kane rather than adding a gate.
- *Trivial, a bearer token works up to 15 minutes after expiry.* This is design §6.5: refresh and `admin-session` stop at `expiresAt`, and cleanup waits past the token lifetime, which `session-timing.int.test.ts` pins.
- *Minor, retention depends on cleanup running.* This is by design: the hourly timer is plan PR 21b.

**Fresh clone of `33aeeae`:** npm ci 0, lint 0, typecheck 0, unit 0 (2 + 191 + 45 + 1), build 0, db:reset 0, test:int 0 (10 files, 66 tests). The four review mutants were re-checked on this head, and the cleanup-lock one still fails its test. Live scenario:
```
== create sandbox A (jar A) and sandbox B (jar B)
{"status":"201?","sandbox":{"id":"b6797780-8bf2-4045-b97d-c9e80dbeb4bc","expiresAt":"2026-12-01T07:17:55.980Z"},"user":{"role":"CUSTOMER","sandboxId":"b6797780-8bf2-4045-b97d-c9e80dbeb4bc","email":"guest-bc435dc957ab4ea1@sandbox.invalid"}}
{"sandbox":{"id":"8fc345d7-5e03-4d1d-84da-bc36dcdc6021","expiresAt":"2026-12-01T07:17:57.159Z"},"user":{"role":"CUSTOMER","sandboxId":"8fc345d7-5e03-4d1d-84da-bc36dcdc6021","email":"guest-996b3787e9119ae7@sandbox.invalid"}}
== admin-session for A (customer token of A)
status 204
cookies in jar A:
poke_rt_admin
poke_rt_customer
== refresh admin slot of jar A, then GET /me with that token
{"role":"ADMIN","sandboxId":"b6797780-8bf2-4045-b97d-c9e80dbeb4bc","email":"admin-bc435dc957ab4ea1@sandbox.invalid"}
== GET /me with A's customer token
{"role":"CUSTOMER","sandboxId":"b6797780-8bf2-4045-b97d-c9e80dbeb4bc","email":"guest-bc435dc957ab4ea1@sandbox.invalid"}
== users per sandbox before cleanup
b6797780-8bf2-4045-b97d-c9e80dbeb4bc|CUSTOMER|guest-bc435dc957ab4ea1@sandbox.invalid
b6797780-8bf2-4045-b97d-c9e80dbeb4bc|ADMIN|admin-bc435dc957ab4ea1@sandbox.invalid
8fc345d7-5e03-4d1d-84da-bc36dcdc6021|CUSTOMER|guest-996b3787e9119ae7@sandbox.invalid
8fc345d7-5e03-4d1d-84da-bc36dcdc6021|ADMIN|admin-996b3787e9119ae7@sandbox.invalid
== set A's expires_at to 20 minutes ago; refresh in A's customer slot now:
{"status":401,"code":"SANDBOX_EXPIRED"}
== run the cleanup command (from the build)
{"event":"sandbox_cleanup","cutoff":"2026-11-30T07:03:02.656Z","deleted":1}
exit 0
== users of A and of B after cleanup
A: 0 users, sandbox rows 0
B: 2 users, sandbox rows 1
real users: admin@dev.poke, customer@dev.poke
seed sandbox: 1
== demo:cleanup from source: {"event":"sandbox_cleanup","cutoff":"2026-11-30T07:03:15.197Z","deleted":0}
```


