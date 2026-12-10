# 0010. The "Market Table" visual direction, with AI-generated dish photos

- **Status:** Accepted, 8 and 9 December 2026: four picks by Kane,
  [decisions 14 to 17](../decisions.md); specified in design §7.4 by #54. Nothing of it is built
  on `main` yet (plan PRs 13a to 13d).

## Context

Until #54 the plan had no visual design pull request and the design no section on how the web app
looks, so each screen took whatever look its pull request gave it. Three visual directions were
shown to Kane as mockup sheets.

## Decision

Kane made four picks: the visual work comes right after plan PR 13 (decision 14), the dish photos
are AI-generated (decision 15), shot from above on a light stone surface (decision 16), and the
direction is Direction 1, "Market Table" (decision 17). Everything else comes from the design brief
and the reference, as [design §7.4](../v2-design.md#74-visual-design) records: the colour, type,
space and motion tokens, the self-hosted Fraunces and Be Vietnam Pro fonts, a photo for every
product, and the statement that the photos are AI-generated. §7.4 is the specification; where the
[Market Table reference](../design/market-table/README.md) differs, §7.4 wins.

## Consequences

- The track is plan PRs 13a to 13d (tokens, fonts and base components; photos and drawings; two
  restyles). Plan PRs 14, 15, 16 and 18 wait for 13c and 13d, so the admin and chat screens are
  built on the design system, not restyled later.
- Only colour pairs with a measured ratio in §7.4.3 may be used together, and plan PR 13a turns
  that table into a unit test over `theme.css`.
- The ten dish photos are to be WebP files the web app serves from
  `apps/web/public/images/products/` ([§7.4.7](../v2-design.md#747-photos)). Plan PR 13b adds them
  with a footer and a "Credits" section in the README that say they are AI-generated, as §7.4.7
  does; plan PR 22 keeps that statement in the README.
- The ingredient drawings are inline SVG in one component, taken from the reference's
  [`drawings.svg`](../design/market-table/drawings.svg), with no icon package, image file or sprite
  fetched over the network (§7.4.8). The icons are SVG drawn in this repository, most of them from
  the same file (§7.4.6).
- The design adds no runtime dependency, and plan PRs 13a to 13d add no package at all
  ([§7.4.10](../v2-design.md#7410-dependencies)).

## Links

- [v2 design](../v2-design.md#74-visual-design) §7.4
- [Market Table reference](../design/market-table/README.md): `tokens.css`, `drawings.svg` and the
  screenshots
- [v2 build plan](../v2-plan.md) PRs 13a to 13d and 22
- [Decisions log](../decisions.md), entries 14 to 17
- Pull request #54
