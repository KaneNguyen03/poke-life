## Not verified

- **A push by id, the confirming fetch and its retries, and the ancestor check against GitHub.** The brief rules out a real push. CI runs this head's script only inside `qa.test.sh`, against local and loopback remotes, while `test-logs` runs `main`'s. The first `test-logs` run after the merge is the first real one; read it.
- **`/etc/gitattributes` with content.** I cannot create it without sudo. N1 of the first round rests on `strace`.
- **macOS**, and git versions other than 2.43.0 (here) and the runner's (through CI's `qa.test.sh`).
- **A gh login kept in a keyring.** codebox keeps its login in `hosts.yml`.
- **CodeRabbit's reading of this head.** It was asked at 09:42 UTC (comment 7801814265). Its check still shows `skipping`, and no review of this head had arrived when I posted, two hours later.
