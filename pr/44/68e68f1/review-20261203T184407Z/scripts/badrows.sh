#!/usr/bin/env bash
# Bad rows written straight into this clone's database, then the running API's expiry timer and routes.
set -u
cd /tmp/tmp.sN95cKdYOH/clone
OUT=/tmp/tmp.sN95cKdYOH/logs/badrows; mkdir -p $OUT
api=$(npm run -s dev:env -- --get PORT); dbname=$(npm run -s dev:env -- --get POKE_DB_NAME)
B="http://localhost:$api/api/v1"; ORIGIN="http://localhost:$(npm run -s dev:env -- --get POKE_WEB_PORT)"
psqlc() { scripts/docker.sh compose -f infra/compose.dev.yml exec -T db psql -U poke -d "$dbname" -v ON_ERROR_STOP=1 "$@"; }
SOUP=$(curl -s "$B/products/miso-soup" | jq -r .id)
J=$(mktemp -d -p /tmp/tmp.sN95cKdYOH)
OWNER=$(curl -s -X POST "$B/demo/sandboxes" | jq -r .accessToken)
curl -s -o /dev/null -X POST "$B/demo/sandboxes/current/admin-session" -H "authorization: Bearer $OWNER" -c "$J/a"
ADMIN=$(curl -s -X POST "$B/auth/refresh" -b "$J/a" -H 'x-poke-slot: admin' -H "origin: $ORIGIN" -H 'x-requested-with: poke-web' | jq -r .accessToken)
rm -rf -- "$J"
order() { curl -s -X POST "$B/orders" -H "authorization: Bearer $OWNER" -H 'content-type: application/json' -H "idempotency-key: $(cat /proc/sys/kernel/random/uuid)" \
  --data "$(jq -nc --arg p "$SOUP" '{paymentMethod:"SIMULATED_CARD",contactName:"Fictional Customer",phone:"0900 000 000",address:"1 Fictional Street, District 1",lines:[{kind:"PRODUCT",productId:$p,quantity:1}],expectedTotalVnd:40000}')" | jq -r .id; }
declare -A O
for k in placed_pending no_payment unknown_method awaiting_failed refused good1 good2; do O[$k]=$(order); done
for k in "${!O[@]}"; do echo "$k ${O[$k]}"; done | sort > $OUT/ids.txt
{
psqlc <<SQL
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'QA_UNKNOWN';
SQL
psqlc <<SQL
BEGIN;
UPDATE orders SET created_at = now() - interval '20 minutes' WHERE id IN ('${O[placed_pending]}','${O[no_payment]}','${O[unknown_method]}','${O[awaiting_failed]}','${O[good1]}','${O[good2]}');
UPDATE orders SET created_at = now() - interval '21 minutes' WHERE id = '${O[refused]}';
UPDATE orders SET status = 'PLACED' WHERE id = '${O[placed_pending]}';
DELETE FROM payments WHERE order_id = '${O[no_payment]}';
UPDATE payments SET method = 'QA_UNKNOWN' WHERE order_id = '${O[unknown_method]}';
UPDATE payments SET status = 'FAILED' WHERE order_id = '${O[awaiting_failed]}';
CREATE FUNCTION qa_refuse() RETURNS trigger LANGUAGE plpgsql AS \$\$ BEGIN RAISE EXCEPTION 'qa injected failure'; END \$\$;
CREATE TRIGGER qa_refuse BEFORE UPDATE ON orders FOR EACH ROW WHEN (OLD.id = '${O[refused]}'::uuid) EXECUTE FUNCTION qa_refuse();
COMMIT;
SQL
} > $OUT/01-plant.txt 2>&1
state() { psqlc -At -c "SELECT o.id, o.status, o.version, coalesce(p.method::text,'-'), coalesce(p.status::text,'-'), (SELECT count(*) FROM order_events e WHERE e.order_id = o.id), o.updated_at FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE o.id IN ($(for k in "${!O[@]}"; do printf "'%s'," "${O[$k]}"; done | sed 's/,$//')) ORDER BY o.id"; }
state > $OUT/02-before.txt
start=$(wc -l < /tmp/tmp.Ghb9vxVMJ1/api.log)
for i in $(seq 1 70); do sleep 2; tail -n +$((start+1)) /tmp/tmp.Ghb9vxVMJ1/api.log | grep -q 'payment_expiry cutoff' && break; done
sleep 1
tail -n +$((start+1)) /tmp/tmp.Ghb9vxVMJ1/api.log > $OUT/03-api-log-tick.txt
state > $OUT/04-after-tick.txt
curl -s -o /dev/null -w 'healthz %{http_code}\n' "$B/../../healthz" >> $OUT/04-after-tick.txt 2>&1 || true
curl -s -w '\nreadyz %{http_code}\n' "localhost:$api/api/v1/readyz" >> $OUT/04-after-tick.txt
r() { echo "$1 -> $(curl -s -w ' %{http_code}' -X "$2" "$B$3" -H "authorization: Bearer $4" -H 'content-type: application/json' ${5:+--data "$5"} | jq -Rc 'split(" ") | {body: (.[0:-1]|join(" ")|fromjson? // .), http: .[-1]} | {http, code: .body.code, detail: .body.detail}')"; }
start=$(wc -l < /tmp/tmp.Ghb9vxVMJ1/api.log)
{
r "admin PREPARING placed_pending" POST "/admin/orders/${O[placed_pending]}/transition" "$ADMIN" '{"to":"PREPARING"}'
r "admin CANCELLED placed_pending" POST "/admin/orders/${O[placed_pending]}/transition" "$ADMIN" '{"to":"CANCELLED"}'
r "owner cancel placed_pending" POST "/orders/${O[placed_pending]}/cancel" "$OWNER"
r "owner simulate placed_pending" POST "/payments/${O[placed_pending]}/simulate" "$OWNER" '{"outcome":"succeed"}'
r "owner cancel no_payment" POST "/orders/${O[no_payment]}/cancel" "$OWNER"
r "owner simulate no_payment" POST "/payments/${O[no_payment]}/simulate" "$OWNER" '{"outcome":"succeed"}'
r "owner GET no_payment" GET "/orders/${O[no_payment]}" "$OWNER"
r "owner simulate unknown_method" POST "/payments/${O[unknown_method]}/simulate" "$OWNER" '{"outcome":"succeed"}'
r "owner cancel unknown_method" POST "/orders/${O[unknown_method]}/cancel" "$OWNER"
r "owner GET unknown_method" GET "/orders/${O[unknown_method]}" "$OWNER"
r "owner cancel awaiting_failed" POST "/orders/${O[awaiting_failed]}/cancel" "$OWNER"
r "owner simulate awaiting_failed" POST "/payments/${O[awaiting_failed]}/simulate" "$OWNER" '{"outcome":"succeed"}'
} > $OUT/05-routes.txt 2>&1
sleep 1
tail -n +$((start+1)) /tmp/tmp.Ghb9vxVMJ1/api.log > $OUT/06-api-log-routes.txt
state > $OUT/07-after-routes.txt
psqlc -c "DROP TRIGGER qa_refuse ON orders" -c "DROP FUNCTION qa_refuse()" > $OUT/08-unplant.txt 2>&1
cat $OUT/ids.txt
