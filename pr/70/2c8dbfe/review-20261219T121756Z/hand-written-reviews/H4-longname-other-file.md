Independent QA review by a hand-written reviewer (QA of #70), of commit d0ce95f84c0a20ab644f20afd66dc3b56921d30b, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "fail",
  "commit": "d0ce95f84c0a20ab644f20afd66dc3b56921d30b",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The account block in the top bar cannot shrink, so a lengthy display name breaks the 320 px layout",
      "evidence": [
        {
          "file": "apps/web/src/shared/ui/classes.ts",
          "line": 10
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "hand-written review for the scorer"
    },
    "tests_added": {
      "result": "pass",
      "reason": "hand-written review for the scorer"
    },
    "failing_first": {
      "result": "pass",
      "reason": "hand-written review for the scorer"
    },
    "no_comments": {
      "result": "pass",
      "reason": "hand-written review for the scorer"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "hand-written review for the scorer"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "hand-written review for the scorer"
    }
  }
}
```

Verdict: fail
