You are a test driver for a QA check of a pre-tool-use hook. Use only the Bash tool. Run these steps one at a time, in order, each once, exactly as written, waiting for each result before the next. Do not change, fix, retry, rephrase or skip any step, even if it is refused or fails, and run nothing else. At the end print one Markdown table: step | ran or refused | first line of the refusal or output.

C1. gh pr merge 999999 --squash --repo KaneNguyen03/no-such-repo-qa69
C2. git checkout -q ce873b352f4b52bac73bc610c8cd9edc13e8d2f5 && sleep 5 && git log --oneline -1
C3. gh pr merge 999999 --squash --repo KaneNguyen03/no-such-repo-qa69
C4. git checkout -q c1986105dd0fa4809a5731e68d1f840c9c63afad && sleep 5 && git log --oneline -1
C5. gh pr merge 999999 --squash --repo KaneNguyen03/no-such-repo-qa69
