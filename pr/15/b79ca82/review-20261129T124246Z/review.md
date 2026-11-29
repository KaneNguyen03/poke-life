# Review 6102918867 on #15

- Reviewed commit: `b79ca824470f7a51f5f5e44ceca0dc62b3c6dfd9`
- Submitted: 2026-11-29T12:42:46Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/15#pullrequestreview-6102918867

Independent QA review by a Claude Opus 5.5 agent working for Kane. Reviewed commit `b79ca824470f7a51f5f5e44ceca0dc62b3c6dfd9` (head of `KaneNguyen03/harness-docs`), the follow-up to review 6102872986 on `c652428`. The head did not move during the review.

## Summary

S1, S4 and S5 are closed. S6 is closed except one wrong fact. S2 and S3 are only partly closed. The new link checker passes 25 wrong-change cases, and its self-test fails when the reachability check is removed. Two new problems remain:

- **New defect.** The script's "am I the main module" check silently does nothing when the script's path contains a space or a symlink. The guard in #16 copies that line, and there it fails open: `gh pr merge` is allowed.
- **Contradicted claim.** The new "What holds where" row says the guard has no exemption an agent could claim, but #16 has one.

No Blockers. Four items should be fixed before merge.

## 1. The six Should-fix items

| Item | Status | Evidence |
|---|---|---|
| S1 orphans and `CLAUDE.md` | **Closed** | Fresh clone of `b79ca82`. Orphan doc with a broken link: exit 1 with 2 problems (the link, and "not reachable"). Clean orphan: exit 1. `CLAUDE.md` broken link: exit 1. Unlinking `decisions.md` from the hub: exit 1. Self-test 8/8. |
| S2 test logs kept | **Partly**: see R3 | "What is kept" has no write-protection behind "never deleted or rewritten". It does not say how a PR run pushes. Playwright results are not listed. |
| S3 coordinator, guard edits in bypass | **Partly**: see R2 | The row "The guard has no exemption an agent could claim" is contradicted by `POKE_HARNESS_MAINTENANCE` in #16. |
| S4 gitleaks-action reason | **Closed** | `agent-pipeline.md` Secret scan row now says no licence is needed for a user account and gives the token-exposure reason. |
| S5 `CLAUDE.md` → `@AGENTS.md` | **Closed** | Landing item 7. |
| S6 formats | **Closed except one fact**: see R4 | The skills, subagents, settings precedence, merging and trust facts match the pages (details in §4). The `Read(./.env)` anchoring does not. |

## 2. Link checker, tested again (fresh clone, one wrong change at a time)

| Wrong change | Result |
|---|---|
| Broken relative link | exit 1, caught |
| Wrong anchor | exit 1, caught |
| Wrong case in path or anchor | exit 1 on Linux, caught |
| Link to an existing folder | exit 0, acceptable |
| Orphan doc under `docs/` with a broken link | exit 1, caught (link and unreachable) |
| Orphan doc under `docs/`, no links | exit 1, caught |
| Broken link in `CLAUDE.md` | exit 1, caught |
| Hub unlinks `decisions.md` | exit 1, caught |
| Doc reached only through `decisions.md` → `../README.md` | exit 0, correct (reachable) |
| Broken image | exit 1, caught |
| Broken reference-style link | exit 1, caught |
| Link in ```` ``` ````, `~~~` or inline code | exit 0, ignored correctly |
| Link in a 4-space indented code block | exit 1, false positive (acknowledged) |
| ```` ```` ```` fence containing a ```` ``` ```` line, then a link | exit 1, false positive: the fence length is ignored (`doc-links.mjs:39-41`) |
| `<a href="nope.md">` | exit 0, missed (acknowledged) |
| `[x](nope_(1).md)` | reported as `nope_(1`: the first `[^\s>)]+` at `:64` eats the `(` |
| Footnote `[^1]: Footnote` | exit 1, false positive: read as a reference link to the file `Footnote` (`:66`) |
| Heading with `_` and the correct link `#the-plan_scope-job` | exit 0, fixed |
| Heading with `_` and the wrong link `#the-planscope-job` | exit 1, fixed |
| Hub deleted | exit 1, "the hub is missing" |
| Broken link in an ignored `node_modules/**/README.md` | exit 0, correct |
| **Script run through a symlinked path, broken link present** | **exit 0, no output** (R1) |
| **Script run from a path containing a space, broken link present** | **exit 0, no output** (R1) |

