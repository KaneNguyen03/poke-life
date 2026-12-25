#!/usr/bin/env bash
# flaky-checkout.sh <dest> <head|main> : a checkout whose scripts/docker.sh fails the FIRST "does poke exist" query
# once (as during Postgres's crash recovery), then passes every call to the real scripts/docker.sh.
set -euo pipefail
S=<S>
dest=$1 ref=$2
rm -rf "$dest"; mkdir -p "$dest/infra" "$dest/scripts"
cp "$S/clone/infra/compose.prod.yml" "$S/clone/infra/.current" "$dest/infra/"
cp "$S/clone/infra/.env" "$dest/infra/.env"
if [[ $ref == head ]]; then cp "$S/clone/infra/restore.sh" "$dest/infra/restore.sh"; else git -C "$S/clone" show origin/main:infra/restore.sh >"$dest/infra/restore.sh"; chmod +x "$dest/infra/restore.sh"; fi
cat >"$dest/scripts/docker.sh" <<EOF
#!/usr/bin/env bash
if [[ "\$*" == *"FROM pg_database WHERE datname = 'poke'"* && ! -e "\$0.failed" ]]; then
  : >"\$0.failed"
  echo 'psql: error: connection to server on socket "/var/run/postgresql/.s.PGSQL.5432" failed: FATAL:  the database system is in recovery mode' >&2
  exit 2
fi
exec "$S/clone/scripts/docker.sh" "\$@"
EOF
chmod +x "$dest/scripts/docker.sh"
