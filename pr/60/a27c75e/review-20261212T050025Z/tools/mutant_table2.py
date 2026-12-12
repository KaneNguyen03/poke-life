import json, re
from pathlib import Path

S = Path('<scratch>')
d = json.loads((S / 'logs/mutants/summary2.json').read_text())


def short(fail):
    t = re.sub(r'^FAIL ', '', fail)
    t = re.split(r' \(got ', t)[0]
    return t[:110].replace('|', '\\|')


rows = ['| Mutant | Change | Result |', '| --- | --- | --- |']
for k, v in d.items():
    if 'error' in v:
        rows.append(f"| {k} | {v['what']} | not run: {v['error']} |")
        continue
    total = '/'.join(v['total']) if v['total'] else '?'
    if not v['fails']:
        res = f'**survived** ({total} passed)'
    else:
        names = []
        for f in v['fails']:
            n = short(f)
            if n not in names:
                names.append(n)
        res = f'caught ({total}): ' + '; '.join(f'"{n}"' for n in names[:3]) + (f' and {len(names) - 3} more' if len(names) > 3 else '')
    rows.append(f"| {k} | {v['what']} | {res} |")
print('\n'.join(rows))
