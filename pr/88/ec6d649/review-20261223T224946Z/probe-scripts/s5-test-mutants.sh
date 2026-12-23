#!/usr/bin/env bash
# The new test against variants of deploy.sh line 30, in a copy of the clone's infra/ (the loop keeps the clone).
set -u
P=<scratch>
W=$(mktemp -d "$P/mut-XXXXXX")
cd "$P/clone" || exit 1
mkdir -p "$W/scripts" "$W/apps/api/src/modules/config"
cp -r infra "$W/" && rm -f "$W/infra/.env" "$W/infra/.current"
cp scripts/docker.sh "$W/scripts/"
cp apps/api/src/modules/config/config.test.ts "$W/apps/api/src/modules/config/"
cp infra/deploy.sh "$W/deploy.sh.head"
cd "$W" || exit 1
NAME="keeps the error of compose, which can quote a value, off the output"
t() {
  local id=$1 desc=$2
  out=$(node --test --test-name-pattern="$NAME" infra/test/deploy.test.mjs 2>&1); s=$?
  pass=$(grep -E '^ℹ pass' <<<"$out" | awk '{print $3}'); fail=$(grep -E '^ℹ fail' <<<"$out" | awk '{print $3}')
  why=$(grep -oE "output holds \"[^\"]*\"|does not match|Expected values to be strictly equal" <<<"$out" | head -1 | sed -E 's/holds "[^"]*"/holds "<8 chars of the value>"/')
  echo "$id | $desc | exit=$s pass=$pass fail=$fail | ${why:-}"
}
use() { cp "$W/deploy.sh.head" infra/deploy.sh; perl -0pi -e "$1" infra/deploy.sh; }
use ''; t H 'the head as it is'
git -C "$P/clone" show bcefd761:infra/deploy.sh > infra/deploy.sh; t B 'deploy.sh of bcefd761 (compose stderr shown)'
use 's/compose config --environment 2>\/dev\/null\)/compose config --environment 2> >(rev | cut -c1-12 | rev >&2))/'; t M1 'only the last 12 characters of compose error reach stderr'
use 's/compose config --environment 2>\/dev\/null\) \|\|\n    fail "compose cannot resolve/compose config --environment 2>"\$infra\/.err") || { cat "\$infra\/.err"; fail "compose cannot resolve/; s/(so nothing is deployed")\n/$1; }\n/'; t M2 'compose error printed on stdout'
use 's/compose config --environment 2>\/dev\/null\) \|\|\n    fail "compose cannot resolve/compose config --environment 2>"\$infra\/.err") || { cut -c1-6 "\$infra\/.err" >&2; fail "compose cannot resolve/; s/(so nothing is deployed")\n/$1; }\n/'; t M3 'only the first 6 characters of compose error reach stderr (no value)'
cd "$P" && rm -rf "$W"
