# Review 6487801473 on #89

- Reviewed commit: `31249ec1f51a7cd3653ddb08f0007d671568aa7d`
- Submitted: 2026-12-23T22:21:32Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/89#pullrequestreview-6487801473

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 31249ec1f51a7cd3653ddb08f0007d671568aa7d, run in a fresh scratch clone on codebox (the head merged with `main` 7385f18 is the head itself: same tree `b5d9358`).

**Verdict: pass with conditions.** The change does what #87's S1 and N1 asked: X2 now turns the early-press test red, the 5 s clock is gone, every CI job is green and the test held in 20 of 20 runs here. One condition (S1): the test still passes a panel that says "Suggestions for 600 kcal: 3" and shows three cards with none of their items while the builder's first read is still held. That breaks the title's "the cards of the answer … appear after the read", and the body's "one waiting line while the cards cannot be shown whole, then the count".

Logs: [`qa-logs` pr/89/31249ec/review-20261223T222039Z](https://github.com/KaneNguyen03/poke-life/tree/96972031f7526cee03551d79d4094c9fbc0c350d/pr/89/31249ec/review-20261223T222039Z); its `README.md` maps each check to its log.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: web 636, api 135 (+ 18 `dev-env` node tests), domain 204, contracts 11, config 99 |
| Build, then lint | `npm run build`; `npm run lint` | exit 0; exit 0 |
| e2e suite | `npm run test:e2e` | 30 passed (2.7 min); the changed test 2.4 s |
| Guards | `guards.test.mjs`; `plan-scope.mjs --pr 89`; `pr-title.mjs`; `no-exists-only-tests.mjs` | 94/94; `Route: fix between plan PRs. 1 changed.`; `PR title ok`; 120 checked, 0 refused |
| CI on `31249ec` | `gh pr checks 89`, run head SHAs, job logs | all 22 jobs pass, every run on `31249ec`; e2e log: `30 passed (1.0m)`, no flaky, the changed test 985 ms; `planted-defects`: 58 `CAUGHT`, nothing else |
| Scope | `git diff --name-only origin/main...31249ec` | `e2e/ai-suggest.spec.ts` only; `-- apps packages` prints nothing |
| Hygiene | added-comment grep; tracked `.env`; `gitleaks git . --log-opts=origin/main..HEAD` | none; none; `no leaks found` |
| Steady | `npx playwright test e2e/ai-suggest.spec.ts` × 20, runs 11-20 with two busy loops of mine | 20 of 20 exit 0, `8 passed` each; slowest run 92.6 s (run 16, busy); slowest early-press test 7.1 s; load 4.8-6.0 at each start |

### What `main`'s panel says in this test (item 2)

An init-script `MutationObserver` recorded the page from load, beside the test's own recorder. In order, with the order of events (one run, ms from the test's start):

| ms | Event | Panel status | Builder line | Cards (items each) | Rows |
| --- | --- | --- | --- | --- | --- |
| 2714 | panel opens | `""` | Loading the ingredients… | 0 | 0 |
| 2731 | first `GET /ingredients` intercepted, held on the gate | | | | |
| 2915, 3008 | poll sees `reads === 1`; recorder installed | | | | |
| 3185-3209 | press, `POST /ai/bowl-suggestions` sent | Finding bowls… | Loading the ingredients… | 0 | 0 |
| 3355-3375 | answer 200 (3 bowls); test sees "Loading the ingredients…"; releases the read | | | | |
| 3399 | `GET /ingredients` 200 | | | | |
| 3431 | one snapshot | Suggestions for 600 kcal: 3 | (gone) | 3 (3, 4, 4) | 20 |

- The test's recorder got `["Finding bowls…","Suggestions for 600 kcal: 3"]`: exactly the expectation, each line once.
- The panel says nothing on opening (`""`), so starting the recorder after the open loses nothing. It starts before the press, so it sees the waiting line.
- No line a customer needs is missing: while the read is held, the builder says "Loading the ingredients…" in its own status region (`BowlBuilderPage.tsx:373`), outside the panel.
- Nothing in the expectation comes from the panel: `found` is built from the API's answer (`:385`, `:390`), and "Finding bowls…" is a literal.

### Wrong panels (item 3)

Each change is to `SuggestPanel.tsx` alone, then a web build, `npx vitest run` in `apps/web`, and the whole e2e file. The patches are in the logs (`mut/`), the runner is `scripts/mutate.sh`.

