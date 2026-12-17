Independent QA review of PR #66 at 63809001c3d6b33f793a99bc91ca56957e4b7615 (scratch clone merged with main fbb50ed, a no-op).
verify/: command logs (npm ci, lint, typecheck, test, build, int, e2e, guards, scope, title, gitleaks, dev servers, builds, hooks diff, mutants per id).
live/: the plan scenario, one JSON per step. measure/, a11y/, probe-scheme/, probe2/, largetext/, repro-two-updates/: measurements at the head.
compare-main/ vs compare-head/, cls-main/ vs cls-head/: the same probes on main and on the head.
mutants/: the mutation run. tools/: the scripts. captures/, sheets/: images, kept as records only (not-kept.txt).
Paths, ports and idempotency-key values are redacted; equal keys keep equal labels.
