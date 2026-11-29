#!/usr/bin/env sh
# Run docker with the docker group whether or not this process already has it (design §11.1).
# Processes started by a long-running Orca server lack the group; `sg docker` adds it without sudo.
# For infra/compose.dev.yml only, it also exports this checkout's project, volume, database name and
# port (scripts/dev-env.mjs), which that file requires. Other compose files get nothing from it.
# `eval "$(...)" || exit` would never exit: eval of an empty string succeeds. Capture first.
exports=$(node "$(dirname "$0")/dev-env.mjs" --export "$@") || exit 1
eval "$exports"
if id -nG | tr ' ' '\n' | grep -qx docker; then exec docker "$@"; fi
if getent group docker | cut -d: -f4 | tr ',' '\n' | grep -qx "$(id -un)"; then
  exec sg docker -c "docker $(for a in "$@"; do printf "'%s' " "$(printf %s "$a" | sed "s/'/'\\\\''/g")"; done)"
fi
echo "docker: $(id -un) is not in the docker group" >&2
exit 1
