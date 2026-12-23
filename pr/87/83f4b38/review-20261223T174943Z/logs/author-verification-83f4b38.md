### QA fixes for review 6482249406

Head `83f4b38`. Logs: [fix round](https://github.com/KaneNguyen03/poke-life/tree/855975289688b505b1e4da071b1042830e1191f6/pr/87/83f4b38/fix-20261223T161819Z) · [live scenario](https://github.com/KaneNguyen03/poke-life/tree/05b14ea600b231fd4221c938ac13767bd04327ae/pr/87/83f4b38/live-20261223T161819Z) (`10-table.md`).

| Finding | Status | Commit |
| --- | --- | --- |
| S1 two request rules of the re-read untested | fixed (tests) | `aac6b39` |
| S2 the closed panel's look untested | fixed (tests) | `d5861bd` |
| N2 the re-read has no bound | fixed | `14bff16` |
| N1 import cycle panel ↔ page | fixed | `c705e3c` |
| N4 fixture in id order | fixed (tests) | `83f4b38` |
| N3 the list captured at the press | left (Note, recorded by the coordinator) | n/a |

Each mutant below was made alone in `SuggestPanel.tsx`, the web rebuilt, then reverted. e2e is `npx playwright test e2e/ai-suggest.spec.ts` (`-g` on the test named).

**S1.** Test 4 now holds the re-read, presses "Show suggestions" twice meanwhile (by `click()` in the page, since the button is `aria-disabled`), and expects one suggestions request per ask. It then reloads `/build`, holding the session's refresh until the page has read the ingredients so the panel mounts on cached data, and expects one GET `/ingredients`.
- M6 (`refetchOnMount: false` dropped): exit 1 at `ai-suggest.spec.ts:358`, `reads` 2, expected 1; red 3 of 3 runs, and again on the final head.
- M13 (guard released before the re-read): exit 1 at `:336`, `asked` 3, expected 2; again on the final head.
- Head: exit 0.

**S2.** Unit, "shows nothing of its body in a closed panel…": for no answer, loading and answered, the closed body is `class="contents"` and the status `class="sr-only"`. e2e test 6: in a closed panel, the panel's content box ends at the toggle's bottom (0 px), before the answer and after it.
- M7 (status keeps its look): unit exit 1; e2e exit 1 at `:532`, 35 px, expected 0.
- M10 (closed body keeps `flex flex-col gap-5`): unit exit 1; e2e exit 1 at `:532`, 16 px.

**N2.** `readIngredientsAgain` makes one `queryClient.query({ ...ingredientsQuery, retry: false })` (`fetchQuery` is deprecated in 5.108) and races it against 3 s. Afterwards it calls `cancelQueries` on the key, so a fetch still running at the limit stops and the page's query is idle with its old list. The function never rejects, so `asking` is released and the answer published right after it, whatever it gave. A card still naming an unknown ingredient is then dropped by the view, as before.
- **The limit is 3 s.** The read is one GET of about 20 ingredients, tens of milliseconds here. 3 s allows many slow round trips and stays under the 7.4 s that three retries cost.
- New e2e test: re-read fails, then hangs, then answers. Each time 1 request each to the suggestions API and `/ingredients`, the status said once ("Finding bowls…", "Suggestions for 600 kcal: 1"), only "Known bowl" offered, and the next press goes through.
  - Before the fix: exit 1 at `:416`, 4 reads.
  - `retry: 3`: exit 1, 2 reads.
  - No limit: exit 1 at `:414`, still "Finding bowls…".
  - No cancel: exit 1 at `:416`, 2 reads where 3 are expected (the third press's re-read joined the hung fetch).
- Live (`11-reread-limit.json`, the real API's answer with one card naming an unknown ingredient): fails, 1 read, answer 30 ms after it arrived; hangs, 1 read, 3,007 ms; each said once with 2 cards.

**N1.** `ingredientsQuery` is in `bowl-builder/ingredients-query.ts`. The panel imports it from there, and the page imports it and still exports it, so `CartPage.tsx` and `CheckoutPage.tsx` stay as they are (the fix route allows 10 files; this PR has 9). A unit test walks the panel's relative imports and fails when one leads back to it: exit 1 before the move ("expected true to be false"), green after. Build before and after: the same 7 chunks, 6 byte-identical in size, the main one 653,156 → 653,160 bytes. Request counts are pinned by tests 4 and the new N2 test.

**N4.** The Tuna bowl now lists salmon before sushi rice ×2. R1 (rows sorted by id) was exit 0 with the old fixture and is exit 1 with the new one. Q19, Q20, Q27-Q33 stay red (10 of 10).

**Planted cases** on this head (`node evals/planted/run.mjs --only <id>`): `p85-suggest-card-unknown-item` CAUGHT, `p85-suggest-status-hidden-when-closed` CAUGHT; both patches apply unchanged.

**Clean clone** of `83f4b38` merged with `main` (`1d84330`), every exit 0:

| Step | Counts |
| --- | --- |
| `npm ci`, lint, typecheck | |
| `npm test` | config 99, contracts 11, domain 204, api 18 + 135, web 636 |
| build, lint again | |
| `db:reset`, `test:int` | 32 files, 341 tests |
| `test:e2e` | 30 passed |
| `e2e/ai-suggest.spec.ts` × 3 | 8, 8, 8 passed |

Guards: `pr-title.mjs` 0; `plan-scope.mjs` with the new body 0 (`Route: fix`, 9 files); `guards.test.mjs` 94/94. The push ran `plan-scope` on the old body, which did not name `ingredients-query.ts`, so it failed. The body was updated after the guard workflow had finished, so the edit cancelled no running job, and the edit runs the guards again.

**The look.** The same 16 captures against `main` (1440 and 390 px × light and dark × en and vi, open and closed, 100 % text, the API's own cards served to both builds): 14 have 0 differing pixels. The open 1440 px vi captures, light and dark, differ by 13 px each, at most 2/255 and 1/255. Those pixels are the anti-aliased corners of the "Không hải sản" chip, which no commit touches; the CSS, fonts and images are byte-identical. A second capture of the head differs from the first by 0 px. A build of the N2 commit differs from both at that cell by 110-116 px, at most 2/255, so I read it as raster noise. No change touches layout, so the 40 cells were not repeated.

**Live**, no key, all pass: card 700 = builder 700; admin `totalKcal` 700; 200, 200, 200, 429 with the message; 9 `connect()` calls, all to this checkout's Postgres on loopback, no DNS. The catalog change gave 1 re-read and 3 cards whole. The closed panel's region said the answer at 2,076 ms, and nothing more on reopen. No screen reader was run.

