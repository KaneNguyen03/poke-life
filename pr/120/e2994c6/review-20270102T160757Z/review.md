# Review 6590949730 on #120

- Reviewed commit: `e2994c6fee29add0f69886ed27c402fdb8c4641b`
- Submitted: 2027-01-02T16:07:57Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/120#pullrequestreview-6590949730

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit e2994c6fee29add0f69886ed27c402fdb8c4641b, run in a scratch clone on codebox.

Pass. The one condition of review 6590861148 is met, and each new sentence of the page is true for this host. New since that review is one commit, `docs/runbook.md`, 22 lines added and 12 removed; the rest of the change is as reviewed there.

Logs: https://github.com/KaneNguyen03/poke-life/tree/028674e8f0d04f73a0cfe7fbe137c3e070107be6/pr/120/e2994c6/review-20270102T160653Z

## What I ran

| Check | Result |
| --- | --- |
| Scope | three documents; `plan-scope`, `pr-title`, `harness-change` and `doc-links` exit 0; the merge with `main` is the head's own tree, `3feb46b0` |
| Secrets | `gitleaks git` over `origin/main..HEAD`: 2 commits, no leaks |
| CI on this head | 25 pass; `publish`, `review-verdict` and CodeRabbit skipped |
| The new check of 2.8, against a server on loopback | closed port: `curl: (7)`, no number; 503 and 403: `curl: (22)`, no number; a page without the word: `0`; with it: `1`; an empty page: `0`; a redirect: `0` |
| Body and comment | 40 lines; I found no untrue sentence in either |

## The findings of the last review

- **S1, closed.** The host has `IPTABLES_RESTORE_NOFLUSH=yes` and its saved file names no Docker chain, as the page now says. `sudo systemctl restart poke-life-metadata` touches no container: Docker only wants that unit, so restarting the unit does not restart Docker. No other line of the page restarts Docker; every other `systemctl` line is about this project's own units.
- **N1, closed.** No service of `infra/compose.prod.yml` or `infra/compose.dev.yml` sets `network_mode`.
- **N2, closed.** See the table for what the line prints.
- **N3, said as a limit.** True: `WantedBy=` does not hold Docker back, and a unit whose start line fails is shown as `failed`.
- **N4: the author is right.** Git here has `gh auth git-credential` as its helper for github.com, set for the user, so a fresh clone has it too. The login has the scopes `repo` and `workflow`, may push to this repository, and no ruleset stands in the way. The page names the dry run as what was tried, so it promises no more than that. I pushed nothing and did not repeat the dry run.
- **N5, closed.** Section 6 changes `POSTGRES_PASSWORD` in the database first, then in the file, as the pointer needs.
- **N6** stays, on the coordinator's word.
- **The GitHub app (2.8, item 1).** True by both pages: Cloudflare's says access to one repository is removed under **Repository access**, and that uninstalling revokes access "to all repositories from that GitHub account"; GitHub's gives **Settings > Applications > Configure** and the list to select from.

**CodeRabbit** has not reviewed this head in full: its limit was reached. Of this head it said three things. The redirect is true, and a limit (N1 below). The unit that fails at a boot is accepted and written on the page. Its warning asks the body to name that limit among the debts; the page says it, so I raise nothing.

## Blockers

None.

## Should fix

None.

## Notes

- **N1, a limit.** `docs/runbook.md:357`: a redirect prints `0` without the page being read. Nothing in `wrangler.jsonc` redirects that address. If something did, step 5 would show it first, as a redirect would not carry the two headers it looks for. I see no other case that misleads, beyond the short browser name that the last review left unverified.
- **N2.** `docs/v2-design.md:750` still says Kane installs the app "for this repository alone", while the runbook now leaves other repositories selected. True words: "gives Cloudflare's GitHub app this repository, and no other for this project". Kane follows the runbook, so nothing breaks.

## Not verified

- The rule in a real packet path, at a boot or over a Docker restart.
- A real push of a tag.
- Any screen at GitHub, Cloudflare, Sentry or Anthropic, and whether the app is already installed on Kane's account.
- Whether Node 26 installs in Workers Builds.

```json
{
  "verdict": "pass",
  "commit": "e2994c6fee29add0f69886ed27c402fdb8c4641b",
  "findings": [
    { "id": "N1", "severity": "note", "title": "Limit: the check for Cloudflare's script prints 0 on a redirect", "evidence": [{ "file": "docs/runbook.md", "line": 357 }] },
    { "id": "N2", "severity": "note", "title": "The design still says the GitHub app is installed for this repository alone", "evidence": [{ "file": "docs/v2-design.md", "line": 750 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "three documents, all named under Scope; plan-scope exits 0 with no route needed" },
    "tests_added": { "result": "n/a", "reason": "the pull request changes no code" },
    "failing_first": { "result": "n/a", "reason": "no test was added" },
    "no_comments": { "result": "pass", "reason": "no code file is changed and the added shell and unit blocks hold no comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git over origin/main..HEAD finds no leak in 2 commits" },
    "live_scenario": { "result": "pass", "reason": "the first sitting was walked from 1 to 2.9 at 42aa2765; the changed steps were read again in that order here, and the new check of 2.8 run on loopback" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: pass

