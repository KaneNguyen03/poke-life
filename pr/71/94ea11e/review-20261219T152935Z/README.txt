Independent QA re-review of poke-life PR #71 at 94ea11e1a807b683a4eee0fd9aaf63dee55aaf24 (plan PR 15, catalog management, first fix round).
Run in a scratch clone of that commit (scripts/qa/scratch.sh new; origin/main ef6b8a9 already merged), its own database and ports; paths, ports and the database name are replaced by <clone>, <scratch>, <port>, <poke_db_name>.

steps/              the automated checks, one log per command; summary.txt lists each with its exit code
s-cases-old.txt     S1 to S4 reproduced at 5c4a36e (the same clone checked out at that commit, after npm run db:reset)
s-cases-new.txt     the same cases at 94ea11e (after npm run db:reset)
live-01..05, 03b    the live scenario from npm run db:reset at 94ea11e: the plan's steps, the demo admin's curl writes, the curl order, the author's additions, each form's sent body, the kcal checks
apierr-live.txt     a sign-in refusal and a checkout CART_STALE, after the api-error.ts change
layout-01           the large-text sweep: 6 views (page, ingredient, menu-item, recipe, archive and refused-recipe dialogs) x 5 widths x 4 sizes x 2 languages
mutants-r2.jsonl    the review's 11 surviving mutants and a revert of each S1 to S4 fix (unit: npm test -w @poke-life/web; e2e: web rebuilt, npx playwright test e2e/catalog.spec.ts); steps/20 is the unmutated control
scripts/            the probes and runners, to replay
Screenshots are kept on the review host, not here.
