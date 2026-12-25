#!/usr/bin/env bash
S=<S>
cd "$S/probe"
port() { awk -v n="$1" '$1 == n {print $2}' ports.txt; }
dsn() { echo "http://<marker>@127.0.0.1:$1/42"; }
closed=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
before() { for n in accept hang slow10 second s500 s429 redir; do c=$(ls $n-req-*.raw 2>/dev/null | wc -l); echo -n "$n=$c "; done; }
for r in head main; do
  echo "== $r: backup without SENTRY_DSN"; bash jobrun.sh m-$r-nodsn $r backup -
done
echo "== counts before: $(before)"
bash jobrun.sh m-refuse head backup "$(dsn "$closed")"
bash jobrun.sh m-hang head backup "$(dsn "$(port hang)")"
bash jobrun.sh m-slow10 head backup "$(dsn "$(port slow10)")"
bash jobrun.sh m-redirect head backup "$(dsn "$(port redir)")"
bash jobrun.sh m-500 head backup "$(dsn "$(port s500)")"
bash jobrun.sh m-429 head backup "$(dsn "$(port s429)")"
PROBE_PATH=$S/probe/bin-nocurl bash jobrun.sh m-nocurl head backup "$(dsn "$(port accept)")"
PROBE_PATH=$S/probe/bin-noopenssl bash jobrun.sh m-noopenssl head backup "$(dsn "$(port accept)")"
echo "== counts after: $(before)"
