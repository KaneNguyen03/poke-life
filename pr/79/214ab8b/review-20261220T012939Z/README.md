# Independent QA review of PR 79 at 214ab8ba4b4de28f77f4c8916045013c4709b546

- notes-01..04: the bar, the verification table, the mutation table, the live results.
- checks/: each command's log (npm ci, lint, typecheck, unit, build, lint again, scope, title, guards, gitleaks, comments, integration, e2e x4), private-detail scans.
- mutants/, mutants-e2e/: one file per wrong change (diff, command, exit, output); results.json.
- live/: the probes' logs and results (s1 plan + isolation, s3 life, s3a double copy, s3e lost ack, s4 unread + paging, s5 shared socket, s6 accessibility + layout, s7 CodeRabbit claims).
- probe/, scripts/: the probes and helpers, to replay. Paths, ports and database names are masked.
