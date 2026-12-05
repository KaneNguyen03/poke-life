# Review 6200425071 on #48

- Reviewed commit: `2fa81ea8779fc03f4fcf0c2308631d7063dddacb`
- Submitted: 2026-12-05T04:16:06Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/48#pullrequestreview-6200425071

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 2fa81ea8779fc03f4fcf0c2308631d7063dddacb, run in a fresh `scripts/qa/scratch.sh` clone on codebox (the head already contains `main` 3385500; merge tree `1eae7b8` = the tree tested).

**Pass with conditions.** The scoring is right on all real input: 84 archived planted runs, 200 tier files, 0 refused, every `commit` equal to `meta.json`'s `sha`, and every count equal to an independent jq recount. Nothing from the artifact reaches a path, a shell word or a commit message, it runs on Node 20, and every gate fails when broken. One Should-fix: the stored-file check accepts keys outside the two shapes, so a misspelt `allure_report` that holds a link passes the check that PR 3 and PR 5 rely on.

Logs (redacted, with the replay scripts): https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/48/2fa81ea/review-20261205T040653Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Unit tests, Node 26 | `node scripts/qa/eval-results.test.mjs` | 53/53, exit 0 (`unit-node26.txt`) |
| Unit tests, **Node 20** | the same with a real `node` v20.20.2 (npm package `node-linux-arm64@20.20.2`, unpacked in a temp folder, no install script) | 53/53, exit 0; the CLI cases spawn the same Node 20 (`unit-node20.txt`) |
| QA self-test | `GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid bash scripts/qa/qa.test.sh` (load 3.85) | `qa scripts self-test: 185/185 passed`, exit 0 (`qa-test-head.txt`) |
| Prettier | `npx --yes prettier@3.10.1 --check` on the two new files, then on the two docs | clean |
| Doc links | `node scripts/guards/doc-links.test.mjs`; `node scripts/guards/doc-links.mjs --list` | 15/15; exit 0 |
| Plan scope | `node scripts/guards/plan-scope.mjs --pr 48` | `Route: none needed (no product path changed).` |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"` (gitleaks at `~/.local/bin/gitleaks`), and again with `scripts/qa/gitleaks-logs.toml` | 1 commit, no leaks, both |
| Private data | the diff and the commit message of the only commit, `2fa81ea`, searched for IPv4, `:port`, `localhost`, `codebox`, URLs, `.internal` | no address, port or private link. One match is `codebox`, in an in-page anchor (N3) |
| Comments | `git diff origin/main...HEAD \| grep -nE '^\+.*(//\|/\*\|#)'` | 6 hits, none a code comment: Markdown, a fixture URL, a JSON string and a stub's `#!/bin/sh`. No `#` comment in the shell additions (`comments.txt`) |
| CI on the head | `gh pr checks 48`, and the job logs read through the API | all green. `qa-scripts` ran on `node: v26.13.1`, 185/185 and 53/53, with all ten `eval` lines ok. `planted-defects` 52 CAUGHT, `-v1` 18, `-db` 21 |
| Real input | `tools/real-input.sh`: every `ci/*/planted-defects-*` folder on `qa-logs` (at `3410127`), extracted with `git archive`, then scored | below |
| Save | one produced folder through `save-log.sh` to a local bare remote | `saved: evals/planted-pr/20261130T090538Z-46387330523-1-4a92dbb`; the saved file is byte-identical to the scored one (`save-real.txt`) |

**Real input** (`real-input.txt`, `hand-check.txt`): 84 runs (65 `pull_request`, 16 `push`, 3 `schedule`). Exit 0 for all 84, none refused. 200 tier files, all valid. `commit` equals `meta.json` `sha` in all 84, while the runner's `commit` differs from the head in 65 of the 65 pull-request runs. Counts: 83 runs pass every tier; run 46387330523 gives `planted-pr` 50/52 (two `STALE`), `planted-v1` 16/16, `planted-db` 20/20. The counts per tier vary with the dataset over time (pr 52 or 25; v1 16 to 19; db 2 to 21), all matching the jq recount (`group_by(.id) | all(.result=="CAUGHT")`). Checked by hand: 46387330523 has 52 rows, 52 distinct ids and 50 CAUGHT; its two failed details are `STALE 3-way: …`, cut correctly; and all 52 outcomes match a rebuild of the brief's rule, in order and in detail. Run 46269427463 is the oldest raw shape, with no `notes` and no `redefined`: 25/25 and 2/2 from 25 and 2 rows. The raw shapes occur 190, 8 and 2 times (six keys, no `redefined`, neither `redefined` nor `notes`); none has a `CHANGED` or `MISSING` row or a repeated id.

