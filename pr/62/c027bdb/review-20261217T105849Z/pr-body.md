## Why

The reviews of #54, #55, #57 and #60 left nine small holes in the harness, each recorded against the next harness pull request. In each one, a check could be weakened or lost without anything turning red.

## What changed

- `HARNESS` gains `packages/config/**`, every `eslint.config` file ESLint loads, at any depth (`**/` now takes whole folders only, so no source file whose name merely holds `eslint.config.` is taken), and `.coderabbit.yaml`, which closes gap 4 of `docs/architecture.md` (now listed in its enforced table), and `scripts/dev-env.mjs` and `.prettierignore`, which can weaken lint too. A harness path is never a product path: `plan-scope` counts a file as product only when it is not on the harness list, except a `package.json` the deps route judges. So a PR that changes only lint configuration is labelled `harness` and needs no route. The fix route refuses it beside a product file. The deps route still judges every field of `packages/config/package.json`, and takes the harness files under `packages/config/` beside it (a plugin's major with its config edit). A new lint dependency goes in an open plan PR that names it under `## Scope`, or in a PR an `exempt` entry names; the guard's message says so. `scripts/guards/README.md` sets this out route by route.
- The CI `lint` job parses `.coderabbit.yaml` with the repository's own Prettier and skips every ignore file, so a `.prettierignore` entry cannot hide the file (#55 N13). A self-test pins the step's exact command.
- `.coderabbit.yaml`: `auto_pause_after_reviewed_commits: 0`, so CodeRabbit never pauses (N12). Both `.coderabbit.yaml` and `AGENTS.md` now say that the headers Prisma generates in `apps/api/prisma/migrations/` are not comments, while a hand-written comment there still is (N11). The instructions for `apps/api/src/modules/**`, `apps/api/src/**`, `apps/api/src/common/**`, `packages/domain` and `packages/contracts` now ask only for what the "Does not see" cells of the two lint rules list (N14, and gap 6, which #57 closed).
- Self-tests now cover the edge cell of the `src/common` row (S7, using the patch #57's author left), a `## PR` heading against its row in the plan table (#54 N7), the module-table guard passing the rule its `root` (#57 N3), and the route cases that show no route checks less now that harness paths are not product paths.
- `scripts/qa/archive-ci-run.sh` prints `summary.md` only after `save-log.sh` has accepted it, and only when it is text, so the save kept it (#60 N4). The new checks in `qa.test.sh` are one block, after the archive-ci-run cases.

## Scope

Harness files and `docs/architecture.md` only. No product path changes, so no route is needed.

## Tradeoffs

Technical debt this PR leaves, by name:
- `.coderabbit.yaml` is parsed but not validated against CodeRabbit's schema. The only validator in the tree that reads that schema's draft (2020-12) is ajv 8, which is only here as an indirect dependency of Prisma's dev server, and the 95 KB schema would have to be committed and kept up to date by hand.
- The `lint` scripts that run the rules (`package.json`, `apps/api/package.json`, `apps/web/package.json`, `packages/domain/package.json`, `packages/contracts/package.json`): one replaced by a command that does nothing turns a rule off with every check green and no label, as on `main`. The enforced row of `docs/architecture.md` names it.

No caller outside the rules' own tests calls either lint rule without a `root` any more; the module-table guard was the last. 48 of the 50 RuleTester cases of `module-boundaries.test.js` still rely on the path guess, each with the right verdict. So the rest of #57 N3 is dropped, not deferred.

Left for the next harness pull request: planted cases that put a boundary violation and a purity violation into the tree and expect `npm run lint` to refuse them by rule id, so any way of not running a rule (the shared rules, a workspace override, the script) turns `planted-defects` red.

## Blast Radius

CI and review only. Changes to the lint config are labelled `harness`, and they need no route when they come without a product path. CodeRabbit reviews every push, and `CI / lint` has one more step.

## Verification

All on a clean clone of `c027bdb` merged with `main`: lint, typecheck, unit tests, the guards' self-test (86 tests), the module-table self-test (11 tests), the docs links, `plan-scope` and `pr-title` all exit 0; `qa.test.sh` (321 checks) last ran on `cbc2d28`, and nothing under `scripts/qa/` changed since. Each new check fails before its fix, run on its own: the gap 4 test against `main`'s `HARNESS`, the new CI step on `.coderabbit.yaml` as it was at `2e7e9d5` (exit 2), mutants H1, P1, P3 and C1 to C5, break B5, a summary printed before the save or when it is not text, a workspace's `eslint.config.js`, a source file named like a lint config, and the three shapes of a lint dependency (exit 1 each). No tracked file changes its match under the new glob rule. The route tables, `main` against the head, and the logs are in the comments below.

🤖 Generated with [Claude Code](https://claude.com/claude-code)




