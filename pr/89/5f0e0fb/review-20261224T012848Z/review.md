# Review 6489469666 on #89

- Reviewed commit: `5f0e0fb4769386fc52dfe066c4090d4894dadc05`
- Submitted: 2026-12-24T01:28:48Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/89#pullrequestreview-6489469666

Independent QA review (confirmation) by a Claude Opus 5.5 agent working for Kane, of commit 5f0e0fb4769386fc52dfe066c4090d4894dadc05, run in a fresh scratch clone on codebox (the head merged with `main` 2014839 is the head itself: same tree `51de250`).

**Verdict: pass.** S1 is fixed. Under the wrong `madeOf` from review 6487801473 and under X2, the early-press test (`:389`) is red, with the extra state in each. It is green on `main`'s panel, in 20 of 20 runs here and in CI. The merge of `main` changes nothing of the pull request. Four Notes remain: two carried from review 6487801473, and two limits of `recordStates`. None holds the merge.

Logs: [`qa-logs` pr/89/5f0e0fb/review-20261224T012804Z](https://github.com/KaneNguyen03/poke-life/tree/399657d20c04cee6c64c56e331d15f3d8ea8dedf/pr/89/5f0e0fb/review-20261224T012804Z); its `README.md` maps each check to its log.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, typecheck | `npm ci`; `npm run lint`; `npm run typecheck` | exit 0 each |
| Unit | `npm test` | exit 0: config 99, contracts 11, domain 204, api 18 `dev-env` + 135, web 636 |
| Build, then lint | `npm run build`; `npm run lint` | exit 0; exit 0 |
| e2e suite | `npm run test:e2e` | 30 passed (4.0 min, load up to 9.5); `:389` 2.9 s, `:99` 12.1 s |
| Guards | `guards.test.mjs`; `plan-scope.mjs --pr 89`; `pr-title.mjs`; `no-exists-only-tests.mjs` | 94/94; `Route: fix between plan PRs. 1 changed.`; `PR title ok`; 120 checked, 0 refused |
| Scope, hygiene | `git diff --name-only origin/main...HEAD`; comment grep; tracked `.env`; `gitleaks git . --log-opts=origin/main..HEAD` | `e2e/ai-suggest.spec.ts` only; no added comment; none; `no leaks found` |
| Steady | `npx playwright test e2e/ai-suggest.spec.ts` × 20, runs 11-20 with two busy loops of mine | 20 of 20 exit 0, `8 passed` each; 0 failures; slowest run 88.4 s (run 14, busy); slowest early-press test 8.1 s; load 4.2-5.9 at each start |

### 1. S1

Each wrong panel changes `SuggestPanel.tsx` alone; then a web build and the whole file (`npx playwright test e2e/ai-suggest.spec.ts`).

| Panel | Result | `:389` received |
| --- | --- | --- |
| Wrong `madeOf` (`ingredients.length === 0 \|\|`, `:72`) | 1 failed (`:389`), 7 passed | an extra `{ said: "Suggestions for 600 kcal: 3", cards: [0, 0, 0] }` before `{ …, cards: [3, 4, 4] }` |
| X2 (`catalog.data !== undefined &&`) | 1 failed (`:389`), 7 passed | an extra `{ said: "No bowl on the menu fits 600 kcal …", cards: [] }` before the found state |
| `main`'s panel | 30 passed (suite) | the two expected states |

### 2. The recorder (`recordStates`, `e2e/ai-suggest.spec.ts:48-69`)

It observes the panel's section (`childList`, `characterData`, `subtree`). For each observer batch it reads the state: the status text and each card's number of `li[data-slug]`. It keeps the state when it differs from the last one kept, or when a record of the batch lies inside the status region (`:63`).

- **A change that alters neither the line nor the cards** (a drawing, a note under the cards): the first rule drops it, and it is outside the region. No third state.
- **The second rule** is for the same line said twice. A new text node in a live region is announced again, but the state is unchanged, so the first rule alone would drop it. Probe: the region's text re-mounted 50 ms after the answer (`<span key>` around the same text). `:389` received a third state equal to the second, and 5 other tests went red too.
- **Can the second rule fail a correct panel?** Only if the panel rewrites a line that did not change. React writes the region only when its text changes, and every green run on `main`'s panel shows it: a rewrite would have added a third state. An observer on the whole document and a frame sampler each saw three states on `main`'s panel: `""`, `Finding bowls…`, then the found line with `[3, 4, 4]`.
- **A card that fills in its items over several commits** would give extra states and turn the test red. `main`'s panel renders the line and every card from one render of `SuggestPanelView`, so the found line and `[3, 4, 4]` arrive in one batch and one frame. A panel that fills cards in later says the count before the cards are whole, which the title calls wrong. That is a limit the test pins on purpose.
- **A state that lives between two observer callbacks** gets past it only if it begins and ends inside one task. Probe: "No bowl…" committed and replaced by two `flushSync` calls in the same promise job. All 8 tests pass (N4). The bundle holds both calls (control build). A frame sampler and a document-wide observer never saw "No bowl…": it was never painted. Every state that outlives its task is recorded.
- **The recorder's window** ends when the test reads it, once the rows are there. "No bowl…" said 1 s after the found line, then the found line again: `:389` green, `:99` and `:203` red (N5).

### 3. Steady

- 20 of 20 runs exit 0 with `8 passed`: 0 failures.
- Runs 1-10: 34.5-43.6 s each, `:389` 2.0-3.0 s.
- Runs 11-20, each with two busy loops of mine stopped by their pids after the run (all 20 pids gone): 54.2-88.4 s, `:389` 2.9-8.1 s.
- Slowest run 88.4 s (run 14); slowest early-press test 8.1 s (run 13). The 1-minute load was 4.2-5.9 at each start.

### 4. Test 1's timeout (`:99`, not this pull request's)

- **What it waits for:** `openAdminView` in `e2e/fixtures.ts:226` waits for a new tab with `context.waitForEvent('page')`. The page opens that tab only after `POST /api/v1/demo/current/admin-session` returns (`DemoPanel.tsx:45-47`). The route only issues a session; it hashes nothing.
- **Its limit:** the context default, `actionTimeout: 15_000` (`playwright.config.ts:39`). The test as a whole has 60 s (`:35`). The author's error, `browserContext.waitForEvent: Timeout 15000ms exceeded while waiting for event "page"`, is that 15 s.
- **How long it takes:** from the click to the tab, 177-331 ms at load 4.1-4.6, and 199-870 ms with two busy loops of mine (probe, 5 tries each, pids stopped). Test 1 as a whole: 4.7-7.7 s in runs 1-10 and 7.3-14.9 s in runs 11-20 with two busy loops; 12.1 s in my suite run, at a load of up to 9.5. In CI it took 1.5-2.6 s on `main` (4 runs) and 1.6 s on this head.
- **CI history:** CI ran 74 times on `main`, all green on the first attempt; 41 of those runs have an `e2e` job. Every one says `N passed`, with no `failed` and no `flaky`. CI retries a test once, so a flake would show as `flaky`.
- **Verdict on it:** the machine, not the test. A step that takes under 1 s with both cores busy ran out of 15 s only at a load of 10 from other work. It has never failed or flaked in CI. No Note.
- If a steadier local run is wanted anyway: give `context.waitForEvent('page')` its own timeout, for example the expect timeout or 30 s, so the tab is not held to the action budget.

### 5. Earlier tests

- M6 (`refetchOnMount: false` dropped) and M13 (`asking.current = false` before the re-read): each turns `:294` red, and 7 pass.
- Against `main`, the file has three hunks: `recordStates` added after `recordAnnouncements` (`@@ -40,6 +40,34`), and the early-press test's title and body (`@@ -358,7 +386,7`, `@@ -367,27 +395,34`). `recordAnnouncements` and the other seven tests are unchanged.

### 6. The merge commit `5f0e0fb4`

- GitHub signed it: `verified=true reason=valid`, committer `GitHub`.
- Its parents are `c01f136a` and `20148396`.
- Its diff against `c01f136` is byte-identical to `git diff 7385f18 2014839`, `main`'s 13 files since the pull request's base. `e2e/ai-suggest.spec.ts` is not among them.
- Against `main`, the head changes `e2e/ai-suggest.spec.ts` only.
- Lint, typecheck, `npm test`, the build, lint after it and the whole e2e suite pass on it (table above).

### 7. The body and CI

- The body is 34 lines, attribution included, with the six headings in order.
- It says what the test records and expects, and its figures match mine (unit counts, 30 e2e, guards, `:294` under M6 and M13, `:389` alone red under both wrong panels). N2 of review 6487801473 is fixed.
- CI on `5f0e0fb4`, all runs on that SHA, 25 checks pass: agent-guard, api, audit, build, CodeRabbit, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit.
- `publish` is skipped: it runs on tags only (`release.yml:41`).
- The CI `e2e` log: `30 passed (50.5s)`, no flaky, `:389` 702 ms. `planted-defects`: 58 `CAUGHT`, nothing else.
- CodeRabbit reviewed `2014839..5f0e0fb4`: "No actionable comments were generated", 5 pre-merge checks passed. There is nothing to class.

## Notes

The earlier Notes are carried as N1 and N3. N2 is fixed. N4 and N5 are new.

**N1 (carried). The gate repeats a fixture.** `e2e/fixtures.ts:64` has `holdRequests`; this test builds its own gate for the first read. A matter of taste.

**N3 (carried). The early-press test does not pin when the waiting line comes.** It pins that the waiting line comes once and before the found line, not that it comes at the press. In review 6487801473 (mine A), the tests now at `:99`, `:203`, `:239`, `:294` and `:498` pinned that; they and the panel are unchanged since, so I did not run it again.

**N4. A state that begins and ends inside one task is not recorded.** With "No bowl…" committed and replaced in the same promise job, all 8 tests pass. No frame was painted with it. Whether a screen reader would say it is not verified. No change asked.

**N5. The recorder stops when the test reads it.** A line said 1 s after the found line is not in `:389`'s list. `:99` and `:203` catch that panel. To pin it in this test too, read the states after the observer has been quiet for a moment, or after the next panel change the test causes. No change asked.

## Not verified

- No screen reader: "said" means the status region's text changed.
- Chromium only, on codebox; no CI runner's speed reproduced.
- The author's load-10 timeout of test 1 was not reproduced: my heaviest run was at load 9.5 (test 1 took 12.1 s there) and with two busy loops of mine.

## Verdict record

```json
{
  "verdict": "pass",
  "commit": "5f0e0fb4769386fc52dfe066c4090d4894dadc05",
  "findings": [
    { "id": "N1", "severity": "note", "title": "the gate repeats the fixture's holdRequests (carried)", "evidence": [{ "file": "e2e/fixtures.ts", "line": 64 }] },
    { "id": "N3", "severity": "note", "title": "the early-press test does not pin when the waiting line comes; five other tests do (carried)", "evidence": [] },
    { "id": "N4", "severity": "note", "title": "a state that begins and ends inside one task is not recorded; it is never painted", "evidence": [{ "file": "e2e/ai-suggest.spec.ts", "line": 63 }] },
    { "id": "N5", "severity": "note", "title": "the recorder stops when the test reads it; a line said 1 s after the found line is not in :389's list", "evidence": [{ "file": "e2e/ai-suggest.spec.ts", "line": 422 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "against main the head changes e2e/ai-suggest.spec.ts only; plan-scope: Route: fix between plan PRs. 1 changed.; the merge brings main's 13 files unchanged" },
    "tests_added": { "result": "pass", "reason": "the early-press test now records the panel's states; it is red under the wrong madeOf and under X2" },
    "failing_first": { "result": "pass", "reason": "the author's fix log shows :389 red under both wrong panels and green on main's panel; reproduced here" },
    "no_comments": { "result": "pass", "reason": "no added line matches the comment grep" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD: no leaks found; no .env tracked" },
    "live_scenario": { "result": "pass", "reason": "the changed test ran in Chromium with no key: two states on main's panel, every frame and batch recorded; 20 of 20 runs" },
    "regression_case": { "result": "n/a", "reason": "fix route with no new case; the body gives the reason: 'X2 has no planted case. No planted job can run a Playwright check'" }
  }
}
```

Verdict: pass

