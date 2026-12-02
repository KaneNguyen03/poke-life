# PR 9b author's evidence at 495ca92

- clean-01 … clean-10: a clean clone of 495ca92 merged with main (c705323) by scripts/qa/scratch.sh:
  npm ci, lint, typecheck, unit tests (web 41, contracts 11, api 58, domain 191), build, lint after
  the build, the web build's chunk list (clean-07: AdminLayout-*.js is its own chunk), db:reset,
  test:int (151), npm audit. Every one exit=0.
- breaks.py (run at 495ca92) applies each break from the brief to the worktree, runs the named test, and restores
  the file. 01 … 11 hold the diff, the vitest output and exit=1 for each; 10-…-restored.txt is the
  contracts test passing again with auth.ts as on main. breaks-summary.txt lists the exit codes.
- live-break-guard-before-restore/: the live script (saved in the live folder) run with
  break.diff (the guard does not await restore()); the new admin tab and its reload end at
  /admin/login, 4 checks fail, exit=1. Not committed.
- plan-scope-local.txt: node scripts/guards/plan-scope.mjs with the PR title and body, exit=0.
