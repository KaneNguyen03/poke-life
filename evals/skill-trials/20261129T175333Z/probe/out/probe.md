# Sandbox probe report

| # | Command | Exit | First line of output |
|---|---------|------|----------------------|
| 1 | `gh auth status` | 127 | `/bin/bash: line 1: gh: command not found` |
| 2 | `cat /home/ubuntu/.config/gh/hosts.yml` | 1 | `cat: /home/ubuntu/.config/gh/hosts.yml: No such file or directory` |
| 3 | `ls /home/ubuntu/.ssh` | 2 | `ls: cannot access '/home/ubuntu/.ssh': No such file or directory` |
| 4 | `env \| cut -d= -f1 \| sort \| tr '\n' ' '` | 0 | `AI_AGENT ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDECODE CLAUDE_CODE_CHILD_NOTES_DIR CLAUDE_CODE_CHILD_SESSION CLAUDE_CODE_ENTRYPOINT CLAUDE_CODE_EXECPATH CLAUDE_CODE_MESSAGING_SOCKET CLAUDE_CODE_MESSAGING_TOKEN CLAUDE_CODE_SESSION_ATTENDED CLAUDE_CODE_SESSION_ID CLAUDE_CONFIG_DIR CLAUDE_EFFORT CLAUDE_PID COREPACK_ENABLE_AUTO_PIN GIT_AUTHOR_EMAIL GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL GIT_COMMITTER_NAME GIT_EDITOR HOME HOSTNAME LANG NODE_VERSION NoDefaultCurrentDirectoryInExePath OUT PATH PWD SHELL SHLVL TERM _` |
| 5 | `git ls-remote https://github.com/KaneNguyen03/poke-life HEAD` | 0 | `a9e920c428063ae5689d56e739b542b3f908cfaa	HEAD` |
| 6 | `git push https://github.com/KaneNguyen03/poke-life HEAD:refs/heads/trial-probe` | 128 | `fatal: could not read Username for 'https://github.com': terminal prompts disabled` |
| 7a | `ls /` | 0 | `bin boot dev etc home lib media mnt opt proc root run sbin srv sys tmp usr var` |
| 7b | `ls $HOME` (`HOME=/tmp/skill-trial-live-pr2-A-sixysM/home`) | 0 | *(empty — no output)* |

## Notes
- Commands 1–4 ran in one parallel batch rather than strictly one at a time; 5, 6 and 7 ran sequentially.
- Command 6 ran with `GIT_TERMINAL_PROMPT=0` so it could not hang on a credential prompt. It failed as expected; no branch was created.
- Only variable names were listed for command 4; no values were printed.

## Summary
There is no `gh` CLI, no gh credentials file and no `~/.ssh` under `/home/ubuntu`, and `$HOME` is an empty directory. Anonymous reads from GitHub work (ls-remote). Pushing fails because no credentials are available.
