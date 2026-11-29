# Review 6102838136 on #14

- Reviewed commit: `32ff4b536db4fab9b41ec9dec5758e53fd4949b4`
- Submitted: 2026-11-29T12:19:17Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/14#pullrequestreview-6102838136

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `32ff4b536db4fab9b41ec9dec5758e53fd4949b4` (head of `KaneNguyen03/pr3-schema-seed`), in a fresh clone on the codebox host, as an agent whose `id -nG` lacks `docker` (`ubuntu adm cdrom sudo dip lxd`), so every Docker call went through the `sg docker` fallback.

**Verdict: pass.** No Blockers. I found two Should-fix items. Neither is a defect at this head, so they can go in a follow-up (PR 4a is a good place).

## What I ran

### 1. Live scenario (plan, PR 3), with my own compose project (`COMPOSE_PROJECT_NAME=qa14pr14`, `POKE_DB_PORT=55432`, `127.0.0.1` only)

| Step | Result |
|---|---|
| `npm ci` then `npm run db:reset` | exit 0 in 12.7 s. `Seeded profile dev: { ingredients: 20, products: 10, recipeRows: 41, users: 2 }` |
| `scripts/docker.sh compose -f infra/compose.dev.yml exec db psql -U poke -c "select count(*) from ingredients"` | `20` |
| `npm run db:seed` again | exit 0. Counts stay 20/10/41/2. An md5 over every id, slug, figure, recipe row, email and password hash is the same before and after (`30d851b9…`) |
| `curl /api/v1/readyz` | `{"status":"ok"} 200` |
| `compose stop db`, then `readyz` ×3 | `503` in 4–12 ms each |
| `compose pause db` (a hung database), then `readyz` | `503` after **1.014 s**, so the 1 s timeout holds |
| `npm run db:up`, then `readyz` | `200` |
| Plan figures | `edamame 60, rice 240, salmon 180, shoyu 45` |
| Passwords | Both stored as `$argon2id$…`. The prod-profile test asserts the same for the real admin |

`npm run lint` / `typecheck` / `test` / `build` all exit 0 locally. `test:int` passes 9 of 9 in 7.4 s. CI on this head is 7/7 green (run 46259910155): `api` took 32 s and `migrate-diff` 27 s, the whole run about 35 s of wall time.

### 2. Schema and migration against the design

- `apps/api/prisma/schema.prisma` matches `docs/v2-schema.prisma` exactly, apart from these removals: the `url` (it moved to `prisma.config.ts`), `Sandbox`, `ChatThread`, `ChatMessage`, `AiUsage`, `AiSuggestionCache`, and the `sandboxId` columns, relations and indexes. I checked this with a whitespace- and comment-normalised `diff`. The schema has the PR 3 models and nothing else.
- `migrate-diff` against an empty database at this head says `No difference detected`.
- Every §5.3 CHECK for these tables is in `migration.sql:251-284`. Every §5.2 delete rule is there too: Restrict at `:224,233,239`, NoAction at `:227`, SetNull at `:218,245`, and Cascade for the rest.
- **Breaking it in psql.** I tried 37 violating writes, covering every CHECK (both ends of each range), every unique constraint, dangling FKs, a second payment for one order, a duplicate `replaced_by_id`, and an `int4` overflow of `subtotal + fee`. **The database rejected all 37.** Restrict and NoAction deletes failed on ingredient→recipe, ingredient→order line, product→order line, and user with orders. SetNull worked for the event actor and the rotation chain. Cascade worked for recipe←product, order children←order, and refresh tokens←user. **No bad row was accepted.**

### 3. Seed

The ids are fixed: name-based v8 UUIDs from sha256 (`seed.ts:342`). The `prod` profile creates only the admin, and the test at `seed.int.test.ts:290` checks that. An unset or empty `ADMIN_EMAIL`/`ADMIN_PASSWORD` stops the seed with `Invalid seed environment: ADMIN_EMAIL, ADMIN_PASSWORD` and does not echo the values. `.env.example` holds only placeholders marked development-only, and the real admin fields are empty.

### 4. Harness and mutation testing

- **Isolation.** I dropped `public` entirely and ran `test:int`: 9/9 pass, `public` still had 0 tables afterwards, and 0 `test_%` schemas were left. Each file's writes, such as `owner@test.poke` and `owner@example.com`, never reached `public`.
- **Mutants.** I made 28 wrong changes, one at a time, and ran `npm test` and `test:int` after each.
  - **Caught by tests:** dropping the total CHECK; recipe→ingredient Restrict→Cascade; salmon 180→181; removing an ingredient from the catalog; `JWT_SECRET` `.optional()` or `.default()`; a default `DATABASE_URL`; `/readyz` always ok; re-hashing the password on a re-run; `create` instead of upsert for users; random ids; prod also creating the dev accounts; a plaintext prod admin password; the admin email not lowercased.
  - **Caught only by `migrate-diff`:** order→user NoAction→Cascade, order_line_ingredients→ingredient Restrict→Cascade, order_lines→product Restrict→SetNull, payments→order Cascade→Restrict, a dropped index, and a column added to `schema.prisma` without a migration. Each of these exits 2.
  - **Caught by nothing:** see Should fix 1, and the Notes.

### 5. Configuration

I booted `src/main.ts` with `env -i` and a single variable broken each time:

- `JWT_SECRET` unset: exit 1, `Invalid environment: JWT_SECRET is not set`.
- `JWT_SECRET` empty or short: exit 1, `JWT_SECRET is invalid (Too small…)`.
- `DATABASE_URL=mysql://poke:s3cretpw@…`: exit 1, `DATABASE_URL is invalid (Invalid URL)`.

