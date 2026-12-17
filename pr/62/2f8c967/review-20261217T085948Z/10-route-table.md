| case | main 6b7598c | e64ecae | head cbc2d28 |
| --- | --- | --- | --- |
| F1 index.js alone, docs title | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H | none PASS, H |
| F1 index.js alone, fix+scope | fix PASS | none PASS, H | none PASS, H |
| F2 rule + guard, test title | no route refused, H (This PR changes product paths but takes none of the routes) | none PASS, H | none PASS, H |
| F5 cfg pkg scripts, fix+scope | fix PASS | fix refused, H (HARNESS FILE) | fix refused, H (HARNESS FILE) |
| F6 cfg bump + lock, deps | deps PASS | deps PASS, H | deps PASS, H |
| F7 cfg new dep + lock, deps | deps refused (NOT A REGISTRY VERSION UPDATE) | deps refused, H (NOT A REGISTRY VERSION UPDATE) | deps refused, H (NOT A REGISTRY VERSION UPDATE) |
| F7 cfg new dep + lock, fix+scope | fix PASS | fix refused, H (HARNESS FILE) | fix refused, H (HARNESS FILE) |
| F7 cfg new dep + lock, plan+scope(pkg only) | plan refused (NOT EXPLAINED) | plan refused, H (NOT EXPLAINED) | plan refused, H (NOT EXPLAINED) |
| F7 cfg new dep + lock, plan+scope(pkg+lock) | plan PASS | plan PASS, H | plan PASS, H |
| F8 cfg pkg deleted, deps | deps refused (NOT A DEPENDENCY FIELD) | deps refused, H (NOT A DEPENDENCY FIELD) | deps refused, H (NOT A DEPENDENCY FIELD) |
| F10 nested cfg eslint/package.json, docs | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H | none PASS, H |
| F13 move apps/api/eslint.config.js -> cfg, fix+scope | fix PASS | fix refused, H (HARNESS FILE) | none PASS, H |
| F14 index.js + apps file, fix+scope | fix PASS | fix refused, H (HARNESS FILE) | fix refused, H (HARNESS FILE) |
| F18 new plugin: pkg + index.js + lock, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A REGISTRY VERSION UPDATE) |
| F20 apps/api/eslint.config.js alone, fix+scope | fix PASS | fix PASS | none PASS, H |
| F20b apps/api/eslint.config.js alone, docs | no route refused (This PR changes product paths but takes none of the routes) | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H |
| F21 scripts/dev-env.mjs alone, docs | none PASS | none PASS | none PASS, H |
| F21b scripts/dev-env.mjs + apps file, fix+scope | fix PASS | fix PASS | fix refused, H (HARNESS FILE) |
| F22 .prettierignore alone, docs | none PASS | none PASS | none PASS, H |
| F24 cfg bump + index.js + lock, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps PASS, H |
| S1 apps/api/eslint.config.js + probe, fix+scope | fix PASS | fix PASS | fix refused, H (HARNESS FILE) |
| S2c major + index.js + lock, fix(deps) | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps PASS, H |
| S2c same, scripts changed | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A DEPENDENCY FIELD) |
| S2c same, github: entry | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A REGISTRY VERSION UPDATE) |
| S2d major + apps file + lock, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) |
| D1 cfg bump + .coderabbit.yaml, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) |
| D2 cfg bump + scripts/guards file, deps | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) |
| D3 cfg bump + apps/api/eslint.config.js, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) |
| D4 cfg bump + domain pkg + index.js, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps PASS, H |
| D5 domain pkg + index.js (no cfg pkg), deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) |
| D6 cfg whitespace-only pkg + rule edit, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps PASS, H |
| D7 cfg bump + nested cfg package.json (scripts), deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps PASS, H |
| D8 cfg bump + packages/configx/x.js, deps | deps refused (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) | deps refused, H (NOT A PACKAGE FILE) |
| D9 cfg bump + packages/config/.npmrc, deps | npmrc refused, H (NPMRC) | npmrc refused, H (NPMRC) | npmrc refused, H (NPMRC) |
| L1 apps/web/src/features/menu/eslint.config.tsx alone, docs | no route refused (This PR changes product paths but takes none of the routes) | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H |
| L2 apps/web/src/features/menu/myeslint.config.tsx alone, docs | no route refused (This PR changes product paths but takes none of the routes) | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H |
| L3 apps/api/src/eslint.config.helper.ts alone, docs | no route refused (This PR changes product paths but takes none of the routes) | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H |
| L4 packages/domain/src/bowl-eslint.config.ts alone, docs | no route refused (This PR changes product paths but takes none of the routes) | no route refused (This PR changes product paths but takes none of the routes) | none PASS, H |
| L5 apps/api/package.json "lint": "true", fix+scope | fix PASS | fix PASS | fix PASS |
