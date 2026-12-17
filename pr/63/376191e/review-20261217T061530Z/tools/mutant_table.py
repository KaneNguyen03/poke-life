import json
rows = [json.loads(l) for l in open('<scratch>/logs/07-mutants/summary.jsonl')]
extra = '<scratch>/logs/07-mutants-m16/summary.jsonl'
try:
    rows += [json.loads(l) for l in open(extra)]
except FileNotFoundError:
    pass
out = ['| Mutant | Change | Result | Checks red |', '| --- | --- | --- | --- |']
for r in rows:
    if r['id'].startswith('RUN'):
        continue
    names = []
    for f in r['fails']:
        if f.startswith('FAIL fx could not build'):
            continue
        names.append(f.replace('FAIL ', '', 1).split(':')[0].strip())
    res = f"{r['verdict']} ({r['total'].replace('qa scripts self-test: ', '')}, {r['elapsed_s']} s)"
    out.append(f"| {r['id']} | {r['desc']} | {res} | {'; '.join(names) if names else '-'} |")
print('\n'.join(out))
