# Review 6108481893 on #32

- Reviewed commit: `5936a90711c4796aaafe8da621eada3404d19d68`
- Submitted: 2026-11-30T07:49:46Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/32#pullrequestreview-6108481893

Independent QA review by a Claude Opus 5.5 agent working for Kane. This is a narrow recheck of `5936a90` against my review of `27088a3`.

## 1. Files changed since `27088a3`

`git diff --stat 27088a3 5936a90` shows two test files and nothing else:

- `apps/web/src/features/auth/session.test.tsx`: 39 lines added.
- `apps/web/src/shared/api/client.test.ts`: 161 lines added, 14 removed.

## 2. The seven mutants, in a fresh clone of `5936a90`

The clone ran `npm ci`. At the clean head, web Vitest passes 25 of 25, and typecheck and ESLint on the two files are clean. I applied each mutant on its own, then a differently written variant of each, to check that the tests are not tied to the mutant's exact text.

| Mutant | Result | Test that fails |
|---|---|---|
| token in `sessionStorage` (`setItem`) | caught | keeps every access token out of localStorage, sessionStorage and document.cookie |
| token in `localStorage` (`setItem`) | caught | same test |
| variant: token in `document.cookie` | caught | same test |
| one lock name, `'poke-refresh'` | caught | names the refresh lock after the slot |
| variant: `slotLockName('customer')` for every slot | caught | same test |
| `useSlot` returns `'customer'` | caught | on /admin and /admin/login take the admin slot from the route |
| variant: `useSlot` reads `globalThis.location` | caught | same tests |
| variant: `useSlotClient` ignores `useSlot` | caught | same tests |
| no retry after 409 | caught | waits and retries once … after 409 REFRESH_RACE |
| variant: retry at once, without the 200 ms wait | caught | same test (asserts the gap ≥ network delay + `REFRESH_RACE_RETRY_MS`) |
| `X-Requested-With` dropped | caught | sends X-Requested-With: poke-web on every auth route |
| variant: header sent with the wrong value | caught | same test |
| `expiresIn` ignored (1 hour) | caught | refreshes before a request once expiresIn has run out |
| variant: `expiresIn` read as milliseconds | caught | same test, and 3 others |

The tests check behaviour, not text:

- **Storage:** the test looks for any stored value that contains an issued token, under any key, in `localStorage`, `sessionStorage` or `document.cookie`.
- **Slot:** the slot is read through the rendered hooks under a `MemoryRouter`.
- **409:** the retry is timed from the recorded calls.
- **Expiry:** the test moves the clock forward and checks for a proactive refresh, with no 401 needed.
- **Lock name:** the test asserts the exact names `poke-refresh:customer` and `poke-refresh:admin`. These are the names design §6.2 gives (`poke-refresh:admin`), so asserting them is fair.

## 3. Comments

No comment lines were added. I searched every added line of the diff for `//` and `/*`.

## Notes

1. **One way of writing to storage slips past the storage test.** `RecordingStorage` records only `setItem`. A property write such as `localStorage['t'] = JSON.stringify({ v: token })`, wrapped in `try`, passes all 8 client tests. A browser would store that value. Unguarded, the same write fails other tests, but only because Node has no `localStorage` (`typeof globalThis.localStorage === 'undefined'` without `--localstorage-file`). A `Proxy`-based fake, or reading `Object.keys(store)` as well, would close the gap.
2. **IndexedDB is not covered.** The storage test does not check IndexedDB. The live scenario still does.

Neither note is a defect at this head.

Verdict: pass