**The other paths, through the stub `gh` and a local bare remote** (`stub-paths.txt`, `tools/stub-harness.sh`):

| Case | Result |
| --- | --- |
| `CI` run with only `test-reports/junit.xml` and `coverage-summary.json` | exit 0, `ci/` saved, no `evals/` |
| `CI` run holding `x/results.json` | exit 0, no `evals/` |
| planted run with only the v1 tier | exit 0, only `evals/planted-v1/20261203T101500Z-603-1-68e68f1` |
| second archive of that run | exit 1, `save-log: ci/2026-12-03/planted-defects-603-1-68e68f1 already exists in qa-logs`, the same as before this PR |
| three tiers, `head_branch` = `` x$(touch …)`touch …`;* `` | exit 0, three folders. `ref` is stored as that literal text, no file was created, and the commit messages hold only the dest |
| a directory named `results.json` in the pr tier | exit 1: `refused … results.json is not JSON (EISDIR …)`. `ci/` is saved, no `evals/` |
| the remote refuses the v1 save | exit 1, `planted-pr` saved, `planted-v1` and `planted-db` missing. A re-run stops at the existing `ci/` folder, so the gap stays |

**Crafted raw files** (`crafted-raw.txt`, 30 cases, through the CLI). Each is refused with exit 1, no output and no folder: an id holding `../../x`, a newline, a trailing newline, a number or the empty string, or `__proto__`; a tier `../x`, `["pr"]` or missing; `results` an object, a string or missing; a row that is `null`, an array or a string; a result `caught`, missing or `__proto__`; a top level that is an array or `null`; an empty file, non-JSON, or JSON behind a BOM; a duplicate `tier` key whose last value is wrong. Each is stored as a JSON string: an evidence text with `|`, a backtick, a newline, a quote, a NUL or `$(id)`; AWS's documented example key (`save-log.sh`'s gitleaks does not flag that example, and the raw `ci/` copy, saved first, holds the same text); a numeric `evidence` (the text falls back to `detail`). A raw file with an extra 200k-deep nested field parses, and the field is ignored.

**Gate breaks** (`gate-breaks.txt`):

| Break | Command | Exit | Catch |
| --- | --- | --- | --- |
| G1: the archive step scores but the loop never saves (`true "$here/save-log.sh" …`) | `bash scripts/qa/qa.test.sh` | 1 | 182/185: `FAIL eval evals/planted-pr/<stamp>/results.json is saved, its commit is meta.json's sha` |
| G2: the scorer's exit is swallowed (`… "$evals" \|\| true`) | same | 1 | 184/185: `FAIL eval an id holding \| makes the archive exit 1 (got 0, want 1)` |
| the check broken (M3, M6 below) | `node scripts/qa/eval-results.test.mjs` | 1 | see the mutant list |

**Mutants**: 24 of my own, none of them one of the author's seven, each applied alone to `eval-results.mjs` and then restored. The clone's `git diff` was empty after the run (`mutants-unit.txt`, `tools/mutants.mjs`).

| # | Mutant | Result |
| --- | --- | --- |
| M1 | `event: manual` may keep `source` | **survived** |
| M2 | `metrics: null` accepted | **survived** |
| M3 | `allure_report` pattern without its `$` | killed: `check rejects allure_report with text after the number` |
| M4 | `ref` from the raw file | killed: `the run fields come from meta.json` |
| M5 | `tier` defaults from the artifact name | killed: `refused: a raw file with no tier` |
| M6 | a `CHANGED` row counts as caught | killed: `a CHANGED case is one case with two rows` |
| M7 | the folder name from the artifact's `commit` | killed: two CLI tests |
| M8 | no `workflow` filter (a `CI` run is scored) | killed: `a CI run holding a planted artifact name is not scored either` |
| M9 | each tier written before the next is scored | killed: `one refused file beside valid ones` |
| M10 | a refusal exits 0 | killed: two CLI tests |
| M11 | outcome ids may repeat | **survived** |
| M12 | `started` any string | **survived** |
| M13 | `ref` may be empty or missing | **survived** |
| M14 | `detail` may be missing | **survived** |
| M15 | cut at 401 | killed: `detail: the first row text is cut to 400 characters` |
| M16 | `event` pattern unchecked | **survived** |
| M17 | shape A without `pull_requests` accepted | **survived** |
| M18 | `source` pattern and `..` check dropped | **survived** |
| M19 | detail from the last row, not the first | killed: the `CHANGED` test |
| M20 | detail results not distinct | **survived** |
| M21 | cut counts UTF-16 units | **survived** (the test uses `é`, in the BMP) |
| M22 | upper-case hex `commit` accepted | **survived** |
| M23 | the CLI skips the stored-file check | **survived** |
| M24 | `run: 0` accepted | **survived** |

