# Review 6108169556 on #26

- Reviewed commit: `05d44d22fa1ef3fe32b3ded1f752c5e74be46f13`
- Submitted: 2026-11-30T07:15:19Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/26#pullrequestreview-6108169556

Independent QA review by a Claude Opus 5.5 agent working for Kane. Commit reviewed: `05d44d2` (head unchanged while I worked; `main` is at `8a33960`).

## Summary

- **Closed, with my own inputs:** U1, S4b and T1.
- **Not closed: S5b, the condition for merge.** The new check asks whether "some package of the lockfile asks for" the alias. That declaration lives in the same file the attacker edits, so one more field in the same lockfile still installs another package's tarball under a trusted name.
- **Honest work:** every real lockfile still passes, and so do honest aliases declared in a workspace `package.json`.
- **Self-test:** 8 of my 11 fresh mutants survive.
- **Comments:** the PR adds 17 comments (30 lines), against Kane's `no-comments` rule.

Method: I worked in a fresh clone of `05d44d2`. Each case is a scratch commit on `8a33960` with a hand-built `package.json` or lockfile, run as `GUARDS_OFFLINE=1 GUARDS_REPO=<scratch> node <head>/scripts/guards/plan-scope.mjs --title … --base base --head HEAD`. The title is `chore(deps): lock file maintenance` unless a case says otherwise. Nothing was installed. Every claim below about what npm does comes from reading the npm 11.20.0 source, not from running it.

## Should fix

**S5b (still open). An alias is accepted when any entry of the lockfile declares it, including an entry the PR itself edits or invents (`plan-scope.mjs:120-127`, `plan-scope.mjs:157-158`).**

The base case, `node_modules/@babel/code-frame` with `name: "some-other-pkg"`, that package's registry tarball and `integrity`, is now refused: `says it is some-other-pkg, but nothing in the lockfile asks for @babel/code-frame as an alias of it`, exit 1. Add one declaration anywhere in the same lockfile and it passes as `Route: dependency update. 1 changed.`, exit 0. Each of these works:

| Where the PR adds `"@babel/code-frame": "npm:some-other-pkg@…"` | Result |
| --- | --- |
| in the real parent `node_modules/@babel/core`, under `dependencies` | exit 0 |
| in an unrelated entry `node_modules/semver`, under `peerDependencies` | exit 0 |
| in a made-up entry `docs/x` (counts as a "workspace folder": no `resolved`, so it is exempt) | exit 0 |
| in the root entry `packages[""]` only, with no `package.json` change | exit 0 |

Why npm would install it:
- `dep-valid.js:66-73` checks a range edge with `semver.satisfies(child.version, …)` only, not the package name.
- `load-virtual.js:267` keeps the lockfile's `name`.
- So in the last three rows, the real edge from `@babel/core` (`^7…`) stays valid, and `reify.js:744-775` extracts `some-other-pkg` into `node_modules/@babel/code-frame`.

Suggested fix, which costs nothing today because no lockfile entry on `main` or in #13, #14, #25 or #30 is an alias:
- Accept an alias only when a `package.json` at head declares it. npm checks the root and workspace entries against those files.
- Or accept it when the alias entry and the entry declaring it are both unchanged from the merge base.
- Refuse anything else with a message that sends it to a person.
- Add one test per row of the table above.

**M1. 8 of 11 fresh mutants of `plan-scope.mjs` survive the self-test (59/59).** Each was applied alone, then I ran `node scripts/guards/guards.test.mjs`:

