#!/usr/bin/env bash
set -euo pipefail

url=${1:-https://poke-api.kanenguyen.com/api/v1/readyz}
count=${2:-200}
[[ $count =~ ^[1-9][0-9]*$ ]] || {
  echo "usage: infra/latency.sh [<url>] [<number of requests>]" >&2
  exit 2
}

for ((i = 0; i < count; i++)); do
  curl --silent --output /dev/null --max-time 10 --write-out '%{http_code} %{time_total}\n' "$url" || true
done | sort -k2,2n | awk -v url="$url" '
  $1 == 200 { ms[++ok] = $2 * 1000 }
  END {
    failed = NR - ok
    if (ok == 0) { printf "%s: requests=%d failed=%d\n", url, NR, failed; exit 1 }
    p50 = ms[int((ok * 50 + 99) / 100)]
    p95 = ms[int((ok * 95 + 99) / 100)]
    printf "%s: requests=%d failed=%d p50_ms=%.0f p95_ms=%.0f max_ms=%.0f\n", url, NR, failed, p50, p95, ms[ok]
    exit failed > 0
  }'
