# CI guards

The checks in `.github/workflows/pr-guards.yml`, each with the failure it prevents. They run on
every pull request (and the self-test and secret scan on every push to `main`) in under a minute.
Every script has a self-test: `node scripts/guards/guards.test.mjs`. The agent-side guard is in
[guardrails](guardrails.md).

| Job | Fails when | Prevents |
| --- | --- | --- |
| `pr-title` | The title is not `type(scope): subject` (scope optional; type one of build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test), ends with a full stop, starts the subject with a capital, or says WIP | Titles like v1's "Quan merge main" and "Update README.md" (#2 to #10), which name neither the change nor the area, and which the scope check cannot map to the plan |
| `plan-scope` | A plan PR changes a path outside its section of the plan and the body's `## Scope` does not name that path (or a directory of at least two levels containing it) in backticks; or a PR changes product paths and is not mapped to any plan section | An unexplained out-of-section change. #14 changed `apps/api/tsconfig.json` and `apps/api/vitest.config.ts`, outside PR 3's list, and explained both; the check now makes that explanation mandatory |
| `secret-scan` | gitleaks finds a secret in a commit the PR adds, or a `.env` file is tracked | What v1's frontend did: a tracked `.env`, changed in 10 commits (inventory §6). GitHub push protection is on but covers provider token formats only |
| `harness-change` | Never fails. Labels the PR `harness` and lists the files in the job summary when it changes `.claude/`, `.github/`, `scripts/guards/`, `scripts/qa/`, `evals/`, `.gitleaks.toml`, `docs/process/plan-scope.json`, `docs/process/guardrails.md`, `docs/quality/v1-defects.json`, `AGENTS.md` or `CLAUDE.md` | A weakened check passing review unnoticed. #13's first head had tests that read their limits from the code under test; a reviewer found it only by mutating the code |
| `guards-selftest` | A guard script's own tests fail, or `docs/process/plan-scope.json` disagrees with the plan's PR table | A guard edit that passes everything, and a map that drifts from the plan |

## The plan as data

`docs/process/plan-scope.json` holds every plan section's "May touch" list as globs (`**` crosses
directories, `*` does not). A PR maps to a section by its title, which must be the plan's title
exactly, or by a body line `Plan: PR <id>`. `always` lists paths any PR may change (the lockfile).
`aliases` names paths the plan gives only in words ("routes", "locale files"); PR 9a decides where
they live and updates the alias in its own PR. `exempt` takes a PR number and a reason; it is empty,
because every open PR passed when the check was introduced (#14: 30 files, 2 outside, both explained).

When a plan section changes, change its entry in the same PR. The self-test fails when a title in
the map differs from the plan's table.

## Running a guard locally

```sh
node scripts/guards/pr-title.mjs --title "feat(api): catalog"
node scripts/guards/plan-scope.mjs --pr 14          # a GitHub PR, against origin/main
node scripts/guards/plan-scope.mjs --title "feat(api): catalog" --body-file body.md   # this checkout
node scripts/guards/harness-change.mjs
gitleaks git . -c .gitleaks.toml --log-opts="origin/main..HEAD"
```

## Allow-lists

`.gitleaks.toml` relaxes only gitleaks' generic, entropy-based rule, and only in test files,
`apps/api/test/`, `e2e/` and `.env.example`, where fixture values live by design (#14's
`config.test.ts` holds a fake `JWT_SECRET`). A provider token in a test still fails. A line can be
marked `gitleaks:allow` after review; doing so changes no harness file, so the reviewer looks for
the marker in the diff.
