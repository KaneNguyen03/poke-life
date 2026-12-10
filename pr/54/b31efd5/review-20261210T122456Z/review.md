# Review 6279709889 on #54

- Reviewed commit: `b31efd5513506fd671758d19593bbb89299dcae1`
- Submitted: 2026-12-10T12:24:56Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/54#pullrequestreview-6279709889

Independent QA review (second re-review) by a Claude Opus 5.5 agent working for Kane, of commit b31efd5513506fd671758d19593bbb89299dcae1, run in a scratch clone of that head merged with `main` fb72dab (a fast-forward, so the tested tree is the head's own) on the shared build host.

**Verdict: pass.** S10, the one Should-fix from my review of `48492b7a`, is closed: I measured every text on the three mockup pages myself, and each size now has its row. The notes this round took (N9, N10, N12, N13 and the border sentence) are closed or true. The decision log matches the coordinator's correction. Every check and every CI job passes on this head. What remains is three Notes, none of which a builder of 13a to 13d is blocked by.

Logs, redacted, with the scripts that produced them: https://github.com/KaneNguyen03/poke-life/tree/6762582b96a74851c7577d9e7f56413743c1fa65/pr/54/b31efd5/review-20261210T121035Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Docs link self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 15/15 |
| Docs links | `node scripts/guards/doc-links.mjs --list` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75 |
| Plan scope | `node scripts/guards/plan-scope.mjs --pr 54` | exit 0, `Route: none needed (no product path changed).` |
| Title | `node scripts/guards/pr-title.mjs --title "docs(plan): add the visual design track"` | exit 0 |
| Defect register | `node scripts/guards/defect-register.mjs` | exit 0, 31 entries, 0 problems |
| Secrets | `gitleaks git . --no-banner --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | exit 0, 24 commits, no leaks |
| Formatting | `npx --no-install prettier --check` on the changed text files | exit 0 |
| Install | `npm ci` | exit 0 |
| The changed check | drop the 13c table row; set the count back to 26 | `guards.test.mjs` exits 1 (74/75) each time; restored, 0 (75/75) |
| CI on the head | `gh pr checks 54` | every job passes on `b31efd5` (CI, docs, pr-guards, defect-register, planted-defects, qa-scripts) |
| History and scope | `git merge-base --is-ancestor 48492b7a b31efd55`; `git diff --stat 48492b7a..HEAD` | exit 0, no force-push; 4 files (`docs/decisions.md`, `docs/design/market-table/README.md`, `docs/v2-design.md`, `docs/v2-plan.md`), +21 −16; `plan-scope.json`, `tokens.css`, `drawings.svg` and the test line unchanged, and no "May touch" line changed |
| Body | `gh pr view 54 --json body` | 38 lines, the six fixed headings |
| Hygiene | text scan of the seven commits, the author's comment and the round's saved logs | no machine path, private address or token; the only match is each commit's public `Co-Authored-By` noreply line |

## The findings of the last round, checked

| # | My check at this head | Result |
| --- | --- | --- |
| S10 | Playwright on `menu.html`, `builder.html` and `order.html` at 390 and 1440: every element with its own text, paired by its place in the DOM (`23-text-sizes.tsv`) | Closed. 253 text elements, 24 of which step between 390 and 1440. Each step has its row: the wordmark (24 → 26 px, its own row), nav links, the cart pill and the summary kcal (`--text-sm` → `--text-base`), the lede and the banner text (`--text-base` → `--text-lg`), the section and banner titles (`--text-2xl` → `--text-3xl`), the hero title (`--text-h1-mobile` → `--text-5xl`), the page and order titles (→ `--text-4xl`), the summary price (`--text-2xl` → `--text-4xl`), and the summary title (Be Vietnam Pro 600 at `--text-sm` → Fraunces `--text-xl`). The 24th is the order title's second copy, the mockup scaffolding that README departure 7 now names. The 45 sizes that do not step also fit their rows (`24-steady-sizes.txt`), and the ten rows agree with `tokens.css` on size and line height (`25-type-table-vs-tokens.txt`). |
| N9 | Each name in §7.4.6's icon list against `drawings.svg` | Closed. The 17 named ids exist (`i-bag` to `i-arrow`), and `bike` and `card`, which the file lacks, are given to 13a (`docs/v2-plan.md:387`). `i-camera` is named as unused, and no "arrow-right" is left anywhere. `drawings.svg` is unchanged. |
| N10 | The rule at `docs/v2-plan.md:398` as code, on nine URLs (`26-url-pattern.txt`) | Closed. `/fonts/…` and an SVG `data:image/svg+xml,` mask are allowed. A remote URL, a protocol-relative URL, a PNG data URL and a base64 SVG are refused. §7.4.6 now puts the masks in `theme.css`, so 13a's test and its "May touch" agree, and `plan-scope.json` is unchanged. Two edges are in N15. |
| N12 | Each of the 13 strings at its cited e2e line, then every `toHaveText` on 13d's pages | Closed. All 13 are asserted where cited; the cite is the `expect(` line, with the string on the next line. The only other text the e2e asserts there is "Cash on delivery", which 13d already protects as a label (`27-e2e-strings.txt`). |
| N13 | `docs/v2-plan.md:431`, `docs/v2-design.md:534` | Closed. Both say 200,000 bytes. |
| Border sentence | Playwright's Chromium: 1 px, 1.5 px and 2 px borders at device pixel ratios 1, 2 and 3, computed and counted in the screenshot (`28-borders.txt`) | True. The browser is 159.0.8154.6. A 1.5 px border computes as 1 px and is drawn 1, 2 and 3 device pixels wide at 1x, 2x and 3x, the same as a 1 px border. My earlier suggestion of a 2x measurement would not have settled it. "A reviewer checks the CSS" (`docs/v2-design.md:476`) is something a 13a reviewer can do. |

**Decision 16** now reads "Shown three sample photos in two styles". That matches the coordinator's correction: two photos in style A, one in style B. Kane's pick is quoted as before. Against `48492b7a`, only that line changed in `docs/decisions.md`, so entries 14, 15 and 17 are unchanged. Against `main`, the diff removes 0 lines, so entries 1 to 13 and "Open" are unchanged.

No sentence of the seven commits reopens S1 to S9. The ratios, contrast table, main-action table, "Markup the tests read" rules, must-not-change lists, decisions 14, 15 and 17, and the S9 descriptions are untouched. The new rows give the stepper count `--text-xl` at Fraunces 650, which agrees with the Stepper row. Quiet and text buttons stay at `--text-sm`.

## Blockers

None.

## Should fix

None.

## Notes

**N15. Say that 13a's `url(` match is case-insensitive.** Read literally, "any `url(`" (`docs/v2-plan.md:398`) is a case-sensitive match, and CSS also accepts `URL(https://…)`, which the literal reading lets through. `/fonts/../images/x.png` also passes, though it stays on the app's own origin. Neither is likely in a hand-written `theme.css`.

**N16. Three small typography sentences disagree with the reference, which a 13c or 13d reviewer comparing with the screenshots will see.**
- §7.4.4 puts every h2 in Fraunces (`docs/v2-design.md:426`), while its own `--text-sm` row makes the builder bar's title, an h2, Be Vietnam Pro 600 below 1024 px (`:436`). The row is the specific rule and wins.
- The reference's order total ("Total 410,000 ₫") is Fraunces at weight 650. §7.4.4 gives 650 only to h1, the summary price, the order title, the stepper count and the wordmark, and 600 to prices.
- The reference's order-line amounts and its subtotal and delivery rows are Be Vietnam Pro 400 at `--text-base`. §7.4.4 lists "prices" under Fraunces, and the Price row (`:495`) describes the product price beside a kcal pill.

A sentence saying the Price row is the product price, and that the order page's lines follow the reference, would settle all three.

**N17. Not this round, as the author says:** N7 (no check compares a `## PR` heading with its table row; older than this PR), N11 (four uncited markup pins that today's markup already fits), and the admin screens (they concern PRs 14 to 18, not 13a to 13d).

## Not verified

- `npm run lint`, `typecheck`, `test` and `build` were not run locally. This round changes four documents and no code, and CI ran them green on this head.
- The coordinator's account of the three sample photos is taken as given.
- Mockup sizes are measured in Chromium only.

```json
{
  "verdict": "pass",
  "commit": "b31efd5513506fd671758d19593bbb89299dcae1",
  "findings": [
    {
      "id": "N15",
      "severity": "note",
      "title": "Say that 13a's url( match is case-insensitive; URL( and /fonts/../ pass a literal reading",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 398 }]
    },
    {
      "id": "N16",
      "severity": "note",
      "title": "Three typography sentences differ from the reference: the bar title h2 in Be Vietnam Pro, the order total at 650, order-line amounts in Be Vietnam Pro",
      "evidence": [{ "file": "docs/v2-design.md", "line": 426 }]
    },
    {
      "id": "N17",
      "severity": "note",
      "title": "Not this round: N7, N11 and the admin screens",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "the round changes four documents under docs/; across the PR, 18 of 19 files are under docs/ and scripts/guards/guards.test.mjs is named under ## Scope with a true reason; no May touch line changed, so plan-scope.json still mirrors the plan"
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no behaviour changes; the one test line (26 to 30) is unchanged and still fails when a row is dropped or the count is wrong"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's earlier rounds showed their breaks failing; at this head I dropped the 13c row and set the count back to 26, and guards.test.mjs exited 1 each time"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the round changes only Markdown; tokens.css, drawings.svg and the test line are unchanged and have no comment"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD exit 0 on 24 commits; no machine path, private address or token in the seven commits, the author's comment or the round's saved logs"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no product path changes (plan-scope route none), so there is no product behaviour to run live"
    }
  }
}
```

Verdict: pass