10 killed, 14 survived. Each survivor's code is correct today; see N1.

## The contract, derived from the brief before comparing

The full table is `contract-table.md`. Enforced as the brief says: `schema` 1, `suite` and the outcome `id` patterns, 40-hex `commit`, the `event` pattern, `cases`/`passed`/`failed` and their three equalities, outcomes `passed`/`failed`, empty run valid, shape A needing all four of `run`/`attempt`/`pull_requests`/`source`, shape B (`event: manual`) needing all four absent, `metrics`/`subject` objects (not array, not null) whose keys are not read, `allure_report` anchored at both ends, and no pinned suite names or runner words (`review` + `manual` passes). **Missing:** "accepts only these" (S1). **Extra:** lower-case `commit`, non-empty `ref`, `started` exactly `YYYY-MM-DDTHH:MM:SSZ`, `detail` a string, distinct outcome ids, positive-integer `run`/`attempt`/`pull_requests`, and `source` matching `ci/…/results.json` without `..` (N2).

The scoring matches the brief. `commit`, `event`, `ref`, `run`, `attempt`, `pull_requests` and `started` come from `meta.json` (`eval-results.mjs:80-86`), and `pull_requests` is never used to decide anything. The tier is fixed by the artifact name (`:7-11`), and only `reports/<three>/results.json` of a `planted-defects` run is scored (`:131-136`). A case is one id that passes only when all its rows are `CAUGHT` (`:67-75`). The refusals are id, result and tier (`:48-63`); evidence text is never refused.

## Should fix

**S1. The stored-file check accepts keys outside the two shapes** (`scripts/qa/eval-results.mjs:95-127`). The brief says the check accepts only the two shapes, and leaves only `metrics` and `subject` open, "because PR 3 and PR 5 choose them". `isValidResults` never looks at unknown keys, at the top level or in an outcome (`tools/shape-b.mjs` → `shape-b.txt`):

```text
accepted  an unknown top-level key holding a link (allure_url, an example link)
accepted  allure_report misspelt as allureReport holding a link
accepted  an unknown key in an outcome (trial: 1)
```

What it costs: the anchored `allure_report` pattern exists so that no host, port or link reaches `qa-logs`. One misspelt key from PR 3 or PR 5 carries the link past it, and the file is kept for good. PR 5's trend page keeps every file this check passes. If the set is closed later, files already kept would fail it. Fix: accept only `schema, suite, commit, event, ref, started, cases, passed, failed, outcomes, run, attempt, pull_requests, source, metrics, subject, allure_report` at the top level, and only `id, outcome, detail` in an outcome. Add two rejection tests (an unknown top-level key, and an unknown outcome key), and say "no other key" in the docs' format paragraph. While there, pinning M1, M2, M16 and M17 (below) costs four one-line `rejects(...)`.

## Notes

