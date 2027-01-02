# Review 6590861148 on #120

- Reviewed commit: `42aa27650e035cd28ead86842986c1a76b66e267`
- Submitted: 2027-01-02T15:48:06Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/120#pullrequestreview-6590861148

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 42aa27650e035cd28ead86842986c1a76b66e267, run in a scratch clone on codebox.

Pass with conditions. One sentence of the metadata rule is untrue for this host, and the command it gives stops every container on the machine for nothing. The rest of the change holds: the quotes are on their pages, the commands work on dummy values, and the order of the first sitting works.

Logs: https://github.com/KaneNguyen03/poke-life/tree/73c893e8efa1c0afdc177145fe3270fe04508196/pr/120/42aa276/review-20270102T154559Z

## What I ran

| Check | How | Result |
| --- | --- | --- |
| Scope | `plan-scope`, `pr-title`, `harness-change`, `doc-links` | exit 0 each; three documents |
| Merge | `git merge-tree --write-tree origin/main HEAD` | equal to the head's tree, `2d580705` |
| Secrets | `gitleaks git`, `origin/main..HEAD` | no leaks |
| CI on the head | `gh pr checks`, each job by name with its run in `1-ci.txt` | 26 pass, 2 skipped (`publish`, and `review-verdict` for the bots' reviews) |
| The unit | `systemd-analyze verify` | exit 0 |
| The unit's two lines | run against a stand-in `iptables` holding one chain | started twice, one rule; stop takes out only its own; a missing chain is made |
| The container check's quoting | a copy of `scripts/docker.sh` that prints, through `sg` | 11 arguments, the script whole; on loopback stand-ins it printed `metadata: closed`, `dns: works` |
| The secret file | the block of 2.3, `set_value` and the R2 lines, on dummies, from umask 0002 | modes 600, 600, 600; folder 700; umask still 0002 after; no variable left; no value in `awk`'s arguments |
| The old form | `set_value` of `main` | leaves umask 0077; a file git or the shell then makes is 600 |
| Shell over file | `docker compose config` on a dummy `.env` | the exported value wins; an `ANTHROPIC_API_KEY` line added later wins over an empty one |
| The domain | the `dig` lines of section 1 | no DS, MX or TXT; `1800`; nothing for `poke` and `poke-api`; two addresses for `www` |
| The pages | 29 public pages read again | every quote is there, in the sense used (`5-pages.txt`) |

The kernel refused a network namespace (`unshare -Urn`: `Operation not permitted`), so the rule itself was judged by reading. A packet from a container on a bridge network passes `FORWARD`, whose jump to `DOCKER-USER` comes before Docker's own chains. Port 53 stays open. IPv6 does not matter here: Oracle gives the IPv6 address on IPv6-only interfaces, and no Docker network of this host has IPv6.

**What went from the old text.** Each line of the old section 1 and of §11.3 is done or no longer true; DNSSEC stays as an option. No link leans on a changed heading.

**CodeRabbit** has reviewed this head, with two findings. Both are true and neither blocks: see N2 and N3. Its warning on undeclared debt names lines of the plan that speak of the DNS move: N6.

**Privacy.** The provider, the Docker version and the compose network were already public on `main`. Nothing new about a private server is named.

## Blockers

None.

## Should fix

**S1. After a restart of `netfilter-persistent` nothing is lost on this host, and the command given stops every container.** `docs/runbook.md:130-132` says the restart "loads the saved rules over Docker's and over this one: after it, run `sudo systemctl restart docker poke-life-metadata`".

- This host's `/etc/default/netfilter-persistent` has `IPTABLES_RESTORE_NOFLUSH=yes`, and the loader then runs `iptables-restore --noflush`: "Don't flush the previous contents of the table". The saved file names no Docker chain. So Docker's rules and this rule stay.
- Docker runs here without live restore (`docker info`: `false`), so restarting it stops the containers of every project. `infra/compose.dev.yml` sets no `restart:`, so the databases of the other checkouts stay down until somebody starts them.

True words: "A restart of `netfilter-persistent` adds the saved rules and flushes nothing on this host (`IPTABLES_RESTORE_NOFLUSH=yes`), so this rule and Docker's stay. If `sudo iptables -S DOCKER-USER` does not show the rule, run `sudo systemctl restart poke-life-metadata`." That command touches this unit only. I tried its stop and start lines against the stand-in chain, with the chain there and gone, not on the host. Evidence: `2-netfilter-noflush.txt`, `2-rule-model.txt`.

## Notes

- **N1.** `docs/runbook.md:127`: "It holds for every container of this host" is not true of a container with the host's own network, whose packets do not pass `FORWARD`. True words: "for every container with a network of its own, as all of this project's have".
- **N2.** `docs/runbook.md:348`: the line prints `0` also when nothing answers (tried against a closed port). `curl -sS` in place of `curl -s` shows the error beside the `0`. Step 5 has just read the same address, so the risk is small. CodeRabbit's second finding.
- **N3, a limit.** `WantedBy=docker.service` is a wish: if the unit fails at a boot, Docker starts without the rule. CodeRabbit's first finding; its remedy is a new rule.
- **N4, a limit.** `docs/runbook.md:219`: the old text said "On GitHub, tag"; the new one does not say where. The page's commands run in an `https` clone on the host, and pushing a tag from there needs a GitHub login that no step sets up.
- **N5, a limit, and so on `main` already.** The block of 2.3 appends. Run again before the first deploy it is harmless, as the last line wins. Run again after it, the new `POSTGRES_PASSWORD` is not the one the database was made with.
- **N6, a limit, outside the three documents.** `docs/adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md:34` and `docs/v2-plan.md:703` speak of the steps of the DNS move in §11.3, which are no longer there. Both are records of their day.

## Not verified

- The rule in a real packet path, at a boot or over a Docker restart: no namespace and no `sudo`. That a `netfilter-persistent` restart flushes nothing is read from its settings, its script and the manual.
- Any vendor's screen, and whether Node 26 installs in Workers Builds.
- Whether Cloudflare adds its script for the short browser name used in 2.8.

```json
{
  "verdict": "pass with conditions",
  "commit": "42aa27650e035cd28ead86842986c1a76b66e267",
  "findings": [
    { "id": "S1", "severity": "should-fix", "title": "A netfilter-persistent restart flushes nothing on this host, and the command given stops every project's containers", "evidence": [{ "file": "docs/runbook.md", "line": 130 }, { "command": "grep NOFLUSH= /etc/default/netfilter-persistent", "output": "IPTABLES_RESTORE_NOFLUSH=yes" }] },
    { "id": "N1", "severity": "note", "title": "The rule does not hold for a container with the host's own network", "evidence": [{ "file": "docs/runbook.md", "line": 127 }] },
    { "id": "N2", "severity": "note", "title": "The check for Cloudflare's script prints 0 also when nothing answers", "evidence": [{ "file": "docs/runbook.md", "line": 348 }] },
    { "id": "N3", "severity": "note", "title": "Limit: Docker starts even if the unit fails at a boot", "evidence": [{ "file": "docs/runbook.md", "line": 119 }] },
    { "id": "N4", "severity": "note", "title": "Limit: the page does not say where the tag is pushed from", "evidence": [{ "file": "docs/runbook.md", "line": 219 }] },
    { "id": "N5", "severity": "note", "title": "Limit: the block of 2.3 run again after the first deploy changes the database password in the file only", "evidence": [{ "file": "docs/runbook.md", "line": 187 }] },
    { "id": "N6", "severity": "note", "title": "Limit: ADR 0009 and the plan still speak of the steps of the DNS move", "evidence": [{ "file": "docs/v2-plan.md", "line": 703 }] }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "three documents, all named under Scope; plan-scope exits 0 with no route needed" },
    "tests_added": { "result": "n/a", "reason": "the pull request changes no code" },
    "failing_first": { "result": "n/a", "reason": "no test was added" },
    "no_comments": { "result": "pass", "reason": "no code file is changed and the added shell and unit blocks hold no comment" },
    "no_secrets": { "result": "pass", "reason": "gitleaks git over origin/main..HEAD finds no leak" },
    "live_scenario": { "result": "pass", "reason": "the first sitting walked from 1 to 2.9 in order: local commands run on dummies or stand-ins, vendor steps by reading; S1 is a remedy outside that order" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request" }
  }
}
```

Verdict: pass with conditions

