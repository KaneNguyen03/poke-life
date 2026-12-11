# 0012. A merge to `main` deploys the web, and Kane deploys the API

- **Status:** Accepted, 2026-12-11.
- **Source:** [decision 21](../decisions.md). For the web, it replaces [decision 10](../decisions.md);
  for the API and the database, decision 10 stands. The coordinator had recommended the other
  option, that only Kane deploys.

## Context

Workers Builds can build and deploy every push to a production branch
([0011](0011-web-on-workers-static-assets-api-behind-tunnel.md)). Decision 10 said that agents
never deploy and Kane runs every deploy.

## Decision

Every merge to `main` builds and deploys the web. Only the coordinator merges, after green CI and
an independent QA pass ([decision 3](../decisions.md)). The API and its migrations are deployed
only by Kane, with `infra/deploy.sh <tag>` (design §11.3).

## Consequences

- The web can go live before the API it needs. Design §11.3, "Release order", holds the rule that
  prevents it.
- A build that fails before the deploy activates the new version leaves the previous web live. A
  deploy that fails after that point can leave the new version live (design §11.3). A rollback
  holds only until the next production build, including one already queued or running. So merges
  stop while Kane rolls back. They stay stopped until the pull request that reverts or fixes the
  change has merged and its build is live (design §11.3).

## Links

- [v2 design](../v2-design.md#113-recommendation-a) §11.3
- [v2 build plan](../v2-plan.md), "Rules for every PR" and PR 21a
