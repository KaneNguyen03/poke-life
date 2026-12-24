# Review 6501665350 on #99

- Reviewed commit: `ddee2aabde3f05bb78a7c57ad04e499412cf3a0d`
- Submitted: 2026-12-24T22:31:52Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/99#pullrequestreview-6501665350

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit ddee2aabde3f05bb78a7c57ad04e499412cf3a0d, run in a scratch clone on codebox, merged with `main` `dc4f142c` (head not behind; merge tree `622f58af` = head tree).

**Verdict: pass with conditions.** S1 of review 6501174549 is closed: each of the three mutants is now red on exactly its new test, and the tests are steady. Nothing else moved but the test file and the runbook. One condition: a sentence the new runbook step 4 adds is false against both rehearsals of that case, the author's and mine (S1 below). It is a one-line text fix.

Logs: https://github.com/KaneNguyen03/poke-life/tree/cb7a9f90729d4a67655e20d3acb8f85f2f3cc64a/pr/99/ddee2aa/review-20261224T223056Z

## What I ran

| Check | Result |
| --- | --- |
| `git diff --stat c3e9aba1 ddee2aab` | 6 files: the merge's four under `.claude/hooks/` (equal to `main` `dc4f142c`), `infra/test/deploy.test.mjs` +47, `docs/runbook.md` +31 −14. `infra/deploy.sh`, `infra/compose.prod.yml`, `.gitignore`: no change |
| merge `5c8fba29` | committer GitHub, `verified=true reason=valid`, parents `c3e9aba1` and `dc4f142c`, four `.claude/hooks/` files only |
| `node --test infra/test/deploy.test.mjs` | 42/42; with `main`'s `deploy.sh`, `compose.prod.yml`, `.gitignore`: 30 pass, 12 fail. The two new SIGINT tests are red there; the SIGTERM one passes on `main`, whose traps come first |
| `node --test infra/test/` | 85/85 |
| Mutation run, my 21 mutants again | 20 killed; Q8 survives |
| The file 30 times, runs 16 to 30 with two busy loops (pids 3496229, 3496230, stopped after run 30) | 30 of 30 green, 42/42 each, load 4.8 to 8.6 |
| Guards | `guards.test.mjs` 94/94; `plan-scope --pr 99`: `Route: fix between plan PRs. 5 changed.`; `pr-title` ok; `doc-links` ok |
| `gitleaks git . --log-opts=c3e9aba1..HEAD` | no leaks; no comment added to the test file; no host path in an added line |
| `gh pr checks 99` | 25 pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. CodeRabbit: pass (it reviewed this head). publish: skipped |

**Item 1, the three mutants against the head's tests.**

| Mutant | Red test | Message |
| --- | --- | --- |
| A7, traps set after the migration | restores the previous tag, and says so, on SIGTERM during the migration | `null !== 1` (bash killed by the TERM) |
| Q6, the database start's status not mapped | names SIGINT during the database start, … also when it started with SIGINT ignored | `130 !== 1` |
| Q7, the pull's status not mapped | names SIGINT during the pull, … also when it started with SIGINT ignored | `130 !== 1` |

Each fails on only its own test; the other 41 pass. Q8, with `143` dropped from the wait's mapping, still survives. The body now names it as a limit.

**Item 2, steadiness.** Each new test waits on the `ready <call>` line the stand-in writes after it has set its handlers, and the stand-in then sleeps 60 s (`STAND_IN_SLOW_MS: '60000'`). So there is no time window to miss, only the 20 s `until`. Slowest of the three over 30 runs: 533 ms plain, 428 ms busy (the database start, then the SIGTERM test). Slowest test of any run: 2.8 s.

**Item 3, sections 3 and 4 at this head, top to bottom.**