| Mutant | Result | What it would let through |
| --- | --- | --- |
| H1 alias matched by target only, under any key | **survived** | any key can take any declared alias target |
| H2 aliases read from `dependencies` only | **survived** | honest dev, optional and peer aliases refused, untested |
| H3 aliases in nested entries not checked | **survived** | S5b reopens for every nested entry, with no declaration at all |
| H4 alias tarball expected under the key | killed | |
| H5 `sha512` length not checked (`/^sha512-/`) | **survived** | |
| H6 `sha512` not anchored | **survived** | `sha1-… sha512-…` passes |
| H7 `.npmrc` checked at the root only | **survived** | `apps/web/.npmrc` passes |
| H8 `.npmrc` allowed on the plan route | killed | |
| H9 a deleted lockfile read as `null` | killed | |
| H11 aliases collected only from the root and workspaces | **survived** | honest transitive aliases (for example `@isaacs/cliui`'s `string-width-cjs`) refused, untested |
| H12 `npm:x` with no `@version` accepted as a declaration | **survived** | |

H3 matters most. H2 and H11 show that no test has an honest alias in it.

**C1. Comments the PR adds, against the `no-comments` rule.**
- None of these is on the keep list. None is a licence header or a lint suppression. None is a `/** */` doc comment on a public API, since these are internal CI scripts. The ones that describe npm behaviour carry no link. The ones that cite a QA review give a review ID, not an issue or RFC link.
- `scripts/guards/plan-scope.mjs` (all `//`, compared with the merge base `a9e920c`):
  - `:104-111` the lockfile rule block;
  - `:120` the alias set;
  - `:129` `// the root project`;
  - `:143` workspace folder;
  - `:151-153` the alias rule;
  - `:173-175` the semver range;
  - `:182-183` `versionProblems`;
  - `:192` `// a removal`;
  - `:223`, `:224` "any route" and `.npmrc`;
  - `:358-359` merge base;
  - `:381` changed fields;
  - `:389` changed entries;
  - `:416` `lockfileAt`.
- `scripts/guards/guards.test.mjs`:
  - `:589` `// --- third review of #17 …`;
  - `:763` `// --- QA review 6103881338 on #26 …`;
  - `:1008` `// End to end through the command line …`.
- `scripts/guards/harness-change.mjs`: none added.

## Notes

- **N1. U1 is closed.** Each of these is refused with exit 1 and a reason:
  - `{not json` gives `cannot be read: it is not JSON (Expected property name …)`; an empty file gives `it is not JSON (Unexpected end of JSON input)`;
  - `null` gives `it holds null, not an object`, and `"x"` gives `it holds "x", not an object`;
  - a deleted file gives `it is not in HEAD (deleted)`;
  - `[]` and `"packages": "abc"` give the "is not lockfileVersion 3" message.

  `"packages": []` still passes (exit 0). `npm ci` fails on it anyway, because the tree is empty and out of sync with `package.json`.
- **N2. S4b is closed.** A plan 4b PR with `` `.npmrc` `` under `## Scope`, a plan 9a PR with `apps/web/.npmrc`, and `docs/sub/.npmrc` with no route are each refused with `NPMRC: … (no route accepts a change to an .npmrc …)`, exit 1. `.npmrc.bak` and `.NPMRC` pass, which is correct: npm reads only `.npmrc`.
- **N3. T1 is closed.** A nested `inBundle` entry with an off-registry `resolved` (`…/eslint-utils/node_modules/eslint-visitor-keys`) is refused, exit 1, and the earlier G14 mutant is killed by its test.
- **N4. `sha512` only, on the real lockfiles.** Every entry with an integrity hash is `sha512`, and the rule reports 0 problems:
  - `main` `8a33960`: 557 entries;
  - #13 `a0f379c`: 414;
  - #14 `8575a12`: 557;
  - #25 `d876cfa`: 557;
  - #30 `eeec39e`: 557.

  The registry also serves `sha512` for old packages: `concat-map@0.0.1`, `isarray@1.0.0`, `inherits@2.0.3`, `balanced-match@1.0.0` and `wrappy@1.0.2`, checked by reading their registry metadata. So the rule is unlikely to refuse an honest entry.
- **N5. Alias forms.**
  - These pass on plan 9a:
    - an honest alias in `apps/web/package.json` (`lp` → `npm:left-pad@1.3.0`);
    - a scoped target (`@types/node`);
    - a scoped key (`@my/lp`);
    - a chain (`a` → `b` → `c`);
    - two entries claiming the same alias.
  - Refused: an alias declared to `left-pad` whose entry names `evil-pad`.
  - Two honest but rare forms are refused with a message that does not say what to do:
    - an alias written with no version (`npm:left-pad`);
    - an alias made only through root `overrides` (`"lp": "npm:left-pad@1.3.0"`). The dependents' lockfile entries keep their own specs, so nothing "asks for" it.
- **N6. The lockfile-lint comparison.**
  - **Fairness:** the decision and its reasons are reasonable. On the author's table, the hand rule now covers everything lockfile-lint did, and the plain-Node job and the route rules are real costs. The author did not consider running a pinned `npm exec lockfile-lint@4.14.1` inside the job, which needs no `package.json` change, though it brings in unpinned transitive dependencies.
  - **Not rerunnable:** the author's comment says the table is in the README. The README (`scripts/guards/README.md:58-64`) has only a prose summary: no table, no fixtures, and an incomplete command (`-t npm` and `--path` are missing). A later round cannot rerun it from what is committed.
  - **Missing row:** S5b with a declared alias, as in the table above. I did not run lockfile-lint (no installs), so I cannot say how it scores there.
- **N7. Who judged.** At `05d44d2`, `plan-scope` again ran `main`'s copy of the guards (run 46303504666). The only evidence for the new rules is the self-test, the author's CLI runs, and my runs above.

## Could not verify

- How `npm ci` behaves for S5b with a declared alias. It rests on reading npm 11.20.0's source.
- lockfile-lint's results, because I installed nothing.
- The new rule judging a PR in CI.

## Conditions

1. Close S5b so that an alias cannot be vouched for by the lockfile itself, with a test for each row of the S5b table.
2. Remove the 17 comments listed in C1 (Kane's rule).

M1's H3, H2 and H11 tests should land with the S5b fix.

Verdict: pass with conditions

