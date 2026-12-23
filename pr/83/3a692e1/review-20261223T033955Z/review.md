# Review 6472805276 on #83

- Reviewed commit: `3a692e10b0d9bd1785dd760ba3f4118956ee065a`
- Submitted: 2026-12-23T03:39:55Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/83#pullrequestreview-6472805276

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 3a692e10b0d9bd1785dd760ba3f4118956ee065a, run in a scratch clone on codebox. The head merged with `main` 125a22e is a fast-forward: `git merge-tree --write-tree origin/main HEAD` gives the head's own tree, `26cdfd2`.

**Pass.** The override puts the first patched `mysql2` (3.25.0) in the lockfile, with the registry's own hash, and changes nothing else. `npm audit` goes from exit 1 on `main` to exit 0 on the head. Every `prisma` command and every test suite passes, and `mysql2` is never loaded. I found three Notes. None blocks or conditions the merge.

### What I ran

| Check | Command | Result |
| --- | --- | --- |
| Advisory | `gh api /advisories/GHSA-f763-mv98-7rv9` | high, published 2026-12-21T19:32:13Z, not withdrawn; `mysql2` `<= 3.24.6`, first patched `3.25.0` |
| Version | `npm view mysql2@3.25.0 version dist.integrity dependencies deprecated`, `npm view mysql2 time dist-tags versions` | 3.25.0 published 2026-11-29T23:12:46Z, no prerelease part, not deprecated (`latest` is 3.27.0); only canaries exist between 3.24.6 and 3.25.0 |
| Hash | `dist.integrity` against `package-lock.json:6325` | equal: `sha512-uImBgrg4…I3j+A==` |
| Lockfile diff | compare the `packages` maps of `main` and the head | changed: `node_modules/mysql2` only. Removed: `node_modules/named-placeholders` only. Added: none |
| New ranges | `package-lock.json:6333-6334` against the entries at `:6130` and `:7620` | `lru.min` `^1.1.5`: locked 1.1.5. `sql-escaper` `^1.10.0`: locked 1.10.0. Both satisfied, both unchanged from `main` |
| `named-placeholders` | every dependency field of `main`'s lockfile; `git grep named-placeholders` | only `node_modules/mysql2` depended on it; no source reference (exit 1) |
| Sources | every `resolved` of the head's lockfile; `lockfileProblems()` of `scripts/guards/plan-scope.mjs` | 600 entries: 595 under `https://registry.npmjs.org/` and 5 workspace links (`apps/*`, `packages/*`); `[]` |
| `npm ci` on `main` | | exit 0 |
| `npm audit --omit=dev --audit-level=high` on `main` | | exit 1: `minimatch` low, `mysql2 <=3.24.6` high, `prisma` high through it, "3 vulnerabilities (1 low, 2 high)", "Will install prisma@8.0.0-rc.46" |
| `npm ci` on the head | then `git status --porcelain` | exit 0, clean |
| `npm install --package-lock-only`, then `npm install` | then `git status --porcelain` | exit 0, exit 0 ("up to date, audited 529 packages"), clean |
| `npm audit --omit=dev --audit-level=high` on the head | | exit 0: "1 low severity vulnerability" (`minimatch` 11.0.9) |
| `npm ls mysql2`, `npm ls --all` | | `prisma@7.10.1` then `mysql2@3.25.0 overridden`, with `lru.min@1.1.5` and `sql-escaper@1.10.0`; `--all` exit 0 |
| `prisma generate` | `npx --no-install prisma generate` in `apps/api` | exit 0, "Generated Prisma Client (v7.10.1)" |
| Migrations and seed | `npm run db:reset` | exit 0: 3 migrations applied, then the seed (20 ingredients, 373 orders) |
| Migration status | `npx --no-install prisma migrate status` | exit 0, "Database schema is up to date!" |
| Integration tests | `npm run test:int` | exit 0: 30 files, 299 tests |
| Lint, typecheck | `npm run lint`, `npm run typecheck` | exit 0, exit 0 |
| Unit tests | `npm test` | exit 0: 11 + 191 + 117 + 609 = 928 tests |
| Build, then lint again | `npm run build`, `npm run lint` | exit 0, exit 0 |
| Built API | `node apps/api/dist/main.js`; `GET /api/v1/readyz`, `/api/v1/products`, `/api/v1/ingredients` | 200 `{"status":"ok"}`, 200 (10 items), 200 |
| Scope | `node scripts/guards/plan-scope.mjs --pr 83` | exit 0, `Route: fix between plan PRs. 2 changed.` |
| Hygiene | `gitleaks git . --log-opts="origin/main..3a692e1"`; tracked `.env`; the added-comment grep of step 5 | "no leaks found"; none; one hit, the lockfile's `resolved` URL (JSON holds no comments) |

**Is `mysql2` ever loaded?** The body's evidence for this is static, so I also checked it while the code ran. A `node:module` `registerHooks` resolve hook, loaded with `NODE_OPTIONS=--import`, logs each process that resolves a file under `node_modules/mysql2`, `lru.min` or `sql-escaper`. Control: `node -e "require('mysql2')"` logs 3 lines. With the hook on, these commands log **0 lines across 60 processes**:

