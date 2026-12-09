Local evidence for PR 54 (docs(plan): add the visual design track), run on the head commit.
contrast.mjs and contrast-pairs.json: the calculator (WCAG 2.2 relative luminance) and the 33 pairs of design 7.4.3.
contrast-repo-tokens.*: docs/design/market-table/tokens.css, every pair at or above its minimum (exit 0).
contrast-mockup-tokens.txt: the design agent's original tokens.css; line-strong fails 3:1 on surface-muted and brand-soft (exit 1).
doc-links*, guards self-test, plan-scope, pr-title, harness-change, defect-register, v1-checks, gitleaks: the checks the guards run for a documents PR.
break-title.txt: plan-scope.json with a wrong 13c title, self-test exit 1. break-link.txt: a broken link in 7.4, doc-links exit 1. Both restored, not pushed.
