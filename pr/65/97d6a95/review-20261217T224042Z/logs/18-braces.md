| Glob | Path | main | head | minimatch |
| --- | --- | --- | --- | --- |
| `apps/web/src/routes/{id}.tsx` | `apps/web/src/routes/id.tsx` | takes | throws (glob "apps/web/src/routes/{id}.tsx": a brace without a comma) | refuses |
| `apps/web/src/routes/{id}.tsx` | `apps/web/src/routes/{id}.tsx` | refuses | throws (glob "apps/web/src/routes/{id}.tsx": a brace without a comma) | takes |
| `a/{}/x` | `a//x` | takes | throws (glob "a/{}/x": a brace without a comma) | refuses |
| `a/{}/x` | `a/{}/x` | refuses | throws (glob "a/{}/x": a brace without a comma) | takes |
| `x/{{a},b}/y` | `x/a/y` | refuses | throws (glob "x/{{a},b}/y": nested braces) | refuses |
| `x/{{a},b}/y` | `x/b/y` | refuses | throws (glob "x/{{a},b}/y": nested braces) | takes |
| `a/{b,{c,d}}/x` | `a/b/x` | refuses | throws (glob "a/{b,{c,d}}/x": nested braces) | takes |
| `a/{b,c}/{d,e}` | `a/b/d` | takes | takes | takes |
| `a/{b,c}/{d,e}` | `a/c/e` | takes | takes | takes |
| `a/{b,c}/{d,e}` | `a/b/c` | refuses | refuses | refuses |
| `a/\{x\}.ts` | `a/{x}.ts` | refuses | throws (glob "a/\{x\}.ts": a brace without a comma) | takes |
| `a/\{x\}.ts` | `a/\x\.ts` | takes | throws (glob "a/\{x\}.ts": a brace without a comma) | refuses |
| `a/\{b,c\}` | `a/{b,c}` | refuses | refuses | takes |
| `a/\{b,c\}` | `a/\b` | takes | takes | refuses |
| `a/{b,}x` | `a/bx` | takes | takes | takes |
| `a/{b,}x` | `a/x` | takes | takes | takes |
| `a/{,}x` | `a/x` | takes | takes | takes |
| `src/{*.ts,*.tsx}` | `src/a.ts` | throws (Nothing to repeat) | takes | takes |
| `src/{*.ts,*.tsx}` | `src/x/a.ts` | throws (Nothing to repeat) | refuses | refuses |
| `a/{b,c` | `a/b` | refuses | throws (glob "a/{b,c": unbalanced braces) | refuses |
| `a/b,c}` | `a/b,c}` | takes | throws (glob "a/b,c}": unbalanced braces) | takes |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `eslint.config.cts` | takes | takes | takes |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `x/eslint.config.mjs` | takes | takes | takes |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `myeslint.config.js` | refuses | refuses | refuses |
exit=0
