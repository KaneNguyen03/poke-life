# Review 6228142736 on #51

- Reviewed commit: `dbb3d266b9b250acca6504d249e2467c3416bc9c`
- Submitted: 2026-12-07T19:25:23Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/51#pullrequestreview-6228142736

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit dbb3d266b9b250acca6504d249e2467c3416bc9c, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; merging `main` 25b0b9b changes nothing: `git merge-tree --write-tree origin/main HEAD` gives `d12b607`, the head's own tree).

**Pass with conditions.** S1, S2 and N1 of the first review are closed, and S2's fix kills only what the test started. But `shown()` still prints text the log guard refuses: encoded forms that gitleaks decodes, and Unicode case folds. By this review's own rule, a refused form that `shown()` lets through is S1 again (S3).

Logs: https://github.com/KaneNguyen03/poke-life/tree/30897f2b2069690e1c02ff392916143c0dbdf87b/pr/51/dbb3d26/review-20261207T191434Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Allure self-test | `node --test scripts/qa/allure.test.mjs` | 36/36 (`verify-allure.txt`) |
| QA scripts self-test | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` | 222/222 (`verify-qa-test.txt`) |
| Prettier 3.10.1 (lockfile, after `npm ci`) | `npx --no-install prettier --check --ignore-unknown` on the 3 files; `prettier --check scripts/qa` | clean (`gates.txt`) |
| Scope | `git diff origin/main...HEAD --stat`; `node scripts/guards/plan-scope.mjs --pr 51` | the 3 paths; no route needed |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | 7 commits with changes, no leaks |
| Addresses, per commit | each of the 8 commits' added lines and message, scanned for an IPv4, `ts.net`, `allure-docker`, a URL, a `:port`, a token shape (`commit-scan.txt`) | 3 matches, all regex text or a link built from variables (`d955764` `qa.test.sh:23`; `dbb3d26` `:24`, `:522`); no address |
| Author's saved logs | `gitleaks dir qa-logs:pr/51/dbb3d26/` with `.gitleaks.toml` and with `scripts/qa/gitleaks-logs.toml` | no leaks |
| Comments | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'` | 3 lines: two shebangs inside strings (`allure.test.mjs:1246`, `:1334`) and an `http://` inside a shell string (`qa.test.sh:522`); no comment |
| Body | 40 lines; Why, What changed, Scope, Tradeoffs, Blast Radius, Verification, in order | 36 cases, 222 checks, run 47714955181 match; two stale phrases (N11) |
| CI | check runs of `dbb3d26` | 31 success, 1 skipped; `qa-scripts` run 47871590082 attempt 1: 222/222 |

## The first review's findings, by my own sequences

- **S1: closed for what it was.** I repeated the same break as at `f59df52`: the clean run's `upload.txt` assert gets a trailing `X` (`allure.test.mjs:521`), with a whole `qa.test.sh` run.
  - The output names `✖ a clean run: …` and shows the mismatch as `'sent files\n<report server>/projects/poke-life/reports/7/index.html\n'` against the same line plus `X`.
  - gitleaks finds nothing with either config, and `save-log.sh` to a scratch remote exits 0 (`wrap/W5-*`).
  - At `f59df52` the same break gave 8 matches and exit 3 (`qa-logs:pr/51/f59df52/review-20261207T070420Z/wrap/W5-save.txt`).
- **S2: closed.** I replayed my probe P5 (`probes/`, `tools/probe51-*.test.mjs`): reach the ready point of a signal case, call the case's `s.cleanup()`, with logging `uptime`, `docker` and `npm` on `PATH` behind the stubs, then look 1 s after the script ends.
  - At `f59df52`, load gate: the script went on to `uptime`, `docker ps -a`, `docker volume ls` and `npm run db:destroy`.
  - At `f59df52`, hung `db:reset`: the script, its children and the stub were still running after 25 s.
  - At `dbb3d26`, both runs: the script ends by `SIGKILL` at once, no child and no stub runs, and no tool is called.
