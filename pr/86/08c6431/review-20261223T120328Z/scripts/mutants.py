import os, shutil
S='<scratch>'
fx=open(f'{S}/priv/fixture').read()
head=open(f'{S}/g/head/gitleaks-logs.toml').read()
i=head.index('[[allowlists]]\ndescription = "The JWT_SECRET fixture')
base, entry = head[:i], head[i:]
desc='description = "The JWT_SECRET fixture of apps/api/src/modules/config/config.test.ts, by its exact value"\n'
tr='targetRules = ["generic-api-key"]\n'; rt='regexTarget = "secret"\n'
rx=lambda r: f"regexes = ['''{r}''']\n"
assert entry == '[[allowlists]]\n'+desc+tr+rt+rx('^'+fx+'$')
M={
 'm01-no-caret': tr+rt+rx(fx+'$'),
 'm02-no-dollar': tr+rt+rx('^'+fx),
 'm03-no-anchors': tr+rt+rx(fx),
 'm04-no-regexTarget': tr+rx('^'+fx+'$'),
 'm05-no-targetRules': rt+rx('^'+fx+'$'),
 'm06-paths-like-repo': tr+"paths = ['''\\.(int\\.)?test\\.ts$''', '''(^|/)apps/api/test/''', '''^e2e/''', '''(^|/)\\.env\\.example$''']\n",
 'm07-line-regex-JWT_SECRET': tr+'regexTarget = "line"\n'+rx('JWT_SECRET'),
 'm08-entry-removed': None,
 'm09-stopword-instead': tr+f"stopwords = ['''{fx}''']\n",
 'm10-regexTarget-match': tr+'regexTarget = "match"\n'+rx('^'+fx+'$'),
 'm11-regexTarget-line': tr+'regexTarget = "line"\n'+rx('^'+fx+'$'),
 'm12-case-insensitive': tr+rt+rx('(?i)^'+fx+'$'),
 'm13-hyphen-wildcard': tr+rt+rx('^'+fx.replace('-','.')+'$'),
 'm14-shape-class': tr+rt+rx('^[a-z0-9-]{%d}$' % len(fx)),
 'm15-regexTarget-bogus': tr+'regexTarget = "bogus"\n'+rx('^'+fx+'$'),
 'm16-targetRules-unknown': 'targetRules = ["generic-api-kee"]\n'+rt+rx('^'+fx+'$'),
 'm17-match-line-JWT_SECRET': tr+'regexTarget = "match"\n'+rx('JWT_SECRET'),
}
for name,body in M.items():
    d=f'{S}/g/{name}'
    shutil.rmtree(d,ignore_errors=True); shutil.copytree(f'{S}/g/head',d)
    text = base.rstrip('\n')+'\n' if body is None else base+'[[allowlists]]\n'+desc+body
    open(f'{d}/gitleaks-logs.toml','w').write(text)
    print(name)
