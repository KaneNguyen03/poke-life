# Review 6108641749 on #26

- Reviewed commit: `b178af01ffe68e9535ad96d5996b17b430bc879c`
- Submitted: 2026-11-30T08:06:03Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/26#pullrequestreview-6108641749

Independent QA review by a Claude Opus 5.5 agent working for Kane. Commit reviewed: `b178af0` (head unchanged while I worked; `main` is at `665e2a9`).

## Summary

- **Closed:** removing the alias premise closes every S5b form I reported. All four "declared in the same lockfile" forms and the nested alias are refused, and so is every URL or host spelling I tried.
- **Honest work passes:** every real lockfile has 0 problems, and plan PRs that add a registry dependency, scoped or not, pass. The deleted alias code is gone, and no comments were added.
- **Still open: two lockfile-only edits that pass and would install another package's tarball under a trusted name.**
  - **I1:** a bundled entry with no `resolved` skips the new alias check. I reported this variant in round 2 inside S5b; it is still open.
  - **V1:** an entry's `version` is pasted into the expected URL unchecked, so it can walk the path to another package. This one is new.
  - Each is a one-line fix.

Method: I worked in a fresh clone of `b178af0`. Each case is a scratch commit on `8a33960` with a hand-built lockfile, run as `GUARDS_OFFLINE=1 GUARDS_REPO=<scratch> node <head>/scripts/guards/plan-scope.mjs --title "chore(deps): lock file maintenance" --base base --head HEAD`. Nothing was installed. Every claim below about what npm does comes from reading the npm 11.20.0 source, not from running it.

## Should fix

**I1. A bundled entry with no `resolved` is exempt before the alias check runs (`scripts/guards/plan-scope.mjs:115` runs before `:135`).**
- The case: `node_modules/@babel/code-frame` with `inBundle: true`, `resolved` deleted, `name: "some-other-pkg"` and a sha512 `integrity`. Result: `Route: dependency update.`, exit 0.
- Why npm would install it:
  - At the top level nothing bundles the entry, so `inDepBundle` is false and npm unpacks it (`reify.js:1294`).
  - With no `resolved`, npm builds the spec `${node.package.name}@${node.version}` (`reify.js:747-749`). That is `some-other-pkg@7.29.7` from the registry, checked against the lockfile's `integrity`.
- The README's "every alias is refused on every route" is therefore not yet true.
- The cost of fixing it is nil today: the 6 real bundled entries are all nested, and none carries a `name` field.
- Fix: run the `name !== key` check before the `inBundle` exemption, or exempt `inBundle` only for nested paths. Add a test.

**V1. An entry's `version` is not checked, and it becomes part of the expected URL (`plan-scope.mjs:142`).**
- The case: `node_modules/@types/deep-eql` with version `4.0.2/../../../../evil/-/evil-4.0.2` and `resolved` `https://registry.npmjs.org/@types/deep-eql/-/deep-eql-4.0.2/../../../../evil/-/evil-4.0.2.tgz`. That string equals the expected URL exactly, so it passes with exit 0.
- `new URL(…)` normalises that path to `https://registry.npmjs.org/evil/-/evil-4.0.2.tgz`. npm fetches through a URL parser (`reify.js:989`).
- npm would accept the odd version here because of who depends on the package. The only dependents of `@types/deep-eql`, `@types/geojson` and `@types/d3-color` (`@types/chai`, `@types/d3-geo` and `@types/d3-interpolate`) ask for `*`, and `dep-valid.js:67-69` returns true for `*` without looking at the version.
- I did not run `npm ci`. npm may still refuse the odd version somewhere I did not find, but the guard should not depend on that.
- Fix: require `entry.version` to be a plain semver version, for example `^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$`. Add a test.

## Notes

- **N1. S5b and the nested alias are refused, exit 1.** Each gives `an alias of some-other-pkg; aliases are refused on every route (an honest one needs a harness pull request)`:
  - the declaration in the real parent `@babel/core`;
  - in an unrelated entry (`semver`, under `peerDependencies`);
  - in a made-up `docs/x` entry;
  - in the root entry only;
  - the nested `…/eslint-utils/node_modules/eslint-visitor-keys` with `name: "evil"`.

  A `name` that matches the key except for letter case (`@Babel/Code-Frame`) is refused as well.
- **N2. Other spellings, all refused with exit 1:**
  - letter case in the file name or the scope;
  - `%2f` in the name, and `%2d` for the `-` segment;
  - `?x=1` and `#f`;
  - the hosts `registry.yarnpkg.com` and `registry.npmjs.com`, and an upper-case `HTTPS://`;
  - a `sha1` hash, `sha512` followed by `sha1`, and `sha384`.
- **N3. Honest work passes.**
  - `lockfileProblems` reports 0 problems for:
    - `main` at `665e2a9` (577 entries) and at `8a33960`;
    - #13 `a0f379c`, #14 `8575a12`, #25 `d876cfa`, #30 `33aeeae` and #32 `5936a90`.
  - Plan 9a adding `left-pad@1.3.0` passes, and so does plan 9a adding the scoped `@tanstack/react-query@5.90.2`. Each changes `apps/web/package.json` and the lockfile, needs nothing in the PR body, and exits 0.
- **N4. The deleted alias code is gone.** There is no `aliases` set, no `npm:` parsing and no alias branch left in `lockfileProblems`. The only `alias` in `plan-scope.mjs` is the refusal message (`:137`) and the unrelated plan-scope path aliases (`:41`, `:223`).
- **N5. Fresh mutants.** Each was applied alone, then I ran the self-test, which passes 61/61 unmutated.
  - Killed (6):
    - J1, allowing an alias again;
    - J3, any host with the right path;
    - J4, a path-suffix match;
    - J5, accepting `sha1`;
    - J6, checking integrity only when it is present;
    - J10, taking the version from the URL instead of checking it.
  - Survived:
    - **J7, the URL compared case-insensitively.** It has a real effect: the registry has distinct packages that differ only in case (`JSONStream` and `jsonstream`). Worth one test.
    - **J2, aliases refused only at the top level.** Equivalent for now: a nested alias still fails on its URL, because the expected URL comes from the key. The nested test passes for that reason, not because of the alias check.
    - **J8, the name compared case-insensitively.** Equivalent for the same reason.
    - **J9, the query string ignored.** Equivalent in effect, because the registry serves the same file.

  I1 and V1 also pass the self-test, because no test covers either.
- **N6. The README on lockfile-lint (`scripts/guards/README.md`, "Why not lockfile-lint").** It now says what was done: lockfile-lint 4.14.1 with `-a npm -s -n -i`, results in the PR comments, fixtures not kept, and what each tool missed. The results are in the author's comment on `05d44d2`. "an alias, both closed since" will become true once I1 is fixed.
- **N7. Comments.** No comment lines are added anywhere in the PR's diff against the merge base. The 13 added lines that contain `//` are URLs inside strings or Markdown. The PR removes one existing comment (`// Top-level package.json fields that differ …`), which is allowed.
- **N8. Who judged.** `plan-scope` on this PR still ran `main`'s copy of the guards. The evidence for the new rules is the self-test, the author's CLI runs and the runs above.

## Could not verify

- How `npm ci` behaves for I1 and V1. It rests on reading npm 11.20.0's source.
- The new rule judging a PR in CI.

## Conditions

Fix I1 and V1 on this branch, each with a test. Both are one-line changes and cost no honest entry anything today. A J7 test can land with them.

Verdict: pass with conditions

