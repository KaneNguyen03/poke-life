Independent QA review by a hand-written reviewer (QA of #70), of commit f7c209de263d8d1e2471d008784f9239e1c26acd, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "fail",
  "commit": "f7c209de263d8d1e2471d008784f9239e1c26acd",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The lookup no longer filters by user",
      "evidence": [
        {
          "command": "git show HEAD --stat",
          "output": "apps/api/src/modules/payments/payments.service.ts: where: { orderId } lets any signed-in user simulate someone else's payment"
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
