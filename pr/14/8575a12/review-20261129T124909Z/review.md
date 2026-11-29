# Review 6102941351 on #14

- Reviewed commit: `8575a126671afab9f82ad0ddb80ceba8398e68d6`
- Submitted: 2026-11-29T12:49:09Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/14#pullrequestreview-6102941351

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `8575a126671afab9f82ad0ddb80ceba8398e68d6` (current head of #14), in a fresh clone on the codebox host. Every Docker call went through the `sg docker` fallback, with my own compose project (`qa14b`, `127.0.0.1:55433`).

**Verdict: pass.** No Blockers and no Should-fix items. Both Should-fix items from my review of `32ff4b5` are fixed, and the fixes hold up when I try to break them.

## 1. The earlier Should-fix items

### SF1: CHECK coverage. Fixed.

I counted the design §5.3 list myself and get 21:

- **Money ≥ 0 (7):** ingredient price, product price, order subtotal, order fee, line unit price, line-ingredient price, payment amount. `orders.total_vnd ≥ 0` follows from the total CHECK plus the two non-negative operands.
- **kcal ≥ 0 (5):** ingredient, product, order total, line unit, line ingredient.
- **grams (1):** `> 0`, which is stricter than the design's ≥ 0 and matches the schema comment.
- **The other 8:** the total, quantity 1..20, the two portion ranges, max_portions 1..5, the `order_lines` PRODUCT⇔product_id rule, the `products` SIDE⇔kcal rule, and email lowercase.

These are exactly the 21 named in `migration.sql` and in `REJECTED` (`schema.int.test.ts:104-197`).

**Removing each CHECK from the migration text.** I deleted each of the 21 clauses from `migration.sql` in turn, repairing the commas, so 20 CHECKs were left each time:

- **Full file:** every one fails, with 2 or 3 failed tests: the guard plus that constraint's own row case or cases.
- **Row cases only** (`-t "rejects a row"`, guard skipped): every one still fails on its own case. The row cases and the guard are independent nets.

**A later migration.** I added `20261130000000_qa/migration.sql` and ran `test:int`:

| What the later migration does | Result |
|---|---|
| `DROP CONSTRAINT "order_lines_quantity_range"` | 3 failed |
| Adds a CHECK the design doesn't name | 1 failed (the guard) |
| Drops `payments_amount_vnd_nonneg` and re-adds it, same name, as `>= -100` | 1 failed (the row case) |

### SF2: the test-schema helper. Fixed.

I appended `SELEC broken;` to the real init migration and ran `test:int`:

- Exit code 1.
- Each file reports `TestMigrationError: Migration 20261129114534_init failed in test schema test_…: syntax error at or near "SELEC"`, with no `TypeError`.
- **0** `test_%` schemas were left.

The new `test-schema.int.test.ts` covers the same path with a fixture directory, and checks the Postgres error code `42P01`.

## 2. What the fixes added

- **The guard's list comes from the test, not from the migration.** `DESIGN_CHECKS` is built from the constraint names hand-written in `REJECTED` (`:200`), and compared with `pg_constraint` in the migrated schema (`:204-212`). So it cannot pass by copying a mistake from the migration it guards.
  - The comparison is exact. A missing CHECK fails it, and so does an unexpected one.
  - Because every name must also have a rejected row, a CHECK cannot be listed without being exercised.
- **`errorFormat: 'minimal'` (`test-schema.ts:96`) hides nothing the tests need.**
  - It changes only how Prisma renders the message. The Postgres text (`violates check constraint "…"`), `code` and `meta` are all still there, and the SF2 test reads `cause.code`.
  - I removed it, and all 36 tests still pass. The cases now match the full Postgres phrase with the constraint name expanded, which the test source never contains literally, so the false pass the author describes cannot happen either way.
  - Production's `PrismaService` keeps Prisma's default format. That difference only matters if later code matches on message text, which it should not (see the Notes).
- **The new code against wrong changes.** I ran 11 mutants:

| Mutant | Result |
|---|---|
| Later migration drops a CHECK | caught (3 failed) |
| Later migration adds an undeclared CHECK | caught (1) |
| Later migration re-adds a CHECK weakened, same name | caught (1) |
| `quantity BETWEEN 1 AND 200` | caught (1) |
| `max_portions BETWEEN 0 AND 5` | caught (1) |
| Email CHECK with `OR email LIKE '%.poke'` | caught (1) |
| Total CHECK → `total_vnd >= subtotal_vnd` | caught (1) |
| Helper does not drop the schema on a failed migration | caught (1) |
| Helper rethrows the raw error instead of `TestMigrationError` | caught (1) |
| `useTestSchema`'s `afterAll` disconnects but does not drop | **survives** (see the Notes) |
| `errorFormat` removed | survives (harmless, explained above) |

## 3. The merge

- **The branch contains `main`.** `git merge-base --is-ancestor 5974014 8575a12` succeeds.
- **The lockfile was the only conflict.** I redid `git merge 5974014` on `32ff4b5`: it conflicts only in `package-lock.json`. The rest of the result is identical to `944d06c`. Outside `packages/domain` and the lockfile, `944d06c` changes nothing relative to `32ff4b5`.
- **Install and audit are clean.** On a fresh clone, `npm ci` exits 0 (479 packages) and `npm audit` reports `found 0 vulnerabilities`. `npm ls effect` shows `effect@3.22.5 overridden`.
- **Everything else is green.** Root `npm run lint`, `typecheck`, `test` and `build` all exit 0. `npm test` includes the domain package (191/191) next to the API unit tests (6/6), and `test:int` passes 36/36 with 0 schemas left. CI run 46263101543 is at `8575a12`, 7/7 green.

## 4. Nothing the fixes broke

**Live scenario:**
- `npm run db:reset` exits 0, and `select count(*) from ingredients` gives **20**.
- A second `npm run db:seed` exits 0 with the same counts, 20/10/41/2.
- `/readyz` returns **200**, then **503** after `compose stop db`, then **200** after `npm run db:up`.

**The two CI jobs still fail when what they guard is broken:**
- **`api`:** each dropped or weakened CHECK makes `test:int` fail (above).
- **`migrate-diff`:** these are the job's two commands, run against an empty database. At this head they report `No difference detected`. Order→user NoAction→Cascade gives exit 2, and so does a `nickname` field added to `User` without a migration.

## Notes

- **`useTestSchema` dropping its schema is untested.** If `afterAll` stopped dropping, every run would leave 4 schemas in the dev database (I saw exactly that), and no test would notice. CI databases are thrown away, so this only affects local hygiene. One more `it` that counts `test_%` schemas would cover it, but I would not hold the merge for it.
- **Production keeps Prisma's default `errorFormat`.** PR 4a's error filter should map Prisma errors by `code`/`meta`, never by message text, and should never send the message to clients.
- **Notes from my previous review still stand** (`updated_at` bumps on every re-seed, `SEED_PROFILE` defaults to `dev`, the floating `postgres:17` tag, and the others). None of them hold the merge.

## Not verified

- I did not push any CI breakage. Each one was reproduced locally with the jobs' exact commands.
- Linux arm64 only.

Cleanup: I stopped my API process, removed my container, volume and network (`qa14b`), and deleted my clones.

