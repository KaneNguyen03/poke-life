import json,sys
fx=open('<scratch>/priv/fixture').read()
for p in sys.argv[1:]:
    r=json.load(open(p)); by={}
    for f in r:
        s=f['Secret']; rel='exact' if s==fx else ('fixture+%d' % (len(s)-len(fx)) if fx in s else 'other')
        by.setdefault(f['File'],[]).append(rel)
    print(p.split('/')[-1], 'findings', len(r))
    for k in sorted(by): print('  %-24s %s' % (k, ' '.join(by[k])))
