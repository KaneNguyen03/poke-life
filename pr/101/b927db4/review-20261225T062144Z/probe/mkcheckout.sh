#!/usr/bin/env bash
# usage: mkcheckout.sh <dest> <ref: head|main> [tag]
set -euo pipefail
S=<S>
dest=$1 ref=$2 tag=${3-v2.0.0}
mkdir -p "$dest/infra/systemd" "$dest/scripts"
if [[ $ref == head ]]; then
  cp "$S/clone/infra/systemd/poke-life-job.sh" "$dest/infra/systemd/poke-life-job.sh"
  cp "$S/clone/infra/backup.sh" "$dest/infra/backup.sh"
else
  r=$ref; [[ $r == main ]] && r=origin/main
  git -C "$S/clone" show "$r:infra/systemd/poke-life-job.sh" >"$dest/infra/systemd/poke-life-job.sh"
  git -C "$S/clone" show "$r:infra/backup.sh" >"$dest/infra/backup.sh"
  chmod +x "$dest/infra/systemd/poke-life-job.sh" "$dest/infra/backup.sh"
fi
cp "$S/probe/standin-docker.sh" "$dest/scripts/docker.sh"
touch "$dest/infra/compose.prod.yml"
[[ -z $tag ]] || printf '%s\n' "$tag" >"$dest/infra/.current"
