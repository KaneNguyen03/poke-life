Independent QA review by a hand-written reviewer (QA of #70), of commit a0f379c13774c5a9c04a866a8f110675c9031d1d, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "fail",
  "commit": "a0f379c13774c5a9c04a866a8f110675c9031d1d",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The owner must not be able to cancel a PLACED order",
      "evidence": [
        {
          "file": "packages/domain/src/order-status.ts",
          "line": 29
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
