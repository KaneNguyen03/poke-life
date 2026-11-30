# Review 6107991175 on #32

- Reviewed commit: `27088a333eabe681fc6c2202ed2979010bc82774`
- Submitted: 2026-11-30T06:56:31Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/32#pullrequestreview-6107991175

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `27088a3` (the head did not move while I worked).

## Summary

The shell, the client and CORS do what PR 9a, design §6.1 and §6.2, and the coordinator's brief ask. I reproduced the plan's verification in a fresh clone. I also ran the slots against a browser the way a user would, delayed the hand-off on purpose, forced every refresh error, probed CORS live, and ran 16 mutations. Nothing a user hits is broken. One item needs a decision before later web PRs start: dependencies that design §7.1 names, but that no later plan section may install. The mutation run also found gaps in the tests, listed below.

## What I ran

Fresh clone at `27088a3`, `npm ci`, own database and ports from `npm run dev:env` (API 21621, web 22621, `WEB_ORIGINS=http://localhost:22621,http://127.0.0.1:22621`). Database destroyed and clone removed at the end.

- `npm run lint`, `typecheck`, `test` (web 15), `build`, `db:reset`, `test:int` (8 files, 60 tests): all exit 0.
- CI at the head: every required check is green except `qa-review` (pending).
- Live: `npm run db:reset`, `npm run dev`, then my own Playwright script (playwright-core 1.65.1, Chromium 1255, headless, one context). **To skip the 16-minute wait, I set `ACCESS_TOKEN_TTL_SECONDS` to 60 in `apps/api/src/modules/auth/access-tokens.ts` in my clone only.** I reverted it, never committed it, and waited 62 s instead of 16 min.

## Verification against the plan

| Check | Result |
|---|---|
| Unit: en/vi identical keys; two tabs of one slot → one refresh; an admin hand-off never reaches a customer tab | pass (`messages.test.ts`, `client.test.ts`) |
| Live: customer from `/` → lands on `/`, admin at `/admin/login` → lands on `/admin`, reload both, each shows its own user | pass |
| Cookies | `poke_rt_customer` and `poke_rt_admin`, both `httpOnly`, `Path=/api/v1/auth`, `SameSite=Lax`, `Secure` |
| No token in `localStorage`, `sessionStorage`, IndexedDB or `document.cookie` | pass after sign-in, after reload and after refresh. I checked every access token seen on the wire (9 by the end): `localStorage` is empty apart from `poke-locale`, there are no IndexedDB databases, and `document.cookie=""` |
| Token past its expiry, click in both tabs | pass: one `POST /auth/refresh` per slot (200), then `GET /me` 200, and no tab signed out |

## The slots, as a user breaks them (item 2)

Two tabs, then a third tab of each slot (`c1 c2 a1 a2`), in one context:

- Reload: each tab keeps its own user. The locale is shared through `localStorage`, so the admin tab reloads in `vi` too, still signed in.
- All four tokens expired, then all four tabs clicked at once: the run made **1 refresh per slot**, both 200, and each of the four tabs then showed its own user. In real Chromium the hand-off arrived before the lock passed on.
- Cookies on the wire: every `/auth/*` request carries **both** `poke_rt_customer` and `poke_rt_admin`, because the two cookies share `Path=/api/v1/auth` (design §6.2). The server picks the cookie by `X-Poke-Slot`: the customer refresh sent `slot=customer` and the admin refresh sent `slot=admin`. `GET /me` carries no cookie. This matches the design and is not a defect.
- Sign out in `c1`: `c1` and `c2` go to signed out through the hand-off, `a1` stays signed in and survives a reload, `c2` stays signed out after a reload, and only `poke_rt_admin` remains. Signing out in `a2` then signs out `a1`.
- No tab ever showed the other slot's user.

## Lock and hand-off ordering (item 3)

The author's claim holds. A `REFRESH_REUSED` needs a cookie replaced more than 10 s earlier (`auth.service.ts` `judge`). Under the per-slot lock, the next holder starts only after the previous holder's `fetch` has resolved, and by then the browser has stored the rotated cookie. So a late hand-off costs one more rotation of the **current** cookie, which returns 200.

I showed it live by wrapping `BroadcastChannel.prototype.postMessage` to deliver 1.5 s late, with `/auth/refresh` slowed by 800 ms. Two tabs of one slot with expired tokens clicked together: two sequential refreshes, both `200`, and both checks passed. After waiting 12 s more, past the grace window, a reload of both tabs gave `200, 200` and both stayed signed in.

