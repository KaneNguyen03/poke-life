# Review 6575599281 on #115

- Reviewed commit: `e8ada5616442189f61939bd88ec9fdc841a252a9`
- Submitted: 2026-12-31T15:14:46Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/115#pullrequestreview-6575599281

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit e8ada5616442189f61939bd88ec9fdc841a252a9, run in a scratch clone on a shared two-core host.

**Pass.** The test times out on `main` on a loaded machine with nothing wrong, it did not in 30 runs at the head, and 10,000 ms follows from its waits and from measured runs. The longer limit hides nothing: a hang and the redirect fault both still turn it red. Two Notes, neither a condition.

Logs: [qa-logs](https://github.com/KaneNguyen03/poke-life/tree/26df5a3ca20b155790a436ffeb58bc40b4953489/pr/115/e8ada56/review-20261231T151259Z) (paths, ports and process ids masked). The test runs went one at a time under `nice -n 10`; the guards ran beside some of them.

## What I ran

| # | Check | Result |
| --- | --- | --- |
| 1 | Scope | Two single-parent commits on `bd26d8e2`, two files, one changed line each. `plan-scope --pr 115` takes the fix route, exit 0. With `evals/planted/README.md` added and named, it answers `HARNESS FILE`, exit 1, as the author says. |
| 2 | The test's waits | 3,320 ms is right; the new limit changes no assertion and no wait. Below. |
| 3 | The test by itself, `main` | **2 of 30 timed out** at 5,000 ms. |
| 4 | The test by itself, head | **30 of 30 passed**, longest 4,128 ms. |
| 5 | Both ways | Below: each result as it should be. |
| 6 | Other tests that boot | N1. |
| 7 | Whole file, head | 30 of 30 runs, 16 of 16 tests each, loads 8.08 to 13.80. This test took 410 / 588 / 1,481 ms (shortest / median / longest). |
| 7 | API unit suite | Three runs each at the head and at `main`. No failure is caused by this pull request. Below. |
| 8 | Documents and words | `docs/architecture.md:339` matches `package.json:46-51`: `ws` 8.23.4 under `engine.io-client` and `miniflare`. No file under `docs/` still says 8.23.1. |
| 9 | Guards and hygiene | Exit 0: guards self-test (132/132), `pr-title`, `doc-links`, `module-table`, `no-exists-only-tests`, `v1-checks`, `no-env-files`, gitleaks, prettier on both files. |

### What the test waits for

- `until` (`ops.test.ts:91`) gives up after 3,000 ms and reads every 20 ms, then `sleep(300)` always runs in full: 3,320 ms.
- The two listens, the boot, the request and the closing have no limit in the test. Only the test's timeout ends them.
- The product's `REPORT_TIMEOUT_MS` (5,000 ms) does not decide the test, since the stand-in answers at once.
- A missing warning still ends in `until`'s own error, unless boot and request take more than 6,980 ms. My longest was 4,084.

### The test by itself

I ran `main`, a copy with time marks (limit 60,000 ms) and the head in turn, 30 rounds, so their loads compare.

| Version | Result | Shortest / median / longest | Load at start |
| --- | --- | --- | --- |
| `main` | 28 passed, 2 timed out (5,167 ms at 13.92; 5,185 ms at 9.01) | 819 / 1,688 / 5,185 ms | 7.02 to 16.07 |
| with marks | 30 passed | 732 / 1,741 / 4,642 ms | 6.84 to 15.43 |
| head | 30 passed | 602 / 1,166 / 4,128 ms | 6.69 to 15.45 |

- In both timeouts the log shows `error_report_failed error=TypeError`: the product did its work.
- With marks: boot 281 / 932 / 3,240 ms, request 73 / 420 / 899 ms, closing 5 / 30 / 116 ms. The slowest sum of the three was 4,200 ms.
- The author has 3 of 30 and 6,242 ms, at higher loads (10.44 to 18.23 on `main`). The two sets agree in kind. The author's saved rows give exactly the figures in the comment.
- The time is spent waiting for a core. In the slowest marked run the test's main thread was on a core for 252 ms of 4,620 and ready but waiting for one for 4,060. There were no major page faults.

### Is 10,000 ms the figure?

Yes, I would defend it. Before my runs I expected 1 to 6 timeouts on `main`, none at the head, and a longest near 6 s.

- **Enough here:** the longest whole run in either set is 6,624 ms. The author's worst case, both extremes in one run, is 9,562 ms, and no run came near it.
- **Enough on the runners:** `unit` took 329 to 332 ms for this test in the last eight successful runs on `main`, and 332 ms at this head. The whole command of `p91-sentry-follows-redirect`, npm and start-up included, passed clean in 5.0 s at this head and 4.6 to 6.1 s in three other runs.
- **Not too long:** a hang costs 5 s more than before. `unit` has 10 minutes; `planted-defects` has 15 and used 508 s.

### Both ways, at the head

| Scratch change | Result |
| --- | --- |
| Delay up to 9,500 ms | passed, 9,555 ms |
| Delay up to 10,300 ms | failed: `Test timed out in 10000ms.` |
| A promise that never settles, before the boot | failed after 10,231 ms: `Test timed out in 10000ms.` |
| Planted `p91-sentry-follows-redirect` (fetch follows the redirect), three runs | failed 3 of 3 in `until`, `ops.test.ts:94`: `Error: timed out`, after 6,107, 5,774 and 3,692 ms |

The last row shows a gain: two of those three runs lasted over 5,000 ms, so the old limit would have hidden the fault's own error behind a timeout.

### The API's unit suite

| Run | Load | Head | Load | `main` |
| --- | --- | --- | --- | --- |
| 1 | 8.48 | 150 of 151: `config.test.ts` | 12.24 | 150 of 151: `config.test.ts` |
| 2 | 10.05 | 149 of 151: `payment-expiry`, `rate-limiter.test.ts` | 10.15 | 146 of 151: `ai-client`, `config.test.ts`, `payment-expiry`; 2 skipped by the `health` hook |
| 3 | 8.98 | 151 of 151 | 9.43 | 151 of 151 |

I had expected only tests at the 5,000 ms default to run out. That was too narrow. `config.test.ts` ran past the 30,000 ms limit of the process it starts, and `rate-limiter.test.ts:74` measured 89.7 ms against its 50. Neither file is touched here. `config.test.ts` failed at `main` in the same way; the `rate-limiter` failure came once, at the head only, in a file that shares nothing with the changed line. This pull request's own test passed in all six suites (352 to 1,509 ms).

## Findings

No Blocker. No Should fix.

**N1. The same default limit stands in other tests** (a limit; a change to them is a pull request of its own). These tests of the `unit` project boot the application, or a Nest module, inside the test under 5,000 ms. Times are from my six suites; for `ops.test.ts` they include the 30 whole-file runs.

| Test | Longest | Ran out |
| --- | --- | --- |
| `payment-expiry.scheduler.test.ts:100` (whole `AppModule`) | 7,742 ms | 2 of 6 |
| `ai-client.test.ts:50` (the AI module, first in its file) | 6,259 ms | 1 of 6 |
| `ops.test.ts`: the 500 answer and the nine tests without a usable DSN | 2,935 ms | 0 |
| `http-foundation.test.ts:193`, `:199` | 119 ms | 0 |

`http-foundation`, `health.controller`, `openapi` and the first block of `ops.test.ts` boot in `beforeAll`, under the 10,000 ms hook default; the `health` one ran out once, at `main`. The first boot in a file is the slow one. A limit on this one test is the right level here, because a planted case runs it by itself, where its boot is cold. It does not steady the whole suite on a loaded machine. In CI `payment-expiry` took 143 ms.

**N2. "The job's own limit is 10 minutes"** (body, Tradeoffs; the comment's "600 s" too) is true of `unit` (`ci.yml:47`). `planted-defects`, the other job the body names, has 15 (`planted-defects.yml:63`). True words: "`unit` has 10 minutes and `planted-defects` 15." Nothing depends on it.

Every other figure and sentence of the body and the comment that I tried holds. The body has 40 lines and its headings are in order. The words about `evals/planted/README.md` are true: lines 124-127 say the check must see the warning "within Vitest's 5,000 ms per-test timeout", which is untrue once this merges.

## CI and CodeRabbit

All 25 jobs pass on `e8ada561`:

- [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532166): `api`, `audit`, `build`, `e2e`, `lint`, `migrate-diff`, `typecheck`, `unit`
- [planted defects](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532044): `planted-defects` (97 of 97), `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`
- [guards](https://github.com/KaneNguyen03/poke-life/actions/runs/52975531988): `guards-selftest`, `harness-change`, `plan-scope`, `pr-title`, `secret-scan`
- [Release](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532015): `deploy-script`, `image` (`publish` skipped)
- [`agent-guard`](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532081), [`defect-register`](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532108), [`docs-links`](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532053), [`qa-scripts`](https://github.com/KaneNguyen03/poke-life/actions/runs/52975532055)

CodeRabbit reviewed this head after the author's comment was written, with one Minor finding: update the timeout words in `evals/planted/README.md`. It is correct, already stated in the body, and cannot be done on this route. Not a finding here.

## Not verified

- A machine slower than this one, or a runner of `planted-defects` under load.
- The time of day at which the author wrote the figure, beyond the stamp in the author's own log, which is before the first run with the changed file.
- `lint`, `typecheck`, `build` and the integration tests on this host: I read CI's results for them.

```json
{
  "verdict": "pass",
  "commit": "e8ada5616442189f61939bd88ec9fdc841a252a9",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The same default limit still stands in other API unit tests that boot modules, and it runs out in them on a loaded machine (a limit, not for this pull request)",
      "evidence": [
        {
          "file": "apps/api/src/modules/payments/payment-expiry.scheduler.test.ts",
          "line": 100
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "\"The job's own limit is 10 minutes\" holds for `unit`; `planted-defects`, the other job the body names, has 15",
      "evidence": [
        {
          "file": ".github/workflows/planted-defects.yml",
          "line": 63
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 115: \"Route: fix between plan PRs. 2 changed.\", exit 0; two files, one changed line each, both named under ## Scope; pr-title exit 0; guards self-test 132/132"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no product code changes: the pull request changes the time limit of one existing test and one line of a document; the limit itself was tried both ways (9,500 ms passes, 10,300 ms fails)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "my runs, taken in turn: main 2 of 30 end with \"Test timed out in 5000ms\" with the expected warning logged; the head 0 of 30, longest 4,128 ms"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD adds no code comment; the one line that matches the search is the table row of docs/architecture.md"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: 2 commits, no leaks found; no tracked env file; no path, port or address of a private host in the body, the comment or the saved logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "items 3 to 5 run by me: 90 runs of the test by itself, the delays on both sides of the limit, a hang, and the redirect fault three times"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "the body gives the reason: \"the fault is a time limit that only a slow machine meets, so a case that puts it back would pass on a normal one\"; CI runs the test in about 330 ms, so such a case would survive"
    }
  }
}
```

Verdict: pass