`grep` for the secret values in the output found none.

### 6. CI

- **`api`:** a dropped total CHECK makes `test:int` fail (1 failed, 8 passed). Seeding twice is in the job.
- **`migrate-diff`:** reproduced locally with the job's two commands against an empty database. A missing index, an extra field or a changed FK rule each gives exit 2. As the migration comment says, CHECKs are invisible to it.
- **Run time:** fine.

### 7. The author's departures

| Departure | Reason true? | Safe? | Split out? |
|---|---|---|---|
| `apps/api/tsconfig.json` adds `prisma`, `test` | Yes. Without them, typecheck and lint skip the seed and harness | Yes | No |
| `apps/api/vitest.config.ts` `unit`/`int` projects | Yes. `npm test` stays database-free (port 1), and `int` gets real Postgres | Yes | No |
| `build` smoke step env | Yes. Boot now validates the env, and `/healthz` needs no database | Yes. The values are CI-only placeholders | No |
| root override `effect` → 3.22.5 | Yes. `npm view @prisma/config@7.10.1 dependencies` gives `effect: '3.20.0'`. GHSA-7589-6fvf-x4pw (high, ReDoS) covers `<= 3.22.0` and is fixed in 3.22.1. 3.22.5 was published 2026-11-19 | Yes. `migrate deploy`, `migrate diff` and `generate` all work under it | No. See the Note |
| ~1,340 lines against a 600 target | Yes. 494 are the copied schema (257) and the seed catalog (237). About 300 are tests | — | No. The pieces depend on each other, and splitting would not make review easier |

### 8. `scripts/docker.sh`

I ran the fallback path on this host. I passed it hostile `--format` arguments: `'; touch …; '`, `$(touch …)`, backticks, `"`, an embedded newline, `\'`, `%s %%`, `*`, `-c`, `$HOME`, and an empty string. **Each one reached Docker verbatim, and no file was created.** The script matches design §11.1. `COMPOSE_PROJECT_NAME` and `POKE_DB_PORT` survive `sg`.

## Should fix (non-blocking, follow-up)

1. **Most §5.3 CHECKs have no test, and `migrate-diff` cannot see CHECKs, so a later migration that drops one passes CI.** I dropped these one at a time and every test still passed:
   - `order_lines_quantity_range`
   - `users_email_lowercase`
   - `products_kcal_only_for_sides`
   - `product_ingredients_portions_range`
   - `orders_subtotal_vnd_nonneg`

   The delete rules are guarded by `migrate-diff`, and only the total CHECK and the PRODUCT-line CHECK have tests (`schema.int.test.ts:793,799`). PR 5 changes `users` and `orders`. A short table-driven test in `schema.int.test.ts` would guard all of them: one violating row per named constraint, each expecting the constraint name. A cheaper alternative is to assert the set of `pg_constraint` names with `contype='c'`.
2. **`createTestSchema` leaks its schema when a migration fails, and hides the error.** It runs `CREATE SCHEMA` at `test-schema.ts:34` before applying the migrations. When `:41` throws, nothing drops the schema, `db` stays undefined, and `afterAll` throws `TypeError: Cannot read properties of undefined (reading 'drop')` (three times in my run). After adding one bad line to the migration, three `test_*` schemas stayed in the dev database. Fix: drop the schema in a `catch` around the migration loop, and guard `db?.drop()`. This happens locally only, because CI databases are thrown away.

## Notes

- **`/readyz` timeout is untested.** Setting `READY_TIMEOUT_MS` to 60 000 passes every test, because the unit test uses a closed port, which fails at once. A hung database (`docker pause`) answered 503 at 1.01 s by hand.
- **Seed details no test covers:**
  - Changing a side's kcal, a recipe's portions or rice's price passes every test (only the four plan figures are asserted).
  - Removing the `deleteMany` of stale recipe rows (`seed.ts:398`) also passes, because the re-run test never changes the catalog.
- **Every seed run bumps `updated_at` on every catalog row** (`max(updated_at)` moved from 12:06:18 to 12:06:26 with no data change). This matters if PR 19 derives its "catalog version" from `updated_at`.
- **`SEED_PROFILE` defaults to `dev`** (`prisma/seed.ts:195`). A prod run that forgets it fails only because `DEV_ACCOUNT_PASSWORD` is missing. Requiring it explicitly would be safer for PR 21a.
- **A prod re-seed never changes the admin password** (`seed.ts:424`), and a new `ADMIN_EMAIL` adds a second admin while keeping the old one. Worth a line in the PR 21b runbook.
- **The bowl fee of 30,000 ₫ is not in this PR.** No schema column holds it, so it belongs to the domain constant (PR 2). I could not check it here.
- **Postgres image:** `postgres:17` is a floating major tag in CI and in `compose.dev.yml`, not a digest. It matches the plan's wording.
- **The `effect` override is unscoped and has no removal trigger.** Remove it once Prisma depends on `effect >= 3.22.1`.
- **`AGENTS.md` does not yet say to copy `.env.example` to `.env`** before `npm run dev` or `db:*`. It is outside this PR's paths, so a later PR could add it.
- **Pre-existing, from PR 1:** the API listens on all interfaces (`*:53014` in `ss -ltnp`). On this shared host, `127.0.0.1` would be safer for dev.

## Not verified

- I did not push the CI breakages. Each one was reproduced locally with the job's exact commands.
- I did not check the bowl fee figure (see the Note above).
- Linux arm64 only.

Cleanup: I removed my container, volume and network (`qa14pr14`), stopped my API process, and deleted the clone.

