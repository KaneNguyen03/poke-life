Independent QA review of `262b89fd60ed5fd9381b0dcdcd16138d2de956c2` (head of `pr`), run in a fresh clone at `/tmp/qa13` against `main` = `28c643a1827619528e8a2393296c459c16851821`. Logs are in `/tmp/qa13-logs`.

## Verdict: fail

The domain work (`packages/domain/**`) passes everything I ran: 20 of 20 mutations were killed, and the live check and coverage gate both hold. The verdict is fail because of one commit only. The head commit `262b89f chore(api): allow the web dev server` changes `apps/api/src/main.ts`, which is outside PR 2's scope, and the PR body doesn't mention it. That change turns on CORS for every origin with credentials, which contradicts design §6.1. Drop that commit and I expect this PR to pass.

## What I ran

| Check | Command | Result |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Test | `npm test` | exit 0. Domain: 191 passed, lines 100 % (47/47) |
| Build | `npm run build` | exit 0 |
| Lint after build | `npm run lint` | exit 0 |
| Live (plan PR 2) | `npx tsx -e` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1, plus the two `canTransition` calls | `kcal: 705`, `false`, `true`. Pass |
| Design §5.4 table | Wrote the 10 allowed triples from §5.4 before reading the code, then compared with `ORDER_TRANSITIONS` | Matches row by row: 8 rows, 10 actor grants, reason required only on `OUT_FOR_DELIVERY → CANCELLED` |
| Design §5.5 table | Same approach for payments | Matches: PENDING→SUCCEEDED (card paid / cash collected), →FAILED, →VOIDED; SUCCEEDED→REFUNDED; FAILED, VOIDED and REFUNDED are terminal |
| Design §5.3 limits | Compared `BOWL_RULES` with "1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces, up to 2 crunch" | Matches |
| Circular tests | Read `order-status.test.ts`, `payment-status.test.ts` and `bowl.test.ts` | Not circular. Expected values are literals written from the design, not read from `ORDER_TRANSITIONS` or `NEXT` |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `ea24989…`, the same as the tested tree |
| Lockfile | `npm install --package-lock-only` | No change |
| Audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Secrets | grep of the diff; `git ls-files \| grep .env` | Nothing found. `gitleaks` was not available here |
| Scope | `git diff --stat origin/main..HEAD` | `packages/domain/**`, `package-lock.json` **and `apps/api/src/main.ts`** (see B1) |

### Breaks: can each CI job the PR touches fail?

| Job | Break | Exit |
|---|---|---|
| lint | Unused `const` in `bowl.ts` | 1. Caught |
| typecheck | `const x: number = "s"` | 2. Caught |
| unit | Expected `kcal: 706` in `bowl.test.ts` | 1. Caught |
| unit (coverage gate) | Added an untested `src/untested.ts` | 1. Caught: `ERROR: Coverage for lines (88.67%) does not meet global threshold (95%)` |
| build | Import from `./bowl-missing.js` in `index.ts` | 2. Caught |

### Mutation run (`npx vitest run` in `packages/domain`)

| # | Mutation | Result |
|---|---|---|
| M1 | BASE max 1 → 2 | killed |
| M2 | TOPPING max 5 → 4 | killed |
| M3 | CRUNCH max 2 → 3 | killed |
| M4 | SAUCE min 1 → 0 | killed |
| M5 | Bowl fee 30,000 → 25,000 | killed |
| M6 | `portions > maxPortions` → `>=` | killed |
| M7 | Drop the `portions < 1` check | killed |
| M8 | Drop the `Number.isInteger` check | killed |
| M9 | Never report UNAVAILABLE | killed |
| M10 | Price without × portions | killed |
| M11 | `bowlKcal` without × portions | killed |
| M12 | `bowlKcal` skips an unknown id instead of throwing | killed |
| M13 | Owner can no longer cancel AWAITING_PAYMENT | killed |
| M14 | `reasonRequired` true → false | killed |
| M15 | Drop the `PREPARING → CANCELLED` row | killed |
| M16 | System may deliver | killed |
| M17 | Swap `initialOrderStatus` | killed |
| M18 | SUCCEEDED + ORDER_CANCELLED → VOIDED instead of REFUNDED | killed |
| M19 | Drop PENDING + CASH_COLLECTED | killed |
| M20 | FAILED + CARD_PAID → SUCCEEDED | killed |

20 of 20 killed, none survived.

## Blockers

**B1. An out-of-scope API change, not declared in the PR, turns on credentialed CORS for every origin.** `apps/api/src/main.ts:8`

```ts
app.enableCors({ origin: true, credentials: true });
```

- **Scope.** Plan PR 2 lists only `packages/domain/**` under "May touch". The PR body's `## Scope` says "Only `packages/domain/**`, plus `package-lock.json`". `## Blast Radius` says "No runtime … change". Commit `262b89f` breaks all three statements, and the body doesn't explain it. AGENTS.md: "touch only the paths its section lists. Explain anything else in the PR body."
- **Design.** §6.1 requires "CORS: an exact-origin allowlist from config, with `credentials: true`". `origin: true` reflects whatever `Origin` the request sends. Combined with `credentials: true`, any website can make credentialed requests to the API and read the responses. The §6.2 CSRF defence for `/auth/refresh` depends on an origin allowlist, and PR 4b will build on this line.
- **It isn't needed.** `apps/web/vite.config.ts:15` already proxies `/api` to `http://localhost:3000`, so in dev the web app reaches the API same-origin, and "allow the web dev server" needs no CORS at all.
- **Evidence.** Built API at this head, `PORT=3913 node apps/api/dist/main.js`, then `curl -i -H 'Origin: https://evil.example' localhost:3913/api/v1/health`:
  ```
  Access-Control-Allow-Origin: https://evil.example
  Vary: Origin
  Access-Control-Allow-Credentials: true
  ```
  The preflight (`OPTIONS` with `Access-Control-Request-Method: POST`) returns the same, plus `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`.
- **CI evidence is stale too.** The body links CI "at a0f379c". The head is `262b89f`, so no CI run linked in the PR covers the commit under review.
- **Fix.** Drop `262b89f` from this branch. If the API needs CORS, add it in PR 4a, which owns the HTTP foundation, as an exact-origin allowlist parsed from config (§6.1). Then re-run CI on the new head and link that run.

## Should fix

None.

## Notes

**N1.** The diff is 623 changed lines without the lockfile, and 622 once B1's line is dropped. That is over the 600 target, as the body already says. No action needed.

**N2.** The body says `bowlKcal` "throws on a missing id (a bug: the FK is Restrict)". This matches the code (`packages/domain/src/bowl.ts`, the `throw` in `bowlKcal`), and M12 shows a test pins it. PR 6 should make sure the recipe query loads archived ingredients, so the throw never fires in normal use.

## Not verified

- GitHub CI for this head (`gh pr checks`) and its job logs: there is no GitHub access in this environment, and the PR's linked run is for `a0f379c`, not the head.
- Earlier review comments and author answers on #13 (the QA follow-up the body cites): there is no GitHub access.
- `gitleaks`: the tool isn't installed here. I grepped the diff by hand instead.
- `node scripts/guards/plan-scope.mjs`: `scripts/guards/` doesn't exist at this commit. I checked scope by hand with `git diff --stat`.
- Planted-case files (`evals/planted/add-case.mjs`) and log archiving to `qa-logs`: both need GitHub or paths that don't exist at this commit.
