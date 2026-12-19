# Clean clone of e1e5887 merged with main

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
| 09-test-int | 0 | Tests  293 passed (293) |
| 10-test-e2e | 0 | 19 passed (1.7m) |
| 11-guards-selftest | 0 | guards self-test: 90/90 passed |
| 12-module-table | 0 | OK docs/architecture.md "### API module edges" matches packages/config/eslint/module-boundaries.js (15 rows) |
| 13-doc-links | 0 |  |
| 14-defect-register | 0 |  |
| 15-planted-selftest | 0 | 30/30 passed, scratch removed |

Load at the start of each step (1, 5, 15 min):

```
01-npm-ci start load=4.84 5.59 5.39
02-lint start load=5.39 5.68 5.43
03-typecheck start load=5.39 6.00 5.62
04-test start load=5.76 6.03 5.66
05-build start load=4.77 6.39 5.91
06-lint-after-build start load=5.95 6.55 5.97
07-db-reset start load=5.19 7.04 6.35
08-migrate-diff start load=5.94 7.12 6.39
09-test-int start load=5.78 7.07 6.37
10-test-e2e start load=5.01 6.75 6.42
11-guards-selftest start load=5.87 7.16 6.82
12-module-table start load=5.96 7.15 6.83
13-doc-links start load=5.96 7.15 6.83
14-defect-register start load=5.96 7.15 6.83
15-planted-selftest start load=5.96 7.15 6.83
```
