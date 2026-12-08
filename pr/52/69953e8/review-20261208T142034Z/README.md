# Independent QA re-review of PR #52 at 69953e8ee593e09a10a3445c1b975f50ace15ee3

Scratch clone of the head merged with `main` 6afdcb3 (merge tree f0e9a56 = the tree tested).
Local ports and tokens are redacted (`<PORT>`, `<POKE_WEB_PORT>`, `<POKE_DB_PORT>`, `<SPARE_PORT>`, `<jwt>`).

| Log | What |
| --- | --- |
| `logs/01-npm-ci.log`, `logs/03-*.log` | npm ci; lint, typecheck, unit, build, lint, db:reset, test:int, test:e2e (`03-verify-summary.log`) |
| `logs/05-audit.log`, `06-plan-scope.log`, `07-comments-fix.log`, `08-gitleaks.log`, `25-ci-checks.log` | gates and CI |
| `logs/11-*.log`, `14-live-scenario.log`, `16-publish.log` | the built apps, the plan's live scenario, one event per committed change |
| `logs/30-bus-failure-modes.log` | every way a handler can fail, each in its own process; a five-second handler |
| `logs/33-returned-reject*.log` | the API whose gateway handler returns a rejecting promise once (S1) |
| `logs/33-detached-void*.log` | the API whose gateway handler leaves a rejecting promise behind with `void` |
| `logs/34-lint-handlers.log` | ESLint on an async handler, a floating call and a `void` call |
| `logs/41-mutants*.log` | mutants on the lines 69953e8 changed |
| `probes/` | the scripts |
