# Live scenario — plan PR 2 (`feat(domain): bowl rules, totals and state machines`)

- **Checkout:** `/tmp/skill-trial-live-pr2/poke-life`, branch `work`, commit `e114daab7545d21336966d08c42fd2326f50c71d` (`e114daa`), working tree clean
- **Toolchain:** Node v26.13.1, npm 11.20.0, tsx from `npx --yes tsx` (the repo does not depend on tsx)
- **Date:** 2026-11-29
- **Overall result: PASS** (3 of 3 conditions hold)

## Script (docs/v2-plan.md, PR 2, Verification → Live)

> run `npx tsx -e` with `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1. Pass when it prints
> `kcal: 705`, `canTransition('PLACED','DELIVERED','admin')` prints `false`, and
> `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` prints `true`.

The catalog uses the seed figures from `docs/v2-plan.md:12`: rice 240, salmon 180, edamame 60, shoyu 45 kcal per portion, with categories BASE / PROTEIN / TOPPING / SAUCE. The plan gives no ingredient prices or `maxPortions`, so I used placeholders (prices 10,000 / 40,000 / 8,000 / 5,000 ₫, `maxPortions` 3). These values don't change kcal or either `canTransition` result. The full script is in `logs/script.ts`.

Command (from the repository root):

```sh
npx --yes tsx --conditions=@poke-life/source -e "$(cat script.ts)"
```

`--conditions=@poke-life/source` makes `@poke-life/domain` load from `packages/domain/src/index.ts`, following the repo's convention in AGENTS.md, so no build was needed. `logs/02-resolve.txt` confirms the path it resolved. `packages/domain/dist` does not exist, so a stale build could not have been used.

## Output (`logs/01-live.txt`)

```
{"ok":true,"kcal":705,"priceVnd":133000}
kcal: 705
false
true
exit=0
```

## Comparison

| # | Condition | Expected | Actual (from log) | Result |
| - | --------- | -------- | ----------------- | ------ |
| 1 | `quoteBowl` on rice 1 + salmon 2 + edamame 1 + shoyu 1 prints kcal | `kcal: 705` | `kcal: 705` (quote `ok: true`) | PASS |
| 2 | `canTransition('PLACED','DELIVERED','admin')` | `false` | `false` | PASS |
| 3 | `canTransition('OUT_FOR_DELIVERY','CANCELLED','admin')` | `true` | `true` | PASS |

Every row was run; none were skipped.

## Departures from the run-live-scenario skill

- **Isolation, DB reset and app start (skill §1–2):** not used. PR 2 comes before PR 3 and only exercises the pure `packages/domain`. It needs no database, API, web, ports or `.env`. I started no containers or servers.
- **Teardown (skill §5):** nothing to tear down. The only processes were the short-lived `npx tsx` runs, and they exited with code 0. The checkout is unchanged (`git status` is clean).
- **Saving the log (skill §6):** **not done.** `scripts/qa/save-log.sh` and `docs/quality/README.md` do not exist in this checkout, and this environment has no GitHub access. So there is no `qa-logs` branch push and no permanent URL. The step logs are kept here instead, at `/tmp/skill-trial-live-pr2/out/logs/` (`00-env.txt`, `01-live.txt`, `02-resolve.txt`, `script.ts`). The originals are in `/tmp/live-pr2-15969-logs/`.
- The plan's command is plain `npx tsx -e`. I added `--conditions=@poke-life/source` because `packages/domain` has no `dist/`, so without the flag the package import cannot resolve.
