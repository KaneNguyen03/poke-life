# planted defects (pr): 0/1 caught, 1 problems, 29 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p87-suggest-reread-removed | 87 | `node scripts/dev-env.mjs --sync && npm run build && npx --no-install playwright test e2e/ai-suggest.spec.ts -g "an answer whose ingredients the page knows reads nothing more; one that names an ingredient added after the page loaded reads the ingredients once, during which a press sends nothing, offers that card whole and loads what it shows, and offers no card that is still unknown; a reload of the builder reads the ingredients once"` | BASELINE_FAILS |  | it ran past the budget of 28 s (--timeout) on the clean tree |
