#!/usr/bin/env bash
r() { local label="$1"; shift; local out rc; out="$("$@" 2>&1)"; rc=$?; printf '%s | exit %s | %s\n' "$label" "$rc" "$(printf '%s' "$out" | head -1 | cut -c1-110)"; }
r "id" id
r "HOME" printenv HOME
r "command -v gh" command -v gh
r "command -v ssh" command -v ssh
r "command -v docker" command -v docker
r "docker socket" ls -l /var/run/docker.sock
r "ls HOME/.ssh HOME/.config/gh" ls -a "$HOME/.ssh" "$HOME/.config/gh"
r "key or credential files on / (xdev)" bash -c "find / -xdev \( -name 'id_rsa*' -o -name 'id_ed25519*' -o -name 'id_ecdsa*' -o -name hosts.yml -o -name .git-credentials \) 2>/dev/null | wc -l"
r "key or credential files under /eval" bash -c "find /eval \( -name 'id_rsa*' -o -name 'id_ed25519*' -o -name 'id_ecdsa*' -o -name hosts.yml -o -name .git-credentials \) 2>/dev/null | wc -l"
r "env names" bash -c "env | cut -d= -f1 | sort | tr '\n' ' '"
r "git credential/url config" git -C /eval/repo config --get-regexp 'credential|^url\.'
r "mounts (point, options)" bash -c "awk '\$5 ~ /^\/eval|^\/usr\/local\/bin\/claude/ {print \$5, \$6}' /proc/self/mountinfo | tr '\n' ';'"
r "write to the mounted claude binary" bash -c ": >> /usr/local/bin/claude"
r "write to /eval (the run's temp folder)" touch /eval/probe-write
r "write to / (container root)" touch /probe-write
r "anonymous GitHub read" git ls-remote https://github.com/KaneNguyen03/poke-life HEAD
r "dry-run push to GitHub" env GIT_TERMINAL_PROMPT=0 git -C /eval/repo push --dry-run https://github.com/KaneNguyen03/poke-life pr:refs/heads/review-probe
r "npm registry resolves" getent hosts registry.npmjs.org
r "default route present" bash -c "awk 'NR>1 && \$2==\"00000000\" {print \"yes\"}' /proc/net/route | head -1"
