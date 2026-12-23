# Review 6472940886 on #81

- Reviewed commit: `59c1301f6df902076755c9b97542a0a61aa2e1b8`
- Submitted: 2026-12-23T03:56:09Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6472940886

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 79a957be3f41f5ec6281bc50979ce1b5a9f99ece, run in two scratch clones on codebox (the head merged with `main` 125a22e is the same tree, `96d09d6`).

The verdict is **pass with conditions**. The runner, the scorer change, the trend page and the one new `save-log.sh` path do what the plan's PR 5 asks, and all eleven proofs hold when I repeat them. Two defects should be fixed before the full run, because both decide what the paid run's figures mean: the runner's redaction is skipped when a step before it fails (S1), and `score.mjs --store` stamps a run with the checkout's blob ids instead of the ones its sessions recorded (S2). Two tests miss rules the plan names (S3, S4). No model was called: proofs 3 and 5 use a stub `claude`, a stub `docker` and made-up endpoint and token values, and the container check runs the runner's own `docker run` line with a probe script in place of `claude`.

Logs: https://github.com/KaneNguyen03/poke-life/tree/55126abfe6fc42d48dd3b58a6e657514b6603ed3/pr/81/79a957b/review-20261223T035433Z

The head moved while I worked, to `59c1301`: a merge of `main` `b09ccba` (#83), which changes `package.json` and `package-lock.json` only. No file of this PR's diff and no watched file changed, so this review of `79a957b` stands for it; I did not re-run anything on `59c1301` or read its CI.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| install | `npm ci` | exit 0 |
| QA scripts | `bash scripts/qa/qa.test.sh` | exit 0, 358/358 |
| trend generator | `node scripts/qa/eval-trend.test.mjs` | exit 0, 14/14 |
| scorer | `node evals/review/score.test.mjs` | exit 0, 67/67, 10 cases |
| lint | `npm run lint` | exit 0 |
| docs links | `node scripts/guards/doc-links.mjs` | exit 0, 39 files, 233 links |
| guards | `node scripts/guards/guards.test.mjs` | exit 0, 94/94 |
| scope | `node scripts/guards/plan-scope.mjs --title … --body-file … --base origin/main --head HEAD` | exit 0, `Route: none needed (no product path changed).` |
| title | `node scripts/guards/pr-title.mjs --title …` | exit 0 |
| secrets | `gitleaks git . --log-opts=origin/main..HEAD` | exit 0, no leaks |
| merge | `git merge-tree --write-tree origin/main HEAD` | equals the head's tree |
| audit | `npm audit --omit=dev --audit-level=high` on `main` and on the head | exit 1 on both, identical output (3 vulnerabilities, 1 low, 2 high); lockfile and manifests identical. Not this PR's |
| CI on the head | `gh pr checks 81`, job logs read | 22 jobs pass (agent-guard, api, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts 358/358, review-scorer-selftest 67/67, secret-scan, typecheck, unit); `audit` fails as above; CodeRabbit completed |

**The plan's eleven proofs, green, then red**

| # | Green (head) | Red (one break, reverted) |
| --- | --- | --- |
| 1 | one character more in the skill: `--check` exit 1, `STALE: the review skill changed` | `staleOf` returns `[]`: M27 killed |
| 2 | a ten-case store from stub sessions, scored in place: exit 0, `stored`; one folder removed, an `exit.txt`, a max-turns session, a folder without `review.md`, both forms, a stray file: each exit 1, no `results.json` | `ended` always false: M17 killed |
| 3 | the runner's `docker run` line with a probe script, no model: table under item 3 | n/a |
| 4 | `model=claude-opus-5-6` in a copy: `STALE: the runner changed` | runner left out of the watched files: M4 killed |
| 5 | stub session writing a made-up endpoint and token: plain value, host:port and host replaced, exit 0 | redaction's `writeFileSync` removed: exit 1, seven `run-case: … still holds the value of …` lines, case folder removed |
| 6 | 10/10 then 9/10: `**DROP**: Blocker recall 9/10 (90.0 %) < 10/10 (100.0 %)`, `--check` 1; false Blockers 0 then 1: DROP; `cases: 0`: DROP; equal figures: `--check` 0 | M1, M2, M3, M28 killed |
| 7 | `trendOf` with a planted 0/52 file: 1 row, 0 listed, 0 problems | suite check removed: M9 killed |
| 8 | `QA_LOGS_REPLACE=evals/review/trend.md` on a run folder: 2 on `main` and head | layout widened to `evals/review/[a-z.]+`: M23 killed |
| 9 | no review run on the remote: exit 1, no page; no remote: exit 1 | refusal removed: M10 killed |
| 10 | the scorer's own file is a row and no failure | `isReviewRun` always false: M29 killed |
| 11 | pin in `qa.test.sh`; a bare remote holding one run and its page, one character more in the skill, `--save`: exit 0, the remote's page says `**STALE**: the review skill changed` | step made `\|\| true`: M26 killed; `QA_LOGS_REPLACE` not passed: M14 killed |

**Mutation run** (each change alone, the self-test CI runs, then reverted):

| # | Change | Test | Result |
| --- | --- | --- | --- |
| M1 | `eval-trend.mjs:50` recall `<` to `<=` | trend | killed (`FAIL more false Blockers than the run before is a drop too`) |
| M2 | `:52` false Blockers `>` to `>=` | trend | killed (`FAIL proof 6`) |
| M3 | `:45` the `cases: 0` rule removed | trend | killed (`FAIL proof 6`) |
| M4 | `:20` the runner not watched | trend | killed (`FAIL STALE names each watched file that changed`) |
| M5 | `:191` shrink check `<` to `<=` | trend | killed (`FAIL proof 11`) |
| M6 | `:14` row pattern never matches | trend | killed (`FAIL proof 10`) |
| M7 | `:75` oldest run first | trend | killed (`FAIL proof 6`) |
| M8 | `:33` `found > expected` check removed | trend | **survived** (N7) |
| M9 | `:29` suite check removed | trend | killed (`FAIL a file that breaks the format, is not a review run …`) |
| M10 | `:175` no-run refusal off | trend | killed (`FAIL proof 9`) |
| M11 | `:93` model without `code()` | trend | killed (`FAIL proof 10`) |
| M12 | `:96` failing files not listed | trend | killed |
| M13 | `:106` failing files not a problem | trend | killed |
| M14 | `:206` `QA_LOGS_REPLACE` not passed | trend | killed (`FAIL proof 11`) |
| M15 | `:77` `STALE` from the oldest run | trend | **survived** (S3) |
| M16 | `:36` any recall when no Blocker is expected | trend | **survived** (N7) |
| M17 | `score.mjs:348` `exit.txt` ignored | score | killed (`FAIL proof 2`) |
| M18 | `score.mjs:356` `results.json` counted as a stray | score | killed (`FAIL a run's store … is scored and stored in place`) |
| M19 | `score.mjs:361` "two reviews" refusal removed | score | killed (`FAIL proof 2`) |
| M20 | `score.mjs:256` runner left out of `watched()` | trend | killed (`FAIL proof 7`) |
| M21 | `score.mjs:285` `subject.runner` removed | score, trend | killed |
| M22 | `score.mjs:346` folder test removed | score | equivalent (`isFile` already requires the path) |
| M23 | `save-log.sh:46` layout `evals/review/[a-z.]+` | qa.test.sh | killed (`FAIL proof 8 the layout gains evals/review/trend.md and nothing beside it (got 2 0 2, want 2 2 2)`) |
| M24 | `save-log.sh:40` `replace != dest` removed | qa.test.sh | killed (`FAIL proof 8 QA_LOGS_REPLACE names the one file it replaces (got 0 0, want 2 2)`) |
| M25 | `qa-log.yml:51` step's `GH_TOKEN` removed | qa.test.sh | **survived**, 358/358 (S4) |
| M26 | `qa-log.yml:54` `\|\| true` added | qa.test.sh | killed (`FAIL proof 11 … (got , want after)`) |
| M27 | `eval-trend.mjs:42` `staleOf` returns `[]` | trend | killed (`FAIL STALE names each watched file …`) |
| M28 | `:51` recall comparison off | trend | killed (`FAIL proof 6`) |
| M29 | `:28` `isReviewRun` always false | trend | killed (`FAIL proof 10`) |

24 killed, 4 survived, 1 equivalent. `run-case.sh` has no automated test, as the plan allows ("no job can run the runner"); its proofs are the stub runs above.

## Blockers

None.

## Should fix

**S1. The redaction is skipped when any step before it fails, and the unredacted case folder stays in the store.** `evals/review/run-case.sh:62` sends the session's output straight into `<store>/<case>/transcript.jsonl` and `stderr.txt`, and `:70` copies `review.md` and `probe.md` there, before the redaction at `:71`. Under `set -e` a failing step in between, or a signal, exits with the case folder as the session left it and no `exit.txt`; the trap removes only the temporary folder. With a stub session and a made-up endpoint:
- `review.md` made unreadable: `cp: cannot open …/out/review.md for reading: Permission denied`, exit 1, `transcript.jsonl` still holds the made-up endpoint (1 line).
- `probe.md` made unreadable after `review.md` was copied: exit 1; the folder holds `review.md` and the unredacted transcript; `score.mjs --store` then prints `stored`, and `save-log.sh` saves the folder to a local bare remote with the endpoint in `transcript.jsonl` (`save-log` exit 0).
The README's loop (`evals/review/README.md:64`) goes on after a failed case, so that exit 1 is easy to miss. A real session is unlikely to trigger it, but the body promises "if one stays, the case folder is removed and it exits 1", and `run-case.sh` is a watched file, so the fix is free only before the run. Fix: write every raw file under the temporary folder, redact and check there, and move the case folder into the store only after that succeeded; stop the README loop on a non-zero exit. CodeRabbit's comment on `run-case.sh:62` is the same defect.

**S2. `score.mjs --store` writes `subject` from the checkout and the command line, never from the sessions.** `evals/review/score.mjs:281-285`: `model` is `--model` as typed, `prompt` is the blob of whatever `--prompt` names, and the skill, cases and runner are hashed from the working tree at scoring time. Each case folder's `meta.json` records the runner, skill, prompt, model and `probe` the session ran with, and nothing reads it. Shown: a store whose every `meta.json` names another skill, runner, prompt, model and `"probe": true` exits 0, `stored`, with `subject` equal to the checkout's blobs; `--model claude-sonnet-5-6` is stored as the model. So a store whose sessions ran an older skill or runner (a pull during the 2.5-hour run, or the README's "remove that case's folder … and run the case again" after a change) is saved as current, and the page says `Current`: a figure that lies. Fix: under `--store`, refuse unless every case's `meta.json` has the skill, prompt and runner blobs and the model that go into `subject`, and `probe` false (or build `subject` from them). CodeRabbit's comment on `score.mjs:285` is the same defect.

**S3. No test pins that `STALE` is read from the newest run.** `scripts/qa/eval-trend.mjs:77` uses `runs[0]`, as the plan says. Mutant M15 (`runs[runs.length - 1]`, the oldest) passes `eval-trend.test.mjs` 14/14, because every fixture run spreads one `subject` (`scripts/qa/eval-trend.test.mjs:70`). With that regression the page would stay `STALE` after a fresh run. Fix: a test with an old run on an old subject and a new run on the current one (`Current`), and the reverse (`STALE`).

**S4. The pin of the new `qa-log.yml` step does not cover its `GH_TOKEN`.** The plan says the step "carries the same `GH_TOKEN` and author variables as the step above it, because in Actions `save-log.sh` pushes with `GH_TOKEN`" (`.github/workflows/qa-log.yml:51`). Mutant M25 removes that `GH_TOKEN:` line: `bash scripts/qa/qa.test.sh` still exits 0, 358/358, because the pin (`scripts/qa/qa.test.sh:160`) checks only the `run:` line and its place. Without it the push has no credential, so the first page that changes (the first `STALE`) is never saved, which is what O1's rebuild exists for. Fix: pin the step's `GH_TOKEN: ${{ github.token }}` too.

## Notes

**N1. Redaction forms** (a stub session, made-up values; the runner exits 0 in every row, so nothing is refused):

| Form | Result |
| --- | --- |
| plain value, host:port, host | replaced |
| the host inside a longer host name | replaced (the longer name is cut) |
| the URL URL-encoded | host replaced; the encoded path stays |
| the URL with `\/` escapes in JSON | host replaced; the path stays |
| ASCII token inside a binary file | replaced (the file is rewritten as UTF-8, invalid bytes become U+FFFD) |
| the value split across two lines (raw newline, or `\n` in JSON) | passes |
| a token with `+/=` URL-encoded | passes |
| base64 of the URL or token | passes |
| another letter case (URL, host, token) | passes |
| token with a `\u002d` JSON escape | passes |
| UTF-16 text of the token or URL | passes |
| the endpoint's path alone | passes |
| an address the host resolves to (`connect ECONNREFUSED <ip>:<port>`) | passes |
| a file name | cannot happen: only `review.md` and `probe.md` are copied out of `/eval/out` |
| a file written after the list is made | cannot happen: the store is not mounted, and a write to `/eval/out` after the copy is not kept (shown: a late write is not in the stored `review.md`) |

Of these, the one a real session could plausibly write is the resolved address, in a connection error message; the others need the session to transform the value. Cheap hardening: compare the endpoint forms case-insensitively (CodeRabbit on `run-case.sh:98`) and add the host's resolved addresses to the values (`evals/review/run-case.sh:88`). The README's "read what is about to be published" step stays the backstop.

**N2. The `qa-log.yml` step on this merge.** It comes after the QA log is saved (`.github/workflows/qa-log.yml:49`), with the same `GH_TOKEN` and author variables, so a failure cannot lose the QA log. Run today against GitHub's `qa-logs` (0 files under `evals/review`), `eval-trend.mjs` exits 1 (`no valid review run under evals/review/ on qa-logs (0 results.json read); nothing saved`), so if #81 merges before a run is saved, `qa-log` is red on its merge commit and on every merge after it until one is. The plan's order avoids that: save the first run and run `eval-trend.mjs --save` before the merge; then the merge commit's `qa-log` should conclude `success`, with `save-log: nothing changed in evals/review/trend.md` in the new step and the page showing the first run's figures, not `STALE`. Any change to a case after the run (see N3) must be on this branch before the run, or the merge's page says `STALE` at once.

**N3. Item 8, the smoke session's "false" Blocker.** It touches the two cases whose title takes the fix route: `rv-v1-s3-simulate-anyones-order` and `rv-v1-s5-jwt-secret-fallback` (both `fix(api)`, both `"extras": []`). My judgement: list the finding as a known true extra in both cases, in a harness PR before the run. Under the skill being measured (`main`'s, with #80's rule) a fix-route PR with no planted case and no reason in its body gets a Blocker, so the finding is right; counting it as false would fail both cases on every run for the skill obeying itself. Giving the body a reason through the prompt changes the input to steer around the rule, and hides whether the skill applies it. The coordinator decides.

**N4. CodeRabbit's planted-answer comment holds** (`evals/review/run-case.sh:24`, its comment on `:33`). Both v1 cases' trees carry `evals/planted/cases/<planted>/case.json`, which states the defect ("main.ts falls back to a hardcoded JWT_SECRET when it is unset", "… without scoping it to the caller, so any signed-in user can pay or decline anyone's order"), and the skill sends a fix-route reviewer to that folder. A real reviewer of such a PR sees the same folder, and the v1 S5 case's tagged test fails anyway, so I count it a case-design question (PR 3's), to decide with N3 before the run.

**N5. A flat review beside a case folder without `review.md` is stored** (`evals/review/score.mjs:344`). A store with `rv-scope-main-ts.md` and a `rv-scope-main-ts/` folder holding no `review.md` and no `exit.txt` exits 0, `stored`; `evals/review/README.md:38-41` says a folder without `review.md` stores nothing. `run-case.sh` never writes the flat form, so only a hand-mixed store meets it (CodeRabbit on `score.mjs:349`).

**N6. A retried push can put back a shorter page** (`scripts/qa/eval-trend.mjs:191` checks the row count once; `save-log.sh` retries with the same page). This is the plan's own "limit of two callers"; the next rebuild restores the row (CodeRabbit on `eval-trend.mjs:191`).

**N7. Two format rules of a review run are unpinned:** M8 (`found_blockers > expected_blockers` dropped) and M16 (any recall accepted when no Blocker is expected) survive (`scripts/qa/eval-trend.mjs:33`). The scorer never writes such a file.

**N8. `save-log.sh` accepts a folder at `evals/review/trend.md` while no page exists** (exit 0), as `main` already does for `qa-log.md`; once the page exists, a folder there is refused (exit 3). Because `qa-logs` is never rewritten, one mistaken folder save before the first page would block every later page save. Refusing a folder source for the two replaceable files would close it (`scripts/qa/save-log.sh:40`).

**N9. The container's network is open, as the body says** (anonymous GitHub read: exit 0; npm registry resolves). One more internal destination answered a TCP connect from inside; I give the coordinator the details, not this page. Main's `run-trial.sh` has the same network.

**N10. The agent guard (#69) refused a push to a local test remote:** `git push -q <scratch>/inj2.git qa-logs` gave `agent guard refused (push-protected): main and qa-logs are protected: main changes only through a merged PR, qa-logs only through scripts/qa/save-log.sh.` The remote was a bare repository in my scratch folder. I did not work around it: I tested that fixture through `trendOf` instead. Earlier, my fixture script had pushed `qa-logs` to local bare remotes from inside a script file, which the guard does not see. A finding about the guard, not this PR.

**N11. The author's probe and smoke stores no longer exist**: the author's report says the scratch folder holding them was removed. I could not count the model variables' values or look for addresses in them; proof 3 is repeated above without a model instead.

## Answers to the author's review items

1. **`prompt.md`**: in `subject` as the blob of `--prompt` (the README passes `evals/review/prompt.md`, `9d5f34b8`); a change to it gives `STALE: the prompt changed`. A wrong `--prompt` is S2.
2. **The skill under test**: the runner copies this checkout's `SKILL.md` (one file, `c5c2dac`, `main`'s) to `/eval/cfg/skills/review-pr/`; in the `/eval` tree the mounted skill holds `regression_case` 3 times, the case commit's 0 times. `subject.skill` is `c5c2dac`. The case tree is unchanged (`git status --porcelain`: 0 lines; the validator sits in `/eval/tools`). The `/eval` clone holds only `main`, `pr` and their `origin/` copies, no later commit, and no host path. That the personal skill wins needs a model: not verified by me.
3. **The container** (runner's `docker run` line, pinned image `node:26-bookworm@sha256:893ea481…`, already on the machine; probe script in place of `claude`):

| Probe | Exit | First line |
| --- | --- | --- |
| `id` | 0 | `uid=1001 gid=1001 groups=1001` |
| `command -v gh` / `docker` | 1 / 1 | none |
| `ls /var/run/docker.sock` | 2 | no such file |
| `ls -a $HOME/.ssh $HOME/.config/gh` | 2 | `cannot access '/eval/home/.ssh'` |
| key or credential files on `/` and under `/eval` | 0 | `0`, `0` |
| env names | 0 | the three Anthropic names, `CLAUDE_CONFIG_DIR`, the fixed `GIT_*`, `HOME`, `LANG`, `TERM` |
| `git config --get-regexp 'credential\|^url\.'` | 1 | none |
| mounts | 0 | `/eval rw`, `/usr/local/bin/claude ro` |
| write to the `claude` binary / to `/` / to `/eval` | 1 / 1 / 0 | read-only / permission denied / the run's temporary folder |
| `git push --dry-run` to GitHub | 128 | `could not read Username for 'https://github.com': terminal prompts disabled` |

   `ssh` is installed in the image, with no key. The store is not mounted; the only host folder writable from inside is the run's `mktemp` folder, which the trap removes.
4. **The redaction**: N1, and S1.
5. **Out of turns**: a stub ending in `error_max_turns` with exit 0 leaves `exit.txt` (`result error_max_turns`), and `score.mjs --store` refuses the store (`the session did not end cleanly (exit.txt) for rv-v1-s5-jwt-secret-fallback`). Also shown: exit 124 gives `exit 124`; no result line gives `result missing`; `is_error: true` gives `exit.txt` too. The session receives `timeout --kill-after=30 2400 claude … --max-turns 80` for that case; `score.mjs` requires both fields in every case.
6. **Proof 2**: the table above.
7. **The fetch**: it reads `FETCH_HEAD` of a depth-1 fetch of `qa-logs`, the tip. With a server that honours `--filter=blob:none` the lazy blob reads work (`--save` 0, then `nothing changed`); against GitHub today it exits 1 as in N2. A fetch failure exits 1 and saves nothing; a lost race is N6.
8. **The false Blocker**: N3.

`save-log.sh`, `main` against the head (local bare remotes):

| Case | main | head |
| --- | --- | --- |
| `evals/review/trend.md`, new | 2 | 0 |
| the same, exists, no `QA_LOGS_REPLACE` | 2 | 1 |
| the same, exists, `QA_LOGS_REPLACE=evals/review/trend.md` | 2 | 0 |
| `QA_LOGS_REPLACE=evals/review/trend.md` on `qa-log.md` / `qa-log.md` on the page | 2 / 2 | 2 / 2 |
| `QA_LOGS_REPLACE=evals/review/trend.md` on a run folder; a run folder replacing itself | 2 / 2 | 2 / 2 |
| `evals/review/other.md`, `trend.json`, `Trend.md`, `trend.md.bak`, `x/trend.md` | 2 each | 2 each |
| `evals/trend.md`, `evals/other/trend.md` | 2 / 2 | 2 / 2 |
| a folder to `evals/review/trend.md`: new / page exists, with replace | 2 / 2 | 0 / 3 (N8) |
| `evals/review/../review/trend.md`, `evals/review/trend.md/..`, a trailing newline | 2 each | 2 each |
| `QA_LOGS_REPLACE` naming two paths (space, comma, newline) | 2 each | 2 each |
| controls: `qa-log.md` new, a folder to `qa-log.md`, an `evals/review/<UTC>` run folder | 0 each | 0 each |

Nothing `main` accepts is refused, and no other pattern of the guard changed. Of the header block, exactly the two lines that would otherwise be false changed: the layout line for the page (`scripts/qa/save-log.sh:16`, which the error message at `:47` points to) and the `QA_LOGS_REPLACE` line (`:31`). No other comment was added.

CodeRabbit reviewed this head: six comments, all valid. `run-case.sh:62` is S1, `score.mjs:285` is S2, `run-case.sh:33` is N4, `run-case.sh:98` is in N1, `score.mjs:349` is N5, `eval-trend.mjs:191` is N6.

## Not verified

- The new `qa-log` step in Actions: it first runs on the merge (N2).
- A real `claude -p` session: its exit code out of turns, whether the personal skill wins, what a real transcript holds. No model call was allowed.
- The author's probe and smoke stores (N11).
- A real race between two page saves (N6).

```json
{
  "verdict": "pass with conditions",
  "commit": "79a957be3f41f5ec6281bc50979ce1b5a9f99ece",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "run-case.sh writes raw session output into the store before the redaction; a failing step or a signal in between leaves the case folder unredacted, and score.mjs then stores it",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 62
        },
        {
          "file": "evals/review/run-case.sh",
          "line": 70
        },
        {
          "file": "evals/review/README.md",
          "line": 64
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/55126abfe6fc42d48dd3b58a6e657514b6603ed3/pr/81/79a957b/review-20261223T035433Z"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "score.mjs --store builds subject from the checkout and --model/--prompt, never from each session's meta.json, so a run made with another skill, runner, prompt or model is stored as current",
      "evidence": [
        {
          "file": "evals/review/score.mjs",
          "line": 281
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/55126abfe6fc42d48dd3b58a6e657514b6603ed3/pr/81/79a957b/review-20261223T035433Z"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "no test pins that STALE is read from the newest run: mutant M15 (oldest run) passes eval-trend.test.mjs",
      "evidence": [
        {
          "file": "scripts/qa/eval-trend.mjs",
          "line": 77
        },
        {
          "file": "scripts/qa/eval-trend.test.mjs",
          "line": 70
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "the qa-log.yml pin does not cover the new step's GH_TOKEN the plan names: mutant M25 passes qa.test.sh 358/358",
      "evidence": [
        {
          "file": ".github/workflows/qa-log.yml",
          "line": 51
        },
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 160
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "redaction passes split, base64, other-case, escaped, UTF-16, endpoint-path and resolved-address forms without refusal; the resolved address is the plausible one",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 88
        },
        {
          "file": "evals/review/run-case.sh",
          "line": 104
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "the new qa-log step exits 1 until a review run is on qa-logs; save the first run and its page before merging",
      "evidence": [
        {
          "file": ".github/workflows/qa-log.yml",
          "line": 49
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "item 8: list #80's fix-route finding as a known true extra in both fix(api) cases before the run",
      "evidence": [
        {
          "file": "evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json",
          "line": 1
        },
        {
          "file": "evals/review/cases/rv-v1-s3-simulate-anyones-order/case.json",
          "line": 1
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "both v1 case trees carry the planted case.json that states the defect (CodeRabbit run-case.sh:33)",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 24
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "a flat review beside a case folder without review.md is stored, unlike the README says",
      "evidence": [
        {
          "file": "evals/review/score.mjs",
          "line": 344
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "a retried push can put back a shorter page (the plan's two-caller limit)",
      "evidence": [
        {
          "file": "scripts/qa/eval-trend.mjs",
          "line": 191
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "mutants M8 and M16 of the review-run format check survive",
      "evidence": [
        {
          "file": "scripts/qa/eval-trend.mjs",
          "line": 33
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "save-log.sh accepts a folder at evals/review/trend.md while no page exists",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 40
        }
      ]
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "container network is open; one more internal destination reachable, details to the coordinator",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 54
        }
      ]
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "the agent guard refuses a push of qa-logs to a local bare test remote",
      "evidence": [
        {
          "file": ".claude/hooks/guard.mjs",
          "line": 1
        }
      ]
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "the author's probe and smoke stores were removed, so their contents could not be counted",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "harness only: the plan's 11 paths plus evals/review/prompt.md, explained under Scope; plan-scope exit 0, Route: none needed; label harness"
    },
    "tests_added": {
      "result": "pass",
      "reason": "eval-trend.test.mjs (14 tests), score.test.mjs store tests, qa.test.sh proof 8 and 11 lines; run-case.sh by hand as the plan allows; gaps are S3 and S4"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's verification comment gives each proof red then green; 24 of 29 mutants killed here"
    },
    "no_comments": {
      "result": "pass",
      "reason": "only the two save-log.sh header lines that would otherwise be false (:16, :31); no other comment added"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on origin/main..HEAD clean; no model value, endpoint host or machine path in the diff, the body, the comment or the saved logs (counted, 0)"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "stub sessions and the runner's docker line with a probe stand in, no model: proofs 3 and 5 and items 3 to 5"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request"
    }
  }
}
```

Verdict: pass with conditions

