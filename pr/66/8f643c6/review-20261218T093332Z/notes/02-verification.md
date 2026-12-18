# Verification at 8f643c6 (scratch clone merged with main 8acedf3, a no-op)

| check | result |
|---|---|
| npm ci | exit 0 |
| lint / typecheck | exit 0 / exit 0 |
| npm test | exit 0: 785 = 11 + 191 + 116 + 467 (web 37 files) |
| build, lint again | exit 0, exit 0 |
| plan-scope --pr 66 | plan PR 13d, 22 changed, 0 outside, exit 0 |
| pr-title | ok, exit 0 |
| gitleaks origin/main..HEAD --redact | 7 commits, no leaks, exit 0 |
| guards self-test | 90/90, exit 0 |
| db:reset, test:int | exit 0; 27 files, 268 tests (started at load 7.3) |
| e2e | pending |
| CI | every job success on 8f643c6 |
