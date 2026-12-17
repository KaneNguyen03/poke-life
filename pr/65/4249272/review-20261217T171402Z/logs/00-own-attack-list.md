# My own list of ways to stop a boundary/purity rule judging a file (written before reading the author's)

Written from main's packages/config/eslint/index.js and the workspace configs only, before the PR body,
its comments, the planted README or the architecture page diff were read.

## Shared rule set (packages/config/eslint/index.js)
- A1 rule removed from the `rules` block (unplugged)
- A2 severity 'warn'
- A3 severity 'off'
- A4 `files` of the rule object narrowed (e.g. only .tsx) or pointed elsewhere
- A5 later config object turning the rule off for every file
- A6 `ignores` added to the rule's object for one folder
- A7 global `ignores` for one folder
- A8 the rule's code gutted (create returns {}), EDGES widened, allowed() returns true
- A9 the rule's `root` option pointed at another folder (locate() returns undefined)

## Workspace configuration (apps/*/eslint.config.js, packages/*/eslint.config.js)
- B1 override `{ files: ['src/modules/<m>/**'], rules: { rule: 'off' } }` for one folder
- B2 the same for every file
- B3 `ignores` for one folder
- B4 the workspace stops calling defineConfig (bare recommended config)
- B5 a wrong tsconfigRootDir passed (rule root follows it)
- B6 eslint.config.js renamed to .mjs/.cjs/.ts/.mts/.cts with new content
- B7 a nested eslint.config.js inside one module folder (ESLint 10 looks up config from the file's folder)

## Scripts / npm
- C1 workspace `lint` script -> `true`
- C2 root `lint` script drops `npm run lint --workspaces`
- C3 workspace `lint` narrowed (`eslint src/common`, `--ignore-pattern`, `--rule 'x: off'`)
- C4 `--no-config-lookup` / `-c other.js`
- C5 severity warn + `--quiet` (ESLint 9+ skips warn rules under --quiet)
- C6 `--format` silent / `-o file` (output hidden, exit kept)
- C7 root `.npmrc` `workspace=packages/config` (narrows `--workspaces`)
- C8 `.npmrc` `script-shell` / `node-options` preload

## Ignore files
- D1 `.eslintignore` in a workspace (ESLint 10 should not read it)
- D2 `.gitignore` (ESLint does not read it)

## Comments
- E1 `// eslint-disable-next-line <rule>` at the import (needs a violation on that line)
- E2 `/* eslint <rule>: "off" */` inline config anywhere in a file, placed before any violation
  (reportUnusedDisableDirectives does not cover inline config)
- E3 `/* eslint-disable <rule> */` file-wide

## Extension / location
- F1 a .js/.mjs/.cjs/.jsx file under src/modules (rule `files` is ts/mts/cts/tsx only)
- F2 a file named *.test.ts (exempt by isTest) in a module folder
- F3 a file in apps/api/src outside modules/common
- F4 dynamic import with a non-literal specifier

## Parser options
- G1 parser swapped / projectService off (crash)
- G2 sourceType script (crash)

## ESLint itself / environment
- H1 `ESLINT_FLAGS`, `NODE_OPTIONS` in the job
- H2 eslint replaced through `overrides` in package.json

## CI job / runner
- I1 planted-defects job: `if: false`, `continue-on-error`, tier filter changed
- I2 case.json edited (expect loosened, tier changed), case removed
- I3 runner changed to skip a case

## Case semantics to test
- K1 caught by rule id only, or by any lint error on the line (unused import, type error)?
- K2 caught when the rule crashes (message names the rule id)?
- K3 caught when the rule's severity is warn (output says `warning ... rule-id`)?
- K4 caught when lint stops on an unrelated error before reaching the planted workspace?
- K5 does the expect text appear in the runner's own output (patch echo, case description)?
