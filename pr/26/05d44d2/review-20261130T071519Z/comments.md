## Comment 7261711631 at 2026-11-29T19:58:57Z

https://github.com/KaneNguyen03/poke-life/pull/26#issuecomment-7261711631

### QA fixes for review 6104089726

| Finding | Status | Commit |
| --- | --- | --- |
| S5b `name` field trusted | fixed: the name is the entry's key; a differing `name` is an alias, accepted only when a package of the lockfile asks for `npm:<name>@`, and the tarball must be `<name>`'s | `05d44d2` |
| U1 unreadable lockfile passes | fixed: deleted, empty, `null` or non-JSON is refused through the CLI | `05d44d2` |
| S4b plan route accepts `.npmrc` | fixed: no route accepts an `.npmrc`; code and README agree | `05d44d2` |
| T1 nested `inBundle` with `resolved` | fixed: tested; G14 killed | `05d44d2` |
| (from the comparison) `sha1` integrity | fixed: integrity must be `sha512` | `05d44d2` |

**Red then green through the CLI** (hand-built fixtures; guard copies by `git archive` of `21dbc38` and `05d44d2`; nothing installed):
```
S5b   21dbc38 exit 0  Route: dependency update. 1 changed.
S5b   05d44d2 exit 1  node_modules/a: says it is evil-pkg, but nothing in the lockfile asks for a as an alias of it
U1e   21dbc38 exit 0  (empty lockfile)       05d44d2 exit 1  package-lock.json cannot be read: it is not JSON
U1n   21dbc38 exit 0  (null lockfile)        05d44d2 exit 1  package-lock.json cannot be read: it holds null, not an object
U1d   21dbc38 exit 0  (deleted lockfile)     05d44d2 exit 1  package-lock.json cannot be read: it is not in pr (deleted)
S4b   21dbc38 exit 0  plan PR 2 ... explained in ## Scope: .npmrc
S4b   05d44d2 exit 1  NPMRC: .npmrc (no route accepts a change to an .npmrc: it can move npm to another registry)
ok    21dbc38 exit 0 / 05d44d2 exit 0  Route: dependency update. 2 changed.   (honest bump)
```
The lockfiles of `main`, #13 (`a0f379c`) and #14 (`8575a12`): 0 problems. Self-test 59/59. Mutants G14, S5b (name trusted / any alias accepted), sha512 relaxed, U1 (unreadable ignored / null passes) and S4b each fail it.

**lockfile-lint, evaluated.** `lockfile-lint` 4.14.1 (installed in a scratch folder from the npm registry, not in this repository), `-t npm -a npm -s -n -i`, against the rule at `21dbc38`, on the same fixtures:

| fixture | lockfile-lint 4.14.1 | plan-scope rule (21dbc38) |
| --- | --- | --- |
| clean | pass | pass |
| off-host | FAIL | FAIL |
| inBundle off-host | FAIL | FAIL |
| nested inBundle off-host | FAIL | FAIL |
| v1 lockfile | FAIL | FAIL |
| other package tarball | FAIL | FAIL |
| same package, other version | pass | FAIL |
| name field says other pkg (S5b) | FAIL | pass |
| no integrity | pass | FAIL |
| sha1 integrity | FAIL | pass |
| http scheme | FAIL | FAIL |
| link outside repo | pass | FAIL |
| empty file | FAIL | (CLI: see U1) |
| null file | FAIL | (CLI: see U1) |
real lockfile: lockfile-lint pass in 809 ms

- It catches what the rule missed: a `name` field naming another package (S5b) and a `sha1` hash. Both are now closed in the rule.
- It misses what the rule catches: another version's tarball of the same package, a missing integrity, and a link outside the repository. So replacing the rule with it would reopen three forms.
- Cost: 55 packages (5 MB) and an install in the `plan-scope` job, which today runs plain Node with no install. It takes 0.8 s on the real lockfile. Adding it is a `package.json` change, and a harness PR has no route for one.

**Chosen: keep the hand rule.** It is now a superset of lockfile-lint's checks on every fixture above. The table is in `scripts/guards/README.md` ("Why not lockfile-lint"), so the next round can run the same comparison instead of finding one more form by hand.


