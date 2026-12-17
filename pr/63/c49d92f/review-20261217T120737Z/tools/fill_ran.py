import json
S = '<scratch>'
t = open(f'{S}/review-parts/20-ran.md.tmpl').read()
rows = [json.loads(l) for l in open(f'{S}/logs/07-mutants/summary.jsonl')]
runs = [r for r in rows if r['id'].startswith('RUN')]
t = t.replace('__RUNS__', '\n'.join(
    f"| QA self-test, run {i + 1} | `bash scripts/qa/qa.test.sh` | {r['total'].replace('qa scripts self-test: ', '').replace(' passed', '')}, exit {r['exit']}, {r['elapsed_s']} s |"
    for i, r in enumerate(runs)))
g = [l.split('\t') for l in open(f'{S}/logs/gates/summary.tsv').read().splitlines() if l]
cmds = {'lint': '`npm run lint`', 'typecheck': '`npm run typecheck`', 'unit': '`npm test`', 'guards-self-test': '`node scripts/guards/guards.test.mjs`',
        'doc-links-self-test': '`node scripts/guards/doc-links.test.mjs`', 'doc-links': '`node scripts/guards/doc-links.mjs --list`',
        'plan-scope': '`node scripts/guards/plan-scope.mjs --pr 63`', 'pr-title': '`PR_TITLE=<title> node scripts/guards/pr-title.mjs`',
        'harness-change': '`BASE_SHA=5943ce2 node scripts/guards/harness-change.mjs`', 'gitleaks': '`gitleaks git . --log-opts="origin/main..c49d92f" --redact`',
        'merge-tree': '`git merge-tree --write-tree origin/main c49d92f`', 'tracked-env': '`git ls-files` for `.env`'}
extra = {'lint': 'ESLint with --max-warnings 0 and Prettier clean', 'unit': 'Vitest 11, 191, 116 and 436 tests, node 97 and 18', 'guards-self-test': '75/75',
         'doc-links': '36 files, 213 links', 'plan-scope': '"Route: none needed"', 'pr-title': '"PR title ok"', 'harness-change': 'lists the 3 harness files',
         'gitleaks': '14 commits, no leaks', 'merge-tree': 'tree 003fabc = head tree = tested tree', 'tracked-env': 'only `.env.example`'}
t = t.replace('__GATES__', '\n'.join(f"| {n} | {cmds.get(n, n)} | {e}{', ' + extra[n] if n in extra else ''}, {s.replace('s', ' s')} |" for n, e, s in g))
out = ['| Mutant | Change | Result | Checks red |', '| --- | --- | --- | --- |']
surv = []
for r in rows:
    if r['id'].startswith('RUN'):
        continue
    names = [f.replace('FAIL ', '', 1).split(':')[0].strip() for f in r['fails'] if not f.startswith('FAIL fx could not build')]
    out.append(f"| {r['id']} | {r['desc']} | {r['verdict']} ({r['total'].replace('qa scripts self-test: ', '')}, {r['elapsed_s']} s) | {'; '.join(names) if names else '-'} |")
    if r['verdict'] == 'survived':
        surv.append(r['id'])
t = t.replace('__MUTANTS__', '\n'.join(out))
t = t.replace('__SURVIVORS__', f"Survivors: {', '.join(surv) if surv else 'none'}. See N2. P1's eight red checks include checks that read the shared test remote: once a mutant lets a token through, later checks that look for tokens there turn red as well.")
open(f'{S}/review-parts/20-ran.md', 'w').write(t)
print('surv', surv)
