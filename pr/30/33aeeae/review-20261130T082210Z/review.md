# Review 6108827382 on #30

- Reviewed commit: `33aeeaeb48fcabf85db4077020867e58e4d5c3da`
- Submitted: 2026-11-30T08:22:10Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/30#pullrequestreview-6108827382

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `33aeeae` (the head did not move during the review). This is a re-review after my review of `3bfaeab`.

## Summary

The Should-fix from my last review is closed: login and the session issuer now each have a test that fails when their expiry check is removed. Two of my Notes are also closed. The test for the cleanup lock fails without the lock, and the tests for `sbx` fail when it is read from a header or query. Of my 19 earlier mutants, 18 now fail a test, plus two new ones I added. Everything passes on a fresh clone, and the live scenario with two sandboxes and the isolation probes still hold. No Blockers, no Should-fix.

## Runs (fresh clone of `33aeeae`, this checkout's own database)

- npm ci, lint, typecheck, unit tests (2 + 191 + 45 + 1), build, `db:reset` and the integration tests (10 files, 66 tests) all pass. The five unit cases from the plan are among them.
- **Live scenario** (built API, `TRUSTED_PROXY_IPS=127.0.0.1`):
  - I created sandboxes A and B. `admin-session` for A returned 204, and `GET /me` with the admin-slot token returned `ADMIN` and A's sandbox id. The customer token still returned `CUSTOMER`.
  - After cleanup, A's rows were gone and B could still open its admin view.
- **Isolation probes:**
  - A's admin calling `admin-session` gets 403. A real customer gets 403.
  - A's customer calling `admin-session?sandboxId=<B>&sbx=<B>` gets 204, and the admin it issues belongs to A.
  - A token of A's with B's id swapped into its payload gets `GET /me` → 401.

## 1. Mutants, run one at a time against the whole unit and integration suites

Caught:
- seed sandbox dropped from the read scope
- writes using the read scope
- `admin-session` issuing another sandbox's admin
- refresh accepted at `expiresAt`
- cleanup at exactly 15 minutes (`lte`)
- cleanup deleting the seed sandbox
- raw IP stored
- the limit keyed globally
- **cleanup lock removed** (new test: "waits while another run holds the cleanup lock")
- **`sbx` taken from an `x-poke-sandbox` header** (the new `sbx` test plus the matrix rows)
- **expiry check removed from `login`**
- **expiry check removed from `issueFor`**
- cleanup delay below the token lifetime
- `sbx` signed as null
- `admin-session` without the role check
- `DEMO_FULL` counting the seed sandbox or expired sandboxes
- IPv6 hashed by full address

New mutants, also caught:
- the cleanup lock taken on a different key
- `admin-session` taking the sandbox from `?sandboxId=`
- `orders_sandbox_id_fkey` set to `ON DELETE SET NULL` in the migration (5 tests fail)
- `users_sandbox_id_fkey` set to `ON DELETE SET NULL` (5 tests fail)

Survived: only the capacity lock removed from `createSandbox` (Note 1).

## 2. The `rowsOf` change

The author describes `33aeeae` as a product fix. In fact the only product-code change in that commit is exporting `SANDBOX_CLEANUP_ADVISORY_LOCK` from `sandbox-cleanup.ts:6`. The change to `rowsOf` is in the test.

**What changed.** Before, `rowsOf` found a sandbox's users and orders by `sandbox_id` at the moment it was called. After a delete that returned no ids, so every "gone" count passed whether or not anything was deleted. Now it remembers every user and order id it has seen for the sandbox and counts those rows by id. It reports the sandbox, users, refresh tokens, orders, lines, events and payments.

**This makes the check real.** If a sandbox foreign key were `SET NULL`, the users or orders would be detached and left behind. That now fails five tests, as the two FK mutants above show.

**What `SET NULL` detaches in this schema:**
- `order_events.actor_id → users`, which design §5.2 says to keep as an audit row
- `refresh_tokens.replaced_by_id → refresh_tokens`, which is moot because the cascade deletes every token of the user

