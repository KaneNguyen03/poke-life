# Independent QA review of PR #52 at 71bda5dd026861c379b28e5bed65d599fa57e924

Scratch clone of the head (already contains `main` 25b0b9b; merge tree 254f54a, the tree tested).
Local ports and tokens are redacted (`<PORT>`, `<POKE_WEB_PORT>`, `<POKE_DB_PORT>`, `<jwt>`).

| Log | What |
| --- | --- |
| `logs/01-npm-ci.log` | `npm ci` on the head |
| `logs/02-derived-rules.md` | who receives / may join, derived from design §8, §6.3, §6.5 before reading the gateway |
| `logs/03-*.log` | lint, typecheck, unit, build, lint, db:reset, test:int, test:e2e ×3 (`03-verify-summary.log`: times, loads, exits) |
| `logs/04-lockfile-diff.log`, `05-audit.log` | lockfile entries added/changed against main; `npm audit` |
| `logs/06-plan-scope.log`, `07-comments.log`, `08-gitleaks.log`, `09-private-scan.log` | scope guard, added comment lines, secrets, addresses per commit |
| `logs/10-repeat-each*.log/xml` | `tracking.spec.ts --repeat-each 10` |
| `logs/11-*.log` | the built API and `vite preview` used for the probes |
| `logs/12-handshake-*.log` | handshake cases, direct and through the web proxy; expired token |
| `logs/13-main-namespace.log` | anonymous sockets on the default namespace `/` |
| `logs/14-live-scenario.log` | the plan's live scenario |
| `logs/15-rooms-*.log` | six callers × three orders, receive and join, with real sockets |
| `logs/16-publish.log` | one event per committed change, none for refusals and the replay |
| `logs/17-expiry-long*.log` | real token expiry: Node sockets, two tabs, network error, sign-out race |
| `logs/18-session-change.log` | CDP frames across sign-out, another account, a refused refresh |
| `logs/19-events.log` | flood, unparseable events, reordered events, refresh loop, cancel race |
| `logs/20-mutants*.log`, `23-e2e-mutants*.log` | mutants: diff, command, exit, failing line |
| `logs/21-*.log` | a bus subscriber that throws once |
| `logs/22-cost.log` | 200 sockets and 1,000 `order.watch`/s from one visitor |
| `logs/24-api-restart*.log` | API restarted under an open order page |
| `logs/25-ci-checks.log` | CI on the head |
| `logs/26-*.log` | `npm run dev`: live update through the dev proxy, Vite HMR socket |
| `probes/` | the scripts, to replay any of the above from a scratch clone |
