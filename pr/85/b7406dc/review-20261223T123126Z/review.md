# Review 6479217517 on #85

- Reviewed commit: `b7406dc753fadde1428aae8ee5c066c3553f7216`
- Submitted: 2026-12-23T12:31:26Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/85#pullrequestreview-6479217517

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit b7406dc753fadde1428aae8ee5c066c3553f7216, run in a scratch clone of that head merged with `main` (942efe8; the merged tree equals the head's tree), with every `ANTHROPIC_*` variable removed from each command.

**Pass with conditions.** Both commits do what the author says. S1 from my last review is closed: a card that draws the wrong ingredients, drops "×2", or puts "×2" on the wrong item now turns a unit test and an e2e test red. The wrapped row fixes the one large-text cell that was red on `d0cf834`, and above the container query nothing moved by a single pixel. The condition is small: the row's test runs in English only, so a row that ignored the page's language would still pass (S1).

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, typecheck | `npm ci`, `npm run lint`, `npm run typecheck` | exit 0, 0, 0 |
| Web unit | `npm test -w @poke-life/web` | exit 0: 629 passed |
| Build | `npm run build` | exit 0 |
| Large-text e2e ×3 | `npx playwright test e2e/ai-suggest.spec.ts -g "at 320 px and 200 %" --repeat-each=3` | exit 0: 3 passed |
| The same test on `d0cf834`'s panel | that one class removed, web rebuilt, the same command once | exit 1: English, 12 elements outside their card (`Avocado ×2`, `Cucumber`, `Mixed greens`, `Edamame`, `Pickled ginger`…); Vietnamese clean |
| CI on `b7406dc` | `gh pr checks 85` | 22 pass: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit; CodeRabbit `skipping` |
| The two commits | `git diff --stat d0cf834 b7406dc` | 3 files, +78 −29: `SuggestPanel.test.tsx`, `e2e/ai-suggest.spec.ts`, and one class on `SuggestPanel.tsx:284` |
| The whole PR | `git diff --stat 942efe8...b7406dc` | 7 files, +1,210 −1 = 1,211 lines; tests 353 unit + 383 e2e = 736 |
| Comments | added lines of `d0cf834..b7406dc` matched against `//`, `/*`, `{/*`, `<!--`, `#` | one match, `'<!-- -->'`, a string literal (React's text separator) in a test, not a comment |
| Secrets | `gitleaks git . --log-opts="d0cf834..b7406dc"` | no leaks |
| Body | `gh pr view 85` | 30 lines, the six headings in order; 1,211, 611 over 600, 736 tests (353 unit, 383 e2e) match; N3 is under `## Tradeoffs` |
| CodeRabbit | its comment on #85 | "Review limit reached"; no review of this head, nothing to class |

### The live scenario, from `npm run db:reset`, no key, on this head

The API ran under `strace -f -e trace=connect,sendto,sendmsg` and logged `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set`.

| Condition | Expected | Seen | Pass |
| --- | --- | --- | --- |
| First card for 700 kcal | 660–740 | 700 kcal | yes |
| Builder after "Use this bowl" | = card | 700 kcal and 105,000 ₫; ponzu ×2, rice ×2, salmon ×1 = the response's items | yes |
| `totalKcal` in the admin tab | 700 | 700 | yes |
| 4th request in a minute | rate-limit message | 200, 200, 200, 429; the message | yes |
| API outbound connections | 0 | 0: 5 connects in the scenario, 16 over all my probes, every one to this checkout's Postgres on loopback; no DNS lookup | yes |

### 1. S1: the row's tests

Each change made alone in `SuggestPanel.tsx`, then `npx vitest run src/features/ai-suggest src/features/bowl-builder` (41 tests) and, after `npm run build -w @poke-life/web`, `npx playwright test e2e/ai-suggest.spec.ts` (5 tests); reverted after each.

| # | Change | Unit | e2e |
| --- | --- | --- | --- |
| Q19 | a card drops "×n" | red: "draws each card's own ingredients with their names and "×2" for two portions…" | red: line 71, "…the second card draws its own items and its button loads them…" |
| Q20 | every card draws the first card's items | red: the same | red: line 71 |
| Q27 | each card draws the next card's items (right rows, wrong cards) | red: the same | red: line 71 |
| Q28 | "×n" sits on the item after the one with the portions | red: the same | red: line 71 |
| Q29 | "×1" shown for a single portion | red: the same | red: line 71 |
| Q30 | the row lists its items in reverse order | red: the same | red: line 71 |
| Q31 | the row names its items in English whatever the page's language | **green** | **green** |

Q19 and Q20 now each turn a test red. The new assertion is no longer true by construction for order, card or "×2": it compares every card's row, in order, with three different lists, one with "×2" on its first item (`SuggestPanel.test.tsx:268`). It is still true by construction for the language: it renders English only, so Q31 passes (S1).

### 2. The row

- **The 40 cells** (320, 340, 360, 375 and 390 px × 100, 150, 175 and 200 % text × en and vi). On the cards, each language's eight longest ingredient names and the four with the longest single word, with "×2" on two items of each card: sideways scroll 0 px in 40 of 40, split words 0, elements outside their card or the panel 0, and no word's box past its card.
- **The cell that was red on `d0cf834`.** The same probe on `d0cf834`'s panel (the one class removed) has exactly one red cell: English, 320 px, 200 %. The `UL` and the rows of "Cucumber", "Avocado ×2" and "Edamame" end past the card, and the words "Cucumber" and "Edamame" with them. Vietnamese is clean there.
- **At 320 px and 200 %**, 23 of the 24 rows (both languages) put the name under its drawing; "Xoài" still fits beside its own. Each item reads as one: a drawing, then its name below it. "×2" stays inside its item and above the next drawing, but in 3 rows it takes a line of its own under the name ("Crispy onion / ×2", "Sốt mayo cay / ×2", "Cơm gạo lứt / ×2") (N1).
- **Above the query's width nothing changed.** The panel with the API's own three cards at 100 % text, 1440 and 390 px, light and dark, en and vi: 0 differing pixels in 8 of 8 between this head and `d0cf834`'s panel, and 0 in 8 of 8 between this head and my own captures of `d0cf834` from the last review.
- **Still accessible.** In all 24 rows the drawing is inside `aria-hidden="true"`, and the name and "×n" are text.

### 3. The large-text e2e test

It is steady at the head: 3 of 3 passed. On `d0cf834`'s panel it is red (above). It now holds real rows in both languages: every catalog ingredient, by id from `/api/v1/ingredients`, is split over the three cards with "×2" on each card's first item (`e2e/ai-suggest.spec.ts:328`). The test then measures the panel in English and again in Vietnamese.

### 4. Nothing else moved

The two commits change only the three files, and the panel by one class. The live scenario passes with 0 outbound connections. The body's figures match. No comment was added. All 22 CI jobs pass. CodeRabbit did not review this head.

## Blockers

None.

## Should fix

**S1. The ingredient row's test runs in English only, so a row that ignored the page's language would pass.** `SuggestPanel.tsx:287` names each item with `localName(ingredient, locale)`. That is right today: on a Vietnamese page the rows read "Cơm sushi ×2", "Sốt ponzu ×2". But Q31 (`localName(ingredient, 'en')`) keeps unit 41/41 and e2e 5/5 green. The unit test "draws each card's own ingredients…" (`SuggestPanel.test.tsx:268`) renders English only. The e2e row check (line 71) runs on an English page, and the Vietnamese pass of the large-text test (line 328) measures layout, not words. Fix: render the same three cards once more with `panel(…, 'vi')` and expect "Cơm sushi ×2" on the second card.

## Notes

**N1. "×2" can break away from its name onto a line of its own** (`SuggestPanel.tsx:288`, an ordinary space before "×"). At 320 px and 200 % this happens in "Crispy onion ×2", "Sốt mayo cay ×2" and "Cơm gạo lứt ×2". The "×2" is still inside the item and above the next drawing, so nothing is misread. A no-break space (U+00A0) before "×" would keep it on the name's last line.

**N2. A wrapped name sits 17 px under its own drawing and 18 px above the next one** (`SuggestPanel.tsx:277` and `284`: `gap-y-2` between rows and `gap-2` inside a row, both 16 px at 200 %, before line height). The drawing-then-name order makes each item read as one, but the spacing does not help. A smaller gap inside a wrapped row would group each name with its drawing at a glance.

## The wrapped row, as a design

The design is right, and it follows S4's rule: in a narrow container the label moves under its icon before any word leaves its box. The other way to fit, a smaller drawing, would have meant a change to `shared/ui`. The fix costs one class. It applies only under the 20 rem container query (a 320 or 340 px phone, or a phone at 150 % text or more), and it changes nothing above it. At 320 px and 200 % each card becomes a column of drawings with captions: long, and not as compact as the side-by-side row at normal sizes, but every name is whole and readable. N1 and N2 are the two refinements I would make.

## Not verified

- A real model answer: I made no model call. Model-shaped answers were mocked in the browser.
- Real phones: Chromium only, at the widths above.
- CodeRabbit: "Review limit reached" on this head, so there is nothing to class.

```json
{
  "verdict": "pass with conditions",
  "commit": "b7406dc753fadde1428aae8ee5c066c3553f7216",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The ingredient row's test runs in English only, so a row that ignored the page's language would pass",
      "evidence": [
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 287 },
        { "file": "apps/web/src/features/ai-suggest/SuggestPanel.test.tsx", "line": 268 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The portion count can break onto a line of its own under the name; a no-break space would keep it with the name",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 288 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "A wrapped name sits 17 px under its own drawing and 18 px above the next",
      "evidence": [{ "file": "apps/web/src/features/ai-suggest/SuggestPanel.tsx", "line": 284 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the two commits change only SuggestPanel.tsx (one class), SuggestPanel.test.tsx and e2e/ai-suggest.spec.ts, all in plan PR 20's paths; CI plan-scope passes on b7406dc"
    },
    "tests_added": {
      "result": "fail",
      "reason": "the card's row is now pinned for card, order and portion count (Q19, Q20, Q27 to Q30 red), but not for its language (Q31 green, S1)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's closing-round log on qa-logs (pr/85/b7406dc/fix-20261223T120127Z) shows the new tests red under Q19 and Q20 and the large-text test red on d0cf834's panel, and I reproduced both"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added line in d0cf834..b7406dc carries a comment; the one match is the string literal '<!-- -->' in a test"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over the two commits: no leaks"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "made by me on b7406dc from npm run db:reset with no key: 700 kcal card, builder 700 kcal and 105,000 VND with the same items, admin totalKcal 700, 200 200 200 429 with the message, 0 outbound connections (strace)"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "this pull request fixes no escaped bug: plan-scope's route is plan PR 20"
    }
  }
}
```

Verdict: pass with conditions

