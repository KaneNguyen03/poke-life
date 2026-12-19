# Review 6424533422 on #71

- Reviewed commit: `94ea11e1a807b683a4eee0fd9aaf63dee55aaf24`
- Submitted: 2026-12-19T15:31:29Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/71#pullrequestreview-6424533422

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit 94ea11e1a807b683a4eee0fd9aaf63dee55aaf24, run in a scratch clone of that commit on codebox (`origin/main` `ef6b8a9` already merged; `git merge-tree --write-tree origin/main HEAD` is the tested tree `55056ab`), with its own database and ports.

**Verdict: pass.** S1 to S5 of the first review are fixed. Each S1–S4 case I wrote is red at `5c4a36e` and green here, in the same clone from `npm run db:reset`. All eleven surviving mutants are now killed, each by the test the author names, and so is a revert of each S1–S4 fix. The new e2e spec signs in as the real admin, on a fresh seed in CI, and passed on all five of its local runs here. The live scenario, the whole e2e suite and every check still pass. The shared `api-error.ts` change is one optional field that only the catalog reads, and sign-in and checkout refusals behave as before. What remains are Notes.

### What I ran

| Check | Command | Result |
| --- | --- | --- |
| lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| unit | `npm test` | exit 0: web 527 (was 519), API 116, domain 191, contracts 11 |
| build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0; `CatalogPage` is a 17.2 kB lazy chunk |
| integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0, 268 passed |
| e2e, whole suite | `npm run test:e2e` | exit 0, 18 passed |
| the new spec, three more times | `npx playwright test e2e/catalog.spec.ts --repeat-each=3` | exit 0, 9 passed (no reset between runs); once more after the mutants, 3 passed |
| guards | `guards.test.mjs`, `no-exists-only-tests.mjs`, `harness-change.mjs`, `no-env-files.sh` | 90/90; exit 0 each |
| scope | `node scripts/guards/plan-scope.mjs --pr 71` | exit 0: 15 changed, 6 outside 15's paths, each named in `## Scope` (the new two: `api-error.ts`, `e2e/catalog.spec.ts`; `routes.test.tsx` sits beside `routes.tsx`) |
| title | `pr-title.mjs --title "feat(admin): catalog management"` | exit 0 |
| secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"` | 2 commits scanned, no leaks |
| CI on `94ea11e` | check runs of the commit | every job passed. CI: `api`, `audit`, `build`, `e2e` (18 passed on its first attempt, no retry), `lint`, `migrate-diff`, `typecheck`, `unit`. pr-guards: `guards-selftest`, `harness-change`, `plan-scope`, `pr-title`, `secret-scan`. planted-defects: `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`. And `qa-scripts`, `agent-guard`, `defect-register`, `docs-links`. pr-guards' first run failed `plan-scope` on the body before its `## Scope` edit; the two runs after the edit passed. `CodeRabbit` is "skipped" (N4) |

**S1 to S4, red then green** (my cases, the same script on both commits, each from `npm run db:reset`; Chromium, en and vi pages):

