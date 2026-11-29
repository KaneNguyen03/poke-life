# Review 6104089726 on #26

- Reviewed commit: `21dbc384f6b3483b5a1576f25526e71a84844f56`
- Submitted: 2026-11-29T17:59:23Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/26#pullrequestreview-6104089726

Independent QA review by a Claude Opus 5.5 agent working for Kane. Commit reviewed: `21dbc38` (head unchanged while I worked; `main` is at `c3a6e3f`, which this branch is behind).

## Summary

- **Closed:** S1, S2, S3 and the URL form of S5, all with my own inputs. S4 is closed for the deps, fix and no-route cases.
- **The new rule (each entry must be its own registry tarball):**
  - It holds against every URL trick I tried.
  - Every honest lockfile passes it: `main`, #13 and #14.
  - 23 of my 25 mutants are killed.
- **Still open:**
  - The rule trusts the lockfile entry's own `name` field, so another package's tarball can still be installed under a trusted name. That is S5 again, through one different field.
  - "A lockfile the rule cannot read is refused" is not true for a lockfile that is not JSON, empty, or deleted.

Method: I worked in a fresh clone of `21dbc38`. Each case is a scratch commit on `c3a6e3f` with a hand-built `package.json` or lockfile, run as `GUARDS_OFFLINE=1 GUARDS_REPO=<scratch> node <head>/scripts/guards/plan-scope.mjs --title … --base base --head HEAD`. The title used throughout is `chore(deps): lock file maintenance` unless a case says otherwise. Nothing was installed. Every claim below about what npm does comes from reading the npm 11.20.0 source, not from running it.

## Should fix

**S5b. The lockfile `name` field chooses which tarball is expected (`plan-scope.mjs:141-143`).**
- The case: in `node_modules/@babel/code-frame`, set `"name": "some-other-pkg"` and `resolved` to `https://registry.npmjs.org/some-other-pkg/-/some-other-pkg-7.29.7.tgz`, with any `integrity` and `hasInstallScript: true`. Result: `Route: dependency update. 1 changed.`, exit 0.
- These variants also pass with exit 0:
  - the same change on `node_modules/semver`, a transitive entry, with `name: "semver-evil"`;
  - `name: "@evil/code-frame"` with the matching scoped URL;
  - `name: "../evil"` with `https://registry.npmjs.org/../evil/-/evil-…`, which a URL parser turns into `/evil/-/…`;
  - `inBundle: true` with `resolved` removed and `name: "some-other-pkg"`. Here npm fetches `node.package.name@version` from the registry (`reify.js:747-749`).
- Why npm would install it:
  - `load-virtual.js:267` keeps the `name` it reads from the lockfile.
  - `dep-valid.js:66-73` checks only `semver.satisfies(child.version, …)` for a range, not the package name.
  - So the edge `@babel/code-frame@^7` stays valid, and `reify.js:744-775` extracts the other package's tarball into `node_modules/@babel/code-frame`.
- Nothing honest uses `name` today: no `node_modules` entry in the lockfiles of `main`, #13 or #14 carries one.
- Fix: honour `name` only when a dependent declares that alias, meaning the parent entry's or the workspace `package.json`'s spec for this key is `npm:<name>@…`. Otherwise derive the name from the path. Add one test that fails with the `name` field and one honest alias that passes.

**U1. An unreadable lockfile passes; the commit message and the code comment (`plan-scope.mjs:111`) say it is refused.**
- `checkScope` runs the rule only when `lockfileAt` returned something: `files.includes('package-lock.json') && lockfile ? … : []` (`plan-scope.mjs:201`). `lockfileAt` returns `null` when it cannot parse.
- Each of these passes as `Route: dependency update. 1 changed.`, exit 0: `{not json`, an empty file, `null`, a deleted `package-lock.json`, and `"packages": []`.
- `npm ci` then fails on its own (`ci.js:62-71`), so nothing installs, but the guard's verdict is wrong.
- Fix: when `package-lock.json` changed and could not be read, refuse it with the same "regenerate it" message. Add a test.

**S4b. The plan route accepts `.npmrc` when it is named under `## Scope`, but the README says no route accepts it.**
- What happens per route:
  - Plan 4b with `` `.npmrc` `` named under `## Scope`: `explained in ## Scope: .npmrc`, exit 0.
  - Plan 9a with `` `apps/web/.npmrc` `` named: exit 0.
  - Deps route: `NOT A PACKAGE FILE: .npmrc`, exit 1.
  - No route: refused as a product path, exit 1.
- The `harness` label would still flag the plan case. So the gate is a reviewer reading that label, not the guard. The README, however, reads "no route accepts a change to it, so a registry setting cannot arrive in a PR".
- Fix one or the other: refuse `.npmrc` on the plan route too, or change the README sentence.

**T1. The self-test does not cover a nested `inBundle` entry that has a `resolved` (mutant G14 survives).**
- The real code refuses one: `…/node_modules/eslint-visitor-keys` with `inBundle` and an off-registry `resolved` fails, exit 1.
- The mutant `if (entry.inBundle && (resolved === undefined || path.includes('/node_modules/'))) continue;` still passes 55/55.
- That path matters in npm: when the parent's tarball does not actually contain the entry, it goes into `#bundleMissing` (`reify.js:1135-1137`) and is unpacked from `resolved` (`reify.js:1294`).
- Fix: add one test.

