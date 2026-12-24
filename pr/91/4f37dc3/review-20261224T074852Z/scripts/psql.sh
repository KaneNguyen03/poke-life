#!/usr/bin/env bash
# usage: psql.sh <db> <sql>
cd <scratch>/clone && <scratch>/bin/clean scripts/docker.sh compose -p poke-life-rehearsal -f infra/compose.prod.yml exec -T db psql -U poke -d "$1" -v ON_ERROR_STOP=1 -qtA -c "$2"
