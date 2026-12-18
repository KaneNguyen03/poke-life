# Review 6402312055 on #65

- Reviewed commit: `aa27c591724850be29b60b23fb346a5bca624fe9`
- Submitted: 2026-12-17T23:48:44Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/65#pullrequestreview-6402312055

Independent QA review (re-review) by a Claude Opus 5.5 agent working for Kane, of commit aa27c591724850be29b60b23fb346a5bca624fe9, run in a fresh scratch clone of that head on the shared build host. The head holds `main` `fbb50ed`; the previous review is [6401612515](https://github.com/KaneNguyen03/poke-life/pull/65#pullrequestreview-6401612515), on `97d6a95`.

**Pass with conditions.** S1 of my last review is answered in words, and the words are true:

- Both pages now say "today's ten module folders".
- The "Does not see" cell names a module folder added later.
- The body's two figures match my counts.

One condition remains, and it is a body edit, not a commit. The PR leaves a known limit of the `scope=` mask in place, as the coordinator chose. The repository's debt rule asks the body to name such a limit, with where it is, and the body does not (S1 below). CodeRabbit's review of this head flags the same. The same gap was there on `4249272` and `97d6a95`, and I missed it in both earlier reviews.

Logs: [qa-logs `pr/65/aa27c59/review-20261217T234128Z`](https://github.com/KaneNguyen03/poke-life/tree/d32666ed42569b3bb0c812b39791efb21b331a42/pr/65/aa27c59/review-20261217T234128Z), paths redacted; its `README.md` indexes each file.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| The commit | `git log -1`, `git diff --numstat 97d6a95 aa27c59` | One commit, parent `97d6a95`, by the author. It changes one line of `docs/architecture.md` (203) and one of `evals/planted/README.md` (160), and no other file (`01-commit.txt`, `02-word-diff.txt`) |
| Every-folder claims | a search of every tracked `.md`, `.json`, `.mjs`, `.js`, `.yml`, `.ts`, `.patch` and `.sh` file, and the body, for "every/each/any … module folder(s)" (`03-every-folder-claims.txt`) | Item 1 |
| Docs links | `node scripts/guards/doc-links.test.mjs`, `node scripts/guards/doc-links.mjs --list` | 0, 15/15; 0, 36 files, 213 relative links |
| CI on `aa27c59` | `gh pr checks 65` | 20 jobs pass: api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, secret-scan, typecheck, unit. CodeRabbit's check: pass; its review: item 4 |
| Secrets | `gitleaks git . --redact -c <main>/.gitleaks.toml --log-opts=97d6a95..aa27c59` | 0, 1 commit, no leaks |
| Hygiene | pattern scan of the commit, the body, the author's comment 7824260624 and the author's six files under `qa-logs` `pr/65/aa27c59/` (`09-hygiene.txt`) | Only the commit's author and co-author identities, and the "codebox" heading that `doc-links --list` prints from the repository |

**Runs I did not repeat.** These rest on `97d6a95`, from my last review:

- the planted `pr` tier (57/57), lint, `qa.test.sh` (349/349), and the guards and runner self-tests;
- the matcher count, the mutants, and the attack tables.

This commit changes two lines of two Markdown documents, which none of those reads at run time. The planted runner's own README is not read by the runner.

### 1. S1, in words

**`docs/architecture.md:203`, "Checked by".** It now says "one forbidden import in each of today's ten module folders and in `src/common`, all eleven refused", and "switched off for one of those ten module folders, `src/common/` or a pure package's `src/` … each leaves a case uncaught". Both are true of the case on this head:

- its patch adds one import to a `*.module.ts` in `auth`, `catalog`, `config`, `demo`, `http`, `orders`, `payments`, `prisma`, `realtime` and `users`, and to `src/common/policy.ts`;
- my last review's runs show each of the four switch-offs turning the runner red.

**Same row, "Does not see".** It now opens with "A module folder added after `p65-lint-module-edges-every-folder` (the plan adds `stats`, `chat`, `ai` and `ops`): a rule switched off there leaves every case caught". That is true: N2-6b of my last review, runner exit 0.

**`evals/planted/README.md:160`.** It now says "each of today's ten module folders of `apps/api` and in `src/common` … a rule switched off for any one of them leaves it uncaught; a module folder added later is not covered". That is true.

**Every other such claim** (`03-every-folder-claims.txt`):

- The body now says "today's ten" twice (lines 7 and 30). Its Tradeoffs names the folder added later, and the four plan folders, among what is left.
- No other page, README or script claims every module folder.
- The only text left that does is the case's own `case.json`:
  - line 6, `source.finding`, records what my N2 finding asked for. No script reads it.
  - line 8, `defect`, says "Every module folder and `src/common` imports a module …". The only reader is `run.mjs:216`, which prints it when the case's patch no longer applies, as the instruction to remake the defect by hand.

A reader of the pages never meets this text. A person remaking a stale case would read it, but `--regenerate --from-worktree` then accepts only the case's own defect lines, so planting in an eleventh folder would be refused, not silently kept. A Note (N1).

### 2. N3, the body's figures

- "0 of 98,568 pairs on this head" matches my count on `97d6a95`: 148 globs × 666 tracked files. This head has the same 666 files and the same glob lists.
- "2 m 48 s on `main` at `fbb50ed`" matches `main`'s push run 50130068567, whose job took 168 s.
- The body's "6 m 7 s" is CI on `8140723` (367 s), as it says.

### 3. The rest

- **Body.** 36 lines, with `## Why`, `## What changed`, `## Scope`, `## Tradeoffs`, `## Blast Radius` and `## Verification` in that order.
- **Docs links and CI.** As in the table above.
- **Files.** Still 21: 19 harness files and the two documents. This commit adds no file, no code and no comment.

### 4. CodeRabbit

It reviewed this head (review 6402200013, profile CHILL). It reports one failed pre-merge check, "Technical debt is declared", which runs in `warning` mode. It asks the body to name the `scope=` mask's limit, with where it is: the mask works only after `?`, `&` or `;`, and other forms are not masked.

**Right.** The check's rule is `docs/architecture.md`, "Technical-debt register": "A pull request that adds debt says so in its body, with where it is". The mask has a known limit that this PR leaves in place on purpose:

- My first review's probe saved a URL-encoded (`%3Fscope%3D`), fragment (`#scope=`), JSON-escaped (`\u0026scope=`) or capitalised (`Scope=`) value unmasked.
- The body's Tradeoffs lists what is left, but not this.
- `docs/quality/README.md:26` says which forms are masked, not which are not.

I posted nothing to CodeRabbit.

## Blockers

None.

## Should fix

**S1. The body does not declare the `scope=` mask's known limit.** `scripts/qa/archive-review.sh:17` (`mask_scope`) masks a value only after `?`, `&` or `;`. A URL-encoded, fragment, JSON-escaped or capitalised form is saved as it is.

The coordinator chose to leave that limit. The repository's rule (`docs/architecture.md`, "Technical-debt register") still asks the body to name it, with where it is, and CodeRabbit's check warns on it.

**Fix, in the body only:** one bullet in `## Tradeoffs`, for example: "Left: `archive-review.sh` masks `scope=` only after `?`, `&` or `;` (`scripts/qa/archive-review.sh`, `mask_scope`; `docs/quality/README.md`); a URL-encoded, fragment, JSON-escaped or capitalised form is saved unmasked".

The same bullet can name the two items the coordinator recorded for the next harness PR: the guards test over `apps/api/src/modules/*`, and the new case's empty evidence cell. Those are debt that outlives this PR too; the register asks for a row for them, which that PR can add.

## Notes

- **N1. The case's own `defect` text still says "Every module folder"** (`evals/planted/cases/p65-lint-module-edges-every-folder/case.json:8`). Only `run.mjs` prints it, when the case goes stale, and no page relies on it. Change it the next time the case is redefined, which must be done by a PR that touches only `evals/planted/` and Markdown.
- **N2. Carried over, as the coordinator decided.** My last review's N1 (an escaped brace with a comma) and N4 (N7, the mask's other forms, tying a case's error to its file) are left. Its N2 and the guards test are recorded for the next harness PR, before plan PR 16 adds `stats`.

## Not verified

- **The runs listed above as not repeated.** They rest on `97d6a95`.
- **A prettier run on the two changed lines.** I checked the formatting only through CI's `lint` job, which runs `prettier --check .` and passes on this head.

## Checklist

- `scope`: **pass.** 21 files, harness files and documents only. This commit changes two lines of two documents.
- `tests_added`: **pass.** This commit adds no behaviour. The checks for what the PR adds were confirmed on `97d6a95`.
- `failing_first`: **pass.** Shown on `97d6a95`, by the author and by my mutants and runner runs. This commit cannot change them.
- `no_comments`: **pass.** This commit adds no code and no comment.
- `no_secrets`: **pass.**
  - gitleaks: no leaks.
  - The pattern scan of the commit, the body, the comment and the author's six logs finds only commit identities and repository text.
  - My logs are redacted.
- `live_scenario`: **pass.** My last review's tables on `97d6a95` stand: a change to two Markdown lines cannot change what lint refuses. The new words match those tables.

```json
{
  "verdict": "pass with conditions",
  "commit": "aa27c591724850be29b60b23fb346a5bca624fe9",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "The body does not declare the scope= mask's known limit (only after ?, & or ;), which this PR leaves on purpose; the repository's debt rule asks for it with where it is, and CodeRabbit's check warns",
      "evidence": [
        { "file": "scripts/qa/archive-review.sh", "line": 17 },
        {
          "command": "first review's mask probe on archive-review.sh at the head (stub gh, fake values built at run time)",
          "output": "?scope=masked &scope=masked &amp;scope=masked &#38;scope= masked; %3Fscope%3D, #scope=, \\u0026scope=, Scope= saved unmasked; the PR body's Tradeoffs names none of them"
        },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/pull/65#pullrequestreview-6402200013"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "The case's own defect text still says Every module folder; only run.mjs prints it, when the case goes stale",
      "evidence": [{ "file": "evals/planted/cases/p65-lint-module-edges-every-folder/case.json", "line": 8 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Carried over as the coordinator decided: the escaped brace with a comma, N7, the mask's other forms, tying a case's error to its file; the guards test and the empty evidence cell recorded for the next harness PR",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "21 files, harness files and documents only; this commit changes one line of docs/architecture.md and one of evals/planted/README.md" },
    "tests_added": { "result": "pass", "reason": "this commit adds no behaviour; the PR's checks were confirmed on 97d6a95" },
    "failing_first": { "result": "pass", "reason": "shown on 97d6a95 by the author and by my mutants and runner runs; a two-line Markdown change cannot alter them" },
    "no_comments": { "result": "pass", "reason": "this commit adds no code and no comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks clean on the commit; pattern scan of the commit, body, comment 7824260624 and the author's six logs finds only commit identities and repository text" },
    "live_scenario": { "result": "pass", "reason": "the attack tables of review 6401612515 on 97d6a95 stand; the new words match them" }
  }
}
```

Verdict: pass with conditions

