# Clean clone of 95f00d1 merged with main 29ed617

| Step | Exit | Counts |
| --- | --- | --- |
| 01-npm-ci | 0 |  |
| 02-lint | 0 |  |
| 03-typecheck | 0 |  |
| 04-test | 0 | Tests  11 passed (11); Tests  191 passed (191); Tests  117 passed (117); Tests  537 passed (537) |
| 05-build | 0 |  |
| 06-lint-after-build | 0 |  |
| 07-db-reset | 0 |  |
| 08-migrate-diff | 0 | No difference detected. |
| 09-test-int | 0 | Tests  299 passed (299) |
| 10-test-e2e | 0 | 19 passed (1.7m) |
| 11-guards-selftest | 0 | guards self-test: 90/90 passed |
| 12-module-table | 0 | OK docs/architecture.md "### API module edges" matches packages/config/eslint/module-boundaries.js (15 rows) |
| 13-doc-links | 0 |  |
| 14-defect-register | 0 |  |
| 15-planted-selftest | 0 | 30/30 passed, scratch removed |
| 16-planted-case | 0 | CAUGHT   p72-lint-module-edge-chat (lint, exit 1, 72.1 s) 2:8  error  Module "chat" may not import module "orders" (design §6.6)  poke/module-boundaries; planted defects (pr): 1/1 caught, 0 problems, 184 s |

Load at the start of each step (1, 5, 15 min):

```
01-npm-ci start load=4.28 4.20 4.26
02-lint start load=5.99 4.66 4.42
03-typecheck start load=5.26 4.95 4.56
04-test start load=4.76 4.86 4.55
05-build start load=5.71 5.16 4.68
06-lint-after-build start load=5.81 5.21 4.70
07-db-reset start load=5.47 5.43 4.85
08-migrate-diff start load=5.38 5.42 4.85
09-test-int start load=5.11 5.36 4.83
10-test-e2e start load=5.29 5.71 5.08
11-guards-selftest start load=5.92 6.33 5.43
12-module-table start load=5.92 6.33 5.43
13-doc-links start load=5.92 6.33 5.43
14-defect-register start load=5.77 6.29 5.42
15-planted-selftest start load=5.77 6.29 5.42
16-planted-case start load=5.88 6.29 5.44
```
