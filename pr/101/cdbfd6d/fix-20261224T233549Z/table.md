### This pull request's rows of the findings table

Checked against `main` at `1ef51ea5`, which holds #99. The full table of the six reviews' findings is #99's first comment; these are its rows for this pull request, as they now stand.

| Review | Id | What | Where `main` stands | What happens |
| --- | --- | --- | --- | --- |
| #91 r2 6493003148 | SF3 option | `restore.sh` does not say when its own cleanup failed (a `poke_incoming` left behind) | `DROP … >/dev/null 2>&1 \|\| true` | **Fixed here** |
| #91 r2 | N3 | An interrupt that lands after the swap ends with no last line and exit 0, or can print `unchanged` after the swap committed | the report's own `compose` calls can be interrupted | **Fixed here** |
| #91 r2, r3 6493546855 | (SF3 text), N3 | A session open on `poke` at the swap made Postgres restart (4 of 4, then 1 of 1); dropping a leftover on a full disk crashed it | the runbook checks sessions and disk first; the script does not | **Fixed here** (the script refuses an open session before it writes; cause read from the server's log in the rehearsal) |
| #91 r2 | N5 | A leftover `<db>_incoming` is dropped without `--force` | dropped `WITH (FORCE)` unasked | **Fixed here** |
| #91 r2 | N4 (B3) | No test pins the R2 object key to the project | the key is right live; no test | **Fixed here** (test) |
| #91 r1, r2 | N3, N5 | The Sentry sender follows redirects | `fetch` default `redirect: 'follow'` | **Fixed here** |
| #91 r1 | N6 | A dump name with an impossible date (`…-02-30T…`) fails every backup before the copy | `date -d` fails under `set -e` | **Fixed here** |
| #91 r1 | N5 | The catch-up at boot (`Persistent=true`) can run before Docker and `db` are up; it fails and nothing retries until the next night | no retry | **Fixed here** |
| #91 r2 | R7, B7, U1 | Survivors: names up to 63 characters accepted; the copy deadline not validated; no `TimeoutStartSec` | no test kills them | **Fixed here** (tests) |
| #91 r3 | N1, N2, N3 | Runbook: step 2's dump lands in R2 beside the nightly ones; `$P` is first used at step 4 but set at step 6; free space before a leftover is dropped | runbook wording | **Fixed here** (runbook) |
| #91 r1 | N5 | No alert when a nightly job fails | nothing tells Kane | **Fixed here, by Kane's decision of 25 December 2026 ("Qua Sentry")**: `infra/systemd/poke-life-job.sh` sends one report of a failed job to the address `SENTRY_DSN` names; nothing without it |
| #88 r1 | N8 | `AI_MONTHLY_BUDGET_USD` has no default of 5 in compose; unset means no model calls | safe direction; the runbook sets 5 | **Stays as it is, by Kane's decision of 25 December 2026 ("Giữ như hiện nay")**: nothing to build |
| #91 r1 | N3 | Any `https` DSN host is accepted, private ranges included | only Kane sets the value | Left |
| this pull request | (its own mutants) | Survivors of its own mutants: the report's `compose` in the terminal's session; a probe that fails read as `unchanged`; no wait before the reset; the session count's `backend_type` filter. The alert: no time limit; plain http to another host | no test | **Fixed here** (tests), apart from the `backend_type` filter: the stand-in has no Postgres |
