# Review 6502817214 on #100

- Reviewed commit: `8fcd7b3da4d2e414870dfbb6f107a6df5c433e6b`
- Submitted: 2026-12-25T01:19:27Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/100#pullrequestreview-6502817214

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 8fcd7b3da4d2e414870dfbb6f107a6df5c433e6b, run in a scratch clone of that head merged with `main` 1ef51ea5 (a fast-forward: the tree is the head's, 0c9be20b), on the shared build host.

**Verdict: pass.** S1 is closed. With the case's `defect.patch` applied by hand, the `vi` case was red in all 64 attempts. Without it, both cases were green in all 92 attempts. Run as the runner runs it, the case was `CAUGHT` 5 of 5, then again in the whole tier. The commit-time read does not depend on when a frame falls; below I list the conditions it does depend on. What still stands is wording, not code (N1), plus two round-one items left out by Kane's choice (N2, N3).

## What I ran

Logs, the per-attempt classification and the Playwright JSON reports: [qa-logs `pr/100/8fcd7b3/review-20261225T011550Z`](https://github.com/KaneNguyen03/poke-life/tree/c95c61715186bc04f6f28098d5d8f6df194860da/pr/100/8fcd7b3/review-20261225T011550Z) (`index.md` lists them). Load is the 1-minute load of a shared 2-core host, at start then at end.

**Item 1: the `vi` case, `defect.patch` applied by hand vs the head.** Each red attempt is classed by which part of the `toEqual` diff differs. The `en` case ran beside it in the two `--repeat-each` sets.

| Code | `--repeat-each 20` | `--repeat-each 20`, two busy loops (pids stopped) | 12 fresh `CI=1` runs |
| --- | --- | --- | --- |
| `defect.patch` | 20/20 red: 19 both reads, 1 `committed` only (load 5.2 to 8.7) | 20/20 red: 17 both, 3 `committed` only (7.0 to 13.6) | 12/12 exit 1, 24/24 attempts red: 23 both, 1 `committed` only (7.0 to 8.2) |
| head | 20/20 green (6.1 to 13.8) | 20/20 green (6.3 to 10.7) | 12/12 exit 0, no retry (6.6 to 6.5) |

`en` case: green 20/20 and 20/20 with the patch, and green 20/20 and 20/20 at the head. In the 5 `committed`-only attempts, all three painted frames already read `vi`, so the old test would have passed them. Across all 196 attempts, every failure was the `toEqual` diff, and `committed` never held zero records or two.

| Check | Command | Result |
| --- | --- | --- |
| Merge commits | `git log`, `gh api …/commits/<sha>`, `git merge-tree` | `d2b6315e` (parents 04b65e5c, dc4f142c) and `8fcd7b3d` (parents 1be904c0, 1ef51ea5): committer GitHub, `verified: true valid`. Files changed: the four `.claude/hooks/` files, and #99's five. Neither tree differs from a clean merge (12ba929d, 0c9be20b). No file of this PR in either. |
| Install, lint, typecheck | `npm ci`, `npm run lint` (after `npm run build`), `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: Vitest 11 + 206 + 150 + 648, node:test 99 + 18 = 1,132 |
| E2E suite | `npx playwright test` | 34 passed (load 7.4 to 10.1) |
| Guards | `guards.test.mjs`, `pr-title.mjs`, `plan-scope.mjs --pr 100` | 94/94; `PR title ok`; `Route: fix between plan PRs. 4 changed.`, both case files `new planted case (added and named)` |
| Secrets, comments | `gitleaks git` (4 commits), added-line greps | no leaks; no comment added; nothing internal added |
| `case.json` | title built from the test vs `-g` and `catches` | `-g` equals the `vi` title exactly; `catches` matches the `vi` failure header and not the `en` one; `defect.patch` applies (`git apply --check`) |
| Runner | `run.mjs --tier e2e --only p100-lang-set-after-first-paint`, five times, each after `npm run db:reset` | 5/5: baseline pass, `CAUGHT` at `e2e/header.spec.ts:323:9` (load 6.0 to 11.3) |
| E2E tier | `run.mjs --tier e2e` | 6/6 caught, 0 problems, 478 s: `p100`, `p87-suggest-guard-released-before-reread`, `p87-suggest-ingredients-reread-on-mount`, `p87-suggest-reread-removed`, `p87-suggest-reread-skipped-before-first-read`, `p89-suggest-count-before-first-read` |
| Flakiness, nothing patched | both cases `--repeat-each 20`, quiet and busy | 80/80 green; slowest attempt 11.3 s (load 13.8) against the 60 s test limit (the painted-frame wait has 10 s) |
| Third trigger (N1) | `setState` in a `useLayoutEffect` on the builder page, with the patch / without | `vi` 10/10 green, both reads / 5/5 green |
| CI on `8fcd7b3d` | `gh pr checks 100` | all pass: agent-guard, api, audit, build, defect-register, deploy-script, docs-links, e2e (34 passed), guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-e2e, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; `publish` and CodeRabbit skipped |

**`planted-defects-e2e` on `8fcd7b3d`** ([job](https://github.com/KaneNguyen03/poke-life/actions/runs/51690954790/job/159788987026), 12 min 24 s, 568 s of it installing Chromium). It decided `e2e-scope: runs: apps/web/src/shared/i18n/i18n.tsx is read by the build, the database or the e2e tests`. It used the runner and case definitions from 1ef51ea5 with `--head-cases`; `p100` was "new in this change". All three baselines passed and all 6 cases were `CAUGHT`: `p87-suggest-guard-released-before-reread`, `p87-suggest-ingredients-reread-on-mount`, `p87-suggest-reread-removed`, `p87-suggest-reread-skipped-before-first-read`, `p89-suggest-count-before-first-read`, `p100-lang-set-after-first-paint`. Summary line: `6/6 caught, 0 problems, 134 s`.

## Item 2: what the catch rests on (React 19.3.1, Scheduler 0.28.0, from the lockfile)

`root.render` runs outside any event, so the first render is `DefaultLane`. That is a blocking lane, so React renders without yielding and commits in the same Scheduler task. In `react-dom-client.production.js`:
- `commitRoot` (:12906) queues `flushPassiveEffects` with `scheduleCallback$1(NormalPriority$1, …)` (:12935).
- It then runs `flushMutationEffects()`, which inserts the tree; the observer's record and its microtask are queued here.
- Then `flushLayoutEffects()`: the fix's `useLayoutEffect` sets `lang`.
- Then `flushSpawnedWork()` (:13134). It calls `requestPaint()`. It flushes passive effects only if `pendingEffectsLanes & 3`, the sync lanes. It ends with `flushSyncWorkAcrossRoots_impl`.

`requestPaint` sets the Scheduler's `needsPaint`, so `shouldYieldToHost()` returns true. The work loop then stops before the unexpired passive task, which runs in a later `MessageChannel` task. The observer's callback runs when the commit task's stack empties: after layout effects, before passive effects. No frame enters into it. The author's account is right, and their two cases are real:
- A heading committed after the provider's first commit. Every later commit starts with `flushPendingEffects()` (:13555, :13574), so the first commit's passive effects run before it.
- A sync-lane first render, where `flushSpawnedWork` flushes passive effects inside the commit.

There is a third trigger of the same mechanism (N1): a sync re-render scheduled during the first commit. `performSyncWorkOnRoot` opens with `if (flushPendingEffects()) return null` (:13574). One theoretical gap: a passive task whose 5 s timeout ran out before the loop checks it (a commit of 5 s or more) runs in the same task. I did not see it in 196 attempts.

On `/build` at this head, the heading is in the provider's first commit. In the code, the route element is eager with no loader (`routes.tsx:30`), and `<h1>{t('bowl.title')}</h1>` renders without condition (`BowlBuilderPage.tsx:347`). In the runs, the commit-time read saw `lang: "en"` in all 64 patched attempts, which a later commit would have made impossible. There is no Suspense fallback, shell or skeleton with an `h1`. The bundle is production React (minified errors, no dev frame marker), so `StrictMode` in `main.tsx` does nothing in the e2e run. The root is created with `createRoot`, so there is no hydration path. `apps/web/src` has no other `useLayoutEffect` and no `flushSync`.

For the test to pass with the bug in again, a later pull request would have to:
- move the heading out of the first commit (lazy route, Suspense, data wait);
- or schedule a sync re-render in the first commit (N1);
- or render the first commit at sync lane, or hydrate server HTML.

Each of these makes `p100` `SURVIVED` in `planted-defects-e2e`, which fails a required check. Editing the case in the same pull request is `CHANGED`. So none of them goes unnoticed while that job runs, and it runs on every PR touching `apps/`, `packages/` or `e2e/`.

## Item 3: the observer

`document` exists when Playwright's init script runs (before the page's scripts), and a `Document` takes `childList` and `subtree`. React builds the heading's subtree with its text before inserting it, so the insert is one `childList` record and the callback finds the `h1` with text. An `h1` that is empty first gets its text by a `textContent` assignment (React's `setTextContent` with no existing text node), which is again `childList`. A later `characterData` change does not matter, because the record is taken at the first non-empty heading. A second, earlier `h1` would change the recorded heading and fail loudly, never quietly; `/build` has one `h1` and the header none.

`committed` holds at most one record: the callback pushes, then calls `disconnect()`. If it held none, the `toEqual` would fail with a readable diff once `painted` reached three. If `painted` never reaches three, `expect.poll` fails at 10 s with its count. Neither happened in 196 attempts. The `en` case still guards what the body says (a `lang` left on `vi` for an English choice), and it stays green with the patch (40/40).

## Item 7: the body

At this head the body is 38 lines with the fixed headings in order. Its corrected sentences match my figures:
- N1: "the loop at lines 158-172", and `aria-pressed` with "~200 ms … `EN`'s fill fading".
- N3: "all 17 routes in my pass on `main`, 19 of 24 Vietnamese loads in the review's", and 1,132 tests.
- N4: the `en` case's sentence.

Its verification figures agree with mine. The author saw 6 of 64 patched attempts fail on the commit-time read alone; I saw 5 of 64 in the same three sets.

CodeRabbit: the owner asked at 00:05:33. Its comment still reads "Review limit reached" (updated 00:05:41), so there are no findings to class.

## Blockers

None.

## Should fix

None.

## Notes

**N1. One more trigger for the body to name (a limit, no code).** The body says the catch "would stop holding … if passive effects ran in the commit's own task (a sync-lane first render, such as `flushSync`)". The same happens when anything on the first commit schedules a synchronous re-render, through `flushSpawnedWork` (:13134), `flushSyncWorkAcrossRoots_impl` and `performSyncWorkOnRoot` (:13574, which flushes pending effects first). I added `const [, setMeasured] = useState(false); useLayoutEffect(() => { setMeasured(true); }, []);` to `BowlBuilderPage` with `defect.patch` applied. The `vi` case passed 10/10 on both reads; without the patch it passed 5/5. In that state the bug paints no wrong frame either, and the case would report `SURVIVED`. Words I would use in the body, in place of the parenthesis: "(a sync-lane first render, or any synchronous re-render scheduled during the first commit, such as a `setState` in a `useLayoutEffect` or a ref callback, or a `flushSync`: React then runs the pending passive effects in the commit's task, the bug paints no wrong frame, and the planted case reports `SURVIVED`)". The title needs no change: it already says the builder "commits its heading".

**N2. Still standing from round one, by Kane's choice:** a second tab keeps its language until it reloads (`apps/web/src/shared/i18n/i18n.tsx:46`).

**N3. Still standing from round one, for the harness pull request:** `evals/planted/README.md:249` and `:31` still count 5 `e2e` cases where the tree has 6. No check reads that count.

## Not verified

- S1's rate on GitHub's runners beyond the two CI runs, both `CAUGHT`.
- A first commit that takes 5 s or more, the theoretical gap above.
- The heading-after-first-commit and sync-lane-first-render triggers as mutants. I read them in React's code and the author names them; I built only the third.
- The cold-load and narrow-header probes of round one. This head's web build has the same bundle hash as the head I probed then, and `i18n.tsx` is the same blob.
- CodeRabbit: no review (limit).

```json
{
  "verdict": "pass",
  "commit": "8fcd7b3da4d2e414870dfbb6f107a6df5c433e6b",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The body should name a third trigger: a sync re-render scheduled during the first commit flushes passive effects in the commit's task",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 146 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Round one's N2 stands by Kane's choice: a second tab keeps its language until a reload",
      "evidence": [{ "file": "apps/web/src/shared/i18n/i18n.tsx", "line": 46 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Round one's N5 stands for the harness PR: the planted README still counts 5 e2e cases",
      "evidence": [{ "file": "evals/planted/README.md", "line": 249 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope --pr 100 here and in CI on 8fcd7b3d: Route: fix between plan PRs. 4 changed; both case files 'new planted case (added and named)'; the merges add no file of this PR"
    },
    "tests_added": {
      "result": "pass",
      "reason": "e2e/header.spec.ts:146-167 and :317-347: the vi case now reads lang when the heading is committed and in the first three frames; red 64/64 attempts with the patch; with the en case, green 92/92 without"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's verification for 1be904c0 shows the old test passing 3 of 40 with the patch, then the new one red 64/64 with it and green 52/52 without; reproduced here"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD | grep -E '^\\+.*(//|/\\*|#)' prints nothing"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over origin/main..HEAD (4 commits): no leaks found"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "the web code is unchanged since round one (same i18n.tsx blob, same bundle hash), whose cold-load and narrow-header runs stand; this round's patched and unpatched browser runs show the catch and the fix"
    },
    "regression_case": {
      "result": "pass",
      "reason": "p100-lang-set-after-first-paint: command and catches match the new vi title exactly; CAUGHT 5/5 by the runner here, 6/6 in the tier, and CAUGHT in planted-defects-e2e on 8fcd7b3d (job 159788987026)"
    }
  }
}
```

Verdict: pass

