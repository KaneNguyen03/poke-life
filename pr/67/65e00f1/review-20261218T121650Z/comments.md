## Comment 7839971676 at 2026-12-18T12:11:18Z

https://github.com/KaneNguyen03/poke-life/pull/67#issuecomment-7839971676

## Verification of `65e00f1`

Answers [the third review of `ac7298c`](https://github.com/KaneNguyen03/poke-life/pull/67#pullrequestreview-6410069773) and CodeRabbit's review of that head. One commit, `65e00f1`, on `docs/v2-plan.md`, `docs/v2-design.md`, `docs/process/agent-pipeline.md` and `docs/architecture.md`. Logs: [qa-logs `pr/67/65e00f1/fix-20261218T120608Z`](https://github.com/KaneNguyen03/poke-life/tree/935a4468bdb3f32535147e2ead013dce5cd0ea6d/pr/67/65e00f1/fix-20261218T120608Z).

| Finding | Change in `65e00f1` |
| --- | --- |
| S1 | The guard's item (`agent-pipeline.md:217`) and 21a's Verification let two through: the credential-free dry run, and 21a's local rehearsal, `infra/deploy.sh local-<tag>`, run on this host with a throwaway `.env`, a dummy tunnel token and `cloudflared` disabled, which reaches no public address. Both refuse every other deploy or publish. Design §11.3's "Agents never run it" gains the same exception. |
| N1 | 21a's `wrangler.jsonc` sets `send_metrics` to `false`; a project's setting overrides the user's ([`metrics-config.ts` L80-83](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.170.0/packages/wrangler/src/metrics/metrics-config.ts#L80-L83), read today). |
| N2 | 21b's runbook: `/` shows the hero photo and the bag icon with no content-security-policy violation in the console. If either address lacks either header, or the console shows a violation, Kane tells the coordinator before the next merge and sets no photo address on another host meanwhile. The body's matching sentence says the same. |
| N3 | Whichever of 14, 15 and 16 merges first creates the admin navigation, and the others and 18 add their entry. 15, 16 and 18 each check their entry; 18 also checks that the customer's drawer does not render on `/admin/login` or any page under `/admin`. 14 now says the header's logo also leads to the admin home. |
| N4 | 16 names `apps/web/src/shared/i18n/locales/en.json` and `apps/web/src/shared/i18n/locales/vi.json` with its route and navigation entry. |
| N5 | The Renovate row's cost: after Kane's first deploy every merge deploys the web with the pinned Wrangler, so a bump goes live with the merge that brings it in. |
| N6 | 14's live part opens the order's page before the status moves, and captures a second order Out for delivery. |
| N7 | §11.3: a revert opened before its `exempt` entry merges needs a new event, a push or an edit of its body, to be judged against the new base. |
| CodeRabbit's three threads | One reply each: `:527` and `:528` by N6, `:684` by N2. |

**Local checks**, each exit 0: `doc-links.test.mjs` (15/15), `doc-links.mjs` (36 files, 213 relative links), `module-table.test.mjs`, `module-table.mjs`, `guards.test.mjs` (90/90), `harness-change.mjs`, `pr-title.mjs`, and `plan-scope.mjs` with this title and body ("Route: none needed"); gitleaks over `origin/main..HEAD`: no leaks.

**The scope guard as 14, 15, 16 and 18 will meet it** (a clone of this head, a dummy line in each file the section would touch, `## Scope` naming the paths exactly as the section writes them): 14, 18 changed, 10 explained, exit 0; 15, 8 changed, 4 explained, exit 0; 16, 11 changed, 6 explained (its route, the navigation and the two locale files, with tests), exit 0; 18, 9 changed, 5 explained, exit 0.

**The search** of `v2-plan.md`, `v2-design.md`, `agent-pipeline.md` and `architecture.md`:
- "only this command": none.
- "one command": one, `agent-pipeline.md:75`, older text about one command for the checks, not the guard.
- `wrangler dev`: four, `v2-plan.md:667` twice and `agent-pipeline.md:217` twice, each saying the guard refuses it or that no agent runs it.

**CI on `65e00f1`:** every job green: [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50291742565) (api, audit, build, e2e, lint, migrate-diff, typecheck, unit), [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50291742681) (docs-links), [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50291742675) (guards-selftest, harness-change, plan-scope, pr-title, secret-scan), [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50291742612) (planted-defects, -db, -v1, planted-runner-selftest), [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50291742611), [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50291742695). The advisory `review-verdict` is "skipping": the thread replies are review events, and it judges only a submitted review. CodeRabbit: "skipping".

**Not verified:** whether `_headers` reaches the single-page fallback; it is known only after Kane's first deploy, as before.


## Comment 7839996490 at 2026-12-18T12:12:24Z

https://github.com/KaneNguyen03/poke-life/pull/67#issuecomment-7839996490

@coderabbitai review

