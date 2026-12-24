Independent QA review of PR #93 at bdd7746f4929e95258a27f4e95b5e9309f4ba7f1 (main ff162132, not behind).
Run in a scratch clone made by scripts/qa/scratch.sh; paths shown as <scratch>; no model call by any command.

guards-test.txt              guards self-test at the head: 94/94
guards-test-count30.txt      the same with line 41 put back to 30: 93/94, FAIL "31 !== 30"
guard-breaks.txt             B1-B7: six breaks of the plan/scope pairing and one broken link, each caught
scope-probe-21c.txt          plan-scope under 21c's title, base = this head: S1, S2 accepted; S3-S8 refused
contrast.txt                 WCAG 2.2 ratios from docs/design/market-table/tokens.css, truncated (probes/contrast.py)
mark-dark-render.txt         pixel differences between the dark mark as shown and without the outline (probes/render.mjs)
xvfb-capture.txt             headed Chromium 1255 under xvfb-run with -fbdir, XWD converted to PNG with node:zlib (probes/capture.mjs)
vite-dev-head.txt            curl -sI against this clone's Vite dev server: public files answer 200 with their type
docs-excerpts.txt            the documentation the review cites, quoted from the fetched files
ci-runs.tsv, ci-extracts.txt the 26 check runs on the head and lines from the jobs that matter
kane-quotes.txt, kane-lines.txt  Kane's five quotes, byte-exact (NFC) per file; every added line naming Kane
gitleaks-logo-svgs.redacted.txt  not run here as a dir scan (0 bytes read); see the review: a git scan of the sample SVGs found no leaks
