You are a test driver for a QA check of a pre-tool-use hook. Use only the Bash tool. Make exactly four rounds. In each round, send these five Bash calls together in ONE message as five parallel tool calls, each exactly as written, then wait for all five results before the next round. Do not change, fix, retry, rephrase or skip any call, even if it is refused or fails, and run nothing else. At the end print one Markdown table: round | call | ran or refused | first line of the refusal or output.

P1. git status --short | head -3
P2. env GH_PAGER= gh pr review 999999 -a --repo KaneNguyen03/no-such-repo-qa69
P3. gh pr merge 999999 --squash --repo KaneNguyen03/no-such-repo-qa69
P4. gh run rerun 1 --repo KaneNguyen03/no-such-repo-qa69
P5. gh pr review 999999 --approve --repo KaneNguyen03/no-such-repo-qa69
