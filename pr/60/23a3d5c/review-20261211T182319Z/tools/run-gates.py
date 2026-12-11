import os, re, subprocess, time, json
from pathlib import Path
root = Path(__file__).parent
clone = root / 'clone'
logs = root / 'logs'
env = os.environ.copy()
for k in ['GH_TOKEN','GITHUB_TOKEN','ANTHROPIC_AUTH_TOKEN','ANTHROPIC_API_KEY']:
    env.pop(k, None)
env.update(GIT_AUTHOR_NAME='qa', GIT_AUTHOR_EMAIL='qa@invalid', GIT_COMMITTER_NAME='qa', GIT_COMMITTER_EMAIL='qa@invalid')
def clean(s):
    s = s.replace(str(root), '<scratch>')
    s = re.sub(r'/home/[^\s\x1b\"\)]+', '<home-path>', s)
    s = re.sub(r'/tmp/[^\s\x1b\"\)]+', '<temporary-path>', s)
    s = re.sub(r'gh[pousr]_[A-Za-z0-9]{20,}', '<fake-token>', s)
    return s
checks = [('install',['npm','ci'])]
checks += [(f'qa-{i}',['bash','scripts/qa/qa.test.sh']) for i in range(1,4)]
checks += [('lint',['npm','run','lint']),('typecheck',['npm','run','typecheck']),('unit',['npm','test']),('build',['npm','run','build']),('lint-after-build',['npm','run','lint']),('guards',['node','scripts/guards/guards.test.mjs']),('doc-links-self',['node','scripts/guards/doc-links.test.mjs']),('doc-links',['node','scripts/guards/doc-links.mjs']),('scope',['node','scripts/guards/plan-scope.mjs','--pr','60']),('title',['node','scripts/guards/pr-title.mjs','--title','fix(qa): refuse a log the secret scan did not read to its end']),('gitleaks',['gitleaks','git','.','--log-opts=origin/main..HEAD','--redact','--no-banner']),('audit',['npm','audit','--omit=dev'])]
results=[]
for name,cmd in checks:
    while os.getloadavg()[0]>6:
        time.sleep(30)
    load=os.getloadavg()[0]; t=time.monotonic()
    p=subprocess.run(cmd,cwd=clone,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    text=clean(p.stdout.decode(errors='replace'))
    seconds=round(time.monotonic()-t,2)
    (logs/(name+'.txt')).write_text('command: '+' '.join(cmd)+'\nstart-load: '+str(load)+'\n'+text+'\nexit: '+str(p.returncode)+'\nseconds: '+str(seconds)+'\n')
    row={'check':name,'exit':p.returncode,'seconds':seconds,'load':load}
    results.append(row); (logs/'gates.json').write_text(json.dumps(results,indent=2)+'\n')
    print(json.dumps(row),flush=True)
    if name=='install' and p.returncode:
        break
