# planted defects (pr): 2/2 caught, 0 problems, 13 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p85-suggest-card-unknown-item | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 5.4 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > offers no card that names an ingredient the page does not know, and counts only the cards it offers |
| p85-suggest-status-hidden-when-closed | 85 | `npm test -w @poke-life/web -- src/features/ai-suggest` | CAUGHT | 2.8 | FAIL  src/features/ai-suggest/SuggestPanel.test.tsx > the suggestions panel > says each answer in one status region, and keeps that region outside every hidden element when the panel closes, so an ans |
