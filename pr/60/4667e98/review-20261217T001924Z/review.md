# Review 6382806084 on #60

- Reviewed commit: `4667e984640f52422ae13d4be1a5fb4f68c24bc4`
- Submitted: 2026-12-17T00:19:24Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/60#pullrequestreview-6382806084

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 4667e984640f52422ae13d4be1a5fb4f68c24bc4, run in a scratch clone on codebox (`scripts/qa/scratch.sh`; the head already holds `main` `fcc2d35`, so the merge result is the head itself).

**Pass with conditions.** The stall is fixed: on three fake tokens for which `a27c75e`'s `fx` never ended, the new `fx` builds the fixture in 44 ms. In 100,000 builds no search came near its bound, and forcing the bound or the time limit fails the suite by name. S3 and the notes of my review of `a27c75e` are closed. The global-configuration half of S2 is closed too: a CRLF log under a global `core.autocrlf` and a `.log` under a global ignore rule now save byte for byte. None of my ways around the proof got worse.

Three things should still change. The first: **the read-back does not close the class while the save runs a hook from the caller's environment (S1).** A `pre-push` hook pushes its own commit after the read-back. A `post-commit` hook hides a second commit behind a `git replace` ref, which the read-back honours and `git push` does not. Each saved a fake token in `qa-logs` with exit 0, against the README's "a hook that the caller's environment sets still runs, and the read-back refuses the push if it changes the commit". This is the kind round 2 raised (S2, hooks); what would end it is below. The other two are checks: nothing pins the identity read-back (S2) or the stall fix's bound and time limit (S3). Mutants Q4, Q6 and Q8 each survive a whole run.

