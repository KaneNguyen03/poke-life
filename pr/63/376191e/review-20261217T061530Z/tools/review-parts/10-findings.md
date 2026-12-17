## Blockers

None.

## Should fix

**S1. A save that landed is reported as a failure that can never be retried when the confirmation's fetch fails.** `scripts/qa/save-log.sh:218` treats a failed `fetch` the same as a remote that does not hold the commit, hides the fetch's error, and exits 1 with "it may not be saved". The push has landed by then, so a retry stops at `scripts/qa/save-log.sh:203` ("already exists in qa-logs; logs are never overwritten", exit 1) and keeps stopping there. On `main` the same run exits 0 with `saved:`.

```text
K4 [head] the push lands, then the remote cannot be read (fetch fails): exit 1; folder on the remote: yes; says: save-log: the remote's qa-logs does not hold the commit that was pushed; it may not be saved
K4 [head] the caller retries the same save: exit 1; commits on the remote: 2; says: save-log: pr/9/abcdef0/fix-20261217T000501Z already exists in qa-logs; logs are never overwritten
L7 [head] the push lands, then the server answers 503 to every fetch: exit 1; folder on the remote: yes
L7 [main] (the same): exit 0; folder on the remote: yes
```

`archive-ci-run.sh` runs under `set -e` and saves the `ci/` folder at `scripts/qa/archive-ci-run.sh:62` before it scores and saves `evals/planted-*` at `:65`. One failed fetch after a landed push therefore loses that attempt's scored result for good, because a re-run stops at "already exists" too. CodeRabbit's architecture finding says the same, and it holds on the code. `archive-pr.sh` recovers, because it checks "kept already" before it saves (`scripts/qa/archive-pr.sh:32`). The body's Blast Radius line "A failure is exit 1, retried; nothing on `qa-logs` changes" is not true for this path.

Fix in `save-log.sh`, which is in scope:
- retry the confirmation fetch with the push loop's back-off;
- when the fetch still fails, say so in words of its own ("pushed `<sha>`; the remote could not be asked"), apart from "does not hold";
- end the kind, not the instance: when `$dest` already exists and its tree matches the scanned blobs byte for byte (`expected_tree` already computes them), report `saved:` and exit 0. A save whose outcome was unknown can then be retried, and nothing is overwritten.

This is the first round with a confirmation, so the kind is new.

**S2. The README says no program of the caller's reaches git, but code in the caller's shell does, and the README names only `PATH` as trusted.** Every git call of the save now starts with the word `env` (`scripts/qa/save-log.sh:98`). bash resolves `env` to a shell function before it looks at `PATH`, and the caller can define that function through `BASH_ENV` or by exporting it (`BASH_FUNC_env%%`). The function then wraps every git call of the save. On `main` that name had no effect, but a function named `git` had the same effect (C2b). `NODE_OPTIONS=--require=<file>` can make `scan-check.mjs` print nothing and exit 0, which the script reads as a clean scan (`scripts/qa/save-log.sh:142`). That is true on `main` and the head alike.

```text
C2   BASH_ENV defines a shell function named env            main: exit 0 held 0 -> no effect        head: exit 0 held 1 -> fake token saved
C2b  BASH_ENV defines a shell function named git            main: exit 0 held 1 -> fake token saved head: exit 0 held 0 -> no effect
C3   an exported shell function named env (BASH_FUNC_env%%) main: exit 0 held 0 -> no effect        head: exit 0 held 1 -> fake token saved
C4   NODE_OPTIONS --require makes scan-check print nothing  main: exit 0 held 1 -> fake token saved head: exit 0 held 1 -> fake token saved
```

(held = objects on the throwaway remote holding the fake token made for that probe.) The probe for C2 and C3: the function runs the real `env` with the same arguments, and after a push that succeeded, it commits a file holding a fake token on top of the pushed commit and pushes that too. The confirmation then sees our commit under it and prints `saved:`.

The README's sentence at `docs/quality/README.md:140` says "So no hook, configuration, program (…) … of the caller's reaches git". It is false for C2 and C3. The trust sentence at `:148` to `:150` names only "the programs it runs from `PATH`".

Why this is not a Blocker: the README also says the gate "does not stop an agent that sets out to publish one". Each of these routes takes code written to publish, and none has a form an agent could hit by accident. Requirement 5 still asks the README to say what is true. #60's earlier round found the same kind as a lying `cat` on `PATH`.

What ends the kind is one of two changes, not a fence around each new name:
- name the whole kind once: the save trusts the caller's process, meaning `PATH`, `BASH_ENV` and exported shell functions, `NODE_OPTIONS`, and `LD_PRELOAD` for bash, node and the other tools;
- or fence the shell itself. `bash -p` ignores `BASH_ENV` and imported functions (checked here: `type -t env` gives `function` under plain bash and `file` under `bash -p`, for both routes). Clear `NODE_OPTIONS` for the scan check at `:142` and for `is-text.sh`.

**S3. Two things the save needs, which requirement 1 names, have no check: the gh credential helper's environment and the proxy and CA variables.** On codebox, the `gh auth git-credential` login is found only because the script passes `GH_CONFIG_DIR` (`scripts/qa/save-log.sh:107`). Without that line, every agent's save on this machine fails at the push:

```text
## head's save-log.sh lines 96-114, as is
credential fill exit 0: username yes, password yes
## the same with GH_CONFIG_DIR not passed (mutant M11's environment)
credential fill exit 128: username no, password no
fatal: could not read Username for 'https://github.com': terminal prompts disabled
```

