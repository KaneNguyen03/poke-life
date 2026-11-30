# Review 6109422348 on #33

- Reviewed commit: `4381e63493965759e102f7fa61e5b862793037f0`
- Submitted: 2026-11-30T09:11:32Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/33#pullrequestreview-6109422348

Independent QA review by a Claude Opus 5.5 agent working for Kane. Commit reviewed: `4381e63` (head unchanged while I worked; `main` is at `850884f`).

## Summary

- **Closed:** I1, V1 and J7, each shown red then green through the command line, with an honest bump still passing.
- **Honest work:** every real lockfile passes. That includes scoped packages, a prerelease, optional platform binaries, `bundleDependencies` with `inBundle` children, and `link` workspace entries.
- **Still open:** the strict-semver check runs after the `inBundle` exemption. A top-level bundled entry with no `resolved` can therefore carry any `version`, and npm turns that `version` into the install spec. It can be a URL on another host, an `npm:` alias or a `github:` repository. This is I1 and V1 combined, and both guards pass it.

Method: I worked in a fresh clone of `4381e63`. The self-test passes 64/64. I took guard copies of `850884f` and `4381e63` by `git archive`. Each case is a scratch commit on `850884f` with a hand-built lockfile, run as `GUARDS_OFFLINE=1 GUARDS_REPO=<scratch> node <copy>/scripts/guards/plan-scope.mjs --title "chore(deps): lock file maintenance" --base base --head HEAD`. Nothing was installed. Every claim below about what npm does comes from reading the npm 11.20.0 source, not from running it.

## Should fix

**B1. The version check runs after the `inBundle` exemption, so a bundled entry's `version` is not checked (`scripts/guards/plan-scope.mjs:132` runs before `:151`).**

The cases change `node_modules/@types/deep-eql`: set `inBundle: true`, delete `resolved`, keep the name, and set `version` to each value below.

| `version` | `850884f` guard | `4381e63` guard |
| --- | --- | --- |
| `https://registry.evil.invalid/x.tgz` | exit 0 | **exit 0** |
| `npm:some-other-pkg@4.0.2` | exit 0 | **exit 0** |
| `github:evil/x` | exit 0 | **exit 0** |

Why npm would install it:
- With no `resolved`, `reify.js:748-749` builds `res = \`${node.package.name}@${node.version}\``. Here that is `@types/deep-eql@https://registry.evil.invalid/x.tgz`, which `pacote` reads as a remote tarball. With `npm:` it reads an alias, and with `github:` a git dependency.
- At the top level nothing bundles the entry, so `inDepBundle` is false and npm unpacks it (`reify.js:1294`).
- The only dependent, `@types/chai`, asks for `*`. For `*`, `dep-valid.js:67-69` accepts the edge without looking at the version.

The fix costs nothing today. The 6 real `inBundle` entries (under `@tailwindcss/oxide-wasm32-wasi`) all have semver versions (`1.11.3`, `1.2.3`, `1.2.2`, `0.10.3`, `2.8.1`), and the 5 `link` entries have none.
- Run the `SEMVER` check before the `inBundle` exemption for every installed entry that is not a `link`.
- Add a test with the three versions above.

**T1. No test covers the alias or name check on nested entries.** Mutant K11 skips the alias check for any path containing `/node_modules/`, and the self-test still passes 64/64. With K11 applied, a nested `inBundle` entry with no `resolved` and `name: "evil"` would be exempt. npm would then fetch `evil@<version>` from the registry if the parent does not really ship the entry, because of `#bundleMissing` (`reify.js:1135-1137`). The real code refuses this case; only the test is missing. Fix: add a nested `inBundle` alias case to the I1 test (`guards.test.mjs:952`).

## Notes

