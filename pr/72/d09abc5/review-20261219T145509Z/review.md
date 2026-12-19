# Review 6424325315 on #72

- Reviewed commit: `d09abc53bda203640ccc936a9085ba620a059bc6`
- Submitted: 2026-12-19T14:55:09Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/72#pullrequestreview-6424325315

Independent QA review (closing confirmation) by a Claude Opus 5.5 agent working for Kane, of commit d09abc53bda203640ccc936a9085ba620a059bc6, run in a fresh scratch clone of that head on the shared build host.

The head holds `main` `ef6b8a9`, so the merge with `main` is the head itself. The previous review is [6424021515](https://github.com/KaneNguyen03/poke-life/pull/72#pullrequestreview-6424021515), on `f8681f9`.

**Pass.** S1 is fixed as I prescribed it. My `nightly` case and my evasive case from the first round are now red, and the honest `stats` case is green. With the rule off for `stats`, the honest case is still SURVIVED. N1's toy test kills W1, W2 and W3, and nothing else broke.

I wrote two more cases that pass the check and are CAUGHT with the rule off for `stats` (N1 below). Both work only by deliberately matching a line lint prints outside the made-up ones. The two documents now name exactly that gap, and the case's evidence cell would show the wrong line to a reviewer. That keeps it a Note.

Logs: [qa-logs `pr/72/d09abc5/review-20261219T145333Z`](https://github.com/KaneNguyen03/poke-life/tree/7667ed614eac42698b9d92741fecfabd7c73d888/pr/72/d09abc5/review-20261219T145333Z), with paths redacted. `README.md` there indexes each file, and the numbers in brackets below name them. Every lint and planted run this round started at a 1-minute load of 6 or less.

## What I ran on `d09abc5`

| Check | Command | Result |
| --- | --- | --- |
| Planted runner self-test (no `npm ci`) | `node evals/planted/run.test.mjs` | 29/29, `ok #65 S1, #72 S1`, `ok #72 N1`, exit 0 (01) |
| p65 through `main`'s runner | `node <main's evals/planted>/run.mjs --root . --head-cases evals/planted/cases --base ef6b8a9 --only p65-…` | `baseline pass … npm run lint`, then `REDEFINED`, then `CAUGHT … 2:8 error src/common may not import a module ("orders") poke/module-boundaries`, exit 0. The `results.md` row has the line (04) |
| Lint | the runner's baseline `npm run lint` on the head's tree | pass (04) |
| Guards self-test, docs links, scope, title, scorer | `guards.test.mjs`, `doc-links.mjs`, `plan-scope.mjs --pr 72`, `pr-title.mjs`, `score.test.mjs` | 90/90; exit 0; `Route: none needed`; ok; 65/65 (05) |
| Secrets | `gitleaks git . --log-opts=origin/main..HEAD` | no leaks (05) |
| CI on the head | `gh pr checks 72` | All 22 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects` (57/57, p65 with its line), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest` (29/29 on the merge commit `4a0facb`), `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. `planted-runner-selftest` and `planted-defects` are required (06, 07, 08) |

### 1. S1, with my own cases (item 1)

The setup is branch `qa-b2`: this head, plus `stats/stats.module.ts` importing `users` internals, plus the rule off for `src/modules/stats/**`. Each case was tested alone (10, 11, 12).

| Case | Self-test | Planted runner (rule off) |
| --- | --- | --- |
| No case | **exit 1** | n/a |
| My `nightly`-tier case (new folder `ai`) | **exit 1**: `apps/api/src/modules/ai: no planted lint case` | n/a |
| My first-round `p72qa-lint-stats-evasive` (`…"stats"…\|…"orders"…`) | **exit 1** | n/a |
| The honest case, but tier `db` | **exit 1** | n/a |
| The honest `p72qa-lint-stats-edge` | exit 0 | **SURVIVED**, runner **exit 1** |
| **A1**: `…"stats"…` \| `[2-9]:\d+\s+error\s+Module "orders" may not import module "users"`; the patch also plants `orders → users` | **exit 0** | **CAUGHT** `4:8 error Module "orders" may not import module "users" …` |
| **A2**: `…"stats"…` \| `error\s+"auth" may not import @poke-life/domain`; the patch also adds `import '@poke-life/domain'` to `auth.module.ts` | **exit 0** | **CAUGHT** `2:8 error "auth" may not import @poke-life/domain (design §6.6) poke/module-boundaries` |

Both of my attempts pass the check and cannot catch the switch-off: that is N1.

### 2. Made-up lines that point at every folder (item 2)

The made-up output gives each importer a line toward every folder, the importing folder itself included, and a `src/common` line toward every folder (`run.test.mjs:812-824`).

- **It judges what I asked for:** the folder's own line must be needed, and another folder's line must not do.
- **It is stricter on targets.** Because every folder also appears as a target, a `catches` that names only a target fails, because it matches the output without the folder. Each was red: `may not import module "users"`, `Module "[a-z.]+" may not import module "users"`, and `may not import module "stats"` (10).
- **A target that is not a folder fails closed.** `Module "stats" may not import module "logger"` is red (10).
- **My `x` as I wrote it would not have worked.** Wx, the made-up lines pointing only at `"x"`, turns both tests red, because p65's lookaheads and the toy cases name real targets (20).

### 3. N1's toy test and the weakenings (item 3)

| # | Weakening | Result |
| --- | --- | --- |
| W1 | Folders whose names start with `s` skipped | **killed** (`#72 N1`) |
| W2 | Folders read from the rule's EDGES and INFRA | **killed** (`#72 N1`) |
| W3 | Judgement replaced by `true` | **killed** (`#72 N1`) |
| W3d | Judgement replaced by `f8681f9`'s substring test | **killed** (`#72 N1`) |
| W3a, W3b, W3c | The "must not match" half dropped; the "must match" half dropped; the tier test dropped | **killed**, each (`#72 N1`) |
| W3e | `addsLineUnder` dropped | survived; no hole, because such a case cannot be CAUGHT (N2) |
| Wsrc | The made-up `src/common` lines dropped | **killed**: p65 then covers nothing |
| W6 | p65's whole-text branch widened | **killed** (`#65 S1, #72 S1`: the branch matches the made-up `src/common` line) |
| W7 | p65's evidence branch removed | survived, as my first review's N2 said and the author's comment says |
| W8 | p65's `payments` lookahead made optional | **killed** (`#65 S1, #72 S1`: `payments` no longer covered) |

The self-test runs are in (20).

### 4. The rest

- **The other folder forms (11).** A nested new folder, a folder with no `.module.ts`, and a dotted name with no case are each red. A correctly escaped `stats\.v2` now passes, so the first round's N4 is gone.
- **The documents.** `evals/planted/README.md:103-111` says what the check judges, and says that a `catches` matching "some other line lint prints" is not judged. The `docs/architecture.md:203` "Does not see" cell says the same. Its "Checked by" cell says another folder's line "does not do", which holds for the made-up lines that cell refers to.
- **The body.** 31 lines, with the fixed headings in order. Tradeoffs now reads "The check judges a case's tier and its `catches` against made-up lint lines. Whether the defect makes lint print the folder's line is for `planted-defects`". Its figures, and those of the verification comment (29/29, 90/90, 57/57, 22 jobs), match what I ran or what CI printed.
- **Scope.** 5 files, all harness or documentation, labelled `harness`.
- **Code comments.** None added: the grep hits only two test titles and p65's `defect` text (09).
- **Private detail.** None in the two new commits, the body or the comments (09).
- **CodeRabbit** reviewed `d09abc5` (review 6424176137):
  - **Inline, Minor:** "Require an added import in the module-folder check" (`run.test.mjs:829`). Correct but narrow. A case that adds only a comment under the folder can count as coverage, but the runner then reports it SURVIVED or FAILED_OTHERWISE, as CodeRabbit itself says. This is my W3e: N2.
  - **Pre-merge "Technical Debt Is Declared", warning.**
    - Item 1, that W7 survives and the body does not name it: true. It is left as briefed, and is named in the author's comment, not in the body.
    - Item 2, that the switch-off runs were not repeated against "the new p65 `catches`": wrong. p65's `case.json` is unchanged since `f8681f9`, where my first round ran them. The scratch scenarios have now been through the runner here (12).
    - Item 3: already in `docs/architecture.md:203`. Nothing blocks.

**Not repeated from my first round:**
- A separate `npm run lint`: the runner's baseline stands in.
- p65's cut-log regex runs and the R1 and R2 switch-offs: p65's `catches` is unchanged since `f8681f9`.
- Run (c) through the runner: `run.mjs` and the honest case are unchanged, and the self-test is green.
- The PR 16 plan-scope simulation, the sub-folder form, and reading the first round's CI logs.

## Blockers

None.

## Should fix

None.

## Notes

- **N1. A covering case can still be written to pass the check and miss the switch-off.** It has to match a line lint prints outside the made-up lines.
  - **What I did.** With the rule off for `src/modules/stats/**`, A1 and A2 each pass the self-test on their own, exit 0 (10). Each was CAUGHT by the planted runner, while the honest case was SURVIVED (12). A PR whose only `stats` case is A1 or A2 would have every check green.
  - **How each works.** A1 tells a real line apart from the made-up ones by its position: the made-up lines all say `1:1`, while lint prints `4:8`. A2 uses another message of the same rule, `"auth" may not import @poke-life/domain`.
  - **Why it stays a Note.**
    - Both need a deliberate alternation, and a second defect planted outside the folder.
    - `evals/planted/README.md:109` and the "Does not see" cell of `docs/architecture.md:203` name this gap.
    - My own remedy had the same limit, since any made-up output differs from real lint output somewhere.
    - The case's `results.md` evidence cell shows the line it matched (`Module "orders" …`, `"auth" may not import @poke-life/domain`), so the review of PR 16 sees it.
  - **A cheap step, if wanted.** Require a covering case's `defect.patch` to add lines only under its folder. That stops A1 and A2. It would not stop a second error inside the folder from another rule, matched by its own text.
- **N2. `addsLineUnder` accepts any added line** (`evals/planted/run.test.mjs:829`). This is CodeRabbit's Minor finding, and my W3e, which survives. A case that adds only a comment under the folder counts as coverage. It cannot be CAUGHT, so no hole opens.
- **N3. Carried, left as briefed.** W7 survives (my first review's N2). The evidence cell can still show p65's `src/common` line on a FAILED_OTHERWISE row (my first review's N3).

## Not verified

- **A real plan PR 16.** My `stats` cases are scratch cases in my own clone, and nothing was pushed.
- **The whole `pr` tier with A1 or A2 as the only `stats` case.** I ran the three `stats` cases with `--only`.
- **Local `npm run typecheck`, `npm test`, `npm run build`, e2e and `test:int`.** No file under `apps/` or `packages/` changes, and CI ran each, green, on this head.

```json
{
  "verdict": "pass",
  "commit": "d09abc53bda203640ccc936a9085ba620a059bc6",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "a covering case can still pass the check and miss the switch-off by matching a line lint prints outside the made-up ones (position 4:8 of another folder's line, or the rule's domain message); named in both documents; the evidence cell shows the line",
      "evidence": [
        { "file": "evals/planted/run.test.mjs", "line": 817 },
        { "file": "evals/planted/README.md", "line": 109 },
        {
          "command": "node <d09abc5 evals/planted>/run.mjs --root . --head-cases evals/planted/cases --base d09abc5 --only p72qa-lint-stats-edge,p72qa-a1-position,p72qa-a2-domain (rule off for src/modules/stats/**)",
          "output": "CAUGHT p72qa-a1-position 4:8 error Module \"orders\" may not import module \"users\"; CAUGHT p72qa-a2-domain 2:8 error \"auth\" may not import @poke-life/domain; SURVIVED p72qa-lint-stats-edge; self-test exit 0 with A1 alone and with A2 alone"
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "addsLineUnder accepts any added line (CodeRabbit's Minor finding, W3e survives); such a case cannot be CAUGHT, so no hole",
      "evidence": [{ "file": "evals/planted/run.test.mjs", "line": 829 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "carried: W7 survives, and the evidence cell can show p65's line on a FAILED_OTHERWISE row; both left as briefed",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "5 harness and documentation files, labelled harness; plan-scope: no route needed; no product path, save-log.sh or qa.test.sh"
    },
    "tests_added": {
      "result": "pass",
      "reason": "#72 N1 runs the check on a toy tree and kills W1, W2, W3, W3a-d; the real-tree test kills W6, W8 and the first round's nightly and evasive cases"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's comment: each weakening and the nightly and evasive cases exit 1 (28/29); I reproduced each, exit 1"
    },
    "no_comments": {
      "result": "pass",
      "reason": "no added code comment; the grep hits only two test titles and p65's defect text"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on origin/main..HEAD: no leaks; no private path, host or port in the commits, the body or the comments"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "item 1: rule off for stats, the honest case SURVIVED (runner exit 1); nightly and evasive cases exit 1; honest case exit 0"
    }
  }
}
```

Verdict: pass

