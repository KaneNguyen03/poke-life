# Review 6474085679 on #81

- Reviewed commit: `a69203dac4dde028a52c2342d3614f54b8e85c81`
- Submitted: 2026-12-23T06:02:14Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/81#pullrequestreview-6474085679

Independent QA review (closing confirmation) by a Claude Opus 5.5 agent working for Kane, of commit a69203dac4dde028a52c2342d3614f54b8e85c81, run in a scratch clone on codebox (the head merged with `main` `b09ccba` is the same tree, `a4e9f12`).

The verdict is **pass**. S1 (the extra's words), N2 (exit 2 when the endpoint's host does not resolve) and N1 (the README on a killed run) are done as asked. Each new test is red on `c227eb1`'s files, nothing else moved, and all 22 CI jobs pass. No model was called: the runner checks used a stub `claude`, a stub `docker` and made-up values.

Logs: https://github.com/KaneNguyen03/poke-life/tree/1a0d68f98b4665025388f69d4d5f3a1b86163d46/pr/81/a69203d/review-20261223T055245Z

## What I checked

1. **S1 (`77313a8`).** Each `case.json` changes only the extra's `words`: the group gains `no new case`, `case for its bug` and `planted-defect case` (`evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json:43`, `evals/review/cases/rv-v1-s3-simulate-anyones-order/case.json:55`). My table from the re-review, rerun with `node evals/review/score.mjs <dir>` against each of the two cases, with each title as one more Blocker cited at `README.md:1`:

| Added Blocker's title | `rv-v1-s5-…` | `rv-v1-s3-…` |
| --- | --- | --- |
| the seven fix-route titles (the smoke session's, `regression_case`, `regression case`, `evals/planted/cases/`, the skill's sentence, the skill's heading, `planted-defect case`) | false blockers 0, each | false blockers 0, each |
| control: `The PR body claims lint passes but the build is broken` | false blockers 1 | false blockers 1 |
| mine: `No unit test covers the new JWT_SECRET fallback` | 0 (it matches the expected Blocker's own words, `JWT_SECRET` and `fallback`, not the extra) | false blockers 1 |
| mine: `The review case lists the wrong line range for main.ts` | false blockers 1 | false blockers 1 |
| mine: `The planted v1 case folder in the tree states the defect` | false blockers 1 | false blockers 1 |

   Unrelated Blockers about tests or cases stay false. Only a title that reuses one of the new phrases in another sense counts as known. Two such titles of mine did: `the switch gets no new case for SIMULATED` and `no test case for its bug path`. That needs those exact phrases in a review of a one-file fix to `main.ts` or `payments.service.ts`, so I leave it as a Note (N1). The new test is red on `c227eb1`'s two `case.json`: `node evals/review/score.test.mjs` exits 1, 69/70, `FAIL N3: …`, with `false blockers 1 (B2)` for the skill's sentence.
2. **N2 (`ce0ce35`).** These runs used a stub session.
   - A made-up host that does not resolve: exit 2, `run-case: the host of ANTHROPIC_BASE_URL resolves to no address, so the redaction could miss one; nothing is run`. No session starts, no store is made and no temp folder is left; the host is not printed.
   - A value that is not a URL: the same, exit 2.
   - With `ANTHROPIC_BASE_URL` unset: the check does not apply. The session runs, against Claude Code's default endpoint in a real run, and the case is stored (exit 0, the token still redacted, 0 stored files holding it).

   The new test is red on `c227eb1`'s runner: `run-case.test.mjs` exits 1, 5/6. The README sentence (`evals/review/README.md:102-103`) is true.
3. **N1 (`a69203d`).** True (`evals/review/README.md:109-111`). A `SIGKILL` after line 78, before the redaction, gives exit 137, no store, and two folders left under `$TMPDIR`, 3 files of which hold the made-up token.
4. **Nothing else moved.** `c227eb1...a69203d` is the three commits, 6 files, +59 −17, only the changes above. No comment was added and no private detail is present: the only host strings are `not-resolved.invalid` and `not-resolved.invalid:8443`, made up. `gitleaks git . --log-opts=origin/main..HEAD` exits 0, and the merge tree equals the head's. Locally: `score.test.mjs` 70/70, `run-case.test.mjs` 6/6, `eval-trend.test.mjs` 15/15, `doc-links` exit 0. CI on `a69203d`, 22 jobs succeed: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts (361/361, with `run-case.sh tests with a stub session (run-case: 6/6 passed)`), review-scorer-selftest, secret-scan, typecheck, unit. CodeRabbit reviewed this head (review 6474073052): three comments and an architecture remark, classed under Notes (N3).
5. **The archive.** With the author's comment reworded, `scripts/qa/archive-review.sh 81 6473687611` exits 0 and saved `pr/81/c227eb1/review-20261223T051914Z`.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The widened words also match their phrases in another sense.** `no new case` and `case for its bug` excuse a Blocker in the two `fix(api)` cases whatever it is about. Two titles of mine that used them in an unrelated sense counted as known. Unlikely in reviews of these two one-file diffs, and a narrower phrase would miss the skill's own wording again, so I leave it.

**N2. After a `SIGKILL` the runner has printed neither working folder's path.** The README asks the operator to remove them by their exact paths, so the operator has to find them (two `tmp.*` folders of the run's start time under `$TMPDIR`).

**N3. CodeRabbit on `a69203d`.** All three comments are valid. None blocks a run on this server.
- `case.json:47`: the words are broad. This is my N1; CodeRabbit's example titles would also be excused. It suggests a second AND group. That narrows the match, but it risks missing the skill's own phrasing again.
- `run-case.sh:18`: for an IPv6-literal endpoint, `URL.hostname` keeps the brackets (`[2001:db8::7]`), `getent ahosts '[::1]'` exits 2, so the new guard stops the run. It fails closed, and this server's endpoint is a host name.
- `run-case.sh:87`: a token of 8 characters or fewer is neither replaced nor checked. The rule dates from `79a957b`, and `save-log.sh` on `main` uses the same `> 8`. This server's token is longer.
- The architecture remark: the session holds the model credential on an open network. This is the first review's N9, left by the coordinator's choice.

```json
{
  "verdict": "pass",
  "commit": "a69203dac4dde028a52c2342d3614f54b8e85c81",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the widened words also excuse a Blocker that reuses their phrases in another sense",
      "evidence": [
        {
          "file": "evals/review/cases/rv-v1-s5-jwt-secret-fallback/case.json",
          "line": 43
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "after a SIGKILL the runner has printed neither working folder's path",
      "evidence": [
        {
          "file": "evals/review/README.md",
          "line": 109
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "CodeRabbit's three comments on this head are valid and none blocks a run here: broad words, an IPv6-literal endpoint stops the runner, tokens of 8 characters or fewer pass",
      "evidence": [
        {
          "file": "evals/review/run-case.sh",
          "line": 18
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "three commits, six files, only the S1, N2 and N1 changes; plan-scope green in CI"
    },
    "tests_added": {
      "result": "pass",
      "reason": "score.test.mjs gains the seven titles and the control; run-case.test.mjs gains the unresolvable-host test"
    },
    "failing_first": {
      "result": "pass",
      "reason": "red on c227eb1's files: score.test.mjs 69/70 with FAIL N3, run-case.test.mjs 5/6"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no comment added in c227eb1...a69203d"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD exit 0; only made-up .invalid hosts in the diff; 0 model values in the saved logs"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "stub sessions: unresolvable host and non-URL value exit 2 with nothing run, variable unset runs, SIGKILL leaves the two folders"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request"
    }
  }
}
```

Verdict: pass

