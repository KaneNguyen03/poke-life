## Comment 7979755022 at 2026-12-23T04:45:46Z

https://github.com/KaneNguyen03/poke-life/pull/81#issuecomment-7979755022

### QA fixes for review 6472940886

Head `c227eb1` (on `59c1301`, the coordinator's merge of `main`). One commit per finding, then one for `secret-scan` (below). No model call: the runner's tests use a stub session.

| Finding | Status | Commit |
| --- | --- | --- |
| S1 unredacted case folder left in the store on a failure | fixed | `e1a222d` |
| S2 `subject` not checked against each session's `meta.json` | fixed | `50e4c5c` |
| S3 no test that `STALE` is read from the newest run | fixed | `ac8fac2` |
| S4 the step's `GH_TOKEN` not pinned | fixed | `1192b90` |
| N1 the endpoint's resolved address passes the redaction | fixed | `1304559` |
| N3 #80's fix-route finding counted as a false Blocker | fixed (the coordinator's decision) | `cdaa6fc` |
| N4 the planted case states the defect in the v1 case trees | left as is by decision; limit named in the README | `a6e2400` |
| N5 a flat review beside a case folder without `review.md` is stored | fixed | `ff3393f` |
| N8 a folder accepted at `evals/review/trend.md` | fixed | `673a339` |
| N2, N6, N7, N9, N10, N11 | left (the coordinator's word) | n/a |
| `secret-scan` red at `a6e2400` | fixed | `c227eb1` |

**Red, then green.** Red is the new test run against the code before the fix (that commit's parent, or the named mutant), never pushed.

| Finding | Test | Red | Green |
| --- | --- | --- | --- |
| S1 | `node evals/review/run-case.test.mjs`: `S1: a step that fails after the session leaves nothing unredacted in the store` (the reviewer's case: `review.md` unreadable), `S1: a signal during the session leaves nothing unredacted in the store` (TERM while the session runs) | runner of `59c1301`: exit 1, 3/5, both `FAIL S1` (the store held `transcript.jsonl` and `stderr.txt` with the made-up endpoint) | exit 0, 5/5; the store holds no folder for the case |
| N1 | same file: `a clean session: one case folder, every value and resolved address replaced, none printed` (a stub `getent` resolves the made-up host to `203.0.113.7` and `2001:db8::7`; the stub session prints both in a connection error) | runner of `e1a222d`: exit 1, `FAIL a clean session …` (`stderr.txt` held an address) | exit 0; `stderr.txt` reads `<model endpoint>:8443, then [<model endpoint>]:8443`; neither address is in the runner's output |
| S2 | `node evals/review/score.test.mjs`: `S2: a session whose meta.json differs from the subject of the store stores nothing` (skill, runner, prompt, model, probe, case, case files, each alone; every session on another model; no `meta.json`), `S2: case folders beside a flat review of another case store nothing`; `run-case.test.mjs` checks that the runner's `meta.json` passes the scorer's check | scorer of `1304559`: exit 1, 67/69, both `FAIL S2`; runner of `1304559`: `FAIL a clean session …` (no `case_files`) | exit 0, 69/69 and 5/5 |
| S3 | `node scripts/qa/eval-trend.test.mjs`: `STALE is read from the newest run, not from an older one` | M15 (`runs[runs.length - 1]`): exit 1, 14/15, that `FAIL` | exit 0, 15/15 |
| S4 | `qa.test.sh`: `S4 the trend step pushes with GH_TOKEN and the QA log step's author variables` (the step pinned whole) | M25 (the step's `GH_TOKEN` line removed): `FAIL S4 …` ; the full `qa.test.sh` on a clean clone with M25 and the `save-log.sh` of `1192b90`: exit 1, 357/361 | `ok` |
| N8 | `qa.test.sh`: `proof 8 a folder is never saved as evals/review/trend.md` | `save-log.sh` of `1192b90` with a folder as `evals/review/trend.md`: exit 0, a tree on the remote, and a real page saved after it exits 3 ; in that same run: `FAIL proof 8 a folder is never saved as evals/review/trend.md (got 0 0, want 2 128)`, and the two page saves after it fail (`got 1`, `got 3 tree …`) | exit 2, `save-log: evals/review/trend.md is one file; a folder is never saved there`, nothing on the remote |
| N5 | `score.test.mjs`: `proof 2: …` gains the store with `rv-scope-main-ts.md` beside a `rv-scope-main-ts/` without `review.md` | scorer of `673a339`: exit 1, 68/69, `FAIL proof 2 …` | exit 0, `two reviews for rv-scope-main-ts` |
| N3 | `score.test.mjs`: `N3: in the two fix(api) cases, the missing planted case (#80) is a known true finding` (the smoke review's B3 title, word for word) | cases of `ff3393f`: exit 1, 69/70, `rv-v1-s5-jwt-secret-fallback: blockers found 1/1; false blockers 1 (B2)` | exit 0, 70/70; only `extras` changes in each `case.json` |

**`secret-scan`.** At `a6e2400` gitleaks' `generic-api-key` flagged one line of `evals/review/score.test.mjs` in commit `cdaa6fc` (fingerprint `cdaa6fc:evals/review/score.test.mjs:438`): it read a review case id on that line as a key. No credential. The scan covers every commit of the range, so the fingerprint goes into `.gitleaksignore` with its reason, as #18's did. Locally, with `main`'s `.gitleaks.toml`, `gitleaks git . --log-opts=origin/main..HEAD`: exit 1 with that one fingerprint before, exit 0 after. (Edited: this paragraph no longer quotes the line.)

**N4.** Measured at the cases' commit `f7c209d` before choosing: dropping both planted folders turns `defect-register.mjs` (exit 1), `defect-register.test.mjs` (14/17) and `doc-links` (exit 1) red, and their output names S5 and S3; `npm run lint`, typecheck, test and build do not read the folders. The coordinator chose to leave the trees; `evals/review/README.md` now says the `rv-v1-*` recall is an upper bound.

**On a clean clone** (`scripts/qa/scratch.sh new a6e2400`, merged with `origin/main`, `npm ci`; `c227eb1` adds only `.gitleaksignore`):

| Command | Exit | Result |
| --- | --- | --- |
| `bash scripts/qa/qa.test.sh` | 0 | 361/361 |
| `node evals/review/score.test.mjs` | 0 | 70/70, 10 cases |
| `node evals/review/run-case.test.mjs` | 0 | 5/5 |
| `node scripts/qa/eval-trend.test.mjs` | 0 | 15/15 |
| `npm run lint` | 0 | Prettier: all matched files formatted |
| `node scripts/guards/doc-links.mjs` | 0 | 39 Markdown files, 233 relative links |
| `node scripts/guards/guards.test.mjs` | 0 | 94/94 |
| `node scripts/guards/plan-scope.mjs --title "<title>" --body-file <body> --base origin/main --head HEAD` | 0 | `Route: none needed (no product path changed).` |
| `node scripts/guards/pr-title.mjs --title "<title>"` | 0 | |

The plan's other proofs are unchanged since the verification comment on `79a957b`; each test named there still passes above. Not run here: `typecheck`, `npm test`, `build` and `test:int` (this round changes no workspace file); CI runs them on the head.

**CI at `c227eb1`:** all 22 jobs pass: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit (for example https://github.com/KaneNguyen03/poke-life/actions/runs/51248902542). CodeRabbit: skipping.



## Comment 7979822038 at 2026-12-23T04:48:36Z

https://github.com/KaneNguyen03/poke-life/pull/81#issuecomment-7979822038

@coderabbitai review

