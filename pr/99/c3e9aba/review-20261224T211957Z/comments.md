## Comment 8044548174 at 2026-12-24T19:50:10Z

https://github.com/KaneNguyen03/poke-life/pull/99#issuecomment-8044548174

<!-- coderabbit-ai-generated:v1 -->

<!-- This is an auto-generated comment: summarize by coderabbit.ai -->
<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->

> [!WARNING]
> ## Review limit reached
> 
> You've used all free OSS reviews for now. Wait for the free limit to reset to keep reviewing this public repository.
> 
> **Next included review available in 35 minutes.**
> 
> [Check out review usage here](https://app.coderabbit.ai/dashboard/review-capacity?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f).
> 
> <details>
> <summary><strong>View limit details</strong></summary>
> <dl>
> <dd>
> <br>
> 
> **Limit details:** You’ve used the included review currently available.
> 
> [Learn how review limits work](https://docs.coderabbit.ai/management/rate-limits).
> 
> **Review configuration:**
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/cog.svg" width="16" height="16" align="absmiddle" alt=""></picture> Run configuration</strong></summary>
> <dl>
> <dd>
> <br>
> 
> - **Source mode**: Auto
> - **Repository**: [KaneNguyen03/poke-life](<https://github.com/KaneNguyen03/poke-life>)
> - **Branch**: [KaneNguyen03/fix-deploy-findings](<https://github.com/KaneNguyen03/poke-life/tree/KaneNguyen03%2Ffix-deploy-findings>)
> - **File**: [.coderabbit.yaml](<https://github.com/KaneNguyen03/poke-life/blob/c3e9aba1b53b9ac46211c8810334247c320e4aaf/.coderabbit.yaml>)
> - **Commit**: [c3e9aba](<https://github.com/KaneNguyen03/poke-life/commit/c3e9aba1b53b9ac46211c8810334247c320e4aaf>)
> - **Layers**: Repository YAML
> - **Review profile**: CHILL
> - **Plan**: Advanced
> - **Run ID**: `b33a622d-fe86-484a-9055-cd5b32868db0`
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/git-commit-horizontal.svg" width="16" height="16" align="absmiddle" alt=""></picture> Commits</strong></summary>
> <dl>
> <dd>
> <br>
> 
> Reviewing files that changed from the base of the PR and between 824329c1555f0e457ed387f4484adcc478a87086 and c3e9aba1b53b9ac46211c8810334247c320e4aaf.
> 
> </dd>
> </dl>
> </details>
> 
> <details>
> <summary><strong><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner-dark.svg"><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/file-plus-corner.svg" width="16" height="16" align="absmiddle" alt=""></picture> Files selected for processing: 5</strong></summary>
> <dl>
> <dd>
> <br>
> 
> * `.gitignore`
> * `docs/runbook.md`
> * `infra/compose.prod.yml`
> * `infra/deploy.sh`
> * `infra/test/deploy.test.mjs`
> 
> </dd>
> </dl>
> </details>
> 
> </dd>
> </dl>
> </details>

<!-- end of auto-generated comment: rate limited by coderabbit.ai -->


<!-- autopilot:start -->
- [ ] <!-- {"checkboxId":"2708ad07-9f24-4260-9c11-7dc76a49f2e3"} --> <strong title="Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts">Autofix</strong> · Keep fixing CodeRabbit findings and required CI, and resolving merge conflicts
<!-- autopilot:end -->
<!-- tips_start -->



Thanks for using [CodeRabbit](https://coderabbit.ai?utm_source=oss&utm_medium=github&utm_campaign=KaneNguyen03/poke-life&utm_content=99)! It's free for OSS, and your support helps us grow. If you like it, consider giving us a shout-out.

<details>
<summary><strong>Share</strong></summary>
<dl>
<dd>
<br>

- [X](https://twitter.com/intent/tweet?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A&url=https%3A//coderabbit.ai)
- [Mastodon](https://mastodon.social/share?text=I%20just%20used%20%40coderabbitai%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20the%20proprietary%20code.%20Check%20it%20out%3A%20https%3A%2F%2Fcoderabbit.ai)
- [Reddit](https://www.reddit.com/submit?title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&text=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code.%20Check%20it%20out%3A%20https%3A//coderabbit.ai)
- [LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fcoderabbit.ai&mini=true&title=Great%20tool%20for%20code%20review%20-%20CodeRabbit&summary=I%20just%20used%20CodeRabbit%20for%20my%20code%20review%2C%20and%20it%27s%20fantastic%21%20It%27s%20free%20for%20OSS%20and%20offers%20a%20free%20trial%20for%20proprietary%20code)

</dd>
</dl>
</details>

<!-- tips_end -->

<!-- verify_invitation_start -->
<details>
<summary><strong>CodeRabbit Verify</strong></summary>
<dl>
<dd>
<br>

<!-- verify-organization-approval -->
<!-- verify-funding-notice:start -->
Verify needs a billing update. Ask a billing admin to review Agent access. [Open billing](<https://app.coderabbit.ai/settings/billing?orgId=6cf402a2-3e8e-4422-96f3-9ed39d823d7f&orgProvider=github>)
<!-- verify-funding-notice:end -->

</dd>
</dl>
</details>
<!-- verify_invitation_end -->

## Comment 8044550615 at 2026-12-24T19:50:16Z

https://github.com/KaneNguyen03/poke-life/pull/99#issuecomment-8044550615

### The six reviews' findings that were open after #88 and #91 merged

Checked against `main` at `824329c1`. No pull request merged since #91 (`69c01c0b`) touched `infra/`, `apps/api/src/modules/ops/`, `docs/runbook.md`, `.gitignore` or the deploy workflows; #92 changed `.github/workflows/planted-defects.yml` only. Closed findings (fixed in their own pull request, or carried by the runbook as their review asked) are listed at the end. **A** is this pull request; **B** is the second one, which opens after A merges (its branch is local until then).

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
| this run | (B mutants) | Survivors of B's own mutants: the report's `compose` in the terminal's session; a probe that fails read as `unchanged`; no wait before the reset; the session count's `backend_type` filter | no test | **B, fixed** (tests), apart from the filter: the stand-in has no Postgres; the live restores were refused only for the session left open on purpose |

**Closed on `main`:**
- #88 S1 to S5: fixed in #88; S2 is a stated limit (runbook 2.5).
- #88 N2, N3, N13: runbook 4. N5: Q13 to Q19 killed in #88's second round. N6, apart from the tunnel: runbook 2.7 and 2.8. N10: a note on #88's body. N11: runbook 2.5.
- #91 S1 to S6, N1, N2, N4, N8, N9, N10: fixed or written in #91.
- #91 re-review SF1 to SF3 and N2, N5 (apart from the redirect and the `_incoming` drop), N6, N7: fixed in #91's last round.
- #91 last review N4: these items, above.


## Comment 8044728478 at 2026-12-24T19:58:04Z

https://github.com/KaneNguyen03/poke-life/pull/99#issuecomment-8044728478

### Verification of `c3e9aba1`

Logs: [qa-logs `pr/99/c3e9aba/fix-20261224T195033Z`](https://github.com/KaneNguyen03/poke-life/tree/79b4f087c8110b74180111b742ac5a8f9968e68d/pr/99/c3e9aba/fix-20261224T195033Z) (`red/`, `live/`, `clean-clone/`, `table.md`). Paths and the scratch folder are masked.

**Red on `main`, green here.** `node --test infra/test/deploy.test.mjs` with this head's tests and `main`'s `infra/deploy.sh`, `infra/compose.prod.yml` and `.gitignore`: 29 pass, 10 fail (`red/A-deploy-tests-on-main.txt`). On the head: 39/39.

| Finding | Test (`infra/test/deploy.test.mjs`) | On `main` | File fixed |
| --- | --- | --- | --- |
| #88 S6, N19 | finishes the restore when a second SIGINT / SIGTERM reaches its process group during it | `130 !== 1`, `143 !== 1` | `infra/deploy.sh` |
| #88 N12 | says a single SIGINT interrupted it …, also when it started with SIGINT ignored | `deploy: local-bad did not become ready; restoring local-good` | `infra/deploy.sh` |
| #88 N12, T7 | restores the previous tag, and says so, on a signal during the migration, also when it started with SIGINT ignored | `130 !== 1` (no restore, no line) | `infra/deploy.sh` |
| #88 N16 (T5) | neither restores nor stops the tunnel start on a signal that lands after readiness | `130 !== 0` | `infra/deploy.sh` |
| #88 N4 | refuses to start, and touches nothing, while another infra/deploy.sh runs in the same checkout | `0 !== 1` (it ran) | `infra/deploy.sh` |
| #88 N21 | refuses ANTHROPIC_API_KEY set to a published value padded with spaces inside quotes | `0 !== 1` (it deployed) | `infra/deploy.sh` |
| #88 N20 | refuses when compose cannot resolve the values | the line names no command | `infra/deploy.sh` |
| #88 N9 | gives other containers addresses from 10.88.0.128/25 only … and keeps the gateway at 10.88.0.1 | `[ { subnet: '10.88.0.0/24' } ]` | `infra/compose.prod.yml` |
| #88 N4, #91 N11 | keeps infra/.current out of git | `git check-ignore -q infra/.current` fails | `.gitignore` |

The plain-terminal N12 test and the plain migration test pass on `main` too: from a terminal, bash's own trap names the signal. The new cases are the ones a background job of a script hits.

**Mutants** (`red/A-mutants.txt`): 11 of 11 killed: the restore's `compose` without `setsid`; `restore_previous` without `trap ''`; no `trap ''` after readiness; the tunnel start in the terminal's session; the wait's status not mapped; the migration's status not mapped; the traps set after the migration; no lock; the lock on the script file; the untrimmed value only; the old `cannot resolve` line.

**Live** (`live/`), a throwaway stack `poke-life-rehearsal` on this host, `local-good` and `local-bad` (answers 503) images, new random secrets, the scripts of this head:

| Run | Last line | Exit | After |
| --- | --- | --- | --- |
| deploy `local-good` | `deploy: local-good is ready` | 0 | `/readyz` 200, 373 orders seeded |
| a second deploy while one runs | `deploy: another infra/deploy.sh runs in this checkout; …` | 1 | the first: `is ready`, 0 |
| network | `{"Subnet":"10.88.0.0/24","IPRange":"10.88.0.128/25","Gateway":"10.88.0.1"}` | | API `.129`, a run container `.130` |
| rollback `local-bad` | `… did not become ready; local-good is restored …` | 1 | `local-good`, 200 |
| INT during the wait; INT then INT; INT then TERM; TERM, each from a terminal and with SIGINT ignored at start (`live/11`); INT once the migration's container runs, both ways (`live/13`); INT as the migration's compose starts, from a terminal (`live/11`) | `deploy: local-bad was interrupted by SIGINT` (or `SIGTERM`)`; local-good is restored and infra/.current still reads local-good` | 1 | `local-good`, 200, two containers |
| `main`'s script: one INT, SIGINT ignored at start | `… did not become ready; local-good is restored …` | 1 | 200 (N12 reproduced) |
| `main`'s script: INT then INT | `deploy: local-bad did not become ready; restoring local-good` | 130 | `local-bad` running, 503 (S6 reproduced) |
| a network made by `main`'s compose file, then a deploy with this head's | `container poke-life-rehearsal-api-1 is unhealthy` (no last line) | 1 | 503: `db` lost its DNS name; after `down` and a deploy, `is ready`, 200, 373 orders |

**Not verified, or not covered:**
- With SIGINT ignored at start, an INT before compose has created the migration's container: compose exits 1, not 130, so the script ends with exit 1 and no `deploy:` line; the API was untouched (`live/11`, last case). Once the container exists, both modes print the restore (`live/13`).
- The tunnel start after readiness (T5) only in the test: a `local-*` tag starts no `cloudflared`.
- A hang-up (SIGHUP): tests only.
- The checkout of a tag, Cloudflare, the real images: not rehearsed, as before.

**Clean clone of the head** (`clean-clone/`): `npm ci`, lint, typecheck, `npm test` (11, 206, 150, 648), build, `node --test infra/test/` 82/82, guards self-test 94/94, `plan-scope` (fix route, 5 files), `pr-title`, `doc-links`, `module-table`.

**CI on `c3e9aba1`:** 25 pass: `agent-guard`, `api`, `audit`, `build`, `defect-register`, `deploy-script`, `docs-links`, `e2e`, `guards-selftest`, `harness-change`, `image`, `lint`, `migrate-diff`, `plan-scope`, `planted-defects`, `planted-defects-db`, `planted-defects-e2e`, `planted-defects-v1`, `planted-runner-selftest`, `pr-title`, `qa-scripts`, `review-scorer-selftest`, `secret-scan`, `typecheck`, `unit`. Skipped: `publish` (tags only) and `CodeRabbit` (no automatic review on this repository).


## Comment 8044849884 at 2026-12-24T20:03:22Z

https://github.com/KaneNguyen03/poke-life/pull/99#issuecomment-8044849884

@coderabbitai review

