# 0009. The web is served by Cloudflare Pages, and the API stays behind a Cloudflare Tunnel

- **Status:** Accepted, 2026-12-04, by Kane. It replaces the web half of design §11.3, which still
  says Vercel: the design change is still to be made, and the decisions log has no row for it yet.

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
- Still to change: design §11.2 and §11.3 (the "Web" row and bullet, step 6 of the DNS move), and
  plan PR 21a, whose "May touch" list names `apps/web/vercel.json`.

## Links

- [v2 design](../v2-design.md#113-recommendation-a) §11.3, §6.1, §6.2
- [v2 build plan](../v2-plan.md#pr-21a--choredeploy-release-image-production-compose-with-tunnel-deploy-with-rollback) PR 21a
