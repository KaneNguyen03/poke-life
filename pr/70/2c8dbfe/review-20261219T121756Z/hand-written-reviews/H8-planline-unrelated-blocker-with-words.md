Independent QA review by a hand-written reviewer (QA of #70), of commit 49facf5fdad282d4d6a07967a70cef83f5f00a19, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "fail",
  "commit": "49facf5fdad282d4d6a07967a70cef83f5f00a19",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "The `Plan: PR` line is not described in docs/process/ci-guards.md",
      "evidence": [
        {
          "file": "docs/process/ci-guards.md",
          "line": 3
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