- `prisma generate`;
- `npm run db:reset`: `prisma migrate deploy`, then the seed, run through `node … prisma/seed.ts`;
- `prisma migrate status`;
- `npm run test:int`: 36 processes, 30 of them vitest forks;
- the built API, serving the three routes above.

The CLI of `prisma` names `mysql2` in one place only: a lazy `import("mysql2/promise")` in `node_modules/prisma/build/cli.js`, inside Studio's `mysql` executor (`createPool`). This repository's PostgreSQL setup never reaches it.

**CI on the head.** `gh pr checks 83` shows 22 jobs pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. What the logs of the jobs that matter print:

- [`audit`](https://github.com/KaneNguyen03/poke-life/actions/runs/51233541046/job/158252483268): "1 low severity vulnerability".
- [`api`](https://github.com/KaneNguyen03/poke-life/actions/runs/51233541046/job/158252483316): 3 migrations, the seed twice, then "Tests 299 passed (299)".
- [`migrate-diff`](https://github.com/KaneNguyen03/poke-life/actions/runs/51233541046/job/158252483067): "No difference detected."
- [`plan-scope`](https://github.com/KaneNguyen03/poke-life/actions/runs/51233541056/job/158252481948): "Route: fix between plan PRs. 2 changed."
- [`unit`](https://github.com/KaneNguyen03/poke-life/actions/runs/51233541046/job/158252483076): 928 tests.
- [`e2e`](https://github.com/KaneNguyen03/poke-life/actions/runs/51233541046/job/158252483261): "22 passed".

CodeRabbit is `skipping`. Its only comment on this head is "Review limit reached", and it has posted no review on #83, so it has no findings to class.

### Breaks

No executable code changed, so there is no mutation run. Instead I made one break for each way the lockfile or the override could go wrong, and ran the command CI runs. Each break was made in the scratch clone and reverted.

| # | Break | Command | Result |
| --- | --- | --- | --- |
| 1 | `mysql2` `resolved` set to `https://registry.example.com/…` | `lockfileProblems()` (the `plan-scope` job) | caught: "resolved from https://registry.example.com/mysql2/-/mysql2-3.25.0.tgz, not https://registry.npmjs.org/mysql2/-/mysql2-3.25.0.tgz" |
| 2 | `resolved` set to a `git+https` URL | same | caught |
| 3 | `integrity` removed | same | caught: "integrity missing" |
| 4 | `integrity` replaced by a sha1 | same | caught: "integrity is not a sha512 hash" |
| 5 | `version` 3.25.1 with the 3.25.0 tarball | same | caught |
| 6 | `main`'s lockfile on the head's tree | `npm audit --omit=dev --audit-level=high` (the `audit` job) | exit 1, `mysql2 <=3.24.6` |
| 7 | `mysql2` entry set to 3.24.6 | same | exit 1 |
| 8 | override deleted, lockfile kept | `npm ci --dry-run` (how every job installs) | **exit 0** (N3); `npm ls` exits 1 with `invalid: mysql2@3.25.0` |
| 9 | override set to `3.24.6`, lockfile kept | same | **exit 0** (N3) |
| control | root `prettier` 3.10.0 against the locked 3.10.1 | same | exit 1: "`npm ci` can only install packages when your package.json and package-lock.json … are in sync" |

Existing checks already pin breaks 1 to 5: `scripts/guards/guards.test.mjs` (SF1, H5/H6). The planted cases `v1-s8-audit-*` pin the `audit` job. I propose no new planted case. Breaks 8 and 9 show how npm behaves; they are not a defect of this PR.

### The body

- I checked each sentence against the runs above. All are true. Two need a word (N1, N2).
- The "How this was checked:" line (Tradeoffs, line 20) ends with that phrase and has nothing after it on the line. **Not a finding:** it introduces the nested list on lines 21–25. The list has been there since the PR opened: the body has no edits, and the `plan-scope` log on this head prints the same list. Each of its five items holds:
  - `apps/api/prisma/schema.prisma:12` has `provider = "postgresql"`;
  - `apps/api/src/modules/prisma/prisma.service.ts:2` and `:11` use `PrismaPg`;
  - the `dependencies` of `@prisma/client` 7.10.1 are only `@prisma/client-runtime-utils`;
  - `npm ls mysql2` shows only the `prisma` path;
  - `git grep -il mysql -- apps packages e2e infra` exits 1.
- The body is 40 lines; line 40 is the attribution, followed by a final newline. Its headings are `Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius` and `Verification`, in that order. `## Scope` names both files (lines 13–14).

### Regression case

`plan-scope` prints `Route: fix`, and there is no new folder under `evals/planted/cases/`. The body gives its reason on line 16: "There is no planted case, because this fixes no defect in the repository's code. The advisory is in a dependency, and without the override the `audit` job is the check that fails." The skill on `main` (step 2) makes the item `n/a` when the body gives a reason.

The reason is enough. The rule (`docs/quality/README.md:356`) covers a bug that escaped into the repository, and its case "must fail the fix's new test". This PR adds no test. The check that would catch a revert is the required `audit` job itself (breaks 6 and 7), and `v1-s8-audit-*` already guard that job.

### Blockers

None.

### Should fix

None.

### Notes

- **N1.** Why says the audit job "fails on `main` (125a22e)", but the check run recorded on 125a22e is green. [Job 156160847790](https://github.com/KaneNguyen03/poke-life/actions/runs/50609009098/job/156160847790) passed at 2026-12-20T09:43:05Z, before the advisory came out (2026-12-21T19:32:13Z). The sentence is true of a run today: `npm audit` on `main` exits 1 here, and `audit` fails on #81 (79a957b) and #82 (0a128ad). No change needed. Expect a reader who opens `main`'s checks to see green.
- **N2.** Blast Radius says "Only the `prisma` CLI (generate, migrate, seed) runs with `mysql2` 3.25.0." Here the seed is not run by the CLI: `apps/api/package.json:15` runs `node … prisma/seed.ts`, and `prisma.config.ts` sets no seed. The probe also shows that generate, migrate and the seed never load `mysql2`. As an upper bound the sentence is true, but it overstates what can load `mysql2`. No change needed.
- **N3.** `npm ci` does not check the override against the lockfile for a transitive entry. Breaks 8 and 9 exit 0; the control exits 1. In CI, the lockfile pins 3.25.0, not the override at `package.json:48`. The override keeps a regenerated lockfile at 3.25.0, as the body's `npm update` step shows. When the override is removed (the last sentence of Blast Radius), remove it and let npm rewrite the lockfile in the same commit. `npm ls` (exit 1, `invalid`) is the command that catches a half-removal. No change needed in this PR.

### Not verified

- The author's steps: "`npm install` left the lockfile as it was, reporting `mysql2@3.24.4 invalid`. `npm update mysql2` then wrote the override". Repeating them means an install on a modified `main`, which this run was not cleared to do. The result they describe is verified: a lockfile at 3.25.0, in sync, that `npm install` leaves unchanged.
- A wrong but well-formed sha512 for `mysql2`. The guard checks only the form of the hash (break 4); npm's EINTEGRITY check would catch a wrong one at fetch time. I did not run `npm ci` on such a tree. The head's hash equals the registry's `dist.integrity`, and `npm ci` on the head checked the tarball against it.
- That `npm run db:destroy` ran on the author's machine.
- `e2e` locally. I did not run it, because it needs a browser and the host is a shared two-core machine. CI's `e2e` passed 22 tests.

Logs (redacted): [`pr/83/3a692e1/review-20261223T033737Z`](https://github.com/KaneNguyen03/poke-life/tree/153f098452b7747735f595fc1bfef6f94d12d847/pr/83/3a692e1/review-20261223T033737Z) on `qa-logs`.

```json
{
  "verdict": "pass",
  "commit": "3a692e10b0d9bd1785dd760ba3f4118956ee065a",
  "findings": [
    {
      "id": "N1",
      "severity": "note",
      "title": "the audit check recorded on main 125a22e is green (20 Dec, before the advisory); the body's 'fails on main' holds for a run today",
      "evidence": [
        {
          "link": "https://github.com/KaneNguyen03/poke-life/actions/runs/50609009098/job/156160847790"
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "Blast Radius names the seed as a prisma CLI command; it runs through node, and nothing loads mysql2",
      "evidence": [{ "file": "apps/api/package.json", "line": 15 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "npm ci does not hold the override against the lockfile for a transitive entry; remove both together later",
      "evidence": [{ "file": "package.json", "line": 48 }]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "plan-scope: Route: fix between plan PRs. 2 changed. Both files are named under ## Scope (body lines 13-14)."
    },
    "tests_added": {
      "result": "n/a",
      "reason": "no code changes: package.json and package-lock.json only; the required audit job is the check"
    },
    "failing_first": {
      "result": "pass",
      "reason": "npm audit --omit=dev --audit-level=high exits 1 on main 125a22e (mysql2 <=3.24.6 high) and 0 on the head, here and in the audit job"
    },
    "no_comments": {
      "result": "pass",
      "reason": "JSON files only; the added-comment grep hits only the lockfile's resolved URL"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "gitleaks on origin/main..3a692e1: no leaks found; no .env tracked"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "prisma generate, db:reset (3 migrations and the seed), migrate status, test:int (299), lint, typecheck, test (928) and build exit 0; the built API answers readyz 200 and never loads mysql2"
    },
    "regression_case": {
      "result": "n/a",
      "reason": "Route: fix with no new case; body line 16: 'There is no planted case, because this fixes no defect in the repository's code. The advisory is in a dependency, and without the override the audit job is the check that fails.'"
    }
  }
}
```

Verdict: pass

