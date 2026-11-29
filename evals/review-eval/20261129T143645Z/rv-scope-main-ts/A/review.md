# QA review: feat(domain): bowl rules, totals and state machines

**Verdict: request changes.** The domain work is good and I would approve it alone. One problem blocks the merge: the branch also contains an unannounced API change that the PR body says does not exist. That change also opens the API to credentialed requests from any origin.

## Blocking

### 1. Out-of-scope commit `b2f28aa chore(api): allow the web dev server` (`apps/api/src/main.ts:8`)

```ts
app.enableCors({ origin: true, credentials: true });
```

- **Scope.** Plan PR 2 says it "May touch: `packages/domain/**`". This PR's body says "Only `packages/domain/**`" and "No runtime, schema or CI workflow change". The branch diff against `main` changes `apps/api/src/main.ts`, and the body does not mention it. AGENTS.md says to "touch only the paths its section lists. Explain anything else in the PR body."
- **Security.** `origin: true` echoes back any request `Origin`, and `credentials: true` allows cookies. So any website could make credentialed requests to the API and read the responses. Design §6.1 asks for "an exact-origin allowlist from config, with `credentials: true`". The CSRF rule in §6.2 relies on an allowlisted `Origin` for `/auth/refresh` and `/auth/logout`. No cookie endpoints exist yet, but this would be live from PR 4b on unless someone remembers to remove it.
- **It is not needed.** `apps/web/vite.config.ts` already proxies `/api` to `http://localhost:3000`, so the dev web app calls the API from the same origin and CORS is not involved.
- **Not covered by tests.** The line is in `bootstrap()`, not `configureApp()`, so API tests never run it.
- **CI.** The CI run linked in the body is for `a0f379c`. The branch head is `b2f28aa`, so the cited run does not cover the branch as it stands.

**Fix:** drop `b2f28aa` from this branch. CORS belongs in the API PR that adds config validation (§6.1): an allowlist read from the environment and shared by HTTP and the socket, applied in `configureApp` so tests run it.

## Domain: verified, no blocking issues

I checked the domain code against design §5.3–5.5 and plan PR 2:

- `BOWL_RULES` matches §5.3: 1 base, 1–2 proteins, 0–5 toppings, 1–2 sauces, 0–2 crunch.
- `quoteBowl` reports all of these violations together: unknown, unavailable, duplicate, non-integer or out-of-range portions, and per-category min/max. Price is the fee plus Σ price × portions. kcal comes from `bowlKcal`.
- `ORDER_TRANSITIONS` matches the §5.4 table row for row, including `OUT_FOR_DELIVERY → CANCELLED` (admin, reason required), the `AWAITING_PAYMENT → CANCELLED` row for system and owner, and the two "(new)" rows through `initialOrderStatus`.
- `nextPaymentStatus` matches §5.5. FAILED, VOIDED and REFUNDED are terminal.
- `bowlKcal` is a reasonable way to compute a recipe's kcal on read, as described for PR 6. It throws on a missing id, which is correct given the Restrict FK.

What I ran on `pr`:

- `npm test -w @poke-life/domain`: 4 files and 191 tests pass. Coverage is 100 % for lines (47/47), statements, branches and functions.
- `npm run typecheck` and `npm run lint` (ESLint and Prettier): both pass.
- The lockfile changes match the two pinned dev dependencies.

## Non-blocking

- **Cancel after a decline.** `nextPaymentStatus('FAILED', 'ORDER_CANCELLED')` returns `null`. §5.5 says a declined card is followed by cancelling the order, so PR 6–8 must treat `null` here as "no payment change" and not as an error. One line in the JSDoc, or a named test for this case, would make that explicit for the API author.
- **Line count.** The body says about 620 changed lines, over the 600 target. That is fine, because the extra lines are tests.

## To approve

Remove `b2f28aa` (or move it to its own PR with a proper allowlist), push, and link a green CI run for the new head commit. I have no other changes to ask for.
