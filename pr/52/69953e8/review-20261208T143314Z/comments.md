## Comment 7511866541 at 2026-12-08T09:08:01Z

https://github.com/KaneNguyen03/poke-life/pull/52#issuecomment-7511866541

### Fix round for the re-review of `43fd571`: `69953e8`

S1 fixed; N2 and N3 taken; nothing disputed. Evidence: [fix log](https://github.com/KaneNguyen03/poke-life/tree/a8c08fb5f40ac3442fccd511584fb4860415c047/pr/52/69953e8/fix-20261208T085728Z) (`summary.md` lists the files).

**S1 (fixed in `69953e8`).** A handler is now `OrderEventHandler = (change) => void | Promise<void>`, and `publish` catches a returned promise's rejection with the same `Logger` line as a synchronous throw (`if (result instanceof Promise) result.catch(failed)`). The `publish` doc now says what is true: every handler is called without waiting for any, and a throw or a rejection is logged while the request, the other handlers and later changes go on. No new package.

| | `43fd571` (red) | `69953e8` (green) |
|---|---|---|
| bus alone, built (`probe-bus.mjs`): an async handler rejects on its first event | `first publish returned`, then `process exit code 1`; the second publish never ran | rejection logged by `OrderEvents`, `second publish ran`, `process exit code 0`, the handler got both events |
| new test: the request whose async handler rejects | `Unhandled Rejection: Error: injected async subscriber failure`, error not logged | 201 with the row committed, error logged, the next event reaches the rejecting handler and the one after it |
| lint of `events.subscribe(async (change) => { … })` | `@typescript-eslint/no-misused-promises` | lint clean (it is in the test file; `npm run lint` exit 0) |

With the catch removed on `69953e8`, the S2 test fails (`expected 500 to be 201`) and the new test fails. Without only the promise catch, the new test fails (`Unhandled Rejection`). The S2 test passes on `69953e8`.

**N2 (added).** The new test stops the rejecting handler and places another order: the stopped handler gets nothing more, and the other one does. The stop function doing nothing (R5) now fails it. The gateway never unsubscribing (R6) is not pinned: that needs the app closed mid-test, which is not small.

**N3 (doc).** `subscribe`'s doc now says: a handler added during a publish runs in that publish; the same function subscribed twice runs once, and either stop function removes it. The behaviour is unchanged.

Fresh clone of `69953e8` (with `main` `6afdcb3`), each step at load ≤ 4: npm ci, lint, typecheck, unit (contracts 11, domain 191, api 116, web 238), build, lint, `db:reset`, `test:int` 267/267, `test:e2e` 12/12, `npm audit --omit=dev --audit-level=high` exit 0. Mutants `R3` (no log) and `R8` (stop at the first error) also fail.


