# planted defects (pr): 1/1 caught, 0 problems, 81 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p87-suggest-guard-released-before-reread | 87 | `node scripts/dev-env.mjs --sync && npm run build && npx --no-install playwright test e2e/ai-suggest.spec.ts -g "an answer whose ingredients the page knows reads nothing more; one that names an ingredient added after the page loaded reads the ingredients once, during which a press sends nothing, offers that card whole and loads what it shows, and offers no card that is still unknown; a reload of the builder reads the ingredients once"` | CAUGHT | 38.7 | 1) [chromium] › e2e/ai-suggest.spec.ts:294:5 › AI bowl suggestions in the builder › an answer whose ingredients the page knows reads nothing more; one that names an ingredient added after the page loa |
