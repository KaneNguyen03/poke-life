# Review 6507878130 on #103

- Reviewed commit: `12107195421c349ba801b2ed3899338cff95f1cd`
- Submitted: 2026-12-25T13:04:11Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/103#pullrequestreview-6507878130

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 12107195421c349ba801b2ed3899338cff95f1cd, run in a scratch clone of that head (it holds `main` `0a62b9f0`) on a shared two-core Linux host.

**Verdict: pass.** The clause at `evals/planted/README.md:105` now reads as the words of review 6507581411 S1, word for word. Nothing else in the sentence or the tree moved: the commit inserts those words and changes nothing else. This head is fit to merge.

For everything else my three reviews (6506944122, 6507267305, 6507581411) stand. The 14 case files and `infra/test/deploy.test.mjs` are unchanged, and so are the runs behind them. No run was needed this round.

## What I read and ran

| Item | What | Result |
| --- | --- | --- |
| 1. Only this moved | `git diff --stat 5deb2376 12107195`; `git diff 5deb2376 12107195 \| grep -c '^@@'`; `git diff 5deb2376 12107195 -- evals/planted/cases \| wc -c` | `evals/planted/README.md \| 6 ++++--`; 1 hunk; `0`. One commit, parent `5deb2376`, by the author |
| 2. The clause is my words | `git diff --word-diff=plain 5deb2376 12107195`; a whitespace-normalised comparison of the two READMEs | the word diff has no removed words; its one insertion is the words "any regular-expression character in it other than `.` escaped (the seven's titles have none; `local-*` at `infra/test/deploy.test.mjs:294` would need `local-\*`),", between "the pattern holds the test's title as it is," and "and `catches` holds it with its regular-expression characters escaped". The head's README equals the old one with exactly that insertion (`True`). The rest of the sentence, on Node's matching, the anchoring of `:408` and `:444`, and "Each of the seven cases here runs one test", is unchanged |
| 3. The body | the PR's edit history (GraphQL `userContentEdits`): the body at 12:21:01, which I read at `5deb2376`, against the body now | one line changed: "Verification" gains "; the second confirmation's, at `12107195`, in [this one](…#issuecomment-8066857324)"; and a trailing blank line. Nothing else |
| 4. CI on `12107195` | `gh pr checks 103`; the `planted-defects` job (160101178298, run 51787577021) | all 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`; `publish` skipped; `CodeRabbit` pass. `planted-defects`: `planted defects (pr): 82/82 caught, 0 problems, 433 s`, each of the seven `CAUGHT` |
| 4. CodeRabbit | review 6507866127 on `12107195`, inline comment 5055165824 at `README.md:106` | one finding, "Escape periods in test-name patterns": an unescaped `.` matches any character, so a pattern can select a second test whose title differs only there. True of regular expressions. It holds the head for nothing in this round's bar, and none of the file's titles is affected: at `5deb2376`, each of the 42 titles of `infra/test/deploy.test.mjs`, used as it is, selected no title but itself, except `:294` (now escaped by the clause) and the two prefix titles the README names (my review 6507581411, `item2-titles.txt`); the test file has not changed since. A limit: L3 |
| Guards, hygiene | `plan-scope.mjs --pr 103`; `pr-title.mjs`; `doc-links.mjs --list`; `gitleaks git . --log-opts="origin/main..HEAD"`; `git diff 5deb2376 12107195 \| grep -E '^\+.*(//\|/\*\|#)'` | `Route: none needed (no product path changed).`; ok; exit 0; no leaks; no hit; only `.env.example` tracked |

## Left

- **L1 (N2 of review 6506944122).** `catches` names the test, not its assertion. A failure of that test in the patched run alone (an `until` that ran out, a `kill ESRCH`) reads `CAUGHT`. In 210 patched runs every failure was the break's own assertion.
- **L2 (N4).** `p88-deploy-traps-after-migration`'s patch holds the pull line as inner context. An edit of that line makes it `STALE`, and the runner names the command that regenerates it.
- **L3 (CodeRabbit 5055165824).** The recipe leaves `.` unescaped in a pattern, where it matches any character. No title of `infra/test/deploy.test.mjs` today is selected by another's pattern that way. A later test whose title differs from another only where that one has a `.` would be run by both cases' checks.

## Not verified

- Nothing was run this round. The three titles that matter were run at `5deb2376`, and no file but the README moved.

Logs: [qa-logs `pr/103/1210719/review-20261225T130327Z`](https://github.com/KaneNguyen03/poke-life/tree/0639845750ced331053b422d7623db3b0298183e/pr/103/1210719/review-20261225T130327Z) (paths masked; `README.txt` lists the files).

```json
{
  "verdict": "pass",
  "commit": "12107195421c349ba801b2ed3899338cff95f1cd",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "Left: catches names the test, not its assertion (N2 of review 6506944122)",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Left: the T7 patch goes STALE when the pull line changes (N4 of review 6506944122)",
      "evidence": [
        {
          "file": "evals/planted/cases/p88-deploy-traps-after-migration/defect.patch",
          "line": 13
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Left: the recipe leaves . unescaped in a pattern (CodeRabbit 5055165824); no title of the file is affected today",
      "evidence": [
        {
          "file": "evals/planted/README.md",
          "line": 105
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "this round changes evals/planted/README.md only, one hunk; the case files are unchanged; plan-scope --pr 103: Route: none needed"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed: case definitions and the README"
    },
    "failing_first": {
      "result": "n/a",
      "reason": "no test added; the case files are as at ff4a0627, where each failed its named test 30 of 30 with its patch and passed 30 of 30 without"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the round's added lines hold no //, /* or #"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: no leaks; only .env.example tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "review 6506944122 item 3 stands: the 14 case files and the deploy test are unchanged"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "not a fix pull request: plan-scope prints Route: none needed"
    }
  }
}
```

Verdict: pass