| Wrong panel | Web units (636) | e2e file (8 tests) | `:361`, the changed test |
| --- | --- | --- | --- |
| X2: `catalog.data !== undefined &&` in the re-read's condition | green | 1 red: `:361` | **red**: `+ "No bowl on the menu fits 600 kcal …"` between the two lines |
| The waiting line never said (`setAnswer({ kind: 'loading' })` removed) | green | 6 red: `:71`, `:175`, `:211`, `:266`, `:361`, `:467` | **red**: `- "Finding bowls…"` |
| The found line said twice (`""`, then the answer again, 50 ms apart) | green | the same 6 red | **red**: `+ ""`, `+ "Suggestions for 600 kcal: 3"` |
| "No bowl on the menu fits…" said after the found line, then the found line again | green | 5 red: `:71`, `:211`, `:266`, `:361`, `:467` | **red**: `+ "No bowl…"`, `+ "Suggestions…: 3"` |
| The found line said before the cards can be shown whole (`ingredients.length === 0 \|\|` in `madeOf`, `:72`) | green | **8 green** | **green** (S1) |
| Mine A: the waiting line said only once the answer has come | green | 5 red: `:71`, `:175`, `:211`, `:266`, `:467` | green |
| Mine B: the status counts the cards it does not offer | 1 red: `:325` "offers no card that names an ingredient…" | 1 red: `:266` | green |

### The gate (item 4)

- The test holds no fixed wait: no `setTimeout` and no `waitForTimeout` in `:361-395`. The order above shows the press while the read is held, then the answer, the loading line, the release and the rows.
- Read released before the press (`firstRead.resolve` moved above the click): red in 14.2 s, `expect(locator).toBeVisible() failed … getByText('Loading the ingredients…') … element(s) not found`.
- Read never released (the resolve removed): red in 16.4 s, status `Expected: "Suggestions for 600 kcal: 3"`, `Received: "Finding bowls…"`.
- The builder's read never reaches the route (`/ingredients/` in `ingredients-query.ts`): red in 14.6 s at `:382`, `expect.poll … Expected: 1 Received: 0 … Timeout 10000ms exceeded`. It fails on the line that says why; it does not hang until the 60 s limit.

### Earlier tests (item 6)

- M6 (`refetchOnMount: false` dropped): `:266` red (`expect(reads).toBe(1)`, received 2), 7 green.
- M13 (`asking.current = false` before the re-read): `:266` red (`expect(asked).toBe(2)`, received 3), 7 green.
- The diff touches `:361-395` only; no other test of the file changed.
- X2 on `main`'s test file: `8 passed (53.8s)`, its early-press test green in 7.7 s. That is the hole this PR closes.

### The reasons under `Tradeoffs` (item 7)

- "No planted job can run a Playwright check": true of each case job in `.github/workflows/planted-defects.yml`. `planted-defects` and `planted-defects-v1` run `npm ci` and the runner: no Chromium, no build, no database. `planted-defects-db` adds Postgres and `db:migrate`, but no Chromium and no build. The e2e config starts `node dist/main.js` and `vite preview` (`playwright.config.ts`), so a baseline run would fail, as the body says. A case's `check.command` is free bash, so it could install Chromium and build in itself, but not inside the runner's 240 s per check. `evals/planted/README.md` already lists "a full build and a booted API" as over the PR budget.
- "`SuggestPanel.test.tsx` cannot press while the read is held": true. `apps/web` has no DOM environment (no jsdom, happy-dom or Testing Library in `node_modules`). The file renders `SuggestPanelView` with `renderToStaticMarkup`. The press handler is in `Asker`, which is not exported (`SuggestPanel.tsx:331`), and `SuggestPanel` renders nothing while the session is unknown (`:415`). Reaching it needs an install or a change to product code.
- `evals/planted/README.md`, "Adding a case": it names a reason in the body only for an escaped bug whose fix is too large. The review skill and `docs/quality/README.md` accept a reason for no case in the body in general. X2 is a break a review made, and the README sends those to a harness PR after merge.
- X2 should get a case, and so should S1's wrong panel once a test catches it. That needs a planted tier that installs Chromium, builds, resets a database and runs one e2e test by `-g`, with a per-check budget above 240 s. It could be scoped like `planted-defects-db`, to PRs that touch `apps/web/src/features/ai-suggest/`.

### Scope and hygiene (item 8)

- One file. `plan-scope` prints `Route: fix between plan PRs. 1 changed.`; with a `test(web): …` title it exits 1 ("takes none of the routes"), as the body says.
- The commit subject is `test(web): …`, 117 characters, under a `fix(web)` title. No rule speaks of commit messages: `pr-title` reads the title only, and #87's merged commits did the same (`5086f15d test(web): …`). `main` keeps merge commits, so the subject lands as written.
- The body is 34 lines, attribution included, with the six headings in order. Its figures match mine, except one (N2).
- CodeRabbit: asked at 20:52 UTC; its comment says "Review limit reached", and it posted no review. There are no findings to class.

## Should fix

