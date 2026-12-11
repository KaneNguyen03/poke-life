# 0011. The web is a Cloudflare Worker with static assets, and the API stays behind a Cloudflare Tunnel

- **Status:** Accepted, 2026-12-11. It supersedes [0009](0009-web-on-cloudflare-pages-api-behind-tunnel.md).
- **Source:** [decision 20](../decisions.md), which replaces the "Cloudflare Pages" of
  [decision 18](../decisions.md); the rest of decision 18 stands.

## Context

[0009](0009-web-on-cloudflare-pages-api-behind-tunnel.md) put the web on Cloudflare Pages. On
2026-12-11 Cloudflare's [Pages overview](https://developers.cloudflare.com/pages/) said that new
static sites should start with Workers instead.

## Decision

The web app is served by a Cloudflare Worker with static assets, built and deployed by Workers
Builds. The Worker's own settings are kept in `wrangler.jsonc` in this repository (design §11.3,
"Web"). The API half of 0009 is unchanged: it runs on this host in Docker, reached only through a
Cloudflare Tunnel, with `TRUSTED_PROXY_IPS` holding the tunnel container's address (design §6.1).

## Consequences

- Web and API hostnames stay as in [decision 6](../decisions.md), so the session cookie stays
  same-site ([0003](0003-session-slots-and-refresh-rotation.md)).
- A `workers.dev` address or a Preview URL would be cross-site to the API and could not hold a
  session. `wrangler.jsonc` turns both off.
- Workers Builds' own settings, such as the repository connection, the branches, the commands and
  the build variables, are kept in Cloudflare, not in this repository (design §11.3).
- When the web deploys is [0012](0012-web-deploys-on-every-merge.md).

## Links

- [v2 design](../v2-design.md#113-recommendation-a) §11.2, §11.3, §6.1, §6.2
- [v2 build plan](../v2-plan.md) PR 21a
