// usage: node visitor.mjs <label> [orders]  -> creates a sandbox, places N orders, prints sandbox id
const base = 'http://127.0.0.1:3000/api/v1';
const headers = {
  'content-type': 'application/json',
  origin: 'https://poke.kanenguyen.com',
  'x-requested-with': 'poke-web',
  'x-poke-slot': 'customer',
};
const [, , label, count = '1'] = process.argv;
const created = await fetch(`${base}/demo/sandboxes`, { method: 'POST', headers });
const session = await created.json();
if (created.status !== 201 && created.status !== 200) {
  console.log(JSON.stringify({ label, sandboxStatus: created.status, code: session.code }));
  process.exit(1);
}
const auth = { ...headers, authorization: `Bearer ${session.accessToken}` };
const products = await (await fetch(`${base}/products`, { headers })).json();
const product = (products.items ?? products).find((p) => p.slug === 'classic-salmon');
const statuses = [];
for (let n = 0; n < Number(count); n += 1) {
  const response = await fetch(`${base}/orders`, {
    method: 'POST',
    headers: { ...auth, 'idempotency-key': crypto.randomUUID() },
    body: JSON.stringify({
      paymentMethod: 'CASH_ON_DELIVERY',
      contactName: `QA ${label}`,
      phone: '0900 000 999',
      address: `${label} street`,
      lines: [{ kind: 'PRODUCT', productId: product.id, quantity: 1 }],
      expectedTotalVnd: product.priceVnd + 15000,
    }),
  });
  statuses.push(response.status);
  if (response.status !== 201) console.error(JSON.stringify(await response.json()));
}
console.log(JSON.stringify({ label, sandbox: session.sandbox.id, orderStatuses: [...new Set(statuses)], orders: statuses.length }));
