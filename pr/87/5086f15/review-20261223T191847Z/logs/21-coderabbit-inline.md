=== 5036905966 e2e/ai-suggest.spec.ts:375 created 2026-12-23T18:30:26Z


**Synchronise the ingredients hold with the suggestion response.**

The five-second timer starts when the first ingredients request is intercepted, while `openPanel()` and the suggestion request are still completing. If those operations outlast the hold, the ingredients can load before the loading assertion, causing correct application behaviour to fail the test.

Use a deferred gate for the ingredients response. Keep it closed until the suggestion response arrives and the regression interval has elapsed, then release it and check the cards and builder rows. This preserves coverage of the previous three-second cancellation without requiring navigation and the suggestion response to finish within five seconds.




