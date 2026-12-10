# Review 6271815437 on #53

- Reviewed commit: `7783fb781bf0b478ce20142d76f543e5f802fb19`
- Submitted: 2026-12-10T00:39:12Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/53#pullrequestreview-6271815437

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 7783fb781bf0b478ce20142d76f543e5f802fb19, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; merging `main` fb72dab changes nothing: `git merge-tree --write-tree origin/main HEAD` gives `d7d295a`, the head's own tree).

**Pass with conditions.** The verification repeats, each new check fails when I break what it guards, and every mutant #51's reviews caught is still caught. Three things should change on this PR:
- `ran` clears its output on its own, but gitleaks' verdict on a text moves with what surrounds it. So `ran` can print text that `save-log.sh` refuses in the log it lands in (S1). This is not a regression, it fails closed for `qa-logs`, and it needs crafted input, which is why it is not a Blocker.
- The new IPv6 rule and mask miss the `address:port` form Node prints for a refused connection (S2).
- `ran`'s gitleaks flags are a copy of `save-log.sh`'s that no check holds equal (S3).

Logs: https://github.com/KaneNguyen03/poke-life/tree/b15c06cb0bf9bd842cba9bcfb17c2a801de4cded/pr/53/7783fb7/review-20261210T003055Z (the file names below are relative to it)

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Allure self-test | `node --test scripts/qa/allure.test.mjs` | 37/37, 89.5 s (`verify/allure.txt`) |
| QA scripts self-test | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` | 248/248, 180.8 s (`verify/qa-test.txt`) |
| Prettier 3.10.1 (lockfile, after `npm ci`) | `npx --no-install prettier --check --ignore-unknown` on the 3 files; `prettier --check scripts/qa` | clean; only `allure.test.mjs` has a parser (`gates.txt`) |
| Scope | `git diff origin/main...HEAD --stat`; `node scripts/guards/plan-scope.mjs --pr 53` | the 3 paths; "Route: none needed" |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD --redact`, with `.gitleaks.toml` and with `scripts/qa/gitleaks-logs.toml` | 2 commits, no leaks with either (`gitleaks-commits.txt`) |
| Addresses, per commit | each commit's added lines and message, scanned for an IPv4, the tailnet IPv6 prefix, any IPv6, `ts.net`, the report path, a URL, a `host:port`, a token shape, an email (`tools/commit-scan.mjs`) | 12 matches, all regex or keyword text, links built from `$ip`/`$port`/`$svc`, documentation or near-miss IPv6, or the `Co-Authored-By` address (`commit-scan.txt`) |
| Author's saved logs | `gitleaks dir qa-logs:pr/53/` with both configs; the same shape scan | no leaks; no match (`author-logs-*.txt`) |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 4 lines: three `http://` inside strings (`qa.test.sh:584`, `:601`, `:619`) and a shebang inside a string (`:629`); no comment |
| CI | `gh pr checks 53`; runs 48245640545, 48245640800, 48246080579 | all on `7783fb7`, attempt 1, success; `qa-scripts` 248/248 |
| Body | 35 author lines (CodeRabbit appends 15); Why, What changed, Scope, Tradeoffs, Blast Radius, Verification | in order; figures match the diff and `pr/53/e4af794/` |
| The filter | 70 adversarial outputs through the head's own `ran`, each saved with `save-log.sh` alone and after other lines; 5 real breaks; 6 gitleaks failure modes | S1; the rest pass (below) |
| The IPv6 rule | 38 forms through the rule and the mask (5 of them Node's message); ReDoS on 1-1.5 MB inputs; the whole of `qa-logs` with 3 configs | S2; 0 findings on 9,332 files |
| Kills | the head's `stopIf` against a stub gone between check and kill, 200 times; the `finally`'s check against an exec'd pid | 0 throws, 0 homes left; the check is live |
| Mutants | #51's 23 and 25 of my own, one at a time | below |
| Independent check | three verifier agents, each trying to refute S1, S2, or S3 and the notes, under this review's rules | S1 lowered from Blocker to Should fix; S2 widened; their corrections are folded in |


## The filter

**What a saved log is refused for**, written from `save-log.sh` and `gitleaks-logs.toml` before I read `ran` (`derived-guard.md`):
- the value of `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `GH_TOKEN` or `GITHUB_TOKEN` (`save-log.sh:44-50`);
- a single-file source that is not text (`:69`); in a folder, a file that is not text is left out to `not-kept.txt`, not refused;
- any gitleaks finding (`:89-94`), on each kept file copied as `file.txt` (run logs keep their names), and on the list of file names. That covers the default rules, `tailnet-address`, the new `tailnet-address-v6`, `allure-report-url` and `tailnet-host-name`. Matching is case-insensitive in Go's sense, also runs on text decoded from percent, base64, hex and `\u` forms (default `--max-decode-depth 5`), and ignores `gitleaks:allow`.

The exact call is `gitleaks dir "$scan" --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow -c "$here/gitleaks-logs.toml"`. Any exit other than 0 is a refusal.

**`ran`'s call** (`qa.test.sh:78-79`) is `gitleaks dir "$d" --no-banner --redact --log-level error --ignore-gitleaks-allow -c "$here/gitleaks-logs.toml" --report-format json --report-path "$d.json"`.
- The config is one file, shared with `save-log.sh`.
- The flags are a copy: the same detection flags, retyped. Nothing in the repository holds them equal (S3).

**Adversarial outputs** (`adversarial/results-7783fb7.tsv`, `adversarial/straddle-7783fb7.tsv`). 70 outputs, built at run time by `tools/adv-inputs.mjs` and `tools/straddle-inputs.mjs` and never kept, went through the head's own `masked`, `held`, `guarded` and `ran`, sourced from `qa.test.sh` (`tools/ran-adv.sh`). Each printed output was then saved with `save-log.sh` to a scratch remote in two forms: alone, and after 150 real `ok` lines of a `qa.test.sh` log, which is how an agent saves a run.

| Input kinds | `ran` | Saved alone | Saved after other lines |
| --- | --- | --- | --- |
| 16 raw forms: report link (plain, https upper case, address host, JSON-escaped, userinfo), IPv4 (alone, leading zeros, end of file without newline), `ts.net` (lower, upper), IPv6 (full, compressed, upper, bracketed with port, zone id, ending in `::`) | masked in place, nothing held back | 0 | 0 |
| 11 decoded forms: percent, base64, hex, `\u` link; address after `%20`; Kelvin fold; percent and base64 IPv6; base64 `ts.net`; CR inside a percent link, CR at the end of a base64 line | held back, rule named | 0 | 0 |
| nested: base64 of base64, base64 of percent, hex of base64, percent of base64 of base64, base64 five times | held back (`allure-report-url`) | 0 | 0 |
| base64 six times (past gitleaks' depth) | printed | 0 | 0 |
| label: raw link, IPv6, base64 link | masked or held back; label not printed raw | 0 | 0 |
| a line over 1 MB with a raw link, with a base64 link; invalid UTF-8 around a base64 link; NUL next to a base64 link; a `gitleaks:allow` marker; 200 base64 links | masked or held back | 0 | 0 |
| two report servers (numbered 1 and 2); a host-like word glued before a link; a percent IPv6 across byte 125,000 (the cut still leaves a match) | masked or held back | 0 | 0 |
| a match split across two lines (raw, base64); a NUL inside a raw link (prints `<NUL>`, which breaks the match); long-s fold in the service name and in `ts.net` (#51's S3 forms); a base64 link glued to padding; a key-like string no default rule takes | printed: gitleaks flags none of them, alone or with other lines (the long-s forms are S1's third case, and N5) | 0 | 0 |
| a DICM, `ustar` or CD001 signature at byte 128, 257 or 32769 of `ran`'s scan file, then an encoded link | **printed whole** | 0 | **3** (`allure-report-url`, decoded) |
| an encoded link across byte 125,000 of `ran`'s scan file: base64, percent, hex at 5 positions each | **10 of 15 printed whole** | 0 | **3** for all 10 (`allure-report-url`, decoded) |

Saved alone, all 70 printed outputs pass `save-log.sh`. Saved after other lines, the 13 printed whole in the last two rows are refused: that is S1. When every round flags a new line (a stub gitleaks), `ran` stops after round 4 and prints only `FAIL <held back: … (gitleaks exit 0, round 4)>` (`recheck.txt` (d), a 6-line output). With 3 lines, round 4 points at a line that does not exist, so it reads `exit 1, round 4`; a passing run's one line ends it at round 2. No other text is printed, and a failure is counted. The `exit 0` misreports gitleaks (N2).

**What the reader loses.** I broke one real case in each wrapped file, one at a time, with a whole `qa.test.sh` each (`breaks/W1`-`W5`). Each run gave 247/248. Each output names the failing case and shows its reason, nothing is held back, gitleaks finds nothing with either config, and `save-log.sh` to a scratch remote exits 0.

| Break | Printed |
| --- | --- |
| `qa-log.test.mjs:54`, expected `'pass (older formX)'` | `FAIL SF4: a review written before the form …` and the `+ actual - expected` diff |
| `review-verdict.test.mjs:132`, status 2 | `FAIL proof 1: severity major is refused`, `1 !== 2` |
| `eval-results.test.mjs:114`, `[6, 1, 4]` | `FAIL all five failing results in one file …` and the array diff |
| `scratch.test.sh:65`, `kept` | `FAIL foreign: and the refused folder is untouched (got keep, want kept)` |
| `allure.test.mjs:937`, `${link}X` | `✖ B2: the report link stays in the private file …`, the diff with `<report server 1>` |

A real failure whose every useful line is held back needs every line of the reason to hold a decoded form or a fold. None of the five files prints one today.

**When gitleaks fails** (`gitleaks-failure-modes.txt`, stub `gitleaks` on `PATH`, `ran 0` and `ran 1`):

| gitleaks | Printed | Count |
| --- | --- | --- |
| missing (exit 127) | `FAIL <held back: … (gitleaks exit 127, round 1)>` | a failure, for a passing run too |
| exits 2 | `… (gitleaks exit 2, round 1)>` | a failure |
| exits 1, no report | `… (gitleaks exit 1, round 1)>` | a failure |
| exits 0, report not JSON | `… (gitleaks exit 0, round 1)>` | a failure |
| exits 1, finding on a line that does not exist | `… (gitleaks exit 1, round 1)>` | a failure |
| hangs | nothing, `ran` waits for ever (killed by my 10 s timeout) | none |

So a developer without gitleaks gets one `FAIL` per wrapped file, passing ones included. `qa.test.sh:3` says it needs gitleaks, and its `save-log.sh` checks fail without it anyway, so the trade is sound for the leak it prevents. But the line says `exit 127`, not "gitleaks is not installed", and the README does not mention it (N2).

**Cost and leftovers.**
- A whole `qa.test.sh`: 238 s at `fb72dab` (222 checks) and 262 s at this head (248 checks), run one after the other at a 1-minute load near 4 (`base-timing.txt`). The head's first run, at a load of 1.2, took 181 s. The load here moves too much to say more than "tens of seconds".
- A passing `ran` call takes 0.7 s here (`gitleaks-failure-modes.txt`, row `real ran 0`).
- The scanned text is in `$t/guard.XXXXXX/out.txt`: `$t` and the guard folder are mode 700, the file 664 under umask 002, and the report is in `$t` (`guard-file-perms.txt`).
- It is removed after a cleared run and after a guard failure.
- On an interrupt during a guard round, `qa.test.sh`'s `EXIT` trap removes it. `SIGTERM` to the script's pid gives exit 143, and `SIGINT` to its process group gives exit 130. In both cases nothing is left under the scratch `TMPDIR` and no process runs (`interrupts.txt`).
- When `mktemp` fails, `$d` is empty and the text goes to `/out.txt` (N3).

## The IPv6 rule

Each form below went through the rule (`gitleaks dir` with `gitleaks-logs.toml`) and `ran`'s mask (`qa.test.sh:25`), built at run time by `tools/v6-forms.mjs` (`v6-rule/forms.tsv`).
- **Caught by both, and clean after the mask (16 forms):** full, upper case, compressed, compressed in the middle, ending in `::` and its expanded twin, leading-zero groups, in brackets with a port, in a link, with a zone id, with a percent-encoded zone id, an embedded IPv4 tail, in a JSON string, before a full stop, glued to a word before it, followed by a letter.
- **Caught by the rule from the decoded text, so held back by `ran`:** percent-encoded colons, after `%20`, base64, hex, `\u`.
- **Neither, as intended:** the prefix inside a longer hex run, the prefix after a colon (later groups of another address), a hash holding the prefix digits, a MAC-like string, the neighbouring `a1e1` and `fd7b` ranges, another unique-local range, the prefix with a longer third group, the documentation range, the prefix alone.
- **Neither, though it is an address in the range: an address followed by `:` and a port, without brackets.** That is the form Node prints for a refused connection (`connect ECONNREFUSED ::1:40001` on this host).
  - A compressed or full address is missed with a five-digit port, and an address ending in `::` with any port (`v6-rule/node-format.tsv`, `node-format-2.tsv`).
  - A compressed or full address with a four-digit port is caught, because the port reads as one more group (S2).
- **The rule also refuses the range in CIDR notation** (`/48`). That is harmless, since nothing saved so far holds it.

**ReDoS** (`v6-rule/redos.txt`). On 1-1.5 MB hostile inputs (the prefix then a megabyte of colons, of `:ffff` groups, of hex; 50,000 prefixes back to back), the mask took 3-32 ms. gitleaks (RE2, linear) took 1.0-2.3 s.

**On real data** (`v6-rule/qa-logs-scan.txt`). The whole of `qa-logs` at `98027be` is 9,332 files, staged under neutral names as `save-log.sh` does. It gives 0 findings with `main`'s config, 0 with the head's and 0 with the IPv6 rule alone. The prefix occurs 4 times, all in the rule's own regex text inside the author's mutant logs. So the rule refuses nothing that was accepted before. The rule's description names only the range every tailnet shares, at the same level as the IPv4 rule's description.

**Mask against rule.** They agree on every raw form above, both miss the same forms (S2), and every decoded form the mask leaves is held back. I found no form that the mask misses and the rule refuses, other than decoded ones.

## The kills in `allure.test.mjs`

| Kill | Who it can reach |
| --- | --- |
| `cleanup()` → `stopStub` → `stopIf` (`:233`, `:285-293`) | A `hanging-*` pid that runs and whose command line holds this case's own `bin/npm` path, which is unique to its `mkdtemp` home. Between that check and the kill a pid could be reused, a window of microseconds. A stub that exits in that window gives `ESRCH`, which is now caught. |
| The timed-out-wait case's `finally` (`:1297`) | A recorded pid whose command line still equals the recorded one byte for byte. The script's recorded line is `bash <checkout>/scripts/qa/allure-run.sh`, and the load-gate nap's is `sleep 20`: neither is unique to the case. A pid that had exited before `recorded()` (`:294`) records an empty line, which a kernel thread's empty command line also has; the kill would then fail with `EPERM`, which `stopIf` rethrows before `rmSync(guard)`. Each of these needs a pid reused within the case, out of 4,194,304 (N6). |
| The new case's `finally` (`:1330`) | Its own stub, by its full recorded command line, which holds the case's `bin/npm` path. |
| The new case's `process.kill` stand-in (`:1317-1321`) | Only `stub.pid`, which `stopIf` has just checked. |

**The new checks are live.**
- **The `ESRCH` catch.** Without it (A1), the new case fails: `Got unwanted exception`. In a probe that runs the head's own `stopIf` and `rmSync` (`tools/cleanup-race.mjs`, `cleanup-race.txt`), the stub is killed and reaped (by the user's subreaper) inside the check, so it is gone before the kill. That ran 200 times at the head: 200 stubs gone before the kill, 0 throws, 0 homes left. With A1, 20 rounds gave 20 `ESRCH` throws.
- **The command-line check in the `finally`.** In `tools/identity.mjs` (`identity-check.txt`), a process of mine is recorded while it runs `bash -c …`, then execs `sleep 600` under the same pid. The head's `finally` leaves it alone, and A2 (no check) kills it. No case pins this: A2 survives the suite, as `#51`'s M6 did, because no case can safely offer a wrong pid.
- **The stops before `rmSync`.** A7 (the stub stops moved after the `rmSync`) is caught by the new case. M10, PA, PB and PC are still caught (below).

**Leftovers.** After every run of mine, I listed processes whose command line holds the scratch `TMPDIR`. There were none, except one stub of the PC mutant seen right after its run, which was gone a moment later. In an earlier version of my probe, two of my probe stubs were not ready within 5 s and were left. I stopped them by pid (1325235, 1325554) and re-ran the probe with a 30 s wait.

## The remaining items, by breaking them

- **#51's N6 (final newline): closed.**
  - The review's M4 now fails `and ends with a newline` (`qa.test.sh:598`) and the edges check (`:636`) (245/248; it fails the numbering check too).
  - An output with no final newline still prints one (adversarial input 06).
  - A missing output file on a failing run prints `(no output file)`, and on a passing run only the `ok` line (`edges-missing-nul-label.txt`). The failing-run case is not pinned by a check.
- **#51's N10: closed for the forms that review named.**
  - A six-case link stub (N10a) fails both counts: `names each of its 12 failing cases (got 6, want 12)` and `shows each case's mismatch (got 6, want 12)`.
  - A new direct `ok $?` line into `"$t/rvdirect"` (N10b) fails the pin: `every node --test or unit file run through a temp file goes through ran (got 1 1, want 1 0)`.
  - The pin's pattern needs, after the test path, exactly ` > "$t/<letters>" 2>&1; `: N10c and N10d pass 249/249 (N1).
- **#51's N12: closed.**
  - A raw link, an IPv6 address or a base64 link in the label is masked or held back (adversarial inputs 36-38).
  - X4 (the held-back first line keeps the whole label) fails `a label holding the run's last line goes through the guard too`; the kept label is flagged again each round, so after 4 rounds only the guard-failure line prints, and nothing leaks.
  - A NUL in a `$(tail -1 …)` label never reaches `ran`: bash drops it with `warning: command substitution: ignored null byte in input`.
  - A NUL in the output prints `<NUL>`, and `save-log.sh` keeps the result as text (`qa.test.sh:622-626`). X6 (NUL left in place) fails `a NUL byte in the output is not printed` and `and shows as <NUL>`.
- **The three CodeRabbit fixes of `7783fb7` each hold.** The trailing `::` and the `ok` prefix are pinned. The numbering's speed is not, since no check times `masked`.
  - **Trailing `::`.** That form and its expanded twin are refused and masked whole (IPv6 table). X9 (the rule back to five groups) fails `save-log.sh refuses tailnet IPv6 form 1 of 2 (ending in ::…) (got 0, want 3)`. X8 (the mask back to five groups) fails `and ran masks that form whole`, because the form is held back instead.
  - **Numbering.** On 10,000 distinct report hosts, the head's `masked` takes 0.3 s against `e4af794`'s 19.1 s, both under a 50% CPU quota (`numbering-10000.txt`). Numbers run 1 to 10,000, and a repeated host keeps its number. X7 (one counter for every name) survives: the numbering check holds report servers only, so one counter for every name gives the same numbers there (harmless).
  - **The `ok` prefix.** A passing run whose output the guard cannot clear prints `FAIL <held back …>` and counts a failure (table above). X14 (the line keeps the run's `ok`) fails both `and on a passing run it prints FAIL and counts a failure` checks. X3 (no failure counted) fails the same two checks.

## Nothing proves less than before

#51's mutants at this head. The `allure-run.sh` patches and the `allure.test.mjs` ones apply unchanged. M1-M5, O4-O6 and O8 target `shown()`/`ran`, which this PR rewrote, so I wrote them again on `masked`/`ran` with the same meaning (`mutants/*.diff`).
- The Allure mutants ran with `--test-name-pattern 'S2: ' 'S4: ' 'cleanup still'`, which covers the 4 signal cases, the S4 cases and the new case.
- The `qa.test.sh` mutants ran with a whole `qa.test.sh`, with `allure.test.mjs` replaced by a passing one-case stub in the mutated clone. Only `ran` wraps it, and its own mutants ran above.
- The baselines pass: 9/9 for the Allure pattern; `qa.test.sh` exits 0 with the stub.

#51's mutants:

| Mutant | Change | Result |
| --- | --- | --- |
| K1 | the database armed before the load wait | caught: "S2: an existing database of this checkout, in any state, is refused an", "S2: an interrupt at the load gate removes nothing" (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:) |
| K2 | TERM leaving the suite running | caught: "S2: TERM during db:reset stops it, then leaves no container and no vol", "S2: TERM to the script alone stops the running suite before the databa", "S2: an interrupt at the load gate removes nothing" (AssertionError [ERR_ASSERTION]: db:reset is stopped before db:destroy) |
| K3 | the database left behind | caught: "S2: TERM during db:reset stops it, then leaves no container and no vol", "S2: TERM to the script alone stops the running suite before the databa" (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:) |
| K4 | an interrupt leaving the load wait running | caught: "S2: an interrupt at the load gate removes nothing" (AssertionError [ERR_ASSERTION]: the load wait is stopped) |
| D1 | destroy before stop_children | caught: "S2: TERM during db:reset stops it, then leaves no container and no vol", "S2: TERM to the script alone stops the running suite before the databa" (AssertionError [ERR_ASSERTION]: db:reset is stopped before db:destroy) |
| O3 | 'until' made a fixed 1 s sleep | caught: "S2: TERM to the script alone stops the running suite before the databa", "S2: a signal case whose wait times out leaves nothing of its run alive" (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:) |
| O11 | the 'date' line back | caught: "S4: the recording time comes from the run, not from the date command" (AssertionError [ERR_ASSERTION]: stop <t> is before start 9999999999999) |
| O14 | the load gate waits for 'host busy', with K4 | caught: "S2: an interrupt at the load gate removes nothing" (AssertionError [ERR_ASSERTION]: the load wait is stopped) |
| M8 | 'until''s error without its description | caught: "S2: a signal case whose wait times out leaves nothing of its run alive" (AssertionError [ERR_ASSERTION]: The input did not match the regular expression /^Error: timed out after 200 ms) |
| M10 | 'stopStub' checks the wrong path | caught: "S2: a signal case whose wait times out leaves nothing of its run alive", "cleanup still removes the temp home when a stub exits between its chec" (Error: timed out after 10000 ms waiting for every process of the run to stop) |
| PA | 'cleanup()' without the group stop | caught: "S2: a signal case whose wait times out leaves nothing of its run alive" (Error: timed out after 10000 ms waiting for every process of the run to stop) |
| PB | 'cleanup()' without the stub stop | caught: "S2: a signal case whose wait times out leaves nothing of its run alive", "cleanup still removes the temp home when a stub exits between its chec" (Error: timed out after 10000 ms waiting for every process of the run to stop) |
| PC | 'cleanup()' with the stops after the 'rmSync' | caught: "S2: a signal case whose wait times out leaves nothing of its run alive", "cleanup still removes the temp home when a stub exits between its chec" (Error: timed out after 10000 ms waiting for every process of the run to stop) |
| PD | the group stop skipped only in the hung 'db:reset' run | caught: "S2: a signal case whose wait times out leaves nothing of its run alive" (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:) |
| M4 | the printed output without its final newline | caught: "and ends with a newline", "an empty output prints that it is empty, and a CR gets no second prefix" |
| M1 | ran's mask without the IPv4 address rule | caught: "and shows each case's mismatch", "and masks every raw address, host and link in place, so no line is held back" |
| M2 | ran's mask without the report-link rule | caught: "and shows each case's mismatch", "and masks every raw address, host and link in place, so no line is held back", "and a placeholder replaces only the server, so the rest of the line stays" and 4 more |
| M3 | ran's mask without the ts.net rule | caught: "and shows each case's mismatch", "and masks every raw address, host and link in place, so no line is held back" |
| M5 | the link mask's scheme back to any scheme | caught: "and an escaped newline before a link is kept", "and two different servers get two different placeholders" |
| O4 | ran prints its file on a pass | caught: "a passing test file prints its one ok line, and nothing else", "a label holding the run's last line goes through the guard too", "an empty output prints that it is empty, and a CR gets no second prefix" |
| O5 | ran always passes | caught: "a failing test file run through a temp file gets its FAIL line", "an empty output prints that it is empty, and a CR gets no second prefix" |
| O6 | ran prints no output | caught: "and its output, which names the failing case", "and the failing line", "a failing link check's printed output names each of its 12 failing cases" and 9 more |
| O8 | the Allure call site back to ok $? 0 | caught: "every node --test or unit file run through a temp file goes through ran" |

My own, on lines this PR changes:

| Mutant | Change | Result |
| --- | --- | --- |
| A1 | stopIf without its ESRCH catch | caught: "cleanup still removes the temp home when a stub exits between its chec" (AssertionError [ERR_ASSERTION]: Got unwanted exception.) |
| A2 | the finally kills recorded pids without the command-line check | **survived** |
| A3 | stopStub without the command-line check | **survived** |
| A4 | the timeout message lists every recorded pid again | **survived** |
| A5 | the timed-out-wait case waits for nothing | **survived** |
| A6 | the new case does not check that the home is gone | **survived** |
| A7 | cleanup stops stubs after removing the home | caught: "S2: a signal case whose wait times out leaves nothing of its run alive", "cleanup still removes the temp home when a stub exits between its chec" (Error: timed out after 10000 ms waiting for every process of the run to stop) |
| X1 | no rescan: print after the first round that held a line back | **survived** |
| X2 | a gitleaks exit other than 1 counts as clean | caught: "when gitleaks exits 2 without a report, ran prints neither the label nor the out", "and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2" |
| X3 | a passing run whose output the guard cannot clear still counts as a pass | caught: "and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2", "and on a passing run it prints FAIL and counts a failure, when gitleaks exits 1" |
| X4 | held keeps the whole first line (the label) instead of its first word | caught: "a label holding the run's last line goes through the guard too" |
| X5 | held replaces only a finding's start line | **survived** |
| X6 | the mask leaves a NUL byte in place | caught: "a NUL byte in the output is not printed", "and shows as <NUL>" |
| X7 | one counter for every placeholder name | **survived** |
| X8 | ran's IPv6 mask back to five groups (e4af794) | caught: "and ran masks that form whole" |
| X9 | the IPv6 rule back to five groups (e4af794) | caught: "save-log.sh refuses tailnet IPv6 form 1 of 2 (ending in ::, then its expanded tw" |
| X10 | ran's gitleaks call without --ignore-gitleaks-allow (its flags drift from save-log.sh) | **survived** |
| X11 | ran decodes one level only (--max-decode-depth 1): its flags drift | **survived** |
| X12 | save-log.sh decodes deeper (--max-decode-depth 8), ran unchanged | **survived** |
| X13 | the guard-failure line prints the label too | caught: "when gitleaks exits 2 without a report, ran prints neither the label nor the out", "and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2", "when gitleaks exits 1 without a report, ran prints neither the label nor the out" and 1 more |
| X14 | the guard-failure line keeps the run's ok or FAIL word (CodeRabbit's third finding undone) | caught: "and on a passing run it prints FAIL and counts a failure, when gitleaks exits 2", "and on a passing run it prints FAIL and counts a failure, when gitleaks exits 1" |
| N10a | a six-case link stub (four tail samples and the two sent-files links) | caught: "a failing link check's printed output names each of its 12 failing cases", "and shows each case's mismatch" |
| N10b | a new direct ok $? line for a test file, into a temp file named with letters | caught: "every node --test or unit file run through a temp file goes through ran" |
| N10c | a new direct ok $? line for a test file, into a temp file named with a digit | **survived** |
| N10d | a new direct ok $? line for a test file, with no space before the redirect | **survived** |

What the survivors mean:
- **A2 and A3** remove the command-line checks before a kill. No case can safely offer a reused pid, so neither check is pinned; the probe above shows A2's check is live (N6).
- **A4, A5 and A6** change only the test's own message, wait or assertion, so their survival says nothing about the code.
- **X1 and X5** are N9.
- **X7** is harmless: the numbering check holds report servers only.
- **X10, X11 and X12** are S3.
- **N10c and N10d** are N1.

## Steadiness

At the head, one run at a time, each started at a 1-minute load of 4 or less (`steady/summary.txt`, `steady/full-*.txt`, `steady/quota-*.txt`).
- **The whole `allure.test.mjs`, no quota** (23:51-00:06 UTC): 10 runs, 0 failures, 37/37 each, 86-91 s (mean 88 s).
- **Under `systemd-run --user --scope -p CPUQuota=25%`** (00:07-00:24 UTC), the six `S2:` cases (the four signal cases and the two refusal cases) and the new case: 30 runs, 0 failures, 7/7 each (210 cases), 31-36 s per run (mean 32 s). The slowest case took 8.9 s, against its 120 s limit.
- After every run, no process with the scratch `TMPDIR` in its command line was left.

## History and hygiene

- **The squash.** `git log origin/main..7783fb7` holds exactly two commits, `e4af794` and `7783fb7`. The PR's timeline shows two `committed` events and no force push. The pre-squash commits named in the author's logs (`14c7a50`, `fc43fbe`, `bcb6028`, `bbf89e9`) are not on GitHub (`gh api repos/…/commits/<sha>`: 422 for each).
- **Added lines and messages.** 12 shape matches, none an address (`commit-scan.txt`):
  - the rule's regex and keyword (`gitleaks-logs.toml:21`, `:23`) and the mask's regex (`qa.test.sh:25`), in both commits;
  - three links built from `$ip`, `$port` and `$svc` (`qa.test.sh:584`, `:601`, `:619`);
  - the documentation range, NAT64 and the near-miss `a1e1` range (`:640`);
  - the `Co-Authored-By` address in each message.
  - The IPv6 fixtures are built with `printf` from pieces (`:637`, `:645`).
- **The diff** lists exactly the three files.
- **The body** is 35 lines with the six headings in order, and its figures match. The evidence comment's "long-s … held back by rule name" is not (N5).
- **The author's logs** under `pr/53/` pass gitleaks with both configs, and my shape scan finds nothing in them.

## Not verified

- **The `qa-scripts` CI job on a failing run.** I did not re-run CI (not allowed). S1's effect on a real `failed-jobs.log` (timestamps on every line, an `=== job` header) is inferred, not tested: whether one is refused depends on where its own cuts fall.
- **gitleaks' internals.** The chunk size, the 25,000-byte peek and the signature list are inferred from gitleaks 8.30.1's behaviour on this host (`probe-gitleaks-chunks-magic.txt`), not read from its source.
- **The breaks, mutants and loops before the squash.** The author ran them on pre-squash heads; I repeated them at `7783fb7`.
- **The real upload configuration.** I did not open it. Every "what a failing test prints" answer comes from scanning printed output.

## Findings

### Blockers

None. S1 comes close; why it is not a Blocker is in S1.

### Should fix

- **S1. `ran` clears its output on its own, but gitleaks' verdict on a text depends on what surrounds it. So `ran` can print text that `save-log.sh` refuses in the log it is printed into.** `guarded` (`qa.test.sh:72-88`) scans only `ran`'s own output, as `$d/out.txt`. gitleaks 8.30.1 has three blind spots there that move once other lines come before the text:
  - **Chunks.** gitleaks reads a file 100,000 bytes at a time and extends each read to the next blank line, or by at most 25,000 bytes. `ran`'s output has no blank lines (every line starts `     | `), so its scan is cut every 125,000 bytes, in mid-line, and a match across a cut is not seen.
    - 10 of 15 encoded report links placed across byte 125,000 of `ran`'s scan print whole (`adversarial/straddle-7783fb7.tsv`).
    - So does one on a 141-byte line in 2,012 lines of ordinary output (`recheck.txt` (a)).
  - **File type.** gitleaks skips a file whose first chunk carries a binary signature, including those at fixed offsets: byte 128 (DICM) and 257 (`ustar`) (`probe-gitleaks-chunks-magic.txt`), and 32769 (CD001) (adversarial input 53). With a signature there, nothing in the scan is read, and all three cases print whole.
  - **Keywords.** gitleaks tries a rule only on a chunk that holds one of its keywords. A long-s report link carries no keyword once lowercased. So it prints, and passes alone, but is refused when a line holding only the keyword sits in the same chunk (`recheck.txt` (b)).

  Each of these outputs passes `save-log.sh` saved by itself, and is refused (exit 3, `allure-report-url`) once saved after other lines. End to end, I edited `scratch.test.sh`, a wrapped file, to fail with an encoded link across the cut. A whole `qa.test.sh` gave 247/248, and its `FAIL scratch.sh self-test` block printed with nothing held back. The whole printed log gives gitleaks exit 1 (`allure-report-url`, decoded, log line 191) and `save-log.sh` exit 3 (`e2e-straddle/`).

  **Why Should fix and not Blocker.** This review's bar makes "what `ran` prints does not pass `save-log.sh`" a Blocker. I read that as the printed text saved on its own, as this PR's checks apply it (`qa.test.sh:617-618`), and under that reading all 70 outputs pass. If it means the log the text is printed into, this is a Blocker. Four things lower it here:
  - It is not a regression: on `main`, `ran` ran no gitleaks, so every one of these printed whole before.
  - It fails closed for `qa-logs`: the save is refused. For CI, `archive-ci-run.sh` stops on that exit 3 (`set -e`), so that run's `ci/` folder is not saved.
  - The text is in the public `qa-scripts` log only if a wrapped test prints such a thing. None does today.
  - It needs an encoded form near a 125,000-byte cut, a signature at an exact offset, or a long-s fold.

  **Fix.** Scan a copy whose verdict cannot move:
  - start it with blank lines past byte 32,774;
  - write a blank line after every printed line, so each chunk ends on a line boundary;
  - hold back, not cut, any line over 25,000 bytes;
  - put a line holding every rule's keywords at the head of each chunk, and ignore findings on that line;
  - map the line numbers back.

  Then add stub checks, saved after other lines, with an encoded link across byte 125,000, a signature at byte 128 and a long-s link. One helper called by `save-log.sh` too would close the guard's own copy of the hole (N8) and S3.
- **S2. The new IPv6 rule and `ran`'s mask miss an unbracketed address followed by `:` and a port.** That is how Node prints a refused connection (`connect ECONNREFUSED ::1:40001` here).
  - The rule (`gitleaks-logs.toml:21`) and the mask (`qa.test.sh:25`) allow at most 6 groups of at most 4 hex digits after the prefix, then need a character that is neither hex nor `:`.
  - So a compressed or full address followed by a five-digit port is missed, and an address ending in `::` is missed whatever the port (`v6-rule/node-format.tsv`, `node-format-2.tsv`: gitleaks exit 0, mask unchanged). That last form is the one `7783fb7` set out to cover.
  - With a four-digit port, the compressed and full forms are caught (the port reads as one more group), and so is the bracketed form with any port.
  - A test that fails to reach a tailnet IPv6 address prints the address, and `save-log.sh` keeps it.
  - Fix: allow an optional `:` and up to 5 digits after the address in both (in the mask as a lookahead, so the port stays visible), and add Node's message, built at run time, to the IPv6 checks.
- **S3. `ran`'s gitleaks flags are a copy of `save-log.sh`'s, and no check holds them equal.** `qa.test.sh:78` retypes `--no-banner --redact --log-level error --ignore-gitleaks-allow -c …gitleaks-logs.toml`; `save-log.sh:89-90` has its own copy.
  - X12 (`save-log.sh` decodes 8 levels) survives a whole `qa.test.sh` (248/248). Under X12, `ran` prints a report link base64-encoded six times, holding nothing back, and `save-log.sh` refuses that output (exit 3). The unchanged `save-log.sh` keeps it (`flag-drift-x12.txt`).
  - X10 (`ran` without `--ignore-gitleaks-allow`) and X11 (`ran` with `--max-decode-depth 1`) survive too (248/248 each): the stub checks hold only single-level encodings and no `gitleaks:allow` marker.
  - Fix: take the flags from one place, for example a helper in `save-log.sh` that both call, or a check that compares the two calls.

### Notes

- **N1. The call-site pin (`qa.test.sh:659-660`) reads one spelling.** Its pattern needs a space after the test path, then `> "$t/<letters only>" 2>&1; `. N10c (into `"$t/rv2"`) and N10d (`>"$t/rvdirect"`, no space) both pass 249/249, so a direct `ok $?` line written either way is not counted. Fix: match any temp-file name and either spacing, or list the wrapped files and require `ran` for each.
- **N2. When gitleaks is missing, hangs, or never clears.**
  - A missing gitleaks gives `FAIL <held back: … (gitleaks exit 127, round 1)>` for every wrapped file, passing ones included, and the line does not say that gitleaks is missing.
  - A gitleaks that hangs makes `ran`, and so `qa.test.sh`, wait for ever, since nothing bounds the call (`gitleaks-failure-modes.txt`).
  - When round 4 holds a line back and the loop ends, `code` is already 0, so the line says `gitleaks exit 0, round 4` (`qa.test.sh:83-85`; `recheck.txt` (d), a 6-line output). It still fails closed.
- **N3. `guarded` does not check `mktemp`.** If `mktemp -d "$t/guard.XXXXXX"` fails (`qa.test.sh:74`), `$d` is empty. `masked` then writes the masked text to `/out.txt` (where `/` is writable, as root in a container), and nothing removes it. `rm -rf -- "$d" "$d.json"` (`:81`, `:86`) then removes `./.json` in the current directory. I saw the first half with `mkdir` missing from `PATH`: `mktemp: failed to create directory`, then `/out.txt: Permission denied`.
- **N4. gitleaks skips any file under a `node_modules/` path, absolute paths included** (`node-modules-skip.txt`: exit 0 there, exit 1 elsewhere, same file). With `TMPDIR` under such a path, `ran`'s scan reads nothing. `save-log.sh` has the same exposure.
- **N5. The evidence comment says the long-s and Kelvin folds "are each held back by rule name". Only Kelvin is** (adversarial inputs 22 and 24 print, with gitleaks exit 0, alone and after other lines). `qa.test.sh:616` checks the set of rules over the seven lines, not each line. The long-s case is part of S1.
- **N6. #51's N8, residue.**
  - The command-line check in the timed-out-wait case's `finally` is live (probe above), but no case pins it: A2 survives, and so does A3, the same check in `cleanup()`'s `stopStub`.
  - Two recorded command lines are not unique to the case (`sleep 20`, and the script's).
  - An empty recorded line matches a kernel thread.
  - Each of these needs a pid reused within the case.
- **N7. The README and the two configs.** `docs/quality/README.md:356-357` says `.gitleaks.toml` and `gitleaks-logs.toml` both refuse "a tailnet-range address". Only the second now refuses the IPv6 range, so a committed IPv6 tailnet address passes CI's `secret-scan`. The sentence was already imprecise before (there was no IPv6 rule anywhere), so it did not become false here.
- **N8. Pre-existing, outside this PR's paths: the guard keeps a lone file that gitleaks does not read.** Adversarial input 51, saved alone, holds an encoded report link, and `save-log.sh` exits 0. The 125,000-byte cuts and the keyword effect do the same to the guard. S1's fix, if shared, would close it.
- **N9. Two parts of `held`/`guarded` are pinned by no check.**
  - X1 survives: it prints the output after the first round that held a line back, without scanning again. A second round matters only when holding a line back exposes a new match, as when a cut moves (S1), and no check builds such an output.
  - X5 survives: it holds back only a finding's first line (`qa.test.sh:63`). No check has a finding that spans lines, such as a private-key block, whose later lines would then print.

## Checklist

- `scope`: pass. git diff origin/main...HEAD --stat lists exactly scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs and scripts/qa/gitleaks-logs.toml; plan-scope: no route needed.
- `tests_added`: pass. qa.test.sh checks for encoded and folded links, the final newline, distinct cases, the call-site pin, the label, NUL, CR, empty output, a failing gitleaks, IPv6 forms and numbering; allure.test.mjs case for a stub that exits between check and kill.
- `failing_first`: pass. author red on fb72dab for e4af794's checks (qa-logs pr/53/e4af794/red-green); the reviewer made the new checks fail with M4, N10a, N10b, X2, X3, X4, X6, X8, X9, X13, X14, A1 and A7.
- `no_comments`: pass. the 4 grep matches are three http:// inside strings (qa.test.sh:584, :601, :619) and a shebang inside a string (:629).
- `no_secrets`: pass. gitleaks clean on both commits with both configs; no address, port or token in any added line or message; author logs under pr/53 clean; IPv6 fixtures built at run time.
- `live_scenario`: n/a. no product path changed (plan-scope: no route needed); test and harness code only.

```json
{
  "verdict": "pass with conditions",
  "commit": "7783fb781bf0b478ce20142d76f543e5f802fb19",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "ran clears its output alone, but gitleaks cuts unbroken output every 125,000 bytes, skips a file with a binary signature and tries a rule only on a chunk holding its keyword; so text ran prints can be refused in the log it lands in (not a regression; fails closed)",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 72
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 78
        },
        {
          "command": "tools/ran-adv.sh: 15 encoded report links across byte 125,000 of ran's scan and 3 outputs with a DICM, ustar or CD001 signature at byte 128, 257 or 32769; each printed output saved with save-log.sh alone and after 150 real ok lines",
          "output": "13 of 18 printed whole, nothing held back; saved alone: exit 0; saved after the ok lines: exit 3 for all 13 (allure-report-url, decoded)"
        },
        {
          "command": "tools/e2e-straddle.sh: scratch.test.sh edited to fail with an encoded link across the cut, then a whole qa.test.sh, its printed log saved",
          "output": "247/248, 0 lines held back; gitleaks exit 1 (allure-report-url, decoded, line 191); save-log.sh exit 3"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The IPv6 rule and ran's mask miss an unbracketed address followed by :port (any port after an address ending in ::, a five-digit port otherwise), the form Node prints for a refused connection",
      "evidence": [
        {
          "file": "scripts/qa/gitleaks-logs.toml",
          "line": 21
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 25
        },
        {
          "command": "tools/v6-check.sh on \"Error: connect ECONNREFUSED <tailnet IPv6>:<port>\", built at run time",
          "output": "gitleaks exit 0, mask unchanged: compressed and full with a five-digit port, ::-ending with a four- or five-digit port; compressed and full with a four-digit port and the bracketed form are caught"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "ran's gitleaks flags are a copy of save-log.sh's and no check holds them equal",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 78
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 89
        },
        {
          "command": "X10, X11, X12 (ran without --ignore-gitleaks-allow; ran with --max-decode-depth 1; save-log.sh with --max-decode-depth 8), each with a whole qa.test.sh; and X12 on a report link base64-encoded six times",
          "output": "all three pass 248/248; under X12 ran holds nothing back and save-log.sh exits 3 on what ran printed (0 unchanged)"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The call-site pin reads one spelling: a direct ok $? line into a temp-file name with a digit, or written >\"$t/...\" with no space, is not counted",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 659
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A missing gitleaks prints exit 127, not that it is missing; a hanging gitleaks makes ran wait for ever; the round-4 line reports gitleaks exit 0",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 78
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "guarded does not check mktemp: an empty $d writes /out.txt and removes ./.json",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 74
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "gitleaks skips files under a node_modules/ path, so a TMPDIR there blinds ran's scan",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 10
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The evidence comment says the long-s and Kelvin folds are each held back; only Kelvin is, and qa.test.sh:616 checks only the set of rules",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 616
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "#51 N8 residue: the command-line checks in the finally and in stopStub are live but unpinned (A2, A3 survive); sleep 20 and the script's command lines are not unique; an empty one matches a kernel thread",
      "evidence": [
        {
          "file": "scripts/qa/allure.test.mjs",
          "line": 1297
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "README says both configs refuse a tailnet-range address; only gitleaks-logs.toml refuses the IPv6 range",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 356
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "Pre-existing: save-log.sh keeps a lone file gitleaks does not read (signature, chunk cut, keyword)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 89
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "The rescan and the multi-line hold-back are pinned by no check: X1 (print after the first held round) and X5 (hold back only a finding's first line) survive",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 83
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 63
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD --stat lists exactly scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs and scripts/qa/gitleaks-logs.toml; plan-scope: no route needed"
    },
    "tests_added": {
      "result": "pass",
      "reason": "qa.test.sh checks for encoded and folded links, the final newline, distinct cases, the call-site pin, the label, NUL, CR, empty output, a failing gitleaks, IPv6 forms and numbering; allure.test.mjs case for a stub that exits between check and kill"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author red on fb72dab for e4af794's checks (qa-logs pr/53/e4af794/red-green); the reviewer made the new checks fail with M4, N10a, N10b, X2, X3, X4, X6, X8, X9, X13, X14, A1 and A7"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the 4 grep matches are three http:// inside strings (qa.test.sh:584, :601, :619) and a shebang inside a string (:629)"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on both commits with both configs; no address, port or token in any added line or message; author logs under pr/53 clean; IPv6 fixtures built at run time"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no product path changed (plan-scope: no route needed); test and harness code only"
    }
  }
}
```

Verdict: pass with conditions

