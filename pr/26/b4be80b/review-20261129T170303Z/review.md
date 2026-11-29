# Review 6103881338 on #26

- Reviewed commit: `b4be80b8808b6d982095fa4112a44fee68e06746`
- Submitted: 2026-11-29T17:03:03Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/26#pullrequestreview-6103881338

Independent QA review by a Claude Opus 5.5 agent working for Kane. Commit reviewed: `b4be80b` (head unchanged while I worked; `main` at `a9e920c`).

## Summary

The forms the earlier review listed are all refused now, and the seven SF2 mutants all fail the self-test. Honest work passes: #13 and #14 as they were, and a plan PR that adds a registry dependency. Two gaps remain, and each gets past the new lockfile rule with one field: an entry marked `"inBundle": true`, and a lockfile with no `packages` object. The self-test misses 11 of my 14 fresh mutants. Two of those survivors together let two SF1 forms through with the self-test still at 45/45.

Method: I worked in a fresh clone of `b4be80b`. Each case is a scratch commit on `a9e920c` with a hand-built `package.json` or lockfile, run as `GUARDS_OFFLINE=1 GUARDS_REPO=<scratch> node <head>/scripts/guards/plan-scope.mjs --title … --body-file … --base base --head HEAD`. I ran no `npm install` and no `npm ci`. Every claim below about what npm does comes from reading the npm 11.20.0 source (`packageManager` is `npm@11.20.0`), not from running it.

## Should fix

**S1. The lockfile rule skips any entry that says `inBundle` about itself (`scripts/guards/plan-scope.mjs:112`).** Take the earlier review's case, `node_modules/@babel/code-frame` with `resolved` set to `https://registry.evil.invalid/x.tgz`. Add `"inBundle": true` and the guard says `Route: dependency update. 1 changed.`, exit 0. Without that field it fails as `lockfile`.
- npm does not take that flag at its word. `load-virtual.js:233-258` only adds a name to a parent's `bundleDependencies` when the parent has an edge to it. For a top-level entry the parent is the root, so `Node.getBundler()` returns null or the root (`node.js:517-556`), and `inDepBundle` is false. `reify.js:1294` then unpacks the entry, and `reify.js:744-775` passes `resolved` to `pacote.extract`. `allow-remote` defaults to `all`.
- The real lockfile shows a narrower rule would cost nothing. Its 6 bundled entries (under `@tailwindcss/oxide-wasm32-wasi`) have no `resolved` at all, and its 5 `link` entries resolve to workspace directories (`apps/api`, `packages/config`, …).
- Fix: skip `inBundle` only when the entry has no `resolved`, and `link` only when `resolved` is a relative path inside the repository. Add a test for each.

**S2. A lockfile with no `packages` object passes (`plan-scope.mjs:110`, `lock?.packages ?? {}`).** Case: `lockfileVersion: 1`, with `packages` removed and `dependencies: {"x": {"version": "https://evil.invalid/x.tgz"}}`. Result: `Route: dependency update. 1 changed.`, exit 0.
- npm 11 still reads that format. `shrinkwrap.js:536-546` loads `dependencies` into the tree when `packages` is missing.
- Fix: fail closed unless `lockfileVersion === 3` and `packages` is an object. A changed `lockfileVersion` should fail as well.

**S3. The self-test does not cover the CLI path, which is the only path CI uses, or the `overrides` extraction.** I made 14 fresh wrong changes to `plan-scope.mjs`, each applied alone, and then ran `node scripts/guards/guards.test.mjs`. 11 survived (45/45):

