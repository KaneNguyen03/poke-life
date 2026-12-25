#!/usr/bin/env bash
# livescan.sh <raw request> : counts of each marker (case-insensitive) in head and body; prints no value
S=<S>
f=$1
bash "$S/probe/split.sh" "$f"
for part in head body; do
  out=
  for m in <marker>:POSTGRES_PASSWORD <marker>:JWT_SECRET <marker>:TUNNEL_TOKEN <marker>:ANTHROPIC_API_KEY <marker>:ADMIN_EMAIL <marker>:DSN_KEY <marker>:JOB_ENV <marker>:ADMIN_PASSWORD <marker>:R2_BUCKET <marker>:R2_ACCESS_KEY_ID <marker>:R2_SECRET_ACCESS_KEY 1777:R2_COPY_DEADLINE "$S:scratch_path" /home/:home "$(id -un):user_name" "$(hostname):host_name" mrk:any_marker; do
    n=$(grep -o -i -F -- "${m%:*}" "$f.$part" | wc -l)
    out+="${m##*:}=$n "
  done
  echo "  $part: $out"
done
