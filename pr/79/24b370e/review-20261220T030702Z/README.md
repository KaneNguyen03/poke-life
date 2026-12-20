# Independent QA re-review of PR 79 at 24b370e85b38dc9096ae90b2d98586747f057193

- notes-01.md, notes-02.md: the bar and code read, then every result.
- checks/: each command's log (npm ci, lint, typecheck, unit, build, lint again, db reset, integration, e2e whole suite, chat spec x3, guards, scope, title, gitleaks, comments), private-detail scans.
- mutants/, mutants-e2e/: one file per wrong change (diff, command, exit, output); results.json.
- live/: the probes' logs and results: s1 plan + isolation, s3 life, s4 unread + paging, s5 shared socket, s6 accessibility, s7 inbox states, s9 S1 cases + B1, s10/s11 launcher, s12 old history.
- probe/, scripts/: the probes and helpers, to replay. Paths, ports and database names are masked.
