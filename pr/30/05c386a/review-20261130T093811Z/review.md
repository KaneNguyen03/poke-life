# Review 6109781039 on #30

- Reviewed commit: `05c386a48b186e81a84fb8204eb1560fbfbc1f34`
- Submitted: 2026-11-30T09:38:11Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/30#pullrequestreview-6109781039

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit `ef23051` (the head did not move during the review). This is a re-review after my pass of `33aeeae`.

## Summary

The fix is two test files, and nothing else changed. Typecheck, the web unit tests and the new integration test all pass on a fresh clone. The new test fails when `toMe` drops `sandboxId` or returns `undefined` for a guest. One mutant survives every check: making the contract field optional (Note 1). It is not a hold. No Blockers, no Should-fix.

## Nothing else moved

- `79f50b6` has parents `33aeeae` and `850884f`. Every file the PR changes is byte-identical between `33aeeae` and `79f50b6` (0 files differ). Every other file is identical between `850884f` and `79f50b6` (0 files differ).
- `git diff 79f50b6 ef23051 --stat` lists exactly `apps/api/test/demo/web-session-contract.int.test.ts` (+82) and `apps/web/src/shared/api/client.test.ts` (+2).
- Since then `main` has moved on to `48c8187` (#29). That commit renames tests in 6 files, none of them the PR's. The PR's CI run `46391051369` builds `ef23051` merged with `48c8187` (merge commit `05c386a`), and every job passes.

## 1. Fresh clone of `ef23051` (this checkout's own database, `poke_47014c`)

- npm ci 0, lint 0, typecheck 0, unit tests 0 (contracts 2, domain 191, api 45, **web 25**), build 0, `db:reset` 0, `test:int` 0 (76 tests).
- `npx vitest run --project int test/demo/web-session-contract.int.test.ts`: 2 passed.

Mutants, applied one at a time; each run was typecheck, then the unit tests (web included), then the integration tests:

| Mutant | typecheck | unit | int |
|---|---|---|---|
| `toMe` drops `sandboxId` | **fails** | pass | **fails**: both new tests, plus the cleanup tests |
| `toMe` returns `undefined` for a guest (cast past TS) | pass | pass | **fails**: the new guest test, plus 4 demo tests |
| contract `sandboxId: z.uuid().nullable().optional()` | pass | pass | pass: **survives** |

## 2. Is the new test honest?

- It imports `sessionResponseSchema`, `meResponseSchema` and `sandboxSessionResponseSchema` from `@poke-life/contracts`. Those are the same exports the web client parses with: `apps/web/src/shared/api/client.ts:4,76,134` and `features/auth/SessionCheck.tsx:1,24`. They are not copies.
- It calls the real routes over HTTP: login, refresh, create-sandbox, `admin-session` and `/me`. It seeds the dev profile into its own test schema (`useTestSchema`), inside this checkout's database.
- It appears in the `api` job's log on the PR's run (`46391051369`, job `141753312792`), where both cases pass.

## 3. The fixtures

`client.test.ts` hands `USERS[slot]` back as the session user and as the `/me` body, and asserts the client state equals it. The client never branches on `sandboxId`. The customer fixture is `null` and the admin fixture a sandbox id, so the client parses both shapes. A real admin (`sandboxId: null`) is handled no differently in this file, so nothing is hidden. A later web PR that does branch on `sandboxId` (PR 9b's "Open admin view") will need its own fixtures for each case, as it would anyway.

## 5. Comments

Neither file adds a comment.

## Findings

### Blocker

None.

### Should fix

None.

### Notes

1. **Making `sandboxId` optional in the contract is not caught by any test.** `packages/contracts/src/auth.ts` with `.nullable().optional()` passes typecheck, all unit tests and all integration tests, because the API still sends the field. Loosening the contract this way would let a later API change drop the field without a test noticing. A contracts unit test in which `meResponseSchema` rejects a user without `sandboxId` would close it. This is not a hold: no shipped code depends on the field being required.
2. My earlier Notes on `33aeeae` still stand:
   - the capacity lock is untested
   - the rollback hazard should be recorded for PR 21a
   - `admin-session` and refresh could take the existing `writes` limit
   - one bad sandbox makes the whole cleanup run fail; the author placed the per-sandbox delete in PR 21b

## What I could not verify

- A browser run of the web client against the API: there is no e2e harness yet (PR 11).
- Order, chat and statistics isolation over HTTP: those routes do not exist yet.

Verdict: pass