| Case | `5c4a36e` | `94ea11e` |
| --- | --- | --- |
| S1, seaweed salad's price "45.000" | `type=number`; sent `priceVnd: 45`; stored 45 (en and vi) | `type=text inputmode=numeric`; nothing sent; the price field `aria-invalid`, "Enter a whole number, 0 or more." (vi "Nhập một số nguyên từ 0 trở lên."), focused; stored price unchanged |
| "45,000" / "45 000" / "045000" | 45000 / 45000 / 45000 | refused on its field / 45000 / 45000 |
| "-5" | refused on its field | refused on its field |
| an empty price on an edit | no `priceVnd` key, saved (N2) | the same (N2) |
| a kcal of "1.000" | sent 1, stored 1 | refused on its field |
| a new side at "45.000" | created at 45 ₫ | nothing sent, refused on the price |
| S2, Enter on cucumber's Archive, then Enter | focus on "Archive"; `POST …/archive`; cucumber archived | focus on "Keep it"; nothing sent; cucumber kept; Shift+Tab reaches "Archive"; Escape returns focus to the row's Archive |
| S3, the archive sentence | the product sentence for every ingredient, en and vi | an ingredient no bowl holds: "Customers can no longer add it to a bowl, and you cannot bring it back here. Signature bowls that hold it keep it until you change their recipe." One bowl (tempura flakes) adds "Bowls that hold it now: Spicy Tuna."; two (tuna): "Salmon & Tuna Duo, Spicy Tuna."; three (edamame): "Classic Salmon, Garden Tofu, Teriyaki Chicken."; the same in Vietnamese with the Vietnamese names. With Garden Tofu archived and Teriyaki Chicken unavailable: "Classic Salmon, Teriyaki Chicken.". A product keeps "It stops being sold for good…" |
| S4, Spicy Tuna's recipe with two archived ingredients (tempura flakes, seaweed salad) | `invalid: []`, the alert "Check the fields and try again.", focus on Save | both portion fields `aria-invalid` with "Archived: set it to 0." in their `aria-describedby`, focus on the first in the form, no alert, tuna kept at 1. Set both to 0 and save: saved, focus on the row, 4 items, 488 kcal |

