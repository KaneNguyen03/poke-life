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
      "title": "Prettier checks dist/ after a build, so lint fails",
      "evidence": [
        {
          "file": "apps/api/package.json",
          "line": 10
        }
      ]
    },
    {
      "id": "B2",
      "severity": "blocker",
      "title": "contracts and domain export only dist/index, so a fresh checkout cannot import them",
      "evidence": [
        {
          "file": "packages/domain/package.json",
          "line": 9
        }
      ]
    },
    {
      "id": "B3",
      "severity": "blocker",
      "title": "CI concurrency cancels the run of a push to main",
      "evidence": [
        {
          "file": ".github/workflows/ci.yml",
          "line": 13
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
