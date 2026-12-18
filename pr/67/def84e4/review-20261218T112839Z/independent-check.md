# Independent read-only checks for the re-review at def84e4

One attempt to refute the draft S1 (the --tunnel gap) and one completeness critic over the delta. Paths are relative to the repository or the review folder.

## Refutation of S1: holds - Should-fix 

corrections: The finding holds, but four citations need fixing.

1. The account-free and download claims are cited to the wrong code path. tunnel/quick-start.ts is the separate `wrangler tunnel quick-start` command, and `wrangler dev --tunnel` does not run it. Cite the dev path instead:
   - tunnel/dev.ts (saved as src/wrangler-4.170.0-tunnel-dev.ts): the tunnel is a Quick Tunnel when `tunnelConfig?.name === undefined`. `resolveNamedTunnel`, which needs `accountId`, runs only for a named tunnel. `startTunnel` gets `token: undefined`.
   - workers-utils/src/tunnel.ts at wrangler@4.170.0, `startTunnel` L264-301: with no token it runs `cloudflared tunnel --no-autoupdate --url <origin>`. It calls `spawnCloudflared` without `confirmDownload`.
   - workers-utils/src/cloudflared.ts at the same tag, L663-666: `(await options?.confirmDownload?.(...)) ?? true`. So the dev path downloads cloudflared from GitHub releases without asking. (quick-start does pass `confirm`.)
   - Keep the quick-start comment only as Cloudflare's general description of Quick Tunnels.

2. Plan 21a's sentence is at docs/v2-plan.md:665. agent-pipeline.md:217 is correct.

3. The keypress paths need two changes:
   - Add: `[t]` registers only in an interactive session (start-dev.ts: `isInteractive() && !isNonInteractiveTurborepo() && args.showInteractiveDevSession !== false`). An agent's Bash tool has no TTY, so a keypress needs a terminal the agent drives.
   - Add: the same hotkeys include `[l]`, which switches the session into remote mode (dev/hotkeys.ts). So "never with --remote" can also be bypassed by a keypress. It is blocked only by `forceLocal` or an open tunnel.
   - `--show-interactive-dev-session` is a real boolean in 4.170.0 dev args. `=false` turns off both `[t]` and `[l]`.

4. Add as supporting evidence: PR #16's guard refuses both `wrangler` and `cloudflared` as deploy tools (pr16-guard.mjs:265-268), with the reason "Agents never deploy or publish" (:358-359). The allowance would let `wrangler dev` start a cloudflared tunnel, which the guard refuses when cloudflared is run directly.

5. Lead the suggested fix with an allowlist: only the exact form 21a needs, for example `npx --no-install wrangler dev` with port/IP flags and `--show-interactive-dev-session=false`. A list of refused flags would have to cover `--tunnel`, `--tunnel=true`, `--tunnel-name`, `--tunnel-allowed-mail`, `-r` and `--remote=...`, which is easy to get wrong.

reasoning: I checked each claim against the saved sources and, where needed, read the wrangler@4.170.0 source on GitHub with read-only GET calls.

**`--tunnel` exists in 4.170.0 and is local-only.** It is in `devArgs` as a boolean, next to `--tunnel-name` and `--tunnel-allowed-mail`. `validateDevArgs` refuses it only together with `--remote`, with the message "Tunnels expose your local dev server to the internet, which is only applicable in local mode". start-dev.ts starts the tunnel whenever `args.tunnel` is set. Cloudflare's commands page lists `--tunnel` for `wrangler dev`.

**A Quick Tunnel needs no account.** In the dev path, `resolveNamedTunnel` (which needs `accountId`) runs only for a named tunnel. A Quick Tunnel runs plain `cloudflared tunnel --url`, and cloudflared is downloaded without a prompt. The claim holds, but the draft cites the wrong file for it (the quick-start command).

**The item's wording leaves it allowed.** It reads "`npx --no-install wrangler dev` run locally, never with `--remote`", with no Cloudflare credentials. A Quick Tunnel needs no credentials, and Wrangler itself calls `--tunnel` local mode. So a builder reading Wrangler's own terms would let it through.

