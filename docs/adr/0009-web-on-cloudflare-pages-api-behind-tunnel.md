# 0009. The web is served by Cloudflare Pages, and the API stays behind a Cloudflare Tunnel

- **Status:** Superseded by [0011](0011-web-on-workers-static-assets-api-behind-tunnel.md) on
  2026-12-11 (decision 20). Accepted 2026-12-04, when it replaced the web half of design §11.3.
- **Source:** [decision 18](../decisions.md), Kane's decision of 4 December 2026, which he
  confirmed for the log on 11 December.

## Context

Design §11.3 chose option A: the API, Postgres and `cloudflared` on this host, the web on Vercel
Hobby. The API hostname already needs the `kanenguyen.com` zone on Cloudflare, because a tunnel
hostname on the free plan needs the whole zone there (design §11.3, "DNS move").

## Decision

The web app is served by Cloudflare Pages. The API half of §11.3 is unchanged: it runs on this
host in Docker, reached only through a Cloudflare Tunnel, with `TRUSTED_PROXY_IPS` holding the
tunnel container's address (design §6.1).

## Consequences

- Web and API hostnames stay as in [decision 6](../decisions.md), so the session cookie stays
  same-site ([0003](0003-session-slots-and-refresh-rotation.md)).
- A preview deployment on a Pages address would be cross-site to the API and could not hold a
  session: the reason §11.3 gave for turning Vercel previews off applies here too.
- The files that said the old hosting were changed with decision 18's row: design §11.2 and
  §11.3, plan PR 21a and its entry in `docs/process/plan-scope.json`.

  Step 2 of the DNS move (the portfolio's records on Vercel) and open question 2 in §13 (the old
  frontend's Vercel project) are about other sites, and stay.

## Links

- [v2 design](../v2-design.md#113-recommendation-a) §11.3, §6.1, §6.2
- [v2 build plan](../v2-plan.md) PR 21a