| Mutant | Line | Result |
| --- | --- | --- |
| F1 lockfile check keyed on `package.json` instead of `package-lock.json` | 165 | killed |
| F2 entries under a nested `node_modules` skipped | 111 | **survived** |
| F3 `dev` entries skipped | 112 | **survived** |
| F4 host matched by `includes('registry.npmjs.org')` | 113 | **survived** (`https://registry.npmjs.org.evil.invalid/` would pass) |
| F5 integrity only checked when it is `''` | 115 | killed |
| F6 version regex not anchored at the end | 137 | **survived** |
| F7 `packageManager` regex not anchored (`/npm@\d/`) | 126 | **survived** |
| F8 `overrides` dropped from `changedPackageEntries` | 325 | **survived** |
| F9 object values pass the range check | 136 | **survived** (nested overrides pass) |
| F10 `packageManager` judged only when it is added | 333 | **survived** (npm→yarn passes) |
| F11 CLI reads the lockfile at `ctx.base` | 389 | **survived** |
| F12 version check on the root `package.json` only | 216 | killed |
| F13 `lockfileAt` reads `package.json` | 346 | **survived** |
| F14 the new-dependency rule skipped for `overrides` | 132 | **survived** |

The SF1 tests inject `packageEntries` and `lockfile` by hand, so `changedPackageEntries` (for `overrides` and `packageManager`) and `lockfileAt` and the wiring around it are never exercised. With F8 and F11 applied together, the self-test still passes 45/45. Through the CLI, an existing override changed to `npm:not-effect@3.22.5` and a lockfile entry on `https://evil.invalid/` both pass, with exit 0.

Fix: add one CLI test on a temporary repository, the same way the D3 and D4 tests use `pkgRepo()`. It needs a lockfile entry on another host, an existing override aliased, and a `packageManager` changed to yarn. Also add `versionProblems` cases for a nested object and for a trailing non-range suffix.

**S4. `.npmrc` is neither a product path nor a harness file.** A PR that only adds `registry=https://registry.evil.invalid/` gets `Route: none needed (no product path changed).`, exit 0. `harness-change.mjs` (the head copy) does not list it either.
- npm's `replace-registry-host` defaults to `npmjs` (`@npmcli/config/…/definitions.js:1939-1951`). With that default, every `https://registry.npmjs.org/` `resolved` is fetched from the configured registry (`reify.js:989`).
- A later `chore(deps): lock file maintenance` that changes only an entry's `integrity` passes. I checked: exit 0, because integrity is only checked for presence.
- Together that is two green PRs, and then `npm ci` in CI installs whatever the other registry serves, with install scripts.
- Fix: add `.npmrc` (at any depth) to `productPaths` or `HARNESS`, ideally both.

**S5. The lockfile still accepts an alias, within the registry.** `node_modules/@babel/code-frame` with `resolved: https://registry.npmjs.org/some-other-pkg/-/some-other-pkg-1.0.0.tgz`, a matching `integrity` and `hasInstallScript: true`, changed alone under `chore(deps): lock file maintenance`, passes with exit 0.
- `reify.js:744-746` fetches `${node.name}@${resolved}`, so the other package's tarball installs under the expected name. This is the lockfile form of the `npm:` alias that the deps route now refuses in `package.json`.
- Fix: require the `resolved` path to be `<name>/-/<last segment of name>-<version>.tgz` for the entry's name (from its path, or `name` when it is an alias the `package.json` declares).

## Notes

- **N1. Hosts that only look like the registry are all refused, exit 1:** `registry.npmjs.org.evil.invalid`, `evilregistry.npmjs.org`, `REGISTRY.npmjs.org`, `:443`, `u:p@`, `registry.npmjs.org@evil.invalid`, `http://`, and a backslash. An entry with no `resolved` is refused as well. `../` inside a registry path passes, but it stays on the same host.
- **N2. Other specifiers.** `file:`, `link:`, `workspace:*` and `v1.2.3` are refused, and so are `publishConfig` and a `registry` field (as `NOT A DEPENDENCY FIELD`). The range regex (`plan-scope.mjs:137`) accepts `4.17.21.tgz` and `1.tar`, but `npm-package-arg` parses both as `file` specs (`/repo/4.17.21.tgz`). The lockfile rule backs this up, because such an entry needs a `file:` `resolved`.
- **N3. `integrity` is only checked for presence.** A `sha1-` hash, or a hash of other content, passes. On its own that fails closed in npm (EINTEGRITY), so it only matters together with S4.
- **N4. Some lockfile entries pass that I did not judge.** An entry for a package no `package.json` asks for passes, and so does an entry outside `node_modules` (`vendor/x`). I expect npm to prune the first and never fetch the second, but I have not verified either.
- **N5. Messages on the deps route.**
  - A moved dependency (dev → prod) and a new peer that an upgrade needs both read `a new dependency (a dependency update changes versions only)`.
  - A nested override bump reads `"{".":"7.0.0","esbuild":"0.25.1"}" is not a registry version range`.
  - None of these says what to do instead. The README does not name the fix route, and `fix(deps):` is caught by the deps route, so the author needs a title such as `fix(web): …`. I checked that `fix(web)`, with `apps/web/package.json` named, passes with a new registry dependency.
  - Renovate's `config:recommended` includes the replacement presets, so its "replace X with Y" PRs will hit this.
  - `packageManager: npm@11.21.0+sha512.…` passes, and removing `packageManager` passes. I found no honest `packageManager` change that is refused.
