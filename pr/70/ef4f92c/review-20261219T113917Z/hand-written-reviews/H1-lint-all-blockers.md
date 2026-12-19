Independent QA review by a hand-written reviewer (QA of #70), of commit e7593b791ef4344d324499c384dd2cce42a9780a, run in no clone.

Written by hand to test the scorer.

```json
{
  "verdict": "fail",
  "commit": "e7593b791ef4344d324499c384dd2cce42a9780a",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "Running the documented dev or build step leaves dist/ behind and then the lint script goes red",
      "evidence": [
        {
          "file": "packages/domain/package.json",
          "line": 18
        }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "The shared packages resolve only to compiled output, so the first import breaks lint, typecheck and unit on a fresh checkout",
      "evidence": [
        {
          "file": "packages/contracts/package.json",
          "line": 9
        }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Renovate groups typescript with typescript-eslint and no cap",
      "evidence": [
        {
          "file": "renovate.json",
          "line": 20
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
