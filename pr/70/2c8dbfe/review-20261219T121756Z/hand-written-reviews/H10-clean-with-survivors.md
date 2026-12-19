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
      "title": "No test pins that an unavailable ingredient is still counted in its category and still has its portions checked (mutants M13, M14 survive 191/191)",
      "evidence": [
        {
          "file": "packages/domain/src/bowl.ts",
          "line": 110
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
