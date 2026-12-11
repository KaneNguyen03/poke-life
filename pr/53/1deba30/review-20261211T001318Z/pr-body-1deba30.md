## Why

`qa.test.sh` prints a failing run's output into public CI logs, and agents save that output to `qa-logs`. Since #51, `ran` masked only raw forms, while the log guard (`gitleaks-logs.toml` through `save-log.sh`) also refuses encoded forms. This closes S3 and the Notes of #51's re-review, and the review of `7783fb7`.

## What changed

- `ran` masks raw forms, then runs the guard's own rules over what it is about to print, with the flags `save-log.sh` uses: one array, checked against `save-log.sh`'s call. Each flagged line prints as `<line held back by the log guard: <rule>>`. If gitleaks is missing, fails, is still flagging after 4 rounds or runs past 120 s, `ran` prints one `FAIL` line, counts a failure and prints nothing of the label or output.
- Masks: numbered placeholders per distinct server, address and host; an escaped `\n` keeps its `n`; CR, NUL and empty output print as `<CR>`, `<NUL>`, `(no output)`; the host mask is linear.
- `gitleaks-logs.toml` gains `tailnet-address-v6`: the tailnet prefix, not preceded by a hex digit or colon, then the longest run of hex digits and colons. `ran`'s mask has the same shape, so an address and any port right after it print as one placeholder; a check holds the two together over 62 forms. Over all 10,255 files on `qa-logs` it refuses 0.
- `allure.test.mjs`: `cleanup()` survives a stub that exits before its kill; recorded kills check the command line.
- `docs/quality/README.md`: what the print filter keeps and what it cannot (S1), and that only `gitleaks-logs.toml` refuses an IPv6 tailnet address (N7).

## Scope

`scripts/qa/qa.test.sh`, `scripts/qa/allure.test.mjs`, `scripts/qa/gitleaks-logs.toml`, `docs/quality/README.md`.

## Tradeoffs

- **Not a sanitizer:** output built around gitleaks' chunk cuts, file-type signatures or keyword pre-filter can still print whole, and `save-log.sh` runs the same scanner, so such text can reach `qa-logs` too (a signature at a fixed offset passed it in a probe). The README says so.
- **Cost:** about 0.9 s per passing `ran` call, and 2.2 to 3.5 s on a failing 200,000-line output (34 ms before).
- **Left:** a word glued to a host, or a path segment before the service name, is masked with it (N7 of #51). N9 of #51: a stub that writes its file after `cleanup()` reads the folder is missed. N4, N6, N8 and N9 of the last review.

## Blast Radius

Test and harness code, docs, and one log-guard rule that refuses nothing already saved. A passing `qa.test.sh` prints the same lines as before.

## Verification

- Each finding red on its base and green at `1deba30` (main `ad4f252` merged in `342e909`, no conflict). Every mutant the earlier reviews caught is still caught.
- The whole `qa.test.sh` 10 times on a fresh clone of `1deba30`: 10/10 at 269/269, no leftovers. Guards self-test 75/75, doc-links, pr-title and plan-scope pass.
- Evidence, red and green per finding: https://github.com/KaneNguyen03/poke-life/pull/53#issuecomment-7596232629 (and #issuecomment-7575062798 for the round before)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

