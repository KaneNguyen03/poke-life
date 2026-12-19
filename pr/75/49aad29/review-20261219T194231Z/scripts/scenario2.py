import json, os, sys, uuid, urllib.request
sys.path.insert(0, '<scratch>/mut')
import metrics as M

T = json.load(open('<scratch>/live/tokens.json'))
TODAY = os.environ['TODAY']
FROM30 = os.environ['FROM30']


def call(method, path, token=None, body=None, headers=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(f'http://localhost:{M.PORT}/api/v1{path}', data=data, method=method)
    if body is not None:
        req.add_header('content-type', 'application/json')
    if token:
        req.add_header('authorization', f'Bearer {token}')
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req) as res:
            raw = res.read()
            return res.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw.decode()[:200]


s, real = call('POST', '/auth/login', body={'email': 'admin@dev.poke', 'password': os.environ['DEV_PASSWORD']}, headers={'x-poke-slot': 'admin'})
assert s == 200, (s, real)
T['real_admin'] = {'sandbox': None, 'token': real['accessToken']}
json.dump(T, open('<scratch>/live/tokens.json', 'w'))
A, B = T['demoA_admin'], T['demoB_admin']

print('## 1. who sees what: GET /admin/stats for the last 30 days')
for who in ['real_admin', 'demoA_admin', 'demoB_admin', 'demoA_customer', 'signed_out']:
    tok = T.get(who, {}).get('token')
    st, body = call('GET', f'/admin/stats?from={FROM30}&to={TODAY}', tok)
    code = body.get('code') if isinstance(body, dict) else None
    print(f'{who}: HTTP {st} {code or ""}')
for who in ['real_admin', 'demoA_admin', 'demoB_admin']:
    M.compare(f'[30d/{who}]', FROM30, TODAY, T[who]['sandbox'], T[who]['token'])

products = {p['slug']: p for p in call('GET', '/products')[1]}
fee = 15000


def place(cust, slug, qty, method='CASH_ON_DELIVERY'):
    total = products[slug]['priceVnd'] * qty + fee
    body = {'paymentMethod': method, 'contactName': 'Lan Anh', 'phone': '0900 111 222', 'address': '3 Đường số 1, Quận 1',
            'lines': [{'kind': 'PRODUCT', 'productId': products[slug]['id'], 'quantity': qty}], 'expectedTotalVnd': total}
    st, o = call('POST', '/orders', T[cust]['token'], body, {'idempotency-key': str(uuid.uuid4())})
    assert st == 201, (st, o)
    return o


def deliver(admin, oid):
    for to in ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']:
        st, o = call('POST', f'/admin/orders/{oid}/transition', T[admin]['token'], {'to': to})
        assert st == 200, (to, st, o)


def today(admin):
    st, v = call('GET', f'/admin/stats?from={TODAY}&to={TODAY}', T[admin]['token'])
    assert st == 200, (st, v)
    return {'revenue': v['revenueByDay'][0]['revenueVnd'], **{k: n for k, n in v['ordersByStatus'].items() if n}, 'avg': v['averageOrderVnd'],
            'top': [f"{r['nameEn']} {r['count']}" for r in v['topProducts']], 'kcal': v['averageBowlKcal']}


print('\n## 2. sandbox B delivers an order; A must not see it')
a0, b0, r0 = today('demoA_admin'), today('demoB_admin'), today('real_admin')
ob = place('demoB_customer', 'gyoza', 2)
deliver('demoB_admin', ob['id'])
a1, b1, r1 = today('demoA_admin'), today('demoB_admin'), today('real_admin')
print('B order total', ob['totalVnd'])
for name, x, y in [('A', a0, a1), ('B', b0, b1), ('real', r0, r1)]:
    print(f'{name}: before {x}\n{name}: after  {y}')
st, _ = call('POST', f"/admin/orders/{ob['id']}/transition", A['token'], {'to': 'CANCELLED', 'reason': 'x'})
print('A admin transitions B order:', st)

print('\n## 3. which metrics move (demo A, today)')
steps = []
s0 = today('demoA_admin')
o1 = place('demoA_customer', 'miso-soup', 1); deliver('demoA_admin', o1['id'])
s1 = today('demoA_admin')
o2 = place('demoA_customer', 'gyoza', 1)
st, _ = call('POST', f"/orders/{o2['id']}/cancel", T['demoA_customer']['token'])
assert st == 200
s2 = today('demoA_admin')
o3 = place('demoA_customer', 'matcha-mochi', 1, 'SIMULATED_CARD')
s3 = today('demoA_admin')
for label, s in [('start', s0), (f"after DELIVERED {o1['totalVnd']}", s1), (f"after CANCELLED {o2['totalVnd']}", s2), (f"after AWAITING_PAYMENT {o3['totalVnd']} ({o3['status']})", s3)]:
    print(f'{label}: {s}')

print('\n## 4. boundary orders in sandbox A (created_at moved with SQL)')
marks = [('2026-11-30T16:59:59Z', 'DELIVERED', 'miso-soup', 1), ('2026-11-30T17:00:00Z', 'DELIVERED', 'gyoza', 1),
         ('2026-11-30T23:30:00Z', 'DELIVERED', 'matcha-mochi', 3), ('2026-12-01T23:30:00Z', 'CANCELLED', 'salted-edamame', 1)]
for at, status, slug, qty in marks:
    o = place('demoA_customer', slug, qty)
    if status == 'DELIVERED':
        deliver('demoA_admin', o['id'])
    else:
        assert call('POST', f"/orders/{o['id']}/cancel", T['demoA_customer']['token'])[0] == 200
    M.sql(f"UPDATE orders SET created_at = TIMESTAMP '{at[:-1].replace('T', ' ')}' WHERE id = '{o['id']}'")
    print('moved', o['number'], status, slug, qty, o['totalVnd'], 'to', at)
for frm, to in [('2026-11-28', '2026-12-02'), ('2026-11-30', '2026-11-30'), ('2026-12-01', '2026-12-01'), ('2026-12-02', '2026-12-02'), ('2026-11-26', '2026-12-04')]:
    for who in ['real_admin', 'demoA_admin', 'demoB_admin']:
        M.compare(f'[{frm}..{to}/{who}]', frm, to, T[who]['sandbox'], T[who]['token'])

print('\n## 5. ranges and inputs (real admin)')
for q in ['from=2026-12-19&to=2026-12-19', 'from=2025-12-21&to=2026-12-20', 'from=2025-12-20&to=2026-12-20',
          'from=2026-12-03&to=2026-12-01', 'from=2026-12-01&to=2026-13-01', 'from=2026-02-30&to=2026-03-01', 'from=garbage&to=2026-12-01',
          'from=2026-12-01', 'from=2026-12-01&to=2026-12-02&sandbox=x', 'from=0000-01-01&to=0000-01-02', 'from=0001-01-01&to=0001-01-01',
          'from=9999-12-31&to=9999-12-31', 'from=1975-06-12&to=1975-06-14', 'from=2026-03-08&to=2026-03-08', 'from=2026-10-25&to=2026-10-25',
          "from=2026-12-01'--&to=2026-12-02", 'from=2026-12-01&from=2026-12-02&to=2026-12-03']:
    st, v = call('GET', f'/admin/stats?{q}', T['real_admin']['token'])
    desc = f"{len(v['revenueByDay'])} days" if st == 200 else (v.get('code') if isinstance(v, dict) else v)
    print(f'{q}: HTTP {st} {desc}')
