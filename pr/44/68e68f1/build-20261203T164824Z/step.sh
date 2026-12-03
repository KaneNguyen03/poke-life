#!/usr/bin/env bash
set -u
log=$1
shift
until awk '{exit !($1 <= 4)}' /proc/loadavg; do uptime >> "$log"; sleep 30; done
{
  uptime
  printf '$'; printf ' %q' "$@"; printf '\n'
  "$@"
  result=$?
  echo "exit=$result"
  exit "$result"
} >> "$log" 2>&1
