#!/usr/bin/env bash
mode="$1"; case_id="$2"; store="$3"; log="$4"
S=<scratch>/stub
mkdir -p "$log"
cd <scratch>/clone || exit 1
env -i "HOME=$HOME" "PATH=$S/bin:/usr/local/bin:/usr/bin:/bin" "LANG=C.UTF-8" \
  ANTHROPIC_BASE_URL=http://gw-fake.example.internal:8443/v1/tenant-fake-7731 \
  ANTHROPIC_AUTH_TOKEN=fake-token-value-for-redaction-test-0001 \
  ANTHROPIC_API_KEY=fake+key/value=for+redaction+test \
  "STUB_DIR=$S" "STUB_LOG=$log" "STUB_MODE=$mode" "STUB_CASE=$case_id" \
  "STUB_REPO=<scratch>/clone" "STUB_LATER=$(git rev-parse HEAD)" \
  bash evals/review/run-case.sh "$case_id" "$store"
