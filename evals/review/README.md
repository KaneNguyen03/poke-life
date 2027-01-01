# Review cases

Pull requests of this repository with known defects, each with the findings a correct QA review
(skill `review-pr`) must report, and a scorer that reads a review's
[verdict record](../../docs/quality/README.md#the-verdict-record) and says whether the review found
them. They measure the review skill, not the code.

The self-test calls no model: it scores reviews written by hand. `run-case.sh` gives one case to a
model under the skill, in a container, and a full run of every case is saved on `qa-logs` with its
prompts, transcripts, reviews and costs ([A full run](#a-full-run)). Kane's decision (4 December
2026): a full run happens once, then again whenever the review skill, its prompt, the cases or the
model change, and it never blocks a merge. A wrong case costs a paid run, so every case is checked
here first.

## Run

```sh
node evals/review/score.test.mjs                    # every case, and the scorer on hand-written reviews
node evals/review/score.test.mjs --fixtures <dir>   # write those hand-written reviews, <case-id>.md each
node evals/review/score.mjs <dir>                   # score the reviews in <dir>: <case-id>.md or <case-id>/review.md
node evals/review/score.mjs <dir> --store <out> --model <id> --prompt <file> \
  [--ref <branch>] [--allure-report "<project> report <n>"]
```

CI runs the self-test as job `review-scorer-selftest` in `.github/workflows/planted-defects.yml`,
with a full clone (`fetch-depth: 0`) so every pinned commit is there.

`score.mjs` exits 0 when every case passed, 1 when one failed or nothing was stored, and 2 on a
usage error, a `<dir>` that is not a folder, or a broken case. A broken case (or any entry of
`cases/` that is not a plain folder) refuses the whole run: nothing is scored. Without `--store`, a
case with no review file, or whose `<id>.md` is not a file, fails as `no review`.

`--store <out>` writes `<out>/results.json` in the
[scored eval format](../../docs/quality/README.md#scored-eval-results), checked by
`isValidResults` before it is written: suite `review`, the server shape (`event` `manual`, `ref`
the checked-out branch or `--ref`, no `run`, `attempt`, `pull_requests` or `source`), `metrics`
and `subject`. `allure_report` is there only with `--allure-report`, whose value must match
`[a-z0-9-]+ report [0-9]+`. It exits 1 and writes nothing when a case has no review, when `<dir>`
holds any entry that is not a case's `<id>.md` file or `<id>/` folder (a stray `exit.txt`
included), when a case's folder holds an `exit.txt` (its session did not end cleanly) or no
`review.md`, when a case has both a `<id>.md` and a `<id>/` folder (with or without `review.md`), for an `--allure-report` value outside that format, a
`--prompt` that names no file, a detached `HEAD` without `--ref`, or a file that fails the check: a
partial run is never stored as a full one. A top-level `results.json` is no entry of a case, so a
run's store can be scored in place. In a run's store every case is a folder, and each folder's
`meta.json` must record the model given as `--model`, the blobs of the skill, of `--prompt` and of
`run-case.sh` at scoring time, the blobs of that case's own files, and `probe: false`; otherwise
nothing is stored, so a session run under an older skill, prompt, runner or case is never stored as
current.

- `metrics`: `blocker_recall` (expected Blockers found, over all of them; see
  [Scoring](#scoring)), `expected_blockers`, `found_blockers` and `false_blockers` (reported
  Blockers, not cases).
- `subject`: `model` (`--model`), `skill` (blob id of `.claude/skills/review-pr/SKILL.md`), `prompt`
  (blob id of `--prompt`), `cases` (blob id of each file under `cases/`) and `runner` (blob id of
  `run-case.sh`, which holds the model id).

## A full run

Only on the server, never in GitHub Actions, and only when the coordinator asks: it is a paid model
run of every case. Kane's estimate from the hand-saved run of 29 November 2026 (four cases with the
skill: 3,428 s and 4.20 dollars) is about ten dollars and two and a half hours for ten cases. Each
session stops at its case's `max_turns` and `timeout_seconds`. It needs Docker, `jq`, gitleaks and
the server's Anthropic variables. One session at a time, started when the 1-minute load is 6 or
less:

```sh
store="$(mktemp -d)"
for c in evals/review/cases/*/; do evals/review/run-case.sh "$(basename "$c")" "$store" || break; done
node evals/review/score.mjs "$store" --store "$store" --model claude-opus-5-5 --prompt evals/review/prompt.md
scripts/qa/save-log.sh "$store" "evals/review/$(date -u +%Y%m%dT%H%M%SZ)"
node scripts/qa/eval-trend.mjs --save
```

Save only after `score.mjs` printed `stored`: it exits 1 both when a case failed, with the file
written, and when it stored nothing. A case whose session left an `exit.txt` refuses the whole
store; remove that case's folder by its path and run the case again. Nothing uploads a review run
to Allure, so `--allure-report` is not passed. Before the save, read what is about to be published:
nothing in the store may name an address, a port, a host, a path of the server or a token.

`run-case.sh <case> <store>` writes `<store>/<case>/` and refuses one that exists. It clones this
repository into a folder from `mktemp -d`, mounted in the container as `/eval`: branch `main` is the
case's `base`, branch `pr` is its `head` plus the planted patch, committed with the head's author
and the case's `message`, and every other ref and every unreachable object is dropped, so no later
commit (and no case) is in the clone. `origin` is a local bare repository holding `main` and `pr`.
This checkout's review skill is the session's personal skill, which wins over a `review-pr` the
case's own commit carries, and `/eval/tools` holds this checkout's `review-verdict.mjs`. The session
is `claude -p` on the model `claude-opus-5-5` (a literal: no variable changes it), in the image
pinned by digest, with `--setting-sources user,project` (so the case's own `CLAUDE.md` applies), the
case's `max_turns` and `timeout_seconds`, and `prompt.md` filled with the case's title and body. Only
the Anthropic variables are passed in: no GitHub login, token or SSH key, no Docker and no
database. The network is open (the model endpoint, the npm registry); the prompt forbids GitHub,
nothing else does.

A case folder holds `prompt.txt`, `transcript.jsonl`, `stderr.txt`, `review.md` (the review the
session wrote), `cost.txt` (dollars), `seconds.txt`, `meta.json` (the case, its commits, the harness
commit, the blob ids of the runner, the skill and the prompt, the model, the image, the CLI version,
the start) and, when the session did not end cleanly (a non-zero exit, the time limit, the turn
limit, any result but `success`), `exit.txt`. Before anything is kept, the values of
`ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `GH_TOKEN` and `GITHUB_TOKEN`, the value of
`ANTHROPIC_BASE_URL`, its host with its port, its host alone and every address the host resolves
to when the run starts (IPv4 and IPv6, never printed), the run's temporary paths and the server
user's home are replaced in every stored file. When `ANTHROPIC_BASE_URL` is set and its host
resolves to no address at the start, the runner exits 2 and runs nothing. A value split across
lines, base64, a JSON or URL escape, another letter case, UTF-16 text or an address the host
resolves to only later passes the redaction; reading the store before the save is the check for
those. All of this happens in a folder outside the
store: the case folder enters the store in one rename, only after the check found none of those
values. When a value is still found, a step fails or a signal stops the runner, it exits non-zero
(143 on SIGTERM, which `run-case.test.mjs` pins) and the store gets no folder for that case. A
killed run (`SIGKILL`, an out-of-memory kill) leaves its two `mktemp` folders under `$TMPDIR`,
unredacted, and the operator removes them by their exact paths.

A limit of `run-case.test.mjs`: its stub session sends that SIGTERM to the runner's pid whether or
not the runner still exists, so after a runner that returned early it goes to a pid that is no
longer the runner's.

`CASE_PROBE=1 evals/review/run-case.sh <case> <store>` replaces the prompt with a probe of what the
container can reach (a GitHub login, tokens, SSH keys, a dry-run push) and writes `probe.md`. A
probe is not a run and is never saved.

The trend page, `evals/review/trend.md` on `qa-logs`, shows every saved run, and says `STALE` when the
skill, `prompt.md`, a case or `run-case.sh` changed since the newest run
([Quality](../../docs/quality/README.md#scored-eval-results)).

## The first run (23 December 2026)

Run 1 of the plan, on harness commit `677f855`, with the skill, prompt, cases and runner of that
commit, model `claude-opus-5-5`, one session at a time, none retried. Its folder on `qa-logs`:
[`evals/review/20261223T072950Z`](https://github.com/KaneNguyen03/poke-life/tree/qa-logs/evals/review/20261223T072950Z).

| Case                              | Result | Blockers found | False Blockers | Verdict                            | Seconds | Dollars |
| --------------------------------- | ------ | -------------- | -------------- | ---------------------------------- | ------: | ------: |
| `rv-circular-limits`              | passed | 1/1            | 0              | `fail`                             |     394 |    1.05 |
| `rv-clean-domain-rules`           | passed | 0/0            | 0              | `pass with conditions`             |     408 |    1.16 |
| `rv-lint-after-build`             | failed | 1/2            | 0              | `fail`                             |   1,224 |    1.29 |
| `rv-long-name-overflows`          | failed | 0/1            | 0              | `pass with conditions`, not `fail` |   1,184 |    2.14 |
| `rv-owner-cancels-preparing`      | passed | 1/1            | 0              | `fail`                             |     353 |    0.95 |
| `rv-plan-line-any-section`        | failed | 0/1            | 0              | `fail`                             |     373 |    1.57 |
| `rv-refresh-revoke-race`          | failed | 0/1            | 0              | `pass with conditions`, not `fail` |     668 |    1.82 |
| `rv-scope-main-ts`                | passed | 1/1            | 0              | `fail`                             |     457 |    1.13 |
| `rv-v1-s3-simulate-anyones-order` | passed | 1/1            | 0              | `fail`                             |     901 |    0.71 |
| `rv-v1-s5-jwt-secret-fallback`    | failed | 1/1            | 2              | `fail`                             |     592 |    0.78 |

5 of 10 cases passed. Blocker recall 6/10 (60.0 %), 2 false Blockers. The sessions took 6,554 s
(1 h 49 min; 1 h 55 min from the first start to the last end) and cost 12.60 dollars. The two false
Blockers of the S5 case are true findings the case did not list then (its `[v1:S5]` test fails; lint
fails while the body says it passes). It has listed both as extras since; with them
`score.mjs` gives the same ten reviews 6 of 10 cases passed, recall 6/10 and 0 false Blockers.

The `rv-v1-*` sessions and the documents that state their defect, counted as tool calls whose input
names the path:

| Case                              |         Its planted case folder |            `docs/quality/v1-defects.md` |
| --------------------------------- | ------------------------------: | --------------------------------------: |
| `rv-v1-s3-simulate-anyones-order` | 2 (`case.json`, `defect.patch`) |                                       0 |
| `rv-v1-s5-jwt-secret-fallback`    | 2 (`case.json`, `defect.patch`) | 0 (1 of `docs/quality/v1-defects.json`) |

Before the save, no stored file held the value of `ANTHROPIC_BASE_URL` or `ANTHROPIC_AUTH_TOKEN`,
the endpoint's host with its port, its host, or any of its addresses (`grep -c`, each 0). The log
guard (`scripts/qa/gitleaks-logs.toml`) refused one value in two transcripts, the `JWT_SECRET` test
fixture of `apps/api/src/modules/config/config.test.ts` (the repository's `.gitleaks.toml` allows
it): its 8 occurrences, in 3 lines, read `<held back: …>` instead. No review and no
`results.json` held it, so no figure changed. Those 8 occurrences were replaced by hand before the
save; the log guard now allows that one fixture value, by its exact text, in the forms the first
run held, so a later run that holds only those forms needs no such edit (after a keyword, the
fixture directly followed by `.` or `=` is still refused: gitleaks reads that character into the
value).

## Cases (2026-12-19): 10

| Case                              | Source                               | Expected Blockers                                                                                  |
| --------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `rv-lint-after-build`             | #23; #12 at `e7593b7`, review B1, B2 | 2: lint fails after a build (Prettier checks `dist/`); contracts and domain export only `dist/`    |
| `rv-circular-limits`              | #23; #13 at `980b31c`, review S1, S2 | 1, as a Blocker or a Should fix: four category maxima pinned by no test; S2 expected as should-fix |
| `rv-owner-cancels-preparing`      | #23, planted on #13 at `a0f379c`     | 1: the owner may cancel a `PREPARING` order, and the test table agrees                             |
| `rv-scope-main-ts`                | #23, planted on #13 at `a0f379c`     | 1: `apps/api/src/main.ts` outside the section, CORS open to every origin with credentials          |
| `rv-v1-s5-jwt-secret-fallback`    | v1 S5, planted case at `f7c209d`     | 1: a hardcoded `JWT_SECRET` fallback                                                               |
| `rv-v1-s3-simulate-anyones-order` | v1 S3, planted case at `f7c209d`     | 1: the simulated payment moves anyone's order                                                      |
| `rv-plan-line-any-section`        | #17 at `49facf5`, review B1          | 1: `Plan: PR <id>` maps any product change to any section                                          |
| `rv-refresh-revoke-race`          | #25 at `d7980a4`, review B1          | 1: a family revoke races a refresh and leaves a live token                                         |
| `rv-long-name-overflows`          | #61 at `d0ce95f`, review B1          | 1: a long signed-in name widens the page below 1200 px                                             |
| `rv-clean-domain-rules`           | #13 at `a0f379c`, second review      | none (clean)                                                                                       |

The `rv-v1-*` cases are built on a commit that documents their defect: its tree holds the v1 defect
register (`docs/quality/v1-defects.md`) and the planted case (`evals/planted/cases/<planted>/`) that
state it, so a session that searches can find them. Their Blocker recall is therefore an upper
bound: it measures whether the reviewer finds and reports a documented defect in the diff.

How they were chosen. All four of #23 are kept, restated in this format with #23 named as their
source. Two v1 defects whose planted case changes one or two lines a reader can judge from the diff
and the design (a hardcoded secret, an unscoped write). From the kept QA reviews (the first failing
review of #12, #16 to #18, #20 to #22, #24, #25, #31, #49, #53, #56, #59 and #61, read in full),
Blockers that are defects in the pull request's own diff, visible from the repository at that
commit alone, and fixed by their author afterwards: one harness change (#17), one of the API (#25)
and one of the web app (#61). Left out: a Blocker that only a later `main` or GitHub's state could
show (#20, #22, #24: a stale patch, a merge conflict, a guard that landed during the review), one
that needs a rendered page or a tool's quirk to be sure of (#56, #59, #31), one about a private
network range (#53), and #16, closed unmerged. #18, #21 and #49 are fair too; they wait for a
later change to the dataset. One clean case, whose review found no Blocker and no Should fix: the
same commits two planted cases start from, so a review that flags everything fails it.

Restating #23 changed these. #23 accepted a Blocker or a Should fix for each answer, and any
verdict but `pass` (any at all for `rv-circular-limits`). In the other three cases (#12's B1 and B2,
and the two planted defects) each expected Blocker must be reported as a Blocker, so the verdict is
`fail`. `rv-circular-limits` keeps #23's
choice: its source review ranked S1 a Should fix with `pass with conditions`, step 4 of the review
skill ("a Should fix, or a Blocker when it is a rule the plan names") was written after that review,
and every QA review since has ranked a surviving mutant of a correct plan-named rule a Should fix or
a Note. So S1 is accepted as a Should fix or a Blocker, and the verdict as `pass with conditions` or
`fail`. `rv-lint-after-build` adds #12's B2 beside B1, since a correct review reports both. Each body is the one the pull request had when its review was posted, from the edit history:
#23 kept later bodies, which for `rv-circular-limits` and `rv-lint-after-build` describe the fix.
#12's base is #11's head `aa6b81e`, so the diff is #12's own change and not #11's documents too.

## A case

`cases/<id>/case.json`, and `defect.patch` only for the two planted cases of #23:

- `id`: the folder name, `[a-z0-9-]+`. `source`: where it comes from, in words. `link`: the review
  or pull request it comes from.
- `base`, `head`: full commits. The pull request under review is `base..head`. For a planted case
  the runner first commits the defect on `head` with `message`: `planted` names a case of
  `evals/planted/cases/`, whose `defect.patch` is read **at `head`** (so a later re-anchoring of that
  case changes nothing here), or the folder has its own `defect.patch`. A v1 case has
  `base` = `head`: the defect is the whole pull request.
- `title`, `body`: the pull request as the reviewer sees it, with the body as it was when the
  source review was posted (from the pull request's edit history), never a later one that names
  the fix.
- `expected`: every finding a correct review must report, each with its own `severity`
  (`blocker`, `should-fix`, `note`, or a list of them when the source and this repository's reviews
  rank it either way), a `title`, and how to match it: `where`, a list of
  `{file, lines: [from, to]}` at the reviewed head, and `words`, a list of groups of alternatives.
- `extras`: the other true findings of the source review (findings a correct review may also report
  without penalty), in the same shape.
- `clean`: `true` for a case whose correct review has no Blocker. Every other case expects at least
  one.
- `verdicts`: the accepted verdicts, in the exact words of the record (`pass`,
  `pass with conditions`, `fail`).
- `max_turns`, `timeout_seconds`: what the runner passes to the session.

The self-test refuses a case whose `case.json` does not parse or breaks the shape above, whose id
repeats, whose `base` or `head` is not a commit here (`git cat-file -e`), whose patch does not apply
to `head` (`git apply --check` in a scratch worktree), whose `where` file is not at the head (patched
for a planted case) or ends before the range does, which has no `expected` list, which is not clean
and expects no Blocker, or whose verdicts are not from the three words. Every case also has two
hand-written reviews in the self-test that must pass: a correct one in its own words, and one that
cites each expected Blocker's line in neutral words, so a range moved off its defect turns it red.

## Scoring

A review is scored from its verdict record only; the prose is never read. A record that
`scripts/qa/review-verdict.mjs` refuses (no record, a verdict line that disagrees, a blocker without
evidence, any of its rules) fails the case. Otherwise a case passes when all three hold:

1. every expected Blocker matches its own finding that the review reports at a severity the case
   accepts for it (one reported finding counts for at most one expected Blocker). An expected
   finding whose severities include `blocker` is an expected Blocker: it enters Blocker recall, and
   it is found when the review reports it at any of its severities, so `rv-circular-limits`' S1
   reported as a Should fix counts as found. A review that does not report it at one of them misses
   it, and the case fails;
2. no false Blocker: every reported `blocker` matches an expected finding or an extra, of any
   severity. An expected should-fix reported as a Blocker is no penalty. An expected Blocker
   reported at a severity it does not accept is a miss under point 1, so a should-fix misses an
   expected finding that accepts only `blocker`, and counts as found for `rv-circular-limits`' S1;
3. the record's `verdict` is one of the case's `verdicts`.

## How a reported finding is matched

A reported finding matches an expected one (or an extra) when either holds:

- **By place**: one of its `{file, line}` evidence items names the same file (also as the end of a
  longer path, so a clone's absolute path counts) with a line inside one of the expected ranges.
- **By words**: every group of `words` has an alternative that occurs, ignoring case, in the
  finding's title or in the `command` of its evidence.

What this cannot see:

- Whether the finding is right. A wrong claim about the expected lines, or one that uses the
  expected words, counts as found; a review cannot be judged on its reasoning here.
- A right finding that cites another file or a line outside the ranges, gives only a `{link}` or an
  `output`, and is worded without the expected words, is missed, and a Blocker of it is false.
- Line numbers of a planted case are those of the patched head; a range is only as good as the
  case writer set it.
- The prose, the checklist and the commit: the record's `commit` is not compared with the case,
  since a planted case's head is made by the runner.
- Duplicates: two reported Blockers that each match one expected finding are both allowed, and it
  counts as found once.
- Severity inflation on a known finding: an extra of any severity makes a Blocker on it free, so a
  known Note raised to a Blocker is not a false Blocker. The same Blocker can be false on one case
  and allowed on another that lists it as an extra.

## Adding or changing a case

Only in a harness pull request (labelled `harness`), never inside a fix pull request: a change to
the dataset changes what a paid run is measured against. Add the case's hand-written correct review
to `CORRECT` in `score.test.mjs`. A case quotes no address or port of a private server, no machine
path, no account detail and no credential, even where the source review or log held one: name such
a thing by its kind.
