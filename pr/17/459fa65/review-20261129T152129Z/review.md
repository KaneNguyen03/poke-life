# Review 6103501509 on #17

- Reviewed commit: `459fa65c5b0012c88dfaa1d3f6ea7a5645f2aa79`
- Submitted: 2026-11-29T15:21:29Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/17#pullrequestreview-6103501509

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `459fa65`. The head did not move while I worked. Everything below was run in a fresh clone (`/tmp`, now deleted) with Node 26.13.1 and gitleaks 8.30.1. Test secrets and planted commits stayed local. I set no status.

## Summary

All five Should-fix items from my review of `1ebf83a` are closed or properly documented. The two new scripts do what they say: the base copy judges a PR that weakens or deletes the guards, and the env-file rule catches the cases it lists. `guards-selftest` passes 36/36, and all 13 jobs on `459fa65` are green.

What remains:
- The dependency route checks which `package.json` fields change, but not what the values or the lockfile point at.
- Half of my fresh mutants survive the self-test.

Neither blocks merging. #24 fails `plan-scope`, but correctly, under the written rule. #22 and #23 conflict with this PR on one line of the plan. Both affect the order of merging and requiring, set out at the end.

## Previous Should-fix items, rerun on `459fa65`

- **S1 (#19): closed.** The disagreement is settled. #19's body was edited at 14:31:57 (GraphQL `userContentEdits`); the earlier version, from 13:08:24, is the one I tested last time.
  - Old body, `1ebf83a` guards: `NOT EXPLAINED: …/health.controller.test.ts` and `NOT EXPLAINED: …/config.test.ts`, exit 1.
  - **Old body, `459fa65` guards:** `health.controller.test.ts` is now explained. `NOT EXPLAINED: apps/api/src/modules/config/config.test.ts (named as \`config.test.ts\`; write the full path)`, exit 1. `config.test.ts` sits beside `config.ts`, not beside `config.schema.ts`, which is the file the old body named in full. So "#19 passed as written" is not right for the old body; the author's quoted output matches the edited one.
  - **Current body (full paths), `459fa65` guards:** 6 outside, all explained, exit 0.
  - The rule now does what was asked, and #19 passes as it reads now.
- **S2: closed.** The input from last time, root `scripts.test` changed to `"true"` under `chore(deps): bump vitest`: `NOT A DEPENDENCY FIELD: package.json: scripts`, exit 1. Changes to `workspaces`, a new workspace `package.json`, a deleted `package.json` and invalid JSON are all refused as well.
- **S3: documented.** `scripts/guards/README.md:47-49` sends `.nvmrc` and image tags to the fix route or a plan PR. `fix(node): update node.js to v27` with `.nvmrc` named passes. Caveat: `fix(deps): …` is caught by the deps route first and fails with `NOT A PACKAGE FILE: .nvmrc`, so the scope must not be `deps`. Renovate may also reset a title a person changed when it rebases (see Notes).
- **S4: closed for my seven.** The self-test now has 36 tests, including the base-copy and env-file cases. Fresh mutants are under SF2.
- **S5: closed.** `README.md:13` says `pr-guards.yml` is not protected by the base copy.

## Should fix

**SF1. The dependency route passes changes that point at another source, and nothing checks the lockfile.** The field check works, but what is inside the allowed fields is free. Each case below is a local commit on top of `459fa65`, run with `plan-scope --base 459fa65`, and each prints `Route: dependency update. 1 changed.`, exit 0:

| Change | Shows in the diff as |
| --- | --- |
| `apps/api/package.json`: `"left-pad": "https://example.invalid/left-pad-1.3.0.tgz"` | a dependency line |
| `"left-pad": "github:someone/left-pad#main"` | a dependency line |
| root `overrides`: `"semver": "npm:not-semver@7.6.3"` (every `semver` in the tree replaced by another package) | one override line |
| a brand-new dependency in `apps/web/package.json` | "update minor and patch updates" |
| `package-lock.json` only: `node_modules/@babel/code-frame` `resolved` set to `https://registry.evil.invalid/…` | lockfile maintenance |
| `packageManager: "yarn@4.5.0"` | one field |

CI runs `npm ci` with install scripts enabled (`ci.yml:26` and five more jobs), so a new dependency or a swapped tarball runs code in CI. Reviewers rarely read lockfile diffs. The route's "dependency update" verdict makes such a change look routine. This is not a regression: the plan and fix routes accept any lockfile change too.

Suggested fix, on every route rather than only this one:
- a lockfile check: every `resolved` on `https://registry.npmjs.org/`, with `integrity` present;
- on the deps route, version specs that are registry ranges only (no URL, `git`, `github:`, `file:` or `npm:` alias).

**SF2. The self-test misses 7 of 14 fresh mutants.** Each mutant was applied alone, then `guards.test.mjs` was run.
- **Survived:**
  - `extract-base.sh` exits 0 when neither side has guards (X3)
  - the base path's file list read from the head (X4): a PR that deletes `.gitleaks.toml` would leave it out of the base copy
  - the `.env.example` exception unanchored, so `x.env.example.bak` slips through (V3)
  - **the deps field check applied to the root `package.json` only (D2)**, so a workspace's `scripts.test` changed to `true` would pass
  - removed fields not seen (D3)
  - comparison with `base` instead of the merge base (D4), so a stale branch is judged against newer `main`
  - **a test beside a Scope name matched by basename (S1a)**, so naming `other/x.ts` would explain `apps/y/x.test.ts`
- **Caught:**
  - head copy preferred over the base
  - base path archives the head
  - `.envrc` dropped
  - `*.env` dropped
  - `exit 0` on a found file
  - `scripts` allowed
  - any test in a named file's directory

D2 and S1a reopen exactly what S2 and S1 closed, so give them a test each first.

## Notes

- **`extract-base.sh` edges:**
  - **Spaces:** a repository path and a destination with spaces work.
  - **A PR that weakens the guards:** a PR that rewrites `extract-base.sh` to copy HEAD and weakens `plan-scope.mjs` gets the base copy (0 weakened lines in `/tmp/guards`).
  - **A base with only some of the guard files** (no `.gitleaks.toml` or `plan-scope.json`): the extract succeeds, then `plan-scope` stops with `ENOENT … plan-scope.json` and gitleaks exits 1. That fails closed, with an unfriendly message.
  - **When PR code runs before the base copy:** when the base has `plan-scope.mjs` but no `extract-base.sh`, the workflow runs the PR's own `extract-base.sh` (`pr-guards.yml` `EXTRACT_GUARDS`, else branch). My planted `echo PR-CODE-RAN` printed. Today that happens only for #17 itself, whose base has no guards. After the merge it needs a merged PR that deletes `extract-base.sh`, which would be labelled `harness`.
  - **Nothing else from the PR runs first:** setup-node reads the PR's `.nvmrc` (data only), and no install happens in these jobs.
- **`no-env-files.sh`:**
  - `.env.example` and `apps/api/.env.example` pass.
  - These fail: `apps/api/.env`, `packages/x/.env.test`, `.envrc`, `apps/web/.envrc`, `prod.env`, `.env.example.bak`, and a committed rename of `.env.example` to `.env`.
  - Not caught: `.env-local`, and a `.env` added and removed inside the PR, because the script only looks at the head. gitleaks still scans the content.
- **Running on GitHub:** whether the base copy runs there, and whether `pull_request.base.sha` is the current `main` on every event type, can only be seen after the merge. Check the first run on each open PR for `guards: from the base commit`, not the `::warning::` line.
- **Renovate titles:** a person who renames a Renovate PR to `fix(node): …` should know Renovate may restore its own title on the next rebase.
- **`packageManager`:** this field is allowed. CI uses `npm ci`, so a switch to yarn has no effect today.

## Open PRs at current heads, judged by `459fa65`'s guards against `origin/main`

| PR | pr-title | plan-scope | secret-scan (gitleaks + env) | harness | merges with #17 |
| --- | --- | --- | --- | --- | --- |
| #16 `9a55eb7` | ok | none needed | clean | 7 files | yes, self-test 36/36 |
| #18 `4d4e8a4` | ok | none needed | clean | 7 files | yes |
| #19 `2e346d1` | ok | plan 4a, 6 outside, all explained, exit 0 | clean | none | yes |
| #20 `6f46db2` | ok | none needed | clean | 58 files | yes |
| #21 `330d507` | ok | none needed | clean | 4 files | yes |
| #22 `960eacd` | ok | none needed | clean | 11 files | **conflict in `docs/v2-plan.md`** |
| #23 `21a87f6` | ok | none needed | clean | 22 files | **conflict in `docs/v2-plan.md`** |
| #24 `1b39b19` | ok | **exit 1**: `Route: fix between plan PRs. 9 changed. HARNESS FILE: AGENTS.md` | clean | 1 file | yes |

**#24, the first PR on the fix route.** The route treats it as written:
- 9 files, under the cap of 10;
- every file named in `## Scope`, so nothing is flagged as unnamed;
- refused only for `AGENTS.md`, which `HARNESS` lists as agent instructions.

The `AGENTS.md` hunk documents the new per-checkout ports and database. It belongs with the change, but under the rule it is a harness change and goes in its own PR. That finding is about #24: move the `AGENTS.md` hunk into a `docs(agents): …` PR, which needs no route and gets the label, and #24 passes. If Kane would rather let a fix carry `AGENTS.md`, the rule needs changing in a follow-up; it is not a defect in this head.

**#22 and #23** already contain this PR's rules bullet word for word, inside a larger rewrite of "Rules for every PR". The conflict is textual: take #22's version. #22 and #23 merge cleanly with each other. A conflicting PR has no merge ref, so `pull_request` jobs do not run on it until the conflict is resolved.

## Workflow safety

Unchanged and sound:
- The triggers are `pull_request` and `push` to `main` only.
- The default permission is `contents: read`. Only `harness-change` can write to PRs and issues.
- The PR title and body reach scripts only through `env:`.
- `EXTRACT_GUARDS` interpolates only `github.event.before`, which is a SHA or empty.
- `git show "$base:…" | bash` runs code from the base commit.

## Required checks: what happens, and in what order

Do not require any of the four before #17 merges. `main` has no `pr-guards.yml`, so the checks would never report on other PRs, and every one of them would wait forever.

1. **Merge #17** after you set `qa-review`.
2. **Trigger each open PR** with a push, an update from `main`, or a body edit, so `pr-guards` runs with the base copy. Check for `guards: from the base commit` in the log. #22 and #23 resolve the `docs/v2-plan.md` conflict first.
3. **Require `pr-title`, `secret-scan` and `guards-selftest`.** All 8 open PRs pass them (table above; self-test 36/36 on each merge with #17). Bots: Renovate's `chore(deps)`/`fix(deps)` titles pass.
4. **Require `plan-scope`** once #24 is green. Without the `AGENTS.md` hunk, #24 passes. Everything else passes now: Renovate npm updates pass the deps route. Renovate `.nvmrc` and image PRs stay red until a person retitles them `fix(<scope>)` and writes `## Scope` (documented). A `gh` outage turns every PR red until the job is re-run.
5. `harness-change` stays optional.

## Verdict

**Pass.** Merge `459fa65`, then make the checks required in the order above. SF1 (lockfile and source checks) and SF2 (D2 and S1a first) are follow-ups and do not gate the merge. Not verifiable before the merge: the base-copy path on GitHub, and `base.sha` on every event type.

