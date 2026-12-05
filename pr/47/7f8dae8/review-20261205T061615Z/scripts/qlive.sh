#!/usr/bin/env bash
# usage: qlive.sh <Q07|Q10> [head]  -- apply the mutant (unless head), build web, run the live scenario, revert
S=<scratch>; C=$S/clone; id=$1; mode=${2:-mutant}
F=$C/apps/web/src/features/checkout/CheckoutPage.tsx
cp $F $S/orig-checkout.bak
if [ "$mode" = mutant ]; then
  node -e '
const fs=require("fs"); const [f,id]=process.argv.slice(1); let s=fs.readFileSync(f,"utf8");
const M={Q07:["const state = held.state.kind === '"'"'sending'"'"' || held.lines === lines ? held.state : EDITING;","const state = held.lines === lines ? held.state : EDITING;"],Q10:["<CheckoutFlow key={viewer} session={session} attempts={attempts} />","<CheckoutFlow session={session} attempts={attempts} />"]};
const [a,b]=M[id]; if (s.split(a).length!==2) throw new Error("pattern"); fs.writeFileSync(f,s.replace(a,b));' $F $id || exit 1
fi
(cd $C && git diff --stat)
$S/waitload.sh >/dev/null
(cd $C && npm run build -w @poke-life/web >/dev/null 2>&1) || echo "build failed"
cp $S/orig-checkout.bak $F
$S/qa/servers.sh stop >/dev/null; $S/qa/servers.sh start >/dev/null
(cd $S/qa && node qlive.mjs $id) 2>&1
$S/qa/servers.sh stop >/dev/null
(cd $C && git status --short)
