import os, subprocess, time, pathlib
root=pathlib.Path('<scratch>/clone')
logs=root.parent/'logs'
steps=[
 ('01-install','npm ci'),
 ('02-lint','npm run lint'),
 ('03-typecheck','npm run typecheck'),
 ('04-unit','npm test'),
 ('05-build','npm run build'),
 ('06-postbuild-lint','npm run lint'),
 ('07-db-reset','npm run db:reset'),
 ('08-integration','npm run test:int -w @poke-life/api'),
 ('09-guards','node scripts/guards/guards.test.mjs'),
 ('10-module-table-test','node scripts/guards/module-table.test.mjs'),
 ('11-doc-links','node scripts/guards/doc-links.test.mjs && node scripts/guards/doc-links.mjs --list'),
 ('12-module-table','node scripts/guards/module-table.mjs'),
 ('13-scope','node scripts/guards/plan-scope.mjs --pr 57'),
 ('14-title','node scripts/guards/pr-title.mjs --pr 57'),
 ('15-secrets','gitleaks git . --log-opts="origin/main..HEAD" --redact'),
 ('16-audit','npm audit --omit=dev --audit-level=high'),
]
for name,command in steps:
 while os.getloadavg()[0]>6:
  with open(logs/'00-load-wait.log','a') as f: f.write(f'{name} waiting; load1={os.getloadavg()[0]:.2f}\n')
  time.sleep(30)
 with open(logs/(name+'.log'),'w') as f:
  f.write(f'$ {command}\n'); f.flush()
  subprocess.run(['uptime'],stdout=f,stderr=f)
  p=subprocess.run(command,shell=True,cwd=root,stdout=f,stderr=subprocess.STDOUT)
  f.write(f'\nEXIT {p.returncode}\n')
 with open(logs/'00-baseline-status.txt','a') as f: f.write(f'{name}: EXIT {p.returncode}\n')
 print(f'{name}: EXIT {p.returncode}',flush=True)
 if name=='01-install' and p.returncode!=0: break