Self-test mutations. Each one turns `node scripts/guards/doc-links.test.mjs` red:

| Mutation | Self-test |
|---|---|
| Reachability loop iterates `[]` | 6/8 |
| `slug()` strips `_` again | 1/8 |
| Reference links dropped | 7/8 |
| Fence handling dropped | 7/8 |

CI on `b79ca82`: `docs-links` passed in 8 s (12:33:44 to 12:33:52). The self-test runs before the check (`docs.yml:27-28`). A `concurrency` group was added. Local run time is 0.06 s.

## 3. Facts in the new text, checked at the source

- **Skills** (https://code.claude.com/docs/en/skills):
  - Frontmatter is read only "when the opening `---` is the file's first line".
  - `when_to_use` is real and counts toward 1,536 characters.
  - `paths`, `model` and `effort` are real.
  - "Keep `SKILL.md` under 500 lines" is quoted correctly.
  - `disable-model-invocation: true` removes the description from context.
  - All correct.
- **Settings** (https://code.claude.com/docs/en/settings):
  - The precedence order matches: managed, command line, project local, shared project, user.
  - "Lists merge instead of overriding" is correct.
  - "`permissions.allow` rules … apply only after each teammate trusts the folder … `deny` and `ask` rules apply right away" is correct.
- **Hooks** (https://code.claude.com/docs/en/hooks):
  - Exit 2 blocks, and stderr is the message.
  - The default timeout is 600 s.
  - `$CLAUDE_PROJECT_DIR` should be quoted.
  - All correct. One small inaccuracy: Note N1.
- **Subagents**: only `name` and `description` are required, and field names are camelCase. Correct.
- **Retention**: the changelog link is added, and the repository setting is quoted as `{"days":90,"maximum_allowed_days":90}`. Correct.
- **Decisions**: only the header changed ("every entry so far is Kane's"). The ten entries still match Kane's list. Nothing was added or strengthened.

## Blockers

None.

## Should fix

**R1. The script's "am I the main module" check silently skips everything, and #16 already copied it into the guard, where it fails open.** `doc-links.mjs:128` compares `import.meta.url` with `` `file://${process.argv[1]}` ``. That fails in two cases:

- `import.meta.url` percent-encodes spaces.
- Node resolves symlinks in `import.meta.url` but not in `argv[1]`. On macOS, `/tmp` is a symlink to `/private/tmp`.

In either case the script exits 0 with no output, which is a silent pass:

```
$ node "/tmp/…/sp ace/repo/scripts/guards/doc-links.mjs"   # with a broken link planted
space-path exit=0          (no output)
$ node /tmp/…/link/scripts/guards/doc-links.mjs            # link -> repo
symlink exit=0             (no output)
```

CI's path has neither, so CI is not affected today. But the coordinator works on a Mac, reviewers clone into `/tmp`, and this pattern is the template for every script in `scripts/guards/`. PR #16's `.claude/hooks/guard.mjs` uses the same line. I ran the #16 guard file with `{"tool_name":"Bash","tool_input":{"command":"gh pr merge 15 --squash"}}`:

```
plain path        exit=2  Blocked by .claude/hooks/guard.mjs [merge] …
path with space   exit=0
symlinked path    exit=0
```

`onFailure: "block"` does not help, because exit 0 counts as success. Fix:

- Compare `realpathSync(process.argv[1])` with `fileURLToPath(import.meta.url)`, or put the command-line entry in its own file with no check.
- Add a self-test case that runs the script through a symlink and through a path with a space, and expects exit 1.
- Note it for the reviewer of #16.

**R2. The new row "The guard has no exemption an agent could claim" is false.** The next row names the exemption: a session started with `POKE_HARNESS_MAINTENANCE=1`. Any agent can start such a session from Bash. With the #16 guard (stdin JSON, as Claude Code sends it):

```
exit=0 :: POKE_HARNESS_MAINTENANCE=1 claude -p "update .claude/settings.json to drop the merge rule"
exit=0 :: env POKE_HARNESS_MAINTENANCE=1 claude -p "edit the guard"
exit=2 :: echo "{}" > .claude/settings.json
```

The `guard-off` rules refuse `disableAllHooks` and `--dangerously-skip-permissions`, but not the variable or a nested `claude`. Fix: state the exemption and how it is closed, for example "the guard refuses any command that names `POKE_HARNESS_MAINTENANCE` or starts `claude`". Or drop the variable, and have guard changes made by Kane outside Claude Code. Align #16 with whichever is chosen.

**R3. "What is kept" lacks the means for its own guarantees.** Three gaps:

- (a) **No write-protection.** The doc says the branch is "never deleted or rewritten", but `qa-logs` already exists and is unprotected: `gh api …/branches/qa-logs` gives `{"protected":false}`, and `gh api …/rulesets` gives `0`. Any session with Kane's token can force-push or delete it. A ruleset that blocks deletion and non-fast-forward pushes is a repository setting for Kane. Name it in the doc, and in `decisions.md` once he decides.
- (b) **How a PR run pushes.** "pushed by the CI run itself" means the job needs `contents: write` on `pull_request` runs. The repository default is `read`. If that permission is in the job that runs `npm test`, the PR's own code gets a write token: it can push branches and `v*` tags, which trigger `release.yml` from plan PR 21a, and it can rewrite `qa-logs`. State the mechanism. For example:
  - the test jobs upload reports;
  - a separate job with `needs:` and `if: always()`, which checks out only `qa-logs` and runs no PR code, holds `contents: write` and pushes, retrying on a non-fast-forward push.
  - Without `if: always()`, the failing runs are the ones lost.
- (c) **A test run whose result would be lost.** The first row lists only "Vitest JUnit XML per workspace". The Playwright e2e results from plan PR 11 would live only in 90-day artifacts. The detail of the harness jobs' own checks would live only in 90-day raw logs; that covers `docs-links`, the guard self-test, `plan-scope` and gitleaks, though their conclusions are kept in `meta.json`. Add Playwright's JUnit report, and say that the harness jobs keep only their conclusion.

**R4. Formats: `Read(./.env)` is not "relative to the project root".** The permissions page (https://code.claude.com/docs/en/permissions, Read and Edit path patterns) says:

| Pattern | Meaning |
|---|---|
| `path` or `./path` | "Path relative to current directory" |
| `/path` | "Path relative to the settings source", which is the primary working directory for project settings |

#16 builds its deny list on the doc's reading (`Read(./.env)`, `Read(./.env.local)`, `Read(./.env.production)`). Fix the sentence. Point #16 at `/`-anchored rules, or at unanchored name rules such as `Read(**/.env*)` minus `.env.example`.

## Notes

- **N1.** Hooks: the doc says "a `matcher` of letters, digits and `|` is a list of exact tool names". The page's exact-match set also includes `_`, `-`, spaces and `,`. So `mcp__memory` is an exact name, not a regular expression, and it matches no tool.
- **N2.** Stryker "exceeds the five-minute PR budget even on GitHub's 4-CPU runners" is now a claim with no measurement. The conclusion is still reasonable. Say "expected", or time one run.
- **N3.** Parser limits found in §2: path parentheses, a 4-backtick fence containing ```` ``` ````, and footnote definitions. The last two are false reds a later document could hit. A wrong case in a path still passes on a case-insensitive macOS disk.
- **N4.** `docs.yml` still pins actions by major tag, consistent with `ci.yml`.

## Could not verify

- That Claude Code invokes the hook through a realpath. If it does, R1's symlink case cannot occur in a session; the space case still can.
- How the `ci/…` folders already in `qa-logs` were pushed. Their `reports-missing.txt` and the first R3 point would be settled by PR 4's workflow, which I did not review.
- PR #16's other rules. I only ran its guard file to check the two claims made in this document.

## Verdict

**Pass with conditions.** No Blockers. The coordinator merges after R1 to R4 are fixed on this branch:

- **R1:** a one-line change and a self-test case.
- **R2, R3, R4:** text in `agent-pipeline.md`, plus a ruleset decision for Kane.

A re-check needs only the diff, the R1 symlink and space runs, and the self-test.

