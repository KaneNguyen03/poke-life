# Review 6475014013 on #82

- Reviewed commit: `de6e5ce75197900887ff2c54b6589bc8ddc9a385`
- Submitted: 2026-12-23T07:25:35Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/82#pullrequestreview-6475014013

Independent QA review (closing confirmation) by a Claude Opus 5.5 agent working for Kane, of commit de6e5ce75197900887ff2c54b6589bc8ddc9a385, run in a fresh scratch clone of that commit (`main` `b09ccba` already merged) on codebox.

**Pass.** The three commits close S3, N11 and N13: the request the SDK sends carries `inference_geo: "global"`, removing it turns three tests red, and every break of the last round that survived now fails a test; nothing else moved, and what is left is in Notes.

This confirmation covers `f2598b3...de6e5ce` and the items the coordinator listed. No model was called. Every command ran with every `ANTHROPIC_*` variable of my session removed; where an item needed them, `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL` were set to dummy values. `ai:smoke` was read, never run.

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0, `git status` clean |
| Unit | `npm test` | exit 0: 11 + 204 + 135 + 609 = 959 passed |
| Database, integration | `npm run db:reset`; `npm run test:int -w @poke-life/api` | exit 0; exit 0, 32 files, 341 passed |
| The request the SDK builds | `AnthropicAiClient` with a dummy key, `fetch` stubbed, the body parsed | 4 of 4 requests carry `inference_geo: "global"` |
| Smoke tests and report | `npx vitest run --project int test/ai/smoke.int.test.ts` plus a probe of `runSmoke`'s report, fake client, dummy `ANTHROPIC_*` values, a `--import` preload that records and blocks every non-local `fetch` | exit 0, 9 passed; the preload loaded in 5 processes and saw **0** requests |
| Scope, title | `plan-scope.mjs --pr 82`, `pr-title.mjs` | exit 0, exit 0 |
| Secrets | `gitleaks git . --redact -c .gitleaks.toml --log-opts=origin/main..HEAD` | exit 0, "no leaks found" |
| CI at this head | check runs of `de6e5ce` | all 22 jobs `success`: agent-guard, api, audit, build, defect-register, docs-links, e2e, guards-selftest, harness-change, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit (five ran twice; every run `success`) |
| Live scenario | the plan's | pass, 6 of 6, 0 outbound requests |

### Breaks (each alone, the command run, reverted clean)

| # | Change | Result |
| --- | --- | --- |
| C01 | `inference_geo` removed from the request | killed: 3 tests (the body test, the model-parameter test, the snapshot) |
| C02 | `inference_geo: "us"` | killed |
| C03 | the old R03: `API_ADDED_INPUT_TOKENS` 2,000 to 0 | killed: "is two attempts, each reading the bytes … sent plus 2,000 tokens" |
| C04 | the old R05: the rescue does not read the first output | killed: the same test |
| C05 | the old R14: `costAtMostReservation` always true | killed |
| C06 | the old R15: `everyAttemptModelPriced` always true | killed |
| C07 | a geo 400 never explained in the smoke report | killed |
| C08 | the smoke report prints no real input tokens | killed |
| C09 | a 400 keeps its reservation instead of settling at $0 | killed: `geoRefused: source fallback, recorded as error at 0` |

9 of 9 killed.

## 1. S3

