#!/usr/bin/env bash
# Two built API processes on one database (both timers live), then the writes limit and a declined key's replay.
set -u
cd /tmp/tmp.sN95cKdYOH/clone
OUT=/tmp/tmp.sN95cKdYOH/logs/twoproc; mkdir -p $OUT
p1=$(npm run -s dev:env -- --get PORT); p2=$(npm run -s dev:env -- --get POKE_WEB_PORT); dbname=$(npm run -s dev:env -- --get POKE_DB_NAME)
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$dbname" -v ON_ERROR_STOP=1 "$@"; }
for p in $p1 $p2; do
  ( cd apps/api && PORT=$p node --env-file-if-exists=../../.env dist/main.js; echo "exit=$?" ) > $OUT/api-$p.log 2>&1 &
done
for p in $p1 $p2; do for i in $(seq 1 60); do curl -sf "localhost:$p/api/v1/readyz" >/dev/null && break; sleep 0.5; done; done
B="http://localhost:$p1/api/v1"
OWNER=$(curl -s -X POST "$B/demo/sandboxes" | jq -r .accessToken)
SOUP=$(curl -s "$B/products/miso-soup" | jq -r .id)
BODY=$(jq -nc --arg p "$SOUP" '{paymentMethod:"SIMULATED_CARD",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street, District 1",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')
place() { curl -s -X POST "$B/orders" -H "authorization: Bearer $OWNER" -H 'content-type: application/json' -H "idempotency-key: $1" --data "$BODY"; }
ids=()
for n in $(seq 1 12); do ids+=("$(place "$(cat /proc/sys/kernel/random/uuid)" | jq -r .id)"); done
in_list=$(printf "'%s'," "${ids[@]}" | sed 's/,$//')
psqlc -q -c "UPDATE orders SET created_at = now() - interval '20 minutes' WHERE id IN ($in_list)"
start=$(date +%s)
for i in $(seq 1 60); do
  [ "$(psqlc -At -c "SELECT count(*) FROM orders WHERE id IN ($in_list) AND status = 'CANCELLED'")" = 12 ] && sleep 5 && break; sleep 2
done
{
echo "12 aged card orders, two API processes on ports $p1 and $p2; all cancelled after $(( $(date +%s) - start )) s"
psqlc -At -c "SELECT o.status || '/' || p.status || ' v' || o.version || ' events=' || (SELECT count(*) FROM order_events e WHERE e.order_id = o.id) || ' cancel_events=' || (SELECT count(*) FROM order_events e WHERE e.order_id = o.id AND e.\"to\" = 'CANCELLED') AS s, count(*) FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.id IN ($in_list) GROUP BY 1"
for p in $p1 $p2; do echo "process $p: $(sed 's/\x1b\[[0-9;]*m//g' $OUT/api-$p.log | grep -oE 'payment_expiry cutoff=[^ ]+ expired=[0-9]+' | tr '\n' ' ') skipped=$(grep -c payment_expiry_skipped $OUT/api-$p.log) codes=$(grep -oE 'payment_expiry_skipped orderId=[^ ]+ code=[A-Z_0-9]+' $OUT/api-$p.log | awk -F'code=' '{print $2}' | sort | uniq -c | tr '\n' ' ')"; done
} > $OUT/01-two-processes.txt

key=$(cat /proc/sys/kernel/random/uuid)
first=$(place "$key"); oid=$(echo "$first" | jq -r .id)
declined=$(curl -s -X POST "$B/payments/$oid/simulate" -H "authorization: Bearer $OWNER" -H 'content-type: application/json' --data '{"outcome":"decline"}')
replay_code=$(curl -s -o $OUT/.replay -w '%{http_code}' -X POST "$B/orders" -H "authorization: Bearer $OWNER" -H 'content-type: application/json' -H "idempotency-key: $key" --data "$BODY")
{
echo "first place: $(echo "$first" | jq -c '{status,paymentStatus}')"
echo "decline: $(echo "$declined" | jq -c '{status,paymentStatus}')"
echo "replay same key + body: HTTP $replay_code $(jq -c '{id,status,paymentStatus}' $OUT/.replay); same id: $([ "$(jq -r .id $OUT/.replay)" = "$oid" ] && echo yes || echo no); identical to the decline response: $([ "$(jq -S . $OUT/.replay)" = "$(echo "$declined" | jq -S .)" ] && echo yes || echo no)"
} > $OUT/02-declined-replay.txt

RL=$(curl -s -X POST "$B/demo/sandboxes" | jq -r .accessToken)
rid=$(curl -s -X POST "$B/orders" -H "authorization: Bearer $RL" -H 'content-type: application/json' -H "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" --data "$BODY" | jq -r .id)
codes=()
for i in $(seq 1 62); do codes+=("$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/payments/$rid/simulate" -H "authorization: Bearer $RL" -H 'content-type: application/json' --data '{"outcome":"succeed"}')"); done
echo "1 POST /orders then 62 simulate calls by one user within $(( $(date +%s) - start )) s window; codes in order: ${codes[*]}" > $OUT/03-writes-limit.txt
printf '%s\n' "${codes[@]}" | sort | uniq -c >> $OUT/03-writes-limit.txt
first429=$(for i in "${!codes[@]}"; do [ "${codes[$i]}" = 429 ] && { echo $((i+2)); break; }; done)
echo "first 429 at write number $first429 (counting the POST /orders as write 1)" >> $OUT/03-writes-limit.txt

for p in $p1 $p2; do pid=$(ss -ltnp | grep ":$p " | grep -oE 'pid=[0-9]+' | head -1 | cut -d= -f2); kill -TERM "$pid"; done
sleep 3; grep -h '^exit=' $OUT/api-*.log >> $OUT/01-two-processes.txt
rm -f $OUT/.replay
cat $OUT/01-two-processes.txt $OUT/02-declined-replay.txt $OUT/03-writes-limit.txt
