# Review 6410277562 on #67

- Reviewed commit: `65e00f125f51ad6336968ecd087dfde14528d1cf`
- Submitted: 2026-12-18T12:16:50Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6410277562

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 65e00f125f51ad6336968ecd087dfde14528d1cf, run in a fresh scratch clone on codebox (merged with `main` b6d8541, it is the head itself: `git merge-tree --write-tree origin/main HEAD` and `HEAD^{tree}` are both `5f1ce92`).

**Pass.** This head is fit to merge. S1 is closed in the clause's own words, in all three places, and nothing they let through exposes anything on a public address. N1 to N7 are taken as written, and each is true of the code or page it cites. The scope guard passes 14, 15, 16, 18 and 21a with their own sentences. What is left is four Notes on wording, for the briefs of the pull requests they concern.

Logs: [qa-logs `pr/67/65e00f1/review-20261218T121622Z`](https://github.com/KaneNguyen03/poke-life/tree/b6dfefddfb3225cb8691b9d8cceb9216337063d7/pr/67/65e00f1/review-20261218T121622Z): the guard runs, the wording greps and the Wrangler files read.

## What moved, and what I ran

One commit since `ac7298c`, `65e00f1`: 4 files, +15 −14. Against `main`: 5 files, +49 −23 (`docs/architecture.md` 2/0, `docs/process/agent-pipeline.md` 1/1, `docs/process/plan-scope.json` 1/0, `docs/v2-design.md` 8/7, `docs/v2-plan.md` 37/15): documents and the one scope-data line, identical to `62d38de`'s.

| Check | Command | Result |
| --- | --- | --- |
| Doc links | `doc-links.test.mjs`; `doc-links.mjs` | 15/15; 36 files, 213 relative links |
| Module table | `module-table.test.mjs`; `module-table.mjs` | exit 0; 15 rows |
| Guards self-test | `guards.test.mjs` | 90/90 |
| Title, scope, harness | `pr-title.mjs`; `plan-scope.mjs` with this title and body; `harness-change.mjs` | ok; "Route: none needed"; lists `docs/process/plan-scope.json` (label `harness`) |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | 9 commits, no leaks |
| Private details | grep of `65e00f1` (message and added lines), the body, the author's comment, the three thread replies and the author's log (`qa-logs` `935a446`, `pr/67/65e00f1/fix-…`) | none (the only hits are the words "dummy tunnel token") |
| Wording | `grep -n -i 'one command\|only this command\|lets only'` and `grep -c 'wrangler dev'` over the three pages | "one command" only at `agent-pipeline.md:75`, about something else; `wrangler dev` only where the guard refuses it or no agent runs it (`agent-pipeline.md:217`, `v2-plan.md:667`) |
| Body | lines, headings | 38 lines of text (39 with the trailing blank); `## Why`, `## What changed`, `## Tradeoffs`, `## Blast Radius`, `## Verification` in order; its figures match my runs |
| CI on `65e00f1` | `gh pr checks 67` | all 20 jobs pass: api, audit, build, e2e, lint, migrate-diff, typecheck, unit (run 50291742565); docs-links; guards-selftest, harness-change, plan-scope, pr-title, secret-scan (rerun 50292576845 after the body edit); planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest; qa-scripts; defect-register |
| Wrangler 4.170.0 | read-only `gh api …/contents/<file>?ref=wrangler@4.170.0` | `send_metrics` reaches the dispatcher (`core/register-yargs-command.ts:283-284`); a project setting overrides the user's (`metrics/metrics-config.ts:80-83`) |

**The scope guard** (`tools/scope-runs.sh`: synthetic commits on the head, each body's `## Scope` being the section's own sentence as written, `GUARDS_OFFLINE=1 node scripts/guards/plan-scope.mjs`):

| Run | Outside the section | Exit |
| --- | --- | --- |
| 14 | `AdminLayout.tsx` and test, the three order pages and their tests, `SignInFirst.test.tsx`, `PayPage.test.tsx` | 0, 10 explained |
| 15 | `MenuPage.tsx` and test, `AdminLayout.tsx` and test | 0, 4 explained |
| 16 | `routes.tsx` and test, `AdminLayout.tsx` and test, `en.json`, `vi.json` | 0, 6 explained |
| 18 | `Shell.tsx` and test, `routes.tsx`, `AdminLayout.tsx` and test | 0, 5 explained |
| 21a | `apps/web/public/_headers` | 0 |

## The third review's findings, one by one

| Finding | Where at `65e00f1` | Holds? |
| --- | --- | --- |
| S1 the rehearsal | `agent-pipeline.md:217`, `v2-plan.md:667`, `v2-design.md:746` | Yes. All three let through the credential-free dry run and "21a's local rehearsal, `infra/deploy.sh local-<tag>`, run on this host with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled", and refuse every other deploy or publish, `wrangler dev` in every form included. N1 on one phrase. |
| N1 telemetry | `v2-plan.md:660` | Yes. `send_metrics: false` in `wrangler.jsonc` reaches the dispatcher and overrides the user's setting (code above). Only a `WRANGLER_SEND_METRICS` variable outranks it (`metrics-config.ts:70-78`), and nothing sets one. |
| N2 21b's check | `v2-plan.md:685`; body Tradeoffs | Yes, in the review's wording, with the browser check. N2 below on what is still left of it. |
| N3 navigation | 14 `:517`; 15 `:539`, `:543`; 16 `:556`, `:565`; 18 `:604` | Yes. Whichever of 14, 15 and 16 merges first creates it. 15, 16 and 18 check their entry, and 18 that the drawer does not render under `/admin`. The header's logo is named. N4 on one order. |
| N4 16's strings | `v2-plan.md:556` | Yes. `en.json` and `vi.json`, in full (run above). |
| N5 Renovate row | `architecture.md:324` | Yes. "a bump goes live with the merge that brings it in". |
| N6 14's live steps | `v2-plan.md:526-529` | Yes. The order's page is opened first, and a second order is captured. N3 on the pass line. |
| N7 new event | `v2-design.md:726` | Yes. It agrees with `.github/workflows/pr-guards.yml:21-27` and `:78`. |

## Blockers

None.

## Should fix

None.

## Notes

**N1. "Reaches no public address" says more than it needs to** (`agent-pipeline.md:217`, `v2-plan.md:667`). The rehearsal builds an API image and runs `deploy.sh`, whose first step pulls an image. Either may fetch from a public registry. What the clause needs, and what holds, is that it exposes nothing: the API publishes only `127.0.0.1:3000` (design §11.3), the tunnel token is a dummy, and `cloudflared` is disabled. Suggest "exposes nothing on a public address" when 21a's brief is written.

**N2. Two sentences still rest on "no screen sets a photo address"**:
- 15's "so every photo stays on the web's own origin" (`v2-plan.md:540`);
- the body's "keeps every request on the web's own origin".

A real admin's API call can still store an `https` URL on any host (`packages/contracts/src/catalog.ts:24`), and that admin is Kane. CodeRabbit's reply on the `:684` thread says so, and it is right. The runbook now has him set no such address while a route lacks the headers, and §13 (`v2-design.md:787`) holds wherever the header applies. Saying "for every photo set through 15's screens" would make both exact.

**N3. 14's pass line reads two ways** (`v2-plan.md:529`): "the final card has no buttons". The board now also holds the second order, Out for delivery, whose card has buttons. Suggest "the delivered order's card has no buttons".

**N4. 18 may land before the navigation exists.** "the other two, and 18, add their own entry" (`v2-plan.md:517`) assumes one of 14, 15 and 16 merged first. But 18 waits for 17, not for them. If 18 is first, it creates the navigation as 14 describes it.

## CodeRabbit on this head

It did not review `65e00f1`: its check reads "skipping" after its hourly review of `ac7298c`, and the author asked again at 12:12 UTC. Its one new comment is the reply on the `:684` thread (N2), which is right. Its three threads on `ac7298c` are answered by N2 and N6, as the replies say.

## Not repeated

These rest on the head named:
- `ac7298c`: the `deploy.ts` lines, the telemetry reading, the `pr-guards.yml` base-commit reading.
- `def84e4`: the `--tunnel` reading, the Cloudflare pages of Deploy Hooks and watch paths, the `OrderPending` and `/pay` reading.
- `62d38de`: the nine items' citations, the other Cloudflare quotations, the `Origin` and `no-referrer` analysis, the e2e and Allure reading, the Wrangler release dates, and the failing-first run of `plan-scope` with `main`'s `plan-scope.json`.

## Not verified

- Whether `_headers` reaches the single-page fallback: known only after Kane's first deploy.
- Whether Workers Builds can install Node 26.
- Whether the rehearsal's image build or `deploy.sh` actually pulls from a public registry on this host: 21a has not written them yet.

## Checklist

- `scope`: pass. Five documents files; `docs/process/plan-scope.json:274` is the one scope-data line, unchanged since `62d38de`; `plan-scope` says "Route: none needed".
- `tests_added`: n/a. No code changed.
- `failing_first`: pass. Rests on `62d38de`: `plan-scope.json` is the same file, and 14's run failed with `main`'s copy and passes with the head's.
- `no_comments`: pass. No HTML comment in the Markdown, none in the JSON line.
- `no_secrets`: pass. gitleaks found nothing in the 9 commits, and there is no private detail in the new commit, the body, the comment, the replies, the author's log or my logs.
- `live_scenario`: n/a. A documents change; the plan-scope runs stand in.

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "65e00f125f51ad6336968ecd087dfde14528d1cf",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "'Reaches no public address' says more than needed: the rehearsal may pull images; what holds is that it exposes nothing",
      "evidence": [
        {
          "file": "docs/process/agent-pipeline.md",
          "line": 217
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "15's 'so every photo stays on the web's own origin' and the body rest on no screen setting a photo; Kane's API call can still set one",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 540
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "14's pass line 'the final card has no buttons' reads two ways now that a second order is Out for delivery",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 529
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "18 may merge before the navigation exists, since it waits for 17, not 14 to 16",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 517
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "five documents files; docs/process/plan-scope.json:274 is the one scope-data line, unchanged since 62d38de; plan-scope: Route none needed"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changed"
    },
    "failing_first": {
      "result": "pass",
      "reason": "rests on 62d38de: plan-scope.json is the same file; 14's run failed with main's copy and passes with the head's"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no HTML comment added in the Markdown, none in the JSON line"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks: 9 commits, no leaks; no private detail in the new commit, the body, the comment, the replies, the author's log or my logs"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "documents change; the plan-scope runs for 14, 15, 16, 18 and 21a stand in"
    }
  }
}
```

Verdict: pass

