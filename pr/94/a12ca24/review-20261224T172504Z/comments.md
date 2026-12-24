## Comment 8040010616 at 2026-12-24T16:47:54Z

https://github.com/KaneNguyen03/poke-life/pull/94#issuecomment-8040010616

Verification of head `9d318a36`: the fix round for the review's S1 and N1. Logs: [qa-logs `pr/94/9d318a3/fix-20261224T164707Z`](https://github.com/KaneNguyen03/poke-life/tree/84ff68cb12634878e9558dc3cf4bc4d366bde5c3/pr/94/9d318a3/fix-20261224T164707Z) (`summary.md` first). No `ANTHROPIC_*` variable was set in any command.

**S1 reproduced first** at `71d13066`, with the seed only. I applied the review's own `break.diff` for each break to `repair.ts`, one at a time:
- b14 (kcal − 1 when the base and every protein are at 3): `Tests  6 passed (6)`, exit 0.
- b15 (kcal − 1 on seven-item bowls): `Tests  6 passed (6)`, exit 0.

**The way: examples, with the seed kept.** The title promises the same result on every run. An unseeded property would draw new bowls each run, so under a real break it would go red on some runs and not others. That is the kind of flake this pull request removes, and a planted case could not rely on it. So each kind the seed lacks gets one example:

```ts
  it('repairs the base and the protein up to 3 portions each', () => {
    expect(repairBowl(three, threeBowl(1, 1), 620)).toMatchObject({
      items: threeBowl(3, 3),
      kcal: 620,
      repaired: true,
    });
  });

  it('repairs a bowl of seven items', () => {
    const extras = [
      ingredient('tuna', 'PROTEIN', 100),
      ingredient('mayo', 'SAUCE', 30),
      ingredient('nori', 'TOPPING', 10),
    ];
    const seven = (rice: number, salmon: number) => [
      ...bowl(rice, salmon),
      ...extras.map(({ id }) => ({ ingredientId: id, portions: 1 })),
    ];
    expect(repairBowl([...catalog, ...extras], seven(1, 1), 1085)).toMatchObject({
      items: seven(2, 2),
      kcal: 1085,
      repaired: true,
    });
  });
```

`three` and its bowl builder move to module scope, beside `catalog` and `bowl`. The builder is renamed `portions` → `threeBowl` so that it does not shadow the property's `portions`. In each example only one variant is closest within the tolerance. 620 is reached only by (3, 3). 1085 is reached exactly by rice 2, salmon 2, tuna 1; the next closest is 1105.

**Red, then green:**

| Break applied to `repair.ts`              | Result                                                                                                                           |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| b14                                       | `× repairs the base and the protein up to 3 portions each`, `- "kcal": 620` / `+ "kcal": 619` at `:75:53`, `1 failed \| 7 passed`, exit 1 |
| b15                                       | `× repairs a bowl of seven items`, `- "kcal": 1085` / `+ "kcal": 1084` at `:92:68`, `1 failed \| 7 passed`, exit 1                 |
| none (each break reverted, `git status` empty) | `Tests  8 passed (8)`, exit 0                                                                                                     |

**N1** is in `## Tradeoffs`: a fast-check update that changes generation redraws the 500 bowls, and 1.47 % of seeds count 50 or less, so the threshold can fail on such an update too. **N2** goes to the harness list. **N3** is not taken: `main` has the same nulls.

**At the head:**
- The file 100 times, each run its own process: 0 red. The count was 60 in every run. A copy of the file with one line before the last `expect` appended `repaired` to a file.
- `npm test -w @poke-life/domain` exit 0 (206 passed). `npm run lint` exit 0. `npm run typecheck` exit 0.
- `pr-title` ok. `plan-scope` `Route: fix between plan PRs. 1 changed.` `harness-change` `No harness files changed.`
- gitleaks: no leaks.


## Comment 8040354634 at 2026-12-24T17:01:07Z

https://github.com/KaneNguyen03/poke-life/pull/94#issuecomment-8040354634

@coderabbitai review

