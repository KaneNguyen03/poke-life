Independent QA review of #83 at 3a692e10b0d9bd1785dd760ba3f4118956ee065a (main 125a22e; the merge is a fast-forward).
Scratch clone made with scripts/qa/scratch.sh; paths shown as <scratch>, ports and the datasource masked.

Exit codes (runs/):
  main: npm ci 0; npm audit --omit=dev --audit-level=high 1 (3 vulnerabilities: mysql2 high, prisma high, minimatch low)
  head: npm ci 0, git status clean; npm install --package-lock-only 0 and npm install 0, git status clean ("up to date")
  head: npm audit --omit=dev --audit-level=high 0 (1 low: minimatch); npm ls --all 0
  head: prisma generate 0; npm run db:reset 0 (3 migrations, seed); prisma migrate status 0 (up to date)
  head: npm run test:int 0 (30 files, 299 tests); npm run lint 0; npm run typecheck 0; npm test 0 (928 vitest tests)
  head: npm run build 0; npm run lint after build 0; node apps/api/dist/main.js: readyz 200, /products 200 (10 items), /ingredients 200
  head: node scripts/guards/plan-scope.mjs --pr 83 0 ("Route: fix between plan PRs. 2 changed."); gitleaks 0 (no leaks)

breaks/: lockfile breaks against plan-scope's lockfileProblems (break-guard.txt), audit on a vulnerable lockfile,
npm ci --dry-run on override/lockfile drift with a positive control, and the mysql2 load probe (a node:module
registerHooks resolve hook loaded with NODE_OPTIONS=--import) with its summary.
ci-extracts/: cited lines of the CI jobs on this head; archive-review.sh keeps the full CI logs.
