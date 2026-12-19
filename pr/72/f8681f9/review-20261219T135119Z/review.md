# Review 6424021515 on #72

- Reviewed commit: `f8681f9864e921a07a788ff669186016a17d072c`
- Submitted: 2026-12-19T13:51:19Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/72#pullrequestreview-6424021515

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit f8681f9864e921a07a788ff669186016a17d072c, run in a fresh scratch clone of that head on the shared build host.

The head holds `main` `ef6b8a9`, so the merge with `main` is the head itself.

**Pass with conditions.** The new check does what #65's S1 asked: a module folder with no lint case turns `planted-runner-selftest` red. p65 is no weaker than before and now prints its evidence line. One thing should change before PR 16 (S1): the check takes a case's text on trust. A case for the new folder can sit in a tier no job runs, or have a `catches` that also accepts another folder's line. Either way it passes the check and every job while the rule is switched off for that folder. That is #65's hole again, one step later.

Logs: [qa-logs `pr/72/f8681f9/review-20261219T134845Z`](https://github.com/KaneNguyen03/poke-life/tree/caaee682f2a9e068cdd3ca9a67d6b82066a1214b/pr/72/f8681f9/review-20261219T134845Z), with paths redacted. `README.md` there indexes each file, `tools/` holds the scripts that made them, and the numbers in brackets below name the log files.

## What I ran on `f8681f9`

| Check | Command | Result |
| --- | --- | --- |
| Planted runner self-test, as CI runs it (no `npm ci`) | `node evals/planted/run.test.mjs` | exit 0, 28/28, `ok #65 S1` (01) |
| p65 through `main`'s runner | `node <main's evals/planted>/run.mjs --root . --head-cases evals/planted/cases --base ef6b8a9 --only p65-lint-module-edges-every-folder` | `REDEFINED`, then `CAUGHT p65-… 2:8 error src/common may not import a module ("orders") poke/module-boundaries`, exit 0. The `results.md` row carries that line (04) |
| Lint | `npm run lint` | exit 0 (03) |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 90/90, exit 0 (05) |
| Docs links | `node scripts/guards/doc-links.mjs` | exit 0 (05) |
| Scope | `node scripts/guards/plan-scope.mjs --pr 72` | `Route: none needed (no product path changed).`, exit 0 (05) |
| Title | `node scripts/guards/pr-title.mjs --title "…"` | ok, exit 0 (05) |
| Scorer self-test | `node evals/review/score.test.mjs` | 65/65, exit 0 (05) |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | 4 commits scanned, no leaks (09) |
| CI on the head | `gh pr checks 72` | All 22 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects` (57/57 caught, p65 with its line), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest` (`ok #65 S1`, 28/28), `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. CodeRabbit: skipping (06, 08) |

### 1. The hole, reproduced (item 2)

I added `apps/api/src/modules/stats/stats.module.ts`, which imports `../users/users.service.js`. The rule has no `stats → users` edge. For (b) and (c) the runner and its cases came from this head, standing in for `main` after the merge, with `--base f8681f9`.

| Run | Setup | Self-test | Planted runner | All green? |
| --- | --- | --- | --- | --- |
| (a) | No case | **exit 1**: `apps/api/src/modules/stats: no planted lint case. A rule switched off for such a folder leaves every case caught. Add a case whose defect.patch adds an import under the folder that poke/module-boundaries refuses and whose catches names 'Module "<folder>" may not import' (evals/planted/README.md, …)` (10) | n/a | no |
| (b) | Rule off for `src/modules/stats/**` in `apps/api/eslint.config.js`. Case `p72qa-lint-stats-edge`, with `catches` `error\s+Module "stats" may not import module "users" \(design §6\.6\)\s+poke/module-boundaries` | exit 0 (11) | Baseline lint passes (the import is hidden). **SURVIVED**, runner **exit 1** (12) | no |
| (b′) | The same switch-off. A case whose `catches` is `…Module "stats" may not import module "users"\|…Module "orders" may not import module "users"` and whose patch also plants `orders → users` | exit 0 (11) | **CAUGHT**, on the line `Module "orders" may not import module "users"` (12) | **yes (S1)** |
| (c) | Rule on, a clean `stats` (it imports `demo`), the case from (b) | exit 0 (13) | CAUGHT `2:8 error Module "stats" may not import module "users" …`, exit 0 (14) | yes, rightly |

A reader of the red run in (a) is told the folder, why it matters, what to add and where to read. A PR 16 body that names the new case under `## Scope` passes `plan-scope`. Without that line, `plan-scope` prints `NOT EXPLAINED: evals/planted/cases/…/case.json` (16).

**Other forms a later folder may take** (self-test only, 15):

| Form | Self-test | Right? |
| --- | --- | --- |
| A nested new folder, `modules/admin/reports/` | red, names `admin` | yes |
| A folder with no `.module.ts` (`ops/ops.service.ts` only) | red | yes |
| `ops` with no case: a folder the rule's table does not list | red | yes, because the check reads the file system |
| A sub-folder of a covered folder (`stats/charts/`) | green | the named gap "a rule switched off only for a file or sub-folder where no case plants" |
| A file directly under `modules/` (`modules/reports.ts`) | green: it is not a folder | The rule treats it as "in no module" (`module-boundaries.js:71`), so switching the rule off for it is the same named file gap |
| `stats.v2` with no case | red | yes |
| `stats.v2` with `catches` escaped as `stats\.v2` | **red**, though the case is correct | N4 (fails closed) |
| `stats.v2` with `catches` unescaped | green | the unescaped `.` still matches |
| A new folder `ai` whose case has `"tier": "nightly"` | **green** | **no (S1)**: no job runs that tier |

### 2. p65 is not weaker (item 3)

- **The real lint log** of p65's defect has 69 lines and 11 rule lines (04). The head's `catches` matches it. With any one of the 11 lines cut (alone, and together with its file header), **0 of 11** match. `main`'s `catches` gives the same 0 of 11 (30).
- **Real switch-offs through the runner:**
  - R1, rule off for `src/common/**`: FAILED_OTHERWISE, runner exit 1, 10 problems (31).
  - R2, rule off for `src/modules/**`, so the `src/common` line is the only rule error: **FAILED_OTHERWISE**, runner exit 1 (32).
  - So the whole-text branch does not match a real lint run in which only `src/common` is refused.
- **Whole-text branch probes:**
  - It matches the `src/common` line on its own, as printed or trimmed.
  - It does not match with a trailing newline, a leading newline, npm's `> … lint` header before the line, or the summary after it. It does not match a module line alone, or `src/common` importing `users`.
  - It also matches one line that holds the error among other words, and the error split over three lines at its `\s+` gaps. `npm run lint` always prints its `> … lint` headers first, so neither shape can be a real lint output.

### 3. Where the check lives (item 4)

- **The author's reason holds.** The runner lets a case be redefined only when every changed path is under `evals/planted/` or ends in `.md` (`evals/planted/run.mjs:72-80`, `lib.mjs:32`). Otherwise it reports `CHANGED` and runs the base's case (`run.mjs:116-124`). The self-test `S1: a change outside evals/planted/ and Markdown cannot redefine a case` pins this (`run.test.mjs:489`). With the check in `scripts/guards/guards.test.mjs`, p65's redefinition would have been `CHANGED`.
- **It runs on every PR, with the PR's copy.** `planted-runner-selftest` runs on every `pull_request`, with no path filter and no `npm ci` (`.github/workflows/planted-defects.yml:3-4`, `:39-47`). It runs the PR's merge commit: CI's log shows `HEAD is now at b9963cd Merge f8681f9… into ef6b8a9…`, then `node evals/planted/run.test.mjs`. So PR 16 runs its own merge, which holds this check.
- **It is required.** `main`'s required checks include `planted-runner-selftest` and `planted-defects`, with strict up-to-date (07).

### 4. Weakenings (item 6)

| # | Weakening | What catches it | Result |
| --- | --- | --- | --- |
| W1 | The check skips folders whose names start with `s` | Nothing on this head; with `stats` uncovered it stays green | survived (N1) |
| W2 | The folder list read from the rule's table (EDGES and INFRA), not the file system | Nothing on this head. With `stats` uncovered it goes red; with `ops` (not in the table) it stays green | survived (N1); shows the file-system choice matters |
| W3 | The `catches` name test dropped | Nothing; a `stats` case whose `catches` names only `orders` then passes | survived (N1) |
| W5a | p65's `payments` lookahead cut, ten left | The new check: `apps/api/src/modules/payments: no planted lint case` | **killed** (it survived #65's review as N7's kind) |
| W5b | p65's `orders` lookahead cut | Nothing, but `p62-lint-module-edge-orders-users` still covers a switch-off for `orders` | survived, no hole |
| W5c | p65's `src/common` lookahead cut | Nothing, but `p62-lint-common-imports-module` covers `src/common` | survived, no hole |
| W6 | The whole-text branch widened (its two anchors dropped) | Nothing. On the cut logs it is CAUGHT for 10 of the 11 cuts, and with all ten module lines cut | survived (N2) |
| W7 | The evidence branch removed | Nothing; the cell is empty again | survived (N2) |
| W8 | p65's `payments` lookahead made optional, with the name left in the text | Nothing; CAUGHT with the `payments` line cut | survived (N2) |

The self-test runs are in (20) and (21), and the regex runs on the cut logs in (30). W5 to W8 can reach `main` only through a PR that touches nothing but `evals/planted/` and Markdown. Such a PR is `REDEFINED` and labelled `harness`.

### 5. Documents (item 5)

- **`evals/review/README.md`, point 2,** matches the scorer. `score.mjs:183` counts a finding only at a severity its spec lists. The tests agree: `score.test.mjs:371` finds `rv-circular-limits`' S1 reported as a should-fix (found 1), and `:398` misses a blocker-only finding reported as a should-fix (found 0). Nothing else under `evals/review/` changed.
- **`evals/planted/README.md:100-111` and `docs/architecture.md:203`** describe the check correctly, except for the guarantee they draw from it (S1).
- **The #65 row and p65's `defect`** now say "#65's ten module folders", which is true.

### 6. Scope and hygiene (item 7)

- **Scope.** Five files: `evals/planted/run.test.mjs`, p65's `case.json`, `evals/planted/README.md`, `evals/review/README.md` and `docs/architecture.md`. The PR is labelled `harness`. It touches no product path, and neither `scripts/qa/save-log.sh` nor `scripts/qa/qa.test.sh`.
- **Body.** 31 lines, with the headings Why, What changed, Scope, Tradeoffs, Blast Radius and Verification in that order. Its figures (5 files, eleven lookaheads, 28/28, 90/90, 57/57, 22 jobs, 0 of 11) match what I ran or what CI printed.
- **Added code comments: none.** `grep -E '^\+.*(//|/\*|#)'` over the non-Markdown diff hits only a test title and p65's `defect` text, both naming `#65`.
- **Private detail: none** in the four commits, the body or the author's comment: gitleaks is clean, and I found no path, host or port.
- **CodeRabbit** has not reviewed this head; its comment says the review limit was reached. Its one pre-merge check, "Technical Debt Is Declared", passed. Its debt item 1 says "a lint run that refuses only `src/common` therefore passes p65". That is wrong: R2 is exactly that run, and p65 is FAILED_OTHERWISE. Nothing to change.

## Blockers

None.

## Should fix

**S1. The check accepts a case that cannot catch the switch-off, so a new folder can still have its rule off with every check green.**

The check asks that some lint case adds a `+` line under the folder, and that the text of its `catches` contains `Module "<folder>" may not import` (`evals/planted/run.test.mjs:807-824`). The Tradeoffs section says `planted-defects` proves that the case is CAUGHT. Two kinds of case pass the check and never get that proof:

- **A tier no job runs.** CI runs the runner with `--tier pr`, `--tier v1` and `--tier db` (`.github/workflows/planted-defects.yml:77`, `:103`, `:153`). The runner keeps only cases of the tier it is given (`evals/planted/run.mjs:133`). Nothing checks the `tier` of a non-v1 case: `scripts/guards/defect-register.mjs:176` checks v1 cases only. Take a new `ai` folder whose only case has `"tier": "nightly"`. The self-test exits 0 (F6 in 15), and no planted job runs the case.
- **A `catches` that also accepts another line.** The check looks for a substring in the regex source; it does not test what the regex requires. In (b′) the rule is off for `stats`, the case's `catches` is `…"stats"…|…"orders"…`, and its patch also plants `orders → users`. The self-test exits 0 and the lint baseline passes. The runner reports `CAUGHT p72qa-lint-stats-evasive … Module "orders" may not import module "users"` (12). W8 does the same to p65.

Both reopen #65's S1. An honest case closes it: in (b) it is SURVIVED. But the PR that switches the rule off for a folder is also the PR that writes the case. Loosening `catches` is the cheapest way to turn its red planted run green. The documents also promise more than the check gives:

- `evals/planted/README.md:105`: "So the rule switched off for a whole module folder leaves a case uncaught".
- `docs/architecture.md:203`: every folder "has a lint case that plants a forbidden import in it".

**Fix:** a few lines in the same test.

- Require `(c.tier ?? 'pr') === 'pr'` for the covering case: that is the tier the required `planted-defects` job runs, and all ten lint cases are `pr` today.
- Judge the case's `catches` the way the runner does (`new RegExp(c.check.catches, 'im')`), against a made-up lint output.
  - The output holds one line `error  Module "<other>" may not import module "x" (design §6.6)  poke/module-boundaries` for every other folder, plus the `src/common` line. The regex must not match it.
  - With the folder's own line added, it must match.
  - This kills (b′), W3, W6 and W8.

If the code stays as it is, the two documents and the Tradeoffs bullet should at least say that the check takes the case's text as written and leaves the rest to the case's review.

## Notes

- **N1. Nothing tests the check's own logic.** W1 skips a folder, W2 reads the list from the rule's table, and W3 drops the name test. Each one passes every check on this head, and each reopens the hole in its own scenario (20). `docs/architecture.md:203` names an edit to `run.test.mjs` as a gap, labelled `harness`. A version of the test that takes a root folder could run once against a toy tree with an uncovered folder, and that would pin it.
- **N2. Nothing pins p65's `catches`.** W6, W7 and W8 pass the self-test and would be CAUGHT on this head. W6 is CAUGHT with any one of the ten folder lines missing, and W8 with the `payments` line missing (21, 30). The author ran the cut-log check (0 of 11) by hand. The same check in the self-test, against a stored 11-line output, would pin both p65's lookaheads and its evidence branch. This is #65's N7 kind, which was left as briefed there; W5a, at least, is now killed.
- **N3. The evidence cell can show p65's line on a failed row.** In R2, `results.md` reads `| p65-… | FAILED_OTHERWISE | 120.5 | 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries |` (32). Until now, a lint case's evidence line meant its `catches` had matched. The result column is right, but the cell reads like proof.
- **N4. A folder name with a regex character fails a correct case.** The check looks for the unescaped name in the regex source. So `Module "stats\.v2" may not import` fails it (F4b, exit 1), and the unescaped form passes (F4c). `scripts/guards/defect-register.mjs:178` uses `escapeRe` for the same kind of test. This fails closed, and the rule refuses any folder its table does not name (`module-boundaries.js:203`), so it only bites a folder named that way.

## Not verified

- **Local `npm run typecheck`, `npm test`, `npm run build`, e2e and `test:int`.** No file under `apps/` or `packages/` changes, and CI ran each of them, green, on this head.
- **A real plan PR 16.** My `stats` cases are scratch cases in my own clone, and nothing was pushed.
- **The whole `pr` tier for (b) and (c).** Both ran only the `stats` cases (`--only`). The tier skip in S1 comes from the runner's code and the self-test, not from a full CI run.
- **The load rule, once.** I started the head's `npm run lint` (03) at a 1-minute load of 10.8. The brief's limit is 6, or under 8 after an 8-minute wait. Every later lint and planted run waited until the load was 6 or less (`tools/gate.sh`). The forms and weakening self-tests (30 s each, no lint) ran at loads up to 8.
- **A later CodeRabbit review of this head.** None had been posted when I finished.

```json
{
  "verdict": "pass with conditions",
  "commit": "f8681f9864e921a07a788ff669186016a17d072c",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "the module-folder check accepts a case that cannot catch the switch-off (a tier no job runs, or catches that also accepts another folder's line), so a new folder's rule can be off with every check green; README:105 and architecture.md:203 promise more",
      "evidence": [
        { "file": "evals/planted/run.test.mjs", "line": 823 },
        { "file": "evals/planted/run.mjs", "line": 133 },
        { "file": "evals/planted/README.md", "line": 105 },
        { "file": "docs/architecture.md", "line": 203 },
        {
          "command": "node <f8681f9 evals/planted>/run.mjs --root . --head-cases evals/planted/cases --base f8681f9 --only p72qa-lint-stats-edge,p72qa-lint-stats-evasive (rule off for src/modules/stats/**)",
          "output": "SURVIVED p72qa-lint-stats-edge (lint, exit 0); CAUGHT p72qa-lint-stats-evasive (lint, exit 1) 4:8 error Module \"orders\" may not import module \"users\"; self-test 28/28 with both cases"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "nothing tests the check's own logic: skipping a folder, reading folders from the rule's table, or dropping the name test passes every check on this head",
      "evidence": [{ "file": "evals/planted/run.test.mjs", "line": 807 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "nothing pins p65's catches: the whole-text branch widened, the evidence branch removed, or a lookahead made optional passes the self-test and stays CAUGHT",
      "evidence": [
        {
          "file": "evals/planted/cases/p65-lint-module-edges-every-folder/case.json",
          "line": 12
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "results.md shows p65's src/common evidence line on a FAILED_OTHERWISE row",
      "evidence": [{ "file": "evals/planted/run.mjs", "line": 231 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "a module folder whose name holds a regex character fails a correctly escaped case",
      "evidence": [{ "file": "evals/planted/run.test.mjs", "line": 823 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "5 harness and documentation files, labelled harness; plan-scope: no route needed (no product path); no product file, save-log.sh or qa.test.sh"
    },
    "tests_added": {
      "result": "pass",
      "reason": "the module-folder rule is itself a self-test (#65 S1), red on a folder with no case; p65's evidence branch is a case change shown by planted-defects; N1 and N2 name what is not pinned"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author: scratch stats folder with the rule off, self-test exit 1 (27/28), then 28/28 with a case and on the head; mine: (a) exit 1 with the same message"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added code comment; the grep hits only a test title and p65's defect text"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks: 4 commits, no leaks; no private path, host or port in the commits, the body or the author's comment"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "item 2's reproduction: (a) self-test exit 1; (b) the stats case SURVIVED, runner exit 1; (c) CAUGHT, runner exit 0"
    }
  }
}
```

Verdict: pass with conditions

