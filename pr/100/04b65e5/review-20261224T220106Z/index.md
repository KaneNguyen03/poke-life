# QA review of #100 at 04b65e5ceefd4da4d457b34bf04253bc46d4947d: logs

Scratch clone of the head merged with `main` 824329c1 (a fast-forward: the merge tree is the
head's tree, 9873a651). Machine paths are written `<scratch>`, ports `<web-port>`, `<api-port>`,
`<db-port>`. Builds: `dist-head` is the head's web build; `dist-main` is the same tree with
`main`'s `apps/web/src/shared/i18n/i18n.tsx` (blob 800fe19f), built into its own folder.

| File | What it holds |
| --- | --- |
| `runs/checks.txt` | npm ci, lint, typecheck, npm test, build, lint after build, test:int: exit codes, counts, load |
| `runs/hygiene.log` | merge-tree, behind count, gitleaks, tracked env files, added comment lines, added internal markers |
| `ci-extracts/*.txt` | planted-defects-e2e scope decision and verdicts; plan-scope route; harness-change; e2e count |
| `runs/flow-real-main-summary.txt` | the real `e2e/ai-suggest.spec.ts:99` with a frame recorder, on `main`'s build: frames after "Use this bowl" |
| `runs/flow-noclick-main-summary.txt` | the same flow with the test's two language clicks (lines 158-172) removed, en-US browser and vi-VN browser with English stored |
| `runs/cold-main-summary.txt`, `runs/cold-head-summary.txt` | cold loads of every route, the "Open admin view" tab, the route error page and its full reload, sign-out; 8 storage states |
| `runs/narrow-summary.txt` | Vietnamese stored, 340, 375 and 1280 px: first text frame, Cart pill and badge boxes, overlap |
| `runs/timing-summary.txt`, `runs/timing-summary-quieter.txt` | time to the first frame with heading text, 10 loads per build and state |
| `runs/stress.log` | the two new cases 20 times each quiet and 20 times each with two busy loops (pids named) |
| `runs/patch-by-hand.log`, `runs/fresh-ci-runs.log` | `defect.patch` applied by hand: `--repeat-each 20` twice, then 12 fresh `CI=1` invocations |
| `runs/mutants.log` | 10 wrong changes, each built and judged by the two new cases (2 runs each) |
| `runs/runner-p100.log` | `node evals/planted/run.mjs --tier e2e --only p100-lang-set-after-first-paint` |
| `runs/ssr.jsonl` | `I18nProvider` rendered with `renderToStaticMarkup`/`renderToString` in the web Vitest environment, head and `main` |
| `recordings/*.jsonl` | raw per-frame recordings (rAF samples kept on change) behind every summary |
| `probes/*` | the probe specs, recorder, analysis scripts and mutation scripts, to replay |

Screencast PNGs were looked at but are not kept (binary): at 340 px the first `main` frame with
text shows the "Giỏ hàng" pill over "Giao diện khách hàng"; the head's first frame has it on row 2.
