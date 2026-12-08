# Independent QA re-review of PR #52 at 43fd57165a7231df5d5d2ef7cdd1fb9c7b81c201

Scratch clone of the head merged with `main` 6afdcb3 (merge tree 3c38705 = the tree tested).
Local ports and tokens are redacted (`<PORT>`, `<POKE_WEB_PORT>`, `<POKE_DB_PORT>`, `<SPARE_PORT>`, `<jwt>`).

| Log | What |
| --- | --- |
| `logs/01-npm-ci.log` | `npm ci` on the head |
| `logs/03-*.log` | lint, typecheck, unit, build, lint, db:reset, test:int, test:e2e ×3 (`03-verify-summary.log`: times, loads, exits) |
| `logs/05-audit.log`, `06-plan-scope.log`, `07-comments-fix.log`, `08-gitleaks.log`, `09-private-scan.log` | audit, scope, comments added by ff4f0b4, secrets, addresses per commit |
| `logs/10-repeat-each*` | `tracking.spec.ts --repeat-each 10` |
| `logs/11-*.log` | the built API and `vite preview` |
| `logs/12-handshake-*.log` | handshake cases incl. `/` with and without a token, `/foo`, `/rt/`, `/RT`, direct and through the proxy |
| `logs/13-main-namespace-*.log` | 20 anonymous sockets on `/` from another Origin, 70 s (S1) |
| `logs/14-live-scenario*.log` | the plan's live scenario (first at load 5.4, repeated at load 1.9) |
| `logs/15-rooms-*.log`, `16-publish.log` | six callers × three orders; one event per committed change |
| `logs/19-events.log`, `24-api-restart*.log` | event flood and reorder; API restart under an open order page |
| `logs/25-ci-checks.log` | CI on the head |
| `logs/30-bus-semantics.log` | the bus: add/remove during a publish, one function subscribed twice, an async handler that rejects |
| `logs/31-engine-*.log` | raw Engine.IO clients that keep their connection after a refusal, or never ask for a namespace |
| `logs/32-throw-sync*.log`, `33-throw-async*.log` | the API with a bus handler that throws once / whose promise rejects once |
| `logs/34-lint-async-handler.log` | ESLint on `subscribe(async …)` and on `void work()` in a handler |
| `logs/35-bus-*.log` | cost of a handler that throws on every event at 1,000 events a second |
| `logs/36-watch-race.log` | CodeRabbit's watch/unwatch race, 50 tries per caller |
| `logs/40-mutants*.log` | mutants: diff, command, exit, failing line |
| `probes/` | the scripts (`zz-race.int.test.ts` is copied into the clone only while it runs) |
