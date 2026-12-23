import os, sys, string
S='<scratch>'
fx=open(f'{S}/priv/fixture').read()
lines=open(f'{S}/priv/jwt_lines').read()
out=f'{S}/priv/variants'
alpha=string.ascii_lowercase+string.digits+'_-'
def w(group,name,val):
    d=f'{out}/{group}'; os.makedirs(d,exist_ok=True)
    open(f'{d}/{name}.txt','w').write(lines.replace(fx,val))
w('control','exact',fx)
for i,c in enumerate(fx):
    for r in alpha:
        if r!=c: w('sub',f'p{i:02d}_{"US" if r=="_" else ("HY" if r=="-" else r)}',fx[:i]+r+fx[i+1:])
    w('del',f'p{i:02d}',fx[:i]+fx[i+1:])
for r in alpha+'.=':
    n={'_':'US','-':'HY','.':'DOT','=':'EQ'}.get(r,r)
    w('add',f'before_{n}',r+fx); w('add',f'after_{n}',fx+r)
w('case','upper_all',fx.upper())
w('case','title',fx[:1].upper()+fx[1:])
for i,c in enumerate(fx):
    if c.isalpha(): w('case',f'upper_p{i:02d}',fx[:i]+c.upper()+fx[i+1:])
w('twice','joined',fx+fx); w('twice','hyphen',fx+'-'+fx); w('twice','underscore',fx+'_'+fx); w('twice','dot',fx+'.'+fx)
w('longer','wrap_abc_def','abc'+fx+'def'); w('longer','prefix_token','token-'+fx); w('longer','suffix_extra',fx+'-extra')
w('longer','prefix_5x','xxxxx'+fx); w('longer','suffix_00000',fx+'00000'); w('longer','wrap_digits','12345'+fx+'67890'); w('longer','prefix_us','prod_'+fx)
for g in sorted(os.listdir(out)): print(g, len(os.listdir(f'{out}/{g}')))
