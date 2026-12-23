#!/usr/bin/env bash
set -uo pipefail
repo="$1"; s="$2"; toml="$3"
scan() { (cd "$1" && gitleaks dir . --no-banner --redact --log-level error --ignore-gitleaks-allow -c "$toml" --report-format json --report-path "$1.json" > /dev/null 2>&1); local c=$?; echo "exit $c findings $(node -e 'const r=require(process.argv[1]); console.log(r.length, [...new Set(r.map(f=>f.RuleID))].join(",") || "-")' "$1.json")"; }
echo "restored copy: $(scan "$s/run")"
jwt="$(sed -nE "s/^  JWT_SECRET: '([^']+)',$/\1/p" "$repo/apps/api/src/modules/config/config.test.ts")"
ghp="ghp_$(head -c 60 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)"
v4="100.$((64 + RANDOM % 64)).$((RANDOM % 256)).$((RANDOM % 254 + 1))"
v6="$(printf 'fd%s:%s:%s::%s' 7a 115c a1e0 "$((RANDOM % 9000 + 1000))")"
host="box-$((RANDOM % 90 + 10)).example-tail.$(printf 'ts').net"
svc="https://box:$((RANDOM % 9000 + 1000))/allure-$(printf 'docker')-service/projects"
declare -A add=(
  [github-token]="token $ghp"
  [same-shape]="  JWT_SECRET: '$(tr 'a-z0-9' 'n-za-m5-90-4' <<<"$jwt")',"
  [one-char-changed]="  JWT_SECRET: '${jwt%?}_',"
  [tailnet-ipv4]="reached at $v4 today"
  [tailnet-ipv6]="peer [$v6] up"
  [tailnet-host]="ssh $host"
  [report-url]="see $svc"
)
for k in github-token same-shape one-char-changed tailnet-ipv4 tailnet-ipv6 tailnet-host report-url; do
  d="$s/plus/$k"; rm -rf "$d" "$d.json"; mkdir -p "$d"; cp -R "$s/run/." "$d/"
  f="$d/rv-v1-s5-jwt-secret-fallback/transcript.jsonl"
  node -e 'const fs=require("fs"); const [f, add] = process.argv.slice(1); fs.appendFileSync(f, JSON.stringify({ type: "added", text: add }) + "\n")' "$f" "${add[$k]}"
  echo "plus $k: $(scan "$d") $(node -e 'try { require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(Boolean).forEach((x) => JSON.parse(x)); console.log("(transcript parses)") } catch { console.log("(TRANSCRIPT BROKEN)") }' "$f")"
done
