# planted defects (pr): 4/4 caught, 0 problems, 6 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p12-prettier-ci-workflow | 12 | `npx prettier --check .github/workflows/ci.yml` | CAUGHT | 0.8 | [warn] .github/workflows/ci.yml |
| v1-c2-custom-bowl-dropped | 47 | `npm test -w @poke-life/web -- src/features/checkout/order-body.test.ts --passWithNoTests` | CAUGHT | 1.7 | FAIL  src/features/checkout/order-body.test.ts > the order body > sends every cart line, the custom bowl included, with the total the page shows plus the delivery fee [v1:C2] |
| v1-s8-audit-commented-out | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.1 | [v1:S8] FAIL: no step in `audit` runs exactly `npm audit --omit=dev --audit-level=high` |
| v1-s8-audit-or-true | 21 | `node scripts/guards/v1-checks.mjs` | CAUGHT | 0.1 | [v1:S8] FAIL: no step in `audit` runs exactly `npm audit --omit=dev --audit-level=high` |
