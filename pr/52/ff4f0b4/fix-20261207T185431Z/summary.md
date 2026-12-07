# PR 52 fix round for the QA review of 71bda5d (head ff4f0b4)

Fix commit: ff4f0b4 "fix(realtime): refuse the default namespace and contain a throwing bus subscriber (QA S1-S5, N5)".

## Reproduced on 71bda5d (before the fix)

- S1: `S1-red-71bda5d.log`: on the built 71bda5d API, `/` with no token, with a valid token, and with `Origin: https://evil.example` all connect and are still connected after 50 s.
- S3, S4, S5, N5: the reviewer's mutants survive the 71bda5d tests: `M4-unwatch-joins-71bda5d.log` (11/11 pass), `M4b-…-71bda5d.log` (11/11), `M14-query-token-71bda5d.log` (11/11), `M12-…-71bda5d.log` (11/11), `M6-…-71bda5d.log` (web 62/62).

## Red: the new tests on 71bda5d's code (`red-71bda5d-new-tests.log`)

- S1 test fails: `expected 'connected' to be 'FORBIDDEN'`.
- S2 test fails: the error is never logged (`expected "Mock" to be called with arguments`), and rxjs rethrows it as an unhandled error (`Error: injected subscriber failure`). The test was adapted to 71bda5d's `statusChanged.subscribe` API.
- The S3 and N5 checks cannot run there (`Cannot read properties of undefined (reading 'sockets')`: no `server` handle on 71bda5d); the S4 case passes there, since that behaviour was right. Their red is the mutants below.

## Green and mutants on ff4f0b4 (fresh clone)

- `seq/`: npm ci, lint, typecheck, unit (contracts 11, domain 191, api 116, web 238), build, lint, db:reset, test:int 266/266, test:e2e 12/12, npm audit (exit 0), each started at load ≤ 4.
- `mutants-summary.txt`: 25 runs, each exit 1:
  - reviewer's survivors now killed: M4, M4b (room column of the matrix), M14 (query-string token), M12 (`disconnect` called on a socket that left), M6 (`[[true,false],[false,true]]`: new socket opened while the old one was open);
  - S1 and S2 reverted: S1 test `expected 'connected' to be 'FORBIDDEN'`; S2 test `expected 500 to be 201`;
  - reviewer's killed mutants still killed: M1, M2, M3, M7, M8, M13, M15;
  - the author's breaks still caught: B1, B2, B3a, B3b, B4, B5, B6, B7, B8, B9, B11 (B8e, B10a, B10b are e2e on code and tests unchanged since 71bda5d).
