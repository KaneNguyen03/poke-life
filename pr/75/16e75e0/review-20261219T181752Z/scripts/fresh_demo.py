import http.cookiejar, json, os, subprocess, sys, urllib.request
sys.path.insert(0, '<scratch>/mut')
import metrics as M

WEB_ORIGIN = os.environ['WEB_ORIGIN']
COOKIES = {}
VISITOR = os.environ['VISITOR']
BASE = f'http://localhost:{M.PORT}/api/v1'


def call(method, path, token=None, slot=None, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header('origin', WEB_ORIGIN)
    req.add_header('x-requested-with', 'poke-web')
    req.add_header('cf-connecting-ip', VISITOR)
    if COOKIES:
        req.add_header('cookie', '; '.join(f'{k}={v}' for k, v in COOKIES.items()))
    if body is not None:
        req.add_header('content-type', 'application/json')
    if token:
        req.add_header('authorization', f'Bearer {token}')
    if slot:
        req.add_header('x-poke-slot', slot)
    try:
        with urllib.request.urlopen(req) as r:
            for h in r.headers.get_all('set-cookie') or []:
                k, _, rest = h.partition('=')
                COOKIES[k.strip()] = rest.split(';', 1)[0]
            raw = r.read()
            return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:200]


st, demo = call('POST', '/demo/sandboxes')
print('POST /demo/sandboxes', st)
sid = demo['sandbox']['id']
cust = demo['accessToken']
print('fresh demo C created; expires', demo['sandbox']['expiresAt'])
print('customer GET /orders (history):', *call('GET', '/orders', cust))
st, _ = call('POST', '/demo/sandboxes/current/admin-session', cust)
print('admin-session', st)
st, ref = call('POST', '/auth/refresh', slot='admin')
print('admin refresh', st)
adm = ref['accessToken']
board = {}
for s in ['AWAITING_PAYMENT', 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']:
    st, rows = call('GET', f'/admin/orders?status={s}', adm)
    own = sum(1 for r in rows if True) if st == 200 else None
    board[s] = len(rows) if st == 200 else st
print('demo C board (cards per column, limit 50):', board)
st, rows = call('GET', '/admin/orders?status=DELIVERED', adm)
print('Delivered column: first card', f"#{rows[0]['number']} {rows[0]['createdAt'][:10]}", 'last card', f"#{rows[-1]['number']} {rows[-1]['createdAt'][:10]}")
print('SQL: orders with sandbox_id = demo C:', M.sql(f"SELECT count(*) FROM orders WHERE sandbox_id = '{sid}'")[0][0])
print('SQL: orders in the seed sandbox:', M.sql(f"SELECT count(*) FROM orders WHERE sandbox_id = '{M.SEED}'")[0][0])
print('SQL: sandboxes alive:', M.sql("SELECT count(*) FROM sandboxes")[0][0])
json.dump({'sandbox': sid}, open('<scratch>/live/demoC.json', 'w'))