- **First review's N1: closed.** O8 (the Allure call site back to `ok $? 0`) now fails `every node --test or unit file run through a temp file goes through ran (got 4, want 5)` (`qa.test.sh:533`).
- **First review's N3: closed for what was asked.** Why now names the red first attempts, `7e94bc6` and `88124d6`, and says `aec1873` was green on both, which is the run history. Two phrases elsewhere are still stale (N11).

## `shown()`: the new printer

**What a saved log is refused for** (`save-log.sh:44-50`, `:89-94`, `scripts/qa/gitleaks-logs.toml`):
- the value of `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `GH_TOKEN` or `GITHUB_TOKEN`;
- any match of gitleaks' default rules;
- `tailnet-address` (IPv4 only), `allure-report-url` and `tailnet-host-name`. These match case-insensitively in Go's sense, and also match on **decoded** text: gitleaks 8.30.1 decodes percent, base64, hex and `\u` segments, with its default `--max-decode-depth 5`, which `save-log.sh:89-90` keeps;
- a file name that matches;
- a single-file source that is not text.

`qa.test.sh:14` unsets the four tokens before any test runs, and no wrapped file prints a token shape (scans below). So `shown()` has to cover the three repo rules, raw and decoded. It masks raw text only (`qa.test.sh:24-26`).

**Raw forms.** I fed `shown()`, copied from `qa.test.sh:17-30`, 33 adversarial lines (`shown/cases.tsv`, `tools/shown-inputs.mjs`). gitleaks with `gitleaks-logs.toml` flags 35 matches before and 3 after (`shown/gitleaks-before-after.txt`). Masked and passing:
- an address inside the range, and its edges, both inside a link and alone (just outside on either side is neither refused nor masked);
- an address at the start of a line, at the end of a line, and on the file's last line with no final newline;
- upper case, leading zeros, JSON-escaped slashes, letters glued to an address, an address before a full stop;
- an address and port with no path (the port stays, and is not refused);
- userinfo in a link;
- a percent-encoded link whose host is an address (the address rule masks the host).

An IPv6 tailnet-range address passes both `shown()` and the guard, which has no IPv6 rule. It is not refused, so it is not S1 (N12). The 3 matches left are Unicode folds (S3).

**Decoded forms** (`shown/decoded-forms.txt`). A report link whose host is a plain name, written percent-encoded, base64, hex and `\u`-escaped, plus a tailnet-range address right after `%20`: all five are refused before `shown()` and still refused after it. This is S3.

**Too much masked** (N7). Two links that differ only in scheme, host or port print the same. A scheme-less link after an escaped newline still loses the `n`. A word glued to the host, or a file path holding the service name, loses that part. The repo's own failures keep what tells why: the project, the report number and S1's mismatch stay.

**`ran` (`ran-edges.txt`).**
- A pass prints one `ok` line and counts 1.
- A failure prints `FAIL … (got n, want 0)` and every line of the file, prefixed: 200,000 lines in 345 ms, the last intact.
- An output with no final newline still ends with one.
- Counts are right: pass 1, fail 7 over 8 calls.
- Changed from `sed`: an empty output prints one bare `     | ` line; non-UTF-8 bytes become U+FFFD; a CR gets a second prefix after it (N7).

**One real case broken in each wrapped file, plus S3's `bash -x` trace**, one at a time, with a full `qa.test.sh` each time (`wrap/`). Each output names its case. gitleaks finds nothing in it with either config. `tools/scan-output.mjs` finds no environment value, home path, tailnet-range address, report link or token shape. `save-log.sh` to a scratch remote exits 0.

| Break in | Printed | Count |
| --- | --- | --- |
| `qa-log.test.mjs` (SF4) | `FAIL SF4: formSince …` with its values | 221/222 |
| `review-verdict.test.mjs` | `FAIL a valid record: exit 0 and one line` and the diff | 221/222 |
| `eval-results.test.mjs` (p14) | `FAIL evidence text with \| is scored …` and the diff | 221/222 |
| `scratch.test.sh` | `FAIL new <branch> makes a folder and a clone (got 0, want 1)` | 221/222 |
| `allure.test.mjs`, clean run (S1's break) | the case and its mismatch, with `<report server>` | 221/222 |
| `allure.test.mjs`, S3 status (`r.out` under `bash -x`, 676 lines) | the case and the whole trace | 221/222 |

## `cleanup()`, `stopGroup` and `stopStub`: who each kill can reach

- **`stopGroup` (`allure.test.mjs:277-284`)** kills the group of a script this case started. The script is spawned `detached`, so its group id is its pid.
  - While node has not reaped the script, that number cannot be reused.
  - After the reap, it kills only if `members()` (`:275`) finds a running process with that group id. Normally those are the script's own `sleep`, `tail` and helpers. A `setsid` stub is not among them.
  - `members()` cannot tell the old group from a new one that took the same number after a full wrap of the pid space. That is N8.
- **`stopStub` (`:285-287`)** kills a `hanging-*` pid only if it runs and its command line holds this case's own `bin/npm` path. Garbage gives `NaN` and is skipped, and another process's pid fails the check. M10 shows the check is live: point it at the wrong path and the stub survives, so the new case fails.
- **Cases that never start a detached script** have no `runs` and no `hanging-*` files, so their `cleanup()` kills nothing.
- **What does not check identity.** The new case's `finally` (`:1280`) kills recorded pids that still run, with no identity check. The `SIGTERM`s at `:1194` and `:1222` are older lines (on `main` at `:1121`, `:1141`), only re-indented. Each would need a pid reused within the case. `pid_max` here is 4,194,304 (`/proc/sys/kernel/pid_max`), so that takes a full wrap in seconds: practically nil, but unchecked (N8).
- **Process count after my runs.** I listed what was left by the scratch path and the clone's `allure-run.sh` after every run. At the end I checked every process whose arguments hold the scratch folder: there was none, other than my own log monitor.

**The case limit (`limit/`).** In a scratch copy I shortened the case limit to 3 s and the inner waits to 8 s, and made the wait impossible: `napping` wants `sleep 21`, and in the TERM case the script ignores `TERM`. `node:test` reports the case cancelled at 3 s, but its function runs on. When the inner wait gives up at 8 s, `finally` runs: the temp home and the script are gone by second 9-10 and node exits. Nothing was left, for the load gate or for TERM during `db:reset`. With the real limits, a case whose wait cannot end is reported at 120 s and cleaned up at most 60 s later. One whose waits keep succeeding slowly can run longer after the report.

## The new case is a real pin

At the head it passes: 36/36, and the steadiness runs below. Each of the three asked mutants fails it with `timed out after 10000 ms waiting for every process of the run to stop: <pids>`:
- PA, `cleanup()` without the group stop;
- PB, without the stub stop;
- PC, with the stops after the `rmSync`.

PC is caught only through the hung-`db:reset` run: once the home is gone, the stub list cannot be read. In the load-gate run, stopping after the removal leaves no trace.

Both runs are pinned, by different checks. PA fails in the load-gate run through the process check. A fourth mutant, PD, skips the group stop only in the hung-`db:reset` run. There the stub is killed, the surviving script fails and runs `npm run db:destroy` from `PATH`, exits by itself, and passes the process check. The calls check after the fixed 1 s catches it: `+ 'npm run db:destroy\n'`. So the 1 s wait is enough for that path. It is not enough for a surviving load-gate script, whose next call comes after a 20 s nap; there the process check is what holds.

## Nothing the fixes broke

Mutants at `dbb3d26` (`mutant-summary.txt`; the signal patterns now include the new case):

| Mutant | Result |
| --- | --- |
| K1 the database armed before the load wait | caught: load gate |
| K2 TERM leaving the suite running | caught: load gate and both TERM cases |
| K3 the database left behind | caught: both TERM cases |
| K4 an interrupt leaving the load wait running | caught: load gate, "the load wait is stopped" |
| D1 destroy before `stop_children` | caught: both TERM cases, "… stopped before db:destroy" |
| O1 `running()` back to `kill -0` | survives, as before |
| O2 the three waits back to the old events | survives, as before |
| O3 `until` made a fixed 1 s sleep | caught by the new case ("Missing expected rejection"); under the 25% quota also by both TERM cases. At `f59df52` the no-quota catch was TERM to the script, a timing-dependent catch |
| O4, O5, O6 `ran` | caught by the same checks as before |
| O8 the Allure call site without `ran` | **now caught** |
| O9, O10 `began` after `db:reset`, or rounded | survive, as before |
| O11 the `date` line back | caught by the S4 pin |
| O14 the load gate waits for `host busy`, with K4 | caught, as before |
| O15 D1 with the stub's record blanked | survives, as before |
| M1 `shown()` without the address rule | caught: "holds no tailnet address …", "save-log.sh keeps it" |
| M2 without the link rule | caught by 4 checks |
| M3 without the `ts.net` rule | caught: the gitleaks and save checks |
| M4 without the final `"\n"` | **survives**, 222/222 (N6) |
| M5 the link rule back to `d955764`'s any-scheme form | caught: "an escaped newline before the link is kept" |
| M6 `stopStub` without the command-line check | survives: no case can safely offer a wrong pid |
| M7 `stopGroup` skips any exited script, members or not | survives: no case leaves a member after the script |
| M8 `until`'s error without its description | caught by the new case's message check |
| M9 no `{ timeout }` on the signal cases | survives |
| M10 `stopStub` checks the wrong path | caught: the stub survives, the new case fails |
| PD the group stop skipped only in the hung-`db:reset` run | caught by the calls check |

## Steadiness

At the head, one run at a time, each started at a 1-minute load of 4 or less, 18:20-19:03 UTC (`steady.txt`, `steady/`).

- **The whole `allure.test.mjs`, no quota:** 10 runs, 0 failures, 36/36 each (node time 102 s mean, 124 s max).
- **The three signal cases, the new case and both S4 cases, under `systemd-run --user --scope -p CPUQuota=25%`:** 30 runs, 0 failures, 6/6 each (32 s mean, 43 s max).

No case came near its 120 s limit under the quota. The slowest was the load gate, at 14.0 s max and 8.9 s mean; the new case peaked at 6.8 s, the TERM cases at 5.2 s.

## Findings

### Blockers

None.

### Should fix

- **S3 (S1 again). `shown()` prints text the log guard refuses.** `qa.test.sh:24-26` mask raw text with JS `/gi`. `gitleaks-logs.toml`, through `save-log.sh:89-94`, also refuses two other kinds of text.
  - **Decoded forms.** A report link whose host is a plain name, written percent-encoded, base64, hex or `\u`-escaped, and a tailnet-range address right after `%20`. All five are refused before and after `shown()` (`shown/decoded-forms.txt`: `allure-report-url` tagged `decoded:percent`, `decoded:base64`, `decoded:hex`, `decoded:unicode`; `tailnet-address` tagged `decoded:percent`).
  - **Unicode case folds.** Go folds `ſ` to `s` and the Kelvin sign to `k`, so `…/allure-docker-ſervice`, `…/allure-docKer-service` and `….tſ.net` are refused, but `shown()` passes them (`shown/cases.tsv` rows 21-23).

  No wrapped test prints any of these today, so nothing fails at this head. But the guarantee that S1 asked for, a failing link check's printed output passes `save-log.sh`, holds only for the raw ASCII forms.

  Fix: do not chase encodings regex by regex. Adding `/u` alone opens a new hole: under `/iu`, JS `\b` treats `ſ` and `K` as word characters and Go's `\b` does not. Instead, let the guard filter itself. `qa.test.sh` already needs gitleaks. In `ran`, run `gitleaks dir` with `gitleaks-logs.toml --report-format json` over the masked output, and print a held-back placeholder naming the rule in place of each line it flags. Then add a stub check whose failing output holds a percent-encoded link, a base64 link and a `ſ` fold, and show that it passes `save-log.sh`.

### Notes

- **N6. Half of `dbb3d26`'s newline fix is not pinned.** `qa.test.sh:532` catches `d955764`'s output, whose last line was a bare `     | `. It does not catch an output with no final newline: M4 passes 222/222. It also passes when the file is missing. Regressed, the next log line would join the last printed line. Fix: `ok "$(tail -c 1 "$t/links-shown/out.txt" | wc -l)" 1 "…"`.
- **N7. `shown()` masks a little more than it must.**
  - Scheme, host and port all become `<report server>`, so two links that differ only there print the same.
  - A scheme-less link after an escaped newline still loses the `n` (`'sent files\<report server>/…'`). That is the bug `dbb3d26` fixed for links with a scheme; `qa.test.sh:531` checks only that form.
  - A glued word or a path segment before `/allure-docker-service` is eaten.
  - A CR gets a second prefix after it (`/^/gm` matches after `\r`), an empty output prints one bare prefix line, and non-UTF-8 bytes become U+FFFD.
  - The two `[a-z0-9.-]*` rules backtrack on one long run of such characters (a verifier measured about 5 s at 40,000 characters).

  None of this affects the guard.
- **N8. Three kills do not check who they hit.**
  - `allure.test.mjs:1280` kills recorded pids that still run.
  - `stopGroup`'s `members()` branch (`:278`) cannot tell an old group from a new one with the same number.
  - The re-indented `SIGTERM`s at `:1194`, `:1222` are from before this PR.

  Each needs a pid reused within the case, out of 4,194,304. Separately, `cleanup()` can throw before its `rmSync`: `stopStub`'s `process.kill` (`:286`) has no `ESRCH` catch, and `stopGroup` rethrows anything else. Fix: wrap `stopStub`'s kill like `stopGroup`'s, and give `:1280` `stopStub`'s command-line check.
- **N9. A narrow window.** A stub that writes its `hanging-*` file after `cleanup()`'s `readdirSync` (`:232`) and before the `rmSync` is not stopped, and `setsid` keeps it out of the group.
- **N10. Some checks say more than they test.**
  - `qa.test.sh:526-527` want at least 11 lines for 11 cases, but the spec reporter prints each failing case twice, so 6 cases suffice.
  - `:533` pins the five `ran` sites, but a new direct `ok $?` line elsewhere still passes.
  - `within()`'s timeout path is never exercised.
  - The new case's message lists every recorded pid, not the ones still running.
- **N11. Two stale phrases in the body.** What changed still says "On this PR's third head", where the first review's N3 asked for SHAs (`88124d6`). The signal cases still say "one 60 s limit": each wait now has 60 s, and each case 120 s.
- **N12. Carried over and unchanged.**
  - The run start is bounded, not placed (O9, O10).
  - The window between `&` and `child=$!` (`allure-run.sh:121`, `:126-127`) is untested.
  - Failing `node --test` output carries absolute paths.
  - The guard has no IPv6 tailnet rule.
  - The `ran` labels at `qa.test.sh:326-327`, `:391`, `:494` embed `$(tail -1 …)`, so they print the wrapped file's last line raw, outside `shown()`.
  - A NUL byte passes `shown()` and makes the printed log "not text" for `save-log.sh`.

## Not verified

- **The S3 forms in a real failure.** No wrapped test prints an encoded or case-folded link, so I showed the gap with crafted lines only.
- **Re-runs of `qa-scripts` on CI.** Not allowed here. CI's one attempt on `dbb3d26` was green.
- **The real `--max-decode-depth`.** I took it from `gitleaks dir --help` (8.30.1); `save-log.sh` passes no `--max-decode-depth`.

## Checklist

- `scope`: pass. `git diff origin/main...HEAD --stat` lists exactly the three paths, and `allure-run.sh` keeps its one line.
- `tests_added`: pass.
  - For S1: seven checks (`qa.test.sh:526-532`) over a stub link file (`:522-525`).
  - For the first review's N1: `:533`.
  - For S2: the new case, `what` in `until` and `within`, and `{ timeout }` on the signal cases.
- `failing_first`: pass. The author's `red-green/` shows S1 and S2 red at `f59df52` and green at `dbb3d26`. I made each new test fail myself: PA, PB, PC and PD fail the new case; M1-M3 and M5 fail the S1 checks; O8 fails `:533`.
- `no_comments`: pass. The three grep matches are two shebangs inside strings and a URL inside a shell string.
- `no_secrets`: pass. gitleaks is clean on the 7 commits with changes and on the author's `pr/51/dbb3d26/` logs, and the per-commit scan finds no address, port or token. My saved logs passed `save-log.sh`'s scan. The crafted `shown()` inputs are built at run time by `tools/shown-inputs.mjs` and are not kept.
- `live_scenario`: n/a. No product path changed (`plan-scope.mjs`: no route needed). This is test and harness code, and `allure-run.sh` ran only against the tests' stubs.

```json
{
  "verdict": "pass with conditions",
  "commit": "dbb3d266b9b250acca6504d249e2467c3416bc9c",
  "findings": [
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "S1 again: shown() prints decoded forms and Unicode case folds that the log guard refuses",
      "evidence": [
        { "file": "scripts/qa/qa.test.sh", "line": 24 },
        { "file": "scripts/qa/qa.test.sh", "line": 26 },
        {
          "command": "shown() copied from qa.test.sh:17-30 over a percent, base64, hex and \\u-encoded report link and an address after %20, then gitleaks dir -c scripts/qa/gitleaks-logs.toml",
          "output": "5 findings before and the same 5 after shown(): allure-report-url decoded:percent, decoded:base64, decoded:hex, decoded:unicode; tailnet-address decoded:percent"
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "The final-newline half of dbb3d26 is unpinned (M4 passes 222/222)",
      "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 532 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "shown() masks more than it must (scheme, host, port; a scheme-less n; CR; empty; backtracking)",
      "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 24 }]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "Three kills do not check who they hit; cleanup() can throw before rmSync",
      "evidence": [{ "file": "scripts/qa/allure.test.mjs", "line": 1280 }]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "A stub that writes its hanging file after cleanup's readdirSync is not stopped",
      "evidence": [{ "file": "scripts/qa/allure.test.mjs", "line": 232 }]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "Some new checks say more than they test",
      "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 526 }]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "Two stale phrases in the PR body (third head, one 60 s limit)",
      "evidence": []
    },
    {
      "id": "N12",
      "severity": "note",
      "title": "Carried over: start bounded, the child=$! window, absolute paths, no IPv6 rule, raw tail -1 labels, NUL bytes",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "exactly the three paths; allure-run.sh keeps its one line" },
    "tests_added": { "result": "pass", "reason": "seven S1 checks, the N1 check, the new S2 case, named waits and case timeouts" },
    "failing_first": { "result": "pass", "reason": "author's red-green logs; reviewer made the new tests fail with PA, PB, PC, PD, M1-M3, M5 and O8" },
    "no_comments": { "result": "pass", "reason": "the three grep matches are shebangs in strings and a URL in a shell string" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean on all commits and the author's logs; no address, port or token in any commit" },
    "live_scenario": { "result": "n/a", "reason": "no product path changed; plan-scope needs no route" }
  }
}
```

Verdict: pass with conditions

