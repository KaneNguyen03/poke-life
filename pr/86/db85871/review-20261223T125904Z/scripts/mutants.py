import shutil
S='<scratch>'
fx=open(f'{S}/priv/fixture').read()
head=open(f'{S}/g/head/gitleaks-logs.toml').read()
old="regexes = ['''^"+fx+"$''']"
assert head.count(old)==1
M={
 'm01-no-caret': "regexes = ['''"+fx+"$''']",
 'm02-no-dollar': "regexes = ['''^"+fx+"''']",
 'm03-no-anchors': "regexes = ['''"+fx+"''']",
 'm12-case-insensitive': "regexes = ['''(?i)^"+fx+"$''']",
 'm18-leading-eq-allowed': "regexes = ['''^=*"+fx+"$''']",
 'm19-leading-eq-up-to-4': "regexes = ['''^={0,1}"+fx+"$''']",
}
for n,r in M.items():
    d=f'{S}/g/{n}'; shutil.rmtree(d,ignore_errors=True); shutil.copytree(f'{S}/g/head',d)
    open(f'{d}/gitleaks-logs.toml','w').write(head.replace(old,r)); print(n)
d=f'{S}/g/m08-entry-removed'; shutil.rmtree(d,ignore_errors=True); shutil.copytree(f'{S}/g/head',d)
i=head.index('\n[[allowlists]]\ndescription = "The JWT_SECRET fixture')
open(f'{d}/gitleaks-logs.toml','w').write(head[:i]+'\n'); print('m08-entry-removed')
