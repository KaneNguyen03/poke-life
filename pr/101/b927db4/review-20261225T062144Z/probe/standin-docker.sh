#!/usr/bin/env bash
args="${*:6}"
log=${PROBE_CALLS:-/dev/null}
printf '%s pid=%s args=%s\n' "$(date +%s.%N)" "$$" "$args" >>"$log"
if [[ "${*: -1}" == "--environment" ]]; then
  [[ -z ${PROBE_CONFIG_HANG-} ]] || exec sleep 600
  [[ -z ${PROBE_CONFIG_FAIL-} ]] || { echo "stand-in: compose config failed" >&2; exit 1; }
  cat "$PROBE_ENVFILE"
  exit 0
fi
if [[ $args == "exec -T db pg_isready -U poke -q" ]]; then
  [[ -z ${PROBE_DOCKER_HANG-} ]] || exec sleep 600
  [[ ${PROBE_DB:-up} == up ]] && exit 0
  sleep "${PROBE_DB_DELAY:-0}"
  exit 2
fi
if [[ $args == "exec -T db pg_dump -U poke -d poke --format=custom" ]]; then
  [[ -z ${PROBE_DUMP_SLOW-} ]] || sleep "$PROBE_DUMP_SLOW"
  [[ -z ${PROBE_DUMP_FAIL-} ]] || { echo 'pg_dump: error: connection to server failed: FATAL:  password authentication failed for user "poke"' >&2; exit 1; }
  if [[ -n ${PROBE_DUMP_FILE-} ]]; then cat "$PROBE_DUMP_FILE"; else printf 'PGDMP-stand-in-dump'; fi
  exit 0
fi
if [[ $args == run* ]]; then
  [[ -z ${PROBE_RUN_SLOW-} ]] || sleep "$PROBE_RUN_SLOW"
  [[ -z ${PROBE_RUN_STDOUT-} ]] || printf '%s\n' "$PROBE_RUN_STDOUT"
  [[ -z ${PROBE_RUN_STDERR-} ]] || printf '%b\n' "$PROBE_RUN_STDERR" >&2
  exit "${PROBE_RUN_STATUS:-0}"
fi
exit 0