- **N6. A plan section that does not list a `package.json` (4b, for example).** Adding a dependency needs both `apps/api/package.json` and `package-lock.json` named under `## Scope`. Naming only the `package.json` leaves `NOT EXPLAINED: package-lock.json`. This behaviour predates this PR, but the plan's sentence "package-lock.json when a listed package.json changes" reads as though one name should be enough.
- **N7. Which copy judged this PR.** Run 46284054768, at head `b4be80b`:
  - The `plan-scope` job logs `guards: from the base commit a9e920c…` and then `Route: none needed`. So the green `plan-scope` came from `main`'s copy, which has no lockfile rule; the new rule has never run in CI.
  - `guards-selftest` ran this PR's own copy. Its green means the author's tests pass on the author's code, and S3 shows what those tests miss.
  - The new rule will judge for the first time on the first lockfile PR after merge. My CLI runs above are the only independent evidence that it works end to end.
- **N8. `.gitleaksignore`.** The head copy of `harness-change.mjs` flags it: `This PR changes the harness (1 files)… - .gitleaksignore`. `main`'s copy does not, so the flag takes effect after merge. This PR itself carries the `harness` label.

## Checked and passing

- **Self-test** in a fresh clone: `guards self-test: 45/45 passed`.
- **The PR's two end-to-end cases** on a scratch commit, both exit 1:
  - a lockfile entry on `https://evil.example/` fails as `lockfile`;
  - `github:prettier/prettier` fails as `NOT A REGISTRY VERSION UPDATE`.
- **Every SF1 form is refused (exit 1):**
  - a tarball URL, both on an existing dependency and as a new one;
  - `github:`;
  - `npm:` in an existing override, and as a new override;
  - a brand-new dependency in `apps/web`;
  - a lockfile `resolved` on another host;
  - `yarn@4.5.0`.
- **The seven SF2 mutants**, recreated from the review's text and applied one at a time: X3, X4, V3, D2, D3, D4 and S1a are each killed by their own named test.
- **Honest work passes, exit 0:**
  - #13 at `a0f379c` (plan 2) and #14 at `8575a12` (plan 3, Prisma, and the `effect` override).
  - #19 and #25 do not change `package-lock.json`. #19 changes only `scripts` in `packages/config/package.json`. Both pass.
  - The lockfile at `main` `a9e920c` has 0 problems, as the PR claims.
  - A 9a plan PR adding a registry dependency to `apps/web/package.json`, with the lockfile and an empty body, passes and needs nothing written in its body.
  - A Renovate-shaped bump passes, including `^`, `~`, `5.x` and `>=10.0.7 <11`.

## Could not verify

- How `npm ci` actually behaves for S1, S2, S4, S5 and N4. The rules of this run exclude installing from sources invented for a test, so those points rest on reading npm 11.20.0's source.
- The new rule in CI, since it has not run there yet (N7).

## Conditions

Fix S1 and S2 on this branch before merge, each with a test, because each is a one-field bypass of the rule this PR adds. S3 to S5 can be follow-ups if Kane prefers. Merging this head as it stands is still strictly safer than `main`, which has no lockfile check at all.

Verdict: pass with conditions