- **N1. Red then green through the CLI:**

  | Case | `850884f` | `4381e63` |
  | --- | --- | --- |
  | I1: top-level `@babel/code-frame` with `inBundle`, no `resolved`, `name: "some-other-pkg"` | exit 0 | exit 1, "an alias of some-other-pkg; aliases are refused on every route" |
  | V1: `@types/deep-eql` with version `4.0.2/../../../../evil/-/evil-4.0.2` and the matching URL | exit 0 | exit 1, "version … is not a semver version" |
  | J7: `Code-frame-7.29.7.tgz` in the URL | exit 1 | exit 1 (the rule was already exact; this PR adds the test, `guards.test.mjs:987`) |
  | Honest bump: `prettier` 3.10.1 → 3.10.2, `package.json` and lockfile | exit 0 | exit 0 |

- **N2. Real lockfiles under the new rule, 0 problems each:**
  - `main` `850884f` (577 entries);
  - #30 at its newest head `79f50b6` (577), the only open PR that touches a `package.json`;
  - #13 `a0f379c` (431) and #14 `8575a12` (574).

  No open PR changes `package-lock.json` itself. What `main`'s lockfile contains:
  - **Present:**
    - scoped packages (`@babel/code-frame`);
    - a prerelease with dots (`@prisma/engines-version` `8.1.0-1.d1b3f377…`);
    - optional platform binaries (`@node-rs/xxhash-android-arm-eabi`);
    - a package with `bundleDependencies` (`@tailwindcss/oxide-wasm32-wasi`) and its 6 `inBundle` children;
    - 5 `link: true` workspace entries (`@poke-life/api` → `apps/api`, …).
  - **Absent:** legacy upper-case names, build metadata, and names starting with a dot or underscore.
- **N3. Honest entries I built by hand.** I passed each through `lockfileProblems`, both top-level and nested, and all of these pass:
  - names: `JSONStream`, `lodash.merge`, `@my-org/my-pkg`, `@foo.bar/x_y`, `7zip-bin`, `is_number`, `-leading-dash`, `~tilde`;
  - versions: `1.0.0+build.1`, `1.0.0-rc.1.2`, `1.0.0-0`, `1.0.0-alpha-1.beta--x`, `10.20.30-RC.1+sha.5114f85`.

  Refused: legacy names containing `'`, `!`, `(`, `)` or `*` (for example `legacy'quote`), which npm's name validator still accepts for old packages. None is in any real lockfile, so this is a Note.
- **N4. Mutants.** Each is a small change to `plan-scope.mjs`, applied alone, then I ran the self-test.
  - Killed (9):
    - K1, the `inBundle` exemption moved before the alias and name checks;
    - K2, semver not anchored at the end;
    - K3, semver without prerelease;
    - K4, semver without build metadata;
    - K5, names without scopes;
    - K6, lower-case names only;
    - K8, a `/` allowed in the name;
    - K9, the URL compared case-insensitively;
    - K13, the semver check only for scoped keys.
  - Survived:
    - **K11**, see T1.
    - **K12, the URL built from `entry.name`.** Equivalent, because a `name` that differs from the key is refused first.
    - **K10, the name check skipped for nested entries.** The URL is still built from the key, so a traversing key installs a package only under its own name. Low impact.
    - **K7, a name may start with a dot.** Low impact.
    - **K14, a name may start with `_`.** Low impact.

  This PR adds no length check, so there was nothing to mutate there.
- **N5. Comments.** None are added. `git diff -U0 850884f 4381e63` has no added line with `//` or `/*` outside a URL.
- **N6. Scope and who judged.**
  - The PR touches only `scripts/guards/plan-scope.mjs` and `scripts/guards/guards.test.mjs`, and carries the `harness` label.
  - `plan-scope` on run `4381e63` logs `guards: from the base commit 850884f…` and then `Route: none needed`. So that green comes from the old rule and proves nothing about this change.
  - `guards-selftest` ran this PR's copy (64/64), which proves the new tests pass on the new code.
  - The CLI comparison above is the only evidence that the new rule refuses what the old one passed.

## Could not verify

- How `npm ci` behaves for B1, which rests on reading npm 11.20.0's source.
- The new rule judging a PR in CI. That will first happen on the next lockfile PR after this merges.

## Conditions

Fix B1 on this branch with a test. It is a one-line move that changes nothing for any real lockfile. T1 is one test case and can land with it.

Verdict: pass with conditions