Logs: https://github.com/KaneNguyen03/poke-life/tree/f040b8442a40fa54711c3207ba410050622b1471/pr/60/4667e98/review-20261217T001641Z (file names below are relative to it). I made every fake token and address at run time and pushed every save to a throwaway bare repository. Printouts in the logs mask any piece of a fake token.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Self-test, five runs | `bash scripts/qa/qa.test.sh` on the clone, one at a time, each started at a 1-minute load of 2.7 or less | exit 0 each, 315/315 each: 258, 240, 229, 232, 227 s (`qa-1.txt` … `qa-5.txt`) |
| Install, lint, typecheck, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | exit 0 each |
| Guards, doc links | `node scripts/guards/guards.test.mjs`; `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs` | exit 0 each: 75/75; 15/15; 36 files, 213 links |
| Scope and title guards | `node scripts/guards/plan-scope.mjs --pr 60`; `node scripts/guards/pr-title.mjs --title "<#60's title>"` | exit 0: "Route: none needed"; title ok |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD --redact` | exit 0, no leaks |
| `npm audit --omit=dev` | | exit 1: the same low advisory in `minimatch` as on `main`; no manifest changed |
| No force-push, scope | `git merge-base --is-ancestor a27c75e HEAD`; `git diff --stat origin/main...HEAD` | exit 0; the five files, 340 insertions and 60 deletions (400 lines); this round touched `save-log.sh`, `qa.test.sh` and `docs/quality/README.md` |
| CI on the head | `gh pr checks 60`; `qa-scripts` step times of the last 40 successful runs | every check passes; `qa.test.sh` took 168 s on the head, the slowest of the 40 (80 to 168 s, median 118 s) |
| Shapes in the new commits, comment, logs | `tools/hygiene.py` over the 5 commits since `a27c75e`, the answer and the 52 files under `pr/60/4667e98/`; no new thread replies | no token, private address, host, port or machine path; the matches are the commits' usual identity, the `Co-Authored-By` address and `save-log.sh:101`'s existing `x-access-token` URL template |
| The stall | `stall/s1_check.sh`, `stall/s1_load.sh` | below |
| The read-back | `tools/probes3b.py` (a fresh throwaway remote per case), `tools/http_save.py` | below (`probes3b.txt`, `http-save.txt`) |
| My earlier probes and the fail-closed set | `tools/probes.py`, `tools/probes2.py`, `tools/failclosed.py`, `a27c75e` against head | below (`probes.txt`, `probes2.txt`, `fail-closed.txt`) |
| Mutants | `tools/mutants3.py` (`tools/mutants3_list.py`): 11 single changes, a whole `qa.test.sh` each | below (`mutants/`) |

## 1. S1 of `a27c75e`, the stall: closed

- **The three stuck tokens.** I had not kept last round's three tokens, on purpose, so I drew three more the same way (among 2,888 fake tokens, each failing 20,000 tries of the old loop). With each, `a27c75e`'s `fx zlibtail` was still running when `timeout 30` stopped it (exit 124). The head's `fx` built each fixture in 0.044 s, exit 0, `fail=0` (`stall/s1-check-result.txt`).
- **The search alone, 100,000 builds** (the expression of `qa.test.sh:174-175`): none reached the 1,000-try bound. The most tries any build needed was 76, the mean 5.8. Each try succeeds with probability 0.172, so all 1,000 failing has odds of about 0.828^1000 ≈ 10^-82.
- **`fx zlibtail` itself, 2,000 runs:** none failed; median 42 ms, 99th percentile 70 ms, longest 97 ms (`stall/s1-load-result.txt`).
- **Forcing the bound**, with every compress of the fixture's prefix returning a NUL, through a `sitecustomize` on `PYTHONPATH`: `fx zlibtail: no NUL-free deflate in 1000 tries`, then `FAIL fx could not build the zlibtail fixture (exit 1)`, counted in `fail`, after 0.06 s.
- **Forcing the time limit** (that compress sleeps 600 s): `FAIL fx could not build the zlibtail fixture (exit 124)` at 60.0 s.
- **The 5-minute job limit.** The head's `qa.test.sh` took 168 s on CI (the job 2 m 57 s), the slowest of the last 40 successful runs, against 300 s. That is 1.8 times headroom, and the suite has grown from 269 to 315 checks over this PR. A runner 1.8 times slower, or a stuck fixture under the 60 s limit, would reach it. I would set `timeout-minutes: 10` on `qa-scripts` (`.github/workflows/qa-scripts.yml:21`, outside this PR's files): N4.

## 2. S2 of `a27c75e`, the read-back, attacked

My two probes from the review of `a27c75e`, set through `GIT_CONFIG_*` `core.hooksPath`, each against a fresh throwaway remote, on `a27c75e` and then on the head (`probes3b.txt`):

| Probe | `a27c75e` | head |
| --- | --- | --- |
| `env-hooks-pre-commit-rewrites-file` | exit 0, the fake token in the committed file | exit 3, "the commit to be pushed is not what the scan read (its files)" |
| `env-hooks-commit-msg-appends` | exit 0, the fake token in the message | exit 3, "(its message)" |

**Around the read-back.** The author's departure keeps hooks from the caller's environment running, and a hook is code that can act around the read-back:

| Probe (head) | Result |
| --- | --- |
| `env-hooks-pre-push-pushes-its-own-commit`: a `pre-push` hook runs after the read-back. It pushes, with `--no-verify`, a commit holding a fake token on top of the remote's tip. The script's own push is then rejected, fetches that tip as its parent, reads back a tree that matches, and pushes. | **exit 0, `saved:`, the fake token in `qa-logs` (`leak.txt`)** |
| `env-hooks-post-commit-hides-a-commit-behind-a-replace-ref`: a `post-commit` hook writes a second commit (the same message, the tree plus `leak.txt`), points `qa-logs` at it and runs `git replace <dirty> <clean>`. The read-back's `ls-tree`, `cat-file commit` and `log` (`save-log.sh:167`, `:177`, `:178`) show the replacement; `git push` (`:202`) sends the real objects. | **exit 0, `saved:`, the fake token in `qa-logs` (`leak.txt`)** |
| a `pre-commit` hook that makes a file executable | exit 0, saved with mode 100755: the read-back drops modes (`:167`), and no bytes change (N3) |
| file names with a newline, double and single quotes, a backslash, a tab, leading and trailing spaces, `é` | saved; the comparison is byte for byte over NUL-separated `sha path` pairs, so a name cannot confuse it |
| `GIT_DIR` set by the caller to a bare repository | exit 128 (`git rev-parse --show-toplevel`) before anything is made; the caller's repository is untouched |

Without a hook, nothing else changes the commit. The fresh temporary repository has no tags, other branches, replace refs or alternates of its own. The push names one branch. The URL and the credential helper are the script's own: the helper is set in the temporary repository's local configuration, and `url.*.insteadOf` from global configuration is no longer read. Each of the other routes the brief lists needs code or configuration from the caller's environment:

- a push option;
- a `remote.*.push` refspec;
- a credential or URL helper;
- `remote.*.mirror` or `push.followTags`;
- an alternate object store;
- `core.fsmonitor`.

`GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_n`, `GIT_CONFIG_VALUE_n` and `GIT_CONFIG_PARAMETERS` still reach every `tgit` call (`save-log.sh:97`).

**The departure.** Its reason, that my two probes are refused by the read-back, is true for those two. But the read-back only sees what git shows it after the commit; a hook runs inside the save, before the push and during it. So checking the result closes what git's own settings do, and does not close what code run inside the save does. This is the kind of round 2's S2. What would end it is S1 below.

## 3. The isolation and honest logs

- **N2 of `a27c75e`, set through a global configuration file** (`GIT_CONFIG_GLOBAL`, the realistic form):
  - a CRLF log under `core.autocrlf=true`: `a27c75e` exit 3, the head exit 0, byte for byte;
  - `run.log` under a global `*.log` ignore: `a27c75e` exit 3, the head exit 0, byte for byte.
- **Set through `GIT_CONFIG_*` variables instead** (the form my last probes used), both are still refused, exit 3, "(its files)". The environment's configuration still reaches the temporary repository, which is what S1 removes (N1).
- **The identity.** With no `GIT_*` identity variables, the commit's author and committer still come from the caller's global configuration: `git -C "$repo" config user.name` runs outside `tgit` (`isolation-identity.txt`).
- **The transport.** A save over smart HTTP (git's own `http-backend`, served on this host's loopback) saved byte for byte. It did so plain, and again under a global configuration holding `core.autocrlf`, an ignore rule and a hooks path whose `pre-push` exits 1; the global hook did not run (`http-save.txt`).
- **What the isolation drops.** The real push's credential helper is the script's own, set in the temporary repository. A proxy or certificate setting kept in global or system git configuration (`http.proxy`, `http.sslCAInfo`) is no longer read by the push; an `HTTPS_PROXY` variable still is. I could not test a machine that needs such a setting (N2).

## 4. S3 and the notes of `a27c75e`

- **S3 closed.** P6 turns its new check red (item 6). On the head, a file named with a token whose copy cannot be made prints `2/file.txt` and nothing of the name.
- **N1 closed.** The README names the stop words beside the pattern (`docs/quality/README.md:134-136`).
- **N3 closed.** `GIT_AUTHOR_DATE` holding a fake token: `a27c75e` exit 128 with the whole value printed; the head exit 0, nothing printed (`probes2.txt`, `author-date-holds-token`).
- **N4 closed.** The README says "the files the scan copies were made from".
- **N5 closed.** A failing output holding an old mark prints whole, and beside a held-back token the mark's line still prints; both are pinned, and the mutants N5-guard and N5-held are red (the author's).

## 5. My ways around the proof, again

**23 refused, 11 saved with nothing secret, 5 saved a fake value**, the same as at `a27c75e`. Every route refused there is refused here, and every clean save is still clean. Across all 133 head cases of my probe sets, the only changes against `a27c75e` are improvements: the two hook probes are now refused, and a token in `GIT_AUTHOR_DATE` is no longer printed.

The five that save a fake value are all named in the README now (`:125-139`):

- the chunk cut;
- a token holding `false`;
- a token ending in `null`;
- a token holding the alphabet stop word;
- a `.ts.net` host starting `true`.

The two hook routes of S1 are new and need intent.

## 6. Mutants

Twelve runs, one whole `qa.test.sh` each (221 to 250 s): nine of the brief's kind on the lines this round changed, two earlier ones whose lines changed (P2b, P6), and one correction (Q2b). Seven are caught. Four survive, and one run was my own error:

- **Q4 (the identity left out of the read-back) survives.** The identity read-back works: a `post-commit` hook that amends the author to a fake address is refused, "(its author or committer)" (`probes3b.txt`). But no check pins it (S2).
- **Q6 (no bound), Q7 (the given token reused) and Q8 (no time limit) survive.** In a normal run the search never needs either guard: 76 tries at most in 100,000 builds. With Q7, the 0.4% of tokens that cannot succeed would now fail by name at the bound instead of hanging. These are the guards against the stall coming back, and none is pinned (S3).
- **Q2 as I first wrote it was not a names-only comparison**, because the list is sorted by hash before the hashes are dropped. Q2b, re-sorted, is caught by three checks.

| Mutant | Change | Result |
| --- | --- | --- |
| Q1 | the read-back skipped | caught (310/315): "S3 a .gitattributes that makes git decode a UTF-7 file holding a token is refused: the commit's blob differs f"; "S2 a pre-commit hook that rewrites a file after the scan is refused: the commit is read back before the push"; "S2 a commit-msg hook that appends to the message is refused" and 2 more |
| Q2 | the tree compared by names only, as I first wrote it (invalid: the list is sorted by hash before the hashes are dropped, so a changed hash still reorders the names) | **survived** (315/315 passed) |
| Q3 | the message left out of the read-back | caught (314/315): "S2 a commit-msg hook that appends to the message is refused" |
| Q4 | the identity left out of the read-back | **survived** (315/315 passed) |
| Q5 | the isolation removed | caught (313/315): "N2 an honest CRLF log under a global core.autocrlf=true is saved byte for byte: the temporary repository reads"; "N2 an honest .log file under a global ignore rule is saved" |
| Q6 | the bound removed from the fixture search | **survived** (315/315 passed) |
| Q7 | the fresh token per try removed (the token given is used) | **survived** (315/315 passed) |
| Q8 | the time limit on fx removed | **survived** (315/315 passed) |
| Q9 | git's date variables not cleared | caught (314/315): "N3 a value in a git date variable is never printed: the temporary repository's commit ignores those variables" |
| P2b | the identity no longer scanned (it is still read back) | caught (314/315): "S3 a token in the author's name or the committer's email is refused: the identity is scanned with the message" |
| P6 | a copy that could not be made named by its file name before the list is read | caught (314/315): "S3 a copy that cannot be made, of a file named with a token, is named by its scan copy, and the printout holds" |
| Q2b | the tree compared by names only (re-sorted after the hashes are dropped) | caught (312/315): "S3 a .gitattributes that makes git decode a UTF-7 file holding a token is refused: the commit's blob differs f"; "S2 a pre-commit hook that rewrites a file after the scan is refused: the commit is read back before the push"; "SF-A no fake token made by this test is in any of them" |

## 7. Nothing the fixes broke

- `qa.test.sh` 315/315 five times, as above.
- A clean thirty-file save and a capture's record still work. The capture is left out and recorded as `not text (NUL bytes): shot.png (21 bytes, sha256 …)`.
- Cost (rotating, six rounds, load 3.1 to 3.8): a thirty-file save has a median of 3.39 s on the head, 3.10 s on `a27c75e` and 3.13 s on `main`. That is about 0.3 s for the read-back; the body's "no measurable cost" compares with `23a3d5c` (N5).
- The README's changed sentences are true at the head, except "Any difference, whatever made it (… a hook), refuses the push" and "a hook that the caller's environment sets still runs, and the read-back refuses the push if it changes the commit" (`docs/quality/README.md:123-129`; S1).

## 8. The gates

- `a27c75e` is an ancestor; the diff against `main` is the five files.
- The body has 40 lines and the six headings in order. It says what caused the stall ("changed only a suffix after a fixed fake token, and for about 0.4% of tokens no try could succeed") and names what it leaves.
- Its figures match the diff and the runs (46 new checks: 315 against `main`'s 269), except the cost figure (N5).
- Body line 7, "any difference refuses the push", has the same gap as the README (S1).
- No added code comment: the comment-like added lines are the script's header block of exit codes and shebangs inside stub strings.
- No token, private address or machine path in the new commits, the comment or `pr/60/4667e98/`.

## Findings

### Blockers

None.

### Should fix

- **S1. A hook from the caller's environment still runs inside the save, and can change what is pushed without the read-back seeing it.**
  - **Where:** `save-log.sh:97` (`tgit` keeps `GIT_CONFIG_COUNT`, `GIT_CONFIG_PARAMETERS` and with them `core.hooksPath`), `:167`, `:177`, `:178` (the read-back honours replace refs), `:196` and `:202` (commit and push run hooks).
  - **Evidence:** `probes3b.txt`. A `pre-push` hook pushing its own commit, and a `post-commit` hook hiding a commit behind `git replace`, each ended exit 0, `saved:`, with the fake token in `qa-logs` on the throwaway remote.
  - **Why:** it needs intent. The README (`:123-129`) and the body say any difference refuses the push.
  - **The kind:** round 2's S2 raised hooks; this round closed two instances. What ends the kind is to run no git code or configuration from the caller inside the save:
    - run `tgit` without `GIT_CONFIG_COUNT`, its `GIT_CONFIG_KEY_n` and `GIT_CONFIG_VALUE_n`, and `GIT_CONFIG_PARAMETERS`, with `-c core.hooksPath=/dev/null`, and with `--no-verify` on commit and push;
    - read back with `GIT_NO_REPLACE_OBJECTS=1`;
    - push the commit read back by its id (`git push origin <id>:refs/heads/qa-logs`) and confirm `git ls-remote origin qa-logs` names it.

    Then add checks with a `pre-push` hook and a replace ref.

- **S2. No check pins the identity read-back.**
  - **Where:** `save-log.sh:178`.
  - **Evidence:** mutant Q4 removes that line and survives a whole run, 315/315. On the head, a `post-commit` hook that amends the author is refused "(its author or committer)".
  - **The kind:** round 2's S3 was the same kind (P6: a rule without its check). What ends it is a check for each part of the read-back that turns red when only that part is broken. Files and message have one; identity has none.
- **S3. The stall fix's guards are not pinned.**
  - **Where:** `qa.test.sh:163`, `:174-175`.
  - **Evidence:** mutants Q6 (the 1,000-try bound removed), Q8 (`timeout 60` removed) and Q7 (the given token reused) each survive a whole run. The new check covers only an unknown fixture kind. I forced the bound and the limit by hand (item 1), so the code works today, but a later change that drops either guard would pass the suite and could bring the stall back.
  - **Fix:** a check that runs `fx zlibtail` with a compress that always leaves a NUL, for instance through a `sitecustomize.py` on `PYTHONPATH` as in `stall/s1_load.sh`. It expects `no NUL-free deflate in 1000 tries` within seconds, which pins Q6. A second check, with that compress sleeping and a short limit, pins Q8.

### Notes

- **N1. Configuration passed through `GIT_CONFIG_*` still refuses an honest CRLF log or `.log` file** (exit 3). Fails closed; S1's change removes it.
- **N2. The push no longer reads global or system git configuration**, so a machine that needs `http.proxy` or a certificate setting there to reach GitHub gets exit 1 on every real save. Untested here; a line in the README would say it.
- **N3. The read-back drops file modes.** A hook made a file executable and it was saved; no bytes change, so nothing is exposed.
- **N4. The `qa-scripts` job limit has 1.8 times headroom over the head's 168 s**, and the suite grows each round. `timeout-minutes: 10` in `.github/workflows/qa-scripts.yml` (a later PR).
- **N5. The body's cost figure compares with `23a3d5c`.** Against `a27c75e` the read-back costs about 0.3 s per thirty-file save.


## Not verified

- The real push to GitHub with the head's script (my logs go with `main`'s); a machine that needs a proxy or certificate setting in its git configuration.
- The runner's zlib build and a CI run that forces the bound: I forced it here.
- Other gitleaks and git versions (git 2.43.0 here); a read-only file as root.
- macOS-only name rewriting.

## Checklist

- `scope`: pass. The five files against `main`; this round changed `save-log.sh`, `qa.test.sh` and `docs/quality/README.md`; plan-scope "Route: none needed"; nothing in `scripts/guards/`, `.coderabbit.yaml` or `packages/config/`.
- `tests_added`: pass. 10 more checks (315 against 305) cover the stall's named failure, the three hook and entry cases of S2, both N2 cases, N3's date variables, S3 and N5. The `pre-push` and replace-ref routes of S1, the identity read-back (S2), and the fixture's bound and time limit (S3) have none.
- `failing_first`: pass. The author showed the new checks red on `a27c75e`'s scripts (306/314) and on mutants (P6, the read-back skipped, the outside configuration read, both halves of N5). I turned the read-back checks red again with my mutants (item 6).
- `no_comments`: pass. No added code comment.
- `no_secrets`: pass. gitleaks is clean on `origin/main..HEAD`. No token, address, host, port or machine path in the 5 new commits, the comment or the 52 log files.
- `live_scenario`: pass. On the head, to throwaway remotes (local and over smart HTTP): clean saves exit 0 with `saved:` byte for byte, and refusals exit 3 or 1 naming the file and the reason. No product path changed, so there is no plan scenario.

```json
{
  "verdict": "pass with conditions",
  "commit": "4667e984640f52422ae13d4be1a5fb4f68c24bc4",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A hook from the caller's environment still runs inside the save and can change what is pushed without the read-back seeing it: a pre-push hook pushes its own commit after the read-back; a post-commit hook hides a commit behind a git replace ref that the read-back honours and push does not",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 97
        },
        {
          "command": "save-log.sh with GIT_CONFIG_COUNT/KEY/VALUE setting core.hooksPath to a folder with (a) a pre-push hook that pushes, with --no-verify, a commit holding a fake token on top of the remote's tip; (b) a post-commit hook that writes a second commit with a fake token, points qa-logs at it and runs git replace <dirty> <clean> (probes3b.txt)",
          "output": "both: exit 0, saved:, the fake token in qa-logs (leak.txt) on the throwaway remote; the README (docs/quality/README.md:123-129) says the read-back refuses the push if a hook changes the commit"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/f040b8442a40fa54711c3207ba410050622b1471/pr/60/4667e98/review-20261217T001641Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "No check pins the identity read-back (mutant Q4 survives)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 178
        },
        {
          "command": "mutant Q4 removes save-log.sh:178 (the identity comparison); a whole qa.test.sh run (mutants/Q4-4667e98.txt)",
          "output": "315/315 passed; on the head a post-commit hook that amends the author is refused \"(its author or committer)\""
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/f040b8442a40fa54711c3207ba410050622b1471/pr/60/4667e98/review-20261217T001641Z"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The stall fix's guards are not pinned: the 1,000-try bound, the 60 s limit and the fresh token per try can each be removed with the suite green (mutants Q6, Q8, Q7)",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 174
        },
        {
          "command": "mutants Q6 (while True), Q8 (no timeout 60), Q7 (the given token reused); a whole qa.test.sh run each (mutants/Q6-, Q7-, Q8-4667e98.txt)",
          "output": "315/315 passed for each; forcing the bound by hand gives the named failure in 0.06 s, forcing a hang gives it at 60.0 s (stall/s1-load-result.txt)"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/f040b8442a40fa54711c3207ba410050622b1471/pr/60/4667e98/review-20261217T001641Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "Configuration passed through GIT_CONFIG_* still reaches the temporary repository, so it still refuses an honest CRLF log or .log file (exit 3); the global-file form is fixed",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 97
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The push no longer reads global or system git configuration: a machine that needs http.proxy or a certificate setting there gets exit 1 on every real save (not tested)",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 97
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The read-back drops file modes: a hook made a file executable and it was saved; no bytes change",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 167
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The qa-scripts job limit has 1.8 times headroom over the head's 168 s suite, the slowest of the last 40 runs; timeout-minutes 10 (a later PR)",
      "evidence": [
        {
          "file": ".github/workflows/qa-scripts.yml",
          "line": 21
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The body's cost figure compares with 23a3d5c; against a27c75e the read-back costs about 0.3 s per thirty-file save",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 197
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the five files against main (git diff --stat origin/main...HEAD); this round changed save-log.sh, qa.test.sh and docs/quality/README.md; plan-scope Route: none needed; nothing in scripts/guards/, .coderabbit.yaml or packages/config/"
    },
    "tests_added": {
      "result": "pass",
      "reason": "10 more checks (315 against 305): the stall's named failure, three S2 hook and entry cases, both N2 cases, N3, S3, N5; none for the pre-push and replace-ref routes (S1), the identity read-back (S2) or the fixture's bound and limit (S3)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author: the new checks red on a27c75e's scripts (306/314) and on mutants (P6, read-back skipped, outside configuration read, both halves of N5); reviewer: Q1, Q2b, Q3, Q5, Q9, P2b and P6 each turn a new check red"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added code comment: the comment-like added lines are save-log.sh's header block of exit codes and shebangs inside stub strings"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on origin/main..HEAD; no token, private address, host, port or machine path in the 5 new commits, the comment or the 52 files under pr/60/4667e98"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "on the head to throwaway remotes, local and over smart HTTP: clean saves exit 0 with saved:, byte for byte; refusals exit 3 or 1 naming the file and the reason; no product path changed"
    }
  }
}
```

Verdict: pass with conditions

