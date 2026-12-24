Independent QA review of poke-life #98 at 0461cafc4b3c74d90fe057de459b282ea0b6e40d (main 824329c1).
Scratch clone = head merged with origin/main (fast-forward; tree 075eb99d). No npm ci, no database, no browser.
No command the rule is about was run: every env-dump form was judged as a string by judge() or fed to the hook's stdin.

0-head.txt               head, merge-tree and tested tree
1-*.txt                  guard self-test, guards self-test, harness-change / plan-scope / pr-title, CI checks, CI agent-guard log lines, rule taken out of RULES
2-harmless-forms.txt     harmless forms: head answer, main answer, command
2-history-refusals.txt   past agent commands of this host refused by head and not main, by class (sanitized summary)
2-compgen-replacements   the compgen -e replacements of the refused idioms pass
3-hook-inputs.txt        the hook started as the settings start it (sh -c 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"'), odd inputs, head and main
4-dump-forms.txt         dump forms (strings only): head answer, main answer
4-extra-forms.txt, 4-readme-limits.txt, 4-mutants.txt (17 single mutants of the rule vs the self-test)
5-other-rules.txt        every example of every rule and the corpus, head judge vs main judge
6-docs-commands.txt      every command line of AGENTS.md, skills, docs/quality, runbook, hooks/guards/planted READMEs, plan, architecture and workflow run: steps, head vs main
7-message.txt            the hook's stderr and exit code for `export -n`
8-*                      PR body, gitleaks, CodeRabbit claims checked as strings
probe/                   the probe scripts and the string lists, to replay: node probe/judge.mjs <head guard.mjs> <main guard.mjs> probe/dumps.jsonl <empty dir>