**Mutants** (the review's changes adapted to the new lines; unit: `npm test -w @poke-life/web`; e2e: the web rebuilt, then `npx playwright test e2e/catalog.spec.ts`; the unmutated control afterwards: 3 passed):

| # | Change | Result |
| --- | --- | --- |
| M2 | `CatalogPage` ignores `sandboxId` | killed by `gives the real admin the write controls and a demo admin the banner instead, from the admin slot's session` |
| M19 | the sandbox check inverted | killed by the same test |
| M5 | an edit does not prefill the tags | killed by `sends the whole rendered edit of an unavailable, tagged ingredient back unchanged` |
| M6 | the availability checkbox always checked | killed by the same test |
| M13 | availability sends the current value | killed by `asks for the opposite of an ingredient's availability` |
| M18 | the route moves to `/admin/catalogue` | killed by `serves /admin/catalog from the catalog page, loaded with the admin chunk` |
| M4 | the editor's kcal does not follow the inputs | e2e: killed by `the recipe editor's kcal follows the portions as they are typed` |
| M7 | a refusal resets the form | e2e: killed by `a taken slug keeps the dialog open, every typed value, and focus on the slug field` |
| M15 | a refusal does not focus its field | e2e: killed by the same test |
| M8 | focus lost after a save or an archive | e2e: killed by `a save puts focus on the row's name, a double click writes once, and an archive asks on Keep it` |
| M14 | the double-click guard removed | e2e: killed by the same test |
| R1 | S1 reverted (`Number(digits)`) | killed by `reads a price or a kcal as digits only: "45.000" is refused on its field, "45 000" is 45000` |
| R2 | S2 reverted (no `data-autofocus`) | killed by `opens the archive dialog on "Keep it", and a form dialog on no button` |
| R3 | S3 reverted (the product sentence for all) | killed by `says what archiving an ingredient does, naming the signature bowls that hold it` |
| R4 | S4 reverted in the shared file (`ApiError.from` drops `errors`) | killed by `marks the portion of an ingredient the API refuses in a recipe, with what to do` |

**The new e2e spec.** It signs in at `/admin/login` as `admin@dev.poke`, with the password read from the root `.env` that `dev-env` writes, and opens Catalog from the admin navigation. `npm run test:e2e` runs `pretest:e2e` (`npm run build && npm run db:reset`) first, so in CI it starts from the seed. It does not depend on a reset between runs: it creates one ingredient under a unique slug and archives it. It passed in the suite, three more times without a reset, and once after the mutants. It reads two seed facts: edamame's slug, and Classic Salmon at 843 kcal, 663 with one salmon.

**`api-error.ts`.** It adds one optional constructor field, `errors`, filled from the parsed problem: the smallest change that lets `attempt` see `recipe.<n>.ingredientId`. No other reader uses it. Checkout reads `totals`, which keeps its third position; sign-in, the orders board and pay read `code`. Their tests pass, all 527 of the web's. Live: a wrong password at `/login` gets `401 INVALID_CREDENTIALS` and "Wrong email or password.". At `/checkout`, raising miso soup's price by 5,000 ₫ after the cart was filled gets `409 CART_STALE`, the panel shows "Prices changed since you filled your cart.", and confirming places the order (`apierr-live`).

**Live scenario at `94ea11e`, from `npm run db:reset`.**

- Edamame marked unavailable as `admin@dev.poke`: `PATCH {"isAvailable":false}`, and focus stays on the button.
- `/build`, once loaded, lists edamame as "Unavailable" with Add disabled. My first count ran before the list loaded and read 0; `live-03b` is the count after load.
- The curl order gets `409 INGREDIENT_UNAVAILABLE`.
- The demo admin's tab shows the banner and 0 buttons, forms or dialogs, with Catalog `aria-current`. All 11 catalog writes by curl as that demo admin get `403 DEMO_READ_ONLY`, and the catalog's hash is unchanged. The demo admin reads the same catalog as the real admin.
- The author's additions as in the first round, with integer bodies and no `imageUrl` in any of the 10 writes.
- Kcal: 645 for the new bowl, and 593 and 2,539 in the editor, the API, `POST /bowls/quote` and the menu. 9,065 at ×5 in the editor, the API and the menu.
- After the rename, the hero alt is still "Salmon poke bowl, from above".

**Large text.** 6 views × 5 widths × 4 sizes × 2 languages = 240 cells: the page, and the ingredient, menu-item, recipe, archive (avocado, five bowls named) and refused-recipe dialogs. No page scrolls sideways. The changed dialogs are clean in every cell. The only paint-past is the shared kcal pill with a four-digit value at 320 px and 200 % (first review N7). The `<img>` hits are photo crops clipped by their circle.

**Runs of the first round I did not repeat.** The keyboard probe of every dialog (Tab kept inside, 44 px targets), now partly covered by the e2e spec and by S2's Shift+Tab and Escape. The lists at 51 and 200 items. The two-tab overwrite. The cart and checkout holding an unavailable ingredient. The API-down and archived-in-another-tab refusals. The 8 mutants already killed in round one, and the four CI-job breaks. None of these paths changed in `94ea11e`, except the error branch of `WriteForm`, which the S1 to S4 cases and M7/M15 cover.

### Blockers

None.

### Should fix

None.

### Notes

**N1. The plan's edamame sentence is still the one to change, in a docs PR.** Unchanged since the first review's N1: the product follows design §7.4.6, and `/build` lists edamame "Unavailable" with Add disabled. The body says the same under Tradeoffs.

**N2. The first review's other Notes stand.** This commit does not touch them, and none blocks:

- the overwrite on edit;
- a cleared number field on an edit is dropped, not refused (seen again here, en and vi: no `priceVnd` key, the dialog closes);
- a side's kcal "reported late" is only partly true;
- a product archived in another tab can still be edited;
- the repeated dialog frame;
- the four-digit kcal pill (seen again at 320 px, 200 %);
- no undo for an archive, now behind a confirmation that opens on "Keep it";
- recipes beyond the bowl rules;
- 200 items with no search;
- CodeRabbit's minor items from round one (the stale kcal preview, the hidden refetch error, the slug and limit wording, required fields not announced).

The size is now 2,107 changed lines against the plan's 600, and every figure in the body matches the diff: page 802, logic 319, tests and fixtures 836 (e2e 106), strings 126, others 24. The body is 38 lines with the six headings in order.

**N3. The refusal of "45.000" could say what to change.** "Enter a whole number, 0 or more." reads oddly to a Vietnamese admin, for whom 45.000 is a whole number. "Digits only, without dots or commas, as in 45000" (vi "Chỉ nhập chữ số, không dấu chấm hay dấu phẩy, ví dụ 45000") would say what to change. The input stays and has focus, so nothing is lost.

**N4. CodeRabbit has not reviewed `94ea11e`.** The author asked at 14:37 UTC. Its summary says "Review limit reached", and its check run on this commit reads "Review skipped". I posted nothing to it. Its findings on `5c4a36e` were classed in the first review.

### Evidence

Logs, redacted: [qa-logs `pr/71/94ea11e/review-20261219T152935Z`](https://github.com/KaneNguyen03/poke-life/tree/82c61886d99d427f4221951b2334371ead6cfbd4/pr/71/94ea11e/review-20261219T152935Z). It holds every command's log, `s-cases-old`/`s-cases-new`, the live probes, `apierr-live`, the sweep, `mutants-r2.jsonl` with its control, and the scripts. The screenshots stay on the review host.

### Checklist

- `scope`: pass. `plan-scope.mjs --pr 71` exits 0: 15 files, 9 inside 15's paths with `routes.test.tsx` beside `routes.tsx`, and 6 named in `## Scope`. `api-error.ts` is named with its reason (S4), and so is `e2e/catalog.spec.ts` (S5). Nothing in `theme.css`, `shared/ui`, the header, the builder, cart, checkout pages, the orders board, `apps/api/**`, `packages/**` or any `eslint.config.*` changed.
- `tests_added`: pass. Each fix has its test: S1 `reads a price or a kcal as digits only…`, S2 `opens the archive dialog on "Keep it"…` and the e2e `toBeFocused`, S3 `says what archiving an ingredient does…`, S4 `marks the portion…`. So does each of the 11 survivors (table above).
- `failing_first`: pass. The author's comment shows each case red at `5c4a36e` and green at `94ea11e`, and each mutant and revert red. I reproduced S1 to S4 red then green myself, and killed all 15 again.
- `no_comments`: pass. No added line in `origin/main..94ea11e` holds `//`, `/*`, `{/*`, `#` or `<!--` as a comment.
- `no_secrets`: pass. gitleaks finds nothing in the 2 commits. The commit message, the body, the QA-fixes comment and the author's 32 new files on `qa-logs` hold no private path, address, port or token: ports and database names are masked, and the only password is `.env.example`'s public dev one. My logs were redacted and scanned before the save.
- `live_scenario`: pass. It ran at this head from `npm run db:reset`, with its output in the logs. Both pass conditions hold except the plan's stale `/build` sentence (N1).

### Not verified

- Firefox and Safari: they handle `inputmode="numeric"` text fields differently on phones; I used Chromium only.
- A real screen reader.
- CodeRabbit's review of this head: none exists.
- The runs listed above that I did not repeat.

### Verdict record

```json
{
  "verdict": "pass",
  "commit": "94ea11e1a807b683a4eee0fd9aaf63dee55aaf24",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The plan edamame sentence is still the one to change, in a docs PR (design 7.4.6 is right)",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 545
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The first review Notes stand: overwrite on edit, a cleared number field dropped, the four-digit kcal pill and the rest",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/catalog-admin.ts",
          "line": 133
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The refusal of \"45.000\" could say digits only, without dots or commas",
      "evidence": [
        {
          "file": "apps/web/src/shared/i18n/locales/en.json",
          "line": 78
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "CodeRabbit has not reviewed 94ea11e (review limit reached, check run skipped)",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope exits 0: 15 files, 9 in plan PR 15 paths, 6 named in ## Scope, api-error.ts (S4) and e2e/catalog.spec.ts (S5) among them"
    },
    "tests_added": {
      "result": "pass",
      "reason": "each S1-S4 fix and each of the 11 survivors has a test that kills its mutant or revert (mutants-r2.jsonl)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's comment shows each case red at 5c4a36e and green at 94ea11e; I reproduced S1-S4 red then green and killed all 15 again"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added line in origin/main..94ea11e holds a code comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on 2 commits; commit, body, fix comment and 32 new author logs hold no private detail; my logs redacted and scanned"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "ran at 94ea11e from npm run db:reset with output in the logs; the stale /build sentence is N1"
    }
  }
}
```

Verdict: pass

