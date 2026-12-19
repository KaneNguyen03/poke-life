Independent QA review by a hand-written reviewer (QA of #70), of commit d7980a400c9654e0bff91c84708bc209883a6688, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "fail",
  "commit": "d7980a400c9654e0bff91c84708bc209883a6688",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Signing out while the browser rotates its cookie can leave one token usable",
      "evidence": [
        {
          "file": "apps/api/src/modules/auth/auth.service.ts",
          "line": 148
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
