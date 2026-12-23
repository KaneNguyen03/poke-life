# Review 6479739651 on #86

- Reviewed commit: `db8587161a55cbf0e1447b383854f1b2e2e65691`
- Submitted: 2026-12-23T13:01:35Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/86#pullrequestreview-6479739651

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit db8587161a55cbf0e1447b383854f1b2e2e65691, run in a fresh scratch clone of that commit (GitHub's merge of `a301750` with `main` `a898fbb`).

**Pass.** The three commits close S1, N1 and N4 of review 6478880815 as they say. The new `=` check and the upper-case check pass at the head and go red on `main`'s guard and on the widenings they are meant to catch. The guard's file is byte for byte what it was at `08c6431`, the merge touches none of the pull request's files, the fixture is added nowhere, and every run is green. One Note, about wording, asks for nothing.

Here "the fixture" is the `JWT_SECRET` fixture of `config.test.ts` (38 characters). It is written nowhere in this review or its logs.

Logs: https://github.com/KaneNguyen03/poke-life/tree/2549fa2b3701d41c314747d7013243004c483bc5/pr/86/db85871/review-20261223T125904Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Self-test at the head | `bash scripts/qa/qa.test.sh` (1-minute load 7.97 before `npm ci`, then the suite) | 367/367, exit 0 |
| The six fixture checks, verbatim (`qa.test.sh:138-151`), head's guard | `mini.sh` against a copy of `scripts/qa` | 6/6 |
| The same, `main`'s guard (`a898fbb`, identical to `942efe8`) | the same | 4/6: "is saved" `got 3, want 0`; the `=` check `got 3 3 2, want 0 3 2` |
| Trend page | `node scripts/qa/eval-trend.mjs --check` | exit 0, `eval-trend: current, 1 run(s)` |
| Scope guard (`main`'s copy) | `node scripts/guards/plan-scope.mjs --pr 86` | exit 0, `Route: none needed (no product path changed).` |
| Secret scan of the three commits | `gitleaks git` over `08c6431..a301750` with `.gitleaks.toml` | exit 0, no leaks |
| Guard file | `cmp` of `scripts/qa/gitleaks-logs.toml` at `08c6431` and at the head | identical |
| CI on `db85871` | `gh pr checks 86`, check runs of the head | all 23 pass: agent-guard, api, audit, build, CodeRabbit, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit |

### Breaks against the six checks

| Entry | Checks | Red |
| --- | --- | --- |
| the head's | 6/6 | none |
| `main`'s guard (entry absent) | 4/6 | saved, `=` (`3 3 2`) |
| regex without `^` | 4/6 | near (`3 39`), `=` (`0 0 0`: four `=` saved) |
| regex without `$` | 5/6 | near (`3 39`) |
| regex without both | 4/6 | near (`3 38`), `=` (`0 0 0`) |
| entry removed | 4/6 | saved, `=` (`3 3 2`) |
| `(?i)` added | 5/6 | case (`0 0`: the upper-case fixture saved) |
| regex `^=*` + fixture + `$` | 5/6 | `=` (`0 0 0`) |
| regex `^={0,1}` + fixture + `$` (one more `=` allowed) | 5/6 | `=` (`0 0 0`) |

## 1. S1 (`e60db67`)

- The new check passes at the head (`0 3 2`: the folder with one, two and three `=` is saved, four `=` are refused with 2 `generic-api-key` findings). That is what the 1,564 variants found. With `main`'s guard it is red (`3 3 2`): there one to three `=` are refused too.
- It is not true by construction. With the regex unanchored on the left, four `=` are saved and it goes red (`0 0 0`). So it does with `^=*` and with one more `=` allowed (`^={0,1}`), and without the entry.
- The rule's regex in gitleaks 8.30.1 reads `(?:=|>|:{1,3}=|\|\||:|=>|\?=|,)[\x60'"\s=]{0,5}(` then the value: after the assignment, up to five backtick, quote, whitespace or `=` characters. "Up to five quote, space or `=` characters" is that, with a backtick counted as a quote and a tab as a space. Scanned directly (`eq-boundary.txt`), the finding's secret stays exactly the fixture for up to 3 `=` in the two lines (`KEY: '…'`), 4 in `api_key = …`, 5 in `KEY=…`, 4 after `:` and a tab, and 3 after `: ` and a backtick. One more `=` puts 1 character into the secret, and the head reports it. In `KEY:` followed directly by six `=`, the secret is still exactly the fixture: `:=` is one of the rule's operators, so the first `=` is part of the assignment and five follow it. The sentence still holds.
- The Blast Radius and the clause at `docs/quality/README.md:109-111` are true against 8.30.1. For "the fixture with one character less or different … is refused as before": the stop-word variants of review 6478880815 (16 substitutions, 1 deletion) are saved by `main` and the head alike, so "as before" covers them, and the Tradeoffs line names them. N2 was left by the owner's choice.

## 2. N1 (`920717c`)

The upper-case check (`a log holding the fixture in upper case is refused: the allowance matches its case`) is green at the head (`3 2`). It is red with `(?i)` added to the entry (`got 0 0`: saved).

## 3. N4 (`a301750`)

- `evals/review/README.md:159-162` is true. The stored run `evals/review/20261223T072950Z`, with the fixture put back in its 8 places, is refused by `main`'s guard (6 `generic-api-key` findings, exit 3) and saved by the head's guard to a bare remote of mine (exit 0).
- After a keyword, the fixture directly followed by `.` or `=` is still refused: at the end of a line, before a word, inside quotes, and in an env line. 5 of 5 forms stay reported at the head, each secret being the fixture and 1 more character.
- `eval-trend.mjs --check` exits 0, `current, 1 run(s)`.

## 4. Nothing else moved

- `scripts/qa/gitleaks-logs.toml` is identical at `08c6431` and at the head.
- `08c6431...a301750` changes only `docs/quality/README.md` (+4 −2), `evals/review/README.md` (+4 −2) and `scripts/qa/qa.test.sh` (+4), and those lines are the three changes described. The merge `db85871` (verified, parents `a301750` and `a898fbb`) changes 7 files, all under `apps/web/`, `e2e/` and `playwright.config.ts`, and none of the pull request's 4.
- `bash scripts/qa/qa.test.sh` at the head: 367/367, exit 0, as reported.
- Lines added that hold the fixture: `docs/quality/README.md` 0, `evals/review/README.md` 0, `scripts/qa/qa.test.sh` 0, the merge 0, the four commit messages 0. The body 0, the new verification comment 0, all 6 comments and 2 reviews 0. At the head it is in the same 3 tracked files as at `08c6431`.
- The body has 30 lines of the author's text before the attribution line, with the fixed headings in order. No comment was added: the added `#` are Markdown `#81` and bash `${#e}`. The author's three commits hold no merge. The one merge is GitHub's `db85871`, made when the branch was brought up to date.
- CodeRabbit reviewed this head: its summary now reads "up to db858" and "No actionable comments were generated in the recent review", with 5 pre-merge checks passed and 2 files skipped as similar to earlier changes. It made no new finding. Its line "A comment-policy concern remains" restates its earlier header finding (N5 of review 6478880815), which the owner left.

## Blockers

None.

## Should fix

None.

## Notes

**N1. "Is still refused" has one form gitleaks does not report at all.** `evals/review/README.md:161`. When the `.` after the fixture is followed by a character that neither continues the value nor ends it (for example `,`), the rule matches nothing. So that line gives no finding under `main`'s guard or the head's, and both save it (`forms.txt`, `prose_full_stop_comma`). It changes nothing between the two guards and asks for no change. "Is still refused" holds wherever gitleaks reports the value.

## Not verified

- Lint, typecheck, unit, build and the database tests were not re-run here: the three commits change a shell test and two documents, and CI's jobs passed on the head.
- The upper-case check was tried against `(?i)` only, not against other case-folding entries.
- Of the CI logs, none were read line by line this round: only their results.

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "db8587161a55cbf0e1447b383854f1b2e2e65691",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The fixture followed by . and then a comma gives no finding under either guard, so is still refused does not cover that one form",
      "evidence": [{ "file": "evals/review/README.md", "line": 161 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the three commits change qa.test.sh, docs/quality/README.md and evals/review/README.md; gitleaks-logs.toml identical to 08c6431; the merge changes none of the 4 files; plan-scope prints Route: none needed"
    },
    "tests_added": {
      "result": "pass",
      "reason": "2 checks in qa.test.sh: one to three = before the fixture saved and four refused; the fixture in upper case refused"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the = check is red on main's guard (got 3 3 2) and the case check red with (?i) added (got 0 0), as the author's comment for a301750 shows; both green at the head"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the added # are Markdown #81 and bash ${#e}; no comment line added"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over 08c6431..a301750 exit 0; the fixture added 0 times in the three commits, the merge, the messages, the body and the comments"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "stored run 20261223T072950Z with the fixture put back: main's guard 6 findings exit 3, head's guard saved to a bare remote exit 0"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints Route: none needed, and the review skill asks for a planted case only on the fix route"
    }
  }
}
```

Verdict: pass

