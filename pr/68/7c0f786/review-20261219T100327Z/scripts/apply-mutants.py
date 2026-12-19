import importlib.util
import sys

ROOT = sys.argv[1]
ids = sys.argv[2:]
spec = importlib.util.spec_from_file_location('m', '<home>/qa/pr68-r3/notes/mutants_list.py')
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
for mid, name, path, old, new, _ in m.MUTANTS:
    if mid not in ids:
        continue
    full = f'{ROOT}/{path}'
    src = open(full, encoding='utf8').read()
    assert src.count(old) == 1, (mid, src.count(old))
    open(full, 'w', encoding='utf8').write(src.replace(old, new))
    print('applied', mid, name)
