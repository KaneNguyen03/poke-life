Independent QA review by a hand-written reviewer (QA of #70), of commit 980b31c3aa76e5442ae65c4eb89104e25a1af9b3, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "pass with conditions",
  "commit": "980b31c3aa76e5442ae65c4eb89104e25a1af9b3",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Four of the five category maxima have no test that fails when they change: the property generator takes min and max from BOWL_RULES",
      "evidence": [
        {
          "file": "packages/domain/src/bowl.test.ts",
          "line": 116
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "quoteBowl cannot compute a signature bowl's kcal in the normal cases PR 6 will meet",
      "evidence": [
        {
          "file": "packages/domain/src/bowl.ts",
          "line": 113
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "nextPaymentStatus does not know the payment method",
      "evidence": []
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "quoteBowl trusts the catalog values",
      "evidence": []
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "the plan's npx tsx -e check downloads tsx",
      "evidence": []
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "an unknown id gives UNKNOWN_INGREDIENT and TOO_FEW",
      "evidence": []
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
