## Why

The reviews of #54, #55, #57 and #60 left eight small holes in the harness, each recorded against the next harness pull request. In each one, a check could be weakened or lost without anything turning red.

## What changed

- `HARNESS` gains `packages/config/**` and `.coderabbit.yaml`, which closes gap 4 of `docs/architecture.md` (now listed in its enforced table). A harness path is never a product path: `plan-scope` counts a file as product only when it is not on the harness list, except a `package.json` the deps route judges. So any PR that changes either path is labelled `harness`, and one that changes them and no product path needs no route. The fix route refuses them beside a product file. The deps route still judges every field of `packages/config/package.json`. The plan route is unchanged: rows `1` and `4a` of `plan-scope.json` name `packages/config/` paths, and both have merged (#12, #19). `scripts/guards/README.md` sets this out route by route.
- The CI `lint` job parses `.coderabbit.yaml` with the repository's own Prettier and skips every ignore file, so a `.prettierignore` entry cannot hide the file (#55 N13).
- `.coderabbit.yaml`: `auto_pause_after_reviewed_commits: 0`, so CodeRabbit never pauses (N12). Both `.coderabbit.yaml` and `AGENTS.md` now say that the headers Prisma generates in `apps/api/prisma/migrations/` are not comments, while a hand-written comment there still is (N11). The instructions for `apps/api/src/modules/**`, `apps/api/src/**` and `packages/domain/{src/**,package.json}` now ask only for what the "Does not see" cells of the two lint rules list (N14, and gap 6, which #57 closed).
- Self-tests now cover the edge cell of the `src/common` row (S7, using the patch #57's author left), a `## PR` heading against its row in the plan table (#54 N7), the module-table guard passing the rule its `root` (#57 N3), and five route cases that show no route checks less now that harness paths are not product paths.
- `scripts/qa/archive-ci-run.sh` prints `summary.md` only after `save-log.sh` has accepted it (#60 N4). The new check in `qa.test.sh` is its own block, after the archive-ci-run cases.

## Scope

Harness files and `docs/architecture.md` only. No product path changes, so no route is needed.

## Tradeoffs

Technical debt this PR leaves, by name:
- `.coderabbit.yaml` is parsed but not validated against CodeRabbit's schema. The only validator in the tree that reads that schema's draft (2020-12) is ajv 8, which is only here as an indirect dependency of Prisma's dev server, and the 95 KB schema would have to be committed and kept up to date by hand.

Nothing calls either lint rule without a `root` any more (the module-table guard was the last caller), so the rest of #57 N3 is dropped, not deferred.

## Blast Radius

CI and review only. Changes to the lint config are labelled `harness`, and they need no route when they come without a product path. CodeRabbit reviews every push, and `CI / lint` has one more step.

## Verification

All on a clean clone of `e64ecae` merged with `main`: lint, typecheck, unit tests, the guards' self-test (81 tests), the module-table self-test (11 tests), the docs links, `qa.test.sh` (319 checks), `plan-scope` and `pr-title` all exit 0. Each new check fails before its fix, run on its own: the gap 4 test against `main`'s `HARNESS` (exit 1), the new CI step on `.coderabbit.yaml` as it was at `2e7e9d5` (exit 2), mutant H1 (exit 1), break B5 (exit 1), a summary printed before the save (exit 1), a rule and its guard with no other file on `bc1c0df`'s guard (exit 1), and harness-minus-product without the `package.json` exception (exit 1). The route table, `main` against the head, and the logs are in the comments below.

🤖 Generated with [Claude Code](https://claude.com/claude-code)


