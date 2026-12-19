#!/usr/bin/env bash
set -u
C=<scratch>/clone
L=<scratch>/logs/job-breaks
mkdir -p "$L"
cd "$C" || exit 1
gate() { <scratch>/step.sh "$@"; }
revert() { git -C "$C" checkout -- . && git -C "$C" status --short; }

python3 -I - <<'EOF'
p='<scratch>/clone/apps/api/src/modules/chat/chat.gateway.ts'
s=open(p).read(); s=s.replace("const SENDS_PER_USER = { limit: 5, windowMs: 10_000 };","const SENDS_PER_USER = { limit: 5, windowMs: 10_000 };\nconst unused = 1;",1); open(p,'w').write(s)
EOF
git diff --stat > "$L/b1-lint.diff"; gate job-b1-lint-unused-var npm run lint -w @poke-life/api; echo "b1 exit $?"; revert

python3 -I - <<'EOF'
p='<scratch>/clone/apps/api/src/modules/chat/chat.service.ts'
s=open(p).read(); s=s.replace("const iso = (at: Date | null) => at?.toISOString() ?? null;","const iso = (at: Date | null): number => at?.toISOString() ?? null;",1); open(p,'w').write(s)
EOF
gate job-b2-typecheck-type-error npm run typecheck -w @poke-life/api; echo "b2 exit $?"; revert

python3 -I - <<'EOF'
p='<scratch>/clone/apps/api/src/modules/chat/chat.module.ts'
s=open(p).read(); s=s.replace("from './chat.gateway.js';","from './chat.gateway-missing.js';",1); open(p,'w').write(s)
EOF
gate job-b3-build-broken-import npm run build -w @poke-life/api; echo "b3 exit $?"; revert

python3 -I - <<'EOF'
p='<scratch>/clone/apps/api/prisma/schema.prisma'
s=open(p).read(); s=s.replace("  @@index([threadId, createdAt])\n  @@map(\"chat_messages\")","  @@map(\"chat_messages\")",1); open(p,'w').write(s)
EOF
Datasource <masked>

mv "$C/evals/planted/cases/p72-lint-module-edge-chat" <scratch>/p72-aside
gate job-b5-planted-selftest-without-case node evals/planted/run.test.mjs; echo "b5 exit $?"
mv <scratch>/p72-aside "$C/evals/planted/cases/p72-lint-module-edge-chat"; git -C "$C" status --short