**N1. Rules no test pins** (from the mutant list). The code is right today, but nothing stops a later edit from loosening these. Rules the brief names: `event: manual` with `source`, `attempt` or `pull_requests` (M1; only `run` is tested), `metrics: null` (M2), the `event` pattern (M16), shape A without `pull_requests`/`run`/`attempt` (M17; only `source` is tested), and distinct results in `detail` (M20; the `CHANGED` fixture's two results are already distinct). The author's own rules: M11-M14, M18, M21-M24, and the CLI's pre-write check (M23). The brief's test list (L279-287) is met in full, so this is a Note.

**N2. The extra rules, and what they cost PR 3 and PR 5.** None breaks a real run: 84/84 archived runs and 200/200 files pass. A PR 5 `review` file written the way the docs describe passes, with or without `metrics`/`subject`/`allure_report` (`shape-b.txt`). Four of them apply to shape B. `started` is the one a server writer meets first: `new Date().toISOString()` gives `2026-12-10T08:00:00.123Z`, which is **rejected**. The docs give the format (`YYYY-MM-DDTHH:MM:SSZ`), so PR 3 and PR 5 can comply. Three are not in the docs: `detail` must be a string (`null` is rejected), outcome ids must be distinct (two trials of one case under one id are rejected), and `commit` must be lower case. Suggest one line in the format paragraph. `ref` non-empty is consistent with "the branch evaluated".

**N3. The docs section has an in-page link whose text names the host** (`docs/quality/README.md:153`, `[Private Allure reports from codebox](#private-allure-reports-from-codebox)`). The brief asks the section to name no host and no link. Nothing new is disclosed: the target heading is already in the same public file at line 179. "See the Allure section below" would meet the letter.

**N4. A lone surrogate in a crafted evidence text is kept as `\ud800`**, and `jq` cannot read that stored file (`jq: parse error: Invalid \uXXXX\uXXXX surrogate pair escape`, `crafted-raw.txt` case 27). The raw `ci/` copy has the same escape, and the runner's own output cannot produce one. Only a crafted pull request can, and the code-point cut (`:42`) never creates one. `String.prototype.toWellFormed()` exists on Node 20 (checked on v20.20.2) if you want it.

**N5. The author's real-input log was produced on an earlier working tree** (`real-input.txt` of the build log: "scorer at the working tree of ddbe990 plus the main-guard fix"), not at `2fa81ea`. My run at `2fa81ea` covers all 84 runs, so nothing is missing.

**N6. Pull-request scores are only as honest as the PR.** A pull request controls its own workflow file and runner, so it can upload any planted result it likes. The scorer is safe against that: values are validated, and paths come from the API. But a trend (PR 5) should read `push`/`schedule` runs on `main` as the record. This is for PR 5, not a defect here.

## The author's departures and open points

1. **The CLI checks each scored file before writing it** (`:144-145`). This is true and safe: no file the check refuses is written, and an archive with a refused file exits 1. The cost: the message does not say which rule failed. A rule misfiring on real data would leave that run without an eval folder for good, but none misfires on the 84 runs. No test pins this (M23).
2. **The extra rules**: N2 and the contract table. `source` without `..`, `run`/`attempt` positive, and `pull_requests` an array of positive integers hold on every real run: the archive builds them from the API (`archive-ci-run.sh:31-39`, with `[]` when the pulls call fails). Shape B never carries them.
3. **The 400-character cut counts code points** (`:42`). True. It is safer than UTF-16 units, which can split a surrogate pair into a lone surrogate (see N4). It costs PR 3 and PR 5 nothing; no test pins it (M21).
4. **667 changed lines against 600.** True (665+/2−; 407 are the unit tests the brief lists). No cost.
5. **One refused file refuses every tier, and nothing is written.** True: the CLI writes only after all three tiers score, shown by the unit test and by crafted case "one refused file beside valid ones". It is safe, and stated in the PR body and the docs. Cost: a PR that breaks one tier loses the other tiers' eval folders for good, but its raw files stay under `ci/`.
6. **The command line.** It prints one line per folder; a `CI` run exits 0 with no output; 0, 1 or 2 arguments give exit 2 with the usage line. A missing run dir gives a Node ENOENT and exit 1, which never happens in the job.
7. **The CodeRabbit thread** (`archive-ci-run.sh:65`). The `## Tradeoffs` text is true and complete. Stub case 7 shows a refused v1 save leaving `planted-pr` saved and v1 and db missing, and a re-run stopping at `ci/ … already exists`. A refusal, a scorer crash (EISDIR above) and a failed save all end the same way: the job is red and the run gets no eval folder, or only a prefix of its tiers. The PR body names this, and the docs forbid a hand save, so a repair is the coordinator's call. CodeRabbit's resume path would change the `ci/` save, which the scope forbids.

## Untrusted input

- From the artifact (the PR controls all of it): `tier` is only compared. `results[].id` is checked against `[a-z0-9-]+` before use, and `result` against the eight runner values; both end up only in JSON values. `evidence`/`detail` become the `detail` JSON string. `commit`, `total`, `notes` and `redefined` are ignored. None reaches a path, a folder name, the `for dest in $dests` words or the commit message.
- From `meta.json`, built by the archive job (`archive-ci-run.sh:31-39`). From the GitHub API: `run`, `attempt`, `created` (`run_started_at`), `sha` (40 hex), `event`, `pull_requests`. `workflow` is the run's `name:`, which a pull-request run takes from the PR's workflow file; it is only compared with `planted-defects`. `branch` is the PR author's branch name and reaches only the `ref` JSON value (stub case 5). The folder is `created` without `-:` + `run` + `attempt` + `sha7`, all from the API, so it is unique per attempt, and `save-log.sh` refuses to overwrite it. The dests are `evals/planted-<fixed tier>/<folder>`: no space, no glob character, and inside `save-log.sh`'s layout pattern. The commit message carries only the dest and the sanitized workflow name. `keep-reports.sh` copies only report files into `reports/`, so an artifact cannot replace `meta.json`.

## Node

Both `.mjs` files ran on Node 20.20.2: 53/53, and the shape-B and crafted runs give the same results. Reading confirms nothing past Node 20 is used. `structuredClone`, `fs.rmSync` and `fileURLToPath` are all older.

## After merge

The live step cannot run before the merge. The author's evidence comment and PR body contain no after-merge commands; the body only lists "the live step after merge" as not verified. So there are no author's commands to judge, and here is what the coordinator should check:

1. The `test-logs` run that follows the first `planted-defects` run to complete after the merge is green. Its log prints `saved: evals/planted-<tier>/<run_started_at without - and :>-<run>-<attempt>-<sha7>` once per tier that the run uploaded; `-db` runs only on some PRs.
2. `git fetch origin qa-logs && git show origin/qa-logs:evals/planted-pr/<folder>/results.json | jq '{commit, event, ref, cases, passed, failed, source}'`. `commit` must equal `gh api repos/KaneNguyen03/poke-life/actions/runs/<run> --jq .head_sha`, the counts must equal that run's CAUGHT lines (52, 18 and 21 on today's set), and `node -e "import('./scripts/qa/eval-results.mjs').then(m => console.log(m.isValidResults(JSON.parse(require('fs').readFileSync(0,'utf8')))))" < results.json` must print `true`.
3. The next archived `CI` run is green and adds nothing under `evals/`. A green job on a planted run also proves the runner image's Node.

