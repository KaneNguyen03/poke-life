---
name: run-live-scenario
description: Run the live scenario of a poke-life v2 plan PR on this host - isolated database and ports, every step logged, each pass condition compared exactly, logs kept in qa-logs. Use when a plan section's Verification has a "Live" part, as the builder or as the reviewer.
---

# Run a live scenario

The plan's **Live** paragraph for the PR is the script: run its steps as written, in order, and
compare each result with its pass condition exactly (a number is the number, a status code is the
code). The scenario passes only when every condition holds.

## 1. Isolate

This host is shared with other agents and their databases. Use your own names and ports:

```sh
export COMPOSE_PROJECT_NAME=live$RANDOM POKE_DB_PORT=$((55000 + RANDOM % 1000)) PORT=$((3100 + RANDOM % 800))
log=/tmp/$COMPOSE_PROJECT_NAME-logs; mkdir -p $log
id -nG | grep -qw docker || getent group docker   # no group: scripts/docker.sh uses `sg docker`
test -f .env || cp .env.example .env               # development placeholders
export DATABASE_URL=postgresql://poke:poke@127.0.0.1:$POKE_DB_PORT/poke   # wins over .env
```

Never read, print or edit `.env` (`AGENTS.md`, Rules). A variable exported in the shell wins
over the same one in `.env` (`node --env-file` and Prisma both keep the environment's value), so
set what differs by `export`.

## 2. Start clean

From plan PR 3 on, **every live scenario starts with `npm run db:reset`** (drop, migrate, seed).
Start the API and the web the way the PR says (`npm run dev`, or the built API), and wait for
`curl -sf localhost:$PORT/api/v1/readyz` (or `/healthz` before PR 3).

## 3. Run each step, logged

Run every command through `tee` into `$log`, one file per step, the command on its first line:

```sh
# ${1}, not the bare form: Claude Code replaces a bare dollar-digit in a skill with its argument.
step() { n=${1}; shift; { echo "\$ $*"; "$@"; echo "exit=$?"; } 2>&1 | tee "$log/$n.txt"; }
step 01-reset npm run db:reset
step 02-count scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -c "select count(*) from ingredients"
```

For a browser step, use Playwright's Chromium on this host. It is not on `PATH`:
`ls -d ~/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell` gives the binary;
run it with `--dump-dom <url>` for text, a Playwright script for clicks and two tabs (from PR 11 the repo has Playwright
itself). Save a screenshot into `$log` and **look at it**; a green exit code is not "the page shows
X".

Record the versions that can change a result in `$log/00-env.txt`: `node --version`,
`npm --version`, and every tool fetched on the fly (`npx -y tsx --version`), so a re-run can pin
them.

## 4. Compare

Write a table, one row per pass condition from the plan: condition, expected, actual (copied from
the log), pass or fail. One failing row fails the scenario. Do not round, re-interpret or skip a
row; if a step cannot run here, the row says "not run" and why.

## 5. Tear down

`scripts/docker.sh compose -f infra/compose.dev.yml down -v`, stop every process you started
(`kill` the dev servers), and check the ports are free (`ss -ltnp | grep -E ":$PORT|:$POKE_DB_PORT"`
prints nothing).

## 6. Keep the log

```sh
scripts/qa/save-log.sh $log "pr/<n>/<sha7>/live-$(date -u +%Y%m%dT%H%M%SZ)"
```

It prints a permanent URL. Put the comparison table and that URL in the PR body (builder) or the
review (reviewer).

## Report

The table from step 4, the overall result, the `qa-logs` URL, and any row not run.
