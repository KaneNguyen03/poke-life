# Architecture decision records

One record per architectural decision that is made and still holds. Each has the same five parts:
**Status**, **Context**, **Decision**, **Consequences**, **Links**. A record links to its sources
(a design section, a row of the decisions log, the pull request that built it) instead of
repeating them. Once accepted, only its status changes; a change of mind is a new record that
names the one it supersedes.

## How this folder relates to the decisions log

[`docs/decisions.md`](../decisions.md) stays the dated log of what Kane decided, product and process
included, and its entries are never edited. A record here explains one architectural decision:
it links to its row in the log, or says it has none yet, and the log links back to this index.
The design ([`v2-design.md`](../v2-design.md)) holds the full reasoning; the
[architecture page](../architecture.md) shows the system as built.

## Records

| # | Decision | Status | Decisions log | Source |
| --- | --- | --- | --- | --- |
| [0001](0001-monorepo-in-the-same-repository.md) | Rebuild v2 in the same repository, as one npm-workspaces monorepo | Accepted, 2026-11-29 | 1 | Design §4 |
| [0002](0002-modular-monolith-with-enforced-edges.md) | One API process, split into modules whose edges a lint rule enforces | Accepted, 2026-11-29 | 7 (design approved) | Design §6.6 |
| [0003](0003-session-slots-and-refresh-rotation.md) | Two session slots per browser, and a refresh token that rotates on every use | Accepted, 2026-11-29 | 7 | Design §6.2 |
| [0004](0004-demo-sandbox-per-visitor.md) | Each demo visitor gets a sandbox of their own | Accepted, 2026-11-29 | 7 | Design §6.5 |
| [0005](0005-simulated-payments.md) | Payments are simulated, behind the state machine a real provider would drive | Accepted, 2026-11-29 | 7 | Design §3, §5.5 |
| [0006](0006-socket-authenticated-by-handshake-token.md) | The socket is authenticated by the handshake's access token, and by nothing else | Accepted, 2026-11-29 | 7 | Design §8 |
| [0007](0007-independent-review-enforced-by-qa-review-status.md) | Every pull request needs an independent review, enforced by the `qa-review` status | Accepted, 2026-11-29 | 3, 8; 11 is drafted in open [pull request #16](https://github.com/KaneNguyen03/poke-life/pull/16) | [Quality](../quality/README.md#the-verdict-record) |
| [0008](0008-test-evidence-on-qa-logs-and-the-report-server.md) | Test evidence is kept on `qa-logs`, and reports on a private Allure server | Accepted, 2026-11-29 and 2026-12-04 | None; 12 (the protection of `qa-logs`) is drafted in #16 | [Quality](../quality/README.md) |
| [0009](0009-web-on-cloudflare-pages-api-behind-tunnel.md) | The web is served by Cloudflare Pages, and the API stays behind a Cloudflare Tunnel | Superseded by 0011, 2026-12-11 | 18 | [Design §11.3](../v2-design.md#113-recommendation-a), as it read before 0011 |
| [0010](0010-market-table-direction-and-ai-dish-photos.md) | The "Market Table" visual direction, with AI-generated dish photos | Accepted, 2026-12-08 and 09; not built yet (plan PRs 13a to 13d) | 14 to 17 | [Design §7.4](../v2-design.md#74-visual-design) |
| [0011](0011-web-on-workers-static-assets-api-behind-tunnel.md) | The web is a Cloudflare Worker with static assets, and the API stays behind a Cloudflare Tunnel | Accepted, 2026-12-11; not built yet (plan PR 21a) | 18, 20 | [Design §11.3](../v2-design.md#113-recommendation-a) |
| [0012](0012-web-deploys-on-every-merge.md) | A merge to `main` deploys the web, and Kane deploys the API | Accepted, 2026-12-11; not built yet (plan PR 21a) | 21 (and 10, for the API) | [Design §11.3](../v2-design.md#113-recommendation-a) |

## Adding a record

Take the next number, name the file `NNNN-short-name.md`, write the five parts, and add a row
here. If Kane's decision already has a log row, put its number in the record and the index's
"Decisions log" column; the log then needs no edit, since its note points here. If it has no row,
state that and the source in both places, and ask the coordinator to obtain the row from Kane.
Do not invent a number or silently treat a missing row as one that exists.

## Left for plan PR 22, not in the plan yet

Plan PR 22 is the last plan section that may touch this folder (`docs/adr/**`) and
`docs/architecture.svg`. Its section in the plan names the README's architecture diagram and the
statement that the dish photos are AI-generated, and none of the items below; whoever briefs
PR 22 adds them to its brief or to the plan:

- `docs/architecture.svg`, the README's diagram, drawn from the diagram on the
  [architecture page](../architecture.md#layers-and-allowed-directions) as it is built then;
- a record for each architectural decision taken in plan PRs 13a to 21b that still holds by
  then, among them the pull-based deploy with image rollback (plan PR 21a), the AI feature's
  server-side checks and spend cap (decision 2, design §9, plan PRs 19 and 20), and the answers to
  the questions still open in design §13.
