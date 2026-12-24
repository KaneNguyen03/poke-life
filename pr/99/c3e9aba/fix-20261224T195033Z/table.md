### The six reviews' findings that were open after #88 and #91 merged

Checked against `main` at `824329c1`. No pull request merged since #91 (`69c01c0b`) touched `infra/`, `apps/api/src/modules/ops/`, `docs/runbook.md`, `.gitignore` or the deploy workflows; #92 changed `.github/workflows/planted-defects.yml` only. Closed findings (fixed in their own pull request, or carried by the runbook as their review asked) are listed at the end. **A** is this pull request; **B** is the second one, which follows A's merge.

| Review | Id | What | Where `main` stands | What happens |
| --- | --- | --- | --- | --- |
| #88 r2 6487336208, r3 6488111421 | S6, N19 | A second INT, or a TERM, while `deploy.sh` restores the previous tag kills the restore's `compose`: the unready tag stays up, `/readyz` 503, `.current` names the previous tag | `restore_previous` ignores the signals itself (`trap ''`), but its `compose` is in the terminal's process group | **A, fixed** |
| #88 r1 6484480026 | N4 | No lock: two `deploy.sh` runs race on the containers and on `infra/.current` | no lock; the runbook says "no lock" | **A, fixed** |
| #88 r1, #91 r1 6491080138 | N4, N11 | `infra/.current` is not ignored by git | `.gitignore` has no line for it | **A, fixed** |
| #88 r2 | N12 | A single SIGINT restores but says `did not become ready` | From a terminal `main`'s script says `was interrupted by SIGINT`. Started with SIGINT ignored (a background job of a script), it says `did not become ready` during the wait, and exits 130 with no restore and no line during the migration: reproduced live and in a test | **A, fixed**: the message follows compose's own exit status (129, 130, 143) at every step |
| #88 r3 | N21 | `ANTHROPIC_API_KEY="  <published key>  "` passes the refusal; the API trims it | the refusal searches the raw value only | **A, fixed** |
| #88 r3 | N20 | A malformed `infra/.env` and no access to Docker print the same line, with no way to see why | `fail "compose cannot resolve the values of infra/.env, so nothing is deployed"` | **A, fixed** (the line names the command that shows why) |
| #88 r2 | N16 | Mutants T5 (no `trap ''` after readiness) and T7 (traps set after the migration) survive: no test signals after readiness or during the migration | no such test | **A, fixed** (tests) |
| #88 r1 | N9 | No `ip_range`: a container started while `cloudflared` is stopped can be given `10.88.0.10`, the address the API trusts | `compose.prod.yml` subnet only | **A, fixed** |
| #91 r2 6493003148 | SF3 option | `restore.sh` does not say when its own cleanup failed (a `poke_incoming` left behind) | `DROP … >/dev/null 2>&1 \|\| true` | **B, fixed** |
| #91 r2 | N3 | An interrupt that lands after the swap ends with no last line and exit 0, or can print `unchanged` after the swap committed | the report's own `compose` calls can be interrupted | **B, fixed** |
| #91 r2, r3 6493546855 | (SF3 text), N3 | A session open on `poke` at the swap made Postgres restart (4 of 4, then 1 of 1); dropping a leftover on a full disk crashed it | the runbook checks sessions and disk first; the script does not | **B, fixed** (the script refuses an open session before it writes; cause read from the server's log in the rehearsal) |
| #91 r2 | N5 | A leftover `<db>_incoming` is dropped without `--force` | dropped `WITH (FORCE)` unasked | **B, fixed** |
| #91 r2 | N4 (B3) | No test pins the R2 object key to the project | the key is right live; no test | **B, fixed** (test) |
| #91 r1, r2 | N3, N5 | The Sentry sender follows redirects | `fetch` default `redirect: 'follow'` | **B, fixed** |
| #91 r1 | N6 | A dump name with an impossible date (`…-02-30T…`) fails every backup before the copy | `date -d` fails under `set -e` | **B, fixed** |
| #91 r1 | N5 | The catch-up at boot (`Persistent=true`) can run before Docker and `db` are up; it fails and nothing retries until the next night | no retry | **B, fixed** |
| #91 r2 | R7, B7, U1 | Survivors: names up to 63 characters accepted; the copy deadline not validated; no `TimeoutStartSec` | no test kills them | **B, fixed** (tests) |
| #91 r2 | B2 | Survivor: no `connect-timeout` | `max-time` bounds the same stall | Left: equivalent in effect |
| #91 r3 | N1, N2, N3 | Runbook: step 2's dump lands in R2 beside the nightly ones; `$P` is first used at step 4 but set at step 6; free space before a leftover is dropped | runbook wording | **B, fixed** (runbook) |
| #91 r1 | N5 | No alert when a nightly job fails | nothing tells Kane | **Kane's to decide** |
| #88 r1 | N8 | `AI_MONTHLY_BUDGET_USD` has no default of 5 in compose; unset means no model calls | safe direction; the runbook sets 5 | **Kane's to decide** |
| #88 r1 | N1 | The image keeps about 446 MB of dev-only code | unchanged | Left |
| #88 r1, r2 | N6, N18 | A missing or wrong `TUNNEL_TOKEN` still reads as ready | runbook 2.6 checks it by hand | Left |
| #88 r1 | N7 | Actions pinned by major tag in the job with `packages: write` | `.github/workflows/release.yml` | Left: harness file |
| #88 r2 | N14 | `v01.2.3` passes the tag check | `.github/workflows/release.yml` | Left: harness file |
| #91 r1 | N7 | The uptime issue is found by title among 200, so anyone can open one with that title and silence the alerts | `.github/workflows/uptime.yml` | Left: harness file |
| #88 r2 | N15 | Only the first line of a multi-line value is searched | unchanged; neither case deploys the published key | Left |
| #88 r2 | N17 | CodeRabbit's rest: a mutable tag, not a digest; `.current` written before the tunnel starts; readiness over HTTP only; exit before stderr drains | unchanged | Left |
| #91 r1 | N3 | Any `https` DSN host is accepted, private ranges included | only Kane sets the value | Left |
| #91 r1 | N5 | After downtime, backup-before-reset is ordered only if both are queued together | harmless: the reset rewrites seed rows and the catalog | Left |
| #91 r2 | N1 | A frame-shaped message line that names a real file still leaves as a frame | named in #91's body | Left |
| #91 r2 | R6 | Survivor: no INT trap in `restore.sh` | bash still runs the EXIT trap | Left: equivalent mutant |
| this run | (B mutants) | Survivors found here: the report's `compose` run in the terminal's session; a probe that fails read as `unchanged`; no wait before the reset; the session count's `backend_type` filter | no test | **B, fixed** (tests), apart from the filter: the stand-in has no Postgres, the rehearsal shows it |

**Closed on `main`:**
- #88 S1 to S5: fixed in #88; S2 is a stated limit (runbook 2.5).
- #88 N2, N3, N13: runbook 4. N5: Q13 to Q19 killed in #88's second round. N6, apart from the tunnel: runbook 2.7 and 2.8. N10: a note on #88's body. N11: runbook 2.5.
- #91 S1 to S6, N1, N2, N4, N8, N9, N10: fixed or written in #91.
- #91 re-review SF1 to SF3 and N2, N5 (apart from the redirect and the `_incoming` drop), N6, N7: fixed in #91's last round.
- #91 last review N4: these items, above.
