# PR 52 fix round for the re-review of 43fd571 (head 69953e8)

Fix commit: 69953e8 "fix(orders): catch a bus handler's rejected promise, and type async handlers (QA S1)".

## Red on 43fd571

- `S1-red-probe-43fd571.log`: the built 43fd571 bus alone, one async handler that rejects on its first event: "first publish returned", then `process exit code 1`; the second publish never ran.
- `S1-red-test-43fd571.log`: the new test on 43fd571's code: `Unhandled Rejection: Error: injected async subscriber failure`, and the error is not logged (`expected "Mock" to be called with arguments`).
- `S1-red-lint-43fd571.log`: lint of the new test file on 43fd571's types: `@typescript-eslint/no-misused-promises` refuses `events.subscribe(async (change) => …)`.

## Green on 69953e8 (fresh clone, each heavy step at load ≤ 4): `seq/`

- npm ci, lint (the test file's `subscribe(async (change) => …)` included), typecheck, unit (contracts 11, domain 191, api 116, web 238), build, lint, db:reset, test:int 267/267, test:e2e 12/12, npm audit exit 0.
- `seq/11-probe-bus.log`: the same probe on the built 69953e8 bus: the rejection is logged by `OrderEvents` (Nest Logger), the second publish runs, `process exit code 0`, the handler got both events.

## Mutants on 69953e8 (`mutants-summary.txt`), each exit 1

- `S1-break-no-async-catch` (the returned promise not caught): the new test fails (`Unhandled Rejection`, not logged).
- `catch-removed-entirely`: the S2 test (`expected 500 to be 201`) and the new test both fail.
- `R5-stop-does-nothing`: the new test fails (the stopped handler still ran) (N2).
- `R3-error-swallowed-without-log`, `R8-stop-at-first-error`: fail.
