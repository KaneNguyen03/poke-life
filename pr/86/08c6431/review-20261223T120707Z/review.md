# Review 6478880815 on #86

- Reviewed commit: `08c643102cbc43601727e9e0dd88bc204a12bcf8`
- Submitted: 2026-12-23T12:07:07Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/86#pullrequestreview-6478880815

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 08c643102cbc43601727e9e0dd88bc204a12bcf8, run in a fresh scratch clone of that commit merged with `main` 942efe8 (the merge is the head itself).

**Pass with conditions.** The new entry drops exactly the findings whose secret gitleaks reads as the `JWT_SECRET` fixture of `config.test.ts`, every rule refuses what it refused on `main` apart from that, the value is copied nowhere new and every run is green; one condition: a log holding `=` and then the fixture is now saved where `main` refused it, which the body says cannot happen and no check tries (S1).

Here "the fixture" is the `JWT_SECRET` fixture of `config.test.ts`: 38 characters (27 lower-case letters, 4 digits, 7 hyphens, no regex metacharacter). It is written nowhere in this review or its logs.

Logs: https://github.com/KaneNguyen03/poke-life/tree/260d91b44f9ced5fc178fad915ee952d69955c9b/pr/86/08c6431/review-20261223T120328Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Self-test, head's guard | `bash scripts/qa/qa.test.sh` | 365/365, exit 0 |
| Self-test, `main`'s guard | the same, with `git show 942efe8:scripts/qa/gitleaks-logs.toml` in place | 364/365, exit 1. Only red: `a log holding the JWT_SECRET fixture of config.test.ts is saved (got 3, want 0)` |
| Earlier checks | check names of both runs compared | the same 361 names, all `ok` in both; 69 of them name a refusal, all `ok` in both. The other 3 new checks pass on both |
| Lint | `npm run lint` | exit 0 |
| Docs | `node scripts/guards/doc-links.mjs`, `node scripts/guards/module-table.mjs` | exit 0, exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, 94/94 |
| Scope guard (`main`'s copy) | `node scripts/guards/plan-scope.mjs --pr 86` | exit 0, `Route: none needed (no product path changed).` |
| Title guard | `node scripts/guards/pr-title.mjs --title "<the title>"` | exit 0 |
| Harness listing | `node scripts/guards/harness-change.mjs` | 3 harness files; the PR has the `harness` label |
| Trend page | `node scripts/qa/eval-trend.mjs --check` | exit 0, `eval-trend: current, 1 run(s)` |
| Secret scan | `gitleaks git` over `942efe8..08c6431`, with `.gitleaks.toml` and with `main`'s log guard | exit 0, exit 0 |
| Merge result | `git merge-tree --write-tree origin/main 08c6431` | `9bf5e0ed`, the head's tree and the tree tested; no merge commit (both commits have 1 parent) |
| CI on the head | `gh pr checks 86` and the check runs of `08c6431` | 23 pass, `review-verdict` skipped: agent-guard, api, audit, build, CodeRabbit, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. Five pr-guards jobs also have an earlier cancelled run, superseded by the passing one. The `qa-scripts` job log installs gitleaks 8.30.1, prints the 4 new checks `ok` and `qa scripts self-test: 365/365 passed`; `secret-scan` prints `no leaks found` |

I read `uptime` before `npm ci` and before each `qa.test.sh`: 1-minute load 4.61, 4.96, 2.94.

### The allowance, with gitleaks 8.30.1 through `save-log.sh`

Each variant replaces the fixture in the two repository lines the tests use (line 8 of `config.test.ts`, line 38 of `.gitleaks.toml`), one file per variant, saved to a bare remote of mine with `main`'s and the head's guard.

| Variants | Files | Refused, head | Refused, `main` |
| --- | --- | --- | --- |
| the exact fixture | 1 | 0 (saved, exit 0) | 1 (exit 3, 2 findings) |
| each position replaced by each other character of `[a-z0-9_-]` (38 × 37) | 1,406 | 1,390 | 1,390 |
| each position deleted | 38 | 37 | 37 |
| each of `[a-z0-9_.=-]` added before it, and after it | 80 | **79** | 80 |
| case: all upper, first letter upper, each letter upper | 29 | 29 | 29 |
| twice: joined, and with `-`, `_` or `.` between | 4 | 4 | 4 |
| inside a longer token (7 wrappings) | 7 | 5 | 5 |

- The guards differ only on `=` added before the fixture (S1).
- With `_` as the replacement, all 38 positions are refused by both guards. The 16 substitutions (at 10 of the 38 positions), 1 deletion and 2 wrappings that the head saves, `main` saves too: each forms a 4- or 5-letter stop word of `generic-api-key`, and none falls under the rule's entropy of 3.5. This is not the change's doing (N2 says what it means for the guard).
- The fixture and a second value on one line (YAML, shell and env forms, the fixture first and second): at the head each of the 6 files keeps 1 finding, of the second value (`generic-api-key` 4 times, `github-pat` twice). `main` reports 12.
- `targetRules` is honoured. A probe rule added to a copy of the guard, whose secret is exactly the fixture, is reported at the head (`probe-exact-value`, exit 3) and dropped once `targetRules` is removed (exit 0).
- `regexTarget`: the gitleaks 8.30.1 README says `|regexes| defaults to check the _Secret_ in the finding. Acceptable values for |regexTarget| are "secret" (default), "match", and "line"`, and `parseAllowlist` in its `config/config.go` turns `"secret"` into `""`, the default. So removing the key changes nothing (an equivalent mutant), `match` or `line` make the entry drop nothing (the fixture is refused again), and an unknown value stops gitleaks (`save-log.sh` exits 1). Each key of the entry is a field 8.30.1 reads (`viperGlobalAllowlist`: `TargetRules`, with `Description`, `Condition`, `Commits`, `Paths`, `RegexTarget`, `Regexes`, `StopWords`), and an unknown target rule ID stops gitleaks too (`target rule ID ... does not exist`): no key is silently ignored.
- `stopwords` in place of the regex would have been wider. A stop word drops any secret that contains it, in any case: with the fixture as a stop word, all 80 additions, 29 case changes, 4 doublings and 7 wrappings are saved.

### Breaks of the entry, each alone, against the four new checks

The four checks run verbatim from `qa.test.sh` against a copy of the guard (4/4 on the head's guard, 3/4 on `main`'s, as in the full suite).

| Break | Checks | Red, or survivor |
| --- | --- | --- |
| regex without `^` | 3/4 | near refused |
| regex without `$` | 3/4 | near refused |
| regex without both | 3/4 | near refused |
| `regexTarget` removed | 4/4 | survivor, equivalent (`"secret"` is the default) |
| `targetRules` removed | 4/4 | survivor (N1) |
| a `paths` entry like `.gitleaks.toml`'s in place of the regex | 3/4 | fixture saved |
| `regexTarget = "line"` with regex `JWT_SECRET` in place of the value | 2/4 | shape refused, near refused |
| the entry removed | 3/4 | fixture saved |
| also: the fixture as a stop word | 3/4 | near refused |
| also: `regexTarget = "match"`, or `"line"`, with the value regex | 3/4 each | fixture saved |
| also: `(?i)` added | 4/4 | survivor (N1) |
| also: each hyphen as `.` | 3/4 | near refused |
| also: `^[a-z0-9-]{38}$` | 3/4 | shape refused |
| also: `regexTarget = "match"` with regex `JWT_SECRET` | 2/4 | shape refused, near refused |
| also: unknown `regexTarget`, unknown target rule | 1/4 each | gitleaks refuses the configuration |

The checks read the fixture from `config.test.ts`. In my clone: the value changed there only, 1/4; changed in both files, 2/4; its line removed, or written in double quotes, 1/4, with the read check `got 0 …, want 1 2`. An empty value never passes all four. None of the four is true by construction apart from the read check, which is the precondition, and the "saved" check, which is the positive case.

### The stored run (in place of a live scenario)

`evals/review/20261223T072950Z` from `qa-logs` (71 files), with the 8 `<held back: …>` placeholders (4 per transcript, in 3 lines) replaced by the fixture in a scratch copy:

- `main`'s guard: 6 `generic-api-key` findings (4 on line 12 of `rv-v1-s5-jwt-secret-fallback/transcript.jsonl`, 2 on line 198 of `rv-plan-line-any-section/transcript.jsonl`), exit 3.
- Head's guard: saved to my bare remote, exit 0.
- Head's guard, with one more JSONL line holding one more value, each alone: a GitHub token, an Anthropic key, a value of the fixture's shape, the fixture with its last character changed, a tailnet IPv4 and IPv6 address, a `.ts.net` host, a report link. Each is refused, exit 3, with 1 finding of that value's rule (`github-pat`, `anthropic-api-key`, `generic-api-key` twice, `tailnet-address`, `tailnet-address-v6`, `tailnet-host-name`, `allure-report-url`).

### Where the value lives

- The diff `942efe8...08c6431`, added lines holding the fixture: `scripts/qa/gitleaks-logs.toml` 1, `scripts/qa/qa.test.sh` 0, `docs/quality/README.md` 0, `evals/review/README.md` 0; commit messages 0. At the head it is in 3 tracked files: `config.test.ts` and `.gitleaks.toml` (both as on `main`) and the new entry.
- The PR body 0, its 4 comments 0, its 1 review 0, review comments (none) 0, the 13 files under `pr/86/` on `qa-logs` 0, the whole `qa-logs` tree 0.
- No environment that runs uses it: `.env.example`, `ci.yml`, `planted-defects.yml` and `apps/api/vitest.config.ts` set other values; `infra/compose.dev.yml`, `e2e/` and the demo set none. The application would accept it all the same (N3).

### Statements, scope and hygiene

- The header of `scripts/qa/gitleaks-logs.toml` (5 lines before and after) and `docs/quality/README.md:107-110` and `:177-178` name both relaxations, truly and without the value. No other document on `main` says there is one relaxation or describes the log guard in a way this change makes false: `scripts/guards/README.md` "Allow-lists" is about `.gitleaks.toml`, which this change does not touch, and `docs/quality/README.md:50-53` (the self-test masks what the guard flags) stays true.
- `evals/review/README.md:158-160` is true: 8 occurrences, in 3 lines, replaced by hand before the save (the `qa-logs` copy holds 8 placeholders and 0 fixtures).
- Only the 4 files of the body changed; `save-log.sh`, `scan-check.mjs`, `is-text.sh`, `run-case.sh`, `score.mjs`, `evals/review/cases/` and `.claude/skills/review-pr/` did not. `plan-scope` prints `Route: none needed (no product path changed).`; `harness-change` labels it `harness`.
- The body has 32 lines of the author's text (34 with the attribution), the fixed headings in order. Its figures match mine (364/365 and 365/365, 361 earlier checks, 6 findings and exit 3 on the stored run, exit 0 at the head, 1 finding per added value) except three that depend on how one counts: "71 refusal checks" (69 names say "refuse", 80 with exit-3, not-saved and fails wording, the same in both runs); "2 of 38 positions" (with all 37 replacement characters, 10 of 38 positions have a substitution that both guards save); and the Blast Radius sentence that S1 corrects.
- No comment was added: the only added `#` lines are the 5-line header of the guard, an existing comment made true.

## Blockers

None.

## Should fix

**S1. A log holding `=` and then the fixture is now saved; `main` refused it, the body says it is refused, and no check tries it.** `scripts/qa/gitleaks-logs.toml:52`

- Evidence: of the 80 one-character additions, the head refuses 79 and `main` 80; the one saved is `=` before the fixture (`variants-summary.txt`). Scanned directly with gitleaks 8.30.1 (`gitleaks-direct.txt`), `=`, `==`, `===`, `= ` and `"=` before the fixture give `main` a finding whose secret equals the fixture, so the entry drops it; with 4 or more `=` the head still reports it (the secret is the fixture and 1 to 4 more characters).
- Why: `generic-api-key` allows up to five quote, space or `=` characters between the assignment and the value (`[\x60'"\s=]{0,5}`), so gitleaks reads those `=` as part of the assignment, not of the value. The entry does what its description says, drop a finding whose secret is exactly the fixture, and what it lets through holds nothing but the fixture and up to three `=`: no secret beyond the public value can pass, so this is not a Blocker. But "one character added before it" is among what must still be refused, the Blast Radius says "Any other value, including one character more, less or different, is refused as before", and check 4 (`scripts/qa/qa.test.sh:146`) adds only `x` before and `4` after, so nothing pins the gap.
- Fix: either narrow the entry so that a `=` before the value is not dropped (a `regexTarget = "match"` regex could do it; I did not try one), or keep it and make the statements true: name the leading `=` in the Blast Radius and in the README's sentence on the second relaxation, and pin it in `qa.test.sh` (for example: four `=` before the fixture are refused), so that a gitleaks or rule change that widens it turns a check red.

## Notes

**N1. Two widenings of the entry survive the four checks.** `scripts/qa/qa.test.sh:146`. With `(?i)` added the checks pass 4/4, so a case-insensitive entry would go unseen; today's entry is case-sensitive (29 of 29 case changes refused) but no check tries one. An upper-case variant in `near/` would pin it. With `targetRules` removed they pass 4/4 too: no rule of the guard but `generic-api-key` reads the fixture as a secret, so only a probe rule shows the key matters, and it does. `regexTarget` removed is equivalent.

**N2. Guard-wide, not this change: `generic-api-key` reports no value that holds one of its stop words.** `docs/quality/README.md:171`. gitleaks 8.30.1 gives the rule 1,446 stop words, 603 of them of 3 or 4 characters. A random 33-character value with `about` in it, after an `api_key` assignment, is saved by `main` and by the head; the same value with 5 other characters in its place is refused (`stopword-demo.txt`). Of 5,000 random values each, 0.5 % of 32-character `[a-z0-9]`, 1.2 % of 40-character `[A-Za-z0-9]` and 0.1 % of 64-character hex values held one. The README's "Two gaps" paragraph names the default allowlist's `true`, `false`, `null` and the alphabet stop word, with odds for provider tokens, but not these. The follow-up I would open, as a harness issue: "log guard: `generic-api-key` passes any value that holds one of its 1,446 stop words". It would measure the rate on `qa-logs`, then either add a rule to `gitleaks-logs.toml` with the same regex and entropy and no stop words (with its false positives counted on `qa-logs`), or at least give the rate in that paragraph.

**N3. Not this change: the application accepts the fixture as a real `JWT_SECRET`.** `apps/api/src/modules/config/config.schema.ts:12` asks only `.min(32)`, the fixture has 38 characters, and nothing depends on `NODE_ENV`, so a `production` environment could boot with it, as with the `.env.example` and CI values, also public. No environment that runs uses the fixture. The value is public either way; a follow-up could refuse the repository's published values when `NODE_ENV` is `production`.

**N4. "A later run needs no such edit" holds for the forms seen so far.** `evals/review/README.md:159`. Of 12 forms, the 9 that `main` reports include 7 the head saves (a JSONL tool result with escaped newlines, a diff line, a quoted shell command, an env line, an env value ending in an escaped newline, grep output, YAML double quotes), and the stored run saves. Two stay refused, safely: the fixture right after a keyword and followed by `.` (the end of a sentence) or by `=`, because gitleaks reads that character into the secret. A transcript with such a line would need the hand edit again.

**N5. CodeRabbit's one finding is not this pull request's.** `scripts/qa/gitleaks-logs.toml:2`. Asked by the owner, it reviewed `08c6431` (review 6478261398) and left 1 Minor finding: move the header comment's explanation to the documentation. The header is on `main` (5 lines) and this change rewrites it to be true (5 lines), on the owner's instruction; it adds no comment. Whether a configuration file's header falls under the no-comments rule of `AGENTS.md` is a question for that rule.

## Not verified

- `npm run typecheck`, `npm test`, `npm run build` and `test:int` were not re-run here: the change touches no TypeScript, and CI's `typecheck`, `unit`, `build`, `api` and `e2e` passed on the head.
- A narrower entry for S1 was not tried.
- Of the CI job logs, only `qa-scripts` and `secret-scan` were read line by line; the others for their result.
- No gitleaks version other than 8.30.1.

## Verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "08c643102cbc43601727e9e0dd88bc204a12bcf8",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A log holding = and then the JWT_SECRET fixture is saved at the head and refused on main; the body says it is refused and no check tries it",
      "evidence": [
        { "file": "scripts/qa/gitleaks-logs.toml", "line": 52 },
        { "file": "scripts/qa/qa.test.sh", "line": 146 },
        {
          "link": "https://github.com/KaneNguyen03/poke-life/tree/260d91b44f9ced5fc178fad915ee952d69955c9b/pr/86/08c6431/review-20261223T120328Z"
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A case-insensitive entry and an entry without targetRules both pass the four checks",
      "evidence": [{ "file": "scripts/qa/qa.test.sh", "line": 146 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Guard-wide: generic-api-key reports no value holding one of its 1,446 stop words, on main as at the head",
      "evidence": [{ "file": "docs/quality/README.md", "line": 171 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The application accepts the public fixture as a real JWT_SECRET in any NODE_ENV",
      "evidence": [{ "file": "apps/api/src/modules/config/config.schema.ts", "line": 12 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The fixture followed by . or = after a keyword is still refused, so a later run can still need a hand edit",
      "evidence": [{ "file": "evals/review/README.md", "line": 159 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "CodeRabbit's one finding is about a header comment that is on main and only made true here",
      "evidence": [{ "file": "scripts/qa/gitleaks-logs.toml", "line": 2 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "4 files, the ones the body names; plan-scope prints Route: none needed (no product path changed); label harness; save-log.sh, the runner, the scorer, the cases and the review skill unchanged"
    },
    "tests_added": {
      "result": "pass",
      "reason": "4 checks in scripts/qa/qa.test.sh: the fixture read from config.test.ts, saved, a same-shape value refused, 40 near variants refused"
    },
    "failing_first": {
      "result": "pass",
      "reason": "the author's qa-red.txt and my run: main's guard 364/365 exit 1, only the saved check red (got 3); head 365/365 exit 0"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added # lines are the existing 5-line header of gitleaks-logs.toml, rewritten to be true"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks git over 942efe8..08c6431 exit 0; the fixture is added once, in gitleaks-logs.toml, and appears 0 times in the body, comments, review and pr/86 logs; no .env tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "stored run 20261223T072950Z with the fixture put back in its 8 places: main 6 findings exit 3, head saved exit 0, and each of 8 added values refused with 1 finding of its rule"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints Route: none needed, and the review skill asks for a planted case only on the fix route; this change's regression check is the qa.test.sh check that is red on main's guard"
    }
  }
}
```

Verdict: pass with conditions