- Renumbering: no other file names a step of section 3 by number. Inside the runbook, only `step 3.1` (line 413) does, and step 1 is unchanged. Section 5's "step 4" and "step 5" are its own.
- Step 4's outcomes match my round-1 rehearsal (log 50):
  - `network poke-life_default not found` is in the daemon's `Error response from daemon: network poke-life_default not found`.
  - A head network prints `[{"Subnet":"10.88.0.0/24","IPRange":"10.88.0.128/25","Gateway":"10.88.0.1"}]`.
  - Docker unreachable prints `failed to connect to the docker API at …`.
  - After the failed deploy, the check already showed the range, as step 4 now says. `down`, then a deploy, gave `is ready` with my marker row kept.
- The one sentence that does not match is S1.
- N4's commands:
  - `grep '[c]ompose -p poke-life -f'` matches the `docker compose …` and `docker-compose compose …` lines, not the `sg`/`sh -c` lines whose words are quoted. It does not match a `-p poke-life-rehearsal` project.
  - In my round-1 process lists, every process of a detached step shared one session, its own (`sid` = the `setsid` child, no tty), and nothing else was in it. So `pkill -TERM -s <sid>` reaches that step only; it cannot signal the root `sg`, which ends when its child does.
  - A stopped restore makes `compose_detached` fail. `set -e` then ends the script without `… is restored …`: my round-1 runs show `set -e` exiting with compose's status from the trap path too. So "the script then ends without its last line" is true.
  - After a stopped tunnel start, `infra/.current` already names the new tag, so "run `infra/deploy.sh <tag in infra/.current>`" is right.
- N3's sentence matches my round-1 `kill -9`. The second deploy was refused with `another infra/deploy.sh runs in this checkout; …`, `ps` showed no `deploy.sh`, and 12 s later the lock was free and `/readyz` 200.
- Worse than doing nothing? Only two paths: step 4's `down` branch (limit L2), and a `pkill` aimed at a restore that is slow, not stalled (limit L3). Neither can happen on the first deploy.

**Item 5, the body.** 40 lines without the attribution line, 27 of them text, the fixed headings in order. Its figures match mine: 42/42, 12 fail on `main`'s files, 20 of 21 mutants killed with Q8 named, 85/85. The body and the new comment both say the table's "A, fixed (tests)" for #88 N16 held only since `fc0d5a5a`. That is enough: the table's claim is true of the head, which is what merges, and the date is on record.

**Item 6, CodeRabbit on `ddee2aab`.**

- `docs/runbook.md:377`, "Fetch and check out the release before stopping the stack": valid. Its review summary adds that after that `down`, a failed deploy restores only the API, not `cloudflared`. Both belong to step 4's `down` branch, which cannot happen on this host: limit L2.
- `infra/deploy.sh:83`, an INT between compose calls when started with SIGINT ignored: valid. It is my round-1 N1, the same on `main` (CodeRabbit says so too), and the body names it: limit L1.

## Blockers

None.

## Should fix

**S1. Step 4 says the script then ends "with no `deploy:` line"; it prints one.** `docs/runbook.md:380`-`:381`: "the script ends on Compose's `container poke-life-api-1 is unhealthy`, with no `deploy:` line". In that case the script prints `deploy: <tag> did not become ready; restoring <previous>`. The restore then fails, and Compose's line comes last. My round-1 run of this case (log 50):

```
container poke-life-rehearsal-api-1 is unhealthy
deploy: local-qa99-good did not become ready; restoring local-qa99-good
container poke-life-rehearsal-api-1 is unhealthy
exit=1 after 64 s
```

The author's `live/14` of #99 shows the same `deploy: local-good did not become ready; restoring local-good`. The text this replaces ("ends without its last line") was right. A reader who sees the `restoring` line is told it is not this case. Fix, for example: "the script prints `deploy: <tag> did not become ready; restoring <previous>`, then ends on Compose's `container poke-life-api-1 is unhealthy`, with no `… is restored` line."

## Limits that stand (no change asked)

