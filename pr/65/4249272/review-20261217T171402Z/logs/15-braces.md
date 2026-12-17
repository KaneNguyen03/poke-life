| Glob | bash expands to | Path | main | head | minimatch |
| --- | --- | --- | --- | --- | --- |
| `src/{*.ts,*.tsx}` | `src/*.ts src/*.tsx` | `src/a.ts` | throws (Nothing to repeat) | takes | takes |
| `src/{*.ts,*.tsx}` | `src/*.ts src/*.tsx` | `src/a.tsx` | throws (Nothing to repeat) | takes | takes |
| `src/{*.ts,*.tsx}` | `src/*.ts src/*.tsx` | `src/x/a.ts` | throws (Nothing to repeat) | refuses | refuses |
| `src/{*.ts,*.tsx}` | `src/*.ts src/*.tsx` | `src/*.ts` | throws (Nothing to repeat) | takes | takes |
| `{src/**,test/**}` | `src/** test/**` | `src/a/b.ts` | throws (Nothing to repeat) | takes | takes |
| `{src/**,test/**}` | `src/** test/**` | `test/c.ts` | throws (Nothing to repeat) | takes | takes |
| `{src/**,test/**}` | `src/** test/**` | `lib/src/a.ts` | throws (Nothing to repeat) | refuses | refuses |
| `{src/**,test/**}` | `src/** test/**` | `src` | throws (Nothing to repeat) | refuses | refuses |
| `src/{a?,b}.ts` | `src/a?.ts src/b.ts` | `src/.ts` | takes | refuses | refuses |
| `src/{a?,b}.ts` | `src/a?.ts src/b.ts` | `src/a.ts` | takes | refuses | refuses |
| `src/{a?,b}.ts` | `src/a?.ts src/b.ts` | `src/ax.ts` | refuses | takes | takes |
| `src/{a?,b}.ts` | `src/a?.ts src/b.ts` | `src/b.ts` | takes | takes | takes |
| `apps/{config*,x}/y` | `apps/config*/y apps/x/y` | `apps/confi/y` | takes | refuses | refuses |
| `apps/{config*,x}/y` | `apps/config*/y apps/x/y` | `apps/config/y` | takes | takes | takes |
| `apps/{config*,x}/y` | `apps/config*/y apps/x/y` | `apps/configgg/y` | takes | takes | takes |
| `apps/{config*,x}/y` | `apps/config*/y apps/x/y` | `apps/x/y` | takes | takes | takes |
| `a/{b,{c,d}}/x` | `a/b/x a/c/x a/d/x` | `a/b/x` | refuses | throws (glob "a/{b,{c,d}}/x": empty, nested or unbalanced braces) | takes |
| `a/{b,{c,d}}/x` | `a/b/x a/c/x a/d/x` | `a/c/x` | refuses | throws (glob "a/{b,{c,d}}/x": empty, nested or unbalanced braces) | takes |
| `a/{b,{c,d}}/x` | `a/b/x a/c/x a/d/x` | `a/d/x` | refuses | throws (glob "a/{b,{c,d}}/x": empty, nested or unbalanced braces) | takes |
| `a/{}/x` | `a/{}/x` | `a//x` | takes | throws (glob "a/{}/x": empty, nested or unbalanced braces) | refuses |
| `a/{}/x` | `a/{}/x` | `a/{}/x` | refuses | throws (glob "a/{}/x": empty, nested or unbalanced braces) | takes |
| `apps/web/src/{*.ts,*.tsx}` | `apps/web/src/*.ts apps/web/src/*.tsx` | `apps/web/src/main.tsx` | throws (Nothing to repeat) | takes | takes |
| `apps/web/src/{*.ts,*.tsx}` | `apps/web/src/*.ts apps/web/src/*.tsx` | `apps/web/src/main.ts` | throws (Nothing to repeat) | takes | takes |
| `apps/{a?,b}/**` | `apps/a?/** apps/b/**` | `apps/ax/x` | refuses | takes | takes |
| `apps/{a?,b}/**` | `apps/a?/** apps/b/**` | `apps/a/x` | takes | refuses | refuses |
| `apps/{a?,b}/**` | `apps/a?/** apps/b/**` | `apps/b/c/d` | takes | takes | takes |
| `apps/web/src/routes/{id}.tsx` | `apps/web/src/routes/{id}.tsx` | `apps/web/src/routes/id.tsx` | takes | takes | refuses |
| `apps/web/src/routes/{id}.tsx` | `apps/web/src/routes/{id}.tsx` | `apps/web/src/routes/{id}.tsx` | refuses | refuses | takes |
| `a/{b/c,d}/e` | `a/b/c/e a/d/e` | `a/b/c/e` | takes | takes | takes |
| `a/{b/c,d}/e` | `a/b/c/e a/d/e` | `a/d/e` | takes | takes | takes |
| `a/{b/c,d}/e` | `a/b/c/e a/d/e` | `a/b/e` | refuses | refuses | refuses |
| `a/{b,}x` | `a/bx a/x` | `a/bx` | takes | takes | takes |
| `a/{b,}x` | `a/bx a/x` | `a/x` | takes | takes | takes |
| `a/{b,}x` | `a/bx a/x` | `a/b` | refuses | refuses | refuses |
| `a/{,b}/x` | `a//x a/b/x` | `a//x` | takes | takes | takes |
| `a/{,b}/x` | `a//x a/b/x` | `a/b/x` | takes | takes | takes |
| `a/{,b}/x` | `a//x a/b/x` | `a/x` | refuses | refuses | takes |
| `a/{b,c` | `a/{b,c` | `a/{b,c` | takes | throws (glob "a/{b,c": empty, nested or unbalanced braces) | takes |
| `a/{b,c` | `a/{b,c` | `a/b` | refuses | throws (glob "a/{b,c": empty, nested or unbalanced braces) | refuses |
| `a/b,c}` | `a/b,c}` | `a/b,c}` | takes | throws (glob "a/b,c}": empty, nested or unbalanced braces) | takes |
| `a/b,c}` | `a/b,c}` | `a/b` | refuses | throws (glob "a/b,c}": empty, nested or unbalanced braces) | refuses |
| `a/\{b,c\}` | `a/\b a/\c\` | `a/{b,c}` | refuses | refuses | takes |
| `a/\{b,c\}` | `a/\b a/\c\` | `a/b` | refuses | refuses | refuses |
| `a/{b,c}/{d,e}` | `a/b/d a/b/e a/c/d a/c/e` | `a/b/d` | takes | takes | takes |
| `a/{b,c}/{d,e}` | `a/b/d a/b/e a/c/d a/c/e` | `a/c/e` | takes | takes | takes |
| `a/{b,c}/{d,e}` | `a/b/d a/b/e a/c/d a/c/e` | `a/b/e` | takes | takes | takes |
| `**/{a,b}/**` | `**/a/** **/b/**` | `a/x` | takes | takes | takes |
| `**/{a,b}/**` | `**/a/** **/b/**` | `x/b/y` | takes | takes | takes |
| `**/{a,b}/**` | `**/a/** **/b/**` | `xa/y` | refuses | refuses | refuses |
| `{**/,}x.md` | `**/x.md x.md` | `x.md` | throws (Nothing to repeat) | takes | takes |
| `{**/,}x.md` | `**/x.md x.md` | `d/x.md` | throws (Nothing to repeat) | takes | takes |
| `{**/,}x.md` | `**/x.md x.md` | `dx.md` | throws (Nothing to repeat) | refuses | refuses |
| `a/{**,b}/c` | `a/**/c a/b/c` | `a/c` | throws (Nothing to repeat) | takes | takes |
| `a/{**,b}/c` | `a/**/c a/b/c` | `a/x/y/c` | throws (Nothing to repeat) | takes | takes |
| `a/{**,b}/c` | `a/**/c a/b/c` | `a/b/c` | throws (Nothing to repeat) | takes | takes |
| `a/{**,b}/c` | `a/**/c a/b/c` | `ac` | throws (Nothing to repeat) | refuses | refuses |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `**/eslint.config.js **/eslint.config.mjs **/eslint.config.cjs **/eslint.config.ts **/eslint.config.mts **/eslint.config.cts` | `eslint.config.cts` | takes | takes | takes |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `**/eslint.config.js **/eslint.config.mjs **/eslint.config.cjs **/eslint.config.ts **/eslint.config.mts **/eslint.config.cts` | `apps/x/eslint.config.mts` | takes | takes | takes |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `**/eslint.config.js **/eslint.config.mjs **/eslint.config.cjs **/eslint.config.ts **/eslint.config.mts **/eslint.config.cts` | `myeslint.config.js` | refuses | refuses | refuses |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `**/eslint.config.js **/eslint.config.mjs **/eslint.config.cjs **/eslint.config.ts **/eslint.config.mts **/eslint.config.cts` | `eslint.config.jsx` | refuses | refuses | refuses |
| `**/eslint.config.{js,mjs,cjs,ts,mts,cts}` | `**/eslint.config.js **/eslint.config.mjs **/eslint.config.cjs **/eslint.config.ts **/eslint.config.mts **/eslint.config.cts` | `eslint.config.{js,mjs,cjs,ts,mts,cts}` | refuses | refuses | refuses |
| `a/}{b,c}` | `a/}b a/}c` | `a/}b` | takes | throws (glob "a/}{b,c}": empty, nested or unbalanced braces) | takes |
| `a/{b,c}}` | `a/b} a/c}` | `a/b}` | takes | throws (glob "a/{b,c}}": empty, nested or unbalanced braces) | takes |
exit=0