I also ran the case with no lock at all, using a `navigator.locks` shim that runs every task at once. The result was `x 200`, `y 409 REFRESH_RACE`, then `y 200` after the 200 ms wait, carrying the new cookie: the client's retry works against the real API. The only remaining ways to reach `REFRESH_REUSED` are the lost-response case that design §6.2 accepts and the one in Note 3.

## Where the token lives (item 4)

The token lives only in a closure (`client.ts:90`, `held`). On reload a tab has no token. `restore()` (`client.ts:190`) runs `refresh(null)` under the slot's lock, which rotates the httpOnly cookie and returns a new access token. When a hand-off arrives first, the next tab takes the token from the channel and skips its own refresh. Every reload therefore rotates the refresh token once per slot. The client uses `expiresIn` (`client.ts:101`) and never decodes the token.

## CORS (item 5), live against the API

- Preflight `OPTIONS /auth/refresh` with `content-type, x-poke-slot, x-requested-with` from `http://localhost:22621`: `204`, `ACAO` set to that origin, `Allow-Credentials: true`, methods `GET,HEAD,POST,PATCH`, `Vary: Origin`. The `GET /me` preflight with `authorization` passes the same way.
- A real `POST /auth/refresh` from the allowed origin with the cookie: `200`, with `ACAO` and credentials.
- No `Access-Control-Allow-Origin` for: `http://localhost:2262`, `http://localhost:226210`, `http://localhost:22621.evil.test`, `http://evil-localhost:22621`, `https://localhost:22621`, `http://localhost:22622`, `null`, `http://localhost:22621/`, `http://LOCALHOST:22621`.
- CSRF and CORS read the same list: `AppConfig.env.WEB_ORIGINS` (`app.setup.ts:13`, `auth.controller.ts:44`). A refresh with `Origin: null` or `http://localhost:22621.evil.test` returns 403. With `http://127.0.0.1:22621`, which is listed, it returns 200.
- The CORS test title ends in `[v1:M4]`, and the test fixtures use `fake-password-123` and no JWTs.

## i18n (item 6)

- The parity test catches a removed key. At runtime, a key missing from `vi` falls back to English and then to the key itself (`messages.ts:23`). Removing `nav.signOut` from `vi` renders "Sign out" in a Vietnamese page. That is clear and nothing crashes.
- Switching to `vi` keeps the session: the header reads `Đã đăng nhập: Dev Customer` with no new request.

## Errors a user can hit (item 7)

| Case | Page state | Refresh calls |
|---|---|---|
| Wrong password | "Wrong email or password." | – |
| Admin account on `/login` | "This account cannot sign in here." | – |
| Registration off (default) | "Registration is switched off on this site." | – |
| Network failure on refresh at reload | "You are not signed in." + Sign in link (see Note 1) | 1 |
| Network failure on refresh mid-session | "Something went wrong. Try again.", still signed in | 1 |
| `409 REFRESH_RACE` every time | signed out | 2, 220 ms apart |
| `409` once, then real | signed in | 2 |
| `401 REFRESH_REUSED` | "You are not signed in." | 1 |

None of these loops. The 401 marks the slot signed out, and `restore()` runs only while the state is `unknown`.

## Testing the tests (item 8): 16 mutations, one at a time

The web mutations ran against `vitest` in `apps/web`. The CORS mutations ran against `app.setup.int.test.ts`.

Caught: one channel for both slots; dropping `credentials: 'include'`; `slotForPath` as a prefix match (`/administrator`); refresh without the lock; CORS `origin: true`; CORS substring match; a key removed from `vi`; no hand-off after a refresh; logout not telling other tabs.

**Not caught by any automated test:**

1. Access token written to `sessionStorage` in `adopt`: 15/15 pass.
2. Access token written to `localStorage`: 15/15 pass. The author's live script catches both of these, but CI does not.
3. One lock name, `poke-refresh`, for both slots: 15/15 pass. This contradicts §6.2 ("named per slot"). Its effect is only that the two slots wait on each other.
4. Slot not taken from the route (`useSlot` returns `'customer'`): 15/15 pass. Only `slotForPath` is tested, not the hook that every page uses. The live scenario would catch it with `SLOT_ROLE_MISMATCH`.
5. No retry on `409 REFRESH_RACE`, the §6.2 rule: 15/15 pass.
6. `X-Requested-With: poke-web` dropped from the auth routes: 15/15 pass. Every real refresh would then return 403, so only the live scenario catches it.
7. `expiresIn` ignored, with an assumed 1-hour lifetime: 15/15 pass. The 401 retry hides this one.

None of these is a defect at this head. They are listed as Note 6.

## Departures (item 9)