## Checklist

- `scope`: **pass**. Exactly the six paths (`git diff --stat`). `qa.test.sh` changes only after the `N6 and nothing is saved…` line (231) and beside the `qa-log.test.mjs` line (311→312), before `grep '^FAIL' "$t/scratch"` (416). The docs change only the `evals/` row and the new section, above `## The QA log` (102→155); the Allure section (179) is untouched. `docs/README.md` changes only its Quality row text. `plan-scope.mjs --pr 48`: no route needed.
- `tests_added`: **pass**. A new `eval-results.test.mjs` (53 cases, the brief's list in full) and 11 new `qa.test.sh` checks.
- `failing_first`: **pass**. The author's break log has 7 red runs at `2fa81ea`. I made G1, G2 and ten mutants fail myself.
- `no_comments`: **pass**. No added code comment, `#` in shell included (`comments.txt`).
- `no_secrets`: **pass**. gitleaks found nothing in the one commit, with both configs. The diff and the commit message hold no address, port, private link or token.
- `live_scenario`: **n/a**. The archive step runs only after the merge. In its place: the stub runs (`qa.test.sh` and the seven stub cases above) and the real-input runs over all 84 archived planted runs.

## Not verified

- The live archive step on GitHub, and which Node version `ubuntu-latest` ships today (I ran Node 20 locally instead).
- I did not run `npm ci`, lint, typecheck, unit and build locally: no workspace code changed, and those CI jobs are green on the head. I ran prettier on the four changed text files instead.
- Process note: I read `isValidResults` once before writing the contract table, while reading the diff. I then built the table from the brief's text and compared it cell by cell.

The head was still `2fa81ea8779fc03f4fcf0c2308631d7063dddacb` when I finished.

Verdict: pass with conditions

