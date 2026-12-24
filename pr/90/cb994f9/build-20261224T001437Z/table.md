| Case | Mutant: break | Review, finding | Test in `catches` | Fails by hand (27 tests) | Runner |
| --- | --- | --- | --- | --- | --- |
| `p85-suggest-row-drops-portions` | Q19: a card drops “×n” | #85 6478353872, S1 | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-first-card-items` | Q20: every card draws the first card’s items | #85 6478353872, S1 | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-next-card-items` | Q27: each card draws the next card’s items | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-portions-on-next-item` | Q28: “×n” on the item after the one with the portions | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-shows-times-one` | Q29: “×1” shown for a single portion | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-reversed` | Q30: the row in reverse order | #85 6479217517, S1 table | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p85-suggest-row-always-english` | Q31: the row always in English | #85 6479217517, S1 | row test, page vi / asked vi | row: vi/en, vi/vi | `CAUGHT` |
| `p87-suggest-row-asked-language` | Q32: the row in the language the cards were asked in | #87 6482249406, row test table (#85 S1) | row test, page en / asked vi | row: en/vi, vi/en | `CAUGHT` |
| `p87-suggest-row-sorted-by-id` | R1: the row sorted by ingredient id | #87 6482249406, N4 | row test, page en / asked en | row: all 4 pairs | `CAUGHT` |
| `p87-suggest-status-look-when-closed` | M7: the closed panel’s status keeps its open look | #87 6482249406, S2 | “shows nothing of its body in a closed panel…” | the named test only | `CAUGHT` |
| `p87-suggest-body-layout-when-closed` | M10: the closed body keeps `flex flex-col gap-5` | #87 6482249406, S2 | “shows nothing of its body in a closed panel…” | the named test only | `CAUGHT` |
| `p87-suggest-form-shown-when-closed` | M9: the closed panel shows its form | #87 6482249406, N2/N9 table | “says each answer in one status region…” | the named test only | `CAUGHT` |
