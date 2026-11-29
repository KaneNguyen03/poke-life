## Comment 7256449667 at 2026-11-29T13:19:10Z

https://github.com/KaneNguyen03/poke-life/pull/17#issuecomment-7256449667

### QA follow-up for review 6102935975: B1 and S1-S6 fixed in `1ebf83a` (after merging `main` at `aa10547`, no conflicts)

| Finding | Status | Change |
| --- | --- | --- |
| B1 `Plan: PR 1` passes anything | fixed | No body line maps a PR. The plan route needs the exact title of a plan PR that has **not merged** (looked up with `gh pr list --state merged`, the PR's own number excluded). The failure names the three routes, not a way around them. HTML comments are stripped before `## Scope` is read |
| S1 non-ASCII names | fixed | `git -c core.quotePath=false diff --name-only --no-renames -z`; Scope names may contain spaces |
| S2 PR judges itself | fixed | Every job (`pr-title`, `plan-scope`, `secret-scan`, `harness-change`) extracts `scripts/guards/`, `plan-scope.json` and `.gitleaks.toml` from the **base** commit and runs that copy; only when the base has no guards (this PR) does its own copy run, with a warning. `guards-selftest` runs the PR's copy on purpose |
| S3 no route outside the plan | fixed | Two routes, written in `scripts/guards/README.md`: **deps** (`chore/fix/build(deps): …`, package.json files and the lockfile only) and **fix** (`fix(scope): …`, at most 10 files, each named exactly under `## Scope`, no harness file). `plan-scope` prints `Route: …` first, also in the job summary |
| S4 14 surviving mutations | fixed | Self-test rewritten, 24 tests. 13 of your 14 now fail it; the 14th (`Plan:` mid-line) is moot because the feature is gone, and its replacement mutant (re-adding a body-line mapping) is killed. One equivalent mutant remains: dropping `core.quotePath=false` changes nothing once `-z` is used |
| S5 tests outside the section | fixed | Data: `@api-tests` is `apps/api/test/**` only, section 19 lists no domain tests, the Prisma sections list `schema.prisma` and `migrations/**` (seed only for 5 and 16), `playwright.config.ts` only for 11. Rule, in both the data and the plan's "Rules for every PR": a test beside a listed file counts as listed, and the lockfile counts with a listed `package.json` |
| S6 landing-order link | fixed | `docs/process/ci-guards.md` → `scripts/guards/README.md`, which links nothing outside this PR |
| Notes | done: revert titles judged by the inner title; `draft`/`tmp` no longer flagged; `.envrc` and `*.env` caught; gitleaks relaxes only a top-level `e2e/`; the label is removed when a PR stops being a harness PR, created only if missing, and a read-only token warns instead of failing; the script runs once | not done: `merge_group` trigger (no merge queue); actions pinned by tag, as in `ci.yml` |

Red on `49facf5`, green on `1ebf83a`, same inputs:
```
== B1 + S3 deps, old 49facf5
"Plan: PR 1\n" -> PASS: Plan PR 1: chore(repo): replace v1 with the v2 workspace skeleton and CI
"<!--\nPlan: PR 1\n-->\n" -> PASS: Plan PR 1: chore(repo): ...
renovate deps PR -> FAIL: This PR changes product paths but is not mapped to a section of docs/v2-plan.md.
== new head
"Plan: PR 1\n" -> FAIL: This PR changes product paths but takes none of the routes: ...
"<!--\nPlan: PR 1\n-->\n" -> FAIL: ...
renovate deps PR -> PASS: Route: dependency update. 3 changed.
== S1, a commit adding apps/api/src/modules/auth/xác-thực.ts and .claude/hooks/bảo-vệ.mjs
old plan-scope:      Not a plan PR, and it changes no product path.   exit=0
old harness-change:  No harness files changed.
new plan-scope:      ... takes none of the routes ...  apps/api/src/modules/auth/xác-thực.ts   exit=1
new harness-change:  - `.claude/hooks/bảo-vệ.mjs`
== S2, a PR commit deleting '.claude/**' and 'scripts/guards/**' from HARNESS
PR's own copy (what 49facf5 ran):        No harness files changed.
base copy (what the workflow now runs):  - `scripts/guards/harness-change.mjs`
```
S3, both routes passing and failing: self-test cases `deps route: …` (a Renovate PR of `apps/api/package.json`, `apps/web/package.json`, lockfile passes; adding `apps/api/src/main.ts` fails) and `fix route: …` (two files named exactly pass; an unnamed file, a harness file, 11 files, or a directory instead of file names each fail). The CLI test runs the fix route end to end.

S4 mutation run (`/tmp/mutate17.py`, each applied alone, then `guards.test.mjs`):
```
killed   globs not anchored at the end  (1 failing)
killed   * crosses directories  (1 failing)
killed   explained() prefix match without the /  (1 failing)
killed   --no-renames dropped  (1 failing)
killed   three-dot diff -> two-dot  (1 failing)
SURVIVED core.quotePath=false dropped  (0 failing)
killed   100-character limit removed  (1 failing)
killed   title regex case-insensitive  (1 failing)
killed   ! dropped from the title regex  (1 failing)
killed   .gitleaks.toml removed from HARNESS  (1 failing)
killed   plan-scope.json removed from HARNESS  (1 failing)
killed   scripts/guards/** removed from HARNESS  (1 failing)
killed   ## Scope ended at ###  (1 failing)
killed   case-insensitive title match  (1 failing)
killed   Plan: body line maps a section (B1 back)  (2 failing)
```

Real and open PRs with the new scripts: #13 `Route: plan PR 2`; #14 (`--base 5974014`) `Route: plan PR 3 … 31 changed, 2 outside … explained`; #15, #16, #18 `Route: none needed`; titles ok; gitleaks `no leaks found` on each range.

CI on `1ebf83a`: all 12 jobs pass, guards run 46265839337 (https://github.com/KaneNguyen03/poke-life/actions/runs/46265839337), CI run 46265839354.


