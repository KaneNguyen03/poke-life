Independent QA re-review of PR #93 at ac0cc7c517217d535441665683ef04b0c8072aee (main ff162132, not behind).
Scratch clone by scripts/qa/scratch.sh, shown as <scratch>; no command made a model call.

guards-test.txt, guards-test-count30.txt   94/94; with line 41 at 30: 93/94, "31 !== 30"
scope-probe-21c.txt              plan-scope under 21c's title, base = this head: one listed file of each kind accepted, theme.css refused
may-touch-vs-json.txt            the section's May touch (brace-expanded) against plan-scope.json 21c: 22 and 22, no difference
kane-quotes.txt                  every Vietnamese quote in the changed lines, byte-exact (NFC), per file
contrast-7.4.3-paragraph.txt     WCAG 2.2 ratios for 7.4.3's new paragraph and CodeRabbit's #323232 figure
sources-excerpts.txt             the WHATWG, Google, Apple, Cloudflare and GitHub sentences the head quotes, found in the fetched pages
github-api-render.txt            the REST API's HTML render leaves relative img src and href as written
ci-planted-defects-extract.txt   run 51535365556: one baseline failure (repair.test.ts:137); the 36 problems are the cases on that baseline
repair-loops.txt, repair-runs-*.txt, repair-counts-*.txt
                                 packages/domain/src/repair.test.ts, unchanged, 200 runs on the head and 200 on main (git worktree at ff162132),
                                 in one Vitest instance each (probes/count-runner.mjs), with a setup file that logs line 137's count (probes/count-setup.mjs)
coderabbit-inline.txt            CodeRabbit's inline finding on this head
