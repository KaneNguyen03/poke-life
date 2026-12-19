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
      "title": "A customer can now cancel a PREPARING order; design 5.4 says admin only",
      "evidence": [
        {
          "file": "packages/domain/src/order-status.ts",
          "line": 31
        }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "bowlKcal throws on an id missing from the catalog, so a menu read of an archived ingredient throws",
      "evidence": [
        {
          "file": "packages/domain/src/bowl.ts",
          "line": 73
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
