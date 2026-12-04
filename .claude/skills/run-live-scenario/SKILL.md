---
name: run-live-scenario
description: Run the live scenario of a poke-life v2 plan PR on this host - isolated database and ports, every step logged, each pass condition compared exactly, logs kept in qa-logs. Use when a plan section's Verification has a "Live" part, as the builder or as the reviewer.
---

# Run a live scenario

The plan's **Live** paragraph for the PR is the script: run its steps as written, in order, and
compare each result with its pass condition exactly (a number is the number, a status code is the
code). The scenario passes only when every condition holds.

## 1. Isolate

This host is shared with other agents and their databases. Each checkout already has its own
database, container and ports, derived from its path; set nothing (`AGENTS.md`, "One database per
checkout"). Export no `COMPOSE_PROJECT_NAME`, `DATABASE_URL` or port.

Make one log folder with `scripts/qa/scratch.sh new` (no ref: a folder only) and note the `folder`
it prints; `<log>` below is that path, written out in full in each command (a tool shell keeps no
variables between calls). Agents share `/tmp` on this host: make and remove folders only with that
script.

```sh
api=$(npm run -s dev:env -- --get PORT); web=$(npm run -s dev:env -- --get POKE_WEB_PORT)
```

Never read, print or edit `.env` (`AGENTS.md`, Rules). A scenario in the plan that names port 3000
runs on this checkout's `$api`.

## 2. Start clean

From plan PR 3 on, **every live scenario starts with `npm run db:reset`** (drop, migrate, seed).
Start the API and the web the way the PR says (`npm run dev`, or the built API), and wait for
`curl -sf "localhost:$api/api/v1/readyz"` (or `/healthz` before PR 3). The web is on `$web`; it
proxies `/api` to `$api`.

## 3. Run each step, logged

Run every command through `tee` into `<log>`, one file per step, the command on its first line.
`step` takes its first argument as `${1}`: Claude Code replaces a bare dollar and digit in a skill
with the skill's argument. It returns its command's exit status, not `tee`'s, so join the steps with
`&&`: a failed step (a `db:reset` that did not reset) stops the scenario, and its row in step 4 is a
fail.

```sh
step() ( set -o pipefail; n=${1}; shift; { echo "\$ $*"; "$@"; s=$?; echo "exit=$s"; exit "$s"; } 2>&1 | tee "<log>/$n.txt" )
step 01-reset npm run db:reset &&
step 02-count scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -c "select count(*) from ingredients"
```

For a browser step, use Playwright's Chromium on this host. It is not on `PATH`:
`ls -d ~/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell` gives the binary;
run it with `--dump-dom <url>` for text, a Playwright script for clicks and two tabs (from PR 11 the repo has Playwright
itself). Save a screenshot into `<log>` and **look at it**; a green exit code is not "the page shows
X".

Record the versions that can change a result in `<log>/00-env.txt`: `node --version`,
`npm --version`, and every tool fetched on the fly (`npx -y tsx --version`), so a re-run can pin
them.

## 4. Compare

Write a table, one row per pass condition from the plan: condition, expected, actual (copied from
the log), pass or fail. One failing row fails the scenario. Do not round, re-interpret or skip a
row; if a step cannot run here, the row says "not run" and why.

## 5. Tear down

Stop every process you started (`kill` the dev servers) and check the ports are free
(`ss -ltnp | grep -E ":$api|:$web"` prints nothing). A throwaway checkout made by
`scripts/qa/scratch.sh` (a reviewer's clone, a trial) is removed with `scripts/qa/scratch.sh clean`,
which runs `npm run db:destroy` in it first; it removes only that checkout's container and volume.

## 6. Keep the log

To upload the recordings to the private Allure server, run
`scripts/qa/allure-run.sh --selftest --pr <n> --feature "<feature>" --video <file>` in a scratch clone
of the PR's head (`docs/quality/README.md`). The real project `poke-life` gets its runs from `main`
after the merge, which the coordinator starts; without `--selftest` the script refuses a PR's head.
Its output is safe to save, and the `upload.txt` file it names is not; keep that file out of `<log>`.

```sh
scripts/qa/save-log.sh <log> "pr/<n>/<sha7>/live-$(date -u +%Y%m%dT%H%M%SZ)"
```

It prints a permanent URL. Put the comparison table and that URL in the PR body (builder) or the
review (reviewer). Then `scripts/qa/scratch.sh clean <log>`.

## Report

The table from step 4, the overall result, the `qa-logs` URL, and any row not run.
