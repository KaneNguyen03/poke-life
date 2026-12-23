import json,sys
fx=open('<scratch>/priv/fixture').read()
for p in sys.argv[1:]:
    r=json.load(open(p))
    print(p.split('/')[-1], 'findings', len(r))
    for f in sorted(r,key=lambda f:(f['File'],f['StartLine'])):
        s=f['Secret']
        rel = 'exact' if s==fx else ('contains+%d' % (len(s)-len(fx)) if fx in s else 'other(len %d)'%len(s))
        print(' ', f['File'], f['StartLine'], f['RuleID'], 'secret:', rel)
