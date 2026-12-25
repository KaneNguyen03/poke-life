#!/usr/bin/env bash
# usage: scan.sh <file> : prints, for each marker name, how many times its value occurs; never prints a value.
f=$1
declare -A M=(
  [POSTGRES_PASSWORD]=<marker> [JWT_SECRET]=<marker> [TUNNEL_TOKEN]=<marker>
  [ANTHROPIC_API_KEY]=<marker> [ADMIN_EMAIL]=<marker> [JOB_ENV]=<marker>
  [DSN_KEY]=<marker> [R2_BUCKET]=<marker> [R2_ACCESS]=<marker> [R2_SECRET]=<marker>
  [home]=/home/ [user]="$(id -un)" [host]="$(hostname)" [tmp]=/tmp/ [any_marker]=qmk
)
out=
for k in "${!M[@]}"; do out+="$k=$(grep -o -F -- "${M[$k]}" "$f" | wc -l) "; done
echo "$out" | tr ' ' '\n' | sort | tr '\n' ' '
echo
