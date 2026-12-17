# Review 6397524006 on #64

- Reviewed commit: `6adde19032375689e5e2e54f14546464d5b33879`
- Submitted: 2026-12-17T18:22:20Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/64#pullrequestreview-6397524006

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 6adde19032375689e5e2e54f14546464d5b33879, run in a fresh scratch clone of that head merged with `main` 505f810, on the shared build host.

**Pass.** The one new commit is the exact revert of the label rule, and the body's limits are now all true and complete as far as I can show. The probe behaves as it did on `064bdbe`, minus the false alarms my S1 named; every gate is green, so this head is fit to merge.

Logs: [pr/64/6adde19/review-20261217T181806Z](https://github.com/KaneNguyen03/poke-life/tree/2901d2858c9ec3e0984ecae974882bf998984db3/pr/64/6adde19/review-20261217T181806Z) on `qa-logs`.

## The revert

- `git diff 064bdbe 6adde19 --stat`: `e2e/header.spec.ts | 3 ---`, one file, no other change.
- Its three removed lines are, line for line, the three lines `463da4a` added (a Python comparison of the two diffs gives `True`).
- `064bdbe`'s `e2e/header.spec.ts` with `463da4a`'s patch reversed (`patch -R`) is byte-identical to the head's (`cmp`).
- `textBox` is still used, by the wordmark's overlap measure (line 101), so nothing is left dead.
- `main` is still `505f810`, the merge into my clone was a no-op, and against `main` the PR still changes the same seven files (+150 −35).

## The probe at the head

The mutant set was run once on the head: `npm run build -w @poke-life/web` with each change, then `npx playwright test e2e/header.spec.ts`, then reverted.

| Result | Cases |
| --- | --- |
| exit 0, 2 passed | head; **N2a, N2b, N2c, N2d** (icon-only Sign in and Sign out with `sr-only` labels, `sr-only` text in the cart, the name as a truncated link: the false alarms of my S1 are gone); A7b, A6, P4, P5, P6, P7 |
| exit 1, as on `064bdbe` | A12a, A12c ("en cut off", "vi cut off", 18 cells each); A12b; A2 ("Poke Life covered by div" 18, "Cart0 covered by div" 6); M38 ("Poke Life covered by Cart0" and the overlaps); M39, M40, M41; M43 (the same cells and counts as on `064bdbe`: vi 360 px and "Orders" at en 390 px included, nothing at en 320 or 360 px); M44 (1 failed, 1 passed); P1, P2a, P2b |
| the named limits | V1 (a label cut vertically inside its own box): exit 0. A3 (the cart's label cut across inside its own box): exit 1 only through "0 past the edge" in 10 of 18 cells. L1 (an opaque `pointer-events: none` cover over the cart): exit 0. L2 (the bowl mark `svg` moved off the page): exit 0 |

(A first pass of this set failed at server start in every row, because I had not built the API; I discarded it, ran `npm run build`, and ran the set again. Both logs are kept.)

## The body

39 lines, the six fixed headings in order, and the attribution line. `## Scope` names the seven files in backticks.

`## Tradeoffs` now names, under "What the header probe cannot see":
- a corner-only cut, and points outside the viewport;
- a control with no box, or one that `checkVisibility` calls hidden;
- "Of the elements that are not links or buttons, only a `span` (the badge, the name) is measured, by its box; an `svg`, `img`, `input`, `select` or `div` in the header is not measured at all". That is true of the code: line 23 selects `a, button, span`, and L2 passes;
- "a label cut inside its own control, on either axis" (V1, A3);
- "a cover the browser does not hit (an element with `pointer-events: none` drawn over a control)" (L1);
- any browser but Chromium;
- that a cut whose missed points land on a sibling reads "covered by" (M38).

Each of these is true by my runs, and I know of no limit of the probe that it leaves out. The probe line under `## What changed` no longer claims the label rule.

## What I ran at this head

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Build | `npm run build` | exit 0 |
| Database | `npm run db:reset` | exit 0 |
| e2e, whole suite | `npx --no-install playwright test` | exit 0, 14 passed (both header cases among them) |
| Header spec | the mutant set's `head` row | exit 0, 2 passed |
| Scope | `node scripts/guards/plan-scope.mjs --pr 64` | exit 0, "Route: fix between plan PRs. 7 changed." |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD" --redact` | exit 0, 13 commits, no leaks |
| CI | `gh pr checks 64` and each run's `head_sha` | every job green on `6adde19`: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit |

The rest of my third review rests on `064bdbe`: lint, typecheck, unit tests, lint after the build, the integration tests, the guards' self-test, the header spec ten times, the guard's breaks, the three states and the live shadows. The one file that changed since is covered above.

**Hygiene.** No added line carries a comment (`git diff origin/main...HEAD`). The new commit's diff and message, the author's comment for this head, the body, and the 71 saved files under `pr/64/6adde19/` on `qa-logs` hold no token-shaped literal, private address, port or machine path. The five-digit numbers in `test-int.log` are stack-trace columns.

## Blockers

None.

## Should fix

None.

## Notes

These are my last review's two Notes, left as the coordinator decided. Both still hold and neither is a condition.

**N1.** `pointer-events` is restored only on the normal path (`e2e/header.spec.ts:80`, no `try … finally`). A throw mid-sample fails the case first.

**N2.** The guard skips a file that is not valid UTF-8 (`apps/web/src/app/theme.test.ts:273`).

## CodeRabbit

CodeRabbit's check reads "skipping" on `6adde19`, and it has no review of this head. I posted nothing to it.

## Not verified

- Browsers other than Chromium.
- Real screens.
- A corner-only cut, which is true by construction of the points.
- The runs listed above as resting on `064bdbe` were not repeated at this head.

## Checklist

| Item | Result | Evidence |
| --- | --- | --- |
| `scope` | pass | 7 files against `main`, each named exactly under `## Scope`; `plan-scope.mjs --pr 64` exit 0, route `fix`; the new commit touches only `e2e/header.spec.ts` |
| `tests_added` | pass | the probe's rules and the guard each have red cases (A12a–c, A2, M43, P1, P2a, P2b, G7, G11, G12 on `064bdbe`); the revert removes a rule, not a test |
| `failing_first` | pass | N2a–N2d were red on `064bdbe` (my last review, and the author's log) and pass now; A12a–c, A2, M38–M41, M43, M44, P1, P2a, P2b are red on the head in my run |
| `no_comments` | pass | no added line with a comment marker in `git diff origin/main...HEAD` |
| `no_secrets` | pass | gitleaks exit 0 over 13 commits; no token, private address, port or machine path in the new commit, the comment, the body or the 71 saved files |
| `live_scenario` | pass | from `npm run db:reset`, the whole e2e suite (14 passed) at this head; the live shadows of my last review stand, since no product file changed after `064bdbe` |

```json
{
  "verdict": "pass",
  "commit": "6adde19032375689e5e2e54f14546464d5b33879",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "pointer-events is restored only on the normal path (no try/finally); a throw fails the case first",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 80 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The guard skips a file that is not valid UTF-8",
      "evidence": [{ "file": "apps/web/src/app/theme.test.ts", "line": 273 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "7 files, each named exactly under ## Scope; plan-scope exit 0, route fix; the new commit touches only e2e/header.spec.ts" },
    "tests_added": { "result": "pass", "reason": "the probe's rules and the guard each have red cases; the revert removes a rule, not a test" },
    "failing_first": { "result": "pass", "reason": "N2a-N2d red on 064bdbe and green now; A12a-c, A2, M38-M41, M43, M44, P1, P2a, P2b red on the head in my run" },
    "no_comments": { "result": "pass", "reason": "no added comment in the diff" },
    "no_secrets": { "result": "pass", "reason": "gitleaks exit 0; no token, private address, port or machine path in the commit, comment, body or saved logs" },
    "live_scenario": { "result": "pass", "reason": "whole e2e suite from db:reset at this head, 14 passed; the shadows measured live on 064bdbe stand, no product file changed since" }
  }
}
```

Verdict: pass

