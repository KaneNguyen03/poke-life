import json, subprocess, sys, urllib.request
from decimal import Decimal, ROUND_HALF_UP

CLONE = '<scratch>/clone'
SEED = '00000000-5eed-4000-8000-000000000001'


def env(name):
    return subprocess.run(['npm', 'run', '-s', 'dev:env', '--', '--get', name], cwd=CLONE,
                          capture_output=True, text=True, check=True).stdout.strip()


PORT = env('PORT')
DB = env('POKE_DB_NAME')


def sql(query):
    r = subprocess.run(['scripts/docker.sh', 'compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db',
                        'psql', '-U', 'poke', '-d', DB, '-At', '-F', '\t', '-v', 'ON_ERROR_STOP=1', '-c', query],
                       cwd=CLONE, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(r.stderr)
    return [line.split('\t') for line in r.stdout.splitlines() if line]


def api(path, token):
    req = urllib.request.Request(f'http://localhost:{PORT}/api/v1{path}')
    if token:
        req.add_header('authorization', f'Bearer {token}')
    try:
        with urllib.request.urlopen(req) as res:
            return res.status, json.loads(res.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'null')


def mine(frm, to, sandbox):
    scope = 'TRUE' if sandbox is None else f"o.sandbox_id IN ('{sandbox}', '{SEED}')"
    day = "(o.created_at + interval '7 hours')::date"
    rng = f"{scope} AND {day} BETWEEN DATE '{frm}' AND DATE '{to}'"
    dl = f"o.status = 'DELIVERED' AND {rng}"
    days = sql(f"SELECT d::date::text FROM generate_series(DATE '{frm}', DATE '{to}', interval '1 day') d ORDER BY 1")
    rev = dict(sql(f"SELECT {day}::text, sum(o.total_vnd) FROM orders o WHERE {dl} GROUP BY 1"))
    revenue = [{'day': d, 'revenueVnd': int(rev.get(d, 0))} for (d,) in days]
    by = {s: 0 for s in ['AWAITING_PAYMENT', 'PLACED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']}
    for s, c in sql(f"SELECT o.status, count(*) FROM orders o WHERE {rng} GROUP BY 1"):
        by[s] = int(c)
    tot, cnt = sql(f"SELECT coalesce(sum(o.total_vnd), 0), count(*) FROM orders o WHERE {dl}")[0]
    avg = None if int(cnt) == 0 else int((Decimal(tot) / Decimal(cnt)).quantize(Decimal(1), ROUND_HALF_UP))
    prods = sql(f"SELECT p.name_en, sum(l.quantity) FROM orders o, order_lines l, products p WHERE l.order_id = o.id AND p.id = l.product_id AND {dl} GROUP BY p.name_en")
    prods = sorted(((n, int(c)) for n, c in prods), key=lambda x: (-x[1], x[0]))[:5]
    ings = sql(f"SELECT i.name_en, sum(li.portions * l.quantity) FROM orders o, order_lines l, order_line_ingredients li, ingredients i WHERE l.order_id = o.id AND li.order_line_id = l.id AND i.id = li.ingredient_id AND l.kind = 'CUSTOM_BOWL' AND {dl} GROUP BY i.name_en")
    ings = sorted(((n, int(c)) for n, c in ings), key=lambda x: (-x[1], x[0]))[:5]
    kcal_rows = sql(f"SELECT l.id, l.quantity, l.unit_kcal, (SELECT sum(li.kcal_per_portion * li.portions) FROM order_line_ingredients li WHERE li.order_line_id = l.id) FROM orders o JOIN order_lines l ON l.order_id = o.id WHERE l.kind = 'CUSTOM_BOWL' AND {dl}")
    bowls = sum(int(q) for _, q, _, _ in kcal_rows)
    kcal_sum = sum(int(q) * int(k) for _, q, _, k in kcal_rows)
    unit_mismatch = [i for i, _, u, k in kcal_rows if int(u) != int(k)]
    kcal = None if bowls == 0 else int((Decimal(kcal_sum) / Decimal(bowls)).quantize(Decimal(1), ROUND_HALF_UP))
    return {
        'revenueByDay': revenue, 'ordersByStatus': by, 'averageOrderVnd': avg,
        'topProducts': [f'{n} {c}' for n, c in prods], 'topIngredients': [f'{n} {c}' for n, c in ings],
        'averageBowlKcal': kcal, '_bowlLinesWhoseUnitKcalDiffersFromIngredients': len(unit_mismatch),
    }


def compare(label, frm, to, sandbox, token):
    status, body = api(f'/admin/stats?from={frm}&to={to}', token)
    m = mine(frm, to, sandbox)
    if status != 200:
        print(f'{label} {frm}..{to}: API {status} {body}')
        return False
    got = dict(body)
    got['topProducts'] = [f"{r['nameEn']} {r['count']}" for r in body['topProducts']]
    got['topIngredients'] = [f"{r['nameEn']} {r['count']}" for r in body['topIngredients']]
    ok = True
    for key in ['revenueByDay', 'ordersByStatus', 'averageOrderVnd', 'topProducts', 'topIngredients', 'averageBowlKcal']:
        same = got[key] == m[key]
        ok &= same
        if key == 'revenueByDay':
            shown = f"{len(m[key])} days, total mine {sum(d['revenueVnd'] for d in m[key])} api {sum(d['revenueVnd'] for d in got[key])}, per-day equal={same}"
        else:
            shown = f"mine {m[key]} | api {got[key]}"
        print(f"{label} {frm}..{to} {key}: {'EQUAL' if same else 'DIFFERENT'}: {shown}")
    print(f"{label} {frm}..{to} bowl lines whose unit_kcal differs from their ingredients: {m['_bowlLinesWhoseUnitKcalDiffersFromIngredients']}")
    return ok


if __name__ == '__main__':
    tokens = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
    ranges = json.loads(sys.argv[2]) if len(sys.argv) > 2 else []
    allok = True
    for label, frm, to in ranges:
        for who, info in tokens.items():
            allok &= compare(f'[{label}/{who}]', frm, to, info.get('sandbox'), info['token'])
    print('ALL EQUAL' if allok else 'SOME DIFFERENT')