**Live check.** I gave sandbox C two users, 5 refresh tokens (a rotation chain), 2 orders with 4 lines, 2 line ingredients, 2 events and 2 payments. I also added an event on a *real* customer's order whose actor was C's admin. Then I set C's `expires_at` to 20 minutes ago and ran `node dist/modules/demo/cleanup.command.js`, which printed `deleted: 1`.
- Afterwards C's users, tokens, orders, lines, line ingredients, events and payments are all 0.
- The event on the real order is kept, with `actor_id` NULL.
- B's 2 users, the 2 real users, their orders, the catalog (71 rows) and the seed sandbox are unchanged.

Nothing that should be deleted is kept, and nothing that should be kept is deleted. One gap: `rowsOf` does not count `order_line_ingredients`, although they go with their lines through the cascade, and I confirmed they did in the live run.

## 3. The exported lock key

`SANDBOX_CLEANUP_ADVISORY_LOCK` is used only in `sandbox-cleanup.ts` and in `test/demo/sandbox-cleanup.int.test.ts` (`git grep`).

The repo has two advisory locks: `0x706f6b6501` (482905646337, capacity) and `0x706f6b6502` (482905646338, cleanup). Prisma Migrate uses its own fixed key, 72707369. Nothing collides.

## 5. Answers to CodeRabbit's architecture notes

- **Rolling back below PR 5 signs a guest admin as a real admin.** This is real: older code signs `sbx: null`. The answer defers it to PR 21a, and that is acceptable because nothing is deployed. But it lives only in a PR comment. See Note 2.
- **No rate limit on `admin-session`.** Each call writes a refresh family row. This adds no new risk: `/auth/refresh` already writes a row per call with no limit (PR 4b), and the rows go with the sandbox. The `writes` limit of 60 per minute per user (design §6.1) already exists and would fit both. See Note 3.
- **A bearer token works up to 15 minutes after expiry.** This is design §6.5, and `session-timing.int.test.ts` pins it. Not a defect.
- **Retention depends on cleanup running.** The hourly timer is plan PR 21b. Not a defect.

None of the four answers waves away a defect that a user of this head would hit.

## 6. Comments

`git diff 3bfaeab 33aeeae` adds no comments. The only comments in the whole PR are still the two doc comments on contract schemas (`packages/contracts/src/auth.ts:63`, `packages/contracts/src/demo.ts:3-8`). Both are on the keep list.

## Findings

### Blocker

None.

### Should fix

None.

### Notes

1. **The capacity lock is still unproven.** Removing `pg_advisory_xact_lock(SANDBOX_CAPACITY_ADVISORY_LOCK)` from `demo.service.ts:44` passes every test, so nothing shows that concurrent creates at 499 stop at 500. The author did not claim to close this half of my earlier Note 3.
2. **Record the rollback hazard where PR 21a will see it.** Put it in the plan's PR 21a section or in an issue, not only in a PR comment: rolling back below this migration must first delete every sandbox except the seed sandbox.
3. **`admin-session` and `/auth/refresh` could take the existing `writes` limit** to bound refresh-family rows per user. This is a choice for Kane, not a defect in this PR.
4. **The earlier Notes still stand:**
   - one bad sandbox makes the whole cleanup run fail; the author placed the per-sandbox delete in PR 21b
   - a later route that forgets `scopeFor` is caught only by a cross-sandbox matrix row
   - seed orders arrive with PR 16 in the plan, not PR 7
5. **The new lock test waits a fixed 1.5 s** before asserting the run has not finished. On a loaded host that is enough, because the assertion can only fail if the run finishes early, never if it is slow. It also holds a database-wide lock, which is safe because no other test file runs cleanup.

## What I could not verify

- Order, chat and statistics isolation over HTTP: those routes do not exist yet.
- A browser run of the two side-by-side tabs.
- Production proxy behaviour.

Verdict: pass