**Nothing else forbids it.** I found no ban in AGENTS.md ("never deploy" — a tunnel is not a deploy), v2-design.md, architecture.md, decisions.md or agent-pipeline.md. Plan 21a's live check runs with "cloudflared disabled", but that covers only that check, not the guard. The only explicit refusal is PR #16's current guard, which blocks all `wrangler` and `cloudflared`. #67's item is what tells #16's builder to open `wrangler dev`.

**`--show-interactive-dev-session` is a real flag** in 4.170.0. dev.ts and start-dev.ts use it to turn off hotkeys.

**Refutation attempts that failed:**
- "Run locally" could be read as excluding tunnels, but Wrangler's own wording points the other way, and the item names `--remote` as the only exclusion.
- The keypress path is weaker than the draft says (the Bash tool has no TTY). But the `--tunnel` flag alone is enough, and `[l]` adds a second keypress bypass of "never with --remote".
- The real-world harm is small: a temporary public URL to a dev server of static assets, plus a cloudflared binary download nobody approved.

**Severity:** this meets the bar as a plan a builder would follow into a defect. A guard built to the item would let through, via wrangler, what the same guard refuses when cloudflared is named directly ("never deploy or publish"), and an agent could expose its local dev server to the internet with no credentials. Production, the repository and secrets are not at risk, so this is Should-fix, not Blocker.

Not checked: running `wrangler dev --tunnel` itself (read-only, no installs), and the `forceLocal`-to-`--local` mapping.

## Completeness critic

- [Note] docs/v2-design.md:3: The delta adds a third item to design §13 "Still open" (Photo hosts, :787), but the document's opening line still says "Section 13 lists Kane's decisions and the two questions still open." That count is now wrong.
  evidence: v2-design.md:3 says "the two questions still open". §13 "Still open" (:783-787) now has items 1 (AI key), 2 (old frontend) and 3 (Photo hosts, added by 8b59a67). The other pointers to §13 (docs/decisions.md:32, docs/adr/README.md:54, docs/README.md:51) give no count, so line 3 is the only stale one. Fix: change "two" to "three", or drop the number.

- [Note] docs/v2-plan.md:659: The rewritten Wrangler-pin bullet still says "A later version comes as a dependency update whose review re-reads those four places at the new tag." Nothing in the repository makes that happen. renovate.json puts any Wrangler minor or patch bump into the weekly catch-all group, so the bump arrives inside a mixed group PR, and nothing that reviewer reads names the four places. The author deferred the Renovate rule only in the PR body ("Still open: a Renovate rule that keeps wrangler out of the weekly group (renovate.json, not changed here)"). No plan section and no debt-register row carries it, so once 21a merges, nothing tells anyone to make the re-read.
  evidence: renovate.json:10-14 says {"matchUpdateTypes": ["minor", "patch"], "groupName": "minor and patch updates"}, and no rule matches wrangler. 21a's May touch (v2-plan.md:653) and Scope do not include renovate.json. grep finds 'renovate' only at v2-plan.md:104 (PR 1's file list) and v2-design.md:79 ("Renovate opens grouped weekly updates"), and in no architecture.md debt row. The prior review's N8 raised the same gap. Fix: record it where a later reader will see it (a debt row naming renovate.json, or a line in 21a), or soften the sentence.

- [Note] docs/process/agent-pipeline.md:217: The guard item, and 21a's matching sentence at v2-plan.md:665, let `npx --no-install wrangler dev` through "run locally, never with `--remote`". At Wrangler 4.170.0, `--remote` has a short alias `-r`. A guard written to that sentence that refuses only the literal `--remote` would let `wrangler dev -r` through. This is separate from the `--tunnel` gap already listed. Without credentials, `-r` fails at login, so today's risk is low. But the item names a flag rather than the mode, and the same wording problem is behind the `--tunnel` gap.
  evidence: src/wrangler-4.170.0-dev-args.ts:172-173 has `remote: { alias: "r", ...}`. Next to it are `local: { alias: "l" }` at :179-181 and the tunnel flags at :222-234. The item's wording is "`npx --no-install wrangler dev` run locally, never with `--remote`", and v2-plan.md:665 says "run locally and never with `--remote`". Fix, together with (a): allow only the flags 21a needs, or say that `-r`/`--remote=…` count as `--remote`.

