# Review 6475496813 on #84

- Reviewed commit: `d92a8e2ef619d8ec4124af7a49836b79d4a73eb7`
- Submitted: 2026-12-23T08:07:03Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/84#pullrequestreview-6475496813

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit d92a8e2ef619d8ec4124af7a49836b79d4a73eb7, run in a fresh scratch clone on codebox (the head merged with `main` e77ecf8: the same tree, `8b37e72`).

**Verdict: pass.** The three rows file exactly the five AI API test files and PR 20's folder under `AI suggestions`. Each row and each pin goes red when broken. A PR 20-shaped e2e label turns `main` red and the head green. All 22 CI jobs pass on the head, and nothing else moves. I found no Blocker and no Should fix, only three Notes.

Logs (redacted): [qa-logs `pr/84/d92a8e2/review-20261223T080507Z`](https://github.com/KaneNguyen03/poke-life/tree/4a7b47128451dada183c2f4f56b3e9c90eb05af3/pr/84/d92a8e2/review-20261223T080507Z). Its `scripts/` folder holds the scripts that made the tables below, and its `README.txt` names each file.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Merge result | `git merge-tree --write-tree origin/main HEAD` | `8b37e72`, equal to the tested tree (`00-head.txt`) |
| Map self-test, head | `node --test allure/index.test.js` in `packages/config` | 10/10, exit 0 (`02-selftest-head.txt`) |
| `@poke-life/config` typecheck and tests | `npm run typecheck -w @poke-life/config`, `npm test -w @poke-life/config` | exit 0; 99/99 (`07-…`) |
| Lint | `npm run lint` (every workspace, then `prettier --check .`) | exit 0, "All matched files use Prettier code style!" (`06-lint.txt`) |
| Guards' self-test | `node scripts/guards/guards.test.mjs` | `guards self-test: 94/94 passed`, exit 0 |
| Docs links | `doc-links.test.mjs`; `doc-links.mjs --list` | 15/15; 38 files, 231 relative links, exit 0 |
| Scope guard | `node scripts/guards/plan-scope.mjs --pr 84` | `Route: none needed (no product path changed).`, exit 0 |
| Title guard | `node scripts/guards/pr-title.mjs --title '<title>'` | `PR title ok`, exit 0 |
| Harness label | `node scripts/guards/harness-change.mjs` | lists the 2 files, exit 0; the PR has `harness` |
| Others | `module-table.mjs`, `no-exists-only-tests.mjs`, `no-env-files.sh .` | exit 0 each; 118 checked, 0 refused; `no tracked env file` |
| Upload's feature check | `scripts/qa/allure/features.mjs <map> "AI suggestions"` | head exit 0; `main`'s map exit 1, `--feature "AI suggestions" is not a value of FEATURES` (`05-guards.txt`) |
| Real reporter run, no upload | `ALLURE_RESULTS_DIR=<scratch>/… vitest run` on the three AI unit files and two PR 20-shaped probes | 18 API results, all `feature=AI suggestions`; `ai-suggest/Probe.test.tsx` gives `AI suggestions`; `bowl-builder/SuggestEntryProbe.test.tsx` gives `Web shell and i18n` (`14-reporter.txt`) |
| Hygiene | `git diff origin/main...HEAD \| grep -E '^\+.*(//\|/\*\|#)'`; `gitleaks git . --log-opts=origin/main..HEAD`; grep of the diff for paths, hosts, ports, links | no match (exit 1); `no leaks found`; no match (`09-hygiene.txt`) |
| CI on `d92a8e2` | `gh pr checks 84`; check-runs API | all 22 pass: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit. CodeRabbit: `skipping` (`10-…`, `11-…`) |
| CI job logs read | jobs-logs API | The `unit` job runs `node --test eslint/*.test.js allure/*.test.js` and shows the row test, the e2e label check and the admin check each `✔`, in `ℹ tests 99` / `ℹ pass 99`. `plan-scope` prints `Route: none needed`. `harness-change` lists the 2 files (`12-ci-extracts.txt`) |

### Every test file's feature, `main` → head (`03-features.tsv`)

`featureFor` ran with `main`'s map and with the head's map, over all 130 tracked `*.test.*` / `*.spec.*` files. Exactly five move, all from API platform to AI suggestions: `apps/api/src/modules/ai/ai-client.test.ts`, `ai-pricing.test.ts` and `ai-prompt.test.ts`, and `apps/api/test/ai/bowl-suggestions.int.test.ts` and `smoke.int.test.ts`. These are the six test files #82 added, less the two domain files. The other 125 keep their feature. That includes `packages/domain/src/solver.test.ts` and `repair.test.ts` (Domain rules), and `apps/api/test/authz/authz-matrix.int.test.ts`, which #82 changed (Auth and session slots, like every module's matrix rows).

| Feature | `main` | Head |
| --- | ---: | ---: |
| AI suggestions | 0 | 5 |
| API platform | 19 | 14 |
| Admin statistics | 3 | 3 |
| Auth and session slots | 11 | 11 |
| Catalog | 7 | 7 |
| Chat | 5 | 5 |
| Checkout and payment | 5 | 5 |
| Contracts | 3 | 3 |
| Database and seed | 4 | 4 |
| Demo sandboxes | 6 | 6 |
| Domain rules | 3 | 3 |
| Menu and demo entry | 7 | 7 |
| Orders | 20 | 20 |
| Other | 23 | 23 |
| Web shell and i18n | 14 | 14 |
| **Total** | **130** | **130** |

This table stands in for a live scenario. The body's figures match it: five files, the other 125 of 130, `features.mjs` exit 0 on the head and exit 1 on `main`.

### PR 20's shape (`13-pr20-shape.tsv`)

| Path | `main` | Head |
| --- | --- | --- |
| `apps/web/src/features/ai-suggest/SuggestionsPanel.test.tsx`, `…/SuggestionCard.test.tsx`, `…/nested/useSuggestions.test.ts` | Web shell and i18n | AI suggestions |
| `apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx`, `…/SuggestEntry.test.tsx` | Web shell and i18n | Web shell and i18n |
| `packages/domain/src/solver.test.ts`, `repair.test.ts` | Domain rules | Domain rules |
| `apps/web/src/features/admin/ai/AiPage.test.tsx` (admin page, no row) | Menu and demo entry | Menu and demo entry, which the admin check refuses (H4) |

`docs/process/plan-scope.json` gives PR 20 `apps/web/src/features/ai-suggest/**`, `apps/web/src/features/bowl-builder/**`, `@locales` and `@e2e`, so the scope guard fences PR 20's new folder to the one this map names.

### Breaks and mutations (`04-breaks.tsv`, `04-breaks-paths.txt`, `08-job-breaks.txt`)

Each change was made alone in the clone, then the self-test or the job's command ran, then the change was reverted. The tree was clean after every one.

| # | Change | Exit | Caught by |
| --- | --- | --- | --- |
| H0 | head, unchanged | 0 | n/a |
| M0 | `main`'s map, head's test (failing first) | 1 | row test: `apps/api/src/modules/ai/ai-prompt.test.ts`, `'API platform'` vs `'AI suggestions'` |
| H2 | `main`'s map and test, plus `e2e/zz-ai-suggest.spec.ts` with label `AI suggestions` and `apps/web/src/features/ai-suggest/SuggestionsPanel.tsx` | 1 | e2e label check: `{ file: 'e2e/zz-ai-suggest.spec.ts', label: 'AI suggestions' }` |
| H1 | the same two files, on the head | 0 | n/a (green, as PR 20 needs) |
| H3 / H3b | head, e2e label `AI suggestion` / `AI Suggestions` | 1 / 1 | e2e label check |
| H4 | head, `apps/web/src/features/admin/ai/AiPage.tsx` with no row | 1 | admin check: `'apps/web/src/features/admin/ai/AiPage.tsx'` |
| D1 | row `apps/api/src/modules/ai/` deleted | 1 | row test: `ai-prompt.test.ts` |
| D2 | row `apps/api/test/ai/` deleted | 1 | row test: `bowl-suggestions.int.test.ts` |
| D3 | row `apps/web/src/features/ai-suggest/` deleted | 1 | row test: `SuggestionsPanel.test.tsx`, `'Web shell and i18n'` |
| V1 | `ai-suggest/` row → Web shell and i18n | 1 | row test: `SuggestionsPanel.test.tsx` |
| V2 | `apps/api/test/ai/` row → `AI suggestion` | 1 | row test: `bowl-suggestions.int.test.ts` |
| V3 | `modules/ai/` row → API platform | 1 | row test: `ai-prompt.test.ts` |
| P1 | new row `packages/domain/src/solver` → AI suggestions | 1 | pin `packages/domain/src/solver.test.ts` |
| P2 | new row `packages/domain/src/repair` → AI suggestions | 1 | pin `packages/domain/src/repair.test.ts` |
| P3 | new row `packages/domain/src/solver.test.ts` → Catalog | 1 | pin `solver.test.ts` |
| P4 | new row `packages/domain/src/repair.test.ts` → Other | 1 | pin `repair.test.ts` |
| F1 | the file `solver.test.ts` moved to `apps/api/src/modules/ai/`, map unchanged | 0 | survived (N1) |
| E1 | trailing `/` dropped from the `ai-suggest/` key | 0 | survived, equivalent today: no other folder starts with `ai-suggest` |
| E2 | the three rows moved to the top of the map | 0 | survived, equivalent: the longest prefix wins whatever the order (its own test) |
| J1 | unused `const` in `index.js` | 1 | lint: `'unusedRow' is assigned a value but never used` |
| J2 | a misformatted row | 1 | `prettier --check` |
| J3 | a row value `42` | 2 | typecheck: `allure/index.js(36,3): error TS2322: Type 'number' is not assignable to type 'string'.` |

Of the 16 single changes M0 to F1, 13 were killed (M0, D1 to D3, V1 to V3, P1 to P4, H3, H3b). E1 and E2 survive as equivalent mutants. F1 survives, and it moves a file, not a row (N1). H1, H2 and H4 are the PR 20 and admin cases. The test has no circular read: each expected value is a literal, not a lookup in `FEATURES`.

## Blockers

None.

## Should fix

None.

## Notes

**N1. The two pins hold the map's value for a path, not the file at it.** `packages/config/allure/index.test.js:73` and `:74`. A map change that moves the solver's or the repair step's tests is red (P1 to P4). Moving the file itself is not: with `solver.test.ts` moved to `apps/api/src/modules/ai/`, the self-test stays 10/10, exit 0 (F1), and its results would then read under AI suggestions. This matches the rest of the row test: no line checks that its file exists, and `:47` and `:60` name files that do not exist on purpose. Such a move also leaves PR 19's `packages/domain/src/{solver,repair}.ts`, and the scope guard fences PR 20 away from it. No change needed.

**N2. PR 20's tests beside its bowl-builder entry point will not read under AI suggestions.** They go through the `apps/web/` row at `packages/config/allure/index.js:42`. A real reporter run of a probe at `apps/web/src/features/bowl-builder/SuggestEntryProbe.test.tsx` records `feature=Web shell and i18n` (`14-reporter.txt`). Plan PR 20's unit check "loading the bowl into the builder gives the same total" could naturally sit there. The body says so under `## Tradeoffs`, and the map works per file. This is for PR 20's review: a test meant to read under AI suggestions belongs under `features/ai-suggest/`.

**N3. No planted case covers this map yet.** The `unit` job's command caught D1 to D3 and P1 to P4. `grep -l -r allure evals/planted/cases/*/case.json` matches none of the 100 cases. The review skill's step 4 ("Record what CI caught", `.claude/skills/review-pr/SKILL.md:90`) asks that such breaks become planted cases after this PR merges, from a harness PR off that day's `main`. #76 and #78 left the same gap. This is not a condition of this PR: it is the coordinator's call whether to open that harness PR.

## Not verified

- No Allure upload and no `scripts/qa/allure-run.sh` run, by this run's rules. The reporter runs wrote only to a scratch folder.
- `bowl-suggestions.int.test.ts` and `smoke.int.test.ts` were not run with the reporter, since they need the database. Their feature comes from `featureFor`, the function the reporter calls.
- No local full `npm test`, `npm run typecheck`, `npm run build` or `test:int`, on a disk at 95 %. CI ran them on this head (`unit`, `typecheck`, `build`, `api`), and I read the `unit` log.
- PR 20's real files do not exist. I used throwaway files of its shape and removed them.
- CodeRabbit made no review of this head. Its only comment says "Review limit reached", and the owner's `@coderabbitai review` at 07:51 UTC brought nothing by 08:03 UTC. There is no CodeRabbit finding to class.

```json
{
  "verdict": "pass",
  "commit": "d92a8e2ef619d8ec4124af7a49836b79d4a73eb7",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "The solver and repair pins hold the map's value for the path, not the file: moving solver.test.ts keeps the self-test green",
      "evidence": [{ "file": "packages/config/allure/index.test.js", "line": 73 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "PR 20's tests beside its bowl-builder entry point file under Web shell and i18n, as the body says",
      "evidence": [{ "file": "packages/config/allure/index.js", "line": 42 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "No planted case covers the Allure map; the breaks the unit job caught are candidates after merge",
      "evidence": [{ "file": ".claude/skills/review-pr/SKILL.md", "line": 90 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "only packages/config/allure/index.js and index.test.js, both harness paths; plan-scope prints 'Route: none needed (no product path changed).' exit 0; harness-change lists the 2 files and the PR has the harness label; body 30 lines with Why, What changed, Scope, Tradeoffs, Blast Radius, Verification in order"
    },
    "tests_added": {
      "result": "pass",
      "reason": "three row-test lines (index.test.js:58-60) and two pins (:73-74); deleting any new row turns the self-test red (D1-D3), moving solver or repair in the map turns a pin red (P1-P4)"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's M0 and mine: the new lines against main's map exit 1 on apps/api/src/modules/ai/ai-prompt.test.ts ('API platform' vs 'AI suggestions'); 10/10 exit 0 at the head"
    },
    "no_comments": {
      "result": "pass",
      "reason": "git diff origin/main...HEAD | grep -E '^\\+.*(//|/\\*|#)' matches nothing (exit 1)"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks over origin/main..HEAD: 1 commit, no leaks found; no-env-files.sh: no tracked env file; the diff names no path, host, port or link"
    },
    "live_scenario": {
      "result": "n/a",
      "reason": "no plan live scenario for a harness map change; featureFor over all 130 test files on main and the head (5 move to AI suggestions, 125 keep their feature) and a real reporter run with no upload stand in"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "plan-scope prints 'Route: none needed (no product path changed).', not 'Route: fix', so the skill asks no planted case of this PR; its step 4 asks for post-merge cases of the caught breaks (N3)"
    }
  }
}
```

Verdict: pass

