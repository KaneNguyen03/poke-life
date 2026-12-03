#!/usr/bin/env bash
# $1 = sigterm | dblost. A run of the expiry job is held in flight by an 8 s pg_sleep trigger on one order.
set -u
mode=$1
cd /tmp/tmp.sN95cKdYOH/clone
OUT=/tmp/tmp.sN95cKdYOH/logs/process; mkdir -p $OUT
api=$(npm run -s dev:env -- --get PORT); dbname=$(npm run -s dev:env -- --get POKE_DB_NAME)
B="http://localhost:$api/api/v1"
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$dbname" -v ON_ERROR_STOP=1 "$@"; }
log=$OUT/$mode-api.log
( cd apps/api && node --env-file-if-exists=../../.env dist/main.js; echo "exit=$? at $(date +%s.%N)" ) > $log 2>&1 &
for i in $(seq 1 60); do curl -sf "$B/readyz" >/dev/null && break; sleep 0.5; done
pid=$(ss -ltnp | grep ":$api " | grep -oE 'pid=[0-9]+' | head -1 | cut -d= -f2)
OWNER=$(curl -s -X POST "$B/demo/sandboxes" | jq -r .accessToken)
SOUP=$(curl -s "$B/products/miso-soup" | jq -r .id)
ids=()
for n in 1 2 3; do
  ids+=("$(curl -s -X POST "$B/orders" -H "authorization: Bearer $OWNER" -H 'content-type: application/json' -H "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" \
    --data "$(jq -nc --arg p "$SOUP" '{paymentMethod:"SIMULATED_CARD",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street, District 1",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')" | jq -r .id)")
done
in_list="'${ids[0]}','${ids[1]}','${ids[2]}'"
psqlc -q <<SQL > $OUT/$mode-plant.txt 2>&1
UPDATE orders SET created_at = now() - interval '22 minutes' WHERE id = '${ids[0]}';
UPDATE orders SET created_at = now() - interval '21 minutes' WHERE id = '${ids[1]}';
UPDATE orders SET created_at = now() - interval '20 minutes' WHERE id = '${ids[2]}';
CREATE OR REPLACE FUNCTION qa_slow() RETURNS trigger LANGUAGE plpgsql AS \$\$ BEGIN PERFORM pg_sleep(${QA_SLEEP:-8}); RETURN NEW; END \$\$;
DROP TRIGGER IF EXISTS qa_slow ON orders;
CREATE TRIGGER qa_slow BEFORE UPDATE ON orders FOR EACH ROW WHEN (OLD.id = '${ids[0]}'::uuid) EXECUTE FUNCTION qa_slow();
SQL
for i in $(seq 1 90); do
  [ "$(psqlc -At -c "SELECT count(*) FROM pg_stat_activity WHERE wait_event = 'PgSleep'")" = 1 ] && break; sleep 1
done
t_sleep=$(date +%s.%N)
echo "run in flight (pg_sleep seen) at $t_sleep" > $OUT/$mode-timeline.txt
if [ "$mode" = sigterm ]; then
  kill -TERM "$pid"; t_term=$(date +%s.%N); echo "SIGTERM sent at $t_term" >> $OUT/$mode-timeline.txt
  for i in $(seq 1 60); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
  echo "process gone at $(date +%s.%N)" >> $OUT/$mode-timeline.txt
  grep -E '^exit=' $log >> $OUT/$mode-timeline.txt
else
  sleep 1
  scripts/docker.sh compose -f infra/compose.dev.yml stop db > $OUT/$mode-dbstop.txt 2>&1
  echo "db stopped at $(date +%s.%N)" >> $OUT/$mode-timeline.txt
  sleep 70
  echo "after 70 s with no db: readyz $(curl -s -o /dev/null -w '%{http_code}' $B/readyz) healthz $(curl -s -o /dev/null -w '%{http_code}' $B/healthz) pid alive $(kill -0 $pid 2>/dev/null && echo yes || echo no)" >> $OUT/$mode-timeline.txt
  npm run db:up > $OUT/$mode-dbup.txt 2>&1; echo "db up again at $(date +%s.%N) exit $?" >> $OUT/$mode-timeline.txt
  for i in $(seq 1 45); do
    [ "$(psqlc -At -c "SELECT count(*) FROM orders WHERE id IN ($in_list) AND status = 'CANCELLED'" 2>/dev/null)" = 3 ] && break; sleep 2
  done
  echo "all three cancelled check at $(date +%s.%N); readyz $(curl -s -o /dev/null -w '%{http_code}' $B/readyz)" >> $OUT/$mode-timeline.txt
  kill -TERM "$pid"; for i in $(seq 1 60); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
  grep -E '^exit=' $log >> $OUT/$mode-timeline.txt
fi
psqlc -At -c "SELECT o.id, o.status, o.version, p.status, (SELECT count(*) FROM order_events e WHERE e.order_id = o.id) FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.id IN ($in_list) ORDER BY o.created_at" > $OUT/$mode-rows.txt 2>&1
psqlc -q -c "DROP TRIGGER IF EXISTS qa_slow ON orders" -c "DROP FUNCTION IF EXISTS qa_slow()" >> $OUT/$mode-plant.txt 2>&1
cat $OUT/$mode-timeline.txt $OUT/$mode-rows.txt
sed 's/\x1b\[[0-9;]*m//g' $log | grep -vE '^\s+at ' | grep -E 'payment_expiry|ERROR|WARN|exit=|Error' | cut -c1-220
