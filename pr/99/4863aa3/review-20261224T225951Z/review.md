# Review 6501836186 on #99

- Reviewed commit: `4863aa3be53311d7194a0188300873060d9f3be9`
- Submitted: 2026-12-24T22:59:51Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/99#pullrequestreview-6501836186

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 4863aa3be53311d7194a0188300873060d9f3be9, run in a scratch clone on codebox, merged with `main` `dc4f142c` (head not behind; merge tree `d7463c48` = head tree).

**Verdict: pass.** S1 of review 6501665350 is fixed: step 4 now says what the script prints. Section 4 now gives both lines a rerun can print. Each quoted line is what the runs printed, letter for letter. Nothing but those seven lines of `docs/runbook.md` changed, and nothing false is left that I know of.

Logs: https://github.com/KaneNguyen03/poke-life/tree/db990f5fb5a0a2d5e81fcd29036f6d0adfafc263/pr/99/4863aa3/review-20261224T225902Z

## What I checked

**Item 1, the two passages against the runs.**

- Step 4 (`docs/runbook.md:380`-`:382`): "the script prints `deploy: <tag> did not become ready; restoring <previous>`, then ends on Compose's `container poke-life-api-1 is unhealthy`, with no `… is restored` line."
  - My round-1 log 50: `deploy: local-qa99-good did not become ready; restoring local-qa99-good`, then `container poke-life-rehearsal-api-1 is unhealthy` as the last line, exit 1.
  - The author's `live/14`: `deploy: local-good did not become ready; restoring local-good`, then `container poke-life-rehearsal-api-1 is unhealthy`, exit 1, 503.
  - No `is restored` line in either. The line is `restore_previous`'s `echo "deploy: $1; restoring $previous"` (`infra/deploy.sh:56`). The container name is the production project's form of the same line.
- Section 4 (`:437`-`:441`): "`deploy: <previous> is ready`, or, after a restore that was stopped while it replaced the container, `deploy: <previous> did not become ready; <previous> is restored and infra/.current still reads <previous>`; either way `/readyz` answers `200`."
  - My round-1 log 40, twice, each after a restore stopped in its `Recreate` step: `deploy: local-qa99-good did not become ready; local-qa99-good is restored and infra/.current still reads local-qa99-good`, then `readyz=200`.
  - The author's `live/03`: `deploy: local-good did not become ready; local-good is restored and infra/.current still reads local-good`, then `readyz: 200`.
  - The format is `fail`'s line at `infra/deploy.sh:58`.

**Item 2, the new closing sentence.** "Rehearsed on the script before this one, after a second interrupt: the first run printed the second line, then `/readyz` answered `200`." It is true of the run it names. In the author's `live/03` (`main`'s script), the second INT ended the deploy at 130 with `local-bad` running and 503. The rerun `infra/deploy.sh local-good`, "what to do, as the runbook says", printed the second line, then `readyz: 200`. The sentence it replaces ("You see `deploy: <previous> is ready`") was indeed false against that log.

**Item 3.** `git diff --stat ddee2aab 4863aa3b`: `docs/runbook.md | 11 +++++++----`, 7 added and 4 removed, nothing else. Since `c3e9aba1`, `infra/deploy.sh`, `infra/compose.prod.yml` and `.gitignore` are unchanged. `doc-links`: 242 relative links checked, ok. `plan-scope --pr 99`: `Route: fix between plan PRs. 5 changed.` `pr-title` ok. `gitleaks git . --log-opts=ddee2aab..HEAD`: no leaks. No host path in an added line.

**Item 4, CI on `4863aa3b`.**
- Pass (25): agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit.
- Skipped: publish (tags only) and CodeRabbit. CodeRabbit did not review this head: its comment says "Review limit reached". The two inline comments shown on `4863aa3b` are its 22:20 UTC findings on `ddee2aab`, carried forward by GitHub. I classed both in review 6501665350: limits L2 and L1 below.

Unchanged since `ddee2aab`, as in review 6501665350: the tests (42/42, 20 of 21 mutants killed, 30 of 30 runs green), the guards, and the round-1 rehearsal of the script.

