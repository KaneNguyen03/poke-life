# Review 6109950573 on #33

- Reviewed commit: `4ce3edf573e9991385724f740ae177b23b00895f`
- Submitted: 2026-11-30T09:50:50Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/33#pullrequestreview-6109950573

Independent QA review by a Claude Opus 5.5 agent working for Kane. Commit reviewed: `4ce3edf` (head unchanged while I worked; `main` is at `79b9d90`, with #30 merged).

## Summary

- **Closed:** B1 and T1. Every check on an entry's identity (alias in the key or `name`, npm name, strict semver, a version being present) now runs on every entry before the source check, which is where all the exemptions live.
- **By construction:** I could not get an identity check skipped through any exemption, a missing field, an entry outside `node_modules/`, or an odd entry type.
- **Honest work:** every real lockfile and every honest entry from my last review still passes.
- **Tests:** they kill every mutant with a real security effect. The survivors are low-impact or equivalent.
- **Comments:** none added.

No Blockers and no Should-fix items.

Method: I worked in a fresh clone of `4ce3edf`. The self-test passes 66/66. I took guard copies of `850884f` (the rule on `main` before this PR) and `4ce3edf` by `git archive`. Each case is a scratch commit on `79b9d90` with a hand-built lockfile, run as `GUARDS_OFFLINE=1 GUARDS_REPO=<scratch> node <copy>/scripts/guards/plan-scope.mjs --title "chore(deps): lock file maintenance" --base base --head HEAD`. Nothing was installed.

## Notes

- **N1. B1 and T1 through the CLI.**
  - B1: top-level `node_modules/@types/deep-eql`, `inBundle: true`, no `resolved`, with `version` set as below. Each passes on `850884f` and is refused on `4ce3edf` with `version … is not a semver version`:

    | `version` | `850884f` | `4ce3edf` |
    | --- | --- | --- |
    | `https://registry.evil.invalid/x.tgz` | exit 0 | exit 1 |
    | `npm:some-other-pkg@4.0.2` | exit 0 | exit 1 |
    | `github:evil/x` | exit 0 | exit 1 |

  - T1: a nested `inBundle` entry with no `resolved` and `name: "evil"` passes on `850884f` (exit 0). On `4ce3edf` it is refused (exit 1) with `an alias of evil; aliases are refused on every route`.
  - An honest bump (`prettier` 3.10.1 → 3.10.2, `package.json` and lockfile) passes on both, exit 0.
- **N2. The structure.**
  - `lockfileProblems` (`scripts/guards/plan-scope.mjs:149-161`) computes `identityProblems` (`:110-121`) for every entry except the root, and calls `sourceProblems` (`:123-147`) only when the identity is clean.
  - All exemptions are inside `sourceProblems`, and each skips only the URL comparison: a workspace `link`, a workspace folder, and `inBundle` with no `resolved` (`:141`).
  - Cases I tried on `4ce3edf`:
    - a `link` entry with a URL `version`: refused, exit 1;
    - a `link` entry with `name: "evil"`: refused;
    - a workspace folder (`apps/api`) with a URL `version`: refused;
    - an entry outside `node_modules` with a `resolved`: refused;
    - a `vendor/xnode_modules/evil` lookalike path with a `resolved`: refused;
    - `inBundle` with no `resolved` and no `version`: refused, `no version`;
    - a string entry: refused, exit 1. Its `.link` is `String.prototype.link`, so it is refused as a bad link; that fails closed.
  - Two edges:
    - A `null` entry makes the guard throw (`plan-scope.mjs:112`, exit 1, with a stack trace instead of a message). That fails closed, but the author gets no explanation.
    - The root entry `""` is skipped (`:155`), so `resolved` and `name` on it pass, exit 0. npm builds the root from `package.json`, so I found nothing that this lets in.
- **N3. Mutants.** Each was applied alone to `plan-scope.mjs`, then I ran the self-test. 16 of 23 were killed.

  | Group | Killed | Survived |
  | --- | --- | --- |
  | Last round's 14 | K1 (identity skipped for bundled entries), K2, K3, K4, K5, K6, K8, K9, K11 (alias check skipped for nested; T1 closed), K13 | K7 (a name starting with a dot), K10 (name check skipped for nested), K12 (URL from `entry.name`, equivalent since aliases are refused first), K14 (a name starting with `_`) |
  | The split between the functions | S1 (identity dropped), S2 (source skipped for links), S3 (identity skipped for links), S5 (version check skipped for bundled), S6 (alias check skipped for bundled), S8 (the `inBundle` exemption ignores `resolved`) | S4 (a missing version allowed), S7 (identity only for entries under `node_modules`), S9 (a missing version allowed for bundled entries) |

  None of the survivors lets a fetch through:
  - K7, K10 and K14 only widen which keys count as names, and the URL is still built from the key.
  - In S4 and S9, a bundled entry with no `resolved` and no `version` gives npm no spec to build. npm drops it as damaged (`reify.js:741-760`) rather than fetching anything.
  - In S7, npm fetches nothing for a workspace folder.

  Pinning these with a test each would still be cheap.
- **N4. Real lockfiles, 0 problems each:**
  - `main` `79b9d90` (577 entries);
  - #30 at its newest head `05c386a`, now merged (577);
  - #13 `a0f379c` (431) and #14 `8575a12` (574).
- **N5. Honest entries I built by hand.** Each passes on `4ce3edf`, top-level and nested, alongside a bundled copy of the same entry, a workspace folder entry with a `name`, and its `link`:
  - names: `JSONStream`, `lodash.merge`, `@my-org/my-pkg`, `@foo.bar/x_y`, `7zip-bin`, `is_number`;
  - versions: `1.0.0+build.1`, `1.0.0-rc.1.2`, `1.0.0-0`, `10.20.30-RC.1+sha.5114f85`, and the real `@prisma/engines-version` `8.1.0-1.d1b3f377…`.

  Legacy names containing `'`, `!`, `(`, `)` or `*` are still refused, as last round. None is in any real lockfile.
- **N6. Comments.** None added: `git diff -U0 origin/main...4ce3edf` has no added line with `//` or `/*` outside a URL.
- **N7. Scope and who judged.**
  - The PR changes only `scripts/guards/plan-scope.mjs` and `scripts/guards/guards.test.mjs`, and carries the `harness` label. The merge commit `4ce3edf` brings `main`'s #29 changes and nothing to the guard files.
  - Run 46391529920 at `4ce3edf` is green. Its `plan-scope` job logs `guards: from the base commit 48c8187…` and then `Route: none needed`, so it judged this PR with the old rule.
  - `guards-selftest` ran this PR's copy (66/66).
  - The CLI comparison above is the evidence that the new rule refuses what the old one passed.

## Could not verify

- How `npm ci` behaves for these cases, since nothing was installed. The npm-side claims rest on reading npm 11.20.0's source.
- The new rule judging a lockfile PR in CI. That will first happen after this merges.

Verdict: pass

