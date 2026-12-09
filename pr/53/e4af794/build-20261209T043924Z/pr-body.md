## Why

`qa.test.sh` prints a failing run's output into public CI logs, and agents save that output to `qa-logs`. Since #51, `ran` masked only raw ASCII forms, but the log guard (`gitleaks-logs.toml`, through `save-log.sh`) also refuses decoded forms (percent, base64, hex, `\u`) and Unicode case folds. This closes S3 and the Notes of #51's re-review (https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6228142736).

## What changed

- `ran` masks as before, then runs the guard's own rules (`gitleaks dir` with `gitleaks-logs.toml` and `save-log.sh`'s flags) over what it is about to print. Each line the guard flags prints as `<line held back by the log guard: <rule>>`, and the output is scanned again until it is clean. If gitleaks fails, or the output does not clear in 4 rounds, `ran` prints one line saying so and nothing of the label or the output. The label, which can hold a wrapped file's last line, goes through the same filter (N12).
- Masks (N7, N12): each distinct server, address and host gets its own number (`<report server 2>`); an escaped `\n` before a link keeps its `n`, with or without a scheme; the host mask scans a long run once (two 40,000-character runs: 2.7 s before, 41 ms now); a CR inside a line prints as `<CR>`, a NUL as `<NUL>`, an empty output as `(no output)`.
- `gitleaks-logs.toml` gains `tailnet-address-v6`, for the tailnet's IPv6 range. Over all 9,091 files on `qa-logs` (`fe99305`), the old and new configs both find 0.
- `allure.test.mjs` (N8): `stopStub` ignores `ESRCH`, so `cleanup()` always reaches its `rmSync`. The timed-out-wait case kills a recorded pid only while that pid still runs the command line recorded for it, and its timeout message lists only the pids still running. A new case makes a stub exit between the check and the kill, then waits for it to be stopped.
- New `qa.test.sh` checks: encoded and folded links, held back by rule and kept by `save-log.sh`; the final newline (N6); the count of distinct cases and mismatches, and a pin of every test file run through a temp file (N10); NUL, CR and empty output, a failing gitleaks, the label, and the IPv6 rule.

## Scope

`scripts/qa/qa.test.sh`, `scripts/qa/allure.test.mjs` and `scripts/qa/gitleaks-logs.toml`. `docs/quality/README.md` is unchanged: no sentence in it describes `ran`.

## Tradeoffs

- **Cost:** `ran` now starts gitleaks every time. That is about 0.9 s per passing call and 2.2-3.5 s on a failing 200,000-line output, against 34 ms for `sed`. A held-back line hides its reason; the case name and the lines around it still show.
- **Left from N7:** a word glued to a host, or a path segment before the service name, is still masked with it. Non-UTF-8 bytes print as U+FFFD, which keeps the log valid text.
- **N9 left:** a stub that writes its `hanging-*` file after `cleanup()`'s `readdirSync` is missed. Closing that would mean finding processes by command line, which the machine's rules forbid, for a window of milliseconds on a failing path.

## Blast Radius

Test and harness code, plus one log-guard rule that refuses nothing already saved. A passing `qa.test.sh` prints the same lines as before.

## Verification

- **Red on `fb72dab`, green at the local head before the squash (its tree is `e4af794`'s but for the rule's description):** S3, N8, N10 (both parts), N12, and the IPv6 rule. For N6: the review's M4 passes 222/222 on `fb72dab` and fails at the head.
- **Mutants:** K1-K4, D1, O3-O6, O8, O11, O14, M1-M3, M5, M8, M10 and PA-PD are still caught. M4 now fails.
- **Breaks:** one real case broken in each of the five wrapped files, with a whole `qa.test.sh` each. The output names the case, gitleaks finds nothing with either config, and `save-log.sh` to a scratch remote keeps it.
- **Loops:** the four signal cases and the new case, 30 runs under `CPUQuota=25%`: 150/150 passed.
- **Fresh clone of `e4af794`:** `allure.test.mjs` and `qa.test.sh`: see the evidence comment. Prettier, the comment grep and `plan-scope` (no route needed) are clean, and gitleaks over `origin/main..HEAD` finds nothing with either config: the IPv6 fixture is built at run time.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
