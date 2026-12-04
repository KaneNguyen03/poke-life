#!/usr/bin/env bash
# Probes against the running built API (production PrismaService: pg pool max 10, connectionTimeoutMillis 1000).
set -u
cd /tmp/tmp.Lr3KYqM6On/clone
OUT=/tmp/tmp.Lr3KYqM6On/logs/probes; mkdir -p $OUT
api=$(npm run -s dev:env -- --get PORT); dbname=$(npm run -s dev:env -- --get POKE_DB_NAME)
B="http://localhost:$api/api/v1"
APILOG=/tmp/tmp.ycmlHxlUKw/api.log
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$dbname" -v ON_ERROR_STOP=1 "$@"; }
PW=$(grep -E '^DEV_ACCOUNT_PASSWORD=' .env.example | cut -d= -f2-)
ADMIN=$(curl -s -X POST "$B/auth/login" -H 'content-type: application/json' -H 'x-poke-slot: admin' --data "$(jq -nc --arg p "$PW" '{email:"admin@dev.poke",password:$p}')" | jq -r .accessToken)
OWNER=$(curl -s -X POST "$B/demo/sandboxes" | jq -r .accessToken)
SOUP=$(curl -s "$B/products/miso-soup" | jq -r .id)
order() { curl -s -X POST "$B/orders" -H "authorization: Bearer $OWNER" -H 'content-type: application/json' -H "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" \
  --data "$(jq -nc --arg p "$SOUP" --arg m "$1" '{paymentMethod:$m,contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street, District 1",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')" | jq -r .id; }
timed() { # label method path token [body] -> "label HTTP code in Ns"
  local t0=$(date +%s.%N) r
  r=$(curl -s -o $OUT/.b -w '%{http_code}' -X "$2" "$B$3" -H "authorization: Bearer $4" -H 'content-type: application/json' ${5:+--data "$5"})
  printf '%s HTTP %s %s in %.1fs\n' "$1" "$r" "$(jq -r '.code // .status // empty' $OUT/.b 2>/dev/null | head -1)" "$(echo "$(date +%s.%N) - $t0" | bc)"
}
rows() { psqlc -At -c "SELECT o.status || ' v' || o.version || ' payment=' || p.status || ' events=' || (SELECT count(*) FROM order_events e WHERE e.order_id = o.id) || ' preparing_events=' || (SELECT count(*) FROM order_events e WHERE e.order_id = o.id AND e.\"to\" = 'PREPARING') FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.id = '$1'"; }

# P1: a transition waiting on a row lock held 8 s; a retry sent at once while the lock is still held.
A=$(order CASH_ON_DELIVERY)
{
echo "P1 order $A before: $(rows $A)"
psqlc -q -c "BEGIN; SELECT id FROM orders WHERE id = '$A' FOR UPDATE; SELECT pg_sleep(8); COMMIT;" > /dev/null 2>&1 &
hold=$!; sleep 0.7
timed "P1 first transition PREPARING (lock held 8 s)" POST "/admin/orders/$A/transition" "$ADMIN" '{"to":"PREPARING"}'
timed "P1 retry sent at once" POST "/admin/orders/$A/transition" "$ADMIN" '{"to":"PREPARING"}'
wait $hold
echo "P1 after: $(rows $A)"
} > $OUT/P1-row-lock-8s.txt 2>&1

# P2: the transition's own UPDATE sleeps 8 s inside Postgres (trigger); the API gives up at 5 s.
C=$(order CASH_ON_DELIVERY)
psqlc -q -c "CREATE OR REPLACE FUNCTION qa_slow() RETURNS trigger LANGUAGE plpgsql AS \$\$ BEGIN PERFORM pg_sleep(8); RETURN NEW; END \$\$" \
  -c "CREATE TRIGGER qa_slow BEFORE UPDATE ON orders FOR EACH ROW WHEN (OLD.id = '$C'::uuid) EXECUTE FUNCTION qa_slow()" > /dev/null
{
echo "P2 order $C before: $(rows $C)"
timed "P2 transition PREPARING (UPDATE sleeps 8 s)" POST "/admin/orders/$C/transition" "$ADMIN" '{"to":"PREPARING"}'
echo "P2 sessions right after the answer: $(psqlc -At -c "SELECT state || ':' || count(*) FROM pg_stat_activity WHERE datname = '$dbname' AND pid <> pg_backend_pid() GROUP BY state ORDER BY 1" | tr '\n' ' ')"
sleep 4
echo "P2 sessions 4 s later: $(psqlc -At -c "SELECT state || ':' || count(*) FROM pg_stat_activity WHERE datname = '$dbname' AND pid <> pg_backend_pid() GROUP BY state ORDER BY 1" | tr '\n' ' ')"
echo "P2 after: $(rows $C)"
timed "P2 GET /readyz after" GET "/readyz" ""
} > $OUT/P2-update-sleeps-8s.txt 2>&1
psqlc -q -c "DROP TRIGGER qa_slow ON orders" > /dev/null

# P3: the expiry job meets the same 8 s UPDATE.
D=$(order SIMULATED_CARD)
psqlc -q -c "UPDATE orders SET created_at = now() - interval '20 minutes' WHERE id = '$D'" \
  -c "CREATE TRIGGER qa_slow BEFORE UPDATE ON orders FOR EACH ROW WHEN (OLD.id = '$D'::uuid) EXECUTE FUNCTION qa_slow()" > /dev/null
start=$(wc -l < $APILOG)
for i in $(seq 1 50); do sleep 2; tail -n +$((start+1)) $APILOG | grep -q "payment_expiry_skipped orderId=$D" && break; done
sleep 4
{
echo "P3 order $D (aged 20 min, its UPDATE sleeps 8 s):"
tail -n +$((start+1)) $APILOG | sed 's/\x1b\[[0-9;]*m//g' | grep -E "payment_expiry" | cut -c1-220
echo "P3 after: $(rows $D)"
} > $OUT/P3-expiry-update-sleeps-8s.txt 2>&1
psqlc -q -c "DROP TRIGGER qa_slow ON orders" -c "DROP FUNCTION qa_slow()" > /dev/null
rm -f $OUT/.b
cat $OUT/P1-row-lock-8s.txt $OUT/P2-update-sleeps-8s.txt $OUT/P3-expiry-update-sleeps-8s.txt