## Blockers

None.

## Should fix

None.

## Notes: the limits that stand at this head

- **N1 (L1).** Started with SIGINT ignored, as a background job of a script, an INT that lands between compose calls is lost, and one that lands before compose creates the migration's container ends with exit 1 and no line (`infra/deploy.sh:83`-`:84`). `main` does the same. A person at a terminal cannot meet either. The body names both, and so does CodeRabbit.
- **N2 (L2).** Step 4's `down` runs before step 5's fetch and checkout. A failed fetch then leaves the stack stopped, and a deploy that fails after it restores the API but not `cloudflared` (`docs/runbook.md:377`, CodeRabbit). The branch needs a `poke-life_default` network without the range. No stack exists on this host, and the first release makes the network with it, so Kane cannot reach this branch.
- **N3 (L4).** Mutant Q8 survives: `143` dropped from the wait's mapping (`infra/deploy.sh:97`). It matters only when TERM was ignored at start or sent to compose alone. The body names it.
- **N4 (L5).** A secret of spaces only is refused with the reason "published", on `main` too. The refusal is right; the reason is wrong.
- **N5 (L6).** Runbook 4's `pkill -TERM -s <session>` on a real stalled pull has not been rehearsed, as the runbook says. Whether the daemon drops a pull whose compose client is killed is not shown.
- **N6.** CodeRabbit did not review this head (review limit).

## Not verified

- Nothing was rehearsed this round, as briefed. Items 1 and 2 rest on round-1 logs, mine and the author's. The script and compose file are byte-for-byte those I rehearsed.
- A CodeRabbit review of this head: rate-limited.

```json
{
  "verdict": "pass",
  "commit": "4863aa3be53311d7194a0188300873060d9f3be9",
  "findings": [
    { "id": "N1", "severity": "note", "title": "L1: an INT lost or unexplained when started with SIGINT ignored, as on main; named in the body", "evidence": [{ "file": "infra/deploy.sh", "line": 83 }] },
    { "id": "N2", "severity": "note", "title": "L2: step 4's down runs before fetch and checkout, and a failed deploy after it restores only the API; unreachable on this host", "evidence": [{ "file": "docs/runbook.md", "line": 377 }] },
    { "id": "N3", "severity": "note", "title": "L4: mutant Q8 survives; named in the body", "evidence": [{ "file": "infra/deploy.sh", "line": 97 }] },
    { "id": "N4", "severity": "note", "title": "L5: a spaces-only secret is refused with the reason published", "evidence": [] },
    { "id": "N5", "severity": "note", "title": "L6: the runbook's pkill on a real stalled pull is not rehearsed", "evidence": [{ "file": "docs/runbook.md", "line": 426 }] },
    { "id": "N6", "severity": "note", "title": "CodeRabbit did not review this head (review limit)", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route: fix between plan PRs. 5 changed; since ddee2aab docs/runbook.md only (+7 -4)" },
    "tests_added": { "result": "pass", "reason": "unchanged since ddee2aab (review 6501665350): A7, Q6, Q7 each red on its new test, 20 of 21 killed, Q8 named" },
    "failing_first": { "result": "pass", "reason": "unchanged since ddee2aab (review 6501665350): the three mutants survive before the tests, red after; 12 of 42 fail on main's files" },
    "no_comments": { "result": "pass", "reason": "this commit changes Markdown only; no code changed since ddee2aab (review 6501665350)" },
    "no_secrets": { "result": "pass", "reason": "gitleaks ddee2aab..HEAD: no leaks; the added lines quote script messages only" },
    "live_scenario": { "result": "pass", "reason": "round-1 rehearsal of c3e9aba1 stands: infra/deploy.sh, infra/compose.prod.yml and .gitignore unchanged since; both new passages match its logs and the author's live/14 and live/03" },
    "regression_case": { "result": "n/a", "reason": "body: \"Planted cases, for a harness pull request after this merges (--review)\"; review-found findings, not escaped bugs" }
  }
}
```

Verdict: pass

