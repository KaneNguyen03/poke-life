# Review 6424012920 on #71

- Reviewed commit: `5c4a36e6aad3879487a0357257a2271b0c013415`
- Submitted: 2026-12-19T13:49:00Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/71#pullrequestreview-6424012920

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 5c4a36e6aad3879487a0357257a2271b0c013415, run in a scratch clone of that commit on codebox (merged with `origin/main` `ef6b8a9`: no change, the head already holds it), with its own database and ports.

**Verdict: pass with conditions.** Every automated check passes at this head. The page relies on the API's rule for a demo admin: all 11 catalog writes I sent as one were refused with 403. No form sends `imageUrl`, and the editor's kcal equals the stored kcal and `POST /bowls/quote`. Five things should change before merge, though:

- a price typed "45.000", as the Vietnamese page writes it, is saved as 45 ₫;
- the archive dialog opens on its destructive button, so Enter, Enter archives for good;
- the archive sentence is not true for an ingredient a bowl holds, and that bowl's recipe then fails with a message that names no field;
- 11 of 19 wrong changes survive the tests, including the page's own sandbox check.

The merge commit `5c4a36e` touches no file of this PR: all 12 files have the same blob at `4742edb`, and `git merge-tree --write-tree origin/main HEAD` gives the tree I tested (`a665035`).

### What I ran

Clean clone of `5c4a36e` (`scripts/qa/scratch.sh new 5c4a36e…`), `npm ci` from the lockfile, one heavy step at a time with the 1-minute load at 6 or less.

