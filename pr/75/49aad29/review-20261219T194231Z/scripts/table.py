import json, re

S = '<scratch>'
CMD = {
    'int:test/stats/stats.int.test.ts': '`npm run test:int -w @poke-life/api -- test/stats/stats.int.test.ts`',
    'int:prisma/seed/orders.int.test.ts': '`npm run test:int -w @poke-life/api -- prisma/seed/orders.int.test.ts`',
    'planted-selftest': '`node evals/planted/run.test.mjs`',
}
muts = {m['id']: m for m in json.load(open(f'{S}/mut/mutations-r2.json'))}
rows = [l.rstrip('\n').split('\t') for l in open(f'{S}/logs/mutations/summary.tsv')]
print('| # | Wrong change (one at a time, file restored after each) | Command | Result |')
print('| --- | --- | --- | --- |')
for r in rows:
    mid, name, verdict = r[0], r[1], r[2]
    m = muts[mid]
    shown = r[4].split(' | ')[0].replace('×', '').strip() if len(r) > 4 and r[4] else ''
    shown = re.sub(r'\s+(in\s+)?[0-9]+ms$', '', shown)
    if len(shown) > 100:
        shown = shown[:100].rsplit(' ', 1)[0] + ' …'
    res = f"**{verdict.lower()}**" if verdict != 'KILLED' else 'killed'
    if verdict == 'KILLED' and shown:
        res += f" (`{shown}`)"
    print(f"| {mid} | {name} (`{m['file'].split('/')[-1]}`) | {CMD.get(m['test'], m['test'])} | {res} |")
