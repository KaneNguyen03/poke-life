## Comment 7255859216 at 2026-11-29T12:30:16Z

https://github.com/KaneNguyen03/poke-life/pull/17#issuecomment-7255859216

### Verification log (codebox host)
```
$ node scripts/guards/guards.test.mjs
ok   every PR in the plan table has a section with the same title, and no extra ones
ok   every alias used by a section exists
ok   every plan title and every harness title passes
ok   v1's titles fail
ok   a capital subject, a full stop, an unknown type and WIP fail
ok   #13 passes: everything is inside packages/domain
ok   #14 passes: its two outside paths are named in ## Scope
ok   #14 without its Scope section fails on exactly those two paths
ok   a path mentioned outside ## Scope, or a one-level directory, does not count
ok   a domain PR that also edits the API fails
ok   a product change with an unknown title fails; `Plan: PR 2` maps it
ok   a docs or harness PR with no product path passes unmapped
ok   an exempt PR number passes
ok   aliases expand: a 9b PR may touch routes and locales, not checkout
ok   harness files are recognised, product files are not
guards self-test: 15/15 passed

$ node scripts/guards/plan-scope.mjs --pr 14
Plan PR 3: feat(api): core schema, migrations, seed and test harness
30 changed, 2 outside the section.
  explained in ## Scope: apps/api/tsconfig.json
  explained in ## Scope: apps/api/vitest.config.ts
exit=0

$ node scripts/guards/plan-scope.mjs --pr 13 --base 28c643a
Plan PR 2: feat(domain): bowl rules, totals and state machines
10 changed, 0 outside the section.
exit=0

$ # #14 body with the Scope section removed
Plan PR 3: feat(api): core schema, migrations, seed and test harness
30 changed, 2 outside the section.
  NOT EXPLAINED: apps/api/tsconfig.json
  NOT EXPLAINED: apps/api/vitest.config.ts
Name each path (or its directory) in the body under `## Scope` with the reason, or move the change to its own PR.
exit=1

$ node scripts/guards/pr-title.mjs --title "Quan merge main"
PR title "Quan merge main":
  - not `type(scope): subject` with type one of build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test
Example: feat(api): catalog. The plan PR titles are in docs/v2-plan.md.
exit=1

$ gitleaks git . -c .gitleaks.toml   # whole history incl. #14
12:30PM INF scanned ~1371070 bytes (1.37 MB) in 1.27s
12:30PM INF no leaks found

$ # red: scratch repo, one commit with a ghp_ token in apps/api/src/x.test.ts and an api_key in apps/api/src/client.ts
github-pat apps/api/src/x.test.ts
generic-api-key apps/api/src/client.ts
exit=1
```