- **L1.** Started with SIGINT ignored, as a background job of a script, an INT that lands between compose calls is lost, and one that lands before compose creates the migration's container ends with exit 1 and no line. `main` does the same. A person at a terminal cannot meet either. The body names both.
- **L2.** Step 4's `down` branch runs before step 5's fetch and checkout, so a failed fetch leaves the stack stopped. A deploy that then fails restores the API but not `cloudflared`. CodeRabbit names both. The branch needs a `poke-life_default` network without a range. No stack exists on this host (no such network or volume), and the first release's compose file makes the network with the range, so Kane cannot reach it.
- **L3.** `pkill` on a restore that is slow rather than stalled, in the second it replaces the container, leaves it half-replaced until the next deploy. After a restore was stopped in that second (twice in round 1, with `main`'s script, by a second interrupt), the first `infra/deploy.sh <previous>` printed `deploy: <previous> did not become ready; <previous> is restored and infra/.current still reads <previous>`, not `is ready`, then `/readyz` 200; a second run printed `is ready`. The compose commands are the same at this head. Words that would cover it in runbook 4: "or `… did not become ready; <previous> is restored …`; either way `/readyz` answers 200".
- **L4.** Q8 survives (body).
- **L5.** A secret of spaces only is refused with the reason "published", on `main` too. The refusal is right; the reason is wrong.
- **L6.** The `pkill` path on a real stalled pull: not rehearsed, as the runbook says. Whether the daemon drops a pull whose compose client is killed is not shown.

## Not verified

- Nothing was rehearsed this round, as the brief says: the script and compose file are byte-for-byte those of `c3e9aba1`, which I rehearsed. Item 3 rests on that rehearsal's logs.
- The `pkill` advice on a live detached step at this head. The author's run is on a Compose `events` command, not a pull.

```json
{
  "verdict": "pass with conditions",
  "commit": "ddee2aabde3f05bb78a7c57ad04e499412cf3a0d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Runbook step 4 says the script ends with no deploy: line; it prints deploy: <tag> did not become ready; restoring <previous>",
      "evidence": [
        { "file": "docs/runbook.md", "line": 381 },
        { "link": "https://github.com/KaneNguyen03/poke-life/tree/cb7a9f90729d4a67655e20d3acb8f85f2f3cc64a/pr/99/ddee2aa/review-20261224T223056Z" }
      ]
    },
    { "id": "N1", "severity": "note", "title": "L1: an INT lost or unexplained when started with SIGINT ignored, as on main; named in the body", "evidence": [] },
    { "id": "N2", "severity": "note", "title": "L2: step 4's down branch runs before fetch and checkout, and a failed deploy after it restores only the API; unreachable on this host", "evidence": [{ "file": "docs/runbook.md", "line": 377 }] },
    { "id": "N3", "severity": "note", "title": "L3: after a restore stopped while replacing the container, the next deploy can print did not become ready; ... is restored, then 200", "evidence": [{ "file": "docs/runbook.md", "line": 437 }] },
    { "id": "N4", "severity": "note", "title": "L4 to L6: Q8 survives; spaces-only secret reason; pkill on a real pull not rehearsed", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope: Route: fix between plan PRs. 5 changed; since c3e9aba1 only the test file and the runbook beside the merge's four main files" },
    "tests_added": { "result": "pass", "reason": "three tests for the round-1 survivors; A7, Q6, Q7 each red on exactly its test; Q8 named in the body as a limit" },
    "failing_first": { "result": "pass", "reason": "author's log: A7, Q6, Q7 survive at 5c8fba29 before the tests, each red after; reproduced here (null !== 1, 130 !== 1, 130 !== 1); 12 of 42 fail on main's files" },
    "no_comments": { "result": "pass", "reason": "no comment-like line added since c3e9aba1; round-1 check stands for the rest" },
    "no_secrets": { "result": "pass", "reason": "gitleaks c3e9aba1..HEAD: no leaks; the new tests use random values only" },
    "live_scenario": { "result": "pass", "reason": "round-1 rehearsal on c3e9aba1 stands: infra/deploy.sh, infra/compose.prod.yml and .gitignore are unchanged since" },
    "regression_case": { "result": "n/a", "reason": "body: \"Planted cases, for a harness pull request after this merges (--review)\"; review-found findings, not escaped bugs" }
  }
}
```

Verdict: pass with conditions

