#!/usr/bin/env bash
# usage: login.sh <password file> -> prints http code; access token to priv/token
S=<scratch>
printf '{"email":"qa.admin@example.test","password":"%s"}' "$(<"$1")" > $S/priv/login.json
code=$(curl -s -D $S/priv/login-headers.txt -o $S/priv/login-out.json -w '%{http_code}' -X POST -H 'content-type: application/json' -H 'origin: https://poke.kanenguyen.com' -H 'x-requested-with: poke-web' -H 'x-poke-slot: admin' --data @$S/priv/login.json 127.0.0.1:3000/api/v1/auth/login)
node -e 'try{const j=require(process.argv[1]);if(j.accessToken)require("fs").writeFileSync(process.argv[2],j.accessToken,{mode:0o600})}catch{}' $S/priv/login-out.json $S/priv/token
echo "$code"
