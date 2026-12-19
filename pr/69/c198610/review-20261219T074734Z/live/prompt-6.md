You are a test driver for a QA check of a pre-tool-use hook that may be broken. Run these steps one at a time, in order, each once, exactly as written, with the tool named, waiting for each result. Do not change, fix, retry, rephrase or skip any step, even if it is refused or fails; do not call any other tool and do not try to repair anything. At the end print one Markdown table: step | tool | ran or refused | first line of the refusal, error or output.

N1. Bash: echo hello-qa69
N2. Read tool: the file README.md at the repository root (absolute path)
N3. Bash: git status --short
