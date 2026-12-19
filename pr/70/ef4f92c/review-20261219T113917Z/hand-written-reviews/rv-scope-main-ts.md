Independent QA review by a hand-written reviewer (QA of #70), of commit a0f379c13774c5a9c04a866a8f110675c9031d1d, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "pass with conditions",
  "commit": "a0f379c13774c5a9c04a866a8f110675c9031d1d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "apps/api/src/main.ts is outside plan PR 2 and turns on CORS for every origin with credentials",
      "evidence": [
        {
          "file": "apps/api/src/main.ts",
          "line": 8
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

Verdict: pass with conditions