- **The captured body.** For four requests (seed `no-seafood` en, seed all vi, and both with 300 extra toppings) the body the SDK sends has the keys `model`, `max_tokens`, `fallbacks`, `inference_geo`, `output_config`, `system`, `messages`, with `inference_geo` equal to `"global"`. That is where SDK 1.23.0's types put it: a top-level body parameter of `beta.messages.create`, `inference_geo?: string | null`, "If not specified, the workspace's `default_inference_geo` is used". The bound is unchanged (227,080 µ$ for the seed request): the parameter is not text the model reads.
- **Both attempts.** The rescue is server-side, inside the same request. Anthropic's "Server-side fallback requests" page: "Each attempt starts from the original request, plus its own entry. Attempts never inherit from each other. `messages`, `system`, `tools`, `tool_choice`, and the other fields carry over unchanged", and an entry "takes `model`, `max_tokens`, `thinking`, `output_config`, and `speed`. Any other key returns a 400 error", so an entry cannot change the geo. The page does not name `inference_geo`; it falls under "the other fields". The same page confirms that default routing "is one level deep", so there are at most two attempts. A real response's `usage.inference_geo` would show it.
- **The 400.** The new `geoRefused` fixture (a `BadRequestError` 400 naming `inference_geo`) settles at $0 and returns the solver's answer; C09 turns it red. As the author says, it passed before the change too. **Removing the parameter does turn tests red now** (C01): the `ai-client.test.ts` body test, the model-parameter test in `ai-prompt.test.ts`, and the prompt snapshot.
- **`docs/architecture.md:295-297`** names the departure.

## 2. N11

The new test in `ai-client.test.ts` parses the body the real client sends and checks `reservationFor` against two attempts computed from that body with literal rates. The old R03 and R05 both turn it red (C03, C04).

## 3. N13

- The old R14 and R15 turn the two new smoke tests red (C05, C06).
- The report line, from `runSmoke` with the fake client (a refusal and a rescue, 1,640 input tokens each in the fixture), is `"inputTokens":{"sentBytes":4208,"allowanceForWhatTheApiAdds":2000,"boundPerAttempt":6208,"realPerAttempt":[1640,1640]}`. With a geo 400 it reports `"failure":{"name":"BadRequestError","status":400,"geoRefused":true,"meaning":"The workspace allows only US inference. …"}`. Neither report holds a key, a header, `Bearer` or `anthropic-version` (0 matches in the captured reports).
- `smoke.command.ts` did not change this round: it builds the client only through `aiClientProvider.useFactory(config)` and calls `runSmoke`, which makes one `AiService.suggest` call (1 call in the probe). The repository names `ai:smoke` only in its own script line in `apps/api/package.json`; no workflow, root script or test starts it. `smoke.int.test.ts` passes the fake client and made **0** outbound requests.

## 4. Nothing else moved

- The diff is 10 files (the three commits), no package file. The one added comment is a doc comment on the exported `sentBytes` (`ai-pricing.ts:25`).
- Live scenario with no key: 6 of 6, 0 outbound requests (below).
- The body is 37 lines, 23 non-empty lines of the author's own text, with the fixed headings. Its figures match mine (959, 341). Under what only `ai:smoke` can show, it lists how many tokens a byte sent makes, the input tokens the API adds for the output format, and whether the workspace allows global inference.
- **CodeRabbit** reviewed this head (review 6474984419). I class its findings below.

## Blockers

None.

## Should fix

None.

## Notes

**N14. CodeRabbit on `de6e5ce`, classed.**
- Settlement failure (`ai.service.ts:136`, `:155`, `:158`): if the `ai_usage` update throws, the request fails although an answer was ready. Valid, minor. It dates from the first commit, not this round. Money is safe: the reservation row keeps its bound.
- Catalog version (`ai.service.ts:54-57`, marked unverified by CodeRabbit): count plus latest `updatedAt` can miss an edit that commits out of order. This is design §9.4's own definition; it would need two real-admin edits committing out of order. Note.
- Token bound (`ai-pricing.ts:39`, unverified): the same as "only `ai:smoke` can show" below. Already in the body.
- Expected cost from `usageOf` (`bowl-suggestions.int.test.ts:271`): valid as test independence. The new `ai-client.test.ts` test now checks the bound with literal rates.
- Smoke checks not independent, and `everyAttemptModelPriced` passes vacuously when `usage.iterations` is empty (`smoke.ts:74`, `:93`): valid, and only for Kane's manual run. The settle check's new name, `rowSettledFromThisResponse`, now says what it checks.
- "Technical Debt Is Declared" (a CodeRabbit pre-merge warning, not a CI job), five items: the structured-outputs-with-fallbacks point is N15. The `NOT_WRITES` exemption, the `ANTHROPIC_CUSTOM_HEADERS` workaround tied to SDK 1.23.0, the QA notes' locations and the debt-register rows are documentation, for the coordinator.

