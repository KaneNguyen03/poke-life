Independent QA re-review of poke-life #98 at 04bb97a17c5675d80545aafe59561b069ff12872 (main 824329c1; first review at 0461caf).
Scratch clone = head merged with origin/main (fast-forward; tree 0f4884ac). No npm ci, no database, no browser, no model call.
No command the rule is about was run: every form was judged as a string by judge() or fed to the hook's stdin.
Three guards judged side by side: this head, 0461caf (git show 0461cafc:.claude/hooks/guard.mjs) and main.

1-*.txt          the first review's lists (dumps, harmless, extra, coderabbit, replacements): head / 0461caf / main answers, counts on the last line
2-redirections-new.txt     redirections the two patterns do not name, and the word after a bare operator
2-script-redirections.txt  bash -c strings that start with a redirection (CodeRabbit's case), and a redirection between env and its command
3-history-vs-0461caf.txt   every past agent command on this host: head vs 0461caf vs main
4-other-rules.txt, 4-keyfile-sharing.txt   every rule's examples and the corpus, head vs 0461caf; key-file with the helper shared
5-hook-*.txt     the hook as the settings start it: the first review's 33 inputs and 19 inputs of redirections
6-mutants.txt    M3, M9, M10 and 17 mutants of this round's lines against the head's self-test
7-readme-forms.txt, 7-pr-body.md   every form the README's env-dump text names, judged against what it says; the body
8-*.txt          self-tests, guards, red runs, CI, gitleaks
probe/           scripts and string lists, to replay: node probe/judge3.mjs <head guard.mjs> <0461caf guard.mjs> <main guard.mjs> probe/<list>.jsonl <empty dir>
