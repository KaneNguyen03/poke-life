# Draft findings, PR 62 at e64ecae (saved before the final write-up)

Verdict planned: pass with conditions (S1, S2), no Blocker.

S1 docs/architecture.md:203 — new enforced row: "the lint config that turns both rules on ... change only as a harness change". Workspace eslint.config.js files (apps/api, apps/web, packages/domain, packages/contracts, e2e) are product, not harness; logs/31: apps/api/eslint.config.js turning poke/module-boundaries off for src/modules/orders/** + orders->users import: config tests 97/97 exit 0, eslint exit 0, module-table exit 0, harnessFiles [] (fix route, no label). Probe list module-boundaries.test.js:346-352 (5 API paths), pure-packages.test.js:146 (src/index.ts). Also "Does not see" cell omits round 2's no-route case.

S2 scripts/guards/plan-scope.mjs:185 + :319, README:47 — new lint plugin / plugin bump with config edit: deps refused (message points to fix route), fix refused HARNESS FILE even alone; main fix PASS (logs/32). Way forward only plan PR or exempt entry, not named.

N1 body line 22 false premise: 48/50 RuleTester cases call module rule without root. Safe today.
N2 CI step unpinned: C1, C3, C4 survive; wrong value type (drops whole file per docs) passes step; debt named.
N3 CodeRabbit minor (label) true; pr-guards.yml:156 warning only.
N4 CodeRabbit trivial (summary) mechanism true (CR3), no exploit (CR2: gitleaks decodes JSON escapes).
N5 **/.npmrc glob matches x.npmrc -> leaves product.
N6 P3 survives (nested package.json exception), stricter direction.
N7 honest plan edits that trip N7 check (note after heading, second same-shape table, order).
N8 body "eight small holes" vs nine.
N9 pre-existing: scripts/dev-env.mjs (postinstall, neither list) and .prettierignore: no route, no label.

Decision: sound in direction; cost = fix-route naming/10-file cap gone for lint-config-only PRs under any title (#57 replay) + lint dependency dead end (S2) + split mixes. Instead: keep, give deps route packages/config/** beside packages/config/package.json (labelled), name exempt.