## Notes

- **N1. The first review's five items, with my own inputs:**
  - S1, a top-level entry with `inBundle` and an off-registry `resolved`, is refused, exit 1. So is a `link` to an `https://` URL: `a link to https://registry.evil.invalid/x.tgz, not a folder of this repository`.
  - S2, a version-1 lockfile without `packages`, is refused, exit 1.
  - S3: the 11 survivors, adapted to the new code (F2, F3, F4, F6, F7, F8, F9, F10, F11, F13 and F14), are all killed. F8, F10, F11 and F13 are killed by the CLI test, which runs `plan-scope.mjs` in a child process with the same environment variables CI uses (`guards.test.mjs:990-1001`). My F9, written against the new line, is killed by the "F6, F9, F14" test, so the author's statement that it is covered holds.
  - S4: a `.npmrc`-only PR is now refused as a product path, and the deps route refuses it too. The plan route is the S4b exception above.
  - S5, a `resolved` URL naming another registry package with no `name` field, is refused, exit 1. With a `name` field it passes (S5b).
- **N2. URL tricks against the tarball rule, all refused (exit 1):**
  - different letter case in the file name or the scope (`Code-frame-`, `@Babel`);
  - `?x=1` and `#frag`;
  - an encoded slash (`@babel%2fcode-frame`);
  - `/evil/../@babel/code-frame/-/…`;
  - `/evil/-/../../…`.
  The comparison is exact string equality, so none of these can match.
- **N3. Honest entries pass.**
  - `lockfileProblems` reports 0 problems for `main` `c3a6e3f` (574 entries), #13 `a0f379c` (431), #14 `8575a12` (574) and `a9e920c`.
  - The CLI passes #13 (plan 2) and #14 (plan 3) with exit 0.
  - The lockfile's scoped entries, nested entries, 6 bundled entries and 5 workspace links all pass.
- **N4. Other lockfile formats:**
  - A lockfile with both `packages` and `dependencies` (version 3) passes. That is consistent with npm, which reads `dependencies` only when `packages` is missing (`shrinkwrap.js:538`).
  - `lockfileVersion` 2, 4 and `"3"` (a string) are each refused with `package-lock.json is not lockfileVersion 3 with a "packages" object (npm 9 and later); regenerate it with this repository's npm`. That tells the author what to do. The heading above it, "installs packages from outside the npm registry, or without an integrity hash", does not describe a format problem.
- **N5. An entry's `version` is not checked as semver.** `version: "1.0.0/../../../evil/-/evil-1.0.0"`, with the matching `resolved`, passes. A URL parser would normalise that path to another package. npm's `dep-valid` would then reject the version against the range and `npm ci` would stop on "out of sync", so I expect this to fail closed; I have not run it. Requiring a semver `version` would close it within the guard itself.
- **N6. Mutant G9 survives.** The `packageManager` pattern can be loosened to `npm@x.y.z+<anything>` without any test failing. On the real code, `npm@11.21.0+evil` is refused, exit 1. CI uses the npm that `setup-node` installs, not corepack, so the impact is small.
- **N7. Fresh mutants (G1 to G14).** Each was applied alone to `plan-scope.mjs`, then I ran `node scripts/guards/guards.test.mjs`. 12 of 14 were killed:
  - a link that climbs with `..`, and an absolute link;
  - a workspace folder that has a `resolved`, and a workspace folder path that climbs;
  - the name taken from the first `node_modules/`;
  - any tarball under the package's directory;
  - `lockfileVersion` 2 accepted;
  - `RANGE` not anchored at the start;
  - the lockfile check skipped on the plan route;
  - the integrity check dropped for scoped packages;
  - a tag allowed after `||`;
  - the new-dependency rule applied to `dependencies` only.
  G9 and G14 survived.
- **N8. Ranges.** `^`, `~`, `x`, `>=a <b`, hyphen ranges, prereleases and `||` all pass. `4.17.21.tgz` and `1.tar` are now refused (the old N2). The new-dependency message names both places a new dependency can go.
- **N9. How the new rules were shown to work.**
  - Run 46291133925 at `21dbc38`: `plan-scope` logs `guards: from the base commit a9e920c…` and then `Route: none needed`. So it judged with the old guard, and its green says nothing about the new rules. `guards-selftest` ran this PR's copy and passed 55/55.
  - The author's evidence is:
    - red-then-green CLI runs for S1, S2, S4 and S5, using `git archive` copies of `b4be80b` and `21dbc38`;
    - the self-test, which now includes a CLI test on a temporary repository with CI's environment variables;
    - a mutation run.
  - I reproduced each of those independently. Together they are enough for the code paths, with the gaps above. What no one can show before merge is the first real CI run of the new rule, which will be the first lockfile PR after this merges.

## Could not verify

- How `npm ci` behaves for S5b, U1, N5 and the T1 path. Those points rest on reading the npm 11.20.0 source.
- The new rule judging a PR in CI (see N9).

## Conditions

Fix S5b on this branch, with tests, before merge: it is a one-field bypass of the S5 fix, the same class as S1 and S2 last round. U1, S4b and T1 are small and can land with it or right after.

Verdict: pass with conditions

