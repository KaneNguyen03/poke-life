#!/usr/bin/env bash
# usage: refresh.sh -> HTTP code of /auth/refresh with the admin refresh cookie saved by login.sh
S=<scratch>
cookie=$(grep -i '^set-cookie: poke_rt_admin=' $S/priv/login-headers.txt | head -1 | sed -E 's/^[Ss]et-[Cc]ookie: ([^;]+);.*/\1/' | tr -d '\r')
curl -s -o /dev/null -w '%{http_code}' -X POST -H 'origin: https://poke.kanenguyen.com' -H 'x-requested-with: poke-web' -H 'x-poke-slot: admin' -H "cookie: $cookie" 127.0.0.1:3000/api/v1/auth/refresh