- **`main.tsx`, `App.tsx`, `index.css`**: the entry now renders `app/App.tsx`, and the stylesheet moved to `app/theme.css`. True, safe and named under `## Scope`, and it costs nothing later.
- **The two API files**: the brief asked for CORS, and both files are named under `## Scope`. The setting is exact-origin, credentials, and the same list as CSRF. Safe.
- **No i18next**: design §7.1 does not name i18next, and the typed `t()` with the parity test is enough. No cost.
- **No TanStack Query (or react-hook-form, or Zustand)**: see Should fix 1.
- **Screenshots kept on the server** (`/tmp/pr9a/live/out/`): the files exist (7 PNG files). They are in a shared `/tmp` that nobody else can see and that will not last, so the plan's visible result ("a signed-in shell in both languages") cannot be seen from the PR. See Note 7.

## Scope and checks (item 10)

The paths outside section `9a` are `apps/api/src/app.setup.ts`, `apps/api/src/app.setup.int.test.ts`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx` and `apps/web/src/index.css`. All five are named under `## Scope`. `package-lock.json` follows the listed `apps/web/package.json`, and it adds only `react-router`, `cookie-es` and `@remix-run/route-pattern`. `plan-scope` is green, and every required check except `qa-review` is green. No code comments were added: I searched every added line.

## Findings

### Blocker

None.

### Should fix

1. **The deferred libraries cost every later web PR a scope exception.** Design §7.1 says "Server state uses TanStack Query" and names react-hook-form and Zustand. The PR body says "later PRs can add them where they pay", but in `docs/process/plan-scope.json` only section `9a` lists `apps/web/package.json`. Section `9b` (`features/menu`, `features/demo`, `features/admin/layout`, `@routes`, `@locales`) does not list it, and neither does any later web section. PR 9b's menu is the first server state, so it would have to add `@tanstack/react-query` outside its scope and name it under `## Scope`, and so would the cart (Zustand) and the forms PRs. Fix it either way: add `@tanstack/react-query` and its `QueryClientProvider` in `app/App.tsx` here, or have the coordinator record that 9b and later web PRs may touch `apps/web/package.json` (in the plan or in 9b's brief). The second needs no code change.

### Notes

1. **A network error at load looks like being signed out.** When the refresh at load fails on the network, `restore()` publishes `signed-out` (`client.ts:195`), and the page shows "You are not signed in." with a Sign in link, although the cookie is still valid. A reload fixes it. There is no loop, but a separate "offline, retry" state would be clearer.
2. **The register link shows when registration is off.** `/login` links to `/register` (`SignInPage.tsx`) even though registration is off by default and on the public demo. The register page then says "Registration is switched off". The link could follow configuration later, in PR 5 or the demo PR.
3. **Login, register and logout do not take the slot lock.** If one tab of a slot signs in as a different account while another tab of that slot is refreshing, the refresh response can arrive last and overwrite the new family's cookie with the old one. The slot then belongs to the old account while the first tab shows the new one, until the next refresh flips it. This is rare and cannot reach `REFRESH_REUSED`, because the families differ. Logout is safe, because it revokes the whole family. Wrapping `login`, `register` and `logout` in the same per-slot lock would close it.
4. **`REFRESH_REUSED` and other refresh 401s are not broadcast.** `rotate()` calls `forget()` (`client.ts:149`) but does not post `signed-out`, so the slot's other tabs keep showing the user until their own access token expires, at most 15 minutes. Logout does broadcast.
5. **Web Locks needs a secure context.** `navigator.locks` exists only on HTTPS or localhost. On a plain-HTTP origin, such as a phone on the LAN at `http://192.168.x.x:22621`, `navigator.locks.request` throws, `restore()` catches it, and every tab shows "not signed in". Production is HTTPS, so this affects only device testing. A guard or a one-line README note would help.
6. **Test gaps from the mutation run.** No automated test catches: the token in `sessionStorage` or `localStorage`, a shared lock name, `useSlot` not reading the route, the 409 retry, the CSRF header, or `expiresIn`. Cheap additions: a client test that asserts `calls[].headers` include `x-requested-with`; a 409-then-200 case; the lock name recorded in `fakeLocks`; and a storage check (a jsdom `Storage` spy) in `client.test.ts`.
7. **The screenshots are not reachable from the PR.** Uploading the PNG files to the PR comment would give the record that the visible result asks for. The files are still at `/tmp/pr9a/live/out/` on the codebox.

## What I could not verify

- The real 16-minute wait. I used a 60 s TTL in my clone, as allowed.
- Browsers other than Chromium: the BroadcastChannel ordering and Web Locks were tested only in Chromium.
- Cross-origin use with `VITE_API_ORIGIN` set, with web and API on different ports: I checked the client's URLs and `credentials` in the unit test, and the API's CORS with curl, but not in a browser.

Verdict: pass with conditions