**S1. The early-press test passes a panel that says the count and shows the cards before the builder's first read, with no items on them.**
- **Where:** `e2e/ai-suggest.spec.ts:394` checks the lines said; nothing checks what the cards show when the found line is said.
- **Wrong panel:** in `SuggestPanel.tsx:72`, `madeOf` gets `ingredients.length === 0 ||` (an empty list counts as knowing every ingredient). The press then skips the re-read, and the view keeps every card.
- **What catches it:** nothing. `npx playwright test e2e/ai-suggest.spec.ts`: `8 passed (45.8s)`; `npx vitest run` in `apps/web`: `Tests 636 passed (636)`.
- **What a customer sees** (the same probe, this panel), 48 ms before the test released the read:

```
page@2701 ms {"panelStatus":"Suggestions for 600 kcal: 3","builderLine":"Loading the ingredients…","rows":0,"cards":3,"cardItems":[0,0,0]}
page@2935 ms {"panelStatus":"Suggestions for 600 kcal: 3","builderLine":"","rows":20,"cards":3,"cardItems":[3,4,4]}
test recorder: ["Finding bowls…","Suggestions for 600 kcal: 3"]
```

- The test released the read at 2749 ms, after the found line. With a slower read, the empty cards stay up for as long as the read takes.
- **Why it is this PR's:** the title now says "the cards of the answer … appear after the read". The body says the panel gives "one waiting line while the cards cannot be shown whole, then the count". The test pins neither.
- **Fix:** record, with each status line, what the cards show. For example, the recorder's callback also pushes `[...panel.querySelectorAll('[data-testid="suggestion"]')].map((c) => c.querySelectorAll('li[data-slug]').length)`. Then expect the found line to come with every card whole: `answer.suggestions.map(({ items }) => items.length)`. On `main`'s panel the status and the cards render in one commit of `SuggestPanelView`, so this holds there (the probe: `[3,4,4]` in the same snapshot as the found line). A check before the release (`toHaveCount(0)`) would race with the panel's handling of the answer, so it is not enough on its own.

## Notes

**N1. The gate repeats a fixture.** `e2e/fixtures.ts:64` has `holdRequests`, which holds every matching request until `release()`. This test holds only the first read (`:370-379`). Both behave the same on a correct panel. A matter of taste; no change needed.

**N2. One figure in the body is attributed to the wrong workspace.** "config 99 + 18": config runs 99 tests. The 18 are the api workspace's `node --test ../../scripts/dev-env.test.mjs` (`apps/api/package.json`, `test`), run before its 135. The totals are right.

**N3. The changed test does not pin when the waiting line comes.** Under mine A ("Finding bowls…" only once the answer has come), `:361` stays green; `:71`, `:175`, `:211`, `:266` and `:467` catch it. No change needed.

## Not verified

- No screen reader. "Said" means the status region's text changed, as the test's `MutationObserver` records it.
- Chromium only, on codebox. I did not reproduce a CI runner's speed; CI's own e2e run passed with no retry.
- That a planted e2e case would come out `BASELINE_FAILS`: read from the workflow, the runner and the Playwright config, not run on a CI runner.
- CodeRabbit had not reviewed this head when I posted.

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "31249ec1f51a7cd3653ddb08f0007d671568aa7d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the early-press test passes a panel that says the count and shows three cards with no items while the builder's first read is held",
      "evidence": [
        { "file": "e2e/ai-suggest.spec.ts", "line": 394 },
        {
          "command": "madeOf gets 'ingredients.length === 0 ||' (SuggestPanel.tsx:72); npx playwright test e2e/ai-suggest.spec.ts; npx vitest run (apps/web)",
          "output": "8 passed (45.8s); Tests 636 passed (636); probe: found line with cardItems [0,0,0] and rows 0 before the release"
        }
      ]
    },
    { "id": "N1", "severity": "note", "title": "the gate repeats the fixture's holdRequests", "evidence": [{ "file": "e2e/fixtures.ts", "line": 64 }] },
    { "id": "N2", "severity": "note", "title": "the body puts the api workspace's 18 dev-env tests under config", "evidence": [] },
    { "id": "N3", "severity": "note", "title": "the changed test does not pin when the waiting line comes; five other tests do", "evidence": [] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "one file, e2e/ai-suggest.spec.ts; plan-scope: Route: fix between plan PRs. 1 changed.; ## Scope names it" },
    "tests_added": { "result": "pass", "reason": "the changed test is red under X2, where main's test file is green; S1 is a gap that remains, not a missing test" },
    "failing_first": { "result": "pass", "reason": "the author's x2-new-repeat10.log: 10 failed under X2; gate-main-1.log: 1 passed on main's panel; reproduced here" },
    "no_comments": { "result": "pass", "reason": "no added line matches the comment grep" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD: no leaks found; no .env tracked" },
    "live_scenario": { "result": "pass", "reason": "the changed test ran in Chromium with no key: read held, press, answer, loading line, release, rows, in that order; 20 of 20 runs green" },
    "regression_case": { "result": "n/a", "reason": "fix route with no new case; the body gives the reason: 'X2 has no planted case. No planted job can run a Playwright check'" }
  }
}
```

Verdict: pass with conditions

