#!/usr/bin/env bash
# Emits N transactions, each inserting one order of visitor sandbox A and its payment.
A=4cae6a36-6a45-472e-b672-0d5fb0c4bfb8
for i in $(seq 1 "$1"); do
  cat <<SQL
BEGIN;
WITH src AS (SELECT * FROM orders WHERE sandbox_id = '$A' ORDER BY number LIMIT 1),
o AS (
  INSERT INTO orders (id, user_id, status, subtotal_vnd, delivery_fee_vnd, total_vnd, total_kcal,
    contact_name, phone, address, note, idempotency_key, request_hash, updated_at, sandbox_id)
  SELECT gen_random_uuid(), user_id, status, subtotal_vnd, delivery_fee_vnd, total_vnd, total_kcal,
    contact_name, phone, 'writer $i', note, gen_random_uuid()::text, request_hash, now(), sandbox_id
  FROM src RETURNING id, total_vnd)
INSERT INTO payments (id, order_id, method, status, amount_vnd, updated_at)
SELECT gen_random_uuid(), o.id, 'CASH_ON_DELIVERY', 'PENDING', o.total_vnd, now() FROM o;
SELECT pg_sleep(0.01);
COMMIT;
SQL
done
