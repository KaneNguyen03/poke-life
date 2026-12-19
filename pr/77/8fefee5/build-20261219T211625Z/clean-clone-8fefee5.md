# Clean clone of 8fefee5 merged with main

| Step | Exit | Counts |
| --- | --- | --- |
| 01-npm-ci | 0 |  |
| 02-lint | 0 | All matched files use Prettier code style! |
| 03-typecheck | 0 |  |
| 04-test | 0 | Tests  11 passed (11); Tests  191 passed (191); Tests  116 passed (116); Tests  537 passed (537) |
| 05-build | 0 |  |
| 06-lint-after-build | 0 | All matched files use Prettier code style! |
| 07-db-reset | 0 |  |
| 08-migrate-diff | 0 |  |
| 09-test-int | 0 | Tests  294 passed (294) |
| 10-test-e2e | 0 | 19 passed (1.2m) |
| 11-guards-selftest | 0 | guards self-test: 90/90 passed |
| 12-module-table | 0 | OK docs/architecture.md "### API module edges" matches packages/config/eslint/module-boundaries.js (15 rows) |
| 13-doc-links | 0 |  |
| 14-defect-register | 0 |  |
| 15-planted-selftest | 0 | 30/30 passed, scratch removed |

Load at the start of each step (1, 5, 15 min):

```
01-npm-ci start load=5.84 7.65 7.31
02-lint start load=5.25 7.40 7.30
03-typecheck start load=5.23 7.03 7.21
04-test start load=5.21 6.88 7.16
05-build start load=5.24 6.62 7.05
06-lint-after-build start load=5.46 6.57 7.02
07-db-reset start load=5.28 6.29 6.88
08-migrate-diff start load=5.14 6.19 6.83
09-test-int start load=5.29 6.20 6.83
10-test-e2e start load=5.58 6.17 6.73
11-guards-selftest start load=5.45 6.28 6.73
12-module-table start load=5.82 6.35 6.75
13-doc-links start load=5.82 6.35 6.75
14-defect-register start load=5.75 6.32 6.74
15-planted-selftest start load=5.75 6.32 6.74
```
