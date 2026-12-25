#!/usr/bin/env bash
# usage: scan.sh <request file> [extra marker ...]
# Prints, for each marker name, how many times its value occurs; never prints a value.
f=$1
shift
declare -A M=(
  [POSTGRES_PASSWORD]=<marker> [JWT_SECRET]=<marker> [TUNNEL_TOKEN]=<marker>
  [ANTHROPIC_API_KEY]=<marker> [ADMIN_EMAIL]=<marker> [JOB_ENV]=<marker>
  [DSN_KEY]=<marker> [R2_ENDPOINT]=<marker> [R2_BUCKET]=markbucket [R2_ACCESS]=<marker>
  [R2_SECRET]=<marker> [ADMIN_PASSWORD]=<marker> [home]=/home/ [user]="$(id -un)" [host]="$(hostname)"
  [tmp]=/tmp/ [any_MARK]=MARK
)
for x in "$@"; do M[extra_${x%%=*}]=${x#*=}; done
out=
for k in "${!M[@]}"; do
  n=$(grep -o -F -- "${M[$k]}" "$f" | wc -l)
  out+="$k=$n "
done
echo "$out" | tr ' ' '\n' | sort | tr '\n' ' '
echo
