#!/usr/bin/env bash
cd <scratch>/clone || exit 1
run() { node scripts/guards/guards.test.mjs > <scratch>/out/b.txt 2>&1; rc=$?; echo "[$1] exit $rc | $(grep -E '^FAIL' <scratch>/out/b.txt | head -2 | tr '\n' ' ') | $(tail -1 <scratch>/out/b.txt)"; git checkout -q -- docs scripts; }
node -e 'const f="docs/process/plan-scope.json";const j=require("./"+f);delete j.sections["21c"];require("fs").writeFileSync(f,JSON.stringify(j,null,2)+"\n")'; run "B1 drop section 21c from plan-scope.json"
sed -i 's/^## PR 21c — .*/## The logo PR/' docs/v2-plan.md; run "B2 drop the ## PR 21c heading"
sed -i '/^| 21c | /d' docs/v2-plan.md; run "B3 drop the 21c table row"
node -e 'const f="docs/process/plan-scope.json";const j=require("./"+f);j.sections["21c"].title=j.sections["21c"].title.replace("README lockup","README logo");require("fs").writeFileSync(f,JSON.stringify(j,null,2)+"\n")'; run "B4 21c title differs in plan-scope.json"
sed -i '/^| 21c | /d; s/^## PR 21c — .*/## The logo PR/' docs/v2-plan.md; node -e 'const f="docs/process/plan-scope.json";const j=require("./"+f);delete j.sections["21c"];require("fs").writeFileSync(f,JSON.stringify(j,null,2)+"\n")'; run "B5 drop row, heading and section together"
sed -i 's/^| 22 | /| 21d | `feat(web): an extra row` | 21c |\n| 22 | /' docs/v2-plan.md; sed -i 's/^## PR 22 — /## PR 21d — `feat(web): an extra row`\n\n## PR 22 — /' docs/v2-plan.md; node -e 'const f="docs/process/plan-scope.json";const j=require("./"+f);j.sections["21d"]={title:"feat(web): an extra row",paths:["x"]};require("fs").writeFileSync(f,JSON.stringify(j,null,2)+"\n")'; run "B6 add a full extra row 21d with section and heading"
git status --short
