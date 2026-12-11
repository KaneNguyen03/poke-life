# Progress (PR #57 review at 00333253c728b1513eac66b23186ef545dfb6779)

Scratch: <scratch> (clone = head merged with origin/main b613d9f; head already contains main, so tree = head)

## Done
- Read body (40 lines incl. attribution footer; 6 fixed headings in order; no 600/724 size explanation anywhere in body, comments or commit messages)
- Read reviews (19), comments (3), inline (24). CodeRabbit reviewed 8f651f3, 6214fa3, fd7e4de, 888c1a8, 0033325 (pre-merge check summary at 0033325: "Technical Debt Is Declared" failed). Paused comment at 05:11Z.
- CI at 0033325: all green (run 48717998003 CI; 48719017336 pr-guards; docs 48717997911). plan-scope: "Route: fix between plan PRs. 7 changed."
- Privacy scan of 9 commits (messages + added lines), body, author comments, author logs on qa-logs: no private address/port/path. Test files use synthetic /repo and /home/apps/... paths.
- Added prose comments (outside keep list?): module-boundaries.js:107-114 (Judge callback descriptions), module-boundaries.js:116-119 (importSources description), pure-packages.js:4-8 (PURE description). Rest are @param/@type annotations.

## Findings so far (candidates)
- Body does not say why 724 > 600 (brief says it does) -> check, likely Note/Should-fix on body
- Page "Shown" paragraph still cites removed gap numbers (1,2,3,6,15-19) -> Note
- apiRoot() fallback takes first apps/api/src in path (no root option) -> wrong verdicts; only module-table guard calls w/o root, with fixed /repo path -> Note
- pure-imports with no root judges nothing -> Note
- module re-exporting an infra module refused with false message -> check

## Step results (saved)
- Baseline 01-16 all EXIT 0 (logs/00-baseline-status.txt). int 27 files/267 tests; guards 75/75; module-table test 9/9; scope fix route 7 files; title ok; gitleaks 8 commits no leaks (merge commit has no cc diff); audit: 1 low (minimatch, pre-existing) exit 0. DB destroyed (logs/17).
- Page examples G01a..G19: all refused with naming message (logs/20).
- Bypass (logs/21, 22): refused: B01-B07, B11b, B12, B15*, B17-B19, P01-P04, P06, P07, P10-P12. Other rule/TS refuses: B06b/B06c (no-unsafe-assignment, dist has no types), B08 (triple-slash-reference), B11/P08 dot folder not in tsconfig (parse error), B16 (no-require-imports), B20 file: URL (TS2307), P09 domain importing ../vitest.config (build TS6059). Listed limits: B14 alias, B21 createRequire, P05 process.getBuiltinModule, P13 (types node already). NEW, need intent -> Notes: B09 vi.importActual('../orders/...') in a test passes lint+typecheck; B13 `declare module '../orders/orders.service.js'` augmentation passes lint+typecheck; B10 a .js file in a module is not judged (glob is TS only; TS cannot import it without allowJs).
- Legit (logs/23, 24): L01-L13 pass; L14 ops no row refused by design. L15/L16 module re-exporting infra (prisma/config) REFUSED with false message -> Note.
- Head tests on main rule (logs/25): 85 tests, 57 fail; every gap test red except gap 15's RuleTester case (config cases red). pure via stub: all invalid + config red.
- Mutations (logs/26): 37, 33 killed; survivors K05 (wiring by basename), K07 (tests open to all of apps/api outside), K24 (pure absolute skipped, stricter), K34 (domain subpath; exports '.' only so TS refuses).
- JSDoc (logs/27, 28): removing test helper @param -> TS7006 exit 2 (claim true). Removing the 3 prose blocks -> typecheck 0, 85/85, lint 0, prettier 0 -> prose => S (3 Should-fix).
- Root (logs/29): with root correct everywhere; module rule w/o root differs on checkout path holding apps/api/src (157/239); pure w/o root judges nothing.
- Module-table (logs/30): real page 0; one-side EDGES 1; one-side page 1.
- S7 (logs/31): patch applies; 10/10; guards 75/75; H1 kills S7 test (exit 1), guard on real page 0; without S7 H1 survives (9/9).