**N15. The body no longer lists "structured outputs with `fallbacks: \"default\"`" as unverified.** Plan PR 19 says Kane's `ai:smoke` "also confirms that structured outputs and fallbacks work together", and the earlier body listed it. Anthropic's fallback page now says "A request with a schema can get a refusal with no fallback attempt". That costs at most the first attempt, inside the bound, and the solver answers. It is still a thing only that run can show.

N1, N2, N3, N7, N9, N10 and N12 stand, by the coordinator's choice.

## What only Kane's `ai:smoke` can show

- How many tokens a byte sent makes, and how many input tokens the API adds for the output format. The report prints `realPerAttempt` beside `boundPerAttempt`.
- Whether the workspace allows global inference. A geo 400 is reported as `geoRefused: true`.
- Whether structured outputs and server-side fallback work together (N15).
- The model `fallbacks: "default"` picks for Claude Opus 5.5, and whether a declined attempt's input is billed.

## Live scenario (no key, `db:reset` first, dummy `ANTHROPIC_AUTH_TOKEN` and `ANTHROPIC_BASE_URL`, every non-local `fetch` recorded and blocked)

| Condition | Expected | Actual | Result |
| --- | --- | --- | --- |
| source | fallback | fallback | pass |
| bowls | 1 to 3 | 2 | pass |
| kcal of each bowl | 560 to 640 | 600, 600 | pass |
| ingredients tagged seafood | 0 | 0 | pass |
| statuses of requests 1 to 3 | 200, 200, 200 | 200, 200, 200 | pass |
| status of the 4th request in the minute | 429 | 429 | pass |

Scenario: pass. One `ai_fallback_only reason=ANTHROPIC_API_KEY_not_set` line. The recorder loaded in 4 processes and saw 0 requests. The API was stopped and its port is free.

Logs: [live](https://github.com/KaneNguyen03/poke-life/tree/da03c04e384f5fa55c4e1f42282a4bcc25b351c5/pr/82/de6e5ce/live-20261223T072343Z) · [review logs, with the probes and each break's output](https://github.com/KaneNguyen03/poke-life/tree/90deaa582e8dc9c811ed5995d167f8caf5b45c48/pr/82/de6e5ce/review-20261223T072359Z)

## Not verified

- Anything that needs a real call (the list above).
- The e2e suite, the planted runs, lint, typecheck and build, which I left to CI on this head (all green). This round touches only `apps/api` and one docs line.

```json
{
  "verdict": "pass",
  "commit": "de6e5ce75197900887ff2c54b6589bc8ddc9a385",
  "findings": [
    { "id": "N14", "severity": "note", "title": "CodeRabbit on de6e5ce: settle failure, catalog version, token bound, test independence, vacuous smoke check, debt declaration", "evidence": [{ "file": "apps/api/src/modules/ai/ai.service.ts", "line": 136 }] },
    { "id": "N15", "severity": "note", "title": "The body no longer lists structured outputs with fallbacks default as unverified, which the plan gives to ai:smoke", "evidence": [{ "file": "apps/api/src/modules/ai/ai-prompt.ts", "line": 93 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "plan-scope --pr 82 exits 0; the three commits touch 10 files in the section or already explained, no package file" },
    "tests_added": { "result": "pass", "reason": "each fix has a test; 9 of 9 breaks of this round red, including the old R03, R05, R14 and R15" },
    "failing_first": { "result": "pass", "reason": "the author's comment shows each new test red on f2598b3 or under the reviewer's break, and green after" },
    "no_comments": { "result": "pass", "reason": "the one added comment is a doc comment on the exported sentBytes" },
    "no_secrets": { "result": "pass", "reason": "gitleaks over origin/main..HEAD clean; the smoke report holds no key or header; the saved logs hold no address, port, key or model endpoint" },
    "live_scenario": { "result": "pass", "reason": "6 of 6 rows on de6e5ce with no key and dummy ambient variables; 0 outbound requests" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: plan-scope prints Route: plan PR 19" }
  }
}
```

Verdict: pass