| Check | Command | Result |
| --- | --- | --- |
| lint | `npm run lint` | exit 0 |
| typecheck | `npm run typecheck` | exit 0 |
| unit | `npm test` | exit 0: web 519, API 116, domain 191, contracts 11 |
| build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 (Vite's >500 kB warning is about the main bundle; `CatalogPage` is its own 16.5 kB lazy chunk) |
| integration | `npm run db:reset`, `npm run test:int -w @poke-life/api` | exit 0, 268 passed |
| e2e, whole suite | `npm run test:e2e` | exit 0, 15 passed |
| guards self-test | `node scripts/guards/guards.test.mjs` | 90/90 |
| scope | `node scripts/guards/plan-scope.mjs --pr 71` | exit 0: plan PR 15, 12 changed, 4 outside, each explained in `## Scope` |
| title | `node scripts/guards/pr-title.mjs --title "feat(admin): catalog management"` | exit 0 |
| other guards | `no-exists-only-tests.mjs`, `harness-change.mjs`, `no-env-files.sh` | exit 0 each |
| secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts="origin/main..HEAD"` | no leaks (1 commit; the merge has no diff of its own) |
| CI on `5c4a36e` | `gh pr checks 71` | 23 jobs pass, `review-verdict` skipped |
| live scenario | below, from `npm run db:reset` | ran; the plan's one stale sentence is N1 |

**Live scenario** (dev servers on this clone's ports, Chromium at 1440 and 390 px):

| # | Step | Result |
| --- | --- | --- |
| 1 | `npm run db:reset` | exit 0, 20 ingredients, 10 products |
| 2 | `admin@dev.poke` at `/admin/login` marks edamame unavailable | `PATCH /admin/ingredients/:id {"isAvailable":false}`; the row reads "Unavailable · Mark available"; focus stays on that button |
| 3 | `/build` after a reload | edamame is still listed: `data-available="false"`, "Unavailable", Add disabled (N1) |
| 4 | a curl order with edamame | `409 INGREDIENT_UNAVAILABLE`; `POST /bowls/quote` gives `UNAVAILABLE_INGREDIENT` |
| 5 | "Try the demo", "Open admin view", Catalog | the banner shows; `main` has 0 buttons, 0 forms, 0 dialogs; 20 rows and 10 items; the nav marks Catalog `aria-current="page"` |
| 6 | the demo admin's writes, by curl | 11 of 11 refused with `403 DEMO_READ_ONLY`: create, edit and availability of an ingredient, its archive, a side and a bowl created, a product edited, an `imageUrl` set, a recipe, a product archived, an invalid body. The catalog's hash is the same before and after. The demo admin reads the same catalog as the real admin (same hash), which is what the banner says |
| 7 | the author's additions | a new ingredient is offered on `/build`; a new side is on the menu at 90 kcal; spicy-tuna with tuna ×1 is 593 kcal in the editor, the list, the menu and `POST /bowls/quote`; gyoza archived leaves the menu; after a rename to "Classic Salmon Deluxe" the hero alt stays "Salmon poke bowl, from above" with the shipped photo, and the card's alt follows the new name |

**What each form sends** (recorded in the browser): a new ingredient, an ingredient edit, a new side, a side edit (holds `kcal`), a bowl edit (no `kcal`), a new bowl with its recipe, three recipes, availability and an archive. Each body holds only its form's fields, with integer đồng and integer kcal, and none holds `imageUrl`. That includes the edit of `classic-salmon`, whose photo is kept (`/images/products/classic-salmon-1024.webp` after the save).

**Numbers** (editor / API's stored kcal / `POST /bowls/quote` / menu): a new bowl, rice 1, salmon 2, shoyu 1: 645 / 645 / n.a. / n.a. Spicy Tuna with tuna 1: 593 / 593 / 593 / 593. Garden Tofu at every ingredient's largest valid portion (12 ingredients): 2,539 / 2,539 / 2,539 / 2,539. Teriyaki Chicken with all 20 ingredients at 5, the editor's largest: 9,065 / 9,065 / refused (`INVALID_PORTIONS`, `TOO_MANY`) / 9,065 (N10). Side kcal edit 40 → 45: the menu shows 45. A double click on Save sends one request.

**Large text** (root font size, every row card and each dialog, en and vi): 5 widths × 4 sizes × 2 languages × 5 views (the page, the new-ingredient, new-menu-item, recipe and archive dialogs), 200 cells. In none does the page scroll sideways. In 2 per language, at 320 px and 200 %, the shared kcal pill paints past its box once its value has four digits (N7). At 51 and at 200 items per list, the page loads every page of 50 (cursor by slug, 4 and 10 GETs) and shows every row; at 200 items it is ready after 2.1 s at 1440 px and 4.7 s at 390 px, and 97,000 px tall on a phone.

**Keyboard and assistive technology** (390 px): each of the six dialogs opens from its button by Tab and Enter, keeps Tab inside itself (past its last control Chromium goes to its own UI, never the page), closes with Escape and returns focus to its opener. Dialog names: "New ingredient", "New menu item", "Edit Avocado", "Edit Miso soup", "Recipe of Classic Salmon Deluxe", "Archive Pickled ginger?". A taken slug sets `aria-invalid` on the slug field, its message is in that field's `aria-describedby`, focus moves there and every typed value stays. Focus after a save or an archive goes to the row's name, and after availability it stays on the button, each with a 3 px solid ring at a 3 px offset. Every control is at least 44 × 44 (89 on the page, 2 to 29 per dialog). Solid brand actions: none on the page, for the real or the demo admin; "Save" in each form; none in the archive dialog. The demo admin's banner is a plain paragraph after the h2, which is right for static text.

**Break table** (one change at a time in the clone, the job's command, then reverted):

| Job | Change | Command | Exit | Caught by |
| --- | --- | --- | --- | --- |
| lint | an unused variable in CatalogPage.tsx | `npm run lint -w @poke-life/web` | 1 | `'unusedBreak' is assigned a value but never used` |
| typecheck | a string where catalog-admin.ts returns a number | `npm run typecheck -w @poke-life/web` | 2 | `TS2322: Type 'string' is not assignable to type 'number'` |
| unit | a wrong expected kcal in CatalogPage.test.tsx | `npm test -w @poke-life/web -- --reporter=dot` | 1 | 1 failed, 518 passed |
| build | a broken import in catalog-admin.ts | `npm run build -w @poke-life/web` | 1 | `Build failed` (unresolved import) |

**Mutation run** (17 + 2 single changes, `npm test -w @poke-life/web`, 519 tests each time):

| # | Change | Result |
| --- | --- | --- |
| M1 | a create sends the photo address (`withoutPhoto` removed) (`catalog-admin.ts`) | killed by `sends no imageUrl in any request, the edit of a product with a photo included` |
| M2 | a demo admin gets the write controls: `CatalogPage` ignores `sandboxId` (`CatalogPage.tsx`) | **survived** (519 passed) |
| M3 | the editor counts one portion too many of each ingredient (`catalog-admin.ts`) | killed by `shows the recipe's kcal as quoteBowl computes it` and the `recipeKcal` test |
| M4 | the editor kcal does not follow the inputs (the `onInput` update removed) (`CatalogPage.tsx`) | **survived** (519 passed) |
| M5 | an edit clears the tags it did not show (array values not prefilled) (`CatalogPage.tsx`) | **survived** (519 passed) |
| M6 | an edit makes an unavailable item available (checkbox always checked) (`CatalogPage.tsx`) | **survived** (519 passed) |
| M7 | a refused write clears the input (`form.reset()` on a failure) (`CatalogPage.tsx`) | **survived** (519 passed) |
| M8 | focus is lost after a save or an archive (`CatalogPage.tsx`) | **survived** (519 passed) |
| M9 | the hero alt names the product again (`MenuPage.tsx`) | killed by `describes the hero's photo, not a catalog product, in English and Vietnamese` and the hero test |
| M10 | the catalog nav entry points at the orders board (`AdminLayout.tsx`) | killed by `links its navigation to the admin home, the orders board and the catalog, marking the page shown` |
| M11 | the lists stop after the first page of 50 (`catalog-admin.ts`) | killed by `loads every page of ingredients and products, 50 at a time, from the last slug on` |
| M12 | a price is sent in thousands of dong (`catalog-admin.ts`) | killed by `sends no imageUrl in any request, the edit of a product with a photo included` |
| M13 | availability sends the current value, not its opposite (`catalog-admin.ts`) | **survived** (519 passed) |
| M14 | a double click on Save sends two writes (the pending guard removed) (`CatalogPage.tsx`) | **survived** (519 passed) |
| M15 | a taken slug does not move focus to the slug field (`CatalogPage.tsx`) | **survived** (519 passed) |
| M16 | the archive dialog draws its Archive button as the solid main action (`CatalogPage.tsx`) | killed by `keeps at most one solid brand action in each state` |
| M17 | a side edit drops its kcal field (`catalog-admin.ts`) | killed by `gives each form the contract's fields and no photo address` and the request test |
| M18 | the catalog route moves to /admin/catalogue (`routes.tsx`) | **survived** (519 passed) |
| M19 | the sandbox check inverted: the real admin read-only, a demo admin with every write control (`CatalogPage.tsx`) | **survived** (519 passed) |

The tests render static HTML (Vitest's node environment, no DOM). They pin markup, form fields, request bodies and the first kcal. They cannot see focus, a reset form, the live kcal or the double-click guard, and no e2e spec opens the catalog (S5).

### Blockers

None.

### Should fix

**S1. A price typed "45.000" is saved as 45 ₫, and the dialog closes as a success.** The Vietnamese page writes every price that way ("45.000 ₫"). The price field is `<input type="number">` (`apps/web/src/features/admin/catalog/CatalogPage.tsx:491`), and `fieldValue` turns its text into `Number(text)` (`apps/web/src/features/admin/catalog/catalog-admin.ts:132`). Chromium keeps "45.000" as the value "45.000", and `Number` reads the dot as a decimal point. Live, editing seaweed salad's price (`live-06`, `live-06b`):

```text
en page:            typed "45.000" -> input "45.000" -> sent priceVnd 45 -> stored 45
vi page, vi browser: typed "45.000" -> input "45.000" -> sent priceVnd 45 -> stored 45
vi page, en browser: typed "45.000" -> input "45.000" -> sent priceVnd 45 -> stored 45
"45,000" and "45 000" -> 45000 (Chromium drops the separator); "45000.5" -> refused, "Enter a whole number, 0 or more."
```

Every visitor then sees that ingredient at 45 ₫ until the admin notices it in the list. By the same code a kcal typed "1.000" would be saved as 1. Fix: read the price and kcal fields as digits only, for example `type="text" inputmode="numeric"` and `/^\d+$/` after removing spaces. Refuse anything else on its field with the existing message, and add a test with "45.000".

**S2. The archive dialog opens with focus on its destructive "Archive", so Enter, Enter archives for good.** The dialog's first focusable control is the submit button (`CatalogPage.tsx:413`, rendered for the archive at `:650`), and `showModal()` focuses it. Live: focus on cucumber's "Archive", Enter opens "Archive Cucumber?" with focus on "Archive", and a second Enter sent `POST /admin/ingredients/:id/archive`; cucumber was archived (`live-06`, C6). A held Enter key would do the same. The archive cannot be undone here or through any API route, so this is the "archive by mistake" the confirmation is there to stop. Fix: `autoFocus` on "Keep it" in the archive dialog, with a test that the archive dialog's focused control is "Keep it". Its "Archive" is otherwise drawn as §7.4.6 says: danger-quiet, `text-danger`, the x icon, not solid.

**S3. The archive sentence is not true for an ingredient that a signature bowl holds.** "It stops being sold for good, and you cannot bring it back here. Orders already placed keep it." (`apps/web/src/shared/i18n/locales/en.json:92`, `vi.json:92`) is shown for ingredients and products alike. After I archived tempura flakes, `/build` stopped offering it. But Spicy Tuna, whose recipe holds it, stayed on the menu with "tempura flakes" in its description, and a customer order for it was placed: `HTTP 201`, `PLACED`, 184,000 ₫ (`live-07`). So the ingredient is still sold inside that bowl, and S4 follows when the admin edits that recipe. Fix: give the ingredient archive its own body, for example "Customers can no longer add it to a bowl. Signature bowls that hold it keep it until you change their recipe.", and name those bowls if the catalog is at hand.

**S4. A recipe the API refuses because it holds an archived ingredient shows "Check the fields and try again." and marks no field.** The API answers `400 VALIDATION_FAILED` with `errors: [{ path: "recipe.5.ingredientId", code: "archived_ingredient" }]`. `attempt` keeps only the code (`catalog-admin.ts:298`), so the message lands above the buttons, and no input gets `aria-invalid`. Live: editing Spicy Tuna's tuna to 2 after tempura flakes was archived gave `invalid: []`, `alerts: ["Check the fields and try again."]`, focus on Save, and the input kept (`live-06`, C2). The admin has to guess that the field labelled "Tempura flakes (Archived)" must be set to 0. The author's brief asks that a refused write keep its message next to what the admin was doing; here it cannot. Fix: map a `recipe.<n>.ingredientId` error to that portion field ("Archived: set it to 0"), and test it with a refusing client.

**S5. 11 of 19 wrong changes survive the tests, among them the plan's sandbox rule and two rules the brief names (input kept after a refusal, focus after a save), and nothing in CI opens the catalog in a browser.** The survivors are in the mutation table above. These are the ones that matter:

- M2 and M19: the page's own sandbox check (`CatalogPage.tsx:762`). The plan's unit check "Save controls are hidden for sandbox admins" is pinned only on `CatalogView`'s `readOnly` prop (`CatalogPage.test.tsx:123`). Inverting the check (M19) makes the real admin read-only and gives the demo admin every write control, and all 519 tests pass. The API still refuses that demo admin (step 6 above).
- M5 and M6: an edit that clears the tags (`:447`) or re-enables an unavailable item (`:471`). The rendered edit form's full body is compared for a bowl only, not for an ingredient or an unavailable item.
- M13: availability sending the current value instead of its opposite (`catalog-admin.ts:270`).
- M18: the route moved away from `/admin/catalog`.

Fix: test the session-to-read-only decision (a mocked session, as `MenuPage.test.tsx` mocks its client), the full body of an ingredient edit built from its rendered form with an unavailable and tagged fixture, and the availability body. The other survivors (focus after a save or an archive, input kept after a refusal, the live kcal, the double-click guard, focus to a taken slug) need a browser. Either add one `e2e/catalog.spec.ts`, named under `## Scope` (`e2e/**` is not in 15's paths), or record the gap for a named later PR. Today a catalog that throws when it mounts would pass CI.

### Notes

**N1. The plan's edamame sentence is wrong; the product is right.** Plan PR 15's live check says edamame "must disappear from `/build` after a reload" (`docs/v2-plan.md:545`, written 2026-11-29 in `aa6b81e2`). Design §7.4.6 (the rule since `159e2dc7`, 2026-12-10) says an unavailable ingredient card keeps its name, kcal, price and the word "Unavailable", with "Add" kept but disabled. The builder has done so since PR 10, pinned by "keeps an unavailable ingredient listed and marked, and it cannot be added" (`apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx:214`), and plan 13c lists that pin. A cart that already holds edamame behaves well: its line reads "Not in the subtotal … Edamame is unavailable. Remove it.", and `/checkout` disables "Place order" with "Some items in your cart cannot be ordered now. Fix them in your cart" (`live-08`). The order is refused with 409 (`live-04`). Change: in a docs PR, say "shows as Unavailable with its Add disabled on `/build` (design §7.4.6)". Nothing changes in this PR, which may not touch the plan.

**N2. An edit overwrites what another tab changed (the author's limit), and that includes availability.** Live: tab 1 opened salmon's edit at 46,000 ₫, tab 2 saved 52,000 ₫, and tab 1 saved a new name: it sent `priceVnd: 46000` and the stored price went back to 46,000 (`live-06`, C8). The same path re-sends `isAvailable`, so a name fix made in a stale tab makes an ingredient that another tab marked unavailable available again (CodeRabbit's summary). For a menu that one real admin edits this takes two open tabs: a Note, as the body says. The availability button sends a target value, not a toggle, so a stale tab cannot flip it the wrong way (checked live).

**N3. A cleared number field on an edit is dropped, not refused.** Clearing seaweed salad's price and saving sent a body with no `priceVnd`. The dialog closed as saved, and the old price stayed (`live-06c`). CodeRabbit raised the same at `catalog-admin.ts:132`. Refusing it, as for a create, would tell the admin.

**N4. "A side's missing kcal is reported only once the other fields pass" is only partly true.** With a bad slug, the first Save marked both `slug` and `kcal` (`live-06c`, C10); only a missing required field hides the refinement. The body can drop or narrow that limit.

**N5. A product archived in another tab can still be edited.** Saving matcha mochi's price after another tab archived it sent the PATCH, the API took it (price 36,000, still archived), and the row then read "Archived" (`live-06`, C7). The API's `update` does not check `archivedAt`, and this PR may not change the API. No refusal exists to test for that case.

**N6. A dialog frame repeated from `OrdersBoard.tsx` (the author's limit).** `CatalogPage.tsx:65` is close to `OrdersBoard.tsx:58`, not equal: a wider maximum and smaller padding on phones. It is a matter of taste. A third admin dialog (18's inbox) would be the time to share it in `shared/ui`.

**N7. A four-digit kcal does not fit at 320 px and 200 %.** `kcalPillClass` (`shared/ui/classes.ts:28`, not this PR's) does not wrap. "2,539 kcal" and "9,065 kcal" paint 16 to 17 px past their menu-item card, and the recipe editor scrolls sideways by 16 px (`layout-02`). The page itself never does. With the seeded kcal, all three digits or fewer, every cell is 0, which is what the author's sweep measured. Adding `whitespace-normal` to the pill inside the catalog would fix it there.

**N8. No undo for an archive (the author's limit).** No API route exists, so this is right for now. With S2 fixed, the confirmation is a real one.

**N9. The size and the shape.** 1,760 changed lines against the plan's 600: page 779, logic 300, tests 548 (the body says 545), strings 120, others 13. The reason holds: five forms over one contract, and "Not split, as asked". The shape does not make PRs 16 and 18 harder: outside their own folders they add a route in `routes.tsx` and a link in `AdminLayout.tsx`, as this PR did, and nothing in `catalog/`. `WriteForm`, `Dialog` and `useAttempt` are good candidates for `shared/` once a second screen needs them.

**N10. The recipe editor saves recipes the bowl rules refuse.** All 20 ingredients at 5 portions were stored, and the menu shows Teriyaki Chicken at 9,065 kcal, while `POST /bowls/quote` gives 26 violations for the same selection (`live-05`, b7c). The contract (portions 1 to 5) and design §5.3 allow it, and the kcal matches the API, so nothing here is wrong. The editor could show the rule violations as advice, for Kane to decide.

**N11. 200 items per list** load in 10 GETs and render every row. On a phone at 200 that is a 97,000 px page with no search: fine for 20 ingredients, worth a filter before the catalog grows.

**N12. CodeRabbit reviewed this head** (review 6423559901, five inline comments and four more). Each, judged:

- Right:
  - an emptied number field (`catalog-admin.ts:132`, reproduced as N3);
  - the kcal preview going stale when a refetch changes an ingredient's kcal (`CatalogPage.tsx:510`, read: the state is set only on input);
  - a refetch error hidden while cached data shows (`:673`, read: the error renders only without data);
  - the overwrite of availability (N2).
- Right but minor:
  - the slug messages: a hyphen may not lead or trail, and letters are unaccented ASCII (`en.json:75`, `vi.json:72`);
  - required create fields not announced as required;
  - the upper limit missing from the amount message.
- Not a defect: parsing the availability body through the patch schema. Its literal already matches the contract.

None is a Blocker.

### Evidence

Logs, redacted: [qa-logs `pr/71/5c4a36e/review-20261219T134527Z`](https://github.com/KaneNguyen03/poke-life/tree/d611bb998d6abbeabb3cd1532572ddd6e2ce7ae7/pr/71/5c4a36e/review-20261219T134527Z). They hold every command's log, the live probes' output named above (`live-01` to `live-08`, `layout-*`, `lists-*`, `keyboard-01`), `mutants.jsonl`, `breaks.jsonl` and the scripts to replay them. The screenshots stay on the review host.

### Checklist

- `scope`: pass. `plan-scope.mjs --pr 71` exits 0: 12 files, 8 inside 15's paths (`catalog/**`, the admin route in `routes.tsx`, both locale files), and 4 named in `## Scope` as the plan asks (`MenuPage.tsx` and its test, `AdminLayout.tsx` and its test). Nothing under `theme.css`, `shared/ui`, the header, the builder, cart, checkout, the orders board, `apps/api/**`, `packages/**` or any `eslint.config.*` changed. The menu page changes only the hero constant's two names and its test.
- `tests_added`: pass. The forms, the editor's kcal, the read-only view, the `imageUrl` rule, the navigation and the hero alt each have a test. S5 lists what they do not pin.
- `failing_first`: pass. The author's `red-once.log` shows 17 wrong changes, each with exit 1 and the test that went red. I killed 8 of my own, M1 among them.
- `no_comments`: pass. No added line holds `//`, `/*` or `{/*`. The only `<!-- -->` is a string the test strips from React's markup (`CatalogPage.test.tsx:51`).
- `no_secrets`: pass. gitleaks finds nothing in `origin/main..HEAD`. The commit messages, the PR body, the author's comments and the author's 31 files on `qa-logs` hold no private path, address, port or token: database ports are masked, and the only password-like strings are a test's fake one and `.env.example`'s public dev password. My logs were redacted and scanned before the save.
- `live_scenario`: pass. It ran at this head from `npm run db:reset`, with its output in the logs. Both pass conditions hold except the plan's stale sentence about `/build`, where the product follows design §7.4.6 (N1).

### Not verified

- Browsers other than Chromium. Firefox and Safari parse a number input's text differently, so S1 may show there in another form.
- A real screen reader. I read Chromium's accessibility tree.
- CodeRabbit's stale kcal preview and its hidden refetch error: I confirmed both by reading the code, not live.
- Dark mode of the catalog, and the author's 52 captures. I made my own captures instead and did not compare them.
- The writes rate limit (60 a minute) under the catalog's forms.

### Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "5c4a36e6aad3879487a0357257a2271b0c013415",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A price typed \"45.000\", as the Vietnamese page writes it, is saved as 45 dong",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/catalog-admin.ts",
          "line": 132
        },
        {
          "file": "apps/web/src/features/admin/catalog/CatalogPage.tsx",
          "line": 491
        },
        {
          "command": "edit seaweed salad, type 45.000 in \"Price in đồng\", Save (live-c.mjs, live-c2.mjs)",
          "output": "input value \"45.000\" -> sent priceVnd 45 -> stored 45; same on the vi page"
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "The archive dialog opens with focus on \"Archive\", so Enter, Enter archives for good",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/CatalogPage.tsx",
          "line": 413
        },
        {
          "command": "focus cucumber \"Archive\", Enter, Enter (live-c.mjs C6)",
          "output": "focus when the archive dialog opens: button \"Archive\"; POST /admin/ingredients/:id/archive; ARCHIVED"
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The archive sentence \"stops being sold for good\" is not true for an ingredient a signature bowl holds",
      "evidence": [
        {
          "file": "apps/web/src/shared/i18n/locales/en.json",
          "line": 92
        },
        {
          "command": "archive tempura-flakes, then POST /orders with spicy-tuna (live-07)",
          "output": "HTTP 201, status PLACED, 184000; spicy-tuna still on the menu with tempura flakes"
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "A recipe refused for an archived ingredient says \"Check the fields and try again.\" and marks no field",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/catalog-admin.ts",
          "line": 298
        },
        {
          "command": "Spicy Tuna recipe, tuna 2, Save after tempura-flakes is archived (live-c.mjs C2)",
          "output": "invalid: [], alerts: [\"Check the fields and try again.\"], focus on Save"
        }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "11 of 19 wrong changes survive, the page sandbox check (plan-named) among them; no e2e opens the catalog",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/CatalogPage.tsx",
          "line": 762
        },
        {
          "command": "M19: readOnly sandboxId check inverted, npm test -w @poke-life/web",
          "output": "Tests 519 passed (519), exit 0"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/d611bb998d6abbeabb3cd1532572ddd6e2ce7ae7/pr/71/5c4a36e/review-20261219T134527Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The plan edamame sentence is wrong; /build follows design 7.4.6; fix in a docs PR",
      "evidence": [
        {
          "file": "docs/v2-plan.md",
          "line": 545
        },
        {
          "file": "apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx",
          "line": 214
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "An edit overwrites what another tab changed, availability included (the author limit)",
      "evidence": [
        {
          "command": "two tabs on salmon (live-c.mjs C8)",
          "output": "tab 2 stored 52000; tab 1 name edit sent priceVnd 46000; stored 46000"
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "A cleared number field on an edit is dropped, not refused",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/catalog-admin.ts",
          "line": 132
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The side kcal limit is only partly true: it is reported with a bad slug",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "A product archived in another tab can still be edited (API, outside this PR)",
      "evidence": []
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "The dialog frame repeats OrdersBoard DIALOG (the author limit, taste)",
      "evidence": [
        {
          "file": "apps/web/src/features/admin/catalog/CatalogPage.tsx",
          "line": 65
        }
      ]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "A four-digit kcal pill paints past its box at 320 px and 200 %",
      "evidence": [
        {
          "file": "apps/web/src/shared/ui/classes.ts",
          "line": 28
        }
      ]
    },
    {
      "id": "N8",
      "severity": "note",
      "title": "No undo for an archive (no API route); fine once S2 is fixed",
      "evidence": []
    },
    {
      "id": "N9",
      "severity": "note",
      "title": "Size 1,760 lines; reason holds; shape does not hurt 16 or 18; tests 548 not 545",
      "evidence": []
    },
    {
      "id": "N10",
      "severity": "note",
      "title": "The recipe editor saves recipes the bowl rules refuse (allowed by the contract)",
      "evidence": []
    },
    {
      "id": "N11",
      "severity": "note",
      "title": "200 items load every page; 97,000 px on a phone, no search",
      "evidence": []
    },
    {
      "id": "N12",
      "severity": "note",
      "title": "CodeRabbit findings classed: most right and minor, one not a defect",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope exits 0: 8 files in plan PR 15 paths, 4 named in ## Scope as the plan asks"
    },
    "tests_added": {
      "result": "pass",
      "reason": "forms, editor kcal, read-only view, imageUrl rule, navigation and hero alt each have a test; S5 lists what is unpinned"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's red-once log shows 17 changes red with exit 1; I killed 8 of my own (M1 among them)"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added line holds a code comment; the one <!-- --> is a string a test strips"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks clean on origin/main..HEAD; commits, body, comments and the 31 saved author logs hold no private detail; my logs redacted and scanned"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "ran at this head from npm run db:reset with output in the logs; the stale /build sentence is N1"
    }
  }
}
```

Verdict: pass with conditions

