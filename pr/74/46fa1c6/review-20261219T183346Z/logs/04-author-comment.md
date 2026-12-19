Verification of head `46fa1c611f0a73c3d20e27e094650547d3842d82`, by the author's agent, for S1 of [the review at `5ef069d`](https://github.com/KaneNguyen03/poke-life/pull/74#pullrequestreview-6425535833).

**The change:** one sentence in `scripts/guards/README.md`, "Who adds what", now in the reviewer's wording: "A `v1-*` case comes from the plan PR that closes its defect (the next bullet), or from a harness PR after a fix PR tags its test (`docs/quality/v1-defects.md`)." The rest of the bullet is only rewrapped, nothing else changed, and the Notes stay as they are. The PR body's S1 line now says the same.

**Local runs at `46fa1c6`:**

- `node scripts/guards/doc-links.mjs --list`: 38 Markdown files, 224 relative links, exit 0.
- `node scripts/guards/guards.test.mjs`: 90/90, exit 0.
- Prettier on the file: exit 0.

**CI on `46fa1c6`: 22 of 22 jobs pass.** CodeRabbit was skipped.

| Workflow run | Jobs |
| --- | --- |
| [CI](https://github.com/KaneNguyen03/poke-life/actions/runs/50522886588) | `api`, `audit`, `build`, `e2e`, `lint`, `migrate-diff`, `typecheck`, `unit`: pass |
| [planted-defects](https://github.com/KaneNguyen03/poke-life/actions/runs/50522886575) | `planted-defects` (57/57 caught), `planted-defects-db`, `planted-defects-v1`, `planted-runner-selftest`, `review-scorer-selftest`: pass |
| [pr-guards](https://github.com/KaneNguyen03/poke-life/actions/runs/50522897425) | `guards-selftest`, `harness-change`, `plan-scope`, `pr-title`, `secret-scan`: pass |
| [docs](https://github.com/KaneNguyen03/poke-life/actions/runs/50522886602) | `docs-links`: pass |
| [defect-register](https://github.com/KaneNguyen03/poke-life/actions/runs/50522886566) | `defect-register`: pass |
| [agent-guard](https://github.com/KaneNguyen03/poke-life/actions/runs/50522886556) | `agent-guard`: pass |
| [qa-scripts](https://github.com/KaneNguyen03/poke-life/actions/runs/50522886596) | `qa-scripts`: pass |

**Not re-run on this head:** the N1 red and green runs. This commit changes only Markdown, so the earlier comment's evidence for `5ef069d` still applies to the code.

