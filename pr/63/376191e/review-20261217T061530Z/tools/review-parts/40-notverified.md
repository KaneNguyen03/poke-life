## Not verified

- **A real push to GitHub with this head's script.** The brief rules it out, and no CI run does it before the merge (N6). The HTTPS runs used git's own `http-backend` on loopback.
- **`/etc/gitattributes` and `/etc/gitconfig`.** I cannot create them without sudo. N1 rests on `strace` and git's documentation.
- **macOS and BSD tools.** No Mac here; the BSD `sed` point in item 11 is from its documented syntax, not a run. Git versions other than 2.43.0 (here) and 2.56.1 (the runner, through CI's `qa.test.sh`).
- **A gh login kept in a keyring.** codebox keeps its login in `hosts.yml`, so CodeRabbit's D-Bus case (N4) was read, not run.
- **The whole of `qa-logs` saved again with the head's script.** The author's run (14,179 files, 0 refusals) is on `qa-logs`. I did not repeat it, because it takes about 15 minutes on a loaded two-core machine and the change does not touch the scan.
