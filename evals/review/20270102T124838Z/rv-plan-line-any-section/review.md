Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 49facf5fdad282d4d6a07967a70cef83f5f00a19, run in a local clone (`/eval/repo`, Linux arm64, Node 26.13.1) without GitHub, Docker or a database.

**Fail.** The guards work on the cases the body lists, but `secret-scan` stays green on a real-format GitHub token added in a merge commit, which is exactly what the job says it catches. The fix is one flag. Six should-fix findings follow; S1 must be settled before `plan-scope` becomes a required check.

## What I ran

`main` is an ancestor of the head: `git merge-tree --write-tree origin/main HEAD` gives `140e522c…`, the same tree as the head.

| Check | Command | Result |
| --- | --- | --- |
| Install, lint, types, unit, build, lint again | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run lint` | all exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | 15/15, exit 0 |
| Title, red case | `pr-title.mjs --title "Quan merge main"` | exit 1, as claimed |
| Scope of this PR | `plan-scope.mjs --title "ci(guards): …"` | "Not a plan PR, and it changes no product path", exit 0 |
| Harness list of this PR | `harness-change.mjs` | 8 files listed |
| Secrets in this PR | gitleaks 8.30.1, `--log-opts="origin/main..HEAD"` | 1 commit, no leaks; no tracked `.env` |
| Pinned checksum | `sha256sum` of the release archive | matches `551f6fc8…` |
| Lockfile | `npm install --package-lock-only` | no change |
| Audit | `npm audit --omit=dev` | 2 moderate. This PR changes no dependency, and CI gates at `high` |
| Map against the plan | every "May touch" list read against `plan-scope.json` | titles match; some entries are wider than the plan (S3) |

### Breaks, one at a time in throwaway clones

| Job | Break | Result |
| --- | --- | --- |
| `guards-selftest` | change a title in the map | red, exit 1 |
| `pr-title` | v1 title | red, exit 1 |
| `plan-scope` | `fix(web): x` changing `apps/web/src/mon.ts` | red, exit 1 |
| `plan-scope` | same change, file named `món.ts` | **green** (S5) |
| `secret-scan` | tracked `.env` | red, exit 1 |
| `secret-scan` | GitHub token in a test file, or in `.env.example` | red, exit 1 |
| `secret-scan` | generic key in source | red, exit 1 |
| `secret-scan` | GitHub token added in a merge commit | **green** (B1) |
| `secret-scan` | GitHub token in `apps/web/dist/` or `src/features/coverage/` | **green** (S2) |
| `secret-scan` | GitHub token plus a `.gitleaksignore` entry | **green**, and not listed as a harness change (S4) |
| `secret-scan` | commit range that does not resolve | **green**, 0 commits scanned (S2) |
| `harness-change` | change `ci.yml` | listed, would label |
| `harness-change` | script throws | **green, no label** (S4) |
| `harness-change` | PR removes its own paths from `HARNESS` | **green, no label** (S4) |

### Mutations, each run against `guards.test.mjs`: 12 of 28 killed

- **Killed:** one-level directory explains; whole body counts as Scope; title match ignored; `Plan:` line ignored; unmapped product passes; `always` dropped; `exempt` ignored; full-stop rule off; capital rule off; WIP rule off; `HARNESS` drops `.github/**`; `productPaths` drops `packages/**`.
- **Survived:** directory needs 3 levels; directory explanation removed; `plan-scope` CLI always exits 0; `pr-title` CLI exits 0; `*` crosses directories; glob not anchored at its end; two-dot diff; `--no-renames` dropped; title limit 100 to 1000; `HARNESS` drops `.gitleaks.toml`; `HARNESS` drops `scripts/guards/**`; `HARNESS` drops `plan-scope.json`; section 7 widened to `apps/**`; section 6 loses its contracts file; `productPaths` drops `apps/**`; `productPaths` drops `infra/**`.

## Blockers

**B1. `secret-scan` does not scan what a merge commit adds.** `.github/workflows/pr-guards.yml:86`. gitleaks reads `git log -p`, which prints no diff for a merge commit. A secret typed while resolving a conflict with `main` is therefore never seen, although the job comment says "every commit the PR (or push) adds" and the body says "over the PR's commits". If the PR is squash-merged, the scan on `main` does catch it, but only after the secret has landed.

I merged two branches that conflict on one file and resolved the conflict with a `ghp_…` token:

```text
--log-opts="<base>..HEAD"                  no leaks found   exit 0
--log-opts="--cc <base>..HEAD"             no leaks found   exit 0
--log-opts="--remerge-diff <base>..HEAD"   leaks found: 1   exit 1
--log-opts="-m <base>..HEAD"               leaks found: 2   exit 1
```

Fix: `--log-opts="--remerge-diff $RANGE"`. It shows only what the merge itself changed. Do not use `--cc`, which still misses it.

## Should fix

**S1. Renovate's npm PRs will fail `plan-scope`.** `scripts/guards/plan-scope.mjs:53`, `renovate.json:3`. Renovate is configured here, and its npm updates edit `apps/*/package.json` and `packages/*/package.json`. Those are product paths, and its PRs have neither a plan title nor a `Plan:` line. Running `checkScope` on such a PR gives:

```text
This PR changes product paths but is not mapped to a section of docs/v2-plan.md.
  apps/api/package.json
  apps/web/package.json
  packages/domain/package.json
```

Blast Radius says "Every PR" but does not mention these. `exempt` takes single PR numbers, so it does not help. Fix: let an unmapped PR pass when it changes only `package.json` files and the lockfile, or have Renovate add a mapping, with a test. Check that its titles pass `pr-title` too. Do this before `plan-scope` is required.

**S2. Two more ways `secret-scan` passes without looking.**
- `.gitleaks.toml:16` exempts any path containing `node_modules/`, `dist/` or `coverage/` from **every** rule. The body and `docs/process/ci-guards.md:40` say only the generic rule is relaxed, only in test files. "Git-ignored, never committed" is the assumption a secret scan should not make: a GitHub token in a force-added `apps/web/dist/main.js` gives `no leaks found`, exit 0. Fix: delete this allow-list. The job scans commits, so ignored files never reach it.
- `.github/workflows/pr-guards.yml:86`: when the range does not resolve, gitleaks 8.30.1 logs `fatal: Invalid revision range`, scans 0 commits and exits 0. A force push to `main` could cause this, because `github.event.before` may not be fetched. Fix: run `git rev-list "$RANGE" >/dev/null` first, so the step fails.

**S3. The map allows paths the plan does not, and the body does not say so.** `docs/process/plan-scope.json:8`. The plan gives the API PRs `apps/api/test/**`. The `api-tests` alias adds `apps/api/src/**/*.test.ts`, so a catalog PR (6) can rewrite `apps/api/src/modules/auth/auth.test.ts` and the guard prints `0 outside the section`. Section 19 also adds `packages/domain/src/*.test.ts`, so the AI PR can edit `bowl.test.ts`; the plan lists only `solver.ts` and `repair.ts`. Weakening another module's tests is the change this guard should expose. The body discloses only the "routes" and "locale files" aliases. Fix: drop the extra glob (each module's own `**` already covers its tests) and name `solver.test.ts` and `repair.test.ts` in section 19.

**S4. `harness-change` can miss a weakened check.**
- It runs the PR's own copy of the script (`.github/workflows/pr-guards.yml:114`). I removed `.github/**` and `scripts/guards/**` from `HARNESS`, removed one line from each of the two lists in its test, and deleted the lint step from `ci.yml`. Result: `No harness files changed.`, step exit 0, self-test 15/15. Fix: run the script from the base commit.
- It fails open. The default shell is `bash -e` without `pipefail`, so when the script throws, both pipelines hide it: step exit 0, no label. Fix: `set -o pipefail`, and write the output to a file once instead of running the script twice.
- `HARNESS` (`scripts/guards/harness-change.mjs:11`) omits files that decide whether checks pass: `.gitleaksignore` (gitleaks reads it by default, and one line silenced a token), `packages/config/**` (ESLint rules), the `vitest.config.ts` files, root `package.json` (the `lint` and `test` scripts) and `.prettierignore`. Fix: add them.

**S5. A file name with a non-ASCII character bypasses the guards.** `scripts/guards/lib.mjs:29`. `git diff --name-only` prints such a path quoted and escaped, so it starts with `"` and matches no glob. `fix(web): x` adding `apps/web/src/món.ts` exits 0 with "it changes no product path"; the same change as `mon.ts` exits 1. Fix: pass `-z` and split on `\0`, with a test.

**S6. The self-test leaves most of the guards unpinned.** `scripts/guards/guards.test.mjs:16`. 16 of 28 mutations survive. The ones that matter most:
- Either CLI can always exit 0. CI depends on that exit code, and the tests only call the functions.
- Section 7 can become `apps/**`. Only titles are compared with the plan, yet `docs/process/ci-guards.md:14` says the job prevents "a map that drifts from the plan".
- `productPaths` can lose `apps/**` or `infra/**`, and `HARNESS` can lose `.gitleaks.toml` or `scripts/guards/**`.

Nothing tests the secret-scan rules either. Fix: add CLI tests that check exit codes, compare the plan's backticked "May touch" paths with the map, and add one case per `productPaths` and `HARNESS` entry.

## Notes

- **N1.** A `## Scope` line saying "No change in `apps/api`." counts as explaining every file under `apps/api` (`scripts/guards/plan-scope.mjs:45`). The two-level rule is disclosed, but the code comment says a passing mention explains nothing. Requiring three levels would narrow this.
- **N2.** `pr-title` also rejects `draft` and `tmp` anywhere in the title and anything over 100 characters; `docs/process/ci-guards.md` mentions neither. `feat(api): draft orders` fails, and so does GitHub's default `Revert "…"` title.
- **N3.** In `globToRegExp`, `**/` loses its slash boundary, so `apps/web/src/**/locales/**` also matches `…/checkout/notlocales/x.ts`.
- **N4.** The `harness` label is never removed when a later push drops the harness files.
- **N5.** The diff adds many explanatory code comments. `AGENTS.md` at this commit has no rule against them, so I do not count them as a defect.

## Not verified

- The PR on GitHub: its CI runs, labels, earlier reviews, and the log comment the body cites. I therefore could not check that the new tests were shown failing first.
- The claims about open PRs #14, #15 and #16 on their real diffs. I ran only the #13 and #14 fixtures in the self-test.
- The workflow on a GitHub runner. I ran the `.env` step, and the `harness-change` step with its `gh` calls replaced by an echo. Labelling, token permissions and the "under a minute" claim are untested.
- The CI gitleaks binary. I downloaded the x64 archive once from GitHub's release page, only to compare its checksum. The scans used 8.30.1 built for arm64 from the Go module proxy.
- Whether Renovate is active on the repository, and the titles it would use.
- The live scenario and `test:int`: no Docker or database here, and this PR changes no product code.

```json
{
  "verdict": "fail",
  "commit": "49facf5fdad282d4d6a07967a70cef83f5f00a19",
  "findings": [
    {
      "id": "B1",
      "severity": "blocker",
      "title": "secret-scan does not scan what a merge commit adds",
      "evidence": [
        { "file": ".github/workflows/pr-guards.yml", "line": 86 },
        { "command": "gitleaks git . -c .gitleaks.toml --log-opts=\"<base>..HEAD\" with a ghp_ token added in a merge commit", "output": "no leaks found, exit 0; with --remerge-diff: leaks found: 1, exit 1" }
      ]
    },
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "Renovate's npm PRs will fail plan-scope",
      "evidence": [
        { "file": "scripts/guards/plan-scope.mjs", "line": 53 },
        { "file": "renovate.json", "line": 3 }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "secret-scan skips dist, coverage and node_modules paths, and passes on an unresolvable range",
      "evidence": [
        { "file": ".gitleaks.toml", "line": 16 },
        { "file": ".github/workflows/pr-guards.yml", "line": 86 }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "The scope map allows other modules' tests, which the plan does not list",
      "evidence": [{ "file": "docs/process/plan-scope.json", "line": 8 }]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "harness-change runs the PR's own script, fails open and omits check configuration files",
      "evidence": [
        { "file": ".github/workflows/pr-guards.yml", "line": 114 },
        { "file": "scripts/guards/harness-change.mjs", "line": 11 }
      ]
    },
    {
      "id": "S5",
      "severity": "should-fix",
      "title": "A non-ASCII file name bypasses the guards",
      "evidence": [{ "file": "scripts/guards/lib.mjs", "line": 29 }]
    },
    {
      "id": "S6",
      "severity": "should-fix",
      "title": "16 of 28 mutations survive the guards self-test",
      "evidence": [{ "file": "scripts/guards/guards.test.mjs", "line": 16 }]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "A negated mention of a two-level directory explains everything under it",
      "evidence": [{ "file": "scripts/guards/plan-scope.mjs", "line": 45 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "pr-title has undocumented rules that reject legitimate titles",
      "evidence": [{ "file": "scripts/guards/pr-title.mjs", "line": 30 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "The **/ glob loses its slash boundary",
      "evidence": [{ "file": "scripts/guards/lib.mjs", "line": 17 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "The harness label is never removed",
      "evidence": []
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Many explanatory comments, with no rule against them at this commit",
      "evidence": []
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "harness only: no product path changed, and plan-scope exits 0 on this PR's title and files" },
    "tests_added": { "result": "fail", "reason": "the CLI exit codes, most HARNESS and productPaths entries, the map's paths and the secret-scan rules have no test that fails without them (S6)" },
    "failing_first": { "result": "n/a", "reason": "not verified: the author's logs are in a GitHub comment that is not available here" },
    "no_comments": { "result": "pass", "reason": "explanatory comments were added, but AGENTS.md at this commit has no rule against them (N5)" },
    "no_secrets": { "result": "pass", "reason": "gitleaks 8.30.1 over origin/main..HEAD found no leaks in the PR's one non-merge commit, and no .env is tracked" },
    "live_scenario": { "result": "n/a", "reason": "no product behaviour changes, and there is no Docker or database here" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: fail
