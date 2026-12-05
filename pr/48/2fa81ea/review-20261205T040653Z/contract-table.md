# Stored-file contract of #48: brief (L121-129) against code, tests and docs

Derived from the review brief's requirements. Code lines are `scripts/qa/eval-results.mjs` at
2fa81ea; tests are `scripts/qa/eval-results.test.mjs`; docs are `docs/quality/README.md`
"Scored eval results". Mutant ids refer to `mutants-unit.txt`.

| # | Rule (brief) | Shape A | Shape B | Code | Test that pins it | Docs |
| - | --- | --- | --- | --- | --- | --- |
| 1 | `schema` is the number 1 | req | req | L96 | "no schema", "schema: 2" | yes |
| 2 | `suite` matches `[a-z0-9-]+` | req | req | L97 | "a suite outside [a-z0-9-]+" | yes |
| 3 | `commit` 40 hex | req | req | L98 (lower case only: extra) | "a commit that is not 40 hex characters"; lower case unpinned (M22 survives) | "40 hex characters" (case not said) |
| 4 | `event` matches `[a-z_]+` | req | `manual` | L99, L117 | none (M16 survives) | yes |
| 5 | `ref` present | req | req, the branch evaluated | L100 (string, non-empty: extra) | none (M13 survives) | yes |
| 6 | `started` present | req | req | L101 (exactly `YYYY-MM-DDTHH:MM:SSZ`: extra) | none (M12 survives) | yes, with the format |
| 7 | `cases`, `passed`, `failed` present | req | req | L102 (integers >= 0) | indirectly | yes |
| 8 | `outcomes`: one `{id, outcome, detail}` per case | req | req | L103-111 (`detail` a string: extra; ids distinct: extra) | id and outcome pinned; detail (M14) and distinct ids (M11) survive | `{id, outcome, detail}`; string type and distinct ids not said |
| 9 | outcome `id` matches `[a-z0-9-]+` | req | req | L107 | "an outcome id outside [a-z0-9-]+" | yes |
| 10 | `outcome` is `passed` or `failed` | req | req | L108 | "an outcome other than passed or failed" | yes |
| 11 | `cases` = number of outcomes | req | req | L103 | "cases different from the number of outcomes" | yes |
| 12 | `passed + failed` = `cases` | req | req | L104 | "passed + failed different from cases" | yes |
| 13 | `passed` = number of passed outcomes | req | req | L112 | "passed different from the number of passed outcomes" | yes |
| 14 | empty run 0, 0, 0 valid | yes | yes | yes | "results: [] ... valid stored file" | yes |
| 15 | `run` | present | absent | L119 (positive integer: extra), L117 | absent: "event manual that has run"; present: none (M24 survives on value) | yes |
| 16 | `attempt` | present | absent | L120 (positive integer: extra), L117 | none | yes |
| 17 | `pull_requests` | present | absent | L121-122 (array of positive integers: extra), L117 | none (M17 survives) | yes |
| 18 | `source` | present | absent | L123-125 (`ci/\S+/results.json`, no `..`: extra), L117 | present: "event push and no source"; absent on manual: none (M1 survives); pattern: none (M18 survives) | yes |
| 19 | `metrics` optional object, not array, not null | opt | opt | L113 | string rejected; null unpinned (M2 survives) | yes |
| 20 | `subject` optional object, not array, not null | opt | opt | L113 | array rejected | yes |
| 21 | keys inside `metrics`/`subject` not read | - | - | yes | SERVER_LITERAL | yes |
| 22 | `allure_report` only `^[a-z0-9-]+ report [0-9]+$` | opt | opt | L26, L114-116 | 1 accept + 5 rejects | yes |
| 23 | suite names and runner words not pinned by the check | - | - | yes | SERVER_LITERAL (`review`, `manual`) | yes |
| 24 | the check accepts only these two shapes | - | - | **no: any other top-level key, and any other key in an outcome, is accepted** | none | not said |

Extra rules the brief does not list: 3 (lower case), 5 (non-empty), 6 (format), 8 (detail string,
distinct ids), 15-16 (positive integers), 17 (integers), 18 (pattern, no `..`). None breaks any of
the 84 archived planted runs (real-input.txt). For shape B, 3, 5, 6 and 8 apply: a PR 5 review
file written as the docs say passes (shape-b.txt); one whose `started` comes from
`new Date().toISOString()` does not.
