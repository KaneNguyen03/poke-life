# Review 6501474139 on #100

- Reviewed commit: `04b65e5ceefd4da4d457b34bf04253bc46d4947d`
- Submitted: 2026-12-24T22:04:08Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/100#pullrequestreview-6501474139

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 04b65e5ceefd4da4d457b34bf04253bc46d4947d, run in a scratch clone of that head merged with `main` 824329c1 (a fast-forward: the tree is the head's, 9873a651), on the shared build host.

**Verdict: pass with conditions.** The author's two claims hold when I check them my own way. The reported flash is the test's own `vi` then `en` clicks. A reader who chose English sees no Vietnamese on any cold load, and `useLayoutEffect` fixes the first frame a Vietnamese reader gets without changing anything else I measured. One condition: the new `vi` case catches the bug by racing React against the next frame, and with the bug back it passed 4 of 40 warm runs (S1).

`main` moved to dc4f142c (#98, `.claude/hooks` only) while I worked. This head still merges cleanly. I finished on 04b65e5c as briefed.

## What I ran

Logs, recordings and every probe script: [qa-logs `pr/100/04b65e5/review-20261224T220106Z`](https://github.com/KaneNguyen03/poke-life/tree/82ccd1a3fe7744220e593104e85e76276fc54154/pr/100/04b65e5/review-20261224T220106Z) (`index.md` lists them). Load is the 1-minute load average of a shared 2-core host.

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0 |
| Unit | `npm test` | exit 0: Vitest 11 + 206 + 150 + 648 = 1,015, node:test 99 + 18 |
| Build, lint again | `npm run build`, `npm run lint` | exit 0 |
| Integration | `npm run test:int -w @poke-life/api` (own database) | 343/343 |
| CI on the head | `gh pr checks 100` | 25 pass; `publish` and CodeRabbit skipped |
| Scope | `plan-scope` job log | `Route: fix between plan PRs. 4 changed.`, both case files `new planted case (added and named)` |
| Merge, secrets, comments | `git merge-tree`, `gitleaks git` (3 commits), added-line grep | tree = head's; no leaks; no comment added; nothing internal in added lines |
| SSR | `renderToStaticMarkup` / `renderToString` of `I18nProvider`, web Vitest env (`typeof document` is `undefined`) | same markup on head and `main`; no `console.error` or `console.warn`; no throw (React 19.3.1) |
| Real test, recorded | `e2e/ai-suggest.spec.ts:99` with a per-frame recorder in the fixture, `main`'s build | Vietnamese only from the `vi` click (+532 ms after "Use this bowl") to the `en` click (+948 ms); `aria-pressed` on `VI` in every Vietnamese frame |
| Same flow, clicks removed | lines 158-172 deleted; en-US browser, and vi-VN browser with English stored | 0 frames with any Vietnamese letter, from "Use this bowl" to the admin tab |
| Cold loads | every route of `routes.tsx` (18, both 404s), the "Open admin view" tab, the route error page and its `reloadDocument` load, sign-out; head and `main` | English stored, vi-VN browser: 24/24 loads English with `lang=en` from the first text frame, on both builds |
| Storage states | nothing stored in en-US, fr-FR, vi-VN; stored `fr` in en-US, vi-VN; stored `EN` in vi-VN | same language on head and `main` in every state (en, en, vi, en, vi, vi) |
| Vietnamese reader | Vietnamese stored, en-US browser, 340, 375, 1280 px | `main`: first text frame `lang=en`, Cart pill `absolute` over the badge at 340 px 5/5, at 375 px 4/5. Head: `lang=vi`, pill `static`, no overlap, 15/15 |
| First frame time | 10 cold loads of `/build` per build and state, twice | load 6.4-7.9: head median 147 / 129 ms, `main` 180 / 158 (vi / en). Load 4.3-5.7: head 98.5 / 108.5, `main` 97.5 / 146 |
| Steadiness | the two new cases `--repeat-each 20` at the head, quiet, then with two busy loops (stopped by pid) | 80/80 green; load up to 14.2; slowest 13.5 s |
| Planted case | `node evals/planted/run.mjs --tier e2e --only p100-lang-set-after-first-paint` | baseline pass, `CAUGHT` by its own `catches` line |
| Patch by hand | `git apply` of the case's `defect.patch` (blob 800fe19f, `main`'s), the two cases | `--repeat-each 20` twice: `vi` red 36/40, `en` green 40/40. 12 fresh `CI=1` runs of the case's test: 12/12 caught (24/24 attempts red) |

**Wrong changes** (each built, then judged by both new cases, 2 runs each). All 10 killed:

| Change | `vi` case | `en` case |
| --- | --- | --- |
| `lang` set in a `setTimeout` | red | green |
| `lang` set in `useEffect` again (the case's patch) | red | green |
| stored choice read in a `useEffect`, browser language first | red (English heading, `lang` en) | red (Vietnamese heading, `lang` vi) |
| heading in English until an effect runs | red | green |
| `lang` set in a `requestAnimationFrame` | red | green |
| `lang` never set | red (line 316) | green |
| `lang` effect with `[]` deps | red (line 316) | red (line 316) |
| `lang` from `navigator.languages` | red (line 316) | red (line 316) |
| `lang` hard-coded `'vi'` | green | red (line 316) |
| `index.html` `lang="vi"` plus `useEffect` | green | red (frame check) |

**CI's `planted-defects-e2e` on the head** ([job](https://github.com/KaneNguyen03/poke-life/actions/runs/51660169783/job/159687181443), 20:18:15 to 20:21:43, 3 min 28 s). The scope step decided `e2e-scope: runs: apps/web/src/shared/i18n/i18n.tsx is read by the build, the database or the e2e tests`. It ran the base's runner and case definitions (824329c1) with `--head-cases`. It judged 6 cases (`p87` ×4, `p89`, and `p100-lang-set-after-first-paint`, "new in this change"). The three baselines passed and all 6 were `CAUGHT`: `planted defects (e2e): 6/6 caught, 0 problems, 148 s`.

## Blockers

None.

## Should fix

**S1. The `vi` case catches the bug by a race, and passed with the bug in 4 of 40 runs.** `e2e/header.spec.ts:146-155` samples `lang` in `requestAnimationFrame` callbacks, and `e2e/header.spec.ts:317-324` checks the first three samples with a heading. On `main`'s code, React sometimes runs the passive effect before the first frame that has the heading. My timing probe saw this in 3 of 10 loads, then 1 of 10; the narrow probe in 2 of 9. With `defect.patch` applied by hand, `--repeat-each 20` gave:

```
quiet (load 6.2-6.5):     vi chosen in a en-US: passed 1, failed 19
two busy loops (6.1-9.6): vi chosen in a en-US: passed 3, failed 17
```

The four passes all read `lang: "vi"` on all three frames. They were warm repeats (runs 3, 9 and 17 of their batch). Run as the runner runs it (a fresh process per attempt, `CI=1`), the case was caught 12/12 at load 9.5-12.6. CI caught it once, and my runner caught it once. So I did not see the required `planted-defects-e2e` miss. But the catch rests on timing. The runner counts `CAUGHT` only when both attempts fail, so a run that passes once reports `SURVIVED` and fails a required check. A suggestion I have not tried: have the init script also install a `MutationObserver` that records `document.documentElement.lang` when the `h1` first appears. That callback runs in the task of React's commit, after `useLayoutEffect` and before any `useEffect` task, so it does not race the next frame. Keep the three-frame check as well. Then show the case red N/N with the patch, warm and fresh, before merge.

## Notes

**N1. The reported frames are the test's clicks, but their pixels can mislead.** The clicks are at `e2e/ai-suggest.spec.ts:162-165`, inside the loop at 158-172 (`vi`, then `en`); 173-176 is the slug check. In the DOM, `VI` is pressed in every Vietnamese frame. In the Playwright trace's screencast, the frame swapped 2 ms after the `vi` click ended shows Vietnamese text with `EN` still filled. 84 ms later both buttons are mid-fade. The cause is `motion-press`: a 200 ms `background-color` transition (`apps/web/src/app/theme.css:316-322`, `--duration-base: 200ms` at :235) on the language buttons. That is probably why the recording read as an English reader getting Vietnamese. No change needed. The body's "VI pressed in every Vietnamese frame" is true of `aria-pressed`, not of the first ~200 ms of pixels.

**N2. Where a reader who chose English can still see Vietnamese (not on a load, and not the reported flash).**
- Suggestion cards asked for in Vietnamese keep their name and reason in Vietnamese after a switch to English. A line under them says so (`SuggestPanel.tsx:251-285`); this is by design.
- The admin catalog editor shows both names.
- Customer names and addresses are seeded in Vietnamese.
- A second tab keeps the language it opened with until it reloads. `I18nProvider` reads the choice once (`apps/web/src/shared/i18n/i18n.tsx:46-48`) and listens to no `storage` event, while the cart does (`cart-store.ts:177`). One example: the "Open admin view" tab, opened before the reader switched. I found this by reading the code; I did not run it in a browser.

None of these is the fault reported. Kane should hear about them before being told "no Vietnamese anywhere".

**N3. Some figures in the body go further than its evidence.**
- "That happens on every route": on `main`, 5 of 24 Vietnamese cold loads (`/no-such-page`, `/admin`, `/admin/catalog`, `/admin/nope`, the route error page) already had `lang=vi` on their first text frame.
- "one frame (33-100 ms)": it is one frame, so its length depends on the host: 8-92 ms here. That fits.
- "`npm test` (1015 tests)": that is Vitest alone. `npm test` ran 1,132 tests.
- The body's `add-case.mjs` line and the evidence's "after" strips come from `2e4983b5`. That is a local commit, not on GitHub ("No commit found"), and the earlier form of the third commit, with the case named `p99` and `"pr": 99`. Its `i18n.tsx`, `e2e/header.spec.ts` and `defect.patch` content equal the head's. `p100` itself is shown `CAUGHT` by CI and by my runner.
- "17 routes" and "34 e2e tests" match: 17 counts the two 404s as one, and the CI log shows `34 passed`.

**N4. The `en` case guards little of this bug.** With the patch it stays green (40/40), because `index.html` already says `lang="en"`. It is the only case that catches a `lang` stuck on `vi` for an English choice. That covers a hard-coded `'vi'` (red at line 316, before any frame is read) and `index.html`'s default turned to `vi` while `lang` is set late (red at the frame check). Both cases catch the stored choice read in an effect. The body could say this plainly.

**N5. The case's place and the README.** The rule puts this case in this pull request. It is "a bug found after merge, which no review found" (`docs/quality/README.md`, "A fix adds the case for its bug"; `scripts/guards/README.md`, "Who adds what"). The `fix` route takes the two case files beside product files only when both are added and named under `## Scope`, which `plan-scope` printed. `harness-change` labelled the PR `harness` because `evals/` is a harness path and a case is a new check. Leaving such a case for a later harness pull request is the rule for breaks a review made or CI caught, not for an escaped bug, so #100's reading is the rule's. Meanwhile `evals/planted/README.md:249` ("5 in `e2e`") and :31 ("(5 cases)") lag the tree, which now has 6 `e2e` cases, until the promised harness pull request. No check counts cases against that README: no script reads its "Cases (" line.

## Not verified

- The browser's own validation bubbles (`required`, `type="email"` without `noValidate`) in a browser whose interface is Vietnamese. Headless Chromium has an English interface.
- N2's second-tab case in a browser.
- The popup-blocked link (`target="_blank"` to the same `/admin`) on its own.
- Sign-in with a password. Registration is switched off on this site, and I read no credentials, so the demo's sign-in and sign-out stood in.
- S1's rate on GitHub's runners: one CI run, caught.
- A first paint on an idle host. The quietest I got was load 4.3-5.7.
- CodeRabbit: the owner asked for a review of this head at 20:34. Its comment still reads "Review limit reached", so there are no findings to class.

```json
{
  "verdict": "pass with conditions",
  "commit": "04b65e5ceefd4da4d457b34bf04253bc46d4947d",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The vi case catches the bug by racing React against the next frame; with the patch it passed 4 of 40 warm runs",
      "evidence": [
        { "file": "e2e/header.spec.ts", "line": 146 },
        { "file": "e2e/header.spec.ts", "line": 321 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/82ccd1a3fe7744220e593104e85e76276fc54154/pr/100/04b65e5/review-20261224T220106Z/runs"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The reported frames are the test's clicks; their first ~200 ms of pixels still show EN filled (motion-press transition)",
      "evidence": [{ "file": "apps/web/src/app/theme.css", "line": 316 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "An English reader can still see Vietnamese in suggestion cards asked in Vietnamese, data, and a second tab opened before the switch",
      "evidence": [{ "file": "apps/web/src/shared/i18n/i18n.tsx", "line": 46 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "Body figures: not every route, 1,132 tests in npm test, add-case and after strips from local commit 2e4983b5 (case p99)",
      "evidence": [{ "file": "apps/web/src/shared/i18n/i18n.tsx", "line": 50 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The en case stays green with the patch; it guards only a lang stuck on vi for an English choice",
      "evidence": [{ "file": "e2e/header.spec.ts", "line": 307 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "The case belongs in this fix PR by the rule; the planted README's e2e count lags until the harness PR",
      "evidence": [{ "file": "evals/planted/README.md", "line": 249 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope on the head: Route: fix between plan PRs. 4 changed; both case files 'new planted case (added and named)'; the 4 paths are the ## Scope list"
    },
    "tests_added": {
      "result": "pass",
      "reason": "e2e/header.spec.ts:305-325 adds two browser cases; the vi case fails with the fix undone (36/40 warm, 24/24 fresh attempts)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's verification comment on the PR shows main's i18n.tsx: vi case failed 3 of 3 with lang en vs vi on the first frame, then 6 passed on the head"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD | grep -E '^\\+.*(//|/\\*|#)' prints nothing"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over the 3 commits: no leaks found; only .env.example is tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "items 1 and 2 run here: no Vietnamese for an English reader on any cold load or in the flow without the test's clicks; the 340 and 375 px overlap is on main's first frame and gone on the head"
    },
    "regression_case": {
      "result": "pass",
      "reason": "fix route; p100-lang-set-after-first-paint (tier e2e) added and named; its command is the e2e job's for one test and catches names the new vi case; CAUGHT in this head's planted-defects-e2e run (job 159687181443) and by my runner"
    }
  }
}
```

Verdict: pass with conditions