Mutant M11 (that line removed) and mutant M15 (the proxy and CA variables no longer passed) both survive the whole suite. Before this PR, gh saw the caller's whole environment, so no single line could drop the login. Now one line can, and a later PR that trims the list would go green in CI and break every agent's save. No CI run exercises the helper path, because Actions uses the token in the URL.

Fix: one check for each. For example, a stub `gh` on `PATH` that answers only when `GH_CONFIG_DIR` names its folder, driven through a credential fill made with the script's own environment. Another way is to move the list into a function the suite can call. Then one check that a proxy variable and `GIT_SSL_CAINFO` reach git (the suite can check what a stub `git` receives).

**S4. The read-back's extra-entry rule lost its check.** On `main`, "S2 a commit that gains an entry the scan never saw is refused" pinned the "exactly the files" half of the tree comparison. This PR turned it into a check that the hook never runs (`scripts/qa/qa.test.sh:317`). The stand-in `git` loop that now pins the parent, the message and the identity (`:342`) has no mode for an extra entry. The UTF-7 check catches a changed blob, which is a missing expected entry, but not an added one. Mutant M16 compares the tree as a subset (`scripts/qa/save-log.sh:189`, with `comm -23` in place of `cmp`) and survives the whole suite, and it is a live mutant:

```text
[head] stand-in git adds an extra entry at commit: exit 3; fake-token objects on remote 0; save-log: the commit to be pushed is not what the scan read (its files); nothing was saved
[M16]  stand-in git adds an extra entry at commit: exit 0; fake-token objects on remote 1; saved: pr/9/abcdef0/fix-20261217T990000Z
```

Fix: add an `entry` mode to the loop at `:342` that stages a file holding a token before the real `commit`. This is the same kind as the last round's S2, a part of the read-back with no check. What ends the kind is one stand-in mode for each part of the comparison: a changed blob, an extra entry, a missing entry, the parent, the message and the identity.

## Notes

- **N1. The system attributes file is still read.** `GIT_ATTR_NOSYSTEM` is not in the list, and git reads system attributes unless that variable is set. Under the head's exact environment, `strace` shows git 2.43.0 looking up `/etc/gitattributes` during `add -A` and `push` (`02-strace-files-read.txt`). It is absent on codebox, and attributes cannot run code without configuration. A machine that has `* text=auto` there would still refuse honest CRLF logs (exit 3), against the README's promise. Fix: add `GIT_ATTR_NOSYSTEM=1` next to `GIT_CONFIG_NOSYSTEM=1` (`scripts/qa/save-log.sh:98`).
- **N2. The layers under `env -i` have no check of their own.** The surviving mutants are `--no-verify` removed (M8), `core.hooksPath` removed (M9), both removed (M14), replace refs honoured (M4), the push by branch name (M5) and `GIT_ALLOW_PROTOCOL` dropped (M12); the mutant table has the evidence. The author's claim holds. With `env -i`, `--template=` and the layout's path rule, nothing can write a hook, a replace ref or a branch move into the temporary repository, so these are equivalent mutants today. M1 (`env -i` removed) turns four checks red, and the hook checks stay green under it, which shows the layers do work. M13 is different: it lets `GIT_CONFIG_PARAMETERS` through, so `core.autocrlf`, `url.*.insteadOf` or `core.fsmonitor` (a command) from the caller would reach git, and it survives because both N1 checks set only `GIT_CONFIG_COUNT`. Running one of them through `GIT_CONFIG_PARAMETERS` pins both routes. Rank: lowest for the layers, a little higher for M13. A comment-free way to keep them honest is one check that runs a save with `env -i` replaced by a stub that passes `GIT_CONFIG_*` through.
- **N3. A folder whose own `.gitignore` is `*` exits 0 "nothing changed" and saves nothing.** This is the same on `main` and the head. The rewritten sentence at `docs/quality/README.md:126` says a `.gitignore` in the saved folder "refuses the push (exit 3)". Either compare the staged tree with `expected_tree` before the "nothing changed" exit (`scripts/qa/save-log.sh:209`) or reword the sentence.
- **N4. CodeRabbit's inline finding (`DBUS_SESSION_BUS_ADDRESS`) is real but narrow.** It affects a gh login kept only in a keyring reached through a non-default bus. codebox keeps its login in `hosts.yml`. `GH_TOKEN` is passed already, so such a machine can export it, and one README line would cover that. Passing a bus address widens a list this PR keeps narrow, for a setup no agent here uses.
- **N5. The body.** CodeRabbit's "Technical Debt Is Declared" check fails because the body does not say that the push by id, the fetch and the ancestor check were never run against GitHub; only the comment says so. One line under Verification fixes it, and there is room: the body has 37 lines. The Tradeoffs line "`http.proxy`, `http.sslCAInfo` … is no longer read" was already true on `main` since #60 (`GIT_CONFIG_GLOBAL=/dev/null`; L4 exits 1 on both). What this PR stops passing is environment-only TLS settings other than the two CA variables (`GIT_SSL_NO_VERIFY`, `GIT_SSL_CERT`/`_KEY`, `GIT_PROXY_SSL_CAINFO`, `GIT_HTTP_PROXY_AUTHMETHOD`), and the README covers only the CA and proxy case.
- **N6. No CI run uses this head's script against GitHub before the merge.** `test-logs` is a `workflow_run` workflow that runs `main`'s checkout. Its archive of this PR's qa-scripts run (49967541788) took 22 s with `main`'s script, against 8 s for `main`'s own qa-scripts archive (49948063603). Both numbers measure `main`'s script. The first real push by id, fetch and ancestor check will be the first `test-logs` run after the merge; read that run.
